import { useId, type Ref } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  GraduationCap,
  LibraryBig,
  List,
  Tags,
  type LucideIcon,
} from 'lucide-react';
import { searchKey } from '@shared/links';
import { countLabel, groupByLetter, type FachbuchScope, type TopicEntry } from './fachbuch-logic';

const destinations = [
  {
    scope: { kind: 'terms' },
    label: 'Fachbegriffe',
    description: 'Erklärungen und verwandte Begriffe nachschlagen.',
    Icon: BookOpen,
  },
  {
    scope: { kind: 'tags' },
    label: 'Schlagwörter',
    description: 'Unter deinen eigenen Stichworten nachschlagen.',
    Icon: Tags,
  },
  {
    scope: { kind: 'merkstellen' },
    label: 'Merkstellen',
    description: 'Direkt zu markierten Sätzen, Regeln und Messwerten springen.',
    Icon: Bookmark,
  },
] as const;

type SelectScope = (scope: FachbuchScope) => void;
type Chapter = { name: string; count: number; scope: FachbuchScope };
const chapterValue = (scope: FachbuchScope) => (scope.kind === 'category' ? scope.id : scope.kind);

export function FachbuchContents({
  chapters,
  total,
  uekCount,
  marks,
  terms,
  tags,
  onSelect,
  headingRef,
}: {
  chapters: Chapter[];
  total: number;
  uekCount: number;
  marks: number;
  terms: number | null;
  tags: number;
  onSelect: SelectScope;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const indexCounts = { terms, tags, merkstellen: marks };

  return (
    <div className="fachbuch-contents">
      <section aria-labelledby="chapters-title" className="fachbuch-folio space-y-4">
        <h2 id="chapters-title" ref={headingRef} tabIndex={-1} className="fachbuch-title">
          Inhaltsverzeichnis
        </h2>
        <ul className="fachbuch-grid" aria-label="Kapitel">
          {chapters.map((chapter) => (
            <li key={chapterValue(chapter.scope)} className="min-w-0">
              <ChapterButton
                Icon={BookOpen}
                label={chapter.name}
                count={chapter.count}
                onClick={() => onSelect(chapter.scope)}
              />
            </li>
          ))}
          {uekCount > 0 && (
            <li className="min-w-0">
              <ChapterButton
                Icon={GraduationCap}
                label="üK-Arbeiten"
                count={uekCount}
                onClick={() => onSelect({ kind: 'uek' })}
              />
            </li>
          )}
          <li className="min-w-0">
            <ChapterButton
              Icon={LibraryBig}
              label="Alle Journale"
              count={total}
              onClick={() => onSelect({ kind: 'all' })}
            />
          </li>
        </ul>
      </section>

      <section aria-labelledby="register-title" className="fachbuch-folio space-y-4">
        <h2 id="register-title" className="fachbuch-title">
          Register A–Z
        </h2>
        <ul className="grid gap-2">
          {destinations.map(({ scope, label, description, Icon }) => {
            const count = indexCounts[scope.kind];
            if (count === null) return null;
            return (
              <li key={scope.kind}>
                <button type="button" className="fachbuch-index-link" onClick={() => onSelect(scope)}>
                  <Icon aria-hidden="true" size={19} className="mt-0.5 shrink-0 text-accent-strong" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-sm text-ink-muted">{description}</span>
                  </span>
                  <span aria-hidden="true" className="text-sm tabular-nums text-ink-muted">
                    {count}
                  </span>
                  <ArrowRight aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-accent-strong" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function ChapterButton({
  Icon,
  label,
  count,
  onClick,
}: {
  Icon: LucideIcon;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button type="button" className="fachbuch-chapter" onClick={onClick}>
      <Icon aria-hidden="true" size={20} className="shrink-0 text-accent-strong" />
      <span className="min-w-0 flex-1">
        <span className="block [overflow-wrap:anywhere] font-semibold">{label}</span>
        <span className="mt-1 block text-sm text-ink-muted">{countLabel(count, 'Journal', 'Journale')}</span>
      </span>
      <ArrowRight aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-accent-strong" />
    </button>
  );
}

export function FachbuchNavigation({
  chapters,
  scope,
  archived,
  showTerms,
  showUek,
  onArchive,
  onSelect,
  onSelectChapter,
}: {
  chapters: Chapter[];
  scope: FachbuchScope;
  archived: boolean;
  showTerms: boolean;
  showUek: boolean;
  onArchive: (checked: boolean) => void;
  onSelect: SelectScope;
  onSelectChapter: SelectScope;
}) {
  const chapterOptions = [
    { scope: { kind: 'all' }, name: 'Alle Journale' },
    ...chapters,
    ...(showUek ? [{ scope: { kind: 'uek' }, name: 'üK-Arbeiten' } as const] : []),
  ] as const;
  const chapterControl = ['category', 'uncategorized', 'uek', 'all'].includes(scope.kind);
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      {scope.kind !== 'contents' && (
        <nav aria-label="Im Fachbuch blättern" className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            className="fachbuch-nav-button"
            onClick={() => onSelect({ kind: 'contents' })}
          >
            <List aria-hidden="true" size={17} /> Inhaltsverzeichnis
          </button>
          {chapterControl && (
            <label className="flex min-w-0 items-center gap-2 text-sm">
              <span className="sr-only">Kapitel wählen</span>
              <select
                value={chapterValue(scope)}
                className="max-w-full min-w-0 rounded-md border border-border-strong bg-surface px-2 py-1.5"
                onChange={(event) => {
                  const choice = chapterOptions[event.target.selectedIndex];
                  if (choice) onSelectChapter(choice.scope);
                }}
              >
                {chapterOptions.map(({ name, scope: chapter }) => (
                  <option key={chapterValue(chapter)} value={chapterValue(chapter)}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {scope.kind === 'term' && showTerms && (
            <button type="button" className="fachbuch-nav-button" onClick={() => onSelect({ kind: 'terms' })}>
              Fachbegriffe A–Z
            </button>
          )}
          {scope.kind === 'tag' && (
            <button type="button" className="fachbuch-nav-button" onClick={() => onSelect({ kind: 'tags' })}>
              Schlagwörter A–Z
            </button>
          )}
        </nav>
      )}
      <label className="ml-auto flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-accent"
          checked={archived}
          onChange={(event) => onArchive(event.target.checked)}
        />
        Archivierte einbeziehen
      </label>
    </div>
  );
}

export function FachbuchIndex({
  entries,
  label,
  query,
  onSelect,
}: {
  entries: TopicEntry[];
  label: string;
  query: string;
  onSelect: (id: string) => void;
}) {
  const words = searchKey(query).split(' ').filter(Boolean);
  const matches = entries.filter(({ name }) => words.every((word) => searchKey(name).includes(word)));
  const prefix = useId();
  const groups = groupByLetter(
    matches.toSorted((a, b) => a.name.localeCompare(b.name, 'de-CH')),
    ({ name }) => name,
  );
  if (!groups.length) {
    return (
      <p role="status" className="text-sm text-ink-muted">
        {query.trim()
          ? `Keine passenden Einträge für «${query.trim()}».`
          : 'Hier gibt es noch keine Einträge.'}
      </p>
    );
  }
  return (
    <div className="space-y-5">
      <LetterNavigation prefix={prefix} label={label} letters={groups.map(({ letter }) => letter)} />
      <div className="fachbuch-grid">
        {groups.map(({ letter, items }) => (
          <section
            key={letter}
            aria-labelledby={`${prefix}-${letter}`}
            className="min-w-0 border-t border-border pt-2"
          >
            <h3 tabIndex={-1} id={`${prefix}-${letter}`} className="fachbuch-title mb-1">
              {letter}
            </h3>
            <ul aria-label={`${label} mit ${letter}`}>
              {items.map(({ id, name, count }) => (
                <li key={id}>
                  <button type="button" className="fachbuch-index-link" onClick={() => onSelect(id)}>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>
                    <span className="text-sm tabular-nums text-ink-muted">
                      {count}
                      <span className="sr-only"> {count === 1 ? 'Journal' : 'Journale'}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export function LetterNavigation({
  prefix,
  label,
  letters,
}: {
  prefix: string;
  label: string;
  letters: string[];
}) {
  return (
    <nav aria-label={`${label} nach Anfangsbuchstaben`} className="flex flex-wrap gap-1.5">
      {letters.map((letter) => (
        <button
          type="button"
          key={letter}
          className="fachbuch-letter"
          onClick={() => document.getElementById(`${prefix}-${letter}`)?.focus()}
        >
          {letter}
        </button>
      ))}
    </nav>
  );
}
