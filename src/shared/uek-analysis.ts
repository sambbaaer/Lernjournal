import type { JournalSection, Sections } from './journal';
import { UEK_SECTIONS, type UekAnalysis, type UekCover, type UekSettings } from './uek';

type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Node[] };

function visibleText(node: Node): string {
  switch (node.type) {
    case 'text':
      return node.text ?? '';
    case 'hardBreak':
      return '\n';
    case 'figure':
    case 'drawing':
      return typeof node.attrs?.caption === 'string' ? node.attrs.caption : '';
    case 'webPreview':
      return ['title', 'description', 'url'].map((key) => node.attrs?.[key] ?? '').join('\n');
    default: {
      const inline = ['paragraph', 'heading', 'calcLine'].includes(node.type ?? '');
      return (node.content ?? []).map(visibleText).join(inline ? '' : '\n');
    }
  }
}

export function countsForUek(section: Pick<JournalSection, 'id' | 'countForUek'>): boolean {
  return section.countForUek ?? UEK_SECTIONS.find(({ id }) => id === section.id)?.counted ?? true;
}

export function analyzeUek(sections: Sections): UekAnalysis {
  const populated = new Set<string>();
  let hasGraphic = false;
  let uncaptioned = 0;
  const total = { withSpaces: 0, withoutSpaces: 0 };
  function checkGraphics(node: Node, body: boolean): boolean {
    if (node.type === 'figure' || node.type === 'drawing') {
      if (body) hasGraphic = true;
      if (!String(node.attrs?.caption ?? '').trim()) uncaptioned++;
      return true;
    }
    // Alle Kinder besuchen, damit auch mehrere fehlende Legenden gezählt werden.
    return (node.content ?? []).map((child) => checkGraphics(child, body)).some(Boolean);
  }
  const breakdown = sections.map((section) => {
    const template = UEK_SECTIONS.find(({ id }) => id === section.id);
    const doc = section.doc as Node;
    const text = visibleText(doc);
    const graphic = checkGraphics(doc, template?.role === 'body');
    if (graphic || text.trim()) populated.add(section.id);
    // Gezählt werden Unicode-Zeichen nach NFC. Umbrüche und Tabulatoren dienen dem Layout.
    const content = `${section.heading ?? ''}\n${text}`.normalize('NFC').replace(/[\r\n\t\u2028\u2029]/g, '');
    const withSpaces = [...content].length;
    const withoutSpaces = [...content.replace(/\s/gu, '')].length;
    const counted = countsForUek(section);
    if (counted) {
      total.withSpaces += withSpaces;
      total.withoutSpaces += withoutSpaces;
    }
    return { id: section.id, heading: section.heading, counted, withSpaces, withoutSpaces };
  });
  return {
    total,
    sections: breakdown,
    hasGraphic,
    uncaptioned,
    emptySections: UEK_SECTIONS.filter(({ id, role }) => role !== 'appendix' && !populated.has(id)).map(
      ({ heading }) => heading,
    ),
  };
}

export const formatUekNumber = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');

export function uekExtent(analysis: UekAnalysis, settings: UekSettings) {
  const count = settings.withSpaces ? analysis.total.withSpaces : analysis.total.withoutSpaces;
  const status =
    count < settings.minimum
      ? `zu kurz (−${formatUekNumber(settings.minimum - count)})`
      : count > settings.maximum
        ? `zu lang (+${formatUekNumber(count - settings.maximum)})`
        : 'im Rahmen';
  return { count, status, inRange: count >= settings.minimum && count <= settings.maximum };
}

export function uekHints(
  title: string,
  cover: UekCover,
  analysis: UekAnalysis,
  settings: UekSettings,
  printName?: string,
): string[] {
  const hints = [
    [title, 'Thema fehlt.'],
    [cover.className, 'Klasse fehlt.'],
    [cover.dueDate, 'Abgabetermin fehlt.'],
    [cover.school, 'Schule fehlt.'],
    ...(printName === undefined ? [] : [[printName, 'Für den Druck fehlt der Name im Profil.']]),
  ]
    .filter(([value]) => !value?.trim())
    .map(([, hint]) => hint!);
  for (const heading of analysis.emptySections) hints.push(`«${heading}» ist leer oder fehlt.`);
  if (!analysis.hasGraphic) hints.push('Ergänze im Hauptteil mindestens eine selbst erstellte Grafik.');
  const extent = uekExtent(analysis, settings);
  if (!extent.inRange) hints.push(`Zeichenumfang ${extent.status}.`);
  if (analysis.uncaptioned) hints.push(`${analysis.uncaptioned} Abbildung(en) ohne Legende.`);
  return hints;
}
