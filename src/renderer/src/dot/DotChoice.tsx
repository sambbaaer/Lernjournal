import { useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { useCompact } from '../shell/use-compact';

import { DOT_MODES, type DotMode } from './dot-triggers';

// Nicht modal und ohne Fokuswechsel. Ein Klick ist bereits die Antwort.
// Das Kreuz bestätigt den bisherigen Wert, einschliesslich «Aus».
export function DotChoice({ mode, choose }: { mode: DotMode; choose: (mode: DotMode) => void }) {
  const { ref, compact } = useCompact(820);
  const [expanded, setExpanded] = useState(false);
  return (
    <div ref={ref} data-testid="dot-dock" className="mt-4">
      <section
        aria-labelledby="dot-question"
        className="rounded-xl border border-border bg-surface p-3 text-sm text-ink"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            choose(mode);
          }
        }}
      >
        <div className="flex items-center gap-2">
          <div aria-live="polite" className="flex-1">
            <p className="font-medium text-accent-strong">Ich bin Dot.</p>
            <h2 id="dot-question" className="text-base font-semibold">
              Wie oft soll ich auftauchen?
            </h2>
          </div>
          {compact && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              className="flex min-h-8 items-center gap-1 rounded-md px-2 text-accent-strong hover:bg-hover"
            >
              {DOT_MODES.find((item) => item.id === mode)?.label}
              <ChevronDown aria-hidden="true" size={16} className={expanded ? 'rotate-180' : ''} />
            </button>
          )}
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
        {(!compact || expanded) && (
          <>
            <div className="my-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-1">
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
          </>
        )}
      </section>
    </div>
  );
}
