import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Timer } from 'lucide-react';
import { plainTextOf, type JournalDetail } from '@shared/journal';
import { canExtendWriting, type TimerInput, type TimerSnapshot } from '@shared/windows';
import { useApp } from '../state/AppContext';
import { Dot } from '../dot/Dot';

type WritingContextValue = TimerSnapshot & {
  startWriting(minutes: number): void;
  openWritingDialog(): void;
  registerDialogOpener(opener: (() => void) | null): void;
};

const idle: TimerSnapshot = {
  mode: 'idle',
  total: 0,
  remaining: 0,
  focusAvailable: false,
  focusStatus: 'off',
};
const Writing = createContext<WritingContextValue>({
  ...idle,
  startWriting: () => undefined,
  openWritingDialog: () => undefined,
  registerDialogOpener: () => undefined,
});
export const useWriting = () => useContext(Writing);
export function reflectionEmpty(journal: JournalDetail | null) {
  return Boolean(
    journal?.sections.some(
      (s) => (s.id === 'reflexion' || s.heading?.toLowerCase() === 'reflexion') && !plainTextOf(s.doc).trim(),
    ),
  );
}
function command(request: TimerInput) {
  return window.lernjournal.app.writingTimer(request);
}
export function WritingProvider({ children }: { children: ReactNode }) {
  const { state } = useApp();
  const [timer, set] = useState(idle);
  const openerRef = useRef<(() => void) | null>(null);
  const focusRef = useRef(state.windowsFocus);
  useEffect(() => {
    focusRef.current = state.windowsFocus;
  }, [state.windowsFocus]);
  useEffect(() => {
    // Erst abonnieren, dann den Stand holen. Bei Reload bleibt die Uhr im
    // Hauptprozess und eine verspätete Antwort überschreibt keinen neuen Stand.
    let version = 0;
    function sync() {
      const token = ++version;
      void command({ action: 'read' }).then((r) => {
        if (token === version && r.ok) set(r.data);
      });
    }
    const off = window.lernjournal.app.onTimerChanged(sync);
    sync();
    return () => {
      version++;
      off();
    };
  }, []);
  const startWriting = useCallback((minutes: number) => {
    void command({ action: 'start', minutes, focus: focusRef.current });
  }, []);
  const registerDialogOpener = useCallback((opener: (() => void) | null) => {
    openerRef.current = opener;
  }, []);
  const openWritingDialog = useCallback(() => {
    if (openerRef.current) openerRef.current();
    else void command({ action: 'start', minutes: 25, focus: focusRef.current });
  }, []);
  const value = useMemo<WritingContextValue>(
    () => ({ ...timer, startWriting, openWritingDialog, registerDialogOpener }),
    [timer, startWriting, openWritingDialog, registerDialogOpener],
  );
  return <Writing.Provider value={value}>{children}</Writing.Provider>;
}
const action = 'min-h-7 rounded-md px-2 py-1 font-medium hover:bg-selected';
export function WritingStart() {
  const { state, dispatch } = useApp();
  const { focusAvailable, registerDialogOpener } = useWriting();
  const dialog = useRef<HTMLDialogElement>(null);
  const focusChoice = useRef<HTMLInputElement>(null);
  const open = useCallback(() => {
    // Die Auswahl gilt nur für diese Schreibzeit. Die Voreinstellung
    // unter «Allgemein» bleibt auch nach Abbrechen unverändert.
    if (focusChoice.current) focusChoice.current.checked = state.windowsFocus;
    dialog.current?.showModal();
  }, [state.windowsFocus]);
  useEffect(() => {
    registerDialogOpener(open);
    return () => registerDialogOpener(null);
  }, [registerDialogOpener, open]);
  function start(minutes: number) {
    dialog.current?.close();
    void command({ action: 'start', minutes, focus: focusChoice.current?.checked ?? false });
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="mb-1 ml-auto inline-flex items-center gap-1.5 rounded-md border border-accent/45 bg-selected px-2.5 py-1 text-sm font-semibold text-accent-strong transition-colors hover:border-action hover:bg-action hover:text-white"
        title="Schreibzeit"
        onClick={open}
      >
        <Timer size={16} aria-hidden="true" />
        <span className="max-[680px]:sr-only">Schreibzeit</span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Schreibzeit"
        className="m-auto w-full max-w-sm rounded-xl border border-border bg-surface p-5 text-ink shadow-xl backdrop:bg-black/40"
      >
        <h2 className="text-lg font-semibold">Schreibzeit</h2>
        <p className="my-3 text-sm text-ink-muted">
          Arbeite konzentriert an deinem Eintrag. Unter «Einfügen» findest du weiterhin Bilder, Zeichnungen
          und Tabellen. Die Seitenleiste verschwindet, Erinnerungen pausieren. Deine Zeit wird nicht
          gespeichert.
        </p>
        <div className="flex gap-2">
          {[25, 45].map((m) => (
            <button
              key={m}
              type="button"
              className="flex-1 rounded-md bg-action py-2 font-semibold text-white hover:bg-action-hover"
              onClick={() => start(m)}
            >
              {m} Min.
            </button>
          ))}
        </div>
        <form
          className="my-4 flex items-end gap-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            start(Number(new FormData(e.currentTarget).get('duration')));
          }}
        >
          <label className="flex-1">
            Eigene Dauer in Minuten
            <input
              className="mt-1 block w-full rounded-md border border-border-strong bg-surface p-2"
              type="number"
              name="duration"
              required
              min={1}
              max={240}
              defaultValue={15}
            />
          </label>
          <button type="submit" className={action}>
            Starten
          </button>
        </form>
        {focusAvailable && (
          <div className="mb-3 border-t border-border pt-3 text-sm">
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" ref={focusChoice} aria-describedby="writing-focus-info" />
              Windows-Fokus mitstarten
            </label>
            <p id="writing-focus-info" className="mt-1 text-ink-muted">
              Steuere Pausen hier im Lernjournal. Wenn Windows eine zweite Uhr zeigt, kannst du sie unter
              «System → Fokus» ausblenden.
            </p>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 text-sm">
          <button
            type="button"
            className={action}
            onClick={() =>
              void window.lernjournal.app.openFocusSettings().then((r) => {
                if (!r.ok || !r.data) {
                  dialog.current?.close();
                  dispatch({
                    type: 'notice',
                    text: 'Die Windows-Einstellungen konnten nicht geöffnet werden.',
                  });
                }
              })
            }
          >
            Windows-Fokus einstellen …
          </button>
          <button className={action} type="button" onClick={() => dialog.current?.close()}>
            Abbrechen
          </button>
        </div>
      </dialog>
    </>
  );
}
function time(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
export function WritingStatus() {
  const { mode, remaining, total, focusStatus } = useWriting();
  if (mode === 'idle') return null;
  const paused = mode === 'paused';
  return (
    <div role="group" aria-label="Schreibzeit" className="flex shrink-0 items-center gap-1">
      <span role="timer" className="font-semibold tabular-nums text-ink">
        {mode === 'break' ? 'Pause' : paused ? 'Pausiert' : 'Schreibzeit'} {time(remaining)}
      </span>
      <span role="status" className="text-ink-muted">
        {focusStatus === 'linked' && '· Windows-Fokus'}
        {focusStatus === 'independent' && '· Fokus separat'}
        {focusStatus === 'interrupted' && '· Windows-Fokus aus'}
      </span>
      {(mode === 'writing' || paused) && (
        <>
          <button
            type="button"
            className={action}
            onClick={() => void command({ action: paused ? 'resume' : 'pause' })}
          >
            {paused ? 'Weiter' : 'Pause'}
          </button>
          <button
            type="button"
            className={action}
            disabled={!canExtendWriting(total)}
            title={canExtendWriting(total) ? undefined : 'Die Schreibzeit darf höchstens 8 Stunden dauern.'}
            onClick={() => void command({ action: 'extend' })}
          >
            +5 Min.
          </button>
        </>
      )}
      <button type="button" className={action} onClick={() => void command({ action: 'stop' })}>
        Stopp
      </button>
    </div>
  );
}
export function WritingEnd() {
  const { mode, remaining } = useWriting();
  const { state } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const visible = mode === 'finished' || mode === 'break' || mode === 'rested';
  useEffect(() => {
    const el = dialog.current;
    if (!el || !visible) return;
    el.showModal();
    return () => el.close();
  }, [visible]);
  if (!visible) return null;
  return (
    <dialog
      ref={dialog}
      aria-label="Ende der Schreibzeit"
      onCancel={() => void command({ action: 'stop' })}
      className="m-auto w-full max-w-md rounded-xl border border-border bg-surface p-6 text-center text-ink shadow-xl backdrop:bg-black/40"
    >
      {state.dot !== 'aus' && (
        <div className="flex justify-center">
          <Dot
            expression={mode === 'finished' ? 'freudig' : 'ruhig'}
            size={112}
            className={
              mode === 'break' && state.dotPrefs.cmyIntensity !== 'aus'
                ? state.dotPrefs.cmyIntensity === 'deutlich'
                  ? 'lj-dot--cmy-deutlich'
                  : 'lj-dot--cmy-dezent'
                : ''
            }
          />
        </div>
      )}
      <h2 className="text-xl font-semibold">
        {mode === 'break'
          ? 'Pause ' + time(remaining)
          : mode === 'rested'
            ? 'Pause beendet'
            : 'Schreibzeit beendet'}
      </h2>
      {mode === 'finished' && reflectionEmpty(state.openJournal) && (
        <p className="mt-3 text-sm">
          Die Reflexion ist noch leer. Was würdest du beim nächsten Mal anders machen?
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-2 text-sm">
        {mode === 'finished' && (
          <button className={action} onClick={() => void command({ action: 'break' })}>
            5 Min. Pause
          </button>
        )}
        {mode !== 'break' && (
          <button className={action} onClick={() => void command({ action: 'continue' })}>
            Noch 10 Min.
          </button>
        )}
        <button
          className="rounded-md bg-action px-4 py-2 font-semibold text-white"
          onClick={() => void command({ action: 'stop' })}
        >
          Fertig
        </button>
      </div>
    </dialog>
  );
}
