// Tests: Schema-Regeln (Datenintegrität), Migrationen, Integritätsprüfung.
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { backup } from 'node:sqlite';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_LEGACY_SECTIONS, newJournalSections } from '@shared/journal-templates';
import { checkIntegrity, openDatabase, transaction, type Db } from './connection';
import { validateSections } from '@shared/editor-schema';
import { UnknownContentError, unknownContent } from './content-check';
import { migrateOwnTemplates } from './schema-v8';
import {
  getSchemaVersion,
  LATEST_VERSION,
  migrate,
  MIGRATIONS,
  NewerSchemaError,
  type Migration,
} from './migrations';

let dir: string;
let db: Db;
const now = '2026-11-23T10:00:00.000Z';
const emptySections = JSON.stringify(newJournalSections());

beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'lj-db-'));
  db = openDatabase(path.join(dir, 'journal.sqlite'));
  await migrate(db);
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

function insertJournal(id: string, extra: Record<string, unknown> = {}) {
  const row = {
    id,
    title: 'Test',
    work_date: '2026-03-14',
    sections_json: emptySections,
    created_at: now,
    updated_at: now,
    ...extra,
  };
  const cols = Object.keys(row);
  db.prepare(`INSERT INTO journal (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(
    ...(Object.values(row) as (string | number | null)[]),
  );
}
const rejects = (fn: () => unknown) => expect(fn).toThrow();

describe('Verbindung', () => {
  it('nutzt WAL, synchronous=FULL und Fremdschlüssel', () => {
    expect(db.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' });
    expect(db.prepare('PRAGMA synchronous').get()).toEqual({ synchronous: 2 });
    expect(db.prepare('PRAGMA foreign_keys').get()).toEqual({ foreign_keys: 1 });
  });
  it('transaction rollt bei Fehler alles zurück', () => {
    rejects(() =>
      transaction(db, () => {
        insertJournal('a');
        insertJournal('a'); // doppelte ID
      }),
    );
    expect(db.prepare('SELECT count(*) n FROM journal').get()).toEqual({ n: 0 });
  });
});

describe('Schema v1: Datenintegrität', () => {
  it('neue Datenbank hat die aktuelle Version und ist intakt', () => {
    expect(getSchemaVersion(db)).toBe(LATEST_VERSION);
    expect(checkIntegrity(db)).toEqual([]);
  });

  it('Journal: Status, Lernort, Datum, Lehrjahr und JSON werden geprüft', () => {
    insertJournal('ok');
    rejects(() => insertJournal('s', { status: 'freigegeben' }));
    rejects(() => insertJournal('l', { learning_place: 'zuhause' }));
    rejects(() => insertJournal('d', { work_date: '14.03.2026' }));
    rejects(() => insertJournal('d2', { work_date: '2026-02-30' }));
    rejects(() => insertJournal('y', { school_year_override: 5 }));
    rejects(() => insertJournal('j', { sections_json: '{kaputt' }));
    rejects(() => insertJournal('t', { template: 'unbekannt' }));
    // «Abgeschlossen» ohne Abschlussdatum ist nicht erlaubt
    rejects(() => insertJournal('c', { status: 'completed' }));
    insertJournal('c2', { status: 'completed', completed_at: now });
  });

  it('Kategorien und Schlagwörter: eindeutig ohne Gross-/Kleinschreibung, keine leeren Namen', () => {
    db.prepare("INSERT INTO tag VALUES ('t1', 'Offset')").run();
    rejects(() => db.prepare("INSERT INTO tag VALUES ('t2', 'offset')").run());
    rejects(() => db.prepare("INSERT INTO tag VALUES ('t3', '   ')").run());
    db.prepare("INSERT INTO category (id, name, source) VALUES ('c1', 'e – Druckaufträge', 'bipla')").run();
    rejects(() => db.prepare("INSERT INTO category (id, name, source) VALUES ('c2', 'x', 'fremd')").run());
  });

  it('Zuordnungen: keine Duplikate, nur bestehende Journale, Löschen räumt auf', () => {
    insertJournal('j1');
    db.prepare("INSERT INTO tag VALUES ('t1', 'Offset')").run();
    db.prepare("INSERT INTO journal_tag VALUES ('j1', 't1')").run();
    rejects(() => db.prepare("INSERT INTO journal_tag VALUES ('j1', 't1')").run());
    rejects(() => db.prepare("INSERT INTO journal_tag VALUES ('gibts-nicht', 't1')").run());
    db.prepare("DELETE FROM journal WHERE id = 'j1'").run();
    expect(db.prepare('SELECT count(*) n FROM journal_tag').get()).toEqual({ n: 0 });
  });

  it('Verknüpfungen: keine Selbstlinks, keine doppelte Beziehung in Gegenrichtung', () => {
    insertJournal('a');
    insertJournal('b');
    const link = (s: string, t: string) =>
      db.prepare('INSERT INTO journal_link VALUES (?, ?, ?)').run(s, t, now);
    link('a', 'b');
    rejects(() => link('a', 'a'));
    rejects(() => link('a', 'b'));
    rejects(() => link('b', 'a')); // gleiche Beziehung, nur umgekehrt
    db.prepare("DELETE FROM journal WHERE id = 'b'").run();
    expect(db.prepare('SELECT count(*) n FROM journal_link').get()).toEqual({ n: 0 });
  });

  it('Medien: nur erlaubte Typen und Pfade innerhalb von media/', () => {
    insertJournal('j1');
    const media = (id: string, rel: string, mime = 'image/png') =>
      db
        .prepare(
          'INSERT INTO media (id, journal_id, relative_path, original_name, mime_type, width, height, sha256, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        )
        .run(id, 'j1', rel, 'a.png', mime, 10, 10, 'a'.repeat(64), now);
    media('m1', 'media/m1.png');
    rejects(() => media('m2', '../geheim.png'));
    rejects(() => media('m3', 'media/../../geheim.png'));
    rejects(() => media('m4', 'media\\m4.png'));
    rejects(() => media('m5', 'media/m5.gif', 'image/gif'));
    rejects(() => media('m6', 'media/m1.png')); // Pfad doppelt
  });

  it('Profil und Projekt: genau eine Zeile; Fachrichtung Standard «print»', () => {
    db.prepare("INSERT INTO profile (singleton, display_name) VALUES (1, 'Muster')").run();
    expect(db.prepare('SELECT specialization FROM profile').get()).toEqual({ specialization: 'print' });
    rejects(() => db.prepare("UPDATE profile SET apprenticeship_start = '01.08.2025'").run());
    db.prepare("UPDATE profile SET apprenticeship_start = '2025-08-01'").run();
    rejects(() => db.prepare('INSERT INTO profile (singleton) VALUES (2)').run());
    rejects(() => db.prepare("UPDATE profile SET specialization = 'offset'").run());
  });

  it('Suchindex findet Begriffe ohne Rücksicht auf Gross-/Kleinschreibung und Umlaute', () => {
    db.prepare(
      "INSERT INTO journal_fts (journal_id, title, body) VALUES ('j1', 'Möglichkeiten der Weiterverarbeitung', 'Falzen und Rillen')",
    ).run();
    expect(
      db.prepare("SELECT journal_id FROM journal_fts WHERE journal_fts MATCH 'moglichkeiten'").all(),
    ).toHaveLength(1);
  });
});

describe('Migrationen', () => {
  it('übernimmt v4-Journale mit Vorlage, Inhalt und korrekter Reihenfolge', async () => {
    const legacy = openDatabase(path.join(dir, 'v4.sqlite'));
    try {
      await migrate(legacy, { migrations: MIGRATIONS.filter(({ version }) => version <= 4) });
      const documents = {
        ...EMPTY_LEGACY_SECTIONS,
        durchfuehrung: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Papierlauf prüfen' }] }],
        },
      };
      legacy
        .prepare(
          `INSERT INTO journal (id, title, work_date, template, sections_json, created_at, updated_at)
        VALUES ('j1', 'Ablauf', '2026-03-14', 'workflow', ?, ?, ?)`,
        )
        .run(JSON.stringify(documents), now, now);
      expect(await migrate(legacy)).toMatchObject({ from: 4, to: LATEST_VERSION });
      const row = legacy.prepare('SELECT sections_json, qv_selected FROM journal').get() as {
        sections_json: string;
        qv_selected: number;
      };
      expect(row.qv_selected).toBe(0);
      const sections = JSON.parse(row.sections_json);
      expect(sections).toEqual([
        { id: 'auftrag', heading: 'Vorbereitung', doc: documents.auftrag },
        { id: 'durchfuehrung', heading: 'Arbeitsschritte', doc: documents.durchfuehrung },
        { id: 'reflexion', heading: 'Kontrolle und Ergebnis', doc: documents.reflexion },
      ]);
    } finally {
      legacy.close();
    }
  });
  it('ist idempotent: zweiter Lauf ändert nichts und sichert nichts', async () => {
    let called = false;
    const r = await migrate(db, {
      backup: async () => {
        called = true;
        return 'nie';
      },
    });
    expect(r).toEqual({ from: LATEST_VERSION, to: LATEST_VERSION, backup: null });
    expect(called).toBe(false);
  });

  it('verweigert Dateien aus einer neueren Programmversion', async () => {
    db.exec(`PRAGMA user_version = ${LATEST_VERSION + 1}`);
    await expect(migrate(db)).rejects.toBeInstanceOf(NewerSchemaError);
  });

  it('sichert vorhandene Daten vor dem Umbau und führt neue Migrationen aus', async () => {
    insertJournal('j1');
    const v2: Migration = {
      version: LATEST_VERSION + 1,
      name: 'Test',
      up: (d) => d.exec('ALTER TABLE journal ADD COLUMN test TEXT'),
    };
    const backupFile = path.join(dir, 'vor-migration.sqlite');
    // Der Hook sichert im alten Stand (im Projekt: Sicherung «vor-update», AJ-15)
    const r = await migrate(db, {
      migrations: [...MIGRATIONS, v2],
      backup: async (d, from) => {
        expect(from).toBe(LATEST_VERSION);
        await backup(d, backupFile);
        return 'vor-migration';
      },
    });
    expect(r).toMatchObject({ to: LATEST_VERSION + 1, backup: 'vor-migration' });
    expect(existsSync(backupFile)).toBe(true);
    // Backup ist eine vollständige, intakte Kopie im alten Stand
    const copy = openDatabase(backupFile, { readOnly: true });
    expect(getSchemaVersion(copy)).toBe(LATEST_VERSION);
    expect(copy.prepare('SELECT count(*) n FROM journal').get()).toEqual({ n: 1 });
    expect(checkIntegrity(copy)).toEqual([]);
    copy.close();
  });

  it('fehlerhafte Migration: Datei bleibt auf dem letzten gültigen Stand', async () => {
    insertJournal('j1');
    const broken: Migration = {
      version: LATEST_VERSION + 1,
      name: 'kaputt',
      up: (d) => {
        d.exec('ALTER TABLE journal ADD COLUMN halb TEXT');
        throw new Error('Absichtlicher Fehler');
      },
    };
    await expect(migrate(db, { migrations: [...MIGRATIONS, broken] })).rejects.toThrow(
      'Absichtlicher Fehler',
    );
    expect(getSchemaVersion(db)).toBe(LATEST_VERSION);
    const cols = (db.prepare('PRAGMA table_info(journal)').all() as { name: string }[]).map((c) => c.name);
    expect(cols).not.toContain('halb');
    expect(db.prepare('SELECT count(*) n FROM journal').get()).toEqual({ n: 1 });
  });

  // Alte Projekte müssen sich immer öffnen lassen – egal mit welcher
  // veröffentlichten Version oder Testversion sie zuletzt gespeichert wurden.
  describe('Projekte aus früheren Versionen', () => {
    let legacy: Db;
    const legacyAt = async (version: number) => {
      legacy = openDatabase(path.join(dir, `alt-${version}.sqlite`));
      await migrate(legacy, { migrations: MIGRATIONS.filter((m) => m.version <= version) });
    };
    afterEach(() => legacy?.close());
    const columns = (d: Db, table: string) =>
      (d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);
    const tables = (d: Db) =>
      (d.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map(
        (t) => t.name,
      );
    const journalRow = (sections: unknown) =>
      legacy
        .prepare(
          `INSERT INTO journal (id, title, work_date, sections_json, created_at, updated_at)
           VALUES ('j1', 'Farbwerk', '2026-03-14', ?, ?, ?)`,
        )
        .run(JSON.stringify(sections), now, now);
    const paragraph = (text: string) => ({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    });
    const section = (doc: unknown) => [{ id: 'auftrag', heading: 'Auftrag', doc }];

    it('0.1.x (Datenformat 1): Journal bleibt erhalten, Datei erreicht den neuesten Stand', async () => {
      await legacyAt(1);
      journalRow({ ...EMPTY_LEGACY_SECTIONS, auftrag: paragraph('Platte belichten') });
      expect(await migrate(legacy)).toMatchObject({ from: 1, to: LATEST_VERSION });
      const row = legacy.prepare('SELECT title, sections_json FROM journal').get() as {
        title: string;
        sections_json: string;
      };
      expect(row.title).toBe('Farbwerk');
      expect(row.sections_json).toContain('Platte belichten');
      expect(tables(legacy)).toContain('journal_template');
      expect(checkIntegrity(legacy)).toEqual([]);
    });

    it('0.2.0 (Datenformat 7 ohne Vorlagen-Tabellen): Vorlagen-Tabellen werden ergänzt', async () => {
      // Fehler: 0.3.0-Testversionen hielten «7» für ihre eigene Version 7 und
      // liessen die Tabellen weg → «Neues Journal» scheiterte immer
      await legacyAt(7);
      journalRow(section(paragraph('Rakel prüfen')));
      expect(tables(legacy)).not.toContain('journal_template');
      expect(await migrate(legacy)).toMatchObject({ from: 7, to: LATEST_VERSION });
      expect(tables(legacy)).toContain('journal_template');
      expect(columns(legacy, 'project')).toEqual(
        expect.arrayContaining(['default_template', 'dismissed_template_suggestions']),
      );
      expect(legacy.prepare('SELECT count(*) n FROM journal').get()).toEqual({ n: 1 });
    });

    it('0.3.0-Testversion (Datenformat 7 mit Vorlagen-Tabellen): eigene Vorlagen bleiben erhalten', async () => {
      await legacyAt(7);
      migrateOwnTemplates(legacy); // so sah «7» in den Testversionen aus
      legacy
        .prepare(
          `INSERT INTO journal_template (id, name, base_template, sections_json, created_at, updated_at)
           VALUES ('t1', 'Maschinenpflege', 'machine', '[]', ?, ?)`,
        )
        .run(now, now);
      legacy.exec("UPDATE project SET default_template = 't1'");
      expect(await migrate(legacy)).toMatchObject({ from: 7, to: LATEST_VERSION });
      expect(legacy.prepare('SELECT name FROM journal_template').all()).toEqual([
        { name: 'Maschinenpflege' },
      ]);
    });

    it('0.2.0 mit neuen Bausteinen (Hinweisbox, Checkliste, Rechenblock, Merkstelle, Querverweis): öffnet und bleibt gültig', async () => {
      await legacyAt(7);
      const tag = 'lernjournal://tag/11111111-2222-4333-8444-555555555555';
      const doc = {
        type: 'doc',
        content: [
          { type: 'callout', attrs: { kind: 'achtung' }, content: [paragraph('Schutzbrille').content[0]] },
          {
            type: 'taskList',
            content: [
              { type: 'taskItem', attrs: { checked: true }, content: [paragraph('Rakel').content[0]] },
            ],
          },
          {
            type: 'calculation',
            content: ['given', 'formula', 'steps', 'result'].map((role) => ({
              type: 'calcLine',
              attrs: { role },
              content: [{ type: 'text', text: role }],
            })),
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Densitometrie',
                marks: [
                  {
                    type: 'merkstelle',
                    attrs: { id: '11111111-2222-4333-8444-666666666666', term: 'Dichte' },
                  },
                  { type: 'link', attrs: { href: tag } },
                ],
              },
            ],
          },
        ],
      };
      journalRow(section(doc));
      expect(await migrate(legacy)).toMatchObject({ from: 7, to: LATEST_VERSION });
      const row = legacy.prepare('SELECT sections_json FROM journal').get() as { sections_json: string };
      expect(() => validateSections(JSON.parse(row.sections_json))).not.toThrow();
      expect(JSON.parse(row.sections_json)[0].doc).toEqual(doc);
    });

    it('unbekannte Bausteine (aus einer künftigen Version): Projekt wird abgewiesen und nicht verändert', async () => {
      await legacyAt(7);
      journalRow(
        section({
          type: 'doc',
          content: [{ type: 'zeitstrahl', content: [paragraph('x').content[0]] }],
        }),
      );
      const err = await migrate(legacy).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(UnknownContentError);
      expect((err as UnknownContentError).unknown).toEqual(['Baustein «zeitstrahl»']);
      expect(getSchemaVersion(legacy)).toBe(7);
      expect(tables(legacy)).not.toContain('journal_template');
    });
  });

  it('unknownContent erkennt fremde Knoten, Auszeichnungen und Verweisziele', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'zeitstrahl', content: [] },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'a', marks: [{ type: 'farbverlauf' }] },
            { type: 'text', text: 'b', marks: [{ type: 'link', attrs: { href: 'file:///C:/geheim.txt' } }] },
            { type: 'text', text: 'c', marks: [{ type: 'bold' }] },
          ],
        },
      ],
    };
    expect(unknownContent(JSON.stringify([{ id: 'a', heading: 'A', doc }])).sort()).toEqual([
      'Auszeichnung «farbverlauf»',
      'Baustein «zeitstrahl»',
      'Verweisziel',
    ]);
    expect(unknownContent('kein json')).toEqual([]);
  });

  it('Versionsnummern sind lückenlos aufsteigend', () => {
    MIGRATIONS.forEach((m, i) => expect(m.version).toBe(i + 1));
  });
});
