// Menüband: «Datei»-Knopf, Register und eine kompakte Befehlszeile.
import { useEffect, useId, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { WritingStart, useWriting } from './Writing';
import { LayoutTemplate } from 'lucide-react';
import { journalIdFromHref, journalLinkHref } from '@shared/links';
import { useActiveEditor } from '../editor/EditorContext';
import { CrossRefPicker } from '../editor/CrossRefPicker';
import { registerEditorDialogs } from '../editor/editor-dialogs';
import { LinkDialog } from '../editor/LinkDialog';
import { DrawingEditor, PhotoInboxDialog } from '../editor/lazy-dialogs';
import { webLinkText } from '../editor/web-preview';
import { MerkstelleDialog } from '../editor/MerkstelleDialog';

import { insertDrawing } from '../drawing/insert-drawing';
import { displayTitle, openLinkedJournal } from '../journal/actions';
import { JournalPicker } from '../journal/JournalPicker';
import { useApp } from '../state/AppContext';
import { commands } from '../state/commands';
import { formatShortcut } from '../state/shortcuts';
import { activeLinkKind, inTable, RIBBON, ribbonTabs, UEK_RIBBON, type RibbonCtx } from './ribbon-items';
import { RibbonToolbar } from './RibbonToolbar';
import { handleRovingKeys } from './roving';

export function Ribbon({ fileButtonRef }: { fileButtonRef: React.RefObject<HTMLButtonElement | null> }) {
  const { state, dispatch } = useApp();
  const writing = useWriting().mode !== 'idle';
  const { editor } = useActiveEditor();
  useActiveEditor(); // abonniert «tick»: Knopfzustände folgen der Einfügemarke
  const baseId = useId();
  const [linkOpen, setLinkOpen] = useState(false);
  const [journalLinkOpen, setJournalLinkOpen] = useState(false);
  const [drawingTarget, setDrawingTarget] = useState<Editor | null>(null);
  const [photoInboxTarget, setPhotoInboxTarget] = useState<Editor | null>(null);
  const fileCmd = commands['file.open'];

  // Dieselben Dialoge auch für das Rechtsklick-Menü
  useEffect(() => {
    registerEditorDialogs({
      webLink: () => setLinkOpen(true),
      journalLink: () => setJournalLinkOpen(true),
      drawing: (e) => setDrawingTarget(e),
      photoInbox: (e) => setPhotoInboxTarget(e),
    });
    return () => registerEditorDialogs(null);
  }, []);

  const ctx: RibbonCtx = {
    state,
    dispatch,
    editor,
    openLinkDialog: () => setLinkOpen(true),
    openJournalLinkDialog: () => setJournalLinkOpen(true),
    openDrawingDialog: () => setDrawingTarget(editor),
    openPhotoInboxDialog: () => setPhotoInboxTarget(editor),
  };
  const linkKind = activeLinkKind(editor);
  // Ziel des Journal-Links an der Einfügemarke (zum Öffnen aus dem Dialog)
  const currentTarget =
    linkKind === 'journal' && editor ? journalIdFromHref(editor.getAttributes('link')['href']) : null;
  const tabs = ribbonTabs(ctx);
  // Kontextuelles Register verschwindet, wenn die Einfügemarke die Tabelle verlässt
  const activeTab = state.ribbonTab === 'tabelle' && !inTable(ctx) ? 'start' : state.ribbonTab;
  const startWithoutEditor = activeTab === 'start' && state.view !== 'journal';

  return (
    <header data-region="ribbon" aria-label="Menüband" className="shrink-0 border-b border-border bg-surface">
      <div className="flex items-end gap-1 px-3 pt-1.5 max-[600px]:px-1 max-[600px]:gap-0">
        <button
          ref={fileButtonRef}
          type="button"
          className="mb-1.5 min-h-7 rounded-md bg-action px-3 py-0.5 text-sm font-semibold text-white hover:bg-action-hover"
          aria-haspopup="dialog"
          aria-expanded={state.backstage !== null}
          aria-keyshortcuts={fileCmd.shortcut}
          title={`${fileCmd.label} (${formatShortcut(fileCmd.shortcut!)})`}
          onClick={() => fileCmd.run(state, dispatch)}
        >
          Datei
        </button>
        <div
          role="tablist"
          aria-label="Register"
          className="flex"
          onKeyDown={(e) => handleRovingKeys(e, 'horizontal', '[role="tab"]')}
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`${baseId}-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={startWithoutEditor ? undefined : `${baseId}-panel`}
                tabIndex={selected ? 0 : -1}
                // Register wechselt schon beim Fokussieren (wie in Office).
                // onMouseDown verhindert, dass der Editor beim Klick den Fokus verliert.
                onMouseDown={(e) => e.preventDefault()}
                onFocus={() => dispatch({ type: 'selectRibbonTab', tab: tab.id })}
                onClick={() => dispatch({ type: 'selectRibbonTab', tab: tab.id })}
                className={`min-h-8 border-b-[3px] px-2.5 py-1 text-sm sm:px-3 max-[600px]:px-1 ${
                  selected ? 'border-accent font-semibold' : 'border-transparent'
                } ${
                  tab.contextual
                    ? 'ribbon-tab-contextual'
                    : selected
                      ? 'text-ink'
                      : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {!writing &&
          activeTab === 'start' &&
          state.view === 'journal' &&
          state.openJournal &&
          state.openJournal.status === 'draft' && <WritingStart />}
        <button
          type="button"
          aria-haspopup="dialog"
          disabled={state.creatingJournal !== null}
          title="Vorlagen"
          onClick={() => dispatch({ type: 'openJournalTemplates' })}
          className="mb-1 ml-auto flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-sm font-medium text-accent-strong hover:bg-selected disabled:opacity-50"
        >
          <LayoutTemplate aria-hidden="true" size={16} />{' '}
          <span className="max-[680px]:sr-only">Vorlagen</span>
        </button>
      </div>
      {/* Ausserhalb eines Journals hat «Start» keine Befehle: Die Suche steht in
          der Titelleiste, die Filter über der Journalliste. Darum hier keine
          zweite Zeile, die das Gesamtbild stört. */}
      {!startWithoutEditor && (
        <div
          role="tabpanel"
          id={`${baseId}-panel`}
          aria-labelledby={`${baseId}-tab-${activeTab}`}
          className="border-t border-border-subtle bg-ribbon px-2 py-1.5"
        >
          <RibbonToolbar
            key={activeTab}
            groups={
              (state.view === 'journal' && state.openJournal?.uek ? UEK_RIBBON[activeTab] : undefined) ??
              RIBBON[activeTab]
            }
            ctx={ctx}
            label={`Befehle ${tabs.find((t) => t.id === activeTab)?.label ?? ''}`}
          />
        </div>
      )}
      {drawingTarget && (
        <DrawingEditor
          initial={null}
          onCancel={() => setDrawingTarget(null)}
          onSave={(scene) => {
            const target = drawingTarget;
            setDrawingTarget(null);
            if (!insertDrawing(target, scene))
              dispatch({ type: 'notice', text: 'Zeichnung konnte hier nicht eingefügt werden.' });
          }}
        />
      )}
      {photoInboxTarget && state.openJournal && (
        <PhotoInboxDialog
          editor={photoInboxTarget}
          journalId={state.openJournal.id}
          onClose={() => {
            const target = photoInboxTarget;
            setPhotoInboxTarget(null);
            if (!target.isDestroyed) target.commands.focus();
          }}
        />
      )}
      {linkOpen && editor && state.openJournal && (
        <LinkDialog
          initial={linkKind === 'web' ? String(editor.getAttributes('link')['href'] ?? '') : ''}
          journalId={state.openJournal.id}
          onCancel={() => {
            setLinkOpen(false);
            editor.commands.focus();
          }}
          onRemove={
            linkKind === 'web'
              ? () => {
                  setLinkOpen(false);
                  editor.chain().focus().extendMarkRange('link').unsetLink().run();
                }
              : null
          }
          onSubmit={(url, preview) => {
            setLinkOpen(false);
            if (editor.isDestroyed) return;
            const e = editor.chain().focus();
            if (preview) {
              if (linkKind === 'web') e.extendMarkRange('link').unsetLink();
              const { $to } = editor.state.selection;
              const end = $to.depth ? $to.after(1) : $to.pos;
              const emptyParagraph =
                $to.depth === 1 && $to.parent.type.name === 'paragraph' && !$to.parent.content.size;
              const from = emptyParagraph ? $to.before(1) : end;
              const content = [{ type: 'webPreview', attrs: preview }];
              const trailingParagraph = end === editor.state.doc.content.size ? [{ type: 'paragraph' }] : [];
              e.insertContentAt({ from, to: end }, [...content, ...trailingParagraph]).run();
              return;
            }
            if (editor.state.selection.empty && !editor.isActive('link')) {
              // Ohne Markierung: Adresse selbst als verlinkten Text einfügen
              e.insertContent(webLinkText(url)).run();
            } else {
              e.extendMarkRange('link').setLink({ href: url }).run();
            }
          }}
        />
      )}
      {/* Querverweis «[[…]]» (AJ-27) und Merkstelle (AJ-33) für den aktiven Abschnitt */}
      {state.crossRef && editor && !editor.isDestroyed && state.view === 'journal' && (
        <CrossRefPicker
          editor={editor}
          source={state.crossRef.source}
          onClose={() => dispatch({ type: 'closeCrossRef' })}
        />
      )}
      {state.merkstelleDialog && editor && !editor.isDestroyed && state.view === 'journal' && (
        <MerkstelleDialog editor={editor} onClose={() => dispatch({ type: 'closeMerkstelleDialog' })} />
      )}
      {journalLinkOpen && editor && state.openJournal && (
        <JournalPicker
          title="Link zu Journal"
          confirmLabel={linkKind === 'journal' ? 'Link ändern' : 'Link einfügen'}
          excludeIds={[state.openJournal.id]}
          restoreFocus={false}
          note="Der Link zeigt auf das Journal, es wird nichts kopiert. Strg+Klick auf den Link öffnet das Journal; dort erscheint dieses Journal unter «Erwähnt in»."
          actions={
            linkKind === 'journal' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setJournalLinkOpen(false);
                    editor.chain().focus().extendMarkRange('link').unsetLink().run();
                  }}
                  className="rounded-sm px-3 py-2 text-sm hover:bg-hover"
                >
                  Link entfernen
                </button>
                {currentTarget && (
                  <button
                    type="button"
                    onClick={() => {
                      setJournalLinkOpen(false);
                      void openLinkedJournal(dispatch, currentTarget);
                    }}
                    className="rounded-sm px-3 py-2 text-sm hover:bg-hover"
                  >
                    Journal öffnen
                  </button>
                )}
              </>
            ) : null
          }
          onCancel={() => {
            setJournalLinkOpen(false);
            editor.commands.focus();
          }}
          onPick={(id) => {
            setJournalLinkOpen(false);
            const href = journalLinkHref(id);
            const title = displayTitle(state.journals.find((j) => j.id === id)?.title ?? '');
            const e = editor.chain().focus();
            if (editor.state.selection.empty && !editor.isActive('link')) {
              // Ohne Markierung: Titel des Journals als verlinkten Text einfügen.
              // Das Leerzeichen danach beendet den Link, damit Weitertippen normaler Text ist.
              e.insertContent([
                { type: 'text', text: title, marks: [{ type: 'link', attrs: { href } }] },
                { type: 'text', text: ' ' },
              ]).run();
            } else {
              e.extendMarkRange('link').setLink({ href }).run();
            }
          }}
        />
      )}
    </header>
  );
}
