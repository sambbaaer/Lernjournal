import { Schema } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { EMPTY_CONTEXT_INFO, sanitizeContextMenuInfo } from '@shared/context-menu';
import {
  buildEditorMenu,
  buildFieldMenu,
  buildJournalMenu,
  compact,
  quoteSelection,
  tagCandidate,
  inlineTextForPositions,
  wordRangeAt,
  type EditorMenuState,
  type MenuEntry,
} from './menu-model';

const noop = () => {};

// Alle Aktions-IDs (auch in Untermenüs), ohne Trennlinien
function ids(entries: MenuEntry[]): string[] {
  return entries.flatMap((e) =>
    e.kind === 'item' ? [e.id] : e.kind === 'submenu' ? [e.id, ...ids(e.items)] : [],
  );
}

const base: EditorMenuState = {
  info: EMPTY_CONTEXT_INFO,
  selection: '',
  link: null,
  inTable: false,
  figure: null,
  canUndo: true,
  canRedo: false,
  active: {
    bold: false,
    italic: false,
    underline: false,
    paragraph: true,
    h2: false,
    h3: false,
    bullets: false,
    numbers: false,
  },
  journal: { qvSelected: false, completed: false, inCollection: false },
};

describe('compact', () => {
  it('entfernt doppelte und randständige Trennlinien, leere Untermenüs und Überschriften ohne Einträge', () => {
    const run = noop;
    const out = compact([
      { kind: 'separator' },
      { kind: 'item', id: 'a', label: 'A', run },
      { kind: 'separator' },
      { kind: 'separator' },
      { kind: 'heading', label: 'Leer' },
      { kind: 'separator' },
      { kind: 'submenu', id: 's', label: 'S', items: [{ kind: 'separator' }] },
      { kind: 'item', id: 'b', label: 'B', run },
      { kind: 'separator' },
    ]);
    expect(out.map((e) => e.kind)).toEqual(['item', 'separator', 'item']);
  });
});

describe('Editor-Menü', () => {
  it('zeigt Zwischenablage und Lernjournal-Funktionen auch ohne Markierung', () => {
    const list = ids(buildEditorMenu(base, noop));
    expect(list.slice(0, 4)).toEqual(['paste', 'paste-plain', 'undo', 'redo']);
    expect(list).not.toContain('cut');
    expect(list).not.toContain('copy');
    expect(list).toEqual(
      expect.arrayContaining(['paste', 'paste-plain', 'journal-link', 'drawing-insert', 'symbols']),
    );
    expect(list).not.toContain('search-fachbuch');
    expect(list).not.toContain('tag-add');
  });

  it('bietet zur Markierung Fachbuch-Suche und Schlagwort an', () => {
    const entries = buildEditorMenu({ ...base, selection: 'Farbmessung' }, noop);
    const list = ids(entries);
    expect(list).toContain('search-fachbuch');
    expect(list).toContain('tag-add');
    const search = entries.find((e) => e.kind === 'item' && e.id === 'search-fachbuch');
    expect(search && search.kind === 'item' && search.label).toBe('«Farbmessung» im Fachbuch suchen');
    expect(search && search.kind === 'item' && search.feature).toBe(true);
  });

  it('bietet die Bausteine aus 0.2.0, Merkstelle und Querverweis an', () => {
    const calls: [string, string | undefined][] = [];
    const entries = buildEditorMenu({ ...base, selection: 'Dichte' }, (id, arg) => calls.push([id, arg]));
    expect(ids(entries)).toEqual(expect.arrayContaining(['merkstelle', 'cross-ref', 'blocks', 'block']));
    const insert = entries.find((e) => e.kind === 'submenu' && e.id === 'insert');
    if (insert?.kind !== 'submenu') throw new Error('Einfügen fehlt');
    const blocks = insert.items.find((e) => e.kind === 'submenu' && e.id === 'blocks');
    if (blocks?.kind !== 'submenu') throw new Error('Untermenü fehlt');
    expect(blocks.items.map((e) => e.kind === 'item' && e.label)).toEqual([
      'Merke',
      'Achtung',
      'Tipp',
      'Checkliste',
      'Rechenblock',
      'Störungstabelle',
    ]);
    const calc = blocks.items.find((e) => e.kind === 'item' && e.label === 'Rechenblock');
    if (calc?.kind === 'item') calc.run();
    expect(calls).toEqual([['block', 'calculation']]);
    // Ohne Markierung keine Merkstelle
    expect(ids(buildEditorMenu(base, noop))).not.toContain('merkstelle');
  });

  it('übergibt das normalisierte Schlagwort an die Aktion', () => {
    const calls: [string, string | undefined][] = [];
    const entries = buildEditorMenu({ ...base, selection: '  #Druckplatte ' }, (id, arg) =>
      calls.push([id, arg]),
    );
    const tag = entries.find((e) => e.kind === 'item' && e.id === 'tag-add');
    if (tag?.kind === 'item') tag.run();
    expect(calls).toEqual([['tag-add', 'Druckplatte']]);
  });

  it('zeigt Rechtschreibvorschläge zuerst', () => {
    const info = {
      ...EMPTY_CONTEXT_INFO,
      isEditable: true,
      misspelledWord: 'Farbe2',
      suggestions: ['Farbe'],
    };
    const entries = buildEditorMenu({ ...base, info }, noop);
    expect(entries[0]).toMatchObject({ kind: 'item', id: 'spell-replace', label: 'Farbe', strong: true });
    expect(ids(entries)).toContain('spell-learn');
  });

  it('Journal-Link: öffnen, ändern, entfernen', () => {
    const list = ids(buildEditorMenu({ ...base, link: { kind: 'journal' } }, noop));
    expect(list).toEqual(expect.arrayContaining(['link-open', 'journal-link', 'link-remove']));
    expect(list).not.toContain('web-link');
  });

  it('Weblink: bearbeiten und kopieren, aber nie öffnen', () => {
    const list = ids(buildEditorMenu({ ...base, link: { kind: 'web' } }, noop));
    expect(list).toEqual(expect.arrayContaining(['web-link', 'link-copy', 'link-remove']));
    expect(list).not.toContain('link-open');
  });

  it('Tabelle und Zeichnung bekommen eigene Befehle', () => {
    const list = ids(buildEditorMenu({ ...base, inTable: true, figure: 'drawing' }, noop));
    expect(list).toEqual(
      expect.arrayContaining(['table', 'row-after', 'table-delete', 'drawing-edit', 'caption']),
    );
  });

  it('ohne geöffnetes Journal keine Journal-Befehle', () => {
    const list = ids(buildEditorMenu({ ...base, journal: null, selection: 'Wort' }, noop));
    expect(list).not.toContain('journal');
    expect(list).not.toContain('tag-add');
    expect(list).not.toContain('journal-link');
  });

  it('markiert QV und Abgeschlossen als Umschalter', () => {
    const entries = buildEditorMenu(
      { ...base, journal: { qvSelected: true, completed: false, inCollection: true } },
      noop,
    );
    const journal = entries.find((e) => e.kind === 'submenu' && e.id === 'journal');
    if (journal?.kind !== 'submenu') throw new Error('Untermenü fehlt');
    const byId = new Map(journal.items.flatMap((e) => (e.kind === 'item' ? [[e.id, e]] : [])));
    expect(byId.get('qv')?.checked).toBe(true);
    expect(byId.get('completed')?.checked).toBe(false);
    expect(byId.get('collection-add')?.disabled).toBe(true);
  });
});

describe('Feld-Menü', () => {
  it('kein Menü auf nicht bearbeitbarem Text ohne Markierung', () => {
    expect(buildFieldMenu(EMPTY_CONTEXT_INFO, { canSearch: true }, noop)).toEqual([]);
  });

  it('markierter Text: Kopieren und Fachbuch-Suche', () => {
    const info = { ...EMPTY_CONTEXT_INFO, selectionText: 'Rakel', canCopy: true };
    expect(ids(buildFieldMenu(info, { canSearch: true }, noop))).toEqual(['copy', 'search-fachbuch']);
    expect(ids(buildFieldMenu(info, { canSearch: false }, noop))).toEqual(['copy']);
  });

  it('Eingabefeld: Bearbeiten-Befehle mit Verfügbarkeit', () => {
    const info = { ...EMPTY_CONTEXT_INFO, isEditable: true, canPaste: true, canSelectAll: true };
    const entries = buildFieldMenu(info, { canSearch: true }, noop);
    const paste = entries.find((e) => e.kind === 'item' && e.id === 'paste');
    const cut = entries.find((e) => e.kind === 'item' && e.id === 'cut');
    expect(paste?.kind === 'item' && paste.disabled).toBe(false);
    expect(cut?.kind === 'item' && cut.disabled).toBe(true);
    expect(ids(entries)).toContain('select-all');
  });
});

describe('Journal-Menü', () => {
  it('archivierte Journale: Wiederherstellen statt Archivieren, kein «Abgeschlossen»', () => {
    const list = ids(
      buildJournalMenu({ status: 'archived', qvSelected: false, inCollection: false, canDelete: true }, noop),
    );
    expect(list).toContain('restore');
    expect(list).not.toContain('archive');
    expect(list).not.toContain('completed');
    expect(list).toContain('delete');
  });

  it('Löschen nur, wo es eine Rückfrage gibt', () => {
    const list = ids(
      buildJournalMenu({ status: 'draft', qvSelected: true, inCollection: false, canDelete: false }, noop),
    );
    expect(list).toEqual(
      expect.arrayContaining(['open', 'qv', 'completed', 'collection-add', 'export-pdf', 'archive']),
    );
    expect(list).not.toContain('delete');
  });
});

describe('Hilfsfunktionen', () => {
  it('quoteSelection kürzt und fasst Leerraum zusammen', () => {
    expect(quoteSelection('  a\n b ')).toBe('a b');
    expect(quoteSelection('x'.repeat(40), 10)).toBe(`${'x'.repeat(9)}…`);
  });

  it('tagCandidate lehnt lange, mehrzeilige oder kommagetrennte Markierungen ab', () => {
    expect(tagCandidate('Farbmessung')).toBe('Farbmessung');
    expect(tagCandidate('a')).toBeNull();
    expect(tagCandidate('a, b')).toBeNull();
    expect(tagCandidate('Zeile\nzwei')).toBeNull();
    expect(tagCandidate('eins zwei drei vier fünf')).toBeNull();
    expect(tagCandidate('x'.repeat(61))).toBeNull();
  });

  it('wordRangeAt findet das ganze Wort um die Einfügemarke', () => {
    const text = 'Die Fabre stimmt';
    expect(wordRangeAt(text, 6, 'Fabre')).toEqual({ from: 4, to: 9 });
    expect(wordRangeAt(text, 9, 'Fabre')).toEqual({ from: 4, to: 9 });
    expect(wordRangeAt(text, 0, 'Fabre')).toBeNull();
    // Teil eines längeren Worts zählt nicht
    expect(wordRangeAt('Fabres', 2, 'Fabre')).toBeNull();
  });
});

describe('Rechtschreibkorrektur nach einem Zeilenumbruch', () => {
  const schema = new Schema({
    nodes: {
      doc: { content: 'paragraph+' },
      paragraph: { content: 'inline*' },
      text: { group: 'inline' },
      hardBreak: { group: 'inline', inline: true },
    },
  });

  it('trifft genau das falsch geschriebene Wort', () => {
    const p = schema.node('paragraph', null, [
      schema.text('Zeile eins'),
      schema.node('hardBreak'),
      schema.text('Die Fabre stimmt'),
    ]);
    // Einfügemarke mitten in «Fabre» (Editor-Position im Absatz)
    const offset = 'Zeile eins'.length + 1 + 'Die Fa'.length;
    const range = wordRangeAt(inlineTextForPositions(p), offset, 'Fabre');
    expect(range).not.toBeNull();
    expect(p.textBetween(range!.from, range!.to)).toBe('Fabre');
    // Wortgrenze am Zeilenumbruch: «Die» direkt nach dem Umbruch wird gefunden
    const die = wordRangeAt(inlineTextForPositions(p), 'Zeile eins'.length + 2, 'Die');
    expect(p.textBetween(die!.from, die!.to)).toBe('Die');
  });
});

describe('sanitizeContextMenuInfo', () => {
  it('behält nur erwartete Felder und begrenzt sie', () => {
    const info = sanitizeContextMenuInfo({
      isEditable: true,
      selectionText: 'x'.repeat(900),
      misspelledWord: 'Fabre',
      suggestions: ['Farbe', 42, '', 'y'.repeat(200), 'a', 'b', 'c', 'd', 'e', 'f'],
      canPaste: 'ja',
      source: 'keyboard',
      evil: '<script>',
    });
    expect(info.selectionText).toHaveLength(500);
    expect(info.suggestions).toEqual(['Farbe', 'a', 'b', 'c', 'd', 'e']);
    expect(info.canPaste).toBe(false);
    expect(info.source).toBe('keyboard');
    expect(info).not.toHaveProperty('evil');
  });

  it('übersteht Unsinn', () => {
    expect(sanitizeContextMenuInfo(null)).toEqual(EMPTY_CONTEXT_INFO);
    expect(sanitizeContextMenuInfo('x')).toEqual(EMPTY_CONTEXT_INFO);
  });
});
