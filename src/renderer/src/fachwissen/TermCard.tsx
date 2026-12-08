// Fachbuch: Karte eines automatisch erkannten Fachbegriffs (ADR 0014) –
// Kurzerklärung, verwandte Begriffe, Leistungsziele und passende Dossiers.
// Die Journale dazu zeigt das Fachbuch darunter wie bei einem Schlagwort.
import { BookMarked, GraduationCap, Lightbulb } from 'lucide-react';
import { fachbegriff, leistungsziel } from '@shared/fachwissen/erkennen';

const LERNORT = { betrieb: 'Betrieb', schule: 'Berufsfachschule' } as const;

export function TermCard({
  id,
  detected,
  onSelect,
}: {
  id: string;
  // Begriffe, die in den eigenen Journalen vorkommen (nur diese sind anwählbar)
  detected: ReadonlySet<string>;
  onSelect: (id: string) => void;
}) {
  const b = fachbegriff(id);
  if (!b) return null;
  const ziele = b.ziele.map(leistungsziel).filter((z) => z !== null);
  const related = b.siehe.map((s) => fachbegriff(s)).filter((x) => x !== undefined);
  return (
    <div className="space-y-3 rounded-md border border-border bg-surface px-4 py-3 text-sm">
      {b.kurz ? (
        <p className="flex gap-2 leading-relaxed">
          <Lightbulb aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-accent-strong" />
          <span>
            {b.kurz} <span className="text-xs text-ink-muted">(Glossar Ben-Wiki)</span>
          </span>
        </p>
      ) : (
        <p className="flex gap-2 text-ink-muted">
          <Lightbulb aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
          <span>Fachbegriff aus dem Fachlexikon – Erklärungen findest du im Dossier.</span>
        </p>
      )}
      {related.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-ink-muted">Siehe auch:</span>
          {related.map((r) =>
            detected.has(r.id) ? (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelect(r.id)}
                className="rounded-full border border-border-strong px-2.5 py-0.5 hover:bg-hover"
              >
                {r.name}
              </button>
            ) : (
              <span
                key={r.id}
                className="rounded-full border border-dashed border-border px-2.5 py-0.5 text-ink-muted"
              >
                {r.name}
              </span>
            ),
          )}
        </div>
      )}
      {ziele.length > 0 && (
        <div>
          <h3 className="mb-1 flex items-center gap-1.5 font-semibold">
            <GraduationCap aria-hidden="true" size={16} /> Bildungsplan
          </h3>
          <ul className="space-y-1">
            {ziele.map((z) => (
              <li key={z.id} className="leading-snug">
                <span className="font-semibold tabular-nums">{z.id}</span>{' '}
                <span className="text-ink-muted">
                  ({z.stufe}, {LERNORT[z.lernort]})
                </span>{' '}
                {z.text}
              </li>
            ))}
          </ul>
        </div>
      )}
      {b.dossiers.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5">
          <BookMarked aria-hidden="true" size={16} className="shrink-0" />
          <span className="text-ink-muted">Dossier:</span>
          {b.dossiers.map((d, i) => (
            <span key={d}>
              «{d}»{i < b.dossiers.length - 1 ? ',' : ''}
            </span>
          ))}
        </p>
      )}
      <p className="text-xs text-ink-muted">
        Automatisch erkannt. Hinweis, keine amtliche Zuordnung – ausschalten unter Einstellungen.
      </p>
    </div>
  );
}
