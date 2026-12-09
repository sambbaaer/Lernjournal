// Fachbuch (AJ-11): persönliches Nachschlagewerk über alle Journale.
//
// Links die Themen (Kategorien) und Schlagwörter, rechts die Journale des
// gewählten Ausschnitts. Mit einem Suchbegriff werden daraus Treffer mit
// markiertem Textausschnitt. Ein Klick öffnet das Original in der Leseansicht.
//
// Die Titelleiste übergibt den Suchbegriff für die vollständige Trefferliste.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Search, SearchX, X } from 'lucide-react';
import { MIN_WORD_LENGTH, SEARCH_FIELD_LABELS, SEARCH_QUERY_MAX, type SearchHit } from '@shared/search';
import { useApp } from '../state/AppContext';
import { displayTitle, formatDate } from '../journal/actions';
import { FachbuchReader } from './FachbuchReader';
import { StatusBadge } from '../journal/StatusBadge';
import { handleRovingKeys } from '../shell/roving';
import { EmptyState } from '../views/EmptyState';
import { ViewFrame } from '../views/Views';
import type { Merkstelle } from '@shared/merkstellen';
import { MerkstellenList } from './MerkstellenList';
import { Marked, useJournalSearch } from './JournalSearch';
import { fachbegriff } from '@shared/fachwissen/erkennen';
import { useFachbegriffe } from '../fachwissen/useFachbegriffe';
import { TermCard } from '../fachwissen/TermCard';
import {
  countLabel,
  fachbuchItems,
  filterMerkstellen,
  relatedTags,
  sameScope,
  sanitizeScope,
  scopeLabel,
  topicOverview,
  visibleJournals,
  type FachbuchItem,
  type FachbuchScope,
} from './fachbuch-logic';

const NO_HITS: SearchHit[] = [];
const STATUS_HEADINGS = {
  completed: 'Abgeschlossene Journale',
  draft: 'Entwürfe',
  archived: 'Archivierte Journale',
};

function TopicButton({
  scope,
  current,
  label,
  count,
  onSelect,
}: {
  scope: FachbuchScope;
  current: FachbuchScope;
  label: string;
  count: number;
  onSelect: (s: FachbuchScope) => void;
}) {
  const selected = sameScope(scope, current);
  return (
    <button
      type="button"
      aria-current={selected ? 'true' : undefined}
      onClick={() => onSelect(scope)}
      title={label}
      // Auswahl zusätzlich mit Balken links (Windows-Kontrastmodus)
      className={`flex w-full items-center gap-2 border-l-[3px] px-2 py-1.5 text-left text-sm ${
        selected ? 'border-accent bg-selected font-semibold' : 'border-transparent hover:bg-hover'
      }`}
    >
      <span className={`min-w-0 flex-1 break-words ${count === 0 && !selected ? 'text-ink-muted' : ''}`}>
        {label}
      </span>
      <span className="shrink-0 tabular-nums text-ink-muted">
        {count}
        <span className="sr-only"> {count === 1 ? 'Journal' : 'Journale'}</span>
      </span>
    </button>
  );
}

function ResultEntry({
  item,
  names,
  tabbable,
  onFocus,
  onRead,
}: {
  item: FachbuchItem;
  names: { category: Map<string, string>; tag: Map<string, string> };
  tabbable: boolean;
  onFocus: () => void;
  onRead: (id: string) => void;
}) {
  const { journal: j, hit } = item;
  const assigned = [
    ...j.categoryIds.map((id) => names.category.get(id)),
    ...j.tagIds.map((id) => names.tag.get(id)),
  ].filter(Boolean);
  const title = hit?.title.trim() ? hit.title : j.title;
  return (
    <li>
      <button
        type="button"
        data-result
        data-journal-id={j.id}
        tabIndex={tabbable ? 0 : -1}
        onFocus={onFocus}
        onClick={() => onRead(j.id)}
        className="block min-h-12 w-full px-4 py-3 text-left hover:bg-hover"
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            className={`min-w-0 grow break-words ${title.trim() ? 'font-semibold' : 'italic text-ink-muted'}`}
          >
            {title.trim() ? <Marked text={title} /> : displayTitle(title)}
          </span>
          <span className="shrink-0 text-sm tabular-nums text-ink-muted">{formatDate(j.workDate)}</span>
          <StatusBadge status={j.status} />
          <ArrowRight aria-hidden="true" className="shrink-0 text-accent-strong" size={16} />
        </span>
        {hit?.snippet && (
          <span className="mt-1 block text-sm leading-relaxed">
            {hit.snippet.field === 'captions' && <span className="text-ink-muted">Bildlegende: </span>}
            <Marked text={hit.snippet.text} />
          </span>
        )}
        {(assigned.length > 0 || hit) && (
          <span className="mt-1 block text-xs text-ink-muted">
            {assigned.length > 0 && (
              <>
                <span className="sr-only">Zuordnungen: </span>
                {assigned.join(' · ')}
              </>
            )}
            {assigned.length > 0 && hit && ' – '}
            {hit && `Gefunden in: ${hit.matchedIn.map((f) => SEARCH_FIELD_LABELS[f]).join(', ')}`}
          </span>
        )}
      </button>
    </li>
  );
}

export function FachbuchView() {
  const { state, dispatch } = useApp();
  const { query, includeArchived } = state.fachbuch;
  const { taxonomy } = state;
  const termIndex = useFachbegriffe();
  // Fachbegriff-Ansicht ohne Erkennung (ausgeschaltet) → alle Journale
  const scope = useMemo<FachbuchScope>(() => {
    const raw = sanitizeScope(state.fachbuch.scope, taxonomy);
    return raw.kind === 'term' && !state.autoTerms ? { kind: 'all' } : raw;
  }, [state.fachbuch.scope, taxonomy, state.autoTerms]);
  const [allTerms, setAllTerms] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const change = (c: Partial<typeof state.fachbuch>) => dispatch({ type: 'fachbuchChanged', change: c });
  const [reading, setReading] = useState<{
    id: string;
    mark?: string;
    scope: FachbuchScope;
    query: string;
  } | null>(null);
  const currentReading =
    reading && sameScope(reading.scope, scope) && reading.query === query ? reading : null;

  function readJournal(id: string, mark?: string) {
    dispatch({ type: 'revealMerkstelle', id: mark ?? null });
    setReading({ id, mark, scope, query });
  }

  function backToOverview() {
    setReading(null);
    dispatch({ type: 'revealMerkstelle', id: null });
    dispatch({ type: 'requestFocus', target: 'fachbuch-results' });
  }

  useEffect(() => {
    if (state.focusRequest === 'fachbuch-results') {
      (headingRef.current ?? document.getElementById('document'))?.focus();
      dispatch({ type: 'requestFocus', target: null });
    }
  }, [state.focusRequest, dispatch]);

  // Merkstellen (AJ-33): bei jeder Änderung der Journalliste frisch laden
  const [merkstellen, setMerkstellen] = useState<Merkstelle[]>([]);
  useEffect(() => {
    let cancelled = false;
    void window.lernjournal.search.merkstellen().then((res) => {
      if (!cancelled && res.ok) setMerkstellen(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [state.journals]);
  const showMerkstellen = scope.kind === 'merkstellen';
  const shownMerkstellen = useMemo(
    () => filterMerkstellen(merkstellen, showMerkstellen ? query : '', includeArchived),
    [merkstellen, query, includeArchived, showMerkstellen],
  );
  const merkCount = useMemo(
    () => filterMerkstellen(merkstellen, '', includeArchived).length,
    [merkstellen, includeArchived],
  );

  // Volltextsuche im Hauptprozess, kurz nach dem letzten Tastendruck. Eine
  // spätere Eingabe verwirft die Antwort einer früheren (kein Wettlauf).
  // Nur Wörter mit mind. 3 Zeichen sind suchbar (Trigramm-Index). Solange
  // keines dabei ist, bleibt die Übersicht stehen, statt «0 Treffer» zu zeigen.
  // In den Merkstellen filtert die Eingabe die Liste (keine Volltextsuche)
  const search = useJournalSearch(query, includeArchived, !showMerkstellen);
  const trimmed = showMerkstellen ? '' : search.term;
  const tooShort = trimmed === '' && query.trim() !== '';
  const result = showMerkstellen ? null : search.result;
  const pending = !showMerkstellen && search.pending;
  const failed = !showMerkstellen && search.failed;
  // Bis die Antwort da ist, bleiben die bisherigen Treffer stehen (kein Flackern)
  const hits = trimmed ? (result?.hits ?? NO_HITS) : null;

  const visible = useMemo(
    () => visibleJournals(state.journals, includeArchived),
    [state.journals, includeArchived],
  );
  const overview = useMemo(() => topicOverview(visible, taxonomy), [visible, taxonomy]);
  const termJournals = termIndex?.nachBegriff;
  const { items, outsideScope } = useMemo(
    () => fachbuchItems(visible, scope, hits, termJournals),
    [visible, scope, hits, termJournals],
  );
  // Erkannte Fachbegriffe der sichtbaren Journale, häufigste zuerst
  const termOverview = useMemo(() => {
    if (!termIndex) return [];
    const visibleIds = new Set(visible.map((j) => j.id));
    return [...termIndex.nachBegriff.entries()]
      .map(([id, journalIds]) => ({
        id,
        name: fachbegriff(id)?.name ?? id,
        count: journalIds.filter((j) => visibleIds.has(j)).length,
      }))
      .filter((t) => t.count > 0)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de-CH'));
  }, [termIndex, visible]);
  const detectedTerms = useMemo(() => new Set(termOverview.map((t) => t.id)), [termOverview]);
  const TERM_PREVIEW = 10;
  const shownTerms = allTerms ? termOverview : termOverview.slice(0, TERM_PREVIEW);
  const related = useMemo(
    () =>
      hits
        ? []
        : relatedTags(
            items.map((i) => i.journal),
            scope,
            taxonomy,
          ),
    [hits, items, scope, taxonomy],
  );
  const names = useMemo(
    () => ({
      category: new Map(taxonomy.categories.map((c) => [c.id, c.name])),
      tag: new Map(taxonomy.tags.map((t) => [t.id, t.name])),
    }),
    [taxonomy],
  );

  // Pfeiltasten-Navigation in der Trefferliste: nur ein Eintrag per Tab erreichbar
  const [active, setActive] = useState(0);
  const activeIndex = active < items.length ? active : 0;

  const selectScope = (s: FachbuchScope) => {
    setReading(null);
    change({ scope: s });
    setActive(0);
  };

  const heading = scopeLabel(scope, taxonomy);
  const summary = showMerkstellen
    ? countLabel(shownMerkstellen.length, 'Merkstelle', 'Merkstellen')
    : tooShort
      ? `Suchbegriffe ab ${MIN_WORD_LENGTH} Zeichen eingeben.`
      : pending
        ? 'Sucht …'
        : hits
          ? `${countLabel(items.length, 'Treffer', 'Treffer')} für «${trimmed}»`
          : countLabel(items.length, 'Journal', 'Journale');

  return (
    <ViewFrame
      title="Fachbuch"
      actions={
        <label className="flex min-h-9 w-full items-center gap-2 rounded-md border border-border-strong bg-surface px-3 sm:max-w-72">
          <Search aria-hidden="true" size={16} className="shrink-0 text-ink-muted" />
          <span className="sr-only">Im Fachbuch suchen</span>
          <input
            type="search"
            maxLength={SEARCH_QUERY_MAX}
            value={query}
            placeholder="Im Fachbuch suchen"
            className="min-w-0 grow bg-transparent py-1.5 text-sm"
            onChange={(event) => {
              setReading(null);
              change({ query: event.target.value });
            }}
          />
        </label>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {trimmed ? (
          <button
            type="button"
            onClick={() => {
              setReading(null);
              change({ query: '' });
              headingRef.current?.focus();
            }}
            className="flex max-w-full items-center gap-2 rounded-md border border-border bg-selected px-3 py-1.5 text-sm hover:bg-hover"
          >
            <Search aria-hidden="true" size={15} className="shrink-0" />
            <span className="truncate">{trimmed}</span>
            <X aria-hidden="true" size={15} className="shrink-0" />
            <span className="sr-only"> – Suche zurücksetzen</span>
          </button>
        ) : (
          <span />
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => {
              setReading(null);
              change({ includeArchived: e.target.checked });
            }}
            className="size-4 accent-accent"
          />
          Archivierte einbeziehen
        </label>
      </div>

      {state.journals.length === 0 ? (
        <EmptyState icon={BookOpen} title="Dein persönliches Fachbuch">
          Alle Journale, geordnet nach Themen und Schlagwörtern und durchsuchbar – ohne doppelte Inhalte.
          Während der IPA darfst du deine Lerndokumentation als Hilfsmittel verwenden.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-6 min-[680px]:grid-cols-[minmax(9rem,14rem)_minmax(0,1fr)]">
          <nav
            aria-label="Themen und Schlagwörter"
            className="space-y-5 rounded-md border border-border bg-surface p-3"
          >
            <div>
              <h2 id="fachbuch-topics" className="mb-1 px-2 text-sm font-semibold">
                Themen
              </h2>
              <ul aria-labelledby="fachbuch-topics">
                <li>
                  <TopicButton
                    scope={{ kind: 'all' }}
                    current={scope}
                    label="Alle Journale"
                    count={overview.total}
                    onSelect={selectScope}
                  />
                </li>
                {overview.categories
                  .filter((c) => c.count > 0 || (scope.kind === 'category' && scope.id === c.id))
                  .map((c) => (
                    <li key={c.id}>
                      <TopicButton
                        scope={{ kind: 'category', id: c.id }}
                        current={scope}
                        label={c.name}
                        count={c.count}
                        onSelect={selectScope}
                      />
                    </li>
                  ))}
                {overview.uncategorized > 0 && (
                  <li>
                    <TopicButton
                      scope={{ kind: 'uncategorized' }}
                      current={scope}
                      label="Ohne Kategorie"
                      count={overview.uncategorized}
                      onSelect={selectScope}
                    />
                  </li>
                )}
              </ul>
            </div>
            <div>
              <h2 id="fachbuch-marks" className="mb-1 px-2 text-sm font-semibold">
                Nachschlagen
              </h2>
              <ul aria-labelledby="fachbuch-marks">
                <li>
                  <TopicButton
                    scope={{ kind: 'merkstellen' }}
                    current={scope}
                    label="Merkstellen"
                    count={merkCount}
                    onSelect={selectScope}
                  />
                </li>
              </ul>
            </div>
            {termOverview.length > 0 && (
              <div>
                <h2 id="fachbuch-terms" className="mb-1 px-2 text-sm font-semibold">
                  Fachbegriffe
                </h2>
                <ul aria-labelledby="fachbuch-terms">
                  {shownTerms.map((t) => (
                    <li key={t.id}>
                      <TopicButton
                        scope={{ kind: 'term', id: t.id }}
                        current={scope}
                        label={t.name}
                        count={t.count}
                        onSelect={selectScope}
                      />
                    </li>
                  ))}
                </ul>
                {termOverview.length > TERM_PREVIEW && (
                  <button
                    type="button"
                    aria-expanded={allTerms}
                    onClick={() => setAllTerms(!allTerms)}
                    className="mt-1 px-2 text-sm text-accent underline hover:bg-hover"
                  >
                    {allTerms ? 'Weniger anzeigen' : `Alle ${termOverview.length} anzeigen`}
                  </button>
                )}
              </div>
            )}
            {overview.tags.length > 0 && (
              <div>
                <h2 id="fachbuch-tags" className="mb-1 px-2 text-sm font-semibold">
                  Schlagwörter
                </h2>
                <ul aria-labelledby="fachbuch-tags">
                  {overview.tags.map((t) => (
                    <li key={t.id}>
                      <TopicButton
                        scope={{ kind: 'tag', id: t.id }}
                        current={scope}
                        label={t.name}
                        count={t.count}
                        onSelect={selectScope}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </nav>

          {currentReading ? (
            <FachbuchReader
              key={currentReading.id}
              id={currentReading.id}
              revealMark={currentReading.mark}
              onBack={backToOverview}
              onReadJournal={readJournal}
            />
          ) : (
            <section aria-labelledby="fachbuch-heading" className="min-w-0 space-y-3">
              <div>
                <h2 ref={headingRef} tabIndex={-1} id="fachbuch-heading" className="text-lg font-semibold">
                  {heading}
                </h2>
                {/* Anzahl wird Screenreadern angesagt, sobald die Suche fertig ist */}
                <p role="status" className="text-sm text-ink-muted" aria-busy={pending || undefined}>
                  {failed ? 'Suche fehlgeschlagen. Bitte erneut versuchen.' : summary}
                  {hits && result?.truncated && ' (nur die besten werden angezeigt)'}
                </p>
              </div>

              {showMerkstellen ? (
                <MerkstellenList items={shownMerkstellen} query={query} onRead={readJournal} />
              ) : (
                <>
                  {scope.kind === 'term' && (
                    <TermCard
                      id={scope.id}
                      detected={detectedTerms}
                      onSelect={(id) => selectScope({ kind: 'term', id })}
                    />
                  )}
                  {related.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-ink-muted">
                        {scope.kind === 'tag' ? 'Oft zusammen mit:' : 'Häufige Schlagwörter:'}
                      </span>
                      {related.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => selectScope({ kind: 'tag', id: t.id })}
                          className="rounded-full border border-border-strong bg-surface px-2.5 py-0.5 hover:bg-hover"
                        >
                          {t.name} <span className="text-ink-muted">({t.count})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {items.length > 0 ? (
                    <ul
                      aria-label={hits ? 'Treffer' : 'Journale'}
                      onKeyDown={(e) => handleRovingKeys(e, 'vertical', '[data-result]')}
                      className="divide-y divide-border-subtle rounded-md border border-border bg-surface"
                    >
                      {items.map((item, i) => (
                        <Fragment key={item.journal.id}>
                          {item.journal.status !== items[i - 1]?.journal.status && (
                            <li className="bg-ribbon px-4 py-2">
                              <h3 className="text-sm font-semibold">
                                {STATUS_HEADINGS[item.journal.status]}
                              </h3>
                            </li>
                          )}
                          <ResultEntry
                            item={item}
                            names={names}
                            tabbable={i === activeIndex}
                            onFocus={() => setActive(i)}
                            onRead={readJournal}
                          />
                        </Fragment>
                      ))}
                    </ul>
                  ) : hits ? (
                    !pending && (
                      <EmptyState icon={SearchX} title={`Keine Treffer für «${trimmed}»`}>
                        Auch Wortteile werden gefunden: «messung» findet «Farbmessung». Fehlt ein Journal,
                        obwohl der Begriff darin steht? In den Einstellungen lässt sich der Suchindex neu
                        aufbauen.
                      </EmptyState>
                    )
                  ) : (
                    <p className="rounded-md border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-ink-muted">
                      {scope.kind === 'uncategorized'
                        ? 'Alle Journale sind einer Kategorie zugeordnet.'
                        : scope.kind === 'term'
                          ? 'Kein sichtbares Journal enthält diesen Begriff (archivierte einbeziehen?).'
                          : 'Noch keine Journale hier. Kategorien und Schlagwörter ordnest du im Journal zu (Register «Journal»).'}
                    </p>
                  )}

                  {hits && outsideScope > 0 && (
                    <p className="text-sm">
                      {countLabel(outsideScope, 'weiterer Treffer', 'weitere Treffer')} ausserhalb von «
                      {heading}».{' '}
                      <button
                        type="button"
                        onClick={() => selectScope({ kind: 'all' })}
                        className="text-accent underline hover:bg-hover"
                      >
                        In allen Journalen suchen
                      </button>
                    </p>
                  )}
                </>
              )}
            </section>
          )}
        </div>
      )}
    </ViewFrame>
  );
}
