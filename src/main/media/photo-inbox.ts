// Lokaler «Foto-Eingang» für Handyfotos (z. B. OneDrive-Kamera-Upload,
// iCloud-Fotos oder ein eigener Ordner nach USB-Übertragung).
//
// Läuft ohne Electron-Import (testbar mit Vitest). Die Konfiguration liegt in
// den Benutzerdaten (gerätebezogener Pfad, nicht im Projektordner). Der
// Renderer erhält nur sichere IDs und nie freien Dateisystemzugriff.
import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  PHOTO_INBOX_LIMITS,
  type PhotoInboxExt,
  type PhotoInboxItem,
  type PhotoInboxList,
  type PhotoInboxState,
  type SuggestedPhotoFolder,
} from '@shared/photo-inbox';

const ConfigSchema = z.object({
  folderPath: z.string().min(1).max(1024).nullable(),
});

const EXT_INFO: Record<string, { ext: PhotoInboxExt; mime: string }> = {
  '.jpg': { ext: 'jpg', mime: 'image/jpeg' },
  '.jpeg': { ext: 'jpg', mime: 'image/jpeg' },
  '.png': { ext: 'png', mime: 'image/png' },
  '.webp': { ext: 'webp', mime: 'image/webp' },
  '.heic': { ext: 'heic', mime: 'image/heic' },
  '.heif': { ext: 'heic', mime: 'image/heif' },
};

export class PhotoInboxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PhotoInboxError';
  }
}

export type ResolvedInboxPhoto = {
  file: string;
  name: string;
  mime: string;
  ext: PhotoInboxExt;
};

function isExistingDir(dir: string): boolean {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

function hashId(prefix: string, input: string, len: number): string {
  return `${prefix}${createHash('sha256').update(input).digest('hex').slice(0, len)}`;
}

function folderDisplayName(dir: string): string {
  const base = path.basename(dir);
  return base || dir;
}

export class PhotoInboxService {
  private folderPath: string | null;
  private entries = new Map<string, ResolvedInboxPhoto>();
  private suggestionsById = new Map<string, SuggestedPhotoFolder>();

  constructor(
    private readonly configFile: string,
    private readonly env: Readonly<Record<string, string | undefined>> = process.env,
    private readonly picturesDir?: string,
  ) {
    this.folderPath = this.loadConfig();
  }

  private loadConfig(): string | null {
    try {
      const parsed = ConfigSchema.safeParse(JSON.parse(readFileSync(this.configFile, 'utf8')));
      if (!parsed.success || !parsed.data.folderPath) return null;
      return path.resolve(parsed.data.folderPath);
    } catch {
      return null;
    }
  }

  private saveConfig(): void {
    mkdirSync(path.dirname(this.configFile), { recursive: true });
    const tmp = `${this.configFile}.tmp`;
    writeFileSync(tmp, JSON.stringify({ folderPath: this.folderPath }, null, 2));
    renameSync(tmp, this.configFile);
  }

  // Sucht typische, bereits vorhandene Handyfoto-Ordner auf diesem Computer.
  // Jeder Vorschlag wird mit einer festen ID registriert, damit der Renderer
  // nur geprüfte Vorschläge übernehmen kann.
  detectSuggestions(): SuggestedPhotoFolder[] {
    const candidates: { label: string; dir: string }[] = [];
    const oneDriveWork = this.env['OneDriveCommercial']?.trim();
    const oneDrivePersonal = this.env['OneDriveConsumer']?.trim() || this.env['OneDrive']?.trim();
    const userProfile = this.env['USERPROFILE']?.trim() || this.env['HOME']?.trim();
    const pictures =
      this.picturesDir?.trim() || (userProfile ? path.join(userProfile, 'Pictures') : undefined);

    if (oneDriveWork) {
      candidates.push(
        {
          label: 'OneDrive (Schule/Betrieb) – Eigene Aufnahmen',
          dir: path.join(oneDriveWork, 'Bilder', 'Eigene Aufnahmen'),
        },
        {
          label: 'OneDrive (Schule/Betrieb) – Camera Roll',
          dir: path.join(oneDriveWork, 'Pictures', 'Camera Roll'),
        },
        { label: 'OneDrive (Schule/Betrieb) – Bilder', dir: path.join(oneDriveWork, 'Bilder') },
        { label: 'OneDrive (Schule/Betrieb) – Pictures', dir: path.join(oneDriveWork, 'Pictures') },
      );
    }
    if (oneDrivePersonal) {
      candidates.push(
        {
          label: 'OneDrive – Eigene Aufnahmen',
          dir: path.join(oneDrivePersonal, 'Bilder', 'Eigene Aufnahmen'),
        },
        { label: 'OneDrive – Camera Roll', dir: path.join(oneDrivePersonal, 'Pictures', 'Camera Roll') },
      );
    }
    if (pictures) {
      candidates.push(
        { label: 'iCloud Fotos', dir: path.join(pictures, 'iCloud Photos', 'Photos') },
        { label: 'iCloud-Fotos', dir: path.join(pictures, 'iCloud-Fotos', 'Fotos') },
        { label: 'Eigene Aufnahmen', dir: path.join(pictures, 'Eigene Aufnahmen') },
        { label: 'Camera Roll', dir: path.join(pictures, 'Camera Roll') },
        { label: 'Handy-Fotos', dir: path.join(pictures, 'Handy-Fotos') },
        { label: 'Lernjournal-Fotos', dir: path.join(pictures, 'Lernjournal-Fotos') },
      );
    }

    const seen = new Set<string>();
    const found: SuggestedPhotoFolder[] = [];
    const nextMap = new Map<string, SuggestedPhotoFolder>();
    for (const c of candidates) {
      const resolved = path.resolve(c.dir);
      const key = resolved.toLowerCase();
      if (seen.has(key) || !isExistingDir(resolved)) continue;
      seen.add(key);
      const suggestion: SuggestedPhotoFolder = {
        id: hashId('s-', key, 12),
        label: c.label,
        path: resolved,
      };
      found.push(suggestion);
      nextMap.set(suggestion.id, suggestion);
      if (found.length >= 6) break;
    }
    this.suggestionsById = nextMap;
    return found;
  }

  getState(): PhotoInboxState {
    const suggestions = this.detectSuggestions();
    const exists = this.folderPath !== null && isExistingDir(this.folderPath);
    return {
      folderPath: this.folderPath,
      folderName: this.folderPath ? folderDisplayName(this.folderPath) : null,
      folderExists: exists,
      suggestions,
    };
  }

  setFolder(dir: string | null): PhotoInboxState {
    if (dir === null) {
      this.folderPath = null;
      this.entries.clear();
      this.saveConfig();
      return this.getState();
    }
    const resolved = path.resolve(dir);
    if (!isExistingDir(resolved)) {
      throw new PhotoInboxError('Der gewählte Ordner existiert nicht.');
    }
    this.folderPath = resolved;
    this.entries.clear();
    this.saveConfig();
    return this.getState();
  }

  useSuggestion(id: string): PhotoInboxState {
    if (!this.suggestionsById.has(id)) this.detectSuggestions();
    const match = this.suggestionsById.get(id);
    if (!match) throw new PhotoInboxError('Dieser Ordnervorschlag ist nicht verfügbar.');
    return this.setFolder(match.path);
  }

  folderPathForOpen(): string | null {
    if (!this.folderPath || !isExistingDir(this.folderPath)) return null;
    return this.folderPath;
  }

  list(
    limits: { maxItems: number; maxScanEntries: number; maxFileBytes: number } = PHOTO_INBOX_LIMITS,
  ): PhotoInboxList {
    const state = this.getState();
    this.entries.clear();
    if (!state.folderPath || !state.folderExists) {
      return { ...state, items: [], totalFound: 0, truncated: false };
    }

    const root = path.resolve(state.folderPath);
    let dirents;
    try {
      dirents = readdirSync(root, { withFileTypes: true });
    } catch {
      return { ...state, folderExists: false, items: [], totalFound: 0, truncated: false };
    }

    const candidates: {
      file: string;
      name: string;
      ext: PhotoInboxExt;
      mime: string;
      size: number;
      mtimeMs: number;
    }[] = [];

    let truncated = false;
    for (const d of dirents) {
      if (d.isSymbolicLink() || !d.isFile()) continue;
      const info = EXT_INFO[path.extname(d.name).toLowerCase()];
      if (!info) continue;
      if (candidates.length >= limits.maxScanEntries) {
        truncated = true;
        break;
      }
      const file = path.join(root, d.name);
      try {
        const st = lstatSync(file);
        if (st.isSymbolicLink() || !st.isFile()) continue;
        if (st.size <= 0 || st.size > limits.maxFileBytes) continue;
        candidates.push({
          file,
          name: d.name,
          ext: info.ext,
          mime: info.mime,
          size: st.size,
          mtimeMs: st.mtimeMs,
        });
      } catch {
        // Datei zwischenzeitlich verschwunden oder nicht lesbar → überspringen
      }
    }

    // Neueste Fotos zuerst; bei gleichem Zeitstempel nach Dateiname absteigend
    candidates.sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name, 'de-CH'));

    const top = candidates.slice(0, limits.maxItems);
    const items: PhotoInboxItem[] = [];
    for (const c of top) {
      const id = hashId('', `${c.file}\0${c.mtimeMs}\0${c.size}`, 24);
      this.entries.set(id, { file: c.file, name: c.name, mime: c.mime, ext: c.ext });
      items.push({
        id,
        name: c.name,
        ext: c.ext,
        size: c.size,
        modifiedAt: new Date(c.mtimeMs).toISOString(),
      });
    }

    return {
      ...state,
      items,
      totalFound: candidates.length,
      truncated: truncated || candidates.length > limits.maxItems,
    };
  }

  // Löst eine vom Hauptprozess ausgegebene Foto-ID sicher auf.
  // Prüft erneut Ordner-Zugehörigkeit, reguläre Datei und Grössenlimit.
  resolve(id: string): ResolvedInboxPhoto | null {
    if (!/^[0-9a-f]{24}$/.test(id)) return null;
    if (!this.folderPath) return null;
    const entry = this.entries.get(id);
    if (!entry) return null;
    const root = path.resolve(this.folderPath);
    const file = path.resolve(entry.file);
    if (!file.startsWith(root + path.sep)) return null;
    if (!existsSync(file)) return null;
    try {
      const st = lstatSync(file);
      if (st.isSymbolicLink() || !st.isFile()) return null;
      if (st.size <= 0 || st.size > PHOTO_INBOX_LIMITS.maxFileBytes) return null;
    } catch {
      return null;
    }
    return entry;
  }
}
