// Merkstellen im Fachbuch (AJ-33): Register der markierten Stellen aller
// Journale, nach Fachbegriff A–Z. Jeder Eintrag zeigt den markierten Text,
// den Absatz drumherum und führt mit einem Klick zur Stelle im Journal.
// Der Text steht nur im Journal – hier wird nichts kopiert oder gespeichert.
import { useId } from 'react';
import { BookmarkCheck } from 'lucide-react';
import type { Merkstelle } from '@shared/merkstellen';
import { displayTitle, formatDate } from '../journal/actions';
import { StatusBadge } from '../journal/StatusBadge';
import { EmptyState } from '../views/EmptyState';
import { useApp } from '../state/AppContext';
import { groupByLetter } from './fachbuch-logic';
import { LetterNavigation } from './FachbuchContents';

export function MerkstellenList({
  items,
  query,
  onRead,
}: {
  items: Merkstelle[];
  query: string;
  onRead: (id: string, mark: string) => void;
}) {
  const { state } = useApp();
  const prefix = useId();
  const uekIds = new Set(state.journals.filter(({ uek }) => uek).map(({ id }) => id));
  if (items.length === 0) {
    return query.trim() ? (
      <p className="rounded-md border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-ink-muted">
        Keine Merkstelle passt zu «{query.trim()}».
      </p>
    ) : (
      <EmptyState icon={BookmarkCheck} title="Noch keine Merkstellen">
        Markiere im Journal einen Satz, eine Regel oder Messwerte und wähle «Einfügen → Merkstelle». Die
        Stelle erscheint hier unter ihrem Fachbegriff – der Text bleibt im Journal.
      </EmptyState>
    );
  }
  const groups = groupByLetter(items, ({ term }) => term);
  return (
    <div className="space-y-4">
      <LetterNavigation prefix={prefix} label="Merkstellen" letters={groups.map(({ letter }) => letter)} />
      {groups.map((group) => (
        <section key={group.letter} aria-label={`Buchstabe ${group.letter}`}>
          <h3 id={`${prefix}-${group.letter}`} tabIndex={-1} className="fachbuch-title mb-1">
            {group.letter}
          </h3>
          <ul className="divide-y divide-border-subtle rounded-md border border-border bg-surface">
            {group.items.map((m) => (
              <li key={m.id} className="space-y-1 px-4 py-3">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  <span>{m.term}</span>
                  {uekIds.has(m.journalId) && (
                    <span className="text-xs font-semibold text-accent-strong">üK-Arbeit</span>
                  )}
                  {m.status !== 'completed' && <StatusBadge status={m.status} />}
                </p>
                {m.text && m.text !== m.term && <p className="text-sm">«{m.text}»</p>}
                {m.context && m.context !== m.text && <p className="text-sm text-ink-muted">{m.context}</p>}
                <button
                  type="button"
                  onClick={() => onRead(m.journalId, m.id)}
                  className="inline-block min-h-6 text-sm text-accent-strong underline hover:bg-hover"
                >
                  Im Journal «{displayTitle(m.journalTitle)}» ({formatDate(m.workDate)}) öffnen
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
