import { describe, expect, it } from 'vitest';
import type { JournalSummary } from '@shared/journal';
import type { Taxonomy } from '@shared/taxonomy';
import {
  computeDotSuggestions,
  formatAppliedSuggestionMessage,
  formatSuggestionMessage,
} from './dot-suggestions';

const TAXONOMY: Taxonomy = {
  categories: [
    {
      id: 'cat-a',
      name: 'a – Umsetzen von betrieblichen Vorgaben',
      source: 'bipla',
      sortOrder: 0,
      journalCount: 0,
    },
    {
      id: 'cat-e',
      name: 'e – Ausführen von Druckaufträgen',
      source: 'bipla',
      sortOrder: 1,
      journalCount: 1,
    },
  ],
  tags: [
    { id: 'tag-1', name: 'Farbmessung', journalCount: 1 },
    { id: 'tag-2', name: 'Bogenoffset', journalCount: 1 },
  ],
  missingSuggestions: 5,
};

function summary(over: Partial<JournalSummary> = {}): JournalSummary {
  return {
    id: 'j-current',
    title: 'Passerkontrolle am Druckbogen',
    template: 'report',
    workDate: '2026-12-14',
    status: 'draft',
    qvSelected: false,
    learningPlace: 'betrieb',
    schoolYear: 2,
    schoolYearOverride: null,
    updatedAt: '2026-12-14T10:00:00.000Z',
    completedAt: null,
    categoryIds: [],
    tagIds: [],
    ...over,
  };
}

describe('Dot-Verknüpfungsvorschläge (dot-suggestions)', () => {
  it('schlägt verwandte, noch nicht verknüpfte Journale und fehlende Themen vor', () => {
    const other = summary({
      id: 'j-other',
      title: 'Farbmessung im Bogenoffset',
      categoryIds: ['cat-e'],
      tagIds: ['tag-1'],
    });
    const archived = summary({
      id: 'j-arch',
      title: 'Farbmessung alt',
      status: 'archived',
    });
    const result = computeDotSuggestions({
      current: summary(),
      currentText:
        'Heute habe ich beim Bogenoffset die Farbmessung und Makulatur geprüft und den Passer eingestellt.',
      allJournals: [summary(), other, archived],
      linkedIds: new Set(),
      taxonomy: TAXONOMY,
    });

    expect(result).not.toBeNull();
    expect(result!.journals.map((j) => j.id)).toEqual(['j-other']);
    expect(result!.tags).toContain('Farbmessung');
    expect(result!.tags).toContain('Bogenoffset');
    expect(formatSuggestionMessage(result!)).toContain('Farbmessung im Bogenoffset');
    expect(formatSuggestionMessage(result!)).toContain('Ja, verknüpfen');
  });

  it('überspringt bereits verknüpfte Journale und bereits zugeordnete Themen', () => {
    const other = summary({
      id: 'j-other',
      title: 'Farbmessung im Bogenoffset',
      categoryIds: ['cat-e'],
      tagIds: ['tag-1'],
    });
    const current = summary({
      title: 'Kurznotiz Farbmessung',
      categoryIds: ['cat-e'],
      tagIds: ['tag-1', 'tag-2'],
    });
    const result = computeDotSuggestions({
      current,
      currentText: 'Farbmessung kontrolliert.',
      allJournals: [current, other],
      linkedIds: new Set(['j-other']),
      taxonomy: TAXONOMY,
    });

    expect(result).toBeNull();
  });

  it('formuliert die Bestätigung nach der Übernahme klar', () => {
    const msg = formatAppliedSuggestionMessage({
      journals: ['Farbmessung im Bogenoffset'],
      categories: ['e – Ausführen von Druckaufträgen'],
      tags: ['Farbmessung'],
    });
    expect(msg).toContain('«Farbmessung im Bogenoffset» verknüpft');
    expect(msg).toContain('«e – Ausführen von Druckaufträgen»');
    expect(msg).toContain('«Farbmessung»');
  });
});
