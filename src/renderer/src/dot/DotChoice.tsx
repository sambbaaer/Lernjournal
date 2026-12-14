import { Check, X } from 'lucide-react';
import { Dot } from './Dot';
import { DOT_MODES, type DotMode } from './dot-triggers';

// Nicht modal und ohne Fokuswechsel. Ein Klick ist bereits die Antwort.
// Das Kreuz bestätigt den bisherigen Wert, einschliesslich «Aus».
export function DotChoice({ mode, choose }: { mode: DotMode; choose: (mode: DotMode) => void }) {
  return (
    <div className="lj-dot-dock" data-testid="dot-dock">
      <section
        aria-labelledby="dot-question"
        className="lj-dot-bubble lj-dot-choice rounded-xl border border-border-strong bg-surface p-4 text-sm text-ink shadow-xl"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            choose(mode);
          }
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div aria-live="polite">
            <p className="font-medium text-accent-strong">Hallo, ich bin Dot!</p>
            <h2 id="dot-question" className="text-base font-semibold">
              Wie oft soll ich auftauchen?
            </h2>
          </div>
          <button
            type="button"
            className="rounded-md p-1.5 hover:bg-hover"
            aria-label="Bisherige Auswahl behalten"
            title="Bisherige Auswahl behalten"
            onClick={() => choose(mode)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="my-3 grid gap-1">
          {DOT_MODES.map(({ id, label, detail }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => choose(id)}
              className={
                'flex items-center gap-2 rounded-lg border px-3 py-2 text-left ' +
                (mode === id ? 'border-accent bg-selected' : 'border-transparent hover:bg-hover')
              }
            >
              <span className="flex-1">
                <span className="flex items-center gap-2 font-semibold">
                  {label}
                  {id === 'lebendig' && (
                    <span className="rounded bg-action px-1.5 text-xs font-medium text-white">Neu</span>
                  )}
                </span>
                <span className="block text-xs leading-4 text-ink-muted">{detail}</span>
              </span>
              {id === mode && <Check size={17} aria-hidden="true" className="text-accent-strong" />}
            </button>
          ))}
        </div>
        <p className="border-t border-border pt-2 text-xs text-ink-muted">
          Du kannst das jederzeit unter «Einstellungen → Dot» feinjustieren.
        </p>
      </section>
      <Dot expression="freudig" idleBlink={mode !== 'aus'} size={96} />
    </div>
  );
}
