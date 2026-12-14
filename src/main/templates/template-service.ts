// Eigene Journalvorlagen (Liste, Speichern, Löschen), Standardvorlage und der
// Vorschlag «immer gleich angepasst → als Vorlage speichern».
import { randomUUID } from 'node:crypto';
import {
  CUSTOM_TEMPLATES_MAX,
  CustomTemplateInputSchema,
  TemplateSectionsSchema,
  findTemplateSuggestion,
  isBuiltinTemplate,
  journalSectionsFromTemplate,
  type CustomTemplate,
  type CustomTemplateInput,
  type JournalShape,
  type TemplateOverview,
  type TemplateRef,
  type TemplateSection,
} from '@shared/custom-templates';
import { validateSections } from '@shared/editor-schema';
import { DEFAULT_JOURNAL_TEMPLATE, JournalId, type JournalTemplateId, type Sections } from '@shared/journal';
import { transaction, type Db } from '../db/connection';

type Row = {
  id: string;
  name: string;
  description: string;
  base_template: JournalTemplateId;
  sections_json: string;
  created_at: string;
  updated_at: string;
};

export class TemplateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TemplateError';
  }
}

// Vorlagenabschnitte nach denselben Regeln prüfen wie Journal-Inhalte
export function validateTemplateSections(sections: readonly TemplateSection[]): void {
  validateSections(
    sections.map((s, i) => ({ id: `abschnitt-${i + 1}` as 'auftrag', heading: s.heading, doc: s.doc })),
  );
}

export class TemplateService {
  constructor(
    private readonly getDb: () => Db,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private get db() {
    return this.getDb();
  }

  private toTemplate(r: Row): CustomTemplate {
    return {
      id: r.id,
      name: r.name,
      description: r.description,
      baseTemplate: r.base_template,
      sections: JSON.parse(r.sections_json) as TemplateSection[],
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  list(): CustomTemplate[] {
    const rows = this.db
      .prepare('SELECT * FROM journal_template ORDER BY name COLLATE NOCASE')
      .all() as unknown as Row[];
    return rows.map((r) => this.toTemplate(r));
  }

  get(id: string): CustomTemplate | null {
    const r = this.db.prepare('SELECT * FROM journal_template WHERE id = ?').get(id) as Row | undefined;
    return r ? this.toTemplate(r) : null;
  }

  defaultTemplate(): TemplateRef {
    const r = this.db.prepare('SELECT default_template FROM project').get() as
      { default_template: string | null } | undefined;
    const ref = r?.default_template ?? null;
    if (ref && (isBuiltinTemplate(ref) || this.get(ref))) return ref;
    return DEFAULT_JOURNAL_TEMPLATE;
  }

  setDefault(ref: TemplateRef): TemplateRef {
    if (!isBuiltinTemplate(ref) && !this.get(ref))
      throw new TemplateError('Diese Vorlage gibt es nicht mehr.');
    this.db
      .prepare('UPDATE project SET default_template = ?')
      .run(ref === DEFAULT_JOURNAL_TEMPLATE ? null : ref);
    return ref;
  }

  private dismissed(): string[] {
    const r = this.db.prepare('SELECT dismissed_template_suggestions AS d FROM project').get() as
      { d: string } | undefined;
    try {
      const parsed: unknown = JSON.parse(r?.d ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  dismissSuggestion(signature: string): void {
    const list = [...new Set([...this.dismissed(), signature])].slice(-100);
    this.db.prepare('UPDATE project SET dismissed_template_suggestions = ?').run(JSON.stringify(list));
  }

  suggestion() {
    const rows = this.db
      .prepare(
        "SELECT template, sections_json, created_at FROM journal WHERE status <> 'archived' AND kind = 'lernbericht'",
      )
      .all() as { template: JournalTemplateId; sections_json: string; created_at: string }[];
    const journals: JournalShape[] = [];
    for (const r of rows) {
      try {
        const sections = JSON.parse(r.sections_json) as Sections;
        journals.push({
          template: r.template,
          headings: sections.map((s) => s.heading),
          createdAt: r.created_at,
        });
      } catch {
        // Unlesbare Zeile: zählt einfach nicht mit
      }
    }
    return findTemplateSuggestion(journals, this.list(), this.dismissed());
  }

  overview(): TemplateOverview {
    return { custom: this.list(), defaultTemplate: this.defaultTemplate(), suggestion: this.suggestion() };
  }

  save(input: CustomTemplateInput & { id?: string }): CustomTemplate {
    const data = CustomTemplateInputSchema.parse({
      name: input.name,
      description: input.description,
      baseTemplate: input.baseTemplate,
      sections: input.sections,
    });
    validateTemplateSections(data.sections);
    const clash = this.db
      .prepare('SELECT id FROM journal_template WHERE name = ? COLLATE NOCASE')
      .get(data.name) as { id: string } | undefined;
    if (clash && clash.id !== input.id)
      throw new TemplateError(`Es gibt schon eine Vorlage mit dem Namen «${data.name}».`);
    const ts = this.now().toISOString();
    const json = JSON.stringify(data.sections);
    if (input.id) {
      if (!this.get(input.id)) throw new TemplateError('Diese Vorlage gibt es nicht mehr.');
      this.db
        .prepare(
          'UPDATE journal_template SET name = ?, description = ?, base_template = ?, sections_json = ?, updated_at = ? WHERE id = ?',
        )
        .run(data.name, data.description, data.baseTemplate, json, ts, input.id);
      return this.get(input.id)!;
    }
    const count = (this.db.prepare('SELECT count(*) AS n FROM journal_template').get() as { n: number }).n;
    if (count >= CUSTOM_TEMPLATES_MAX)
      throw new TemplateError(`Höchstens ${CUSTOM_TEMPLATES_MAX} eigene Vorlagen möglich.`);
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO journal_template (id, name, description, base_template, sections_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, data.name, data.description, data.baseTemplate, json, ts, ts);
    return this.get(id)!;
  }

  delete(id: string): boolean {
    let deleted = false;
    transaction(this.db, () => {
      deleted = this.db.prepare('DELETE FROM journal_template WHERE id = ?').run(id).changes > 0;
      this.db.prepare('UPDATE project SET default_template = NULL WHERE default_template = ?').run(id);
    });
    return deleted;
  }

  // Startinhalt für ein neues Journal: Vorlage oder Standardvorlage
  resolve(ref?: TemplateRef): { template: JournalTemplateId; sections?: Sections } {
    const target = ref ?? this.defaultTemplate();
    if (isBuiltinTemplate(target)) return { template: target };
    const custom = this.get(target);
    if (!custom) throw new TemplateError('Diese Vorlage gibt es nicht mehr.');
    return {
      template: custom.baseTemplate,
      sections: journalSectionsFromTemplate(custom.sections, randomUUID),
    };
  }
}

// Für die Archiv-Prüfung: Zeilen einer fremden Datenbank lesen und prüfen
export function checkTemplateRows(db: Db): void {
  const rows = db.prepare('SELECT id, sections_json FROM journal_template').all() as {
    id: string;
    sections_json: string;
  }[];
  for (const r of rows) {
    if (!JournalId.safeParse(r.id).success) throw new TemplateError('Ungültige Vorlagen-ID');
    validateTemplateSections(TemplateSectionsSchema.parse(JSON.parse(r.sections_json)));
  }
}
