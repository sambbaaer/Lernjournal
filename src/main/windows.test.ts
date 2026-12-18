import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it, expect, vi } from 'vitest';
import { ipcContract } from '@shared/ipc';
import { checkedArchive, parseLaunch } from './launch-actions';
import { reminderXml, writingXml } from './toast-xml';
import { WritingTimer } from './writing-timer';
import { fallback, loadWindows } from './native/windows';
import { nextReminder } from './reminder-schedule';

it.each([
  'new-journal',
  'search',
  'reminder-new-journal',
  'reminder-snooze',
  'writing-extend',
  'writing-break',
  'writing-finish',
])('erkennt %s trotz Electron-Schaltern', (name) => {
  expect(parseLaunch(['.', '--user-data-dir=C:/Temp', '--lj-action=' + name])).toBe(name);
  expect(parseLaunch(['lernjournal://' + name])).toBe(name);
  expect(parseLaunch(['lernjournal://' + name + '/'])).toBe(name);
});
it.each([
  'lernjournal://tag/id',
  'lernjournal://search?query=abc',
  'lernjournal://search#x',
  'lernjournal://%73earch',
  '--lj-action=search ',
  '--lj-action=import-archive',
  '--inspect',
  '--lj-action=' + 'x'.repeat(5000),
])('verwirft fremde Startdaten %#', (arg) => expect(parseLaunch([arg])).toBeNull());
it('verwirft widersprüchliche Aktionen', () =>
  expect(parseLaunch(['lernjournal://search', '--lj-action=new-journal'])).toBeNull());
it('nur eine reguläre absolute Übergabedatei mit Inhalt', () => {
  const folder = mkdtempSync(join(tmpdir(), 'lj-launch-'));
  try {
    const file = join(folder, 'Mit Leerzeichen.ajournal');
    expect(() => checkedArchive(file)).toThrow();
    writeFileSync(file, '');
    expect(() => checkedArchive(file)).toThrow();
    writeFileSync(file, 'test');
    expect(parseLaunch([file])).toEqual({ file });
    expect(checkedArchive(file)).toBe(file);
    for (const bad of ['a.ajournal', folder, file + '.exe', '../x.ajournal', '//server/share/a.ajournal'])
      expect(() => checkedArchive(bad)).toThrow();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
it('kodiert XML und trennt Protokoll und Windows-Schlummern', () => {
  const xml = reminderXml('<Test> & "A"', 'file:///a&b', true);
  expect(xml).toContain('&lt;Test&gt; &amp; &quot;A&quot;');
  expect(xml).toContain('file:///a&amp;b');
  expect(xml).toContain('activationType="system" arguments="snooze"');
  for (const id of [60, 240, 1440]) expect(xml).toContain('id="' + id + '"');
  for (const match of (xml + writingXml()).matchAll(/arguments="(lernjournal:[^"]+)"/g))
    expect(parseLaunch([match[1]!])).toBeTruthy();
});
it('akzeptiert keine freien Adressen, Pfade, Zeitwerte oder Symbolnamen über IPC', () => {
  for (const [schema, input] of [
    [ipcContract['app:openFocusSettings'], { url: 'https://example.org' }],
    [ipcContract['app:setFullScreen'], { enabled: 'true' }],
    [ipcContract['app:setTaskbarBadge'], { kind: 'image' }],
    [ipcContract['archive:chooseImport'], { launch: true, file: 'a.ajournal' }],
    [ipcContract['app:writingTimer'], { action: 'start', minutes: 0, focus: false }],
    [ipcContract['app:writingTimer'], { action: 'start', minutes: 2.5, focus: true }],
    [
      ipcContract['app:scheduleReminder'],
      { enabled: true, days: 20, time: '24:00', dot: false, snoozedUntil: null },
    ],
  ] as const)
    expect(schema.request.safeParse(input).success).toBe(false);
});
it('bleibt ohne MSIX vollständig funktionsfähig', () => {
  const api = loadWindows(false);
  expect(api.isPackaged()).toBe(false);
  expect(api.tryStartFocus(0)).toBe(false);
  expect(api.focusActive()).toBeNull();
  expect(api.removeScheduledToasts()).toBe(false);
  expect(api.scheduleToast('', 0)).toBe(false);
});
it('verwendet Endzeiten, pausiert und verlängert auch ohne Renderer', () => {
  let now = 100;
  const focus = {
    focusAvailable: () => true,
    focusActive: () => true,
    tryStartFocus: vi.fn(() => true),
    endFocus: vi.fn(() => true),
  };
  const timer = new WritingTimer(focus, vi.fn(), () => now);
  timer.command({ action: 'start', minutes: 1, focus: true });
  expect(focus.tryStartFocus).toHaveBeenCalledWith(60100);
  now += 10000;
  expect(timer.command({ action: 'pause' }).remaining).toBe(50000);
  expect(focus.endFocus).toHaveBeenCalledOnce();
  now += 800000;
  expect(timer.command({ action: 'extend' }).remaining).toBe(350000);
  timer.command({ action: 'resume' });
  now += 349999;
  expect(timer.command({ action: 'read' }).remaining).toBe(1);
  now++;
  timer.tick();
  expect(timer.command({ action: 'read' }).mode).toBe('finished');
  expect(focus.endFocus).toHaveBeenCalledTimes(2);
  expect(timer.command({ action: 'break' }).remaining).toBe(300000);
  now += 310000;
  timer.tick();
  expect(timer.command({ action: 'read' }).mode).toBe('rested');
  expect(timer.command({ action: 'continue' }).remaining).toBe(600000);
  expect(timer.command({ action: 'stop' }).mode).toBe('idle');
  expect(focus.endFocus).toHaveBeenCalledTimes(3);
});
it('verlängert nur um volle fünf Minuten bis höchstens acht Stunden', () => {
  let now = 10000;
  const timer = new WritingTimer(fallback, vi.fn(), () => now);
  timer.command({ action: 'start', minutes: 239, focus: false });
  now -= 5000;
  expect(timer.command({ action: 'pause' }).remaining).toBe(239 * 60000);
  for (let i = 0; i < 48; i++) timer.command({ action: 'extend' });
  expect(timer.command({ action: 'extend' }).remaining).toBe(479 * 60000);
  timer.command({ action: 'resume' });
  expect(timer.command({ action: 'extend' }).total).toBe(479 * 60000);
});

it('pausiert bei abgeschaltetem Windows-Fokus und startet nur auf «Weiter» für die Restzeit', () => {
  let now = 0;
  const focus = {
    focusAvailable: () => true,
    focusActive: vi.fn<() => boolean | null>(() => false),
    tryStartFocus: vi.fn(() => true),
    endFocus: vi.fn(() => true),
  };
  const notify = vi.fn();
  const timer = new WritingTimer(focus, notify, () => now);
  expect(timer.command({ action: 'start', minutes: 1, focus: true }).focusStatus).toBe('linked');
  now = 500;
  timer.tick();
  expect(focus.focusActive).not.toHaveBeenCalled();
  now = 2000;
  focus.focusActive.mockReturnValueOnce(null);
  timer.tick();
  expect(timer.command({ action: 'read' }).mode).toBe('writing');
  now = 10000;
  timer.tick();
  expect(notify).toHaveBeenLastCalledWith(
    expect.objectContaining({
      mode: 'paused',
      remaining: 50000,
      focusStatus: 'interrupted',
    }),
  );
  expect(focus.endFocus).toHaveBeenCalledOnce();
  now = 90000;
  focus.focusActive.mockReturnValue(true);
  timer.tick();
  expect(timer.command({ action: 'read' }).remaining).toBe(50000);
  expect(focus.tryStartFocus).toHaveBeenCalledOnce();
  expect(timer.command({ action: 'resume' }).focusStatus).toBe('linked');
  expect(focus.tryStartFocus).toHaveBeenLastCalledWith(140000);
  now = 139500;
  focus.focusActive.mockReturnValue(false);
  timer.tick();
  now = 140000;
  timer.tick();
  expect(timer.command({ action: 'read' }).mode).toBe('finished');
  expect(focus.endFocus).toHaveBeenCalledTimes(2);
});

it('verlängert nach einem Windows-Stopp die pausierte Zeit ohne neuen Fokus', () => {
  let now = 0;
  const focus = {
    ...fallback,
    focusAvailable: () => true,
    focusActive: () => false,
    tryStartFocus: vi.fn(() => true),
  };
  const timer = new WritingTimer(focus, vi.fn(), () => now);
  timer.command({ action: 'start', minutes: 1, focus: true });
  now = 4000;
  expect(timer.command({ action: 'extend' })).toMatchObject({
    mode: 'paused',
    remaining: 356000,
    focusStatus: 'interrupted',
  });
  expect(focus.tryStartFocus).toHaveBeenCalledOnce();
  expect(timer.command({ action: 'stop' }).focusStatus).toBe('off');
});

it.each([true, false])('beobachtet und beendet keine fremde Sitzung (Fokus gewählt: %s)', (focus) => {
  let now = 0;
  const focusActive = vi.fn(() => false);
  const tryStartFocus = vi.fn(() => false);
  const endFocus = vi.fn(() => true);
  const timer = new WritingTimer(
    { focusAvailable: () => true, focusActive, tryStartFocus, endFocus },
    vi.fn(),
    () => now,
  );
  expect(timer.command({ action: 'start', minutes: 25, focus }).focusStatus).toBe(
    focus ? 'independent' : 'off',
  );
  now = 5000;
  timer.tick();
  expect(timer.command({ action: 'read' }).mode).toBe('writing');
  timer.command({ action: 'stop' });
  expect(tryStartFocus).toHaveBeenCalledTimes(focus ? 1 : 0);
  expect(focusActive).not.toHaveBeenCalled();
  expect(endFocus).not.toHaveBeenCalled();
});
it('plant in Ortszeit frühestens ab Fälligkeit, überspringt Wochenenden und beachtet Aufschub', () => {
  const cfg = { enabled: true, days: 1, time: '17:00', snoozedUntil: null, dot: false };
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
  const fri = at(11, 15);
  expect(nextReminder(cfg, fri, fri)).toBe(at(14, 17));
  expect(nextReminder(cfg, at(14, 18), at(14, 18))).toBe(at(16, 17));
  expect(nextReminder({ ...cfg, snoozedUntil: new Date(at(15, 18)).toISOString() }, fri, at(14, 12))).toBe(
    at(16, 17),
  );
  expect(nextReminder(cfg, at(16, 15), fri)).toBeNull();
  expect(nextReminder({ ...cfg, enabled: false }, fri, fri)).toBeNull();
  expect(nextReminder(cfg, NaN, fri)).toBeNull();
});
