import { lstatSync } from 'node:fs';
import path from 'node:path';
import { actions, type ActionName } from '@shared/windows';
import { ARCHIVE_LIMITS, ArchiveError } from './archive/archive-format';
import { PathGuard } from './project/path-guard';

export type LaunchAction = ActionName | { file: string };
// Rohvergleich statt URL-Normalisierung. Insbesondere keine Nutzdaten,
// Parameter oder Kombination mehrerer Aktionen aus externen Anwendungen.
export function parseLaunch(args: string[]): LaunchAction | null {
  const candidates = args.filter((a) => /^--lj-action|^lernjournal:|\.ajournal$/i.test(a));
  if (candidates.length !== 1) return null;
  const arg = candidates[0]!;
  if (/\.ajournal$/i.test(arg) && !arg.startsWith('-') && !/^lernjournal:/i.test(arg)) return { file: arg };
  return (
    actions.find(
      (a) => arg === '--lj-action=' + a || arg === 'lernjournal://' + a || arg === 'lernjournal://' + a + '/',
    ) ?? null
  );
}

// Eigene Freigabeliste für die einzige Übergabedatei. Dadurch erwirbt
// die Oberfläche insbesondere keine Rechte auf deren Elternordner.
export function checkedArchive(file: string) {
  const guard = new PathGuard();
  const invalid = () =>
    new ArchiveError(
      'io',
      'Die .ajournal-Datei ist ungültig, zu gross oder nicht erreichbar. Bitte eine lokale Projektdatei wählen.',
    );
  if (
    !path.isAbsolute(file) ||
    !file.toLowerCase().endsWith('.ajournal') ||
    file.length > 32767 ||
    Array.from(file).some((c) => c.charCodeAt(0) < 32) ||
    /["<>|?*]/.test(file) ||
    /^[\\/]{2}/.test(file) ||
    file.slice(2).includes(':') ||
    file.split(/[\\/]/).includes('..')
  )
    throw invalid();
  try {
    const stat = lstatSync(file);
    if (!stat.isFile() || !stat.size || stat.size > ARCHIVE_LIMITS.maxArchiveBytes) throw invalid();
    guard.allow(file);
    if (guard.isAllowed(file)) return file;
  } catch {
    throw invalid();
  }
  throw invalid();
}
