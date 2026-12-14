import { BIPLA_CATEGORIES } from '@shared/bipla';
import { fachbegriff } from '@shared/fachwissen/erkennen';
import type { JournalSummary } from '@shared/journal';
import type { BookChapter, BookReference, BookRegister } from './docx-collection';

export function bookChapters(
  journals: JournalSummary[],
  categories: { id: string; name: string }[],
): BookChapter[] {
  const priority = (name: string) => {
    const index = BIPLA_CATEGORIES.findIndex((category) => category.name === name);
    return index < 0 ? BIPLA_CATEGORIES.length : index;
  };
  const chapters = new Map(
    [...categories]
      .sort((a, b) => priority(a.name) - priority(b.name))
      .map(({ id, name }) => [id, { title: name, ids: [] } as BookChapter]),
  );
  const other = { title: 'Weitere', ids: [] as string[] };
  const courses = { title: 'üK-Arbeiten', ids: [] as string[] };
  const ordered = [...journals].sort(
    (a, b) => a.workDate.localeCompare(b.workDate) || a.id.localeCompare(b.id),
  );
  for (const journal of ordered) {
    if (journal.kind === 'uek_arbeit') continue;
    const first = [...chapters.keys()].find((id) => journal.categoryIds.includes(id));
    (first ? chapters.get(first)! : other).ids.push(journal.id);
  }
  courses.ids = ordered
    .filter((journal) => journal.uek)
    .sort((a, b) => a.uek!.slot - b.uek!.slot)
    .map(({ id }) => id);
  return [...chapters.values(), other, courses].filter(({ ids }) => ids.length);
}

export function bookRegister(input: {
  ids: string[];
  tags: { id: string; name: string }[];
  terms: { id: string; terms: string[] }[];
  marks: { id: string; journalId: string; term: string }[];
}): BookRegister[] {
  const order = new Map(input.ids.map((id, i) => [id, i]));
  function entries(pairs: (BookReference & { label: string })[]) {
    const byName = new Map<string, BookReference[]>();
    for (const { journalId, markId, label } of pairs) {
      if (!order.has(journalId)) continue;
      let references = byName.get(label);
      if (!references) byName.set(label, (references = []));
      if (!references.some((ref) => ref.journalId === journalId && ref.markId === markId))
        references.push({ journalId, markId });
    }
    return [...byName]
      .sort(([a], [b]) => a.localeCompare(b, 'de-CH'))
      .map(([label, references]) => ({
        label,
        references: references.sort((a, b) => order.get(a.journalId)! - order.get(b.journalId)!),
      }));
  }
  return [
    {
      title: 'Schlagwörter',
      entries: entries(input.tags.map(({ id, name }) => ({ journalId: id, label: name }))),
    },
    {
      title: 'Fachbegriffe',
      entries: entries(
        input.terms.flatMap(({ id, terms }) =>
          terms.map((term) => ({ journalId: id, label: fachbegriff(term)?.name ?? term })),
        ),
      ),
    },
    {
      title: 'Merkstellen',
      entries: entries(
        input.marks.map(({ id, journalId, term }) => ({ journalId, markId: id, label: term })),
      ),
    },
  ].filter((register) => register.entries.length);
}
