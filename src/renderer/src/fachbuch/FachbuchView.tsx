import { useDot } from '../dot/DotProvider';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Search, SearchX, X } from 'lucide-react';
import { MIN_WORD_LENGTH, SEARCH_FIELD_LABELS, SEARCH_QUERY_MAX, type SearchHit } from '@shared/search';
import type { Merkstelle } from '@shared/merkstellen';
import { fachbegriff } from '@shared/fachwissen/erkennen';
import { TermCard } from '../fachwissen/TermCard';
import { useFachbegriffe } from '../fachwissen/useFachbegriffe';
import { displayTitle, formatDate } from '../journal/actions';
import { StatusBadge } from '../journal/StatusBadge';
import { handleRovingKeys } from '../shell/roving';
import { useApp } from '../state/AppContext';
import { EmptyState } from '../views/EmptyState';
import { ViewFrame } from '../views/Views';
import { FachbuchContents, FachbuchIndex, FachbuchNavigation } from './FachbuchContents';
import { FachbuchReader } from './FachbuchReader';
import { Marked, useJournalSearch } from './JournalSearch';
import { MerkstellenList } from './MerkstellenList';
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
const ALL = { kind: 'all' } as const;
const STATUS_HEADINGS = {
  completed: 'Abgeschlossene Journale',
  draft: 'Entwürfe',
  archived: 'Archivierte Journale',
};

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
    <button
      type="button"
      data-result
      data-journal-id={j.id}
      tabIndex={tabbable ? 0 : -1}
      onFocus={onFocus}
      onClick={() => onRead(j.id)}
      className="fachbuch-result"
    >
      <span className="flex items-start gap-3">
        <span className="fachbuch-entry-title min-w-0 flex-1 [overflow-wrap:anywhere]">
          {title.trim() ? <Marked text={title} /> : displayTitle(title)}
        </span>
        <ArrowRight aria-hidden="true" className="mt-1 shrink-0 text-accent-strong" size={17} />
      </span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="tabular-nums text-ink-muted">{formatDate(j.workDate)}</span>
        {j.uek && <span className="font-semibold text-accent-strong">üK-Arbeit</span>}
        <StatusBadge status={j.status} />
      </span>
      {hit?.snippet && (
        <span className="block text-sm leading-relaxed">
          {hit.snippet.field === 'captions' && <span className="text-ink-muted">Bildlegende: </span>}
          <Marked text={hit.snippet.text} />
        </span>
      )}
      {(assigned.length > 0 || hit) && (
        <span className="block text-xs text-ink-muted">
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
  );
}

export function FachbuchView() {
  const { state, dispatch } = useApp();
  const { query, includeArchived } = state.fachbuch;
  const { taxonomy } = state;
  const termIndex = useFachbegriffe();
  const scope = useMemo<FachbuchScope>(() => {
    const raw = sanitizeScope(state.fachbuch.scope, taxonomy);
    if (!state.autoTerms && (raw.kind === 'term' || raw.kind === 'terms')) return { kind: 'contents' };
    return raw.kind === 'contents' && query.trim() ? ALL : raw;
  }, [state.fachbuch.scope, taxonomy, state.autoTerms, query]);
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
  const [activeId, setActiveId] = useState<string | null>(null);

  function readJournal(id: string, mark?: string) {
    dispatch({ type: 'revealMerkstelle', id: mark ?? null });
    setActiveId(id);
    setReading({ id, mark, scope, query });
  }

  function closeReader() {
    setReading(null);
    dispatch({ type: 'revealMerkstelle', id: null });
  }

  function backToOverview() {
    closeReader();
    dispatch({ type: 'requestFocus', target: 'fachbuch-results' });
  }

  useEffect(() => {
    if (state.focusRequest === 'fachbuch-results') {
      (headingRef.current ?? document.getElementById('document'))?.focus();
      dispatch({ type: 'requestFocus', target: null });
    }
  }, [state.focusRequest, dispatch]);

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
  const showIndex = scope.kind === 'terms' || scope.kind === 'tags';
  const visibleMarks = useMemo(
    () => filterMerkstellen(merkstellen, '', includeArchived),
    [merkstellen, includeArchived],
  );
  const shownMerkstellen = useMemo(
    () => (showMerkstellen ? filterMerkstellen(visibleMarks, query, true) : visibleMarks),
    [visibleMarks, query, showMerkstellen],
  );
  const search = useJournalSearch(query, includeArchived, !showMerkstellen && !showIndex);
  const trimmed = showMerkstellen || showIndex ? '' : search.term;
  const pending = Boolean(trimmed && search.pending);
  const hits = trimmed ? (search.result?.hits ?? NO_HITS) : null;

  const visible = useMemo(
    () => visibleJournals(state.journals, includeArchived),
    [state.journals, includeArchived],
  );
  const overview = useMemo(() => topicOverview(visible, taxonomy), [visible, taxonomy]);
  const uekCount = visible.filter(({ uek }) => uek).length;
  const chapters = overview.categories
    .filter((c) => c.count > 0 || (scope.kind === 'category' && scope.id === c.id))
    .map(({ id, name, count }) => ({ name, count, scope: { kind: 'category', id } as const }));
  const chapterOptions: { name: string; count: number; scope: FachbuchScope }[] = [...chapters];
  if (overview.uncategorized > 0 || scope.kind === 'uncategorized') {
    chapterOptions.push({
      name: 'Ohne Kategorie',
      count: overview.uncategorized,
      scope: { kind: 'uncategorized' },
    });
  }

  const termJournals = termIndex?.nachBegriff;
  const { items, outsideScope } = useMemo(
    () => fachbuchItems(visible, scope, hits, termJournals),
    [visible, scope, hits, termJournals],
  );
  const termOverview = useMemo(() => {
    if (!termIndex) return [];
    const visibleIds = new Set(visible.map((j) => j.id));
    return [...termIndex.nachBegriff.entries()]
      .map(([id, journalIds]) => ({
        id,
        name: fachbegriff(id)?.name ?? id,
        count: journalIds.filter((j) => visibleIds.has(j)).length,
      }))
      .filter((term) => term.count > 0);
  }, [termIndex, visible]);
  const detectedTerms = useMemo(() => new Set(termOverview.map((t) => t.id)), [termOverview]);
  const related = useMemo(
    () =>
      hits
        ? []
        : relatedTags(
            items.map(({ journal }) => journal),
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
  const active = items.some(({ journal }) => journal.id === activeId) ? activeId : items[0]?.journal.id;

  function selectScope(next: FachbuchScope, options?: { preserveQuery?: boolean; keepFocus?: boolean }) {
    closeReader();
    change({ scope: next, ...(!options?.preserveQuery && { query: '' }) });
    setActiveId(null);
    if (!options?.keepFocus) dispatch({ type: 'requestFocus', target: 'fachbuch-results' });
  }

  const heading = scopeLabel(scope, taxonomy);
  const summary = showMerkstellen
    ? countLabel(shownMerkstellen.length, 'Merkstelle', 'Merkstellen')
    : pending
      ? 'Sucht …'
      : hits
        ? `${countLabel(items.length, 'Treffer', 'Treffer')} für «${trimmed}»`
        : query.trim()
          ? `Suchbegriffe ab ${MIN_WORD_LENGTH} Zeichen eingeben.`
          : countLabel(items.length, 'Journal', 'Journale');
  const { emit } = useDot();
  useEffect(() => {
    if (hits && !items.length && !pending && !search.failed) emit({ type: 'keine-treffer' });
  }, [hits, items.length, pending, search.failed, emit]);
  const readIndex =
    currentReading && !showMerkstellen
      ? items.findIndex(({ journal }) => journal.id === currentReading.id)
      : -1;

  return (
    <ViewFrame
      title="Fachbuch"
      actions={
        <div className="flex min-h-10 w-full min-w-0 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 sm:max-w-md">
          <Search aria-hidden="true" size={17} className="shrink-0 text-ink-muted" />
          <input
            type="search"
            aria-label="Im Fachbuch suchen"
            data-reading={Boolean(currentReading)}
            maxLength={SEARCH_QUERY_MAX}
            value={query}
            placeholder={showIndex || showMerkstellen ? 'Im Register suchen' : 'Im Fachbuch suchen'}
            className="min-w-0 grow bg-transparent py-1.5 text-sm [&::-webkit-search-cancel-button]:hidden"
            onChange={(event) => {
              closeReader();
              change({ query: event.target.value });
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Suche zurücksetzen"
              className="grid size-7 shrink-0 place-items-center rounded-md text-ink-muted hover:bg-hover"
              onClick={() => {
                closeReader();
                change({ query: '' });
                dispatch({ type: 'requestFocus', target: 'fachbuch-results' });
              }}
            >
              <X aria-hidden="true" size={16} />
            </button>
          )}
        </div>
      }
    >
      <FachbuchNavigation
        chapters={chapterOptions}
        scope={scope}
        archived={includeArchived}
        showTerms={state.autoTerms}
        showUek={uekCount > 0 || scope.kind === 'uek'}
        onSelect={selectScope}
        onSelectChapter={(chapter) => selectScope(chapter, { preserveQuery: true, keepFocus: true })}
        onArchive={(checked) => {
          closeReader();
          change({ includeArchived: checked });
        }}
      />

      {scope.kind === 'contents' ? (
        <div className="space-y-5">
          {state.journalsLoaded && !state.journals.length && (
            <EmptyState icon={BookOpen} title="Dein persönliches Fachbuch">
              Sobald du Journale schreibst, findest du sie hier nach Themen geordnet.
            </EmptyState>
          )}
          <FachbuchContents
            chapters={chapterOptions}
            total={overview.total}
            uekCount={uekCount}
            marks={visibleMarks.length}
            terms={state.autoTerms ? termOverview.length : null}
            tags={overview.tags.length}
            onSelect={selectScope}
            headingRef={headingRef}
          />
        </div>
      ) : currentReading ? (
        <FachbuchReader
          key={currentReading.id}
          id={currentReading.id}
          revealMark={currentReading.mark}
          onBack={backToOverview}
          onReadJournal={readJournal}
          chapter={heading}
          previous={readIndex > 0 ? items[readIndex - 1]?.journal : undefined}
          next={readIndex >= 0 ? items[readIndex + 1]?.journal : undefined}
          position={readIndex >= 0 ? { current: readIndex + 1, total: items.length } : undefined}
        />
      ) : (
        <section aria-labelledby="fachbuch-heading" className="fachbuch-folio min-w-0 space-y-5">
          <header>
            <h2 ref={headingRef} tabIndex={-1} id="fachbuch-heading" className="fachbuch-title">
              {heading}
            </h2>
            {!showIndex && (
              <p role="status" className="mt-1 text-sm text-ink-muted" aria-busy={pending || undefined}>
                {trimmed && search.failed ? 'Suche fehlgeschlagen. Bitte erneut versuchen.' : summary}
                {hits && search.result?.truncated && ' (nur die besten werden angezeigt)'}
              </p>
            )}
          </header>
          {showIndex ? (
            <FachbuchIndex
              label={heading}
              entries={scope.kind === 'terms' ? termOverview : overview.tags}
              query={query}
              onSelect={(id) => selectScope({ kind: scope.kind === 'terms' ? 'term' : 'tag', id })}
            />
          ) : showMerkstellen ? (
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
                    {scope.kind === 'tag' ? 'Oft zusammen mit' : 'Häufige Schlagwörter'}
                  </span>
                  {related.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectScope({ kind: 'tag', id: t.id })}
                      className="min-h-6 rounded-full border border-border-strong bg-surface px-2.5 hover:bg-hover"
                    >
                      {t.name} <span className="text-ink-muted">({t.count})</span>
                    </button>
                  ))}
                </div>
              )}
              {items.length > 0 ? (
                <ul
                  aria-label={hits ? 'Treffer' : 'Journale'}
                  onKeyDown={(event) =>
                    handleRovingKeys(
                      event,
                      event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? 'horizontal' : 'vertical',
                      '[data-result]',
                    )
                  }
                  className="fachbuch-grid"
                >
                  {items.flatMap((item, index) => {
                    const status = item.journal.status;
                    const entry = (
                      <li key={item.journal.id} className="min-w-0">
                        <ResultEntry
                          item={item}
                          names={names}
                          tabbable={active === item.journal.id}
                          onFocus={() => setActiveId(item.journal.id)}
                          onRead={readJournal}
                        />
                      </li>
                    );
                    return status === items[index - 1]?.journal.status
                      ? [entry]
                      : [
                          <li key={status} className="col-span-full">
                            <h3 className="border-b border-border pb-1 text-sm font-semibold">
                              {STATUS_HEADINGS[status]}
                            </h3>
                          </li>,
                          entry,
                        ];
                  })}
                </ul>
              ) : hits ? (
                !pending &&
                !search.failed && (
                  <EmptyState icon={SearchX} title={`Keine Treffer für «${trimmed}»`}>
                    Auch Wortteile werden gefunden. «messung» findet zum Beispiel «Farbmessung».
                  </EmptyState>
                )
              ) : (
                <p className="text-sm text-ink-muted">In diesem Kapitel gibt es keine sichtbaren Journale.</p>
              )}

              {hits && outsideScope > 0 && (
                <p className="text-sm">
                  {countLabel(outsideScope, 'weiterer Treffer', 'weitere Treffer')} ausserhalb von «{heading}
                  ».{' '}
                  <button
                    type="button"
                    onClick={() => selectScope(ALL, { preserveQuery: true })}
                    className="text-accent-strong underline hover:bg-hover"
                  >
                    In allen Journalen suchen
                  </button>
                </p>
              )}
            </>
          )}
        </section>
      )}
    </ViewFrame>
  );
}
