// Zeichnung mit Legende im Editor (Tiptap-NodeView). Doppelklick oder
// «Bearbeiten» öffnet den Zeichen-Editor; die Legende wird wie bei Bildern
// als «Abbildung n: …» exportiert.
import { useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { PencilRuler } from 'lucide-react';
import { DrawingSceneSchema } from '@shared/drawing';
import { DrawingEditor } from '../editor/lazy-dialogs';
import { DrawingSvg } from './DrawingSvg';

export function DrawingView({ node, updateAttributes, selected, editor, getPos }: NodeViewProps) {
  const parsed = DrawingSceneSchema.safeParse(node.attrs['scene']);
  const caption = String(node.attrs['caption'] ?? '');
  const [editing, setEditing] = useState(false);
  const editable = editor.isEditable;

  return (
    <NodeViewWrapper
      as="figure"
      className={`lj-figure lj-drawing ${selected ? 'is-selected' : ''}`}
      data-drawing=""
    >
      <div
        className="lj-drawing-frame"
        style={parsed.success ? { width: `min(100%, ${parsed.data.w}px)` } : undefined}
        onDoubleClick={() => editable && parsed.success && setEditing(true)}
      >
        {parsed.success ? (
          <DrawingSvg scene={parsed.data} title={caption || 'Zeichnung'} />
        ) : (
          <div className="flex h-32 items-center justify-center text-sm text-ink-muted">
            Zeichnung ungültig
          </div>
        )}
        {editable && parsed.success && (
          <button
            type="button"
            className="lj-drawing-edit inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface px-2 py-1 text-xs font-medium text-ink shadow-sm hover:bg-hover"
            onClick={() => setEditing(true)}
          >
            <PencilRuler aria-hidden="true" size={14} /> Zeichnung bearbeiten
          </button>
        )}
      </div>
      {editable ? (
        <figcaption>
          <input
            aria-label="Legende der Zeichnung"
            value={caption}
            maxLength={500}
            placeholder="Legende hinzufügen, z. B. «Aufbau eines Offset-Druckwerks»"
            onChange={(e) => updateAttributes({ caption: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const pos = typeof getPos === 'function' ? getPos() : undefined;
                if (pos === undefined) return;
                e.currentTarget.blur();
                editor.commands.setTextSelection(pos + node.nodeSize);
                editor.view.focus();
              }
            }}
          />
        </figcaption>
      ) : (
        caption && <figcaption className="text-sm text-ink-muted">{caption}</figcaption>
      )}
      {editing && parsed.success && (
        <DrawingEditor
          initial={parsed.data}
          onCancel={() => setEditing(false)}
          onSave={(scene) => {
            setEditing(false);
            updateAttributes({ scene });
          }}
        />
      )}
    </NodeViewWrapper>
  );
}
