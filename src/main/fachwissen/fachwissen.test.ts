// Fachbegriff-Erkennung im Hauptprozess (ADR 0014) und neue, unberührte
// Journale (werden erst durch eine Änderung zum Entwurf)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JournalService, isBlankSectionsJson } from '../journal/journal-service';
import { doc, newProjectService, paragraph, projectServices, type ProjectServices } from '../test-project';
import { FachwissenService } from './fachwissen-service';

describe('Fachbegriffe und neue Journale', () => {
  let dir: string;
  let s: ProjectServices;
  let journals: JournalService;
  let tick = 0;

  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), 'lj-fach-'));
    s = projectServices(newProjectService());
    await s.projects.create({
      dir: path.join(dir, 'p'),
      title: 'Test',
      profile: { displayName: 'Lea', company: null, apprenticeshipStart: null, specialization: 'print' },
      seedCategories: false,
    });
    // Eigene Uhr: jede Änderung bekommt eine neue Zeit
    journals = new JournalService(
      () => s.projects.db,
      () => s.projects.dir,
      () => new Date(Date.UTC(2026, 0, 1, 8, 0, 0, tick++)),
      s.media,
      s.links,
      s.search,
    );
  });

  afterEach(() => {
    s.projects.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('erkennt Fachbegriffe in Titel und Text und merkt sich Ergebnisse', () => {
    const a = journals.create({ title: 'Plattenwechsel' });
    journals.updateSections(a.id, [
      { id: 'x', heading: null, doc: doc(paragraph('Das Gummituch gewechselt, danach Passer geprüft.')) },
    ]);
    journals.create({
      title: 'Ohne Fachwort',
      sections: [{ id: 'y', heading: null, doc: doc(paragraph('Hallo')) }],
    });
    const service = new FachwissenService(() => s.projects.db);
    const first = service.scan();
    expect(first.journals).toEqual([{ id: a.id, terms: ['gummituch', 'passer', 'druckplatte'] }]);
    journals.updateSections(a.id, [{ id: 'x', heading: null, doc: doc(paragraph('Nur noch Makulatur.')) }]);
    expect(service.scan().journals).toEqual([{ id: a.id, terms: ['makulatur', 'druckplatte'] }]);
  });

  it('unberührtes neues Journal wird verworfen, bearbeitetes bleibt', () => {
    const untouched = journals.create();
    const edited = journals.create();
    journals.updateMeta(edited.id, { ...edited, title: 'Etwas' });
    const marked = journals.create();
    journals.setQvSelected(marked.id, true);
    expect(journals.discardIfUntouched(untouched.id)).toBe(true);
    expect(journals.discardIfUntouched(edited.id)).toBe(false);
    expect(journals.discardIfUntouched(marked.id)).toBe(false);
    expect(
      journals
        .list({ includeArchived: true })
        .map((j) => j.id)
        .sort(),
    ).toEqual([edited.id, marked.id].sort());
  });

  it('beim Öffnen: nur leere, unberührte Journale aufräumen', () => {
    journals.create();
    const withText = journals.create({
      sections: [{ id: 'v', heading: 'Vorlage', doc: doc(paragraph('Vorgegebener Text')) }],
    });
    const titled = journals.create({ title: 'Mit Titel' });
    expect(journals.purgeUntouched()).toBe(1);
    expect(
      journals
        .list({ includeArchived: true })
        .map((j) => j.id)
        .sort(),
    ).toEqual([withText.id, titled.id].sort());
  });

  it('leerer Inhalt: nur Absätze und Überschriften ohne Text', () => {
    expect(isBlankSectionsJson(JSON.stringify([{ doc: doc({ type: 'paragraph' }) }]))).toBe(true);
    expect(isBlankSectionsJson(JSON.stringify([{ doc: doc(paragraph('  ')) }]))).toBe(true);
    expect(isBlankSectionsJson(JSON.stringify([{ doc: doc(paragraph('x')) }]))).toBe(false);
    expect(isBlankSectionsJson(JSON.stringify([{ doc: doc({ type: 'table' }) }]))).toBe(false);
    expect(isBlankSectionsJson('kaputt')).toBe(false);
  });
});
