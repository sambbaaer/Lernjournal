// IPC-Handler für den lokalen «Foto-Eingang» (Smartphone-Ordner).
// Enthält keinen Electron-Import → mit Vitest direkt prüfbar.
import { readFile } from 'node:fs/promises';
import type { Handlers } from '../ipc-handler';
import { PhotoInboxError, type PhotoInboxService } from './photo-inbox';

type PhotoInboxHandlers = Pick<
  Handlers,
  | 'photoInbox:getState'
  | 'photoInbox:list'
  | 'photoInbox:chooseFolder'
  | 'photoInbox:useSuggestion'
  | 'photoInbox:clearFolder'
  | 'photoInbox:showFolder'
  | 'photoInbox:readFile'
>;

export function createPhotoInboxHandlers(deps: {
  service: PhotoInboxService;
  chooseFolder: (currentPath: string | null) => Promise<string | null>;
  showFolder: (dir: string) => void;
}): PhotoInboxHandlers {
  return {
    'photoInbox:getState': () => deps.service.getState(),
    'photoInbox:list': () => deps.service.list(),
    'photoInbox:chooseFolder': async () => {
      const current = deps.service.folderPathForOpen();
      const chosen = await deps.chooseFolder(current);
      if (!chosen) return deps.service.getState();
      return deps.service.setFolder(chosen);
    },
    'photoInbox:useSuggestion': ({ id }) => deps.service.useSuggestion(id),
    'photoInbox:clearFolder': () => deps.service.setFolder(null),
    'photoInbox:showFolder': () => {
      const dir = deps.service.folderPathForOpen();
      if (!dir) return { shown: false };
      deps.showFolder(dir);
      return { shown: true };
    },
    'photoInbox:readFile': async ({ id }) => {
      const found = deps.service.resolve(id);
      if (!found) throw new PhotoInboxError('Das Foto ist im Foto-Eingang nicht mehr verfügbar.');
      try {
        const buf = await readFile(found.file);
        return {
          data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
          name: found.name,
          mime: found.mime,
        };
      } catch {
        throw new PhotoInboxError('Das Foto konnte nicht gelesen werden.');
      }
    },
  };
}
