// Fachbuch (AJ-11) – reine Logik der Ansicht, ohne Oberfläche testbar.
//
// Das Fachbuch ist eine SICHT auf die Journale (SPEC: keine Kopien). Es
// ordnet sie nach Themen (= Kategorien) und Schlagwörtern und kombiniert das
// mit der Volltextsuche: «Suche nach ‹Rakel› im Thema ‹Siebdruck›».
// Die Volltextsuche selbst läuft im Hauptprozess; hier wird nur noch auf das
// gewählte Thema eingeschränkt – mit den Zuordnungen aus der Journalliste,
// die die Oberfläche ohnehin geladen hat.
import type { JournalSummary } from '@shared/journal';
import type { SearchHit } from '@shared/search';
import type { Taxonomy } from '@shared/taxonomy';
import { searchKey } from '@shared/links';
import type { Merkstelle } from '@shared/merkstellen';
import { fachbegriff } from '@shared/fachwissen/erkennen';

// Welcher Ausschnitt des Fachbuchs ist gewählt?
export type FachbuchScope =
  | { kind: 'contents' }
  | { kind: 'terms' }
  | { kind: 'tags' }
  | { kind: 'uek' }
  | { kind: 'all' }
  | { kind: 'category'; id: string }
  | { kind: 'uncategorized' } // «noch einordnen»
  | { kind: 'merkstellen' } // markierte Stellen mit Fachbegriff (AJ-33)
  | { kind: 'tag'; id: string }
  | { kind: 'term'; id: string }; // automatisch erkannter Fachbegriff (ADR 0014)

// Begriff → Journale, in denen er erkannt wurde
export type TermJournals = ReadonlyMap<string, readonly string[]>;

export type FachbuchState = {
  query: string;
  scope: FachbuchScope;
  includeArchived: boolean;
};

export const INITIAL_FACHBUCH: FachbuchState = {
  query: '',
  scope: { kind: 'contents' },
  includeArchived: false,
};

export function sameScope(a: FachbuchScope, b: FachbuchScope): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'category' && b.kind === 'category') return a.id === b.id;
  if (a.kind === 'tag' && b.kind === 'tag') return a.id === b.id;
  if (a.kind === 'term' && b.kind === 'term') return a.id === b.id;
  return true;
}

// Gewählte Kategorie/Schlagwort gibt es nicht mehr (gelöscht, zusammengeführt,
// Schlagwort automatisch entfernt)? → zurück zu «Alle Journale»
export function sanitizeScope(scope: FachbuchScope, taxonomy: Taxonomy): FachbuchScope {
  if (scope.kind === 'category' && !taxonomy.categories.some((c) => c.id === scope.id))
    return { kind: 'all' };
  if (scope.kind === 'tag' && !taxonomy.tags.some((t) => t.id === scope.id)) return { kind: 'all' };
  return scope;
}

export function inScope(j: JournalSummary, scope: FachbuchScope, terms?: TermJournals): boolean {
  switch (scope.kind) {
    case 'all':
      return true;
    case 'uek':
      return Boolean(j.uek);
    case 'contents':
    case 'terms':
    case 'tags':
      return false;
    case 'category':
      return j.categoryIds.includes(scope.id);
    case 'uncategorized':
      return j.categoryIds.length === 0;
    case 'merkstellen':
      return true; // eigene Ansicht, siehe filterMerkstellen
    case 'tag':
      return j.tagIds.includes(scope.id);
    case 'term':
      return terms?.get(scope.id)?.includes(j.id) ?? false;
  }
}

// Archivierte Journale gehören nur auf Wunsch ins Fachbuch
export function visibleJournals(journals: readonly JournalSummary[], includeArchived: boolean) {
  return includeArchived ? [...journals] : journals.filter((j) => j.status !== 'archived');
}

export function scopeLabel(scope: FachbuchScope, taxonomy: Taxonomy): string {
  switch (scope.kind) {
    case 'all':
      return 'Alle Journale';
    case 'contents':
      return 'Inhaltsverzeichnis';
    case 'terms':
      return 'Fachbegriffe';
    case 'tags':
      return 'Schlagwörter';
    case 'uek':
      return 'üK-Arbeiten';
    case 'uncategorized':
      return 'Ohne Kategorie';
    case 'merkstellen':
      return 'Merkstellen';
    case 'category':
      return taxonomy.categories.find((c) => c.id === scope.id)?.name ?? 'Kategorie';
    case 'tag':
      return `Schlagwort «${taxonomy.tags.find((t) => t.id === scope.id)?.name ?? ''}»`;
    case 'term':
      return fachbegriff(scope.id)?.name ?? 'Fachbegriff';
  }
}

export type TopicEntry = { id: string; name: string; count: number };

// Themen (alle Kategorien in ihrer Reihenfolge, auch leere – sie zeigen,
// welche Bereiche noch fehlen) und Schlagwörter (nur benutzte, alphabetisch).
// Gezählt werden die sichtbaren Journale (ohne Archiv, falls ausgeblendet).
export function topicOverview(visible: readonly JournalSummary[], taxonomy: Taxonomy) {
  const catCount = new Map<string, number>();
  const tagCount = new Map<string, number>();
  let uncategorized = 0;
  for (const j of visible) {
    if (j.categoryIds.length === 0) uncategorized++;
    for (const id of j.categoryIds) catCount.set(id, (catCount.get(id) ?? 0) + 1);
    for (const id of j.tagIds) tagCount.set(id, (tagCount.get(id) ?? 0) + 1);
  }
  return {
    total: visible.length,
    categories: taxonomy.categories.map((c) => ({ id: c.id, name: c.name, count: catCount.get(c.id) ?? 0 })),
    uncategorized,
    tags: taxonomy.tags
      .map((t) => ({ id: t.id, name: t.name, count: tagCount.get(t.id) ?? 0 }))
      .filter((t) => t.count > 0),
  };
}

// «Verwandte» Schlagwörter: die häufigsten Schlagwörter der Journale im
// gewählten Ausschnitt (ohne das gewählte Schlagwort selbst). Führt von einem
// Thema zu verwandten Journalen, ohne dass Lernende etwas pflegen müssen.
export function relatedTags(
  inScopeJournals: readonly JournalSummary[],
  scope: FachbuchScope,
  taxonomy: Taxonomy,
  limit = 8,
): TopicEntry[] {
  if (scope.kind === 'all') return [];
  const count = new Map<string, number>();
  for (const j of inScopeJournals)
    for (const id of j.tagIds)
      if (!(scope.kind === 'tag' && scope.id === id)) count.set(id, (count.get(id) ?? 0) + 1);
  return taxonomy.tags
    .filter((t) => count.has(t.id))
    .map((t) => ({ id: t.id, name: t.name, count: count.get(t.id)! }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de-CH'))
    .slice(0, limit);
}

export type FachbuchItem = { journal: JournalSummary; hit: SearchHit | null };
const STATUS_ORDER = { completed: 0, draft: 1, archived: 2 } as const;

// Einträge der Ansicht. Ohne Suchbegriff: alle Journale im Ausschnitt
// (neuestes Arbeitsdatum zuerst, wie die Journalliste). Mit Suchbegriff: die
// Treffer im Ausschnitt in der Reihenfolge der Suche (beste zuerst), dazu die
// Anzahl Treffer ausserhalb («3 weitere Treffer in anderen Themen»).
export function fachbuchItems(
  visible: readonly JournalSummary[],
  scope: FachbuchScope,
  hits: readonly SearchHit[] | null,
  terms?: TermJournals,
): { items: FachbuchItem[]; outsideScope: number } {
  if (!hits) {
    return {
      items: visible
        .filter((j) => inScope(j, scope, terms))
        .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
        .map((journal) => ({ journal, hit: null })),
      outsideScope: 0,
    };
  }
  const byId = new Map(visible.map((j) => [j.id, j]));
  const items: FachbuchItem[] = [];
  let outsideScope = 0;
  for (const hit of hits) {
    const journal = byId.get(hit.id);
    if (!journal) continue; // z. B. eben gelöscht oder archiviert
    if (inScope(journal, scope, terms)) items.push({ journal, hit });
    else outsideScope++;
  }
  return {
    items: items.sort((a, b) => STATUS_ORDER[a.journal.status] - STATUS_ORDER[b.journal.status]),
    outsideScope,
  };
}

// «1 Journal», «3 Journale», «1 Treffer»
export function countLabel(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

// Merkstellen (AJ-33): sichtbar (ohne Archiv, falls ausgeblendet) und nach
// Suchbegriff gefiltert – Begriff, markierter Text oder Absatz. Bewusst lokal
// (die Liste ist klein), ohne Volltextindex.
export function filterMerkstellen(
  list: readonly Merkstelle[],
  query: string,
  includeArchived: boolean,
): Merkstelle[] {
  const words = searchKey(query).split(' ').filter(Boolean);
  return list.filter((m) => {
    if (!includeArchived && m.status === 'archived') return false;
    const hay = searchKey(`${m.term} ${m.text} ${m.context} ${m.journalTitle}`);
    return words.every((w) => hay.includes(w));
  });
}

// Nach Anfangsbuchstaben gruppiert (wie ein Register); Umlaute zum Grundbuchstaben
export function groupByLetter<T>(list: readonly T[], label: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of list) {
    const first = searchKey(label(item)).charAt(0).toUpperCase();
    const letter = /^[A-Z]$/.test(first) ? first : '#';
    const group = groups.get(letter);
    if (group) group.push(item);
    else groups.set(letter, [item]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)))
    .map(([letter, items]) => ({ letter, items }));
}
