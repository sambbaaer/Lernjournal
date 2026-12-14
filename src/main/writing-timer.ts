import { canExtendWriting, WRITING_EXTENSION_MS, type TimerInput, type TimerSnapshot } from '@shared/windows';
type Focus = { focusAvailable(): boolean; tryStartFocus(end: number): boolean; endFocus(): boolean };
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
  private ownsFocus = false;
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
    };
  }
  private release() {
    if (this.ownsFocus) this.focus.endFocus();
    this.ownsFocus = false;
  }
  private run(duration: number, rest = false) {
    this.release();
    this.end = this.now() + duration;
    this.mode = rest ? 'break' : 'writing';
    if (!rest && this.useFocus && this.focus.focusAvailable())
      this.ownsFocus = this.focus.tryStartFocus(this.end);
  }
  tick() {
    if (this.mode !== 'writing' && this.mode !== 'break') return;
    if (!this.remaining()) {
      this.release();
      this.mode = this.mode === 'break' ? 'rested' : 'finished';
    }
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
        if (this.mode === 'writing') {
          this.paused = this.remaining();
          this.mode = 'paused';
          this.release();
        }
        break;
      case 'resume':
        if (this.mode === 'paused') this.run(this.paused);
        break;
      case 'extend':
        if (!canExtendWriting(this.total)) break;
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
