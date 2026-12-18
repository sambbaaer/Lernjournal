import { app, nativeImage, Notification, shell, type BrowserWindow } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { canExtendWriting, type ReminderConfig, type TimerInput, type TimerSnapshot } from '@shared/windows';
import type { Distribution } from '@shared/ipc';
import { loadWindows } from './native/windows';
import { WritingTimer } from './writing-timer';
import { checkedArchive, parseLaunch, type LaunchAction } from './launch-actions';
import { reminderXml, writingXml } from './toast-xml';
import { nextReminder } from './reminder-schedule';

type Badge = 'none' | 'reminder' | 'handover';
export class WindowsShell {
  private win?: BrowserWindow;
  private queue: LaunchAction[] = [];
  private file: string | null = null;
  private restoreFull: boolean | null = null;
  private badge: Badge = 'none';
  private config?: ReminderConfig;
  private reminder?: Notification;
  get scheduledReminders() {
    return this.installed && this.native.isPackaged();
  }
  private scheduled = false;
  private ending?: Notification;
  private previous: TimerSnapshot['mode'] = 'idle';
  private extendable = true;
  private progress = -1;
  private readonly installed: boolean;
  private readonly timer: WritingTimer;
  private ticker?: ReturnType<typeof setInterval>;
  readonly native;
  constructor(
    distribution: Distribution,
    private testing: boolean,
    private base: () => number | null,
  ) {
    this.installed =
      !testing &&
      process.platform === 'win32' &&
      (distribution === 'store' || distribution === 'installiert');
    this.native = loadWindows(distribution === 'store');
    this.timer = new WritingTimer(this.native, (s) => {
      try {
        this.changed(s);
      } catch {
        console.warn('Windows-Anzeige nicht verfügbar.');
      }
    });
  }
  attach(win: BrowserWindow) {
    this.win = win;
    win.webContents.on('did-start-loading', () => this.fullScreen(false));
    // Nur das tatsächliche Hauptfenster darf Taskleiste und Startaktionen
    // erhalten. Beim Export existieren weitere, unsichtbare Fenster.
    win.once('closed', () => {
      this.win = undefined;
      this.timer.command({ action: 'stop' });
    });
    if (this.installed) {
      app.setJumpList([
        {
          type: 'tasks',
          items: [
            ['Neues Journal', 'new-journal'],
            ['Im Fachbuch suchen', 'search'],
          ].map(([title, action]) => ({
            type: 'task' as const,
            title: title!,
            program: process.execPath,
            args: '--lj-action=' + action,
            iconPath: process.execPath,
            iconIndex: 0,
          })),
        },
      ]);
    }
  }
  fullScreen(enable: boolean) {
    const w = this.win;
    if (!w || w.isDestroyed()) return false;
    if (enable && this.restoreFull === null) {
      this.restoreFull = w.isFullScreen();
      w.setFullScreen(true);
    }
    if (!enable && this.restoreFull !== null) {
      w.setFullScreen(this.restoreFull);
      this.restoreFull = null;
    }
    return true;
  }
  launch(args: string[]) {
    const a = parseLaunch(args);
    if (!a) return;
    if (typeof a === 'string' && a.startsWith('writing-')) {
      // Veraltete Toasts dürfen weder neue Timer starten noch laufende stoppen.
      if (this.previous === 'finished')
        this.timer.command({
          action: a === 'writing-break' ? 'break' : a === 'writing-extend' ? 'continue' : 'stop',
        });
      return;
    }
    if (this.queue.length < 10) this.queue.push(a);
    this.win?.webContents.send('lj:launch-action');
  }
  take() {
    const action = this.queue.shift();
    if (typeof action === 'object') {
      this.file = action.file;
      return 'import-archive' as const;
    }
    if (action === 'writing-break' || action === 'writing-extend' || action === 'writing-finish') return null;
    return action ?? null;
  }
  consumeFile() {
    const file = this.file;
    this.file = null;
    return checkedArchive(file ?? '');
  }
  private icon(name: string) {
    return nativeImage.createFromPath(path.join(process.resourcesPath, 'taskbar', name + '.png'));
  }
  private dot(name: string) {
    return this.installed && this.config?.dot
      ? pathToFileURL(path.join(process.resourcesPath, 'dot', 'dot-' + name + '-96.png')).href
      : undefined;
  }
  setBadge(kind: Badge) {
    this.badge = kind;
    if (!this.win || !this.installed) return false;
    const active = this.previous === 'idle' ? kind : 'none';
    this.win.setOverlayIcon(
      active === 'none' ? null : this.icon(active),
      active === 'reminder' ? 'Zeit für ein neues Journal' : active === 'handover' ? 'Projekt übergeben' : '',
    );
    return true;
  }
  archiveProgress(progress: number) {
    this.progress = progress;
    this.win?.setProgressBar(progress);
  }
  command(input: TimerInput) {
    return this.timer.command(input);
  }
  private changed(s: TimerSnapshot) {
    if (this.win && (s.mode === 'writing' || s.mode === 'break')) {
      this.ticker ??= setInterval(() => this.timer.tick(), 500).unref();
    } else if (this.ticker) {
      clearInterval(this.ticker);
      this.ticker = undefined;
    }
    const change = s.mode !== this.previous;
    this.previous = s.mode;
    const w = this.win;
    if (!w || w.isDestroyed()) return;
    w.webContents.send('lj:timer-changed');
    if (!this.installed) return;
    if (this.progress < 0)
      w.setProgressBar(s.total && s.remaining ? Math.max(0.01, 1 - s.remaining / s.total) : -1, {
        mode: s.mode === 'paused' ? 'paused' : 'normal',
      });
    const extendable = canExtendWriting(s.total);
    if (!change && extendable === this.extendable) return;
    this.extendable = extendable;
    if (change) {
      this.setBadge(this.badge);
      this.reschedule();
      if (s.mode !== 'idle') this.reminder?.close();
      this.ending?.close();
    }
    const paused = s.mode === 'paused';
    const running = paused || s.mode === 'writing';
    w.setThumbarButtons(
      s.mode === 'idle'
        ? []
        : [
            ...(running
              ? [
                  {
                    tooltip: paused ? 'Weiter' : 'Pause',
                    icon: this.icon(paused ? 'resume' : 'pause'),
                    click: () => this.command({ action: paused ? 'resume' : 'pause' }),
                  },
                  {
                    tooltip: extendable ? '5 Minuten hinzufügen' : 'Maximale Schreibzeit erreicht',
                    flags: extendable ? [] : ['disabled' as const],
                    icon: this.icon('extend'),
                    click: () => this.command({ action: 'extend' }),
                  },
                ]
              : []),
            {
              tooltip: 'Schreibzeit beenden',
              icon: this.icon('stop'),
              click: () => this.command({ action: 'stop' }),
            },
          ],
    );
    if (s.mode === 'finished' && Notification.isSupported()) {
      this.ending = new Notification({
        title: 'Schreibzeit beendet',
        toastXml: writingXml(this.dot('freudig')),
      });
      this.ending.on('click', () => w.focus());
      this.ending.show();
    }
  }
  async openFocus() {
    if (process.platform !== 'win32' || this.testing) return false;
    try {
      await shell.openExternal('ms-settings:quiethours');
      return true;
    } catch {
      return false;
    }
  }
  schedule(config: ReminderConfig) {
    this.config = config;
    if (!config.enabled) this.reminder?.close();
    return this.reschedule();
  }
  reschedule() {
    // Ein Fehler in der Benachrichtigungs-API darf nie den Erfolg einer
    // bereits gespeicherten Änderung oder das Schliessen beeinflussen.
    try {
      this.scheduled = false;
      return this.updateSchedule();
    } catch {
      return false;
    }
  }
  private updateSchedule() {
    if (!this.config || !this.scheduledReminders) return false;
    if (!this.native.removeScheduledToasts()) return false;
    if (!this.config.enabled || this.previous !== 'idle') return true;
    const base = this.base();
    const at = base === null ? null : nextReminder(this.config, base, Date.now());
    this.scheduled =
      at !== null &&
      this.native.scheduleToast(
        reminderXml('Was hast du zuletzt gelernt? Halte einen Auftrag fest.', this.dot('neugierig'), true),
        at,
      );
    return this.scheduled;
  }
  notify(body: string, icon: string) {
    // Die Infoleiste bleibt sichtbar. Bei erfolgreicher Windows-Planung
    // soll kein zweiter Toast zur selben Fälligkeit erscheinen.
    if (this.scheduled || this.testing || this.previous !== 'idle' || !Notification.isSupported())
      return false;
    this.reminder?.close();
    const n = new Notification({
      title: 'Zeit für ein neues Journal',
      body,
      icon,
      ...(this.installed ? { toastXml: reminderXml(body, this.dot('neugierig')) } : {}),
    });
    n.on('click', () => {
      if (this.win?.isMinimized()) this.win.restore();
      this.win?.focus();
      this.launch(['--lj-action=reminder-new-journal']);
    });
    this.reminder = n;
    n.show();
    return true;
  }
}
