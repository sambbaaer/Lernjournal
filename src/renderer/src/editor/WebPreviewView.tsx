import { useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { Globe, Pencil } from 'lucide-react';
import type { WebPreview } from '@shared/web-preview';
import { useApp } from '../state/AppContext';
import { LinkDialog } from './LinkDialog';
import { webLinkText } from './web-preview';

export function WebPreviewView({
  node,
  updateAttributes,
  selected,
  editor,
  getPos,
  deleteNode,
}: NodeViewProps) {
  const card = node.attrs as WebPreview;
  const { state } = useApp();
  const [editing, setEditing] = useState(false);
  const journalId = state.openJournal?.id;
  const canEdit = editor.isEditable && journalId;

  return (
    <NodeViewWrapper
      className={`lj-web-preview my-3 flex flex-wrap gap-3 rounded-md border border-border bg-surface p-3 ${selected ? 'ring-2 ring-accent' : ''}`}
      role="group"
      aria-label="Weblink-Vorschau"
      contentEditable={false}
    >
      {card.mediaId && (
        <img
          className="h-20 w-28 shrink-0 rounded-sm border border-border object-contain"
          src={`app://lernjournal/media/${card.mediaId}`}
          alt=""
          draggable={false}
        />
      )}
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className="flex items-start gap-2 text-sm font-semibold">
          <Globe aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-accent-strong" />
          {card.title || new URL(card.url).hostname}
        </div>
        {card.description && <div className="mt-1 text-sm text-ink">{card.description}</div>}
        <div className="mt-1 select-text text-xs text-ink-muted">{card.url}</div>
      </div>
      {canEdit && (
        <button
          type="button"
          className="lj-web-preview-edit h-7 w-7 rounded-sm text-ink-muted hover:bg-hover hover:text-ink"
          aria-label="Weblink-Vorschau bearbeiten"
          title="Weblink-Vorschau bearbeiten"
          onClick={() => setEditing(true)}
        >
          <Pencil className="mx-auto" size={15} aria-hidden="true" />
        </button>
      )}
      {editing && journalId && (
        <LinkDialog
          initial={card.url}
          existingCard={card}
          journalId={journalId}
          onCancel={() => setEditing(false)}
          onRemove={() => {
            setEditing(false);
            deleteNode();
          }}
          onSubmit={(url, preview) => {
            setEditing(false);
            if (preview) updateAttributes(preview);
            else {
              const pos = getPos();
              if (pos !== undefined)
                editor.commands.insertContentAt(
                  { from: pos, to: pos + node.nodeSize },
                  { type: 'paragraph', content: [webLinkText(url)] },
                );
            }
          }}
        />
      )}
    </NodeViewWrapper>
  );
}
