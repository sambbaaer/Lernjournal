// Journal-Dienst: Anlegen, Lesen, Ändern, Duplizieren, Archivieren, Löschen.
// Arbeitet auf der Datenbank des geöffneten Projekts. Jede Änderung läuft in
// einer Transaktion und hält den Suchindex (journal_fts, AJ-11) gleich mit aktuell.
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_JOURNAL_TEMPLATE,
  EMPTY_DOCUMENT,
  isJournalReadOnly,
  JOURNAL_READ_ONLY_NOTICE,
  type JournalDetail,
  type JournalMeta,
  type JournalKind,
  type JournalSummary,
  type JournalTemplateId,
  type Sections,
} from '@shared/journal';
import { newJournalSections } from '@shared/journal-templates';
import { InvalidContentError, validateSections } from '@shared/editor-schema';
import { effectiveSchoolYear, localIsoDate } from '@shared/school-year';
import { transaction, type Db } from '../db/connection';
import type { LinkService } from '../links/link-service';
import type { MediaService } from '../media/media-service';
import { SearchIndex } from '../search/search-index';
import { UEK_SECTIONS, type UekWork } from '@shared/uek';
import { analyzeUek } from '@shared/uek-analysis';
import { readUekSettings, UEK_COVER_COLUMNS } from './uek-data';

type Row = {
  id: string;
  title: string;
  template: JournalTemplateId;
  work_date: string;
  status: JournalSummary['status'];
  kind: JournalKind;
  qv_selected: 0 | 1;
  learning_place: JournalSummary['learningPlace'];
  school_year_override: number | null;
  sections_json: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

type Assigned = { categoryIds: string[]; tagIds: string[] };

const COLUMNS =
  'id, title, template, work_date, status, kind, qv_selected, learning_place, school_year_override, sections_json, created_at, updated_at, completed_at';

export class JournalNotFoundError extends Error {
  constructor(id: string) {
    super(`Journal ${id} nicht gefunden`);
  }
}

export class JournalService {
  constructor(
    private readonly getDb: () => Db,
    private readonly projectDir: () => string,
    private readonly now: () => Date = () => new Date(),
    private readonly media?: MediaService,
    // AJ-10: beim Löschen Links im Text anderer Journale entfernen
    private readonly links?: LinkService,
    // AJ-11: Suchindex (Standard: eigener Zugriff auf dieselbe Datenbank)
    private readonly search: SearchIndex = new SearchIndex(getDb),
  ) {}

  private get db() {
    return this.getDb();
  }

  private apprenticeshipStart(): string | null {
    const r = this.db.prepare('SELECT apprenticeship_start FROM profile').get() as
      { apprenticeship_start: string | null } | undefined;
    return r?.apprenticeship_start ?? null;
  }

  // Kategorien und Schlagwörter je Journal. Ohne id: alle Journale auf einmal
  // (eine Abfrage pro Tabelle statt einer pro Journal).
  private assignments(id?: string): Map<string, Assigned> {
    const map = new Map<string, Assigned>();
    const entry = (j: string) => {
      let e = map.get(j);
      if (!e) map.set(j, (e = { categoryIds: [], tagIds: [] }));
      return e;
    };
    const where = id ? 'WHERE x.journal_id = ?' : '';
    const args = id ? [id] : [];
    const cats = this.db
      .prepare(
        `SELECT x.journal_id AS j, x.category_id AS id FROM journal_category x
         JOIN category c ON c.id = x.category_id ${where} ORDER BY c.sort_order, c.name COLLATE NOCASE`,
      )
      .all(...args) as { j: string; id: string }[];
    for (const r of cats) entry(r.j).categoryIds.push(r.id);
    const tags = this.db
      .prepare(
        `SELECT x.journal_id AS j, x.tag_id AS id FROM journal_tag x
         JOIN tag t ON t.id = x.tag_id ${where} ORDER BY t.name COLLATE NOCASE`,
      )
      .all(...args) as { j: string; id: string }[];
    for (const r of tags) entry(r.j).tagIds.push(r.id);
    return map;
  }

  private toSummary(
    r: Row,
    start: string | null,
    assigned?: Assigned,
    covers?: Map<string, UekWork>,
  ): JournalSummary {
    const a = assigned ?? this.assignments(r.id).get(r.id);
    const cover =
      r.kind === 'uek_arbeit'
        ? covers
          ? covers.get(r.id)
          : (this.db.prepare(`SELECT ${UEK_COVER_COLUMNS} FROM uek_work WHERE journal_id = ?`).get(r.id) as
              UekWork | undefined)
        : undefined;
    return {
      id: r.id,
      title: r.title,
      template: r.template,
      workDate: r.work_date,
      status: r.status,
      kind: r.kind,
      ...(cover && {
        uek: {
          slot: cover.slot,
          mainTopic: cover.mainTopic,
          course: cover.course,
          className: cover.className,
          dueDate: cover.dueDate,
          school: cover.school,
          analysis: analyzeUek(JSON.parse(r.sections_json) as Sections),
        },
      }),
      qvSelected: r.qv_selected === 1,
      learningPlace: r.learning_place,
      schoolYear: effectiveSchoolYear(start, r.work_date, r.school_year_override),
      schoolYearOverride: r.school_year_override,
      updatedAt: r.updated_at,
      completedAt: r.completed_at,
      categoryIds: a?.categoryIds ?? [],
      tagIds: a?.tagIds ?? [],
    };
  }

  // Zusammenfassung eines Journals (z. B. nach dem Zuordnen von Kategorien)
  summary(id: string): JournalSummary {
    return this.toSummary(this.row(id), this.apprenticeshipStart());
  }

  setQvSelected(id: string, selected: boolean): JournalSummary {
    // Vormerken ändert weder den redaktionellen Stand noch den Suchtext.
    if (this.row(id).kind === 'uek_arbeit')
      throw new InvalidContentError('üK-Arbeiten gehören nicht zur QV-Abgabe.');
    const result = this.db
      .prepare('UPDATE journal SET qv_selected = ? WHERE id = ?')
      .run(Number(selected), id);
    if (!result.changes) throw new JournalNotFoundError(id);
    return this.summary(id);
  }

  private row(id: string): Row {
    const r = this.db.prepare(`SELECT ${COLUMNS} FROM journal WHERE id = ?`).get(id) as Row | undefined;
    if (!r) throw new JournalNotFoundError(id);
    return r;
  }

  // Suchindex für ein Journal neu schreiben (Titel, Text, Legenden, Zuordnungen)
  private syncFts(id: string): void {
    this.search.sync(id);
  }

  list(options: { includeArchived: boolean; kind?: JournalKind }): JournalSummary[] {
    const where = [
      options.includeArchived ? '' : "status <> 'archived'",
      options.kind ? 'kind = ?' : '',
    ].filter(Boolean);
    const rows = this.db
      .prepare(
        `SELECT ${COLUMNS} FROM journal ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY work_date DESC, updated_at DESC`,
      )
      .all(...(options.kind ? [options.kind] : [])) as Row[];
    const start = this.apprenticeshipStart();
    const assigned = this.assignments();
    const none: Assigned = { categoryIds: [], tagIds: [] };
    const covers = new Map(
      (
        this.db.prepare(`SELECT journal_id, ${UEK_COVER_COLUMNS} FROM uek_work`).all() as (UekWork & {
          journal_id: string;
        })[]
      ).map((cover) => [cover.journal_id, cover]),
    );
    return rows.map((r) => this.toSummary(r, start, assigned.get(r.id) ?? none, covers));
  }

  get(id: string): JournalDetail {
    const r = this.row(id);
    return {
      ...this.toSummary(r, this.apprenticeshipStart()),
      createdAt: r.created_at,
      sections: JSON.parse(r.sections_json) as Sections,
    };
  }

  create(
    input: {
      title?: string;
      workDate?: string;
      template?: JournalTemplateId;
      sections?: Sections;
      uekSlot?: number;
    } = {},
  ): JournalDetail {
    const id = randomUUID();
    const ts = this.now().toISOString();
    const template = input.template ?? DEFAULT_JOURNAL_TEMPLATE;
    const isUek = input.uekSlot !== undefined;
    if (input.sections) validateSections(input.sections);
    transaction(this.db, () => {
      if (
        input.uekSlot !== undefined &&
        (input.uekSlot > readUekSettings(this.db).slots ||
          this.db.prepare('SELECT 1 FROM uek_work WHERE slot = ?').get(input.uekSlot))
      ) {
        throw new InvalidContentError('Dieser Platz ist nicht verfügbar.');
      }
      this.db
        .prepare(
          `INSERT INTO journal (id, title, template, work_date, status, learning_place, sections_json, created_at, updated_at, kind)
           VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.title ?? '',
          template,
          input.workDate ?? localIsoDate(this.now()),
          isUek ? 'uek' : 'betrieb',
          JSON.stringify(input.sections ?? newJournalSections(template)),
          ts,
          ts,
          isUek ? 'uek_arbeit' : 'lernbericht',
        );
      if (input.uekSlot !== undefined)
        this.db.prepare('INSERT INTO uek_work (journal_id, slot) VALUES (?, ?)').run(id, input.uekSlot);
      this.syncFts(id);
    });
    return this.get(id);
  }

  createUek(slot: number): JournalDetail {
    const sections = UEK_SECTIONS.map(({ id, heading, counted }) => ({
      id,
      heading,
      countForUek: counted,
      doc: EMPTY_DOCUMENT,
    }));
    return this.create({ uekSlot: slot, template: 'blank', sections });
  }

  updateMeta(id: string, meta: JournalMeta): JournalSummary {
    this.assertEditable(id);
    const isUek = this.row(id).kind === 'uek_arbeit';
    if (meta.uek && !isUek) throw new InvalidContentError('Das Titelblatt gehört zu einer üK-Arbeit.');
    transaction(this.db, () => {
      this.db
        .prepare(
          `UPDATE journal SET title = ?, work_date = ?, learning_place = ?, school_year_override = ?, updated_at = ?
           WHERE id = ?`,
        )
        .run(
          meta.title,
          meta.workDate,
          isUek ? 'uek' : meta.learningPlace,
          meta.schoolYearOverride,
          this.now().toISOString(),
          id,
        );
      if (meta.uek) {
        const { mainTopic, course, className, dueDate, school } = meta.uek;
        this.db
          .prepare(
            'UPDATE uek_work SET main_topic = ?, course = ?, class_name = ?, due_date = ?, school = ? WHERE journal_id = ?',
          )
          .run(mainTopic, course, className, dueDate, school, id);
      }
      this.syncFts(id);
    });
    return this.toSummary(this.row(id), this.apprenticeshipStart());
  }

  // Inhalt und Anordnung speichern – nur nach Prüfung gegen das Editor-Schema
  updateSections(id: string, sections: Sections): JournalSummary {
    this.assertEditable(id);
    validateSections(sections); // wirft InvalidContentError
    transaction(this.db, () => {
      // Nur Bilder dieses Journals; Legenden in die Tabelle media übernehmen
      this.media?.checkAndSyncCaptions(id, sections);
      this.db
        .prepare('UPDATE journal SET sections_json = ?, updated_at = ? WHERE id = ?')
        .run(JSON.stringify(sections), this.now().toISOString(), id);
      this.syncFts(id);
    });
    return this.toSummary(this.row(id), this.apprenticeshipStart());
  }

  assertEditable(id: string): void {
    const row = this.row(id);
    if (isJournalReadOnly({ status: row.status, completedAt: row.completed_at }))
      throw new InvalidContentError(
        row.kind === 'uek_arbeit'
          ? 'Diese üK-Arbeit ist als abgegeben markiert. Wähle «Wieder als Entwurf», um sie zu bearbeiten.'
          : JOURNAL_READ_ONLY_NOTICE,
      );
  }

  setStatus(id: string, status: JournalSummary['status']): JournalSummary {
    const current = this.row(id);
    const ts = this.now().toISOString();
    // Abschlussdatum: beim Abschliessen setzen, beim Zurück-zu-Entwurf löschen,
    // beim Archivieren behalten (ein archiviertes Journal kann abgeschlossen gewesen sein)
    const completedAt =
      status === 'completed'
        ? (current.completed_at ?? ts)
        : status === 'draft'
          ? null
          : current.completed_at;
    this.db
      .prepare('UPDATE journal SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?')
      .run(status, completedAt, ts, id);
    return this.toSummary(this.row(id), this.apprenticeshipStart());
  }

  // Kopie als neuer Entwurf mit Datum heute. Kategorien und Schlagwörter werden
  // übernommen, Verknüpfungen nicht (die beziehen sich auf das Original).
  duplicate(id: string): JournalDetail {
    const src = this.row(id);
    if (src.kind === 'uek_arbeit')
      throw new InvalidContentError('Lege eine weitere üK-Arbeit über einen freien Platz an.');
    const newId = randomUUID();
    const ts = this.now().toISOString();
    let copiedFiles: string[] = [];
    try {
      transaction(this.db, () => {
        this.db
          .prepare(
            `INSERT INTO journal (id, title, template, work_date, status, learning_place, school_year_override, sections_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'draft', ?, NULL, ?, ?, ?)`,
          )
          .run(
            newId,
            copyTitle(src.title),
            src.template,
            localIsoDate(this.now()),
            src.learning_place,
            src.sections_json,
            ts,
            ts,
          );
        this.db
          .prepare(
            'INSERT INTO journal_category (journal_id, category_id) SELECT ?, category_id FROM journal_category WHERE journal_id = ?',
          )
          .run(newId, id);
        this.db
          .prepare(
            'INSERT INTO journal_tag (journal_id, tag_id) SELECT ?, tag_id FROM journal_tag WHERE journal_id = ?',
          )
          .run(newId, id);
        // Bilder physisch mitkopieren (neue IDs) und Verweise im Inhalt ersetzen
        if (this.media) {
          const copy = this.media.copyForJournal(id, newId, src.sections_json);
          copiedFiles = copy.files;
          this.db.prepare('UPDATE journal SET sections_json = ? WHERE id = ?').run(copy.sectionsJson, newId);
        }
        this.syncFts(newId);
      });
    } catch (err) {
      // Transaktion zurückgerollt → kopierte Dateien wieder entfernen
      copiedFiles.forEach((f) => rmSync(f, { force: true }));
      throw err;
    }
    return this.get(newId);
  }

  // Endgültig löschen inkl. Zuordnungen und Verknüpfungen (Cascade), Links im
  // Text anderer Journale (AJ-10, der Text bleibt) und Bilddateien.
  delete(id: string): boolean {
    this.row(id);
    const media = this.db.prepare('SELECT relative_path FROM media WHERE journal_id = ?').all(id) as {
      relative_path: string;
    }[];
    transaction(this.db, () => {
      // Kein Link ins Leere: Verweise im Text anderer Journale entfernen und
      // deren Suchindex nachführen – alles oder nichts, in derselben Transaktion
      for (const changed of this.links?.removeTextLinksTo(id) ?? []) this.syncFts(changed);
      this.search.remove(id);
      this.db.prepare('DELETE FROM journal WHERE id = ?').run(id);
      // Schlagwörter, die nur dieses Journal hatte, verschwinden mit (AJ-09:
      // Schlagwörter ohne Journal gibt es nicht). Kategorien bleiben bestehen.
      this.db.prepare('DELETE FROM tag WHERE id NOT IN (SELECT tag_id FROM journal_tag)').run();
    });
    // Dateien erst NACH erfolgreichem Commit löschen – nie Daten ohne Datei
    // hinterlassen. Pfade stammen aus der DB und sind per CHECK auf media/ beschränkt.
    const mediaDir = path.resolve(this.projectDir(), 'media');
    for (const m of media) {
      const file = path.resolve(this.projectDir(), m.relative_path);
      if (file.startsWith(mediaDir + path.sep)) rmSync(file, { force: true });
    }
    return true;
  }
  // Neues Journal, an dem noch nichts geändert wurde (SPEC «Neues Journal»):
  // Es wird erst zum Entwurf, wenn Lernende etwas schreiben oder einstellen.
  // Bleibt es unberührt, verwirft die Oberfläche es beim Verlassen. Geprüft
  // wird hier, im Hauptprozess: nie ein Journal löschen, das jemand bearbeitet hat.
  // Ohne Text- oder Medieninhalte zu laden. Ein eben geöffnetes, unberührtes
  // Journal darf den Termin auch beim Beenden nicht nach hinten schieben.
  reminderBase(): number | null {
    const row = this.db
      .prepare(
        `SELECT MAX(MAX(j.updated_at,j.work_date || 'T12:00:00.000Z')) AS base FROM journal j
 WHERE j.kind='lernbericht' AND NOT (${this.untouchedSql()})`,
      )
      .get() as { base: string | null };
    return row.base ? Date.parse(row.base) : null;
  }
  private untouchedSql(alias = 'j'): string {
    return `${alias}.kind = 'lernbericht' AND ${alias}.status = 'draft' AND ${alias}.title = '' AND ${alias}.updated_at = ${alias}.created_at
      AND ${alias}.qv_selected = 0 AND ${alias}.completed_at IS NULL AND ${alias}.school_year_override IS NULL
      AND NOT EXISTS (SELECT 1 FROM journal_category c WHERE c.journal_id = ${alias}.id)
      AND NOT EXISTS (SELECT 1 FROM journal_tag t WHERE t.journal_id = ${alias}.id)
      AND NOT EXISTS (SELECT 1 FROM media m WHERE m.journal_id = ${alias}.id)
      AND NOT EXISTS (SELECT 1 FROM journal_link l
                      WHERE l.source_journal_id = ${alias}.id OR l.target_journal_id = ${alias}.id)`;
  }

  // Ein eben angelegtes, unberührtes Journal verwerfen. false = es wurde
  // inzwischen bearbeitet (oder gibt es nicht mehr) – dann bleibt es.
  discardIfUntouched(id: string): boolean {
    const row = this.db
      .prepare(`SELECT j.id FROM journal j WHERE j.id = ? AND ${this.untouchedSql()}`)
      .get(id);
    if (!row) return false;
    return this.delete(id);
  }

  // Beim Öffnen eines Projekts: unberührte, leere Journale entfernen, die nach
  // einem Absturz oder Stromausfall liegen geblieben sind. Zusätzlich zum
  // unberührten Zustand muss der Inhalt leer sein (nur Abschnitte ohne Text).
  purgeUntouched(): number {
    const rows = this.db
      .prepare(`SELECT j.id, j.sections_json FROM journal j WHERE ${this.untouchedSql()}`)
      .all() as { id: string; sections_json: string }[];
    let removed = 0;
    for (const r of rows) {
      if (!isBlankSectionsJson(r.sections_json)) continue;
      this.delete(r.id);
      removed++;
    }
    return removed;
  }
}

// Inhalt ohne Text, Bilder oder Bausteine? Nur Absätze, Überschriften und
// Listen ohne Text gelten als leer – alles andere (Bild, Tabelle, Hinweisbox,
// Zeichnung …) ist Inhalt.
const BLANK_CONTAINERS = new Set([
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'hardBreak',
]);
export function isBlankSectionsJson(json: string): boolean {
  let sections: unknown;
  try {
    sections = JSON.parse(json);
  } catch {
    return false;
  }
  if (!Array.isArray(sections)) return false;
  const blank = (node: unknown): boolean => {
    if (!node || typeof node !== 'object') return true;
    const n = node as { type?: unknown; text?: unknown; content?: unknown };
    if (n.type === 'text') return typeof n.text !== 'string' || n.text.trim() === '';
    if (typeof n.type !== 'string' || !BLANK_CONTAINERS.has(n.type)) return false;
    return !Array.isArray(n.content) || n.content.every(blank);
  };
  return sections.every((s) => blank((s as { doc?: unknown } | null)?.doc));
}

export function copyTitle(title: string): string {
  const t = title.trim();
  return t ? `Kopie von ${t}` : 'Kopie';
}
