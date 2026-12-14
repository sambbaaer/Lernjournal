import { HeadingLevel, Paragraph, TextRun } from 'docx';
import { UEK_SECTIONS, type UekSettings, type UekWork } from '@shared/uek';
import {
  cleanText,
  contentBlocks,
  createContentContext,
  formatDateCH,
  hasContent,
  type MediaResolver,
  type TiptapNode,
} from './docx-content';
import { tocBlocks } from './docx-collection';
import { buildDocument, textWidthCm } from './docx-document';
import type { ExportAuthor, ExportJournal } from './docx-journal';

type UekSection = {
  heading: string | null;
  doc?: TiptapNode;
  before?: string;
  declaration?: string;
  signature?: string;
  main?: boolean;
};
export type UekDocument = {
  title: string;
  cover: string[];
  sections: UekSection[];
  settings: UekSettings;
};

export function withoutProfileName(name: string): (text: string) => string {
  const pattern = name
    .normalize('NFC')
    .trim()
    .split(/\s+/u)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s+');
  if (!pattern) return (text) => text;
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, 'giu');
  return (text) => text.normalize('NFC').replace(re, '[Name entfernt]');
}

export function redactUekNode(node: TiptapNode, redact: (text: string) => string): TiptapNode {
  function privateLink(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    let decoded = value;
    try {
      decoded = decodeURIComponent(value).replaceAll('+', ' ');
    } catch {
      /* Adresse unverändert prüfen */
    }
    return redact(decoded) !== decoded;
  }
  const attrs = node.attrs && { ...node.attrs };
  for (const key of ['caption', 'alt', 'title', 'description']) {
    if (attrs && typeof attrs[key] === 'string') attrs[key] = redact(attrs[key]);
  }
  const redactDrawingText = (shape: { text?: string }) =>
    typeof shape.text === 'string' ? { ...shape, text: redact(shape.text).slice(0, 300) } : shape;
  if (attrs && Array.isArray(attrs.annotations)) attrs.annotations = attrs.annotations.map(redactDrawingText);
  if (attrs?.scene && typeof attrs.scene === 'object') {
    const scene = attrs.scene as { shapes?: { text?: string }[] };
    if (Array.isArray(scene.shapes)) attrs.scene = { ...scene, shapes: scene.shapes.map(redactDrawingText) };
  }
  if (node.type === 'webPreview' && privateLink(attrs?.url)) {
    const text = String(attrs?.title || '[Adresse entfernt]');
    return { type: 'paragraph', content: [{ type: 'text', text }] };
  }
  const marks = node.marks?.filter((mark) => mark.type !== 'link' || !privateLink(mark.attrs?.href));
  const content = node.content?.map((child) => redactUekNode(child, redact));
  // Ein Name kann sich über mehrere direkt benachbarte Word-Runs erstrecken.
  if (content?.length && content.every((part) => part.type === 'text' || part.type === 'hardBreak')) {
    const joined = content.map(inlineText).join('');
    const safe = redact(joined);
    if (safe !== joined) {
      let start = 0;
      while (start < safe.length && safe[start] === joined[start]) start++;
      let tail = 0;
      while (tail < safe.length - start && safe.at(-1 - tail) === joined.at(-1 - tail)) tail++;
      // Bei einem Treffer über Formatgrenzen nur den betroffenen Bereich zusammenfassen.
      return {
        ...node,
        attrs,
        marks,
        content: [
          ...sliceRuns(content, 0, start),
          ...(safe.length - tail > start
            ? [{ type: 'text', text: safe.slice(start, safe.length - tail) }]
            : []),
          ...sliceRuns(content, joined.length - tail, joined.length),
        ],
      };
    }
  }
  return { ...node, attrs, content, marks };
}

const inlineText = (node: TiptapNode) => (node.type === 'hardBreak' ? '\n' : (node.text ?? ''));

function sliceRuns(runs: TiptapNode[], start: number, end: number): TiptapNode[] {
  let at = 0;
  return runs.flatMap((run) => {
    const text = inlineText(run);
    const from = Math.max(0, start - at);
    const to = Math.min(text.length, end - at);
    at += text.length;
    if (from >= to) return [];
    return [run.type === 'hardBreak' ? run : { ...run, text: text.slice(from, to) }];
  });
}

export function makeUekDocument(
  journal: ExportJournal,
  cover: UekWork,
  settings: UekSettings,
  name: string,
): UekDocument {
  const idsByRole = new Map<string, string>(UEK_SECTIONS.map(({ id, role }) => [role, id]));
  const sources = idsByRole.get('sources');
  const appendix = idsByRole.get('appendix');
  const body = idsByRole.get('body');
  const line = (label: string, value: string) => (value.trim() ? `${label} · ${value.trim()}` : '');
  return {
    title: journal.title.trim(),
    cover: [
      line('Hauptthema', cover.mainTopic),
      line('üK', cover.course),
      name,
      line('Klasse', cover.className),
      line('Abgabetermin', cover.dueDate ? formatDateCH(cover.dueDate) : ''),
      line('Schule', cover.school),
    ].filter(Boolean),
    sections: [
      ...journal.sections
        .filter(({ id }) => id !== sources && id !== appendix)
        .map((section) => ({
          ...section,
          main: section.id === body,
          before: section.id === body && name ? `Verfasst von ${name}` : undefined,
        })),
      {
        heading: 'Eigenständigkeitserklärung',
        declaration: settings.independence,
        signature: name || 'Unterschrift der lernenden Person',
      },
      {
        heading: 'Bestätigung Betrieb',
        declaration: settings.confirmation,
        signature: 'Unterschrift der Berufsbildnerin / des Berufsbildners',
      },
      ...journal.sections.filter(({ id }) => id === sources),
      ...journal.sections.filter(({ id, doc }) => id === appendix && hasContent(doc)),
    ],
    settings,
  };
}

export function buildUekDocx(input: {
  work: UekDocument;
  author: ExportAuthor;
  media: MediaResolver;
  linkTitles: ReadonlyMap<string, string>;
}) {
  const { work, author } = input;
  const design = { font: work.settings.font, fontSizePt: work.settings.fontSize, marginCm: 2.5 };
  const ctx = createContentContext({
    media: input.media,
    inDocument: [],
    linkTitles: input.linkTitles,
    textWidthCm: textWidthCm(design),
  });
  const textParagraph = (text: string, style?: string) => new Paragraph({ text: cleanText(text), style });
  const children = [
    textParagraph('üK-Arbeit', 'Title'),
    ...(work.title ? [textParagraph(work.title, 'Subtitle')] : []),
    ...work.cover.map((line) => textParagraph(line)),
    ...tocBlocks('1-3'),
    ...work.sections.flatMap(({ heading, doc, before, declaration, signature, main }, i) => [
      ...(heading
        ? [
            new Paragraph({
              heading: HeadingLevel.HEADING_1,
              pageBreakBefore: i === 0,
              text: cleanText(heading),
            }),
          ]
        : i === 0
          ? [new Paragraph({ pageBreakBefore: true })]
          : []),
      ...(before ? [textParagraph(before)] : []),
      ...(doc && hasContent(doc) ? contentBlocks(withDocxHeadingLevels(doc, Boolean(main)), ctx) : []),
      ...(signature
        ? [
            new Paragraph({ keepNext: true, text: cleanText(declaration ?? '') }),
            new Paragraph({
              keepNext: true,
              spacing: { before: 240 },
              children: [new TextRun('Ort und Datum __________________________')],
            }),
            new Paragraph({
              text: cleanText(`__________________________  ${signature}`),
              spacing: { before: 864 },
            }),
          ]
        : []),
    ]),
  ];
  return {
    doc: buildDocument({
      title: work.title || 'üK-Arbeit',
      subject: 'üK-Arbeit',
      author,
      design,
      ctx,
      children,
      updateFields: true,
      titlePage: true,
    }),
    warnings: [...ctx.warnings],
  };
}

// Der allgemeine Export ordnet H2/H3 als Word-Ebenen 3/4 ein. Unter dem
// üK-Hauptteil stehen sie im Inhaltsverzeichnis auf Ebenen 2/3.
function withDocxHeadingLevels(node: TiptapNode, main: boolean): TiptapNode {
  return {
    ...node,
    ...(node.type === 'heading' && {
      attrs: { ...node.attrs, exportHeadingLevel: main ? (node.attrs?.level === 3 ? 3 : 2) : 0 },
    }),
    ...(node.content && { content: node.content.map((child) => withDocxHeadingLevels(child, main)) }),
  };
}
