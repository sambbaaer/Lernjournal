// Bilder vor dem Speichern aufbereiten (SPEC «Bildformate»):
//  - JPEG, PNG, WebP sowie iPhone-Fotos im HEIC/HEIF-Format (lokal nach JPEG)
//  - Ausrichtung aus den EXIF- bzw. HEIF-Daten übernehmen (Handyfotos stehen richtig)
//  - auf höchstens 2400 px Kantenlänge verkleinern
//  - neu kodieren → ALLE Metadaten fallen weg, auch der GPS-Aufnahmeort
// Läuft im Renderer in der Sandbox (createImageBitmap, OffscreenCanvas, libheif-js),
// ohne Dateisystemzugriff und vollständig offline.
import { decodeHeicRgba, isHeicBytes, isHeicFile } from './heic-decode';

export const MAX_SIDE = 2400;
export const MAX_INPUT_BYTES = 40 * 1024 * 1024;
const QUALITY = 0.85;

export class ImageError extends Error {}

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

const SUPPORTED: Record<string, SupportedImageMime> = {
  'image/jpeg': 'image/jpeg',
  'image/png': 'image/png',
  'image/webp': 'image/webp',
};

const EXT_TO_MIME: Record<string, SupportedImageMime> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

// Ermittelt das unterstützte Browser-Bildformat aus MIME-Typ oder Dateiendung
// (unter Windows liefern manche Programme oder Drag & Drop einen leeren MIME-Typ).
export function inferSupportedMime(file: { type: string; name: string }): SupportedImageMime | null {
  const fromType = SUPPORTED[file.type.toLowerCase()];
  if (fromType) return fromType;
  const dot = file.name.lastIndexOf('.');
  if (dot < 0) return null;
  return EXT_TO_MIME[file.name.slice(dot).toLowerCase()] ?? null;
}

export function targetSize(w: number, h: number, max = MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

async function encodeRgbaToJpeg(
  width: number,
  height: number,
  data: Uint8ClampedArray<ArrayBuffer>,
  maxSide: number,
  quality = QUALITY,
): Promise<Blob> {
  const imageData = new ImageData(data, width, height);
  const bitmap = await createImageBitmap(imageData);
  try {
    const size = targetSize(bitmap.width, bitmap.height, maxSide);
    const canvas = new OffscreenCanvas(size.width, size.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageError('Bild konnte nicht verarbeitet werden.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    return await canvas.convertToBlob({ type: 'image/jpeg', quality });
  } finally {
    bitmap.close();
  }
}

// Erzeugt eine kompakte JPEG-Vorschau aus einer HEIC/HEIF-Datei (z. B. für den Foto-Eingang).
export async function renderHeicPreviewBlob(bytes: Uint8Array, maxSide = 360): Promise<Blob> {
  const decoded = await decodeHeicRgba(bytes);
  return encodeRgbaToJpeg(decoded.width, decoded.height, decoded.data, maxSide, 0.8);
}

export async function processImage(
  file: File,
  maxSide = MAX_SIDE,
): Promise<{ data: Uint8Array<ArrayBuffer>; name: string }> {
  if (file.size > MAX_INPUT_BYTES) throw new ImageError(`«${file.name}» ist zu gross (höchstens 40 MB).`);

  let heic = isHeicFile(file);
  const type = heic ? null : inferSupportedMime(file);

  if (!heic && !type) {
    // Unbekannter Typ oder fehlende Endung: kurz in die ersten Bytes schauen,
    // ob es sich um eine HEIC/HEIF-Datei handelt.
    const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    if (isHeicBytes(head)) heic = true;
  }

  if (heic) {
    const rawBytes = new Uint8Array(await file.arrayBuffer());
    try {
      const decoded = await decodeHeicRgba(rawBytes);
      const blob = await encodeRgbaToJpeg(decoded.width, decoded.height, decoded.data, maxSide, QUALITY);
      return { data: new Uint8Array(await blob.arrayBuffer()), name: file.name };
    } catch (err) {
      if (err instanceof ImageError) throw err;
      throw new ImageError(
        `«${file.name}» konnte nicht als HEIC-Bild gelesen werden. Ist die Datei beschädigt?`,
      );
    }
  }

  if (!type) {
    throw new ImageError(
      `«${file.name}» ist kein unterstütztes Bild. Möglich sind JPEG, PNG, WebP und HEIC/HEIF.`,
    );
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ImageError(`«${file.name}» konnte nicht gelesen werden. Ist die Datei beschädigt?`);
  }
  try {
    const { width, height } = targetSize(bitmap.width, bitmap.height, maxSide);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageError('Bild konnte nicht verarbeitet werden.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await canvas.convertToBlob(type === 'image/png' ? { type } : { type, quality: QUALITY });
    return { data: new Uint8Array(await blob.arrayBuffer()), name: file.name };
  } finally {
    bitmap.close();
  }
}
