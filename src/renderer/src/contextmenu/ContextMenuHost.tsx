// Rechtsklick-Menü der ganzen Oberfläche.
//
// Ablauf: Der Rechtsklick (oder die Kontextmenütaste / Umschalt+F10) löst in
// der Seite das «contextmenu»-Ereignis aus – hier merken wir uns, worauf
// geklickt wurde. Danach meldet der Hauptprozess die Angaben von Chromium
// (Rechtschreibvorschläge, Bearbeiten-Möglichkeiten). Erst dann bauen wir das
// passende Menü: Abschnitts-Editor, Journal in einer Liste oder ein normales
// Eingabefeld.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import type { ContextMenuInfo, EditCommand } from '@shared/context-menu';
import { journalIdFromHref } from '@shared/links';
import { nameKey } from '@shared/taxonomy';
import type { JournalSummary } from '@shared/journal';
import { useActiveEditor } from '../editor/EditorContext';
import { BLOCKS, insertBlock, type BlockId } from '../editor/blocks';
import { editorDialogs } from '../editor/editor-dialogs';
import { insertImages, pasteFromClipboard, pickImageFiles } from '../editor/insert-image';
import {
  duplicateJournal,
  openJournal,
  openLinkedJournal,
  setJournalStatus,
  setJournalTags,
  setQvSelected,
} from '../journal/actions';
import type { Action, AppState } from '../state/app-state';
import { useApp } from '../state/AppContext';
import { ContextMenu } from './ContextMenu';
import {
  buildEditorMenu,
  buildFieldMenu,
  buildJournalMenu,
  inlineTextForPositions,
  wordRangeAt,
  type MenuEntry,
} from './menu-model';
import { journalDeleteHandler } from './registry';

type Dispatch = (a: Action) => void;
type Pending = { target: Element; x: number; y: number; focused: Element | null; at: number };
type Open = {
  entries: MenuEntry[];
  x: number;
  y: number;
  label: string;
  keyboard: boolean;
  restore: Element | null;
};

// Der Tiptap-Editor hängt an seinem DOM-Element (dom.editor)
function editorOf(el: Element | null): Editor | null {
  const dom = el?.closest('.ProseMirror') as (HTMLElement & { editor?: Editor }) | null;
  const e = dom?.editor;
  return e && !e.isDestroyed ? e : null;
}

function edit(command: EditCommand) {
  void window.lernjournal.app.editCommand({ command }).catch(() => null);
}

// Text als reinen Text kopieren (ohne Zwischenablage-Berechtigung der Seite)
function copyPlainText(text: string) {
  const active = document.activeElement as HTMLElement | null;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  active?.focus?.();
}

function searchFachbuch(dispatch: Dispatch, term: string) {
  const query = term.replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!query) return;
  dispatch({ type: 'navigate', view: 'fachbuch' });
  dispatch({ type: 'fachbuchChanged', change: { query, scope: { kind: 'all' }, includeArchived: true } });
  dispatch({ type: 'requestFocus', target: 'fachbuch-results' });
}

function addToCollection(state: AppState, dispatch: Dispatch, id: string) {
  if (state.collection.ids.includes(id)) return;
  const ids = [...state.collection.ids, id];
  dispatch({ type: 'collectionChanged', change: { ids } });
  dispatch({
    type: 'notice',
    text: `Zur Sammlung hinzugefügt (${ids.length} ${ids.length === 1 ? 'Journal' : 'Journale'}). Export unter «Exportieren → Mehrere Journale».`,
  });
}

export function ContextMenuHost() {
  const { state, dispatch } = useApp();
  const { setEditor } = useActiveEditor();
  const pending = useRef<Pending | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  // Aktuellster Zustand für die Ereignis-Handler (ohne sie neu anzumelden)
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // 1) Ziel des Rechtsklicks merken (vor der Meldung des Hauptprozesses)
  useEffect(() => {
    const onContext = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      if (e.target.closest('[data-lj-context-menu]')) return;
      pending.current = {
        target: e.target,
        x: e.clientX,
        y: e.clientY,
        focused: document.activeElement,
        at: Date.now(),
      };
    };
    window.addEventListener('contextmenu', onContext, true);
    return () => window.removeEventListener('contextmenu', onContext, true);
  }, []);

  // 2) Meldung des Hauptprozesses → Menü bauen (buildRef: immer die aktuelle Fassung)
  const buildRef = useRef<((p: Pending, info: ContextMenuInfo) => Open | null) | null>(null);
  useEffect(
    () =>
      window.lernjournal.app.onContextMenu((info) => {
        const p = pending.current;
        pending.current = null;
        if (!p || Date.now() - p.at > 2000 || !p.target.isConnected) return;
        setOpen(buildRef.current?.(p, info) ?? null);
      }),
    [],
  );

  function anchorFor(p: Pending, info: ContextMenuInfo, editor: Editor | null): { x: number; y: number } {
    if (info.source === 'keyboard' || (p.x === 0 && p.y === 0)) {
      if (editor) {
        try {
          const c = editor.view.coordsAtPos(editor.state.selection.head);
          return { x: c.left, y: c.bottom + 2 };
        } catch {
          /* unten: Rechteck des Elements */
        }
      }
      const r = p.target.getBoundingClientRect();
      return { x: r.left + 8, y: r.top + Math.min(r.height, 28) };
    }
    return { x: p.x, y: p.y };
  }

  function buildFor(p: Pending, info: ContextMenuInfo): Open | null {
    const s = stateRef.current;
    const editor = editorOf(p.target);
    if (editor && editor.isEditable) return buildEditor(p, info, editor);

    // Journal in einer Liste (Journale, Fachbuch-Treffer, Start)
    const row = p.target.closest<HTMLElement>('[data-journal-id]');
    const sel = info.selectionText.trim();
    if (row && !(sel && !info.isEditable && row.contains(window.getSelection()?.anchorNode ?? null))) {
      const id = row.dataset['journalId'] ?? '';
      const j = s.journals.find((x) => x.id === id);
      if (j) {
        const { x, y } = anchorFor(p, info, null);
        return {
          entries: buildJournalMenu(
            {
              status: j.status,
              qvSelected: j.qvSelected,
              isUek: Boolean(j.uek),
              inCollection: s.collection.ids.includes(j.id),
              canDelete: journalDeleteHandler() !== null && row.matches('tr'),
            },
            (action) => runJournalAction(action, j),
          ),
          x,
          y,
          label: 'Journal',
          keyboard: info.source === 'keyboard',
          restore: p.focused,
        };
      }
    }

    // Eingabefeld oder markierter Text
    const entries = buildFieldMenu(info, { canSearch: s.project !== null }, (action, arg) =>
      runFieldAction(action, arg, info),
    );
    if (entries.length === 0) return null;
    const { x, y } = anchorFor(p, info, null);
    return {
      entries,
      x,
      y,
      label: 'Bearbeiten',
      keyboard: info.source === 'keyboard',
      restore: p.focused,
    };
  }

  function buildEditor(p: Pending, info: ContextMenuInfo, editor: Editor): Open {
    const s = stateRef.current;
    const figureEl = p.target.closest<HTMLElement>('figure.lj-figure');
    const linkEl = p.target.closest('a');

    // Wie in Word: Rechtsklick ausserhalb der Markierung setzt die Einfügemarke dorthin
    let clickPos: number | null = null;
    if (info.source === 'mouse' && !figureEl) {
      clickPos = editor.view.posAtCoords({ left: p.x, top: p.y })?.pos ?? null;
      const { from, to } = editor.state.selection;
      if (clickPos !== null && (clickPos < from || clickPos > to)) {
        editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, clickPos)));
      }
    }
    setEditor(editor);

    const { from, to, empty } = editor.state.selection;
    const selection = empty ? '' : editor.state.doc.textBetween(from, to, ' ', ' ');
    const href =
      linkEl?.getAttribute('href') ?? (editor.isActive('link') ? editor.getAttributes('link')['href'] : null);
    const linkJournalId = journalIdFromHref(typeof href === 'string' ? href : null);
    const link = href ? (linkJournalId ? { kind: 'journal' as const } : { kind: 'web' as const }) : null;
    const figure = figureEl ? (figureEl.matches('[data-drawing]') ? 'drawing' : 'image') : null;
    const journalOpen = s.view === 'journal' && s.openJournal ? s.openJournal : null;
    const summary = journalOpen ? (s.journals.find((j) => j.id === journalOpen.id) ?? journalOpen) : null;

    const entries = buildEditorMenu(
      {
        info,
        selection,
        link,
        inTable: editor.isActive('table'),
        figure,
        canUndo: editor.can().undo(),
        canRedo: editor.can().redo(),
        active: {
          bold: editor.isActive('bold'),
          italic: editor.isActive('italic'),
          underline: editor.isActive('underline'),
          paragraph: editor.isActive('paragraph'),
          h2: editor.isActive('heading', { level: 2 }),
          h3: editor.isActive('heading', { level: 3 }),
          bullets: editor.isActive('bulletList'),
          numbers: editor.isActive('orderedList'),
        },
        journal: summary
          ? {
              qvSelected: summary.qvSelected,
              isUek: Boolean(summary.uek),
              completed: summary.status === 'completed',
              inCollection: s.collection.ids.includes(summary.id),
            }
          : null,
      },
      (action, arg) =>
        runEditorAction(action, arg, {
          editor,
          info,
          clickPos,
          figureEl,
          href: typeof href === 'string' ? href : null,
          linkJournalId,
          selection,
          journal: summary,
        }),
    );
    const { x, y } = anchorFor(p, info, editor);
    return {
      entries,
      x,
      y,
      label: 'Journal bearbeiten',
      keyboard: info.source === 'keyboard',
      restore: p.focused,
    };
  }

  function runEditorAction(
    action: string,
    arg: string | undefined,
    c: {
      editor: Editor;
      info: ContextMenuInfo;
      clickPos: number | null;
      figureEl: HTMLElement | null;
      href: string | null;
      linkJournalId: string | null;
      selection: string;
      journal: JournalSummary | null;
    },
  ) {
    const s = stateRef.current;
    const e = c.editor;
    if (e.isDestroyed) return;
    const chain = () => e.chain().focus();
    switch (action) {
      case 'spell-replace': {
        if (!arg) return;
        // Im Editor-Dokument ersetzen (sauber rückgängig zu machen); sonst über Chromium
        const head = e.state.selection.$head;
        const range = wordRangeAt(
          inlineTextForPositions(head.parent),
          head.parentOffset,
          c.info.misspelledWord,
        );
        if (range) {
          const start = head.start();
          chain()
            .insertContentAt({ from: start + range.from, to: start + range.to }, arg)
            .run();
        } else {
          e.commands.focus();
          void window.lernjournal.app.spelling({ replace: arg }).catch(() => null);
        }
        return;
      }
      case 'spell-learn':
        void window.lernjournal.app.spelling({ learn: true }).catch(() => null);
        e.commands.focus();
        return;
      case 'cut':
      case 'copy':
        e.commands.focus();
        edit(action);
        return;
      case 'paste':
        return pasteFromClipboard(e, dispatch);
      case 'paste-plain':
        return pasteFromClipboard(e, dispatch, { plainText: true });
      case 'link-open':
        if (c.linkJournalId) void openLinkedJournal(dispatch, c.linkJournalId);
        return;
      case 'journal-link':
        if (!editorDialogs()) return;
        e.commands.focus();
        editorDialogs()!.journalLink();
        return;
      case 'web-link':
        if (!editorDialogs()) return;
        e.commands.focus();
        editorDialogs()!.webLink();
        return;
      case 'link-remove':
        chain().extendMarkRange('link').unsetLink().run();
        return;
      case 'link-copy':
        if (c.href) copyPlainText(c.href);
        dispatch({ type: 'notice', text: 'Adresse kopiert.' });
        return;
      case 'drawing-edit':
        c.figureEl?.querySelector<HTMLButtonElement>('.lj-drawing-edit')?.click();
        return;
      case 'caption':
        c.figureEl?.querySelector<HTMLInputElement>('figcaption input')?.focus();
        return;
      case 'row-before':
        chain().addRowBefore().run();
        return;
      case 'row-after':
        chain().addRowAfter().run();
        return;
      case 'col-before':
        chain().addColumnBefore().run();
        return;
      case 'col-after':
        chain().addColumnAfter().run();
        return;
      case 'header-row':
        chain().toggleHeaderRow().run();
        return;
      case 'row-delete':
        chain().deleteRow().run();
        return;
      case 'col-delete':
        chain().deleteColumn().run();
        return;
      case 'table-delete':
        chain().deleteTable().run();
        return;
      case 'search-fachbuch':
        searchFachbuch(dispatch, c.selection);
        return;
      case 'tag-add': {
        const j = c.journal;
        if (!j || !arg) return;
        const byId = new Map(s.taxonomy.tags.map((t) => [t.id, t.name]));
        const current = j.tagIds.map((id) => byId.get(id)).filter((n): n is string => !!n);
        if (current.some((n) => nameKey(n) === nameKey(arg))) {
          dispatch({ type: 'notice', text: `«${arg}» ist bereits ein Schlagwort dieses Journals.` });
          return;
        }
        // Schreibweise eines bestehenden Schlagworts übernehmen
        const known = s.taxonomy.tags.find((t) => nameKey(t.name) === nameKey(arg))?.name ?? arg;
        void setJournalTags(dispatch, j.id, [...current, known]).then((ok) => {
          if (ok) dispatch({ type: 'notice', text: `Schlagwort «${known}» hinzugefügt.` });
        });
        e.commands.focus();
        return;
      }
      case 'drawing-insert':
        editorDialogs()?.drawing(e);
        return;
      case 'block':
        if (arg && BLOCKS.some((b) => b.id === arg) && !insertBlock(e, arg as BlockId))
          dispatch({ type: 'notice', text: 'Dieser Baustein lässt sich hier nicht einfügen.' });
        return;
      case 'merkstelle':
        dispatch({ type: 'openMerkstelleDialog' });
        return;
      case 'cross-ref':
        dispatch({ type: 'openCrossRef', source: 'ribbon' });
        return;
      case 'symbol':
        if (arg) chain().insertContent(arg).run();
        return;
      case 'emoji':
        e.commands.focus();
        edit('emoji');
        return;
      case 'bold':
        chain().toggleBold().run();
        return;
      case 'italic':
        chain().toggleItalic().run();
        return;
      case 'underline':
        chain().toggleUnderline().run();
        return;
      case 'paragraph':
        chain().setParagraph().run();
        return;
      case 'h2':
        chain().toggleHeading({ level: 2 }).run();
        return;
      case 'h3':
        chain().toggleHeading({ level: 3 }).run();
        return;
      case 'bullets':
        chain().toggleBulletList().run();
        return;
      case 'numbers':
        chain().toggleOrderedList().run();
        return;
      case 'image': {
        const id = c.journal?.id ?? s.openJournal?.id;
        if (!id) return;
        void pickImageFiles().then((files) => insertImages(e, files, id, dispatch));
        return;
      }
      case 'table-insert':
        chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
        return;
      case 'section':
        dispatch({ type: 'openJournalSectionForm' });
        return;
      case 'undo':
        chain().undo().run();
        return;
      case 'redo':
        chain().redo().run();
        return;
      case 'select-all':
        chain().selectAll().run();
        return;
      default:
        if (c.journal) runJournalAction(action, c.journal);
    }
  }

  function runJournalAction(action: string, j: JournalSummary) {
    const s = stateRef.current;
    switch (action) {
      case 'open':
        void openJournal(dispatch, j.id);
        return;
      case 'duplicate':
        void duplicateJournal(dispatch, j.id);
        return;
      case 'qv':
        void setQvSelected(dispatch, j.id, !j.qvSelected);
        return;
      case 'completed':
        void setJournalStatus(dispatch, j.id, j.status === 'completed' ? 'draft' : 'completed');
        return;
      case 'archive':
        void setJournalStatus(dispatch, j.id, 'archived');
        return;
      case 'restore':
        void setJournalStatus(dispatch, j.id, j.completedAt ? 'completed' : 'draft');
        return;
      case 'collection-add':
        addToCollection(s, dispatch, j.id);
        return;
      case 'export-pdf':
        dispatch({ type: 'openExport', format: 'pdf', journalIds: [j.id] });
        return;
      case 'export-word':
        dispatch({ type: 'openExport', journalIds: [j.id] });
        return;
      case 'delete':
        journalDeleteHandler()?.(j.id);
        return;
      case 'categories':
        dispatch({ type: 'requestFocus', target: 'journal-categories' });
        return;
      case 'tags':
        dispatch({ type: 'requestFocus', target: 'journal-tags' });
        return;
      case 'links':
        dispatch({ type: 'requestFocus', target: 'journal-links' });
        return;
      case 'save-template':
        document.querySelector<HTMLButtonElement>('[data-command="save-template"]')?.click();
        return;
    }
  }

  function runFieldAction(action: string, arg: string | undefined, info: ContextMenuInfo) {
    switch (action) {
      case 'spell-replace':
        if (arg) void window.lernjournal.app.spelling({ replace: arg }).catch(() => null);
        return;
      case 'spell-learn':
        void window.lernjournal.app.spelling({ learn: true }).catch(() => null);
        return;
      case 'undo':
      case 'redo':
      case 'cut':
      case 'copy':
      case 'paste':
      case 'emoji':
        edit(action);
        return;
      case 'select-all':
        edit('selectAll');
        return;
      case 'search-fachbuch':
        searchFachbuch(dispatch, info.selectionText);
        return;
    }
  }

  useEffect(() => {
    buildRef.current = buildFor;
  });

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  // Fokus zurück an die Stelle des Rechtsklicks, dann den Befehl ausführen
  const close = useCallback((runAfter?: () => void) => {
    const restore = openRef.current?.restore ?? null;
    openRef.current = null;
    setOpen(null);
    const ed = editorOf(restore);
    if (ed) ed.view.focus();
    else if (restore instanceof HTMLElement && restore.isConnected) restore.focus({ preventScroll: true });
    if (runAfter) setTimeout(runAfter, 0);
  }, []);

  if (!open) return null;
  return (
    <ContextMenu
      entries={open.entries}
      x={open.x}
      y={open.y}
      label={open.label}
      focusFirst={open.keyboard}
      onClose={close}
    />
  );
}
