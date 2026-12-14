// Lokale HEIC/HEIF-Decodierung (iPhone-Fotos) über libheif-js (WASM).
// Läuft vollständig offline in der Renderer-Sandbox und wird erst bei Bedarf
// dynamisch nachgeladen, sodass die Startzeit unverändert bleibt.
import type { LibheifModule } from 'libheif-js/libheif-wasm/libheif-bundle.mjs';

const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'heis', 'hevs']);
const MAX_DIMENSION = 20_000;
const MAX_PIXELS = 100_000_000;

let libPromise: Promise<LibheifModule> | null = null;

async function loadLibheif(): Promise<LibheifModule> {
  if (!libPromise) {
    libPromise = import('libheif-js/libheif-wasm/libheif-bundle.mjs')
      .then((mod) => mod.default())
      .catch((err) => {
        libPromise = null;
        throw err;
      });
  }
  return libPromise;
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

// Prüft die ISO-BMFF-Signatur («ftyp»-Box) auf bekannte HEIC/HEIF-Kennungen.
export function isHeicBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  if (ascii(bytes, 4, 4) !== 'ftyp') return false;
  const major = ascii(bytes, 8, 4).toLowerCase();
  if (HEIC_BRANDS.has(major)) return true;
  const boxSize = ((bytes[0]! << 24) >>> 0) + (bytes[1]! << 16) + (bytes[2]! << 8) + bytes[3]!;
  const end = Math.min(bytes.byteLength, Math.max(16, Math.min(boxSize || bytes.byteLength, 256)));
  for (let offset = 16; offset + 4 <= end; offset += 4) {
    if (HEIC_BRANDS.has(ascii(bytes, offset, 4).toLowerCase())) return true;
  }
  return false;
}

export function isHeicFile(file: { type: string; name: string }): boolean {
  return /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

export type DecodedRgba = {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
};

// Decodiert das Hauptbild einer HEIC/HEIF-Datei zu RGBA-Pixeln.
// libheif wendet Container-Drehungen (irot/imir) automatisch an; alle
// Handles und der Kontext werden in jedem Fall sauber freigegeben.
export async function decodeHeicRgba(bytes: Uint8Array): Promise<DecodedRgba> {
  if (!isHeicBytes(bytes)) {
    throw new Error('Ungültige HEIC/HEIF-Datei.');
  }
  const lib = await loadLibheif();
  const ctx = lib.heif_context_alloc();
  if (!ctx) throw new Error('HEIC-Decoder konnte nicht initialisiert werden.');

  let handle: unknown = null;
  let decodedImage: unknown = null;

  try {
    const readErr = lib.heif_context_read_from_memory(ctx, bytes);
    if (readErr.code.value !== lib.heif_error_code.heif_error_Ok.value) {
      throw new Error('HEIC-Datei konnte nicht gelesen werden.');
    }

    handle = lib.heif_js_context_get_primary_image_handle(ctx);
    if (!handle || (typeof handle === 'object' && 'code' in handle)) {
      handle = null;
      const ids = lib.heif_js_context_get_list_of_top_level_image_IDs(ctx);
      if (!Array.isArray(ids) || ids.length === 0) {
        throw new Error('Die HEIC-Datei enthält kein Bild.');
      }
      const first = lib.heif_js_context_get_image_handle(ctx, ids[0]!);
      if (!first || (typeof first === 'object' && 'code' in first)) {
        throw new Error('Bilddaten in der HEIC-Datei konnten nicht geladen werden.');
      }
      handle = first;
    }

    const width = lib.heif_image_handle_get_width(handle);
    const height = lib.heif_image_handle_get_height(handle);
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width <= 0 ||
      height <= 0 ||
      width > MAX_DIMENSION ||
      height > MAX_DIMENSION ||
      width * height > MAX_PIXELS
    ) {
      throw new Error('Ungültige Bildmasse in der HEIC-Datei.');
    }

    const decoded = await lib.heif_js_decode_image2(
      handle,
      lib.heif_colorspace.heif_colorspace_RGB,
      lib.heif_chroma.heif_chroma_interleaved_RGBA,
    );
    if (!decoded || decoded.code || !decoded.image) {
      throw new Error('HEIC-Bild konnte nicht decodiert werden.');
    }
    decodedImage = decoded.image;

    const interleaved = decoded.channels.find(
      (c) => c.id.value === lib.heif_channel.heif_channel_interleaved.value,
    );
    if (!interleaved) {
      throw new Error('HEIC-Bilddaten sind unvollständig.');
    }

    const outWidth = interleaved.width || width;
    const outHeight = interleaved.height || height;
    const rowBytes = outWidth * 4;
    const rgba = new Uint8ClampedArray(new ArrayBuffer(outWidth * outHeight * 4));
    if (interleaved.stride === rowBytes) {
      rgba.set(interleaved.data.subarray(0, rgba.byteLength));
    } else {
      for (let y = 0; y < outHeight; y++) {
        const srcStart = y * interleaved.stride;
        rgba.set(interleaved.data.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
      }
    }

    return { width: outWidth, height: outHeight, data: rgba };
  } finally {
    if (decodedImage) lib.heif_image_release(decodedImage);
    if (handle) lib.heif_image_handle_release(handle);
    lib.heif_context_free(ctx);
  }
}
