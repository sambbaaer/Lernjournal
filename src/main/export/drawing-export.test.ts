// Zeichnungen im Word- und PDF-Export
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { emptyScene, printPreset } from '@shared/drawing';
import { withSectionDocument } from '@shared/journal';
import { JournalService } from '../journal/journal-service';
import { MediaService } from '../media/media-service';
import { ProjectService } from '../project/project-service';
import { ExportService } from './export-service';
import { buildPdfDocument } from './pdf-document';
import { projectSections } from '../search/projection';

const PNG = new Uint8Array(readFileSync(path.resolve('e2e/fixtures', 'screenshot.png')));

let root: string;
let projects: ProjectService;
let journals: JournalService;
let media: MediaService;

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), 'lj-d-'));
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
      apprenticeshipStart: '2024-08-01',
      specialization: 'print',
    },
    seedCategories: false,
  });
  media = new MediaService(
    () => projects.db,
    () => projects.dir,
  );
  journals = new JournalService(
    () => projects.db,
    () => projects.dir,
    () => new Date(),
    media,
  );
});
afterEach(() => {
  projects.close();
  rmSync(root, { recursive: true, force: true });
});

function journalWithDrawing() {
  const j = journals.create();
  const scene = { ...emptyScene(500), shapes: printPreset('offset-unit', 20, 20) };
  journals.updateSections(
    j.id,
    withSectionDocument(j.sections, 'durchfuehrung', {
      type: 'doc',
      content: [{ type: 'drawing', attrs: { scene, caption: 'Offset-Druckwerk' } }],
    }),
  );
  return journals.get(j.id);
}

describe('Zeichnungen im Export', () => {
  it('Word: als PNG mit Legende «Abbildung 1»', async () => {
    const svgs: string[] = [];
    const service = new ExportService(
      () => projects.db,
      journals,
      media,
      async () => PNG,
      () => new Date(),
      null,
      async (svg) => {
        svgs.push(svg);
        return PNG;
      },
    );
    const j = journalWithDrawing();
    const { data, warnings } = await service.journalDocx(j.id);
    expect(warnings).toEqual([]);
    expect(svgs).toHaveLength(1);
    expect(svgs[0]).toContain('<svg');
    const xml = strFromU8(unzipSync(data)['word/document.xml']!);
    expect(xml.match(/<w:drawing>/g)?.length).toBe(1);
    expect(xml).toContain('Offset-Druckwerk');
  });

  it('Word ohne Umwandlung: Platzhalter und Hinweis statt Abbruch', async () => {
    const service = new ExportService(
      () => projects.db,
      journals,
      media,
      async () => PNG,
    );
    const j = journalWithDrawing();
    const { data, warnings } = await service.journalDocx(j.id);
    expect(warnings.join(' ')).toContain('Zeichnung');
    expect(strFromU8(unzipSync(data)['word/document.xml']!)).toContain('[Zeichnung fehlt]');
  });

  it('PDF: als Vektor (SVG) eingebettet', () => {
    const j = journalWithDrawing();
    const { document } = buildPdfDocument({
      journals: [{ ...j, categories: [], tags: [] } as never],
      author: { displayName: 'Lea', company: null },
      images: new Map(),
      linkTitles: new Map(),
    } as never);
    expect(document.html).toContain('<svg');
    expect(document.html).toContain('Abbildung 1: Offset-Druckwerk');
  });

  it('Suche: Legende und Beschriftungen der Zeichnung', () => {
    const { captions } = projectSections(journalWithDrawing().sections);
    expect(captions).toContain('Offset-Druckwerk');
    expect(captions).toContain('Plattenzylinder');
  });
});
