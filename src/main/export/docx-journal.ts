// Ein Journal als Folge von Word-Blöcken: Titel, Metadaten-Kopfblock und die
// Abschnitte der gewählten Vorlage (SPEC «Word-Export»).
//
// Wiederverwendbar: Das Einzel-DOCX (AJ-12) enthält genau ein Journal, das
// Sammel-DOCX (AJ-13) reiht mehrere mit gemeinsamem Kontext aneinander.
import { Bookmark, HeadingLevel, Paragraph, TextRun } from 'docx';
import type { LearningPlace } from '@shared/journal';
import {
  bookmarkFor,
  cleanText,
  contentBlocks,
  formatDateCH,
  hasContent,
  type Block,
  type ContentContext,
  type TiptapNode,
} from './docx-content';

// Alles, was der Export über ein Journal wissen muss – bereits aufbereitet
// (Namen statt IDs), damit die Abbildung ohne Datenbank testbar ist.
export type ExportJournal = {
  kind?: 'lernbericht' | 'uek_arbeit';
  draftLabel?: string;
  id: string;
  title: string;
  workDate: string; // lokales ISO-Datum «JJJJ-MM-TT»
  // Lehrjahr (manuell oder berechnet) und Semester (nur wenn berechnet)
  schoolYear: number | null;
  semester: number | null;
  learningPlace: LearningPlace;
  categories: string[]; // in der Reihenfolge der Kategorienliste
  tags: string[]; // alphabetisch
  sections: { id: string; heading: string | null; doc: TiptapNode }[];
};

// Angaben zur lernenden Person aus dem Profil (Kopfblock, Fusszeile, Dateieigenschaften)
export type ExportAuthor = { displayName: string; company: string | null };

// Im Word-Dokument ausgeschrieben (in der App reicht «üK»)
export const LEARNING_PLACE_DOCX: Record<LearningPlace, string> = {
  betrieb: 'Betrieb',
  uek: 'überbetrieblicher Kurs (üK)',
  schule: 'Berufsfachschule',
};

export function displayTitle(title: string): string {
  return title.trim() || 'Ohne Titel';
}

// «2. Lehrjahr, 1. Semester» bzw. «2. Lehrjahr» (manuell gesetzt) oder null
export function schoolYearText(year: number | null, semester: number | null): string | null {
  if (!year) return null;
  return semester ? `${year}. Lehrjahr, ${semester}. Semester` : `${year}. Lehrjahr`;
}

// Eine Zeile des Kopfblocks: «Bezeichnung: Wert · Wert · Bezeichnung: Wert»
// (leere Bezeichnung = nur der Wert, z. B. «2. Lehrjahr, 1. Semester»)
function metaLine(pairs: [label: string, value: string][]): Paragraph {
  const children: TextRun[] = [];
  pairs.forEach(([label, value], i) => {
    if (i > 0) children.push(new TextRun('   ·   '));
    if (label) children.push(new TextRun({ text: `${label}: `, bold: true }));
    children.push(new TextRun(cleanText(value)));
  });
  return new Paragraph({ style: 'JournalMeta', children });
}

// Metadaten-Kopfblock: Name, Lehrbetrieb, Arbeitsdatum, Lehrjahr, Lernort,
// Kategorien, Schlagwörter. Leere Angaben fallen weg (alles ist freiwillig).
export function metaBlocks(j: ExportJournal, author: ExportAuthor): Paragraph[] {
  return journalMetaLines(j, author).map(metaLine);
}

export function journalMetaLines(j: ExportJournal, author: ExportAuthor): [string, string][][] {
  const lines: [string, string][][] = [];
  const person: [string, string][] = [];
  if (author.displayName.trim()) person.push(['Name', author.displayName.trim()]);
  if (author.company?.trim()) person.push(['Lehrbetrieb', author.company.trim()]);
  if (person.length) lines.push(person);
  const when: [string, string][] = [['Arbeitsdatum', formatDateCH(j.workDate)]];
  const year = schoolYearText(j.schoolYear, j.semester);
  if (year) when.push(['', year]);
  when.push(['Lernort', LEARNING_PLACE_DOCX[j.learningPlace]]);
  lines.push(when);
  if (j.categories.length) lines.push([['Kategorien', j.categories.join(', ')]]);
  if (j.tags.length) lines.push([['Schlagwörter', j.tags.join(', ')]]);
  return lines;
}

// Das ganze Journal. Titel = «Überschrift 1» mit Textmarke (Sprungziel für
// Links im Sammel-DOCX), Abschnitte = «Überschrift 2» (für das Inhaltsverzeichnis).
//
// pageBreakBefore (Sammel-DOCX, AJ-13): Das Journal beginnt auf einer neuen
// Seite. Als Absatzeigenschaft «Seitenumbruch oberhalb» der Überschrift statt
// eines eigenen Absatzes mit Umbruch – so entsteht oben auf der neuen Seite
// keine leere Zeile, und die Journal-Grenze bleibt auch beim Weiterbearbeiten
// in Word erhalten (die Eigenschaft wandert mit der Überschrift).
export function journalBlocks(
  j: ExportJournal,
  author: ExportAuthor,
  ctx: ContentContext,
  options: { pageBreakBefore?: boolean; underChapter?: boolean } = {},
): Block[] {
  const out: Block[] = [
    new Paragraph({
      heading: options.underChapter ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_1,
      pageBreakBefore: options.pageBreakBefore || undefined,
      children: [
        new Bookmark({ id: bookmarkFor(j.id), children: [new TextRun(cleanText(displayTitle(j.title)))] }),
      ],
    }),
    ...(j.kind === 'uek_arbeit' || j.draftLabel
      ? [
          new Paragraph({
            style: 'JournalMeta',
            text: [j.kind === 'uek_arbeit' ? 'üK-Arbeit' : '', j.draftLabel].filter(Boolean).join(' · '),
          }),
        ]
      : []),
    ...metaBlocks(j, author),
  ];
  for (const { heading, doc } of j.sections) {
    if (heading) {
      out.push(
        new Paragraph({
          heading: options.underChapter ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_2,
          children: [new TextRun(heading)],
        }),
      );
    }
    // Leerer Abschnitt: ein grauer Strich statt nichts – so sieht man in Word,
    // dass der Abschnitt bewusst leer ist, und kann direkt dort weiterschreiben.
    // Hilfetexte des Editors sind nur Platzhalter und werden nie exportiert.
    if (hasContent(doc)) out.push(...contentBlocks(doc, ctx));
    else if (heading) out.push(new Paragraph({ children: [new TextRun({ text: '–', color: '808080' })] }));
  }
  return out;
}
