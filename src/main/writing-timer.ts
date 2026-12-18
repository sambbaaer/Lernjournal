import { canExtendWriting, WRITING_EXTENSION_MS, type TimerInput, type TimerSnapshot } from '@shared/windows';
import type { WindowsApi } from './native/windows';
type Focus = Pick<WindowsApi, 'focusAvailable' | 'focusActive' | 'tryStartFocus' | 'endFocus'>;
const minute = 60000;

// Nur die absolute Endzeit läuft. Gedrosselte Renderer, Standby und späte
// Intervalle verändern die Dauer nicht. Im flüchtigen Zustand bleiben nur
// die laufende Sitzung und die Wahl für die Fortsetzung.
export class WritingTimer {
  private mode: TimerSnapshot['mode'] = 'idle';
  private total = 0;
  private end = 0;
  private paused = 0;
  private useFocus = false;
  private focusStatus: TimerSnapshot['focusStatus'] = 'off';
  private checkFocusAfter = 0;
  constructor(
    private focus: Focus,
    private notify: (s: TimerSnapshot) => void,
    private now = Date.now,
  ) {}
  private remaining() {
    return this.mode === 'paused' ? this.paused : Math.min(this.total, Math.max(0, this.end - this.now()));
  }
  private snapshot(): TimerSnapshot {
    return {
      mode: this.mode,
      total: this.total,
      remaining: this.remaining(),
      focusAvailable: this.focus.focusAvailable(),
      focusStatus: this.focusStatus,
    };
  }
  private release() {
    if (this.focusStatus === 'linked') this.focus.endFocus();
    this.focusStatus = 'off';
  }
  private run(duration: number, rest = false) {
    this.release();
    const start = this.now();
    this.end = start + duration;
    this.mode = rest ? 'break' : 'writing';
    if (!rest && this.useFocus && this.focus.focusAvailable()) {
      this.focusStatus = this.focus.tryStartFocus(this.end) ? 'linked' : 'independent';
      // Die Shell kann den neuen Zustand leicht verzögert melden.
      this.checkFocusAfter = start + 1000;
    }
  }
  private pause(remaining: number, interrupted = false) {
    this.paused = remaining;
    this.mode = 'paused';
    this.release();
    if (interrupted) this.focusStatus = 'interrupted';
  }
  private syncFocus(remaining: number) {
    // Windows meldet nur den globalen Fokus. Eine fremde Aktivierung darf
    // nie «Weiter» auslösen. Kurz vor Ablauf hat das normale Ende Vorrang.
    if (
      this.focusStatus === 'linked' &&
      remaining > 1000 &&
      this.now() >= this.checkFocusAfter &&
      this.focus.focusActive() === false
    )
      this.pause(remaining, true);
  }
  tick() {
    if (this.mode !== 'writing' && this.mode !== 'break') return;
    const remaining = this.remaining();
    if (!remaining) {
      this.release();
      this.mode = this.mode === 'break' ? 'rested' : 'finished';
    } else this.syncFocus(remaining);
    this.notify(this.snapshot());
  }
  command(input: TimerInput): TimerSnapshot {
    if ((this.mode === 'writing' || this.mode === 'break') && !this.remaining()) this.tick();
    switch (input.action) {
      case 'read':
        return this.snapshot();
      case 'start':
        if (this.mode !== 'idle') break;
        this.total = input.minutes * minute;
        this.useFocus = input.focus;
        this.run(this.total);
        break;
      case 'pause':
        if (this.mode === 'writing') this.pause(this.remaining());
        break;
      case 'resume':
        if (this.mode === 'paused') this.run(this.paused);
        break;
      case 'extend':
        if (!canExtendWriting(this.total)) break;
        // Auch zwischen zwei Ticks darf +5 einen Windows-Stopp nicht aufheben.
        if (this.mode === 'writing') this.syncFocus(this.remaining());
        if (this.mode === 'paused') {
          this.paused += WRITING_EXTENSION_MS;
          this.total += WRITING_EXTENSION_MS;
        } else if (this.mode === 'writing') {
          const remaining = this.remaining();
          this.total += WRITING_EXTENSION_MS;
          this.run(remaining + WRITING_EXTENSION_MS);
        }
        break;
      case 'break':
        if (this.mode === 'finished') {
          this.total = 5 * minute;
          this.run(this.total, true);
        }
        break;
      case 'continue':
        if (this.mode === 'finished' || this.mode === 'rested') {
          this.total = 10 * minute;
          this.run(this.total);
        }
        break;
      case 'stop':
        this.release();
        this.mode = 'idle';
        this.end = this.total = this.paused = 0;
        this.useFocus = false;
    }
    const snapshot = this.snapshot();
    this.notify(snapshot);
    return snapshot;
  }
}
