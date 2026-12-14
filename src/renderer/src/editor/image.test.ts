import { describe, expect, it } from 'vitest';
import { decodeHeicRgba, isHeicBytes, isHeicFile } from './heic-decode';
import { inferSupportedMime, targetSize } from './image-processing';
import { formatPhotoSize, formatPhotoTime, photoInboxUrl } from './photo-inbox-ui';

function ftypBox(major: string, compat: string[] = []): Uint8Array {
  const size = 16 + compat.length * 4;
  const bytes = new Uint8Array(size);
  bytes[0] = (size >>> 24) & 0xff;
  bytes[1] = (size >>> 16) & 0xff;
  bytes[2] = (size >>> 8) & 0xff;
  bytes[3] = size & 0xff;
  const write = (offset: number, text: string) => {
    for (let i = 0; i < 4; i++) bytes[offset + i] = text.charCodeAt(i);
  };
  write(4, 'ftyp');
  write(8, major);
  compat.forEach((brand, i) => write(16 + i * 4, brand));
  return bytes;
}

describe('Zielgrösse beim Verkleinern', () => {
  it('begrenzt die längere Kante auf 2400 px und behält das Seitenverhältnis', () => {
    expect(targetSize(3000, 2000)).toEqual({ width: 2400, height: 1600 });
    expect(targetSize(2000, 6000)).toEqual({ width: 800, height: 2400 });
  });
  it('vergrössert nie', () => {
    expect(targetSize(800, 500)).toEqual({ width: 800, height: 500 });
  });
});

describe('HEIC-Erkennung und Format-Fallback', () => {
  it('erkennt HEIC/HEIF an der ISO-BMFF-Signatur (Major und Compatible Brand)', () => {
    expect(isHeicBytes(ftypBox('heic'))).toBe(true);
    expect(isHeicBytes(ftypBox('mif1', ['heic']))).toBe(true);
    expect(isHeicBytes(ftypBox('msf1', ['mp41', 'hevc']))).toBe(true);
    expect(isHeicBytes(ftypBox('isom', ['mp42']))).toBe(false);
    expect(isHeicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
    expect(isHeicBytes(new Uint8Array(4))).toBe(false);
  });

  it('erkennt HEIC-Dateien an MIME-Typ oder Dateiendung', () => {
    expect(isHeicFile({ type: 'image/heic', name: 'foto' })).toBe(true);
    expect(isHeicFile({ type: '', name: 'IMG_0042.HEIC' })).toBe(true);
    expect(isHeicFile({ type: 'application/octet-stream', name: 'bild.heif' })).toBe(true);
    expect(isHeicFile({ type: 'image/jpeg', name: 'foto.jpg' })).toBe(false);
  });

  it('erkennt JPEG/PNG/WebP auch bei leerem MIME-Typ anhand der Endung', () => {
    expect(inferSupportedMime({ type: '', name: 'foto.JPG' })).toBe('image/jpeg');
    expect(inferSupportedMime({ type: '', name: 'scan.png' })).toBe('image/png');
    expect(inferSupportedMime({ type: '', name: 'bild.webp' })).toBe('image/webp');
    expect(inferSupportedMime({ type: 'image/png', name: 'ohne-endung' })).toBe('image/png');
    expect(inferSupportedMime({ type: '', name: 'notiz.pdf' })).toBeNull();
  });

  it('weist beschädigte HEIC-Daten mit verständlichem Fehler ab', async () => {
    await expect(decodeHeicRgba(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(/Ungültige HEIC/);
    await expect(decodeHeicRgba(ftypBox('heic'))).rejects.toThrow(/HEIC/);
  });
});

describe('Foto-Eingang-Hilfsfunktionen', () => {
  it('baut die sichere Protokoll-URL und formatiert Grössen und Zeiten', () => {
    expect(photoInboxUrl('0123456789abcdef01234567')).toBe(
      'app://lernjournal/photo-inbox/0123456789abcdef01234567',
    );
    expect(formatPhotoSize(512)).toBe('512 B');
    expect(formatPhotoSize(42 * 1024)).toBe('42 KB');
    expect(formatPhotoSize(2.5 * 1024 * 1024)).toBe('2,5 MB');

    const now = new Date(2026, 11, 14, 15, 0, 0);
    const today = new Date(2026, 11, 14, 9, 30, 0).toISOString();
    const yesterday = new Date(2026, 11, 13, 18, 45, 0).toISOString();
    const older = new Date(2026, 10, 5, 11, 0, 0).toISOString();
    expect(formatPhotoTime(today, now)).toMatch(/^Heute, /);
    expect(formatPhotoTime(yesterday, now)).toMatch(/^Gestern, /);
    expect(formatPhotoTime(older, now)).toBe('05.11.2026');
  });
});
