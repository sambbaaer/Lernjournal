// Schema Version 8: eigene Journalvorlagen, Standardvorlage und ausgeblendete
// Vorlagen-Vorschläge. Gehört zum Projekt (reist mit .ajournal und Sicherung).
//
// Warum Version 8 und warum «falls noch nicht vorhanden»:
// Version 7 ist mit Lernjournal 0.2.0 ausgeliefert worden (neue Editor-Bausteine,
// ohne Tabellenänderung). Testversionen von 0.3.0 hatten diese Vorlagen-Tabellen
// zuerst ebenfalls als Version 7 geführt. Es gibt also Projekte mit Version 7
// MIT und OHNE diese Tabellen. Diese Migration ergänzt nur, was fehlt, und
// lässt Vorhandenes (inkl. bereits gespeicherter Vorlagen) unverändert.
//
// WICHTIG: Diese Datei nach Veröffentlichung nie mehr ändern (siehe schema-v1.ts).
import type { Db } from './connection';

const CREATE_TEMPLATE_TABLE = /* sql */ `
CREATE TABLE IF NOT EXISTS journal_template (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 80),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 200),
  base_template TEXT NOT NULL CHECK (base_template IN ('report', 'blank', 'machine', 'workflow')),
  sections_json TEXT NOT NULL CHECK (json_valid(sections_json)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

const PROJECT_COLUMNS: readonly { name: string; sql: string }[] = [
  {
    // NULL = mitgelieferter «Lernbericht»; sonst ID einer mitgelieferten oder eigenen Vorlage
    name: 'default_template',
    sql: `ALTER TABLE project ADD COLUMN default_template TEXT
  CHECK (default_template IS NULL OR length(default_template) BETWEEN 1 AND 64)`,
  },
  {
    // Abschnittsfolgen, für die kein Vorschlag mehr erscheinen soll (JSON-Liste)
    name: 'dismissed_template_suggestions',
    sql: `ALTER TABLE project ADD COLUMN dismissed_template_suggestions TEXT NOT NULL DEFAULT '[]'
  CHECK (json_valid(dismissed_template_suggestions))`,
  },
];

export function migrateOwnTemplates(db: Db): void {
  db.exec(CREATE_TEMPLATE_TABLE);
  const existing = new Set(
    (db.prepare('PRAGMA table_info(project)').all() as { name: string }[]).map((c) => c.name),
  );
  for (const col of PROJECT_COLUMNS) if (!existing.has(col.name)) db.exec(col.sql);
}
