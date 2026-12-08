// Neue Zeichnung an der Einfügemarke des aktiven Abschnitts einfügen.
import type { Editor } from '@tiptap/react';
import type { DrawingScene } from '@shared/drawing';

export function insertDrawing(editor: Editor, scene: DrawingScene): boolean {
  if (editor.isDestroyed) return false;
  return editor
    .chain()
    .focus()
    .insertContent([{ type: 'drawing', attrs: { scene, caption: '' } }, { type: 'paragraph' }])
    .run();
}
