// Hilfsfunktionen und sequentieller Vorschau-Cache für den «Foto-Eingang».
import { renderHeicPreviewBlob } from './image-processing';

export function photoInboxUrl(id: string): string {
  return `app://lernjournal/photo-inbox/${id}`;
}

export function formatPhotoTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  const time = date.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
  if (diffDays === 0) return `Heute, ${time}`;
  if (diffDays === 1) return `Gestern, ${time}`;
  return date.toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatPhotoSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

// Kleiner In-Memory-Cache für umgewandelte HEIC-Vorschaubilder (Blob-URLs),
// begrenzt auf 48 Einträge; ältere URLs werden sauber freigegeben.
const MAX_PREVIEW_CACHE = 48;
const previewCache = new Map<string, string>();
let queue: Promise<void> = Promise.resolve();

function rememberPreview(id: string, url: string): void {
  if (previewCache.has(id)) return;
  previewCache.set(id, url);
  while (previewCache.size > MAX_PREVIEW_CACHE) {
    const oldest = previewCache.keys().next().value;
    if (!oldest) break;
    const oldUrl = previewCache.get(oldest);
    previewCache.delete(oldest);
    if (oldUrl) URL.revokeObjectURL(oldUrl);
  }
}

export function cachedHeicPreview(id: string): string | null {
  return previewCache.get(id) ?? null;
}

// Decodiert HEIC-Vorschaubilder streng nacheinander (Concurrency 1), damit der
// WASM-Decoder bei vielen iPhone-Fotos im Ordner die Oberfläche nicht ausbremst.
export function loadHeicPreview(id: string, signal?: AbortSignal): Promise<string | null> {
  const cached = previewCache.get(id);
  if (cached) return Promise.resolve(cached);
  if (signal?.aborted) return Promise.resolve(null);

  return new Promise((resolve) => {
    queue = queue.then(async () => {
      if (signal?.aborted) {
        resolve(null);
        return;
      }
      const hit = previewCache.get(id);
      if (hit) {
        resolve(hit);
        return;
      }
      try {
        const res = await window.lernjournal.photoInbox.readFile({ id });
        if (!res.ok || signal?.aborted) {
          resolve(null);
          return;
        }
        const blob = await renderHeicPreviewBlob(res.data.data, 360);
        if (signal?.aborted) {
          resolve(null);
          return;
        }
        const url = URL.createObjectURL(blob);
        rememberPreview(id, url);
        resolve(url);
      } catch {
        resolve(null);
      }
    });
  });
}
