import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useDot } from '../dot/DotProvider';
import { ArrowRight, FileText, Search } from 'lucide-react';
import { MIN_WORD_LENGTH, SEARCH_FIELD_LABELS, SEARCH_QUERY_MAX, type SearchHit } from '@shared/search';
import { saveIfNeeded } from '../editor/save-registry';
import { Marked, useJournalSearch } from '../fachbuch/JournalSearch';
import { displayTitle, openJournal } from '../journal/actions';
import { useApp } from '../state/AppContext';

const LIST_ID = 'global-search-results';
const optionId = (i: number) => `${LIST_ID}-${i}`;

export function GlobalSearch({ available }: { available: boolean }) {
  const { state, dispatch } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const opening = useRef(false);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const open = available && expanded;
  const { term, result, pending, failed } = useJournalSearch(query, true, open);
  const hits = result?.hits.slice(0, 6) ?? [];
  const activeIndex = hits.findIndex((hit) => hit.id === activeId);
  const selected = hits[activeIndex];

  useEffect(() => {
    if (state.focusRequest !== 'global-search') return;
    inputRef.current?.focus();
    inputRef.current?.select();
    dispatch({ type: 'requestFocus', target: null });
  }, [state.focusRequest, dispatch]);

  function close() {
    setExpanded(false);
    setActiveId(null);
  }

  async function show(hit?: SearchHit) {
    if (!term || opening.current) return;
    const input = inputRef.current;
    opening.current = true;
    try {
      const saved = await saveIfNeeded().catch(() => false);
      if (inputRef.current !== input) return;
      if (!saved) {
        dispatch({ type: 'notice', text: 'Bitte speichere die Änderungen vor dem Wechsel.' });
        return;
      }
      close();
      if (hit) {
        await openJournal((action) => {
          if (inputRef.current !== input) return;
          dispatch(action);
          if (action.type === 'journalOpened') dispatch({ type: 'requestFocus', target: 'document' });
        }, hit.id);
      } else {
        dispatch({ type: 'navigate', view: 'fachbuch' });
        dispatch({
          type: 'fachbuchChanged',
          change: { query: term, scope: { kind: 'all' }, includeArchived: true },
        });
        dispatch({ type: 'requestFocus', target: 'fachbuch-results' });
      }
    } finally {
      opening.current = false;
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && open) {
      e.preventDefault();
      void show(selected);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setExpanded(true);
      if (hits.length === 0) return;
      const next =
        e.key === 'ArrowDown'
          ? (activeIndex + 1) % hits.length
          : activeIndex <= 0
            ? hits.length - 1
            : activeIndex - 1;
      setActiveId(hits[next]!.id);
      document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
      setActiveId(null);
    }
  }

  const { emit } = useDot();
  useEffect(() => {
    if (open && term && !pending && !failed && !hits.length) emit({ type: 'keine-treffer' });
  }, [open, term, pending, failed, hits.length, emit]);
  const status = pending
    ? 'Sucht …'
    : failed
      ? 'Suche fehlgeschlagen. Bitte versuche es erneut.'
      : !term
        ? query.trim()
          ? `Suchbegriffe ab ${MIN_WORD_LENGTH} Zeichen eingeben.`
          : 'Titel, Texte, Bildlegenden, Schlagwörter und Kategorien durchsuchen.'
        : hits.length === 0
          ? 'Keine Treffer.'
          : result?.truncated || (result && result.hits.length > hits.length)
            ? `Die ${hits.length} besten Treffer`
            : `${hits.length} Treffer`;

  return (
    <div
      ref={searchRef}
      role="search"
      aria-label="Globale Journalsuche"
      className="global-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.stopPropagation();
        close();
        const previous = previousFocus.current;
        if (previous?.isConnected) previous.focus();
        else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      }}
    >
      <div className="global-search-field">
        <Search size={16} aria-hidden="true" />
        <input
          ref={inputRef}
          id="global-search"
          type="search"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-label="Journale durchsuchen"
          aria-keyshortcuts="Control+F Control+Shift+F"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? LIST_ID : undefined}
          aria-activedescendant={open && selected ? optionId(activeIndex) : undefined}
          placeholder={available ? 'Journale durchsuchen' : 'Kein Projekt geöffnet'}
          disabled={!available}
          maxLength={SEARCH_QUERY_MAX}
          value={query}
          onFocus={(e) => {
            if (!searchRef.current?.contains(e.relatedTarget)) {
              previousFocus.current = e.relatedTarget instanceof HTMLElement ? e.relatedTarget : null;
            }
            setExpanded(true);
          }}
          onClick={() => setExpanded(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setExpanded(true);
            setActiveId(null);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {open && (
        <div className="global-search-panel">
          <p className="global-search-status" role="status">
            {status}
          </p>
          <ul id={LIST_ID} role="listbox" aria-label="Journaltreffer" className="global-search-options">
            {hits.map((hit, i) => (
              <li
                key={hit.id}
                id={optionId(i)}
                role="option"
                aria-selected={hit.id === activeId}
                className="global-search-option"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void show(hit)}
              >
                <FileText aria-hidden="true" size={17} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {hit.title.trim() ? <Marked text={hit.title} /> : displayTitle('')}
                    {state.journals.some((journal) => journal.id === hit.id && journal.uek) && (
                      <small className="ml-2 font-semibold text-accent-strong">üK-Arbeit</small>
                    )}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">
                    {hit.snippet ? (
                      <Marked text={hit.snippet.text} />
                    ) : (
                      hit.matchedIn.map((field) => SEARCH_FIELD_LABELS[field]).join(' · ')
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {term && !failed && (
            <button type="button" className="global-search-more" onClick={() => void show()}>
              Alle Treffer im Fachbuch <ArrowRight aria-hidden="true" size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
