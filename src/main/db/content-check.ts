// Schutz vor stillem Datenverlust beim Öffnen: Enthält ein Projekt Inhalte, die
// dieses Programm nicht kennt (z. B. Bausteine aus einer neueren oder einer
// parallelen Lernjournal-Version), würde der Editor sie beim Laden verwerfen und das
// nächste Speichern sie endgültig löschen. Solche Projekte werden VOR jedem
// Umbau abgewiesen – die Datei bleibt unverändert und lässt sich mit der
// Version weiter bearbeiten, mit der sie entstanden ist.
import { ALLOWED_LINK, editorSchema } from '@shared/editor-schema';
import type { Db } from './connection';

export class UnknownContentError extends Error {
  constructor(readonly unknown: string[]) {
    super(
      'Dieses Projekt enthält Inhalte aus einer anderen Version von Lernjournal, die diese Version ' +
        'noch nicht darstellen kann. Damit nichts verloren geht, wird es nicht geöffnet und nicht ' +
        'verändert. Bitte mit der Version öffnen, mit der es zuletzt bearbeitet wurde, oder ' +
        'Lernjournal aktualisieren.',
    );
    this.name = 'UnknownContentError';
  }
}

// Ab Version 5 stehen die Abschnitte als Liste {id, heading, doc} in sections_json
const FIRST_VERSION_WITH_SECTIONS = 5;

// Sammelt Knoten- und Markierungstypen sowie Link-Ziele, die das Schema nicht kennt
export function unknownContent(sectionsJson: string): string[] {
  const found = new Set<string>();
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const n = node as { type?: unknown; marks?: unknown; content?: unknown };
    if (typeof n.type === 'string' && !editorSchema.nodes[n.type]) found.add(`Baustein «${n.type}»`);
    if (Array.isArray(n.marks)) {
      for (const m of n.marks as { type?: unknown; attrs?: { href?: unknown } }[]) {
        if (typeof m?.type !== 'string') continue;
        if (!editorSchema.marks[m.type]) found.add(`Auszeichnung «${m.type}»`);
        else if (m.type === 'link' && !ALLOWED_LINK.test(String(m.attrs?.href ?? '')))
          found.add('Verweisziel');
      }
    }
    if (Array.isArray(n.content)) n.content.forEach(visit);
  };
  try {
    const sections = JSON.parse(sectionsJson) as unknown;
    if (Array.isArray(sections)) for (const s of sections) visit((s as { doc?: unknown })?.doc);
  } catch {
    // Kaputtes JSON verhindert schon das Schema (json_valid) – hier nichts zu tun
  }
  return [...found];
}

// Wirft UnknownContentError, wenn ein Journal unbekannte Inhalte enthält
export function assertKnownContent(db: Db, version: number): void {
  if (version < FIRST_VERSION_WITH_SECTIONS) return;
  const found = new Set<string>();
  for (const row of db.prepare('SELECT sections_json FROM journal').iterate() as Iterable<{
    sections_json: string;
  }>) {
    for (const u of unknownContent(row.sections_json)) found.add(u);
  }
  if (found.size > 0) throw new UnknownContentError([...found].sort());
}
