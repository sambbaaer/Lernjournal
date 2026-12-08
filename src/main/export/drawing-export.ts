// Zeichnungen für den Export: eindeutiger Schlüssel je Zeichnung (nach Inhalt)
// und Liste aller Zeichnungen eines Journals.
import { createHash } from 'node:crypto';
import { DrawingSceneSchema, type DrawingScene } from '@shared/drawing';

// Schlüssel nach Inhalt: zwei gleiche Zeichnungen (z. B. nach «Duplizieren»)
// werden nur einmal gerastert; zwei verschiedene nie verwechselt.
export function drawingKey(scene: unknown): string {
  return `drawing:${createHash('sha256').update(JSON.stringify(scene)).digest('hex').slice(0, 32)}`;
}

export function referencedDrawings(sections: readonly { doc: unknown }[]): Map<string, DrawingScene> {
  const out = new Map<string, DrawingScene>();
  const walk = (n: unknown) => {
    if (!n || typeof n !== 'object') return;
    const node = n as { type?: string; attrs?: { scene?: unknown }; content?: unknown[] };
    if (node.type === 'drawing') {
      const parsed = DrawingSceneSchema.safeParse(node.attrs?.scene);
      if (parsed.success) out.set(drawingKey(node.attrs?.scene), parsed.data);
    }
    node.content?.forEach(walk);
  };
  for (const { doc } of sections) walk(doc);
  return out;
}
