import { describe, expect, it, vi } from 'vitest';
import type { ProjectInfo } from '@shared/ipc';
import type { JournalDetail, JournalSummary } from '@shared/journal';
import { dotPresetForMode } from '../dot/dot-preferences';
import { initialState, journalCounts, reducer } from './app-state';
import { commands } from './commands';
import { nextRegion } from './regions';
import { formatShortcut, matchesShortcut, parseShortcut } from './shortcuts';

const key = (k: string, mods: { ctrl?: boolean; shift?: boolean; alt?: boolean } = {}) => ({
  key: k,
  ctrlKey: !!mods.ctrl,
  shiftKey: !!mods.shift,
  altKey: !!mods.alt,
});

describe('Tastenkürzel', () => {
  it('erkennt Kürzel exakt (keine zusätzlichen Modifikatoren)', () => {
    expect(matchesShortcut(key('n', { ctrl: true }), 'Ctrl+N')).toBe(true);
    expect(matchesShortcut(key('N', { ctrl: true }), 'Ctrl+N')).toBe(true);
    expect(matchesShortcut(key('n', { ctrl: true, shift: true }), 'Ctrl+N')).toBe(false);
    expect(matchesShortcut(key('F', { ctrl: true, shift: true }), 'Ctrl+Shift+F')).toBe(true);
    expect(matchesShortcut(key('F6'), 'F6')).toBe(true);
    expect(matchesShortcut(key('F6', { shift: true }), 'F6')).toBe(false);
  });
  it('formatiert für deutsche Tastaturen', () => {
    expect(formatShortcut('Ctrl+Shift+F')).toBe('Strg+Umschalt+F');
    expect(formatShortcut('Alt+D')).toBe('Alt+D');
    expect(formatShortcut('F6')).toBe('F6');
  });
  it('meldet Tippfehler in Kürzeln sofort', () => {
    expect(() => parseShortcut('Strg+N')).toThrow();
  });
  it('alle Befehle haben gültige, eindeutige Kürzel', () => {
    const list = Object.values(commands).flatMap((c) => (c.shortcut ? [c.shortcut] : []));
    list.forEach((s) => parseShortcut(s));
    const norm = list.map((s) => JSON.stringify(parseShortcut(s)));
    expect(new Set(norm).size).toBe(norm.length);
  });
});

describe('F6-Bereiche', () => {
  it('springt vorwärts und rückwärts im Kreis', () => {
    expect(nextRegion(null, false)).toBe('ribbon');
    expect(nextRegion('ribbon', false)).toBe('navigation');
    expect(nextRegion('statusbar', false)).toBe('ribbon');
    expect(nextRegion('ribbon', true)).toBe('statusbar');
  });
  it('überspringt nicht vorhandene Bereiche (z. B. Datei-Menü offen)', () => {
    expect(nextRegion('ribbon', false, ['ribbon', 'document'])).toBe('document');
  });
});

describe('Zustand', () => {
  it('Navigation schliesst das Datei-Menü und löscht Hinweise', () => {
    const s = reducer(
      { ...initialState, backstage: 'info', notice: 'x' },
      { type: 'navigate', view: 'fachbuch' },
    );
    expect(s).toMatchObject({ view: 'fachbuch', backstage: null, notice: null });
  });
  it('globale Suche fordert den Fokus an und lässt die aktuelle Ansicht offen', () => {
    let s = reducer(initialState, { type: 'openBackstage', page: 'info' });
    commands['global.search'].run(s, (a) => (s = reducer(s, a)));
    expect(s).toMatchObject({ view: 'start', backstage: 'info', focusRequest: 'global-search' });
  });
  it('Speichern ohne Änderungen behauptet nie «Gespeichert»', () => {
    let s = initialState;
    commands['journal.save'].run(s, (a) => (s = reducer(s, a)));
    expect(s.saveStatus.kind).toBe('idle');
    expect(s.notice).toMatch(/Nichts zu speichern/);
  });
  it('Datei-Befehl öffnet und schliesst das Datei-Menü', () => {
    let s = initialState;
    const run = () => commands['file.open'].run(s, (a) => (s = reducer(s, a)));
    run();
    expect(s.backstage).toBe('neu');
    run();
    expect(s.backstage).toBeNull();
  });
});

describe('Anzahl Journale (Einstellungen)', () => {
  const summary = (id: string, status: JournalSummary['status'] = 'draft'): JournalSummary => ({
    template: 'report',
    id,
    title: id,
    workDate: '2026-11-23',
    status,
    learningPlace: 'betrieb',
    schoolYear: null,
    schoolYearOverride: null,
    updatedAt: '2026-11-23T10:00:00.000Z',
    qvSelected: false,
    completedAt: null,
    categoryIds: [],
    tagIds: [],
  });
  // Projekt wurde mit 0 Journalen geöffnet
  const opened = reducer(initialState, {
    type: 'projectOpened',
    project: { journalCount: 0 } as ProjectInfo,
  });

  it('zählt neu angelegte Journale sofort mit (nicht den Wert vom Öffnen)', () => {
    let s = reducer(opened, { type: 'journalsLoaded', journals: [] });
    s = reducer(s, { type: 'journalUpserted', journal: summary('a') });
    s = reducer(s, { type: 'journalUpserted', journal: summary('b') });
    expect(journalCounts(s)).toEqual({ total: 2, archived: 0 });
    s = reducer(s, { type: 'journalRemoved', id: 'a' });
    expect(journalCounts(s).total).toBe(1);
  });
  it('weist archivierte Journale separat aus', () => {
    const s = reducer(opened, {
      type: 'journalsLoaded',
      journals: [summary('a'), summary('b', 'archived')],
    });
    expect(journalCounts(s)).toEqual({ total: 2, archived: 1 });
  });
  it('nutzt vor dem Laden der Liste den Wert aus dem Projekt', () => {
    const s = reducer(initialState, { type: 'projectOpened', project: { journalCount: 5 } as ProjectInfo });
    expect(journalCounts(s).total).toBe(5);
  });
});

describe('Kategorien und Schlagwörter im Zustand', () => {
  const taxonomy = {
    categories: [{ id: 'c', name: 'a – X', source: 'bipla' as const, sortOrder: 0, journalCount: 1 }],
    tags: [{ id: 't', name: 'Falz', journalCount: 1 }],
    missingSuggestions: 6,
  };
  it('werden beim Projektwechsel zurückgesetzt (keine Kategorien eines anderen Projekts)', () => {
    let s = reducer(initialState, { type: 'taxonomyLoaded', taxonomy });
    expect(s.taxonomy).toBe(taxonomy);
    s = reducer(s, { type: 'projectOpened', project: { journalCount: 0 } as ProjectInfo });
    expect(s.taxonomy.categories).toEqual([]);
    s = reducer(s, { type: 'taxonomyLoaded', taxonomy });
    s = reducer(s, { type: 'projectClosed' });
    expect(s.taxonomy.tags).toEqual([]);
  });
  it('Menüband «Kategorien» fordert den Sprung ins Journal an', () => {
    const s = reducer(initialState, { type: 'requestFocus', target: 'journal-categories' });
    expect(s.focusRequest).toBe('journal-categories');
  });
});

describe('Verknüpfungen im Zustand (AJ-10)', () => {
  const journal = (id: string) =>
    ({ id, title: id, sections: {}, categoryIds: [], tagIds: [] }) as unknown as JournalDetail;
  const linked = (id: string) => ({ id, title: id, workDate: '2026-03-14', status: 'draft' as const });
  const links = { linked: [linked('b'), linked('c')], mentionedIn: [linked('c')] };

  it('gehören zum geöffneten Journal; verspätete Antworten für ein anderes werden verworfen', () => {
    let s = reducer(initialState, { type: 'journalOpened', journal: journal('a') });
    s = reducer(s, { type: 'linksLoaded', journalId: 'a', links });
    expect(s.openJournalLinks).toBe(links);
    // Wechsel zu b: Anzeige leer, bis die Verknüpfungen von b geladen sind
    s = reducer(s, { type: 'journalOpened', journal: journal('b') });
    expect(s.openJournalLinks.linked).toEqual([]);
    s = reducer(s, { type: 'linksLoaded', journalId: 'a', links });
    expect(s.openJournalLinks.linked).toEqual([]);
    s = reducer(s, { type: 'journalClosed' });
    expect(s.openJournalLinks.linked).toEqual([]);
  });

  it('gelöschtes Journal verschwindet sofort aus «Verknüpft mit» und «Erwähnt in»', () => {
    let s = reducer(initialState, { type: 'journalOpened', journal: journal('a') });
    s = reducer(s, { type: 'linksLoaded', journalId: 'a', links });
    s = reducer(s, { type: 'journalRemoved', id: 'c' });
    expect(s.openJournalLinks).toEqual({ linked: [linked('b')], mentionedIn: [] });
  });
});

describe('Neues Journal mit Strg+N ohne Wettlauf (AJ-17)', () => {
  const journal = (id: string, title = '') =>
    ({ id, title, sections: {}, categoryIds: [], tagIds: [] }) as unknown as JournalDetail;

  it('blendet das bisherige Journal sofort aus; Getipptes geht an das neue Journal', () => {
    let s = reducer(initialState, { type: 'journalOpened', journal: journal('alt', 'Altes Journal') });
    s = reducer(s, { type: 'journalCreating' });
    // Das alte Journal ist nicht mehr da – Eingaben können es nicht mehr treffen
    expect(s.openJournal).toBeNull();
    expect(s.creatingJournal).toEqual({ title: '', returnView: 'journale' });
    expect(s.view).toBe('journal');
    s = reducer(s, { type: 'journalCreatingTitle', title: 'Pap' });
    s = reducer(s, { type: 'journalCreated', journal: journal('neu') });
    expect(s.openJournal?.id).toBe('neu');
    expect(s.creatingJournal).toBeNull();
    expect(s.journals.map((j) => j.id)).toContain('neu');
    // Taste zwischen Antwort und Anzeige: kommt trotzdem an
    s = reducer(s, { type: 'journalCreatingTitle', title: 'Papi' });
    expect(s.newJournalTitle).toEqual({ journalId: 'neu', title: 'Papi' });
    s = reducer(s, { type: 'newJournalTitleTaken' });
    expect(s.newJournalTitle).toBeNull();
    // Danach ändert eine verspätete Eingabe nichts mehr
    expect(reducer(s, { type: 'journalCreatingTitle', title: 'x' })).toBe(s);
  });

  it('Fehler: zurück, woher man kam; weggeklickt: Journal nur in der Liste, nicht geöffnet', () => {
    // Regressionstest: «Neues Journal» auf der Startseite darf bei einem Fehler
    // nicht still in die Journalliste wechseln, sondern bleibt auf Start
    let s = reducer(initialState, { type: 'journalCreating' });
    expect(s.view).toBe('journal');
    s = reducer(s, { type: 'journalCreateFailed' });
    expect(s).toMatchObject({ creatingJournal: null, view: 'start', openJournal: null });

    // Aus einem geöffneten Journal: das bisherige ist ausgeblendet → Liste
    s = reducer(s, { type: 'journalOpened', journal: journal('alt') });
    s = reducer(s, { type: 'journalCreating' });
    s = reducer(s, { type: 'journalCreateFailed' });
    expect(s).toMatchObject({ creatingJournal: null, view: 'journale', openJournal: null });

    s = reducer(s, { type: 'journalCreating' });
    s = reducer(s, { type: 'navigate', view: 'fachbuch' });
    s = reducer(s, { type: 'journalCreated', journal: journal('neu') });
    expect(s).toMatchObject({ view: 'fachbuch', openJournal: null, newJournalTitle: null });
    // Unverändert und weggeklickt: kein Entwurf, AppShell verwirft es wieder
    expect(s.journals).toEqual([]);
    expect(s.pristineJournalId).toBe('neu');
  });

  it('«Neues Journal» auf der Startseite legt an und öffnet (wie Strg+N)', async () => {
    const created = journal('neu');
    const create = vi.fn(() => Promise.resolve({ ok: true as const, data: created }));
    vi.stubGlobal('window', { lernjournal: { journal: { create } } });
    try {
      let s = initialState;
      const d = (a: Parameters<typeof reducer>[1]) => (s = reducer(s, a));
      commands['journal.new'].run(s, d);
      // Doppelklick, bevor der Zustand neu gezeichnet ist: kein zweites Journal
      commands['journal.new'].run(initialState, d);
      expect(s.view).toBe('journal');
      await vi.waitFor(() => expect(s.openJournal?.id).toBe('neu'));
      expect(create).toHaveBeenCalledTimes(1);
      // Ohne Vorlage: der Hauptprozess nimmt die Standardvorlage des Projekts
      expect(create).toHaveBeenCalledWith(undefined);
      expect(s).toMatchObject({ view: 'journal', creatingJournal: null, pristineJournalId: 'neu' });
      // Erst eine Änderung macht das neue Journal zum Entwurf in der Liste
      expect(s.journals).toEqual([]);
      s = reducer(s, { type: 'journalTouched', journalId: 'neu' });
      expect(s.pristineJournalId).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('Strg+N legt während des Anlegens kein zweites Journal an', () => {
    const calls: string[] = [];
    const s = reducer(initialState, { type: 'journalCreating' });
    commands['journal.new'].run(s, (a) => calls.push(a.type));
    expect(calls).toEqual([]);
  });
});

describe('Exportdialog im Zustand (AJ-12)', () => {
  it('öffnet mit den gewählten Journalen, schliesst das Datei-Menü, schliesst wieder', () => {
    let s = reducer(initialState, { type: 'openBackstage', page: 'exportieren' });
    s = reducer(s, { type: 'openExport', journalIds: ['a'] });
    expect(s.exportDialog).toEqual({ journalIds: ['a'] });
    expect(s.backstage).toBeNull();
    s = reducer(s, { type: 'closeExport' });
    expect(s.exportDialog).toBeNull();
  });

  it('ohne Journal kein Dialog; Projektwechsel schliesst ihn', () => {
    expect(reducer(initialState, { type: 'openExport', journalIds: [] }).exportDialog).toBeNull();
    const s = reducer(initialState, { type: 'openExport', journalIds: ['a'] });
    expect(reducer(s, { type: 'projectClosed' }).exportDialog).toBeNull();
  });

  it('Sammel-DOCX (AJ-13): Dialog mit Reihenfolge und Titel', () => {
    const s = reducer(initialState, {
      type: 'openExport',
      journalIds: ['c', 'a', 'b'],
      collection: { title: 'Semester 3' },
    });
    expect(s.exportDialog).toEqual({ journalIds: ['c', 'a', 'b'], collection: { title: 'Semester 3' } });
  });

  it('Zusammenstellung bleibt erhalten, verliert gelöschte Journale, Projektwechsel leert sie', () => {
    let s = reducer(initialState, { type: 'collectionChanged', change: { ids: ['a', 'b'], title: 'T' } });
    s = reducer(s, { type: 'navigate', view: 'journale' });
    expect(s.collection).toEqual({ ids: ['a', 'b'], title: 'T' });
    s = reducer(s, { type: 'collectionChanged', change: { title: 'Neu' } });
    expect(s.collection).toEqual({ ids: ['a', 'b'], title: 'Neu' });
    s = reducer(s, { type: 'journalRemoved', id: 'a' });
    expect(s.collection.ids).toEqual(['b']);
    expect(reducer(s, { type: 'projectClosed' }).collection).toEqual({ ids: [], title: '' });
  });
});

describe('Projektübergabe .ajournal im Zustand (AJ-14)', () => {
  it('öffnet Export oder Import, schliesst Datei-Menü und Word-Exportdialog', () => {
    let s = reducer(initialState, { type: 'openBackstage', page: 'exportieren' });
    s = reducer(s, { type: 'openExport', journalIds: ['a'] });
    s = reducer(s, { type: 'openArchive', mode: 'export' });
    expect(s).toMatchObject({ archiveDialog: 'export', backstage: null, exportDialog: null });
    s = reducer(s, { type: 'closeArchive' });
    expect(s.archiveDialog).toBeNull();
  });

  it('der Import-Dialog bleibt offen, wenn das importierte Projekt geöffnet wird (Ergebnis anzeigen)', () => {
    let s = reducer(initialState, { type: 'openArchive', mode: 'import' });
    s = reducer(s, {
      type: 'projectOpened',
      project: { path: 'D:\\Neu', title: 'Neu', journalCount: 3 } as ProjectInfo,
    });
    expect(s.archiveDialog).toBe('import');
    expect(s.project?.title).toBe('Neu');
  });
});

describe('Dot-Feineinstellungen', () => {
  const mode = (s: typeof initialState, dot: 'lebendig' | 'immer' | 'meilensteine' | 'aus') =>
    reducer(s, { type: 'windowsSettings', change: { dot } });

  it('bleiben bei «Aus» und zurück erhalten, ein neuer Modus lädt seine Vorgaben', () => {
    let s = mode(initialState, 'lebendig');
    s = reducer(s, { type: 'setDotPrefs', change: { size: 112 } });
    s = mode(mode(s, 'aus'), 'lebendig');
    expect(s.dotPrefs.size).toBe(112);
    s = mode(s, 'immer');
    expect(s.dotPrefs.size).toBe(dotPresetForMode('immer').size);
    expect(s.dotPrefsMode).toBe('immer');
  });
});
