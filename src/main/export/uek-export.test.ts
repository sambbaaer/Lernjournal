import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { DEFAULT_UEK_SETTINGS, UEK_SECTIONS } from '@shared/uek';
import { analyzeUek } from '@shared/uek-analysis';
import { openDatabase } from '../db/connection';
import { migrate, MIGRATIONS } from '../db/migrations';
import { createIpcDispatcher, type Handlers } from '../ipc-handler';
import { DB_FILE } from '../project/project-service';
import {
  createSampleProject,
  doc,
  HEAVY_TIMEOUT,
  newProjectService,
  paragraph,
  projectServices,
} from '../test-project';
import { createExportHandlers } from './export-handlers';
import { markBookmarkFor } from './docx-content';
import { ExportService } from './export-service';
import { withPdfPageNumbers } from './pdf-page-numbers';

let root: string;
const projects = newProjectService();
const fixture = projectServices(projects);
const service = new ExportService(
  () => projects.db,
  fixture.journals,
  fixture.media,
  async (data) => data,
);
const body = UEK_SECTIONS.find(({ role }) => role === 'body')!;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'lj-uek-'));
});
afterEach(() => {
  projects.close();
  rmSync(root, { force: true, recursive: true });
});

it(
  'migriert unveränderte Lernberichte aus Datenformat 9 und erhält QV-Vormerkungen',
  async () => {
    const dir = path.join(root, 'alt');
    mkdirSync(path.join(dir, 'media'), { recursive: true });
    const db = openDatabase(path.join(dir, DB_FILE));
    try {
      await migrate(db, { migrations: MIGRATIONS.filter(({ version }) => version <= 9) });
      db.exec(
        "INSERT INTO project (singleton, id, title, created_at, created_with_app_version) VALUES (1, '3ea67423-cf17-466d-aaf4-5354ec7ecbda', 'Alt', '2026-01-01', '0.4.1')",
      );
      db.prepare(
        `INSERT INTO journal (id, title, work_date, sections_json, created_at, updated_at, qv_selected)
      VALUES ('alt', 'Farbmessung', '2026-01-01', ?, '2026-01-01', '2026-01-01', 1)`,
      ).run('[]');
    } finally {
      db.close();
    }
    expect(await projects.open(dir)).toMatchObject({
      status: 'opened',
      project: { migratedFromVersion: 9, journalCount: 1 },
    });
    expect(fixture.journals.get('alt')).toMatchObject({
      kind: 'lernbericht',
      title: 'Farbmessung',
      qvSelected: true,
    });
  },
  HEAVY_TIMEOUT,
);

it(
  'schützt QV und Journal-Art, erhält belegte Plätze und findet üK-Arbeiten im Fachbuch',
  async () => {
    await createSampleProject(fixture, path.join(root, 'projekt'));
    const work = fixture.journals.createUek(3);
    expect(() => fixture.journals.createUek(3)).toThrow(/Platz/);
    expect(() => fixture.journals.setQvSelected(work.id, true)).toThrow(/QV-Abgabe/);
    const db = projects.db;
    expect(() => db.prepare('UPDATE journal SET qv_selected = 1 WHERE id = ?').run(work.id)).toThrow(/CHECK/);
    expect(() => db.prepare("UPDATE journal SET kind = 'lernbericht' WHERE id = ?").run(work.id)).toThrow(
      /unveränderlich/,
    );
    expect(() =>
      db.exec(`INSERT INTO journal (id,title,work_date,learning_place,sections_json,created_at,updated_at,kind,qv_selected)
    VALUES ('x','x','2026-01-01','uek','[]','2026-01-01','2026-01-01','uek_arbeit',1)`),
    ).toThrow(/CHECK/);
    fixture.journals.updateMeta(work.id, {
      title: 'Wasserführung',
      workDate: work.workDate,
      learningPlace: 'betrieb',
      schoolYearOverride: null,
    });
    fixture.journals.setStatus(work.id, 'completed');
    expect(() => fixture.journals.updateSections(work.id, work.sections)).toThrow(/abgegeben/);
    expect(fixture.search.search('Wasserführung', { includeArchived: false }).hits[0]?.id).toBe(work.id);
    projects.updateUekSettings({ ...DEFAULT_UEK_SETTINGS, slots: 1 });
    expect(fixture.journals.get(work.id)).toMatchObject({ learningPlace: 'uek', uek: { slot: 3 } });
    expect(fixture.journals.list({ includeArchived: true, kind: 'lernbericht' })).toHaveLength(3);
    expect(projects.info().journalCount).toBe(3);
  },
  HEAVY_TIMEOUT,
);

it('zählt Vorlagenüberschriften, Listen, Tabellen und Legenden gemäss Zählmodus', () => {
  const content = doc(
    { type: 'heading', content: [{ type: 'text', text: 'Öl' }] },
    { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph('a b')] }] },
    {
      type: 'table',
      content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [paragraph('c d')] }] }],
    },
    {
      type: 'figure',
      attrs: { caption: 'M ü', alt: 'Alternative', annotations: [{ type: 'text', text: 'Ausschliessen' }] },
    },
    { type: 'drawing', attrs: { caption: 'K', scene: { shapes: [{ text: 'Ausschliessen' }] } } },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'e' }, { type: 'hardBreak' }, { type: 'text', text: 'f' }],
    },
  );
  const result = analyzeUek([
    { id: body.id, heading: 'Hauptteil', doc: content },
    { id: UEK_SECTIONS[4].id, heading: 'Quellenverzeichnis', doc: doc(paragraph('Buch')) },
    { id: UEK_SECTIONS[5].id, heading: 'Anhang', countForUek: true, doc: doc() },
  ]);
  expect(result.total).toEqual({ withSpaces: 29, withoutSpaces: 26 });
  expect(result.sections.map(({ counted }) => counted)).toEqual([true, false, true]);
  expect(result.hasGraphic).toBe(true);
  expect(result.uncaptioned).toBe(0);
});

it(
  'exportiert Druck, anonymes Word und Fachbuch; verwirft fremde IDs im QV-Export',
  async () => {
    const { a, b } = await createSampleProject(fixture, path.join(root, 'projekt'));
    const work = fixture.journals.createUek(1);
    fixture.journals.updateMeta(work.id, {
      title: 'Walzen stellen',
      workDate: work.workDate,
      learningPlace: 'uek',
      schoolYearOverride: null,
      uek: {
        className: 'SFG 25',
        course: 'Offset',
        dueDate: '2027-01-18',
        mainTopic: 'Druckwerk',
        school: 'Schule für Gestaltung',
      },
    });
    const parts = [
      { type: 'text', text: 'Von Lea ' },
      { type: 'text', text: 'Muster', marks: [{ type: 'bold' }] },
    ];
    const markId = 'ab560249-a90a-45d0-96e4-db5a5fecbf9d';
    fixture.journals.updateSections(
      work.id,
      work.sections.map((section) =>
        section.id === body.id
          ? {
              ...section,
              doc: doc(
                {
                  type: 'heading',
                  attrs: { level: 2 },
                  content: [
                    {
                      type: 'text',
                      text: 'Justierung',
                      marks: [{ type: 'merkstelle', attrs: { id: markId, term: 'Walzenjustierung' } }],
                    },
                  ],
                },
                { type: 'paragraph', content: parts },
              ),
            }
          : section,
      ),
    );
    projects.updateUekSettings({ ...DEFAULT_UEK_SETTINGS, confirmation: 'Individueller Bestätigungstext' });
    let pdf = '';
    const print = async ({ html }: { html: string }) => {
      pdf = html;
      return Buffer.from('PDF-Test');
    };
    const word = path.join(root, 'digital.docx');
    const result = await service.exportUek(work.id, 'anonymous', 'docx', word, print);
    expect(result.summary).toMatch(/Zeichen/);
    const xml = unzipSync(readFileSync(word));
    const document = strFromU8(xml['word/document.xml']!);
    for (const bytes of Object.values(xml)) expect(strFromU8(bytes, true)).not.toContain('Lea Muster');
    expect(document).toContain('[Name entfernt]');
    expect(document).toContain('Individueller Bestätigungstext');
    expect(document).toContain('TOC');
    expect(document).toContain('Ort und Datum');
    expect(strFromU8(xml['word/styles.xml']!)).toContain('w:sz w:val="24"');
    const printedWord = path.join(root, 'druck.docx');
    expect(await service.exportUek(work.id, 'print', 'docx', printedWord, print)).toMatchObject({
      summary: result.summary,
    });
    const printedParts = unzipSync(readFileSync(printedWord));
    expect(strFromU8(printedParts['word/document.xml']!)).toContain('Verfasst von Lea Muster');
    expect(strFromU8(printedParts['docProps/core.xml']!)).toContain('Lea Muster');
    await service.exportUek(work.id, 'print', 'pdf', path.join(root, 'druck.pdf'), print);
    expect(pdf).toContain('Verfasst von Lea Muster');
    expect(pdf).toContain('Justierung');
    expect(pdf).toContain('data-page-for="uek-heading-');
    expect(pdf).not.toContain('class="toc-page" data-page-for="uek-section-7"');
    await service.exportUek(work.id, 'anonymous', 'pdf', path.join(root, 'anonym.pdf'), print);
    expect(pdf).not.toContain('Lea Muster');
    const [first, second] = fixture.taxonomy.list().categories;
    fixture.taxonomy.setJournalCategories(a, [first!.id, second!.id]);
    fixture.journals.setStatus(a, 'completed');
    await service.exportBook(
      { includeArchived: false, includeDrafts: false },
      'pdf',
      path.join(root, 'fachbuch.pdf'),
      print,
    );
    expect(pdf.match(new RegExp(`id="journal-${a}"`, 'g'))).toHaveLength(1);
    expect(pdf).toContain('üK-Arbeiten');
    expect(pdf).toContain('Schlagwörter');
    const markAnchor = markBookmarkFor(work.id, markId);
    expect(pdf).toContain(`id="${markAnchor}"`);
    expect(pdf).toContain(`href="#${markAnchor}"`);
    expect(pdf).not.toContain(`id="journal-${b}"`);
    const book = path.join(root, 'fachbuch.docx');
    await service.exportBook({ includeArchived: false, includeDrafts: false }, 'docx', book, print);
    const bookXml = strFromU8(unzipSync(readFileSync(book))['word/document.xml']!);
    expect(bookXml).toContain(`PAGEREF ${markAnchor}`);
    expect(bookXml).toContain(`w:name="${markAnchor}"`);
    fixture.journals.setQvSelected(a, true);
    const handlers = createExportHandlers({
      service,
      printPdf: print,
      chooseSavePath: async () => path.join(root, 'qv.pdf'),
      showInFolder: () => {},
    });
    const dispatch = createIpcDispatcher(handlers as unknown as Handlers, () => true);
    const call = await dispatch(
      'export:collectionPdf',
      { senderFrame: { url: 'app://lernjournal/index.html' } },
      { ids: [work.id, a, b], title: 'QV', mode: 'qv', noticeAccepted: true },
    );
    expect(call).toMatchObject({ ok: true });
    expect(pdf).toContain(`id="journal-${a}"`);
    expect(pdf).not.toContain(work.id);
    expect(pdf).not.toContain(b);
  },
  HEAVY_TIMEOUT,
);

it('setzt aus den Chromium-Sprungzielen die Seitenzahlen im Inhaltsverzeichnis', () => {
  const pdf = Buffer.from(`%PDF-1.4
10 0 obj
<</Type /Catalog /Pages 11 0 R /Dests 23 0 R>>
endobj
11 0 obj
<</Type /Pages /Kids [8 0 R 9 0 R]>>
endobj
9 0 obj
<</Type /Page>>
endobj
8 0 obj
<</Type /Page>>
endobj
23 0 obj
<</uek-heading-2 [9 0 R /XYZ 0 200 0]>>
endobj
%%EOF`);
  expect(withPdfPageNumbers('<span data-page-for="uek-heading-2">–</span>', pdf)).toBe(
    '<span data-page-for="uek-heading-2">2</span>',
  );
});
