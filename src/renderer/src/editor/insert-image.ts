// Bilder ins Journal einfügen: aufbereiten, im Projekt speichern, Knoten «figure»
// an der Einfügemarke (oder Drop-Position) einsetzen.
import type { Editor } from '@tiptap/react';
import type { Action } from '../state/app-state';
import { ImageError, processImage } from './image-processing';

// Nach dem Einfügen soll der Cursor direkt ins Legendenfeld (FigureView liest das)
export const captionFocus = { mediaId: null as string | null };

export async function insertImages(
  editor: Editor,
  files: File[],
  journalId: string,
  dispatch: (a: Action) => void,
  pos?: number,
): Promise<number> {
  const images = files.filter(
    (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name),
  );
  if (images.length === 0) return 0;
  let insertAt = pos;
  let inserted = 0;
  for (const file of images) {
    const converting = /\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type);
    dispatch({
      type: 'notice',
      text: converting
        ? `HEIC-Bild «${file.name}» wird umgewandelt …`
        : `Bild «${file.name}» wird eingefügt …`,
    });
    try {
      const { data, name } = await processImage(file);
      const res = await window.lernjournal.media.add({ journalId, data, originalName: name });
      if (!res.ok) throw new ImageError(res.error.message);
      const node = { type: 'figure', attrs: { mediaId: res.data.id, caption: '', alt: '' } };
      captionFocus.mediaId = res.data.id;
      if (insertAt !== undefined) {
        editor.chain().insertContentAt(insertAt, node).run();
        insertAt += 1;
      } else {
        editor.chain().focus().insertContent(node).run();
      }
      inserted += 1;
      dispatch({
        type: 'notice',
        text:
          inserted > 1
            ? `${inserted} Bilder eingefügt. Tipp: Eine Legende erklärt, was zu sehen ist.`
            : 'Bild eingefügt. Tipp: Eine Legende erklärt, was zu sehen ist.',
      });
    } catch (err) {
      dispatch({
        type: 'notice',
        text: err instanceof ImageError ? err.message : `«${file.name}» konnte nicht eingefügt werden.`,
      });
    }
  }
  return inserted;
}

// Nativer Dateidialog über ein unsichtbares Dateifeld (funktioniert in der Sandbox)
export function pickImageFiles(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';
    input.multiple = true;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.oncancel = () => resolve([]);
    input.click();
  });
}

// Löst im fokussierten Editor den nativen Paste-Event aus (Standard: mit
// bereinigter Formatierung und Bildern aus der Zwischenablage; plainText: nur
// reiner Text ohne Formatierung wie «Nur den Text übernehmen» in Word).
export function pasteFromClipboard(
  editor: Editor | null,
  dispatch: (a: Action) => void,
  opts: { plainText?: boolean } = {},
): void {
  if (!editor || editor.isDestroyed) return;
  editor.view.focus();
  void window.lernjournal.app
    .pasteInEditor(opts.plainText ? { plainText: true } : undefined)
    .catch(() => null)
    .then((result) => {
      if (!result?.ok || !result.data)
        dispatch({ type: 'notice', text: 'Einfügen war gerade nicht möglich.' });
    });
}
