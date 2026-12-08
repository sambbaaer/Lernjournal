// Eigene Vorlagen, Standardvorlage und Vorschlag – auf einer echten Projektdatenbank.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  findTemplateSuggestion,
  sectionsForHeadings,
  SUGGESTION_MIN_JOURNALS,
  templateSectionsFromJournal,
} from '@shared/custom-templates';
import { EMPTY_DOCUMENT } from '@shared/journal';
import { JournalService } from '../journal/journal-service';
import { ProjectService } from '../project/project-service';
import { TemplateError, TemplateService } from './template-service';

let root: string;
let projects: ProjectService;
let journals: JournalService;
let templates: TemplateService;

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), 'lj-t-'));
  projects = new ProjectService({
    appVersion: '0.1.0',
    env: {},
    lockEnv: { pid: 1, hostname: 'PC', isProcessAlive: () => true, now: () => new Date() },
  });
  await projects.create({
    dir: path.join(root, 'p'),
    title: 'P',
    profile: {
      displayName: 'Lea',
      company: null,
      apprenticeshipStart: '2025-08-04',
      specialization: 'print',
    },
    seedCategories: false,
  });
  journals = new JournalService(
    () => projects.db,
    () => projects.dir,
  );
  templates = new TemplateService(() => projects.db);
});
afterEach(() => {
  projects.close();
  rmSync(root, { recursive: true, force: true });
});

const twoSections = [
  { heading: 'Auftrag', doc: EMPTY_DOCUMENT },
  { heading: 'Was ich gelernt habe', doc: EMPTY_DOCUMENT },
];

describe('Eigene Vorlagen', () => {
  it('speichert, listet, bearbeitet und löscht', () => {
    const t = templates.save({
      name: 'Kurzbericht',
      description: 'kurz',
      baseTemplate: 'report',
      sections: twoSections,
    });
    expect(templates.list().map((x) => x.name)).toEqual(['Kurzbericht']);
    const edited = templates.save({ ...t, id: t.id, name: 'Kurz', sections: twoSections.slice(0, 1) });
    expect(edited.sections).toHaveLength(1);
    expect(templates.delete(t.id)).toBe(true);
    expect(templates.list()).toEqual([]);
  });

  it('lehnt doppelte Namen und ungültige Inhalte ab', () => {
    templates.save({ name: 'A', description: '', baseTemplate: 'blank', sections: twoSections });
    expect(() =>
      templates.save({ name: 'a', description: '', baseTemplate: 'blank', sections: twoSections }),
    ).toThrow(TemplateError);
    expect(() =>
      templates.save({
        name: 'B',
        description: '',
        baseTemplate: 'blank',
        sections: [{ heading: null, doc: { type: 'doc', content: [{ type: 'script' }] } }],
      }),
    ).toThrow();
  });

  it('Standardvorlage: neue Journale starten damit, Löschen setzt zurück', () => {
    expect(templates.defaultTemplate()).toBe('report');
    templates.setDefault('workflow');
    expect(journals.create(templates.resolve()).template).toBe('workflow');

    const t = templates.save({
      name: 'Kurz',
      description: '',
      baseTemplate: 'machine',
      sections: twoSections,
    });
    templates.setDefault(t.id);
    const j = journals.create(templates.resolve());
    expect(j.template).toBe('machine');
    expect(j.sections.map((s) => s.heading)).toEqual(['Auftrag', 'Was ich gelernt habe']);

    templates.delete(t.id);
    expect(templates.defaultTemplate()).toBe('report');
    expect(() => templates.setDefault(t.id)).toThrow(TemplateError);
  });

  it('schlägt eine Vorlage vor, wenn Journale mehrfach gleich angepasst werden', () => {
    const adapt = () => {
      const j = journals.create();
      // «Reflexion» gelöscht, «Durchführung» umbenannt
      journals.updateSections(j.id, [
        { ...j.sections[0]! },
        { ...j.sections[1]!, heading: 'Arbeitsschritte im Detail' },
      ]);
    };
    for (let i = 0; i < SUGGESTION_MIN_JOURNALS - 1; i++) adapt();
    journals.create(); // unverändert: zählt nicht
    expect(templates.suggestion()).toBeNull();
    adapt();
    const s = templates.suggestion();
    expect(s).toMatchObject({
      headings: ['Auftrag / Ausgangslage', 'Arbeitsschritte im Detail'],
      baseTemplate: 'report',
      journalCount: SUGGESTION_MIN_JOURNALS,
    });

    // Als Vorlage gespeichert → kein Vorschlag mehr
    const t = templates.save({
      name: 'Angepasst',
      description: '',
      baseTemplate: 'report',
      sections: sectionsForHeadings('report', s!.headings),
    });
    expect(templates.suggestion()).toBeNull();
    // Ausgeblendet bleibt ausgeblendet, auch ohne Vorlage
    templates.delete(t.id);
    expect(templates.suggestion()).not.toBeNull();
    templates.dismissSuggestion(s!.signature);
    expect(templates.suggestion()).toBeNull();
  });
});

describe('Vorschlagslogik', () => {
  const shape = (headings: (string | null)[], createdAt: string) => ({
    template: 'report' as const,
    headings,
    createdAt,
  });

  it('ignoriert Gross-/Kleinschreibung und Leerraum, aber nicht die Reihenfolge', () => {
    const s = findTemplateSuggestion(
      [shape(['A', 'B'], '1'), shape(['a ', 'b'], '2'), shape(['A', '  B'], '3'), shape(['B', 'A'], '4')],
      [],
      [],
    );
    expect(s?.journalCount).toBe(3);
  });

  it('übernimmt Startinhalt der Basis-Vorlage, Bilder nie', () => {
    const sections = sectionsForHeadings('machine', ['Kennwerte', 'Neu']);
    expect(JSON.stringify(sections[0]!.doc)).toContain('table');
    expect(sections[1]!.doc).toEqual(EMPTY_DOCUMENT);
    const fromJournal = templateSectionsFromJournal(
      [
        {
          id: 'auftrag',
          heading: 'X',
          doc: { type: 'doc', content: [{ type: 'figure', attrs: { mediaId: 'm' } }, { type: 'paragraph' }] },
        },
      ],
      true,
    );
    expect(JSON.stringify(fromJournal)).not.toContain('figure');
  });
});
