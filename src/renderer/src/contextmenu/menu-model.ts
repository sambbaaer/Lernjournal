// Inhalt der Rechtsklick-Menüs, getrennt von der Darstellung (wie ribbon-items.ts).
//
// Ziel: Das Menü ist so vertraut wie in Word (Rechtschreibung, Zwischenablage,
// Format), zeigt aber an der Stelle, wo man gerade arbeitet, auch die
// Lernjournal-Funktionen, die es in Word nicht gibt: Journale verlinken, im
// Fachbuch suchen, Markierung als Schlagwort, Druck-Schemas, Print-Fachsymbole,
// QV-Vormerkung, Sammel-Export. Diese Einträge tragen `feature: true` und
// stehen unter der Überschrift «Lernjournal», damit sie auffallen.
//
// Die Bausteine rufen nur `act(id, arg)` auf – was dahinter passiert, entscheidet
// ContextMenuHost. So lässt sich der Menüaufbau ohne Oberfläche testen.
import type { LucideIcon } from 'lucide-react';
import {
  Archive,
  ArchiveRestore,
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Bold,
  BookOpen,
  CircleCheck,
  ClipboardPaste,
  Columns2,
  Copy,
  FileDown,
  FileText,
  Files,
  FolderOpen,
  FolderTree,
  Globe,
  Heading2,
  Heading3,
  Image,
  Italic,
  LayoutTemplate,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  PanelTop,
  PanelTopOpen,
  PencilRuler,
  Pilcrow,
  Redo2,
  Rows2,
  Scissors,
  Search,
  Smile,
  SpellCheck,
  Star,
  Table,
  Tag,
  Tags,
  TextCursorInput,
  TextSelect,
  Trash2,
  Underline,
  Undo2,
  Sigma,
  Blocks,
  Bookmark,
  Brackets,
} from 'lucide-react';
import { BLOCKS } from '../editor/blocks';
import { TAG_NAME_MAX, normalizeTagName } from '@shared/taxonomy';
import type { ContextMenuInfo } from '@shared/context-menu';

export type MenuItem = {
  kind: 'item';
  id: string;
  label: string;
  icon?: LucideIcon;
  shortcut?: string;
  // Zweite, leise Zeile: erklärt eine Lernjournal-Funktion in wenigen Worten
  hint?: string;
  // Lernjournal-eigene Funktion (Akzentfarbe)
  feature?: boolean;
  // Umschalter (menuitemcheckbox)
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  // Rechtschreibvorschlag (fett wie in Word)
  strong?: boolean;
  run: () => void;
};
export type MenuSubmenu = {
  kind: 'submenu';
  id: string;
  label: string;
  icon?: LucideIcon;
  feature?: boolean;
  items: MenuEntry[];
};
export type MenuEntry = MenuItem | MenuSubmenu | { kind: 'separator' } | { kind: 'heading'; label: string };

export type Act = (id: string, arg?: string) => void;

const SEP: MenuEntry = { kind: 'separator' };

function item(
  act: Act,
  id: string,
  label: string,
  icon?: LucideIcon,
  extra: Partial<Omit<MenuItem, 'kind' | 'id' | 'label' | 'icon' | 'run'>> & { arg?: string } = {},
): MenuItem {
  const { arg, ...rest } = extra;
  return { kind: 'item', id, label, icon, ...rest, run: () => act(id, arg) };
}

// Leere Untermenüs, doppelte/randständige Trennlinien und Überschriften ohne
// Einträge entfernen – die Bausteine dürfen dadurch einfach bleiben.
export function compact(entries: MenuEntry[]): MenuEntry[] {
  const cleaned: MenuEntry[] = [];
  for (const e of entries) {
    if (e.kind === 'submenu') {
      const items = compact(e.items);
      if (items.some((i) => i.kind === 'item' || i.kind === 'submenu')) cleaned.push({ ...e, items });
    } else {
      cleaned.push(e);
    }
  }
  const out: MenuEntry[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const e = cleaned[i]!;
    if (e.kind === 'separator') {
      const prev = out[out.length - 1];
      if (!prev || prev.kind === 'separator') continue;
      if (prev.kind === 'heading') out.pop();
      out.push(e);
    } else if (e.kind === 'heading') {
      const next = cleaned[i + 1];
      if (!next || next.kind === 'separator' || next.kind === 'heading') continue;
      out.push(e);
    } else {
      out.push(e);
    }
  }
  while (out.length > 0 && out[out.length - 1]!.kind === 'separator') out.pop();
  return out;
}

// Markierten Text für die Anzeige kürzen («Farbmessung mit dem Spektro…»)
export function quoteSelection(text: string, max = 28): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  return oneLine.length > max ? `${oneLine.slice(0, max - 1).trimEnd()}…` : oneLine;
}

// Eignet sich die Markierung als Schlagwort? Kurz, eine Zeile, kein Komma.
export function tagCandidate(selection: string): string | null {
  if (/[\n\r,]/.test(selection)) return null;
  const name = normalizeTagName(selection);
  if (name.length < 2 || name.length > TAG_NAME_MAX) return null;
  if (name.split(' ').length > 4) return null;
  return name;
}

// Bereich des Worts «word» im Text um die Stelle «offset» (für Rechtschreib-
// korrekturen direkt im Editor). null, wenn das Wort dort nicht steht.
export function wordRangeAt(text: string, offset: number, word: string): { from: number; to: number } | null {
  if (!word) return null;
  const start = Math.max(0, offset - word.length);
  for (let i = Math.min(offset, text.length); i >= start; i--) {
    if (text.startsWith(word, i) && i <= offset && offset <= i + word.length) {
      const before = text[i - 1];
      const after = text[i + word.length];
      const isLetter = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);
      if (!isLetter(before) && !isLetter(after)) return { from: i, to: i + word.length };
    }
  }
  return null;
}

// Text eines Absatzes, dessen Stellen den Editor-Positionen entsprechen:
// Zeilenumbrüche (Umschalt+Enter) und andere Inline-Knoten zählen als ein
// Zeichen. Fehler vorher: textContent liess sie weg, die Korrektur traf nach
// einem Zeilenumbruch die falschen Buchstaben.
export function inlineTextForPositions(parent: {
  content: { size: number };
  textBetween: (from: number, to: number, blockSeparator?: string, leafText?: string) => string;
}): string {
  return parent.textBetween(0, parent.content.size, undefined, '￼');
}

export const PRINT_SYMBOLS = [
  { symbol: 'ΔE', title: 'Delta E (Farbabstand)' },
  { symbol: 'µm', title: 'Mikrometer' },
  { symbol: '°C', title: 'Grad Celsius' },
  { symbol: '±', title: 'Plus/Minus (Toleranz)' },
  { symbol: '×', title: 'Mal (Format, z. B. 70 × 100 cm)' },
  { symbol: 'g/m²', title: 'Flächengewicht (Grammatur)' },
] as const;

function spellingEntries(info: ContextMenuInfo, act: Act): MenuEntry[] {
  if (!info.misspelledWord) return [];
  const entries: MenuEntry[] = info.suggestions.map((s) =>
    item(act, 'spell-replace', s, undefined, { arg: s, strong: true }),
  );
  if (entries.length === 0)
    entries.push(item(act, 'spell-none', 'Keine Vorschläge', SpellCheck, { disabled: true }));
  entries.push(
    item(act, 'spell-learn', `«${quoteSelection(info.misspelledWord)}» ins Wörterbuch`, SpellCheck),
    SEP,
  );
  return entries;
}

// --- Abschnitts-Editor (Auftrag, Durchführung, Reflexion …) ----------------

export type EditorMenuState = {
  info: ContextMenuInfo;
  // markierter Text im Editor ('' = keine Markierung)
  selection: string;
  link: { kind: 'journal' } | { kind: 'web' } | null;
  inTable: boolean;
  figure: 'image' | 'drawing' | null;
  canUndo: boolean;
  canRedo: boolean;
  active: {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    paragraph: boolean;
    h2: boolean;
    h3: boolean;
    bullets: boolean;
    numbers: boolean;
  };
  // Geöffnetes Journal (null in Vorlagen o. ä.)
  journal: { qvSelected: boolean; completed: boolean; inCollection: boolean; isUek?: boolean } | null;
};

export function buildEditorMenu(s: EditorMenuState, act: Act): MenuEntry[] {
  const hasSel = s.selection.trim().length > 0;
  const tag = hasSel ? tagCandidate(s.selection) : null;
  const q = quoteSelection(s.selection);
  const entries: MenuEntry[] = [
    ...spellingEntries(s.info, act),
    ...(hasSel
      ? [
          item(act, 'cut', 'Ausschneiden', Scissors, { shortcut: 'Ctrl+X' }),
          item(act, 'copy', 'Kopieren', Copy, { shortcut: 'Ctrl+C' }),
        ]
      : []),
    item(act, 'paste', 'Aus Zwischenablage einfügen', ClipboardPaste, {
      shortcut: 'Ctrl+V',
      hint: 'Text, Word-Inhalt oder Bildschirmfoto',
    }),
    item(act, 'paste-plain', 'Nur Text übernehmen', FileText, { shortcut: 'Ctrl+Shift+V' }),
    SEP,
    item(act, 'undo', 'Rückgängig', Undo2, { shortcut: 'Ctrl+Z', disabled: !s.canUndo }),
    item(act, 'redo', 'Wiederholen', Redo2, { shortcut: 'Ctrl+Y', disabled: !s.canRedo }),
    SEP,
  ];

  // Was unter dem Mauszeiger liegt
  if (s.link?.kind === 'journal') {
    entries.push(
      item(act, 'link-open', 'Verlinktes Journal öffnen', BookOpen, {
        feature: true,
        hint: 'Auch mit Strg+Klick auf den Link',
      }),
      item(act, 'journal-link', 'Link zu Journal ändern …', Link2, { feature: true }),
      item(act, 'link-remove', 'Link entfernen', Link2Off),
    );
  } else if (s.link?.kind === 'web') {
    entries.push(
      item(act, 'web-link', 'Weblink bearbeiten …', Globe),
      item(act, 'link-copy', 'Adresse kopieren', Copy),
      item(act, 'link-remove', 'Link entfernen', Link2Off),
    );
  }
  if (s.figure === 'drawing') {
    entries.push(
      item(act, 'drawing-edit', 'Zeichnung bearbeiten …', PencilRuler, { feature: true }),
      item(act, 'caption', 'Legende bearbeiten', TextCursorInput),
    );
  } else if (s.figure === 'image') {
    entries.push(item(act, 'caption', 'Legende bearbeiten', TextCursorInput));
  }
  if (s.inTable) {
    entries.push({
      kind: 'submenu',
      id: 'table',
      label: 'Tabelle',
      icon: Table,
      items: [
        item(act, 'row-before', 'Zeile oberhalb einfügen', BetweenHorizontalStart),
        item(act, 'row-after', 'Zeile unterhalb einfügen', BetweenHorizontalEnd),
        item(act, 'col-before', 'Spalte links einfügen', BetweenVerticalStart),
        item(act, 'col-after', 'Spalte rechts einfügen', BetweenVerticalEnd),
        SEP,
        item(act, 'header-row', 'Kopfzeile ein/aus', PanelTop),
        SEP,
        item(act, 'row-delete', 'Zeile löschen', Rows2),
        item(act, 'col-delete', 'Spalte löschen', Columns2),
        item(act, 'table-delete', 'Tabelle löschen', Trash2, { danger: true }),
      ],
    });
  }
  entries.push(SEP);

  if (hasSel) {
    entries.push(
      item(act, 'search-fachbuch', `«${q}» im Fachbuch suchen`, Search, {
        feature: true,
        hint: 'Findet die Stelle in allen Journalen',
      }),
    );
  }
  if (tag && s.journal) {
    entries.push(
      item(act, 'tag-add', `«${quoteSelection(tag)}» als Schlagwort`, Tag, {
        feature: true,
        arg: tag,
        hint: 'Ordnet das Journal im Fachbuch ein',
      }),
    );
  }
  if (hasSel && s.journal) {
    entries.push(
      item(act, 'merkstelle', 'Als Merkstelle markieren …', Bookmark, {
        feature: true,
        hint: 'Erscheint im Fachbuch-Register mit Rückweg hierher',
      }),
    );
  }
  if (!s.link)
    entries.push({
      kind: 'submenu',
      id: 'references',
      label: 'Verknüpfen',
      icon: Link2,
      items: [
        item(act, 'web-link', 'Weblink …', Globe),
        ...(s.journal
          ? [
              item(
                act,
                'journal-link',
                hasSel ? 'Markierung mit Journal verlinken …' : 'Link zu Journal einfügen …',
                Link2,
              ),
              item(act, 'cross-ref', 'Querverweis [[…]] …', Brackets, {
                hint: 'Auf ein Journal oder Schlagwort verweisen',
              }),
            ]
          : []),
      ],
    });
  const extras: MenuEntry[] = [
    {
      kind: 'submenu',
      id: 'blocks',
      label: 'Baustein',
      icon: Blocks,
      feature: true,
      items: BLOCKS.map((b) => item(act, 'block', b.label, undefined, { arg: b.id, hint: b.description })),
    },
    item(act, 'drawing-insert', 'Zeichnung / Druck-Schema …', PencilRuler, {
      feature: true,
      hint: 'Druckwerk, Passkreuze, Farbbalken, Bogenlauf',
    }),
    {
      kind: 'submenu',
      id: 'symbols',
      label: 'Print-Fachsymbol',
      icon: Sigma,
      feature: true,
      items: [
        ...PRINT_SYMBOLS.map((p) =>
          item(act, 'symbol', p.symbol, undefined, { arg: p.symbol, hint: p.title, strong: true }),
        ),
        SEP,
        item(act, 'emoji', 'Weitere Symbole und Emoji', Smile, { shortcut: 'Win+.' }),
      ],
    },
  ];
  if (s.journal) {
    const j = s.journal;
    entries.push({
      kind: 'submenu',
      id: 'journal',
      label: 'Dieses Journal',
      icon: BookOpen,
      feature: true,
      items: [
        item(act, 'categories', 'Kategorien zuordnen …', FolderTree),
        item(act, 'tags', 'Schlagwörter …', Tags),
        item(act, 'links', 'Verwandtes Journal verknüpfen …', Link2),
        SEP,
        ...(!j.isUek
          ? [
              item(act, 'qv', 'Für QV vormerken', Star, {
                checked: j.qvSelected,
                hint: 'Auswahl der Lernberichte fürs QV',
              }),
            ]
          : []),
        item(act, 'completed', j.isUek ? 'Abgegeben' : 'Abgeschlossen', CircleCheck, {
          checked: j.completed,
        }),
        SEP,
        ...(!j.isUek ? [item(act, 'save-template', 'Als Vorlage speichern …', LayoutTemplate)] : []),
        item(
          act,
          'collection-add',
          j.inCollection ? 'Bereits in der Sammlung' : 'Zur Sammlung hinzufügen',
          Files,
          {
            disabled: j.inCollection,
            hint: 'Mehrere Journale in einem Dokument',
          },
        ),
        item(act, 'export-pdf', 'Als PDF exportieren …', FileDown),
        item(act, 'export-word', 'Als Word exportieren …', FileDown),
      ],
    });
  }
  entries.push(
    SEP,
    {
      kind: 'submenu',
      id: 'format',
      label: 'Format',
      icon: Pilcrow,
      items: [
        item(act, 'bold', 'Fett', Bold, { shortcut: 'Ctrl+B', checked: s.active.bold }),
        item(act, 'italic', 'Kursiv', Italic, { shortcut: 'Ctrl+I', checked: s.active.italic }),
        item(act, 'underline', 'Unterstrichen', Underline, {
          shortcut: 'Ctrl+U',
          checked: s.active.underline,
        }),
        SEP,
        item(act, 'paragraph', 'Standard', Pilcrow, { checked: s.active.paragraph }),
        item(act, 'h2', 'Überschrift 2', Heading2, { checked: s.active.h2 }),
        item(act, 'h3', 'Überschrift 3', Heading3, { checked: s.active.h3 }),
        SEP,
        item(act, 'bullets', 'Aufzählung', List, { checked: s.active.bullets }),
        item(act, 'numbers', 'Nummerierung', ListOrdered, { checked: s.active.numbers }),
      ],
    },
    {
      kind: 'submenu',
      id: 'insert',
      label: 'Einfügen',
      icon: PanelTopOpen,
      items: [
        item(act, 'image', 'Bild aus Datei …', Image),
        item(act, 'table-insert', 'Tabelle', Table, { disabled: s.inTable }),
        ...extras,
        ...(s.journal ? [SEP, item(act, 'section', 'Abschnitt hinzufügen …', PanelTopOpen)] : []),
      ],
    },
    SEP,
    item(act, 'select-all', 'Alles markieren', TextSelect, { shortcut: 'Ctrl+A' }),
  );
  return compact(entries);
}

// --- Gewöhnliche Eingabefelder und markierter Text -------------------------

export function buildFieldMenu(info: ContextMenuInfo, opts: { canSearch: boolean }, act: Act): MenuEntry[] {
  const sel = info.selectionText.trim();
  if (!info.isEditable && !sel) return [];
  const entries: MenuEntry[] = [...spellingEntries(info, act)];
  if (info.isEditable) {
    entries.push(
      item(act, 'undo', 'Rückgängig', Undo2, { shortcut: 'Ctrl+Z', disabled: !info.canUndo }),
      item(act, 'redo', 'Wiederholen', Redo2, { shortcut: 'Ctrl+Y', disabled: !info.canRedo }),
      SEP,
      item(act, 'cut', 'Ausschneiden', Scissors, { shortcut: 'Ctrl+X', disabled: !info.canCut }),
    );
  }
  entries.push(item(act, 'copy', 'Kopieren', Copy, { shortcut: 'Ctrl+C', disabled: !info.canCopy }));
  if (info.isEditable) {
    entries.push(
      item(act, 'paste', 'Einfügen', ClipboardPaste, { shortcut: 'Ctrl+V', disabled: !info.canPaste }),
      SEP,
      item(act, 'emoji', 'Emoji und Symbole', Smile, { shortcut: 'Win+.' }),
    );
  }
  if (sel && opts.canSearch) {
    entries.push(
      SEP,
      { kind: 'heading', label: 'Lernjournal' },
      item(act, 'search-fachbuch', `«${quoteSelection(sel)}» im Fachbuch suchen`, Search, {
        feature: true,
        hint: 'Findet die Stelle in allen Journalen',
      }),
    );
  }
  if (info.canSelectAll) {
    entries.push(SEP, item(act, 'select-all', 'Alles markieren', TextSelect, { shortcut: 'Ctrl+A' }));
  }
  return compact(entries);
}

// --- Journal in einer Liste (Journale, Fachbuch, Suche) ---------------------

export type JournalMenuState = {
  status: 'draft' | 'completed' | 'archived';
  qvSelected: boolean;
  inCollection: boolean;
  canDelete: boolean;
  isUek?: boolean;
};

export function buildJournalMenu(j: JournalMenuState, act: Act): MenuEntry[] {
  return compact([
    item(act, 'open', 'Öffnen', FolderOpen, { shortcut: 'Enter' }),
    ...(!j.isUek
      ? [item(act, 'duplicate', 'Duplizieren', Copy, { hint: 'Neues Journal mit gleichem Aufbau' })]
      : []),
    SEP,
    { kind: 'heading', label: 'Lernjournal' },
    ...(!j.isUek
      ? [
          item(act, 'qv', 'Für QV vormerken', Star, {
            feature: true,
            checked: j.qvSelected,
            hint: 'Auswahl der Lernberichte fürs QV',
          }),
        ]
      : []),
    ...(j.status === 'archived'
      ? []
      : [
          item(act, 'completed', j.isUek ? 'Abgegeben' : 'Abgeschlossen', CircleCheck, {
            feature: true,
            checked: j.status === 'completed',
          }),
        ]),
    item(
      act,
      'collection-add',
      j.inCollection ? 'Bereits in der Sammlung' : 'Zur Sammlung hinzufügen',
      Files,
      {
        feature: true,
        disabled: j.inCollection,
        hint: 'Mehrere Journale in einem Dokument',
      },
    ),
    item(act, 'export-pdf', 'Als PDF exportieren …', FileDown),
    item(act, 'export-word', 'Als Word exportieren …', FileDown),
    SEP,
    ...(j.isUek
      ? []
      : [
          j.status === 'archived'
            ? item(act, 'restore', 'Wiederherstellen', ArchiveRestore)
            : item(act, 'archive', 'Archivieren', Archive, { hint: 'Ausgeblendet, bleibt aber erhalten' }),
        ]),
    ...(j.canDelete ? [item(act, 'delete', 'Löschen …', Trash2, { danger: true, shortcut: 'Delete' })] : []),
  ]);
}
