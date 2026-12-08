// Journal: automatisch erkannte Fachbegriffe und Journale, die dieselben
// Begriffe behandeln (ADR 0014). Erscheint nur, wenn die Erkennung an ist und
// im gespeicherten Text etwas gefunden wurde. Der Text selbst bleibt unverändert.
import { useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { fachbegriff, verwandteJournale } from '@shared/fachwissen/erkennen';
import { displayTitle, formatDate, openJournal } from '../journal/actions';
import { useApp } from '../state/AppContext';
import { useFachbegriffe } from './useFachbegriffe';

export function JournalTerms({ journalId }: { journalId: string }) {
  const { state, dispatch } = useApp();
  const index = useFachbegriffe();
  const byId = useMemo(() => new Map(state.journals.map((j) => [j.id, j])), [state.journals]);
  const terms = index?.nachJournal.get(journalId) ?? [];
  const related = useMemo(
    () =>
      index
        ? verwandteJournale(index, journalId, (id) => byId.get(id)?.status !== 'archived' && byId.has(id))
        : [],
    [index, journalId, byId],
  );
  if (!index || terms.length === 0) return null;

  const showTerm = (id: string) => {
    dispatch({ type: 'fachbuchChanged', change: { scope: { kind: 'term', id }, query: '' } });
    dispatch({ type: 'navigate', view: 'fachbuch' });
  };

  return (
    <aside
      aria-labelledby="journal-terms-heading"
      className="mt-4 rounded-md border border-border bg-surface px-4 py-3 text-sm"
    >
      <h2 id="journal-terms-heading" className="flex items-center gap-1.5 font-semibold">
        <Sparkles aria-hidden="true" size={15} className="text-accent-strong" /> Fachbegriffe in diesem
        Journal
      </h2>
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Fachbegriffe">
        {terms.map((t) => (
          <li key={t}>
            <button
              type="button"
              onClick={() => showTerm(t)}
              title="Im Fachbuch nachschlagen"
              className="rounded-full border border-border-strong bg-surface px-2.5 py-0.5 hover:bg-hover"
            >
              {fachbegriff(t)?.name ?? t}
            </button>
          </li>
        ))}
      </ul>
      {related.length > 0 && (
        <>
          <h3 className="mt-3 font-semibold">Passt dazu</h3>
          <ul className="mt-1 space-y-0.5">
            {related.map((r) => {
              const j = byId.get(r.id)!;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => void openJournal(dispatch, r.id)}
                    className="w-full rounded-sm px-1 py-1 text-left hover:bg-hover"
                  >
                    <span className={j.title.trim() ? 'font-medium' : 'italic text-ink-muted'}>
                      {displayTitle(j.title)}
                    </span>{' '}
                    <span className="text-ink-muted">
                      · {formatDate(j.workDate)} · gemeinsam:{' '}
                      {r.gemeinsam.map((t) => fachbegriff(t)?.name ?? t).join(', ')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </aside>
  );
}
