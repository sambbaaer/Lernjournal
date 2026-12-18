// Journalliste als Tabelle: Pfeiltasten wählen, Enter öffnet, Entf löscht.
// Aktionen wirken auf die ausgewählte Zeile (wie in Office-Dateilisten).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Archive, ArchiveRestore, Copy, FileDown, FolderOpen, Search, Trash2 } from 'lucide-react';
import { LEARNING_PLACE_LABELS, learningReports, type JournalSummary } from '@shared/journal';
import { JOURNAL_TEMPLATES } from '@shared/journal-templates';
import { registerJournalDelete } from '../contextmenu/registry';
import { useApp } from '../state/AppContext';
import { ConfirmDialog } from '../shell/ConfirmDialog';
import { useCompact } from '../shell/use-compact';
import { MoreActions } from './MoreActions';
import {
  deleteJournal,
  displayTitle,
  duplicateJournal,
  formatDate,
  openJournal,
  setJournalStatus,
} from './actions';
import { StatusBadge } from './StatusBadge';
import { QvMarkButton } from './QvMarkButton';
import { DEFAULT_FILTER, matchesFilter, sanitizeFilter, type JournalFilter } from './journal-filter';
import { JournalFilterFields } from './JournalFilterFields';

const toolButton = 'flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-sm hover:bg-hover';

const PAGE_SIZE = 100;

export function JournalList() {
  const { ref, compact } = useCompact(820);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { state, dispatch } = useApp();
  // Zentraler Filter (AJ-25): auch das Menüband ausserhalb des Editors setzt ihn
  const rawFilter = state.journalFilter;
  const setFilter = (next: JournalFilter) => dispatch({ type: 'setJournalFilter', filter: next });
  const { categories, tags } = state.taxonomy;
  // Gelöschte/zusammengeführte Kategorie im Filter → wieder «Alle»
  const filter = sanitizeFilter(
    rawFilter,
    categories.map((c) => c.id),
    tags.map((t) => t.id),
  );
  const categoryName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const tagName = useMemo(() => new Map(tags.map((t) => [t.id, t.name])), [tags]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<JournalSummary | null>(null);
  const tableRef = useRef<HTMLTableSectionElement>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const nextFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!nextFocus.current) return;
    tableRef.current?.querySelector<HTMLElement>(`[data-id="${nextFocus.current}"]`)?.focus();
    nextFocus.current = null;
  }, [limit]);

  // «Löschen …» im Rechtsklick-Menü führt über dieselbe Rückfrage
  useEffect(() => {
    registerJournalDelete((id) => {
      const j = state.journals.find((x) => x.id === id);
      if (j) setConfirmDelete(j);
    });
    return () => registerJournalDelete(null);
  }, [state.journals]);

  const rows = useMemo(
    () => learningReports(state.journals).filter((j) => matchesFilter(j, filter)),
    [state.journals, filter],
  );
  const activeFilters = (Object.keys(DEFAULT_FILTER) as (keyof JournalFilter)[]).filter(
    (key) => key !== 'text' && filter[key] !== DEFAULT_FILTER[key],
  ).length;
  const visibleRows = rows.slice(0, limit);
  const selected = visibleRows.find((j) => j.id === selectedId) ?? null;

  function showMore() {
    nextFocus.current = rows[limit]?.id ?? null;
    setLimit(limit + PAGE_SIZE);
  }

  function focusRow(id: string) {
    setSelectedId(id);
    tableRef.current?.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus();
  }

  function onRowKey(e: KeyboardEvent<HTMLTableRowElement>, j: JournalSummary, i: number) {
    if (e.key === 'ArrowDown' && rows[i + 1]) {
      e.preventDefault();
      if (i + 1 === limit) showMore();
      else focusRow(rows[i + 1]!.id);
    } else if (e.key === 'ArrowUp' && rows[i - 1]) {
      e.preventDefault();
      focusRow(rows[i - 1]!.id);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void openJournal(dispatch, j.id);
    } else if (e.key === 'Delete') {
      e.preventDefault();
      setConfirmDelete(j);
    }
  }

  return (
    <div ref={ref} className="space-y-3 @max-[32rem]:space-y-1.5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="search" className="relative">
          <label htmlFor="journal-filter-text" className="sr-only">
            Journale nach Titel filtern
          </label>
          <Search
            aria-hidden="true"
            size={16}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            id="journal-filter-text"
            type="search"
            value={filter.text}
            onChange={(e) => setFilter({ ...filter, text: e.target.value })}
            placeholder="Titel filtern"
            className="w-56 rounded-sm border border-border-strong bg-surface py-1.5 pl-8 pr-2 text-sm placeholder:text-ink-muted"
          />
        </div>
        {compact && (
          <button
            type="button"
            className="min-h-8 rounded-md border border-border-strong px-3 text-sm hover:bg-hover"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}
          </button>
        )}
        {(!compact || filtersOpen) && (
          <>
            <JournalFilterFields />
            <div className="flex items-center gap-2 text-sm">
              <label htmlFor="journal-filter-category">Kategorie</label>
              <select
                id="journal-filter-category"
                value={filter.category}
                onChange={(e) => setFilter({ ...filter, category: e.target.value })}
                className="max-w-48 rounded-sm border border-border-strong bg-surface px-2 py-1.5 text-sm"
              >
                <option value="all">Alle</option>
                <option value="none">Ohne Kategorie</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {tags.length > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <label htmlFor="journal-filter-tag">Schlagwort</label>
                <select
                  id="journal-filter-tag"
                  value={filter.tag}
                  onChange={(e) => setFilter({ ...filter, tag: e.target.value })}
                  className="max-w-40 rounded-sm border border-border-strong bg-surface px-2 py-1.5 text-sm"
                >
                  <option value="all">Alle</option>
                  {tags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {activeFilters > 0 && (
              <button
                type="button"
                className="rounded-sm px-2 py-1.5 text-sm text-accent underline hover:bg-hover"
                onClick={() => setFilter({ ...DEFAULT_FILTER, text: filter.text })}
              >
                Filter zurücksetzen
              </button>
            )}
          </>
        )}
      </div>
      {/* Die Auswahl darf die Tabelle zwischen zwei Klicks nicht verschieben. */}
      <div className="flex justify-end">
        <div
          role="toolbar"
          aria-label="Aktionen für ausgewähltes Journal"
          className="journal-tools flex items-center justify-end gap-1"
        >
          <button
            type="button"
            className={toolButton}
            disabled={!selected}
            onClick={() => selected && void openJournal(dispatch, selected.id)}
          >
            <FolderOpen aria-hidden="true" size={16} /> Öffnen
          </button>
          <QvMarkButton key={selected?.id} journal={selected} />
          <MoreActions compact={compact} disabled={!selected}>
            <button
              type="button"
              className={toolButton}
              disabled={!selected}
              onClick={() => selected && void duplicateJournal(dispatch, selected.id)}
            >
              <Copy aria-hidden="true" size={16} /> Duplizieren
            </button>
            <button
              type="button"
              className={toolButton}
              disabled={!selected}
              // Einzel-DOCX (AJ-12): Dialog mit Exporthinweis (R-10)
              onClick={() => selected && dispatch({ type: 'openExport', journalIds: [selected.id] })}
            >
              <FileDown aria-hidden="true" size={16} /> Als Word
            </button>
            <button
              type="button"
              disabled={!selected}
              className={toolButton}
              onClick={() =>
                selected && dispatch({ type: 'openExport', format: 'pdf', journalIds: [selected.id] })
              }
            >
              <FileDown aria-hidden="true" size={16} /> Als PDF
            </button>
            {selected?.status === 'archived' ? (
              <button
                type="button"
                className={toolButton}
                onClick={() =>
                  void setJournalStatus(dispatch, selected.id, selected.completedAt ? 'completed' : 'draft')
                }
              >
                <ArchiveRestore aria-hidden="true" size={16} /> Wiederherstellen
              </button>
            ) : (
              <button
                type="button"
                className={toolButton}
                disabled={!selected}
                onClick={() => selected && void setJournalStatus(dispatch, selected.id, 'archived')}
              >
                <Archive aria-hidden="true" size={16} /> Archivieren
              </button>
            )}
            <button
              type="button"
              className={toolButton}
              disabled={!selected}
              onClick={() => selected && setConfirmDelete(selected)}
            >
              <Trash2 aria-hidden="true" size={16} /> Löschen
            </button>
          </MoreActions>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-ink-muted">
          {learningReports(state.journals).length === 0
            ? 'Noch keine Journale. Mit «Neues Journal» (Strg+N) legst du das erste an.'
            : 'Keine Journale für diese Auswahl.'}
        </p>
      ) : (
        <table
          className={`journal-list w-full border-collapse overflow-hidden rounded-md border border-border bg-surface text-sm ${compact ? 'table-fixed' : ''}`}
        >
          <caption className="sr-only">
            Journale, {rows.length} Einträge. Pfeiltasten wählen, Enter öffnet, Entf löscht.
          </caption>
          <thead className="bg-ribbon text-left text-ink-muted">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">
                Titel
              </th>
              {!compact && (
                <>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Arbeitsdatum
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Lehrjahr
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Lernort
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Kategorien
                  </th>
                </>
              )}
              <th scope="col" className={`px-3 py-2 font-semibold ${compact ? 'w-36' : ''}`}>
                Status
              </th>
            </tr>
          </thead>
          <tbody ref={tableRef}>
            {visibleRows.map((j, i) => {
              const isSel = j.id === selected?.id;
              return (
                <tr
                  key={j.id}
                  data-id={j.id}
                  data-journal-id={j.id}
                  tabIndex={isSel || (!selected && i === 0) ? 0 : -1}
                  aria-selected={isSel}
                  onClick={() => setSelectedId(j.id)}
                  // Rechtsklick wählt die Zeile (das Menü baut ContextMenuHost)
                  onContextMenu={() => setSelectedId(j.id)}
                  onFocus={() => setSelectedId(j.id)}
                  onDoubleClick={() => void openJournal(dispatch, j.id)}
                  onKeyDown={(e) => onRowKey(e, j, i)}
                  className={`cursor-default border-t border-border-subtle ${isSel ? 'bg-selected' : 'hover:bg-hover'}`}
                >
                  <td className="wrap-anywhere px-3 py-2">
                    <span className={j.title.trim() ? 'font-semibold' : 'italic text-ink-muted'}>
                      {displayTitle(j.title)}
                    </span>
                    {compact && (
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        {formatDate(j.workDate)} · {LEARNING_PLACE_LABELS[j.learningPlace]}
                        {j.schoolYear ? ` · ${j.schoolYear}. Lehrjahr` : ''}
                        {j.categoryIds.length > 0 &&
                          ` · ${j.categoryIds.map((id) => categoryName.get(id)).join(' · ')}`}
                      </span>
                    )}
                    {j.template !== 'report' && (
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        {JOURNAL_TEMPLATES[j.template].label}
                      </span>
                    )}
                    {j.tagIds.length > 0 && (
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        <span className="sr-only">Schlagwörter: </span>
                        {j.tagIds.map((id) => tagName.get(id)).join(' · ')}
                      </span>
                    )}
                  </td>
                  {!compact && (
                    <>
                      <td className="px-3 py-2 tabular-nums">{formatDate(j.workDate)}</td>
                      <td className="px-3 py-2">{j.schoolYear ? `${j.schoolYear}.` : '–'}</td>
                      <td className="px-3 py-2">{LEARNING_PLACE_LABELS[j.learningPlace]}</td>
                      <td className="max-w-56 px-3 py-2">
                        {/* Lange Namen (Bereiche a–g) gekürzt; vollständig im Tooltip */}
                        {j.categoryIds.map((id) => (
                          <span key={id} className="block truncate" title={categoryName.get(id)}>
                            {categoryName.get(id)}
                          </span>
                        ))}
                      </td>
                    </>
                  )}
                  <td className="px-3 py-2">
                    <StatusBadge status={j.status} />
                    {j.qvSelected && (
                      <span className="ml-2 text-xs font-semibold text-warning" title="Für das QV vorgemerkt">
                        QV
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {limit < rows.length && (
        <button type="button" className={toolButton} onClick={showMore}>
          Weitere Journale anzeigen ({limit} von {rows.length})
        </button>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Journal endgültig löschen?"
          confirmLabel="Löschen"
          danger
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            const id = confirmDelete.id;
            setConfirmDelete(null);
            void deleteJournal(dispatch, id);
          }}
        >
          <p>
            «{displayTitle(confirmDelete.title)}» wird mit allen Bildern gelöscht. Das lässt sich nicht
            rückgängig machen.
          </p>
          <p className="mt-2 text-ink-muted">
            Tipp: Mit «Archivieren» verschwindet ein Journal aus der Liste, bleibt aber erhalten.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
