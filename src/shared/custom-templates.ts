// Eigene Journalvorlagen und der «smarte» Vorschlag.
//
// Eine eigene Vorlage ist eine geordnete Liste von Abschnitten (Überschrift +
// Startinhalt). Sie entsteht aus einer mitgelieferten Vorlage, aus einem
// Journal («Als Vorlage speichern») oder aus einem Vorschlag: Passt jemand
// mehrere Journale auf dieselbe Weise an (gleiche Abschnittsüberschriften, die
// zu keiner Vorlage passen), schlägt Lernjournal vor, das als Vorlage zu
// speichern. Erkannt wird nur die Abschnittsfolge, nie der Inhalt.
import { z } from 'zod';
import {
  EMPTY_DOCUMENT,
  JOURNAL_TEMPLATE_IDS,
  JournalTemplateIdSchema,
  SECTION_HEADING_MAX,
  type JournalTemplateId,
  type SectionDocument,
  type Sections,
} from './journal';
import { JOURNAL_TEMPLATES, newJournalSections } from './journal-templates';

export const TEMPLATE_NAME_MAX = 80;
export const TEMPLATE_DESCRIPTION_MAX = 200;
export const TEMPLATE_SECTIONS_MAX = 30;
export const CUSTOM_TEMPLATES_MAX = 50;
// Ab so vielen gleich angepassten Journalen erscheint der Vorschlag
export const SUGGESTION_MIN_JOURNALS = 3;
// Nur die zuletzt angelegten Journale zählen (alte Gewohnheiten verjähren)
export const SUGGESTION_RECENT_JOURNALS = 20;

const TiptapDoc = z.object({ type: z.literal('doc') }).loose();

export const TemplateSectionSchema = z.strictObject({
  heading: z.string().trim().min(1).max(SECTION_HEADING_MAX).nullable(),
  doc: TiptapDoc,
});
export type TemplateSection = z.infer<typeof TemplateSectionSchema>;

export const TemplateSectionsSchema = z.array(TemplateSectionSchema).min(1).max(TEMPLATE_SECTIONS_MAX);

export const CustomTemplateInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(TEMPLATE_NAME_MAX),
  description: z.string().trim().max(TEMPLATE_DESCRIPTION_MAX),
  baseTemplate: JournalTemplateIdSchema,
  sections: TemplateSectionsSchema,
});
export type CustomTemplateInput = z.infer<typeof CustomTemplateInputSchema>;

export const CustomTemplateSchema = CustomTemplateInputSchema.extend({
  id: z.uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CustomTemplate = z.infer<typeof CustomTemplateSchema>;

// Verweis auf eine Vorlage: mitgelieferte ID («report») oder UUID einer eigenen
export const TemplateRefSchema = z.union([JournalTemplateIdSchema, z.uuid()]);
export type TemplateRef = z.infer<typeof TemplateRefSchema>;

export function isBuiltinTemplate(ref: string): ref is JournalTemplateId {
  return (JOURNAL_TEMPLATE_IDS as readonly string[]).includes(ref);
}

export const TemplateSuggestionSchema = z.object({
  signature: z.string(),
  headings: z.array(z.string().nullable()),
  baseTemplate: JournalTemplateIdSchema,
  journalCount: z.number().int(),
});
export type TemplateSuggestion = z.infer<typeof TemplateSuggestionSchema>;

export const TemplateOverviewSchema = z.object({
  custom: z.array(CustomTemplateSchema),
  defaultTemplate: TemplateRefSchema,
  suggestion: TemplateSuggestionSchema.nullable(),
});
export type TemplateOverview = z.infer<typeof TemplateOverviewSchema>;

// --- Abschnittsfolge vergleichen ---------------------------------------------

const normalize = (heading: string | null) =>
  heading === null ? '∅' : heading.trim().replace(/\s+/g, ' ').toLocaleLowerCase('de-CH');

export function templateSignature(headings: readonly (string | null)[]): string {
  return headings.map(normalize).join('␟');
}

export function builtinHeadings(id: JournalTemplateId): (string | null)[] {
  return JOURNAL_TEMPLATES[id].sections.map((s) => s.heading);
}

export type JournalShape = { template: JournalTemplateId; headings: (string | null)[]; createdAt: string };

export function findTemplateSuggestion(
  journals: readonly JournalShape[],
  custom: readonly Pick<CustomTemplate, 'sections'>[],
  dismissed: readonly string[],
): TemplateSuggestion | null {
  const known = new Set([
    ...JOURNAL_TEMPLATE_IDS.map((id) => templateSignature(builtinHeadings(id))),
    ...custom.map((t) => templateSignature(t.sections.map((s) => s.heading))),
    ...dismissed,
  ]);
  const recent = [...journals]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, SUGGESTION_RECENT_JOURNALS);
  const groups = new Map<
    string,
    { headings: (string | null)[]; bases: JournalTemplateId[]; newest: string }
  >();
  for (const j of recent) {
    // Ohne eine einzige Überschrift gibt es nichts Wiedererkennbares
    if (!j.headings.some((h) => h !== null)) continue;
    const signature = templateSignature(j.headings);
    if (known.has(signature)) continue;
    const group = groups.get(signature);
    if (group) group.bases.push(j.template);
    else groups.set(signature, { headings: j.headings, bases: [j.template], newest: j.createdAt });
  }
  let best: TemplateSuggestion | null = null;
  let bestNewest = '';
  for (const [signature, g] of groups) {
    if (g.bases.length < SUGGESTION_MIN_JOURNALS) continue;
    if (
      best &&
      (g.bases.length < best.journalCount || (g.bases.length === best.journalCount && g.newest <= bestNewest))
    )
      continue;
    best = {
      signature,
      headings: g.headings,
      baseTemplate: mostCommon(g.bases),
      journalCount: g.bases.length,
    };
    bestNewest = g.newest;
  }
  return best;
}

function mostCommon(ids: JournalTemplateId[]): JournalTemplateId {
  const counts = new Map<JournalTemplateId, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]![0];
}

// --- Vorlagen bauen -----------------------------------------------------------

// Startinhalt aus der mitgelieferten Vorlage übernehmen, wenn die Überschrift
// dort vorkommt (z. B. die Tabelle von «Maschinenwerte»), sonst leer.
export function sectionsForHeadings(
  base: JournalTemplateId,
  headings: readonly (string | null)[],
): TemplateSection[] {
  const starter = newJournalSections(base);
  return headings.map((heading) => {
    const match = starter.find((s) => normalize(s.heading) === normalize(heading));
    return { heading, doc: structuredClone(match?.doc ?? EMPTY_DOCUMENT) };
  });
}

export function builtinTemplateSections(id: JournalTemplateId): TemplateSection[] {
  return newJournalSections(id).map(({ heading, doc }) => ({ heading, doc: structuredClone(doc) }));
}

// Bilder liegen als Dateien beim Journal – in einer Vorlage hätten sie keinen
// Bestand. Darum fallen sie beim Übernehmen weg (Zeichnungen bleiben).
function withoutJournalMedia(doc: SectionDocument): SectionDocument {
  const strip = (node: Record<string, unknown>): Record<string, unknown> => {
    const content = node['content'];
    if (node['type'] === 'webPreview')
      return { ...node, attrs: { ...(node['attrs'] as object), mediaId: null } };
    if (!Array.isArray(content)) return node;
    const kept = (content as Record<string, unknown>[]).filter((c) => c['type'] !== 'figure').map(strip);
    return { ...node, content: kept };
  };
  const cleaned = strip(doc as Record<string, unknown>) as SectionDocument;
  const content = (cleaned as { content?: unknown[] }).content;
  return content && content.length > 0 ? cleaned : structuredClone(EMPTY_DOCUMENT);
}

export function templateSectionsFromJournal(sections: Sections, withContent: boolean): TemplateSection[] {
  return sections.slice(0, TEMPLATE_SECTIONS_MAX).map(({ heading, doc }) => ({
    heading,
    doc: withContent ? withoutJournalMedia(structuredClone(doc)) : structuredClone(EMPTY_DOCUMENT),
  }));
}

export function journalSectionsFromTemplate(
  sections: readonly TemplateSection[],
  newId: () => string,
): Sections {
  return sections.map(({ heading, doc }) => ({ id: newId(), heading, doc: structuredClone(doc) }));
}

export function describeHeadings(headings: readonly (string | null)[]): string {
  return headings.map((h) => h ?? 'Abschnitt ohne Überschrift').join(' · ');
}
