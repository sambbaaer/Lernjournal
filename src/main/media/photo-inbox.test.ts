// Tests für den lokalen Foto-Eingang (Handyfotos):
// Persistenz, Sortierung, Formatfilter, Sicherheit (Symlinks, Grenzen, IDs) und Vorschläge.
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createIpcDispatcher, type Handlers } from '../ipc-handler';
import { createPhotoInboxHandlers } from './photo-inbox-handlers';
import { PhotoInboxError, PhotoInboxService } from './photo-inbox';

describe('PhotoInboxService', () => {
  let root: string;
  let configFile: string;
  let photosDir: string;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'lj-inbox-'));
    configFile = path.join(root, 'userData', 'photo-inbox.json');
    photosDir = path.join(root, 'Handy-Fotos');
    mkdirSync(photosDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('startet ohne Ordner und merkt sich eine gewählte Verknüpfung über Neustarts', () => {
    const svc = new PhotoInboxService(configFile, {}, path.join(root, 'Pictures'));
    expect(svc.getState()).toMatchObject({
      folderPath: null,
      folderName: null,
      folderExists: false,
    });

    const updated = svc.setFolder(photosDir);
    expect(updated.folderPath).toBe(path.resolve(photosDir));
    expect(updated.folderName).toBe('Handy-Fotos');
    expect(updated.folderExists).toBe(true);

    // Neue Instanz liest gespeicherte Konfiguration
    const reloaded = new PhotoInboxService(configFile, {}, path.join(root, 'Pictures'));
    expect(reloaded.getState().folderPath).toBe(path.resolve(photosDir));
    expect(reloaded.folderPathForOpen()).toBe(path.resolve(photosDir));

    // Verknüpfung entfernen
    const cleared = reloaded.setFolder(null);
    expect(cleared.folderPath).toBeNull();
    expect(reloaded.folderPathForOpen()).toBeNull();
  });

  it('listet unterstützte Bilder (inkl. HEIC) absteigend nach Datum und ignoriert andere Dateien', () => {
    const svc = new PhotoInboxService(configFile, {});
    svc.setFolder(photosDir);

    const oldJpg = path.join(photosDir, 'alt.jpg');
    const newHeic = path.join(photosDir, 'IMG_0012.HEIC');
    const midPng = path.join(photosDir, 'raster.png');
    const webp = path.join(photosDir, 'scan.webp');
    const ignoredPdf = path.join(photosDir, 'auftrag.pdf');
    const emptyJpg = path.join(photosDir, 'leer.jpg');
    const subDir = path.join(photosDir, 'Unterordner');

    writeFileSync(oldJpg, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    writeFileSync(midPng, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    writeFileSync(newHeic, Buffer.from('00000018ftypheic'));
    writeFileSync(webp, Buffer.from('RIFF0000WEBP'));
    writeFileSync(ignoredPdf, '%PDF-1.7');
    writeFileSync(emptyJpg, Buffer.alloc(0));
    mkdirSync(subDir);
    writeFileSync(path.join(subDir, 'tief.jpg'), Buffer.from([1, 2, 3]));

    utimesSync(oldJpg, 1_700_000_000, 1_700_000_000);
    utimesSync(webp, 1_700_000_100, 1_700_000_100);
    utimesSync(midPng, 1_700_000_200, 1_700_000_200);
    utimesSync(newHeic, 1_700_000_300, 1_700_000_300);

    const res = svc.list();
    expect(res.totalFound).toBe(4);
    expect(res.truncated).toBe(false);
    expect(res.items.map((i) => [i.name, i.ext])).toEqual([
      ['IMG_0012.HEIC', 'heic'],
      ['raster.png', 'png'],
      ['scan.webp', 'webp'],
      ['alt.jpg', 'jpg'],
    ]);

    // Auflösen funktioniert nur über die ausgegebene ID
    const first = res.items[0]!;
    expect(svc.resolve(first.id)).toMatchObject({
      file: newHeic,
      name: 'IMG_0012.HEIC',
      mime: 'image/heic',
      ext: 'heic',
    });
    expect(svc.resolve('../../secret.txt')).toBeNull();
    expect(svc.resolve('000000000000000000000000')).toBeNull();
  });

  it('begrenzt die angezeigten Kacheln auf maxItems', () => {
    const svc = new PhotoInboxService(configFile, {});
    svc.setFolder(photosDir);
    for (let i = 0; i < 6; i++) {
      const f = path.join(photosDir, `foto-${i}.jpg`);
      writeFileSync(f, Buffer.from([1, 2, 3, i]));
      utimesSync(f, 1_700_000_000 + i * 10, 1_700_000_000 + i * 10);
    }
    const res = svc.list({ maxItems: 3, maxScanEntries: 100, maxFileBytes: 1024 * 1024 });
    expect(res.items).toHaveLength(3);
    expect(res.items[0]!.name).toBe('foto-5.jpg');
    expect(res.totalFound).toBe(6);
    expect(res.truncated).toBe(true);
  });

  it('erkennt typische Handyfoto-Ordner als Vorschläge und nimmt nur geprüfte IDs an', () => {
    const oneDrive = path.join(root, 'OneDriveWork');
    const cameraRoll = path.join(oneDrive, 'Bilder', 'Eigene Aufnahmen');
    const pictures = path.join(root, 'Pictures');
    const icloud = path.join(pictures, 'iCloud Photos', 'Photos');
    mkdirSync(cameraRoll, { recursive: true });
    mkdirSync(icloud, { recursive: true });

    const svc = new PhotoInboxService(configFile, { OneDriveCommercial: oneDrive }, pictures);
    const state = svc.getState();
    expect(state.suggestions.map((s) => s.label)).toEqual([
      'OneDrive (Schule/Betrieb) – Eigene Aufnahmen',
      'OneDrive (Schule/Betrieb) – Bilder',
      'iCloud Fotos',
    ]);

    const picked = svc.useSuggestion(state.suggestions[0]!.id);
    expect(picked.folderPath).toBe(path.resolve(cameraRoll));

    expect(() => svc.useSuggestion('s-000000000000')).toThrow(PhotoInboxError);
  });

  it('meldet fehlende Ordner sauber statt abzustürzen', () => {
    const svc = new PhotoInboxService(configFile, {});
    svc.setFolder(photosDir);
    rmSync(photosDir, { recursive: true, force: true });

    const listed = svc.list();
    expect(listed.folderPath).toBe(path.resolve(photosDir));
    expect(listed.folderExists).toBe(false);
    expect(listed.items).toEqual([]);
    expect(svc.folderPathForOpen()).toBeNull();
  });

  it('IPC-Handler lesen Dateien nur über gültige IDs und schützen vor ungültigen Eingaben', async () => {
    const svc = new PhotoInboxService(configFile, {});
    const photo = path.join(photosDir, 'druck.jpg');
    const payload = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    writeFileSync(photo, payload);

    const showFolder = vi.fn();
    const handlers = createPhotoInboxHandlers({
      service: svc,
      chooseFolder: async () => photosDir,
      showFolder,
    });
    const dispatch = createIpcDispatcher(handlers as unknown as Handlers, (u) =>
      u.startsWith('app://lernjournal/'),
    );
    const trusted = { senderFrame: { url: 'app://lernjournal/index.html' } };

    const chosen = await dispatch('photoInbox:chooseFolder', trusted, undefined);
    expect(chosen.ok).toBe(true);

    const shown = await dispatch('photoInbox:showFolder', trusted, undefined);
    expect(shown).toEqual({ ok: true, data: { shown: true } });
    expect(showFolder).toHaveBeenCalledWith(path.resolve(photosDir));

    const listRes = await dispatch('photoInbox:list', trusted, undefined);
    expect(listRes.ok).toBe(true);
    const id = (listRes as { ok: true; data: { items: { id: string }[] } }).data.items[0]!.id;

    const readRes = await dispatch('photoInbox:readFile', trusted, { id });
    expect(readRes.ok).toBe(true);
    expect((readRes as { ok: true; data: { name: string; data: Uint8Array } }).data.name).toBe('druck.jpg');
    expect(Buffer.from((readRes as { ok: true; data: { data: Uint8Array } }).data.data)).toEqual(payload);

    // Ungültige ID (Pfad-Traversal) wird schon vom Schema abgewiesen
    const badSchema = await dispatch('photoInbox:readFile', trusted, { id: '../secret.txt' });
    expect(badSchema).toMatchObject({ ok: false, error: { code: 'INVALID_REQUEST' } });

    // Unbekannte gültig formatierte ID liefert verständlichen Fachfehler
    const missing = await dispatch('photoInbox:readFile', trusted, { id: '0'.repeat(24) });
    expect(missing).toMatchObject({ ok: false, error: { code: 'INVALID_REQUEST' } });
  });
});
