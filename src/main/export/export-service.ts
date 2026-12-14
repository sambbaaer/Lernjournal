// Exportdienst (AJ-12, AJ-13): liest Journale aus der Projektdatenbank, lädt
// ihre Bilder, baut das Word-Dokument (ein Journal oder eine Sammlung) und
// schreibt die Datei sicher.
//
// Kennt kein Electron (testbar mit Vitest). Der Speichern-Dialog und die
// Umwandlung von WebP-Bildern werden von aussen hineingereicht (index.ts).
//
// DOCX ist ein Einweg-Export (SPEC): Die Datei wird geschrieben und danach
// nie wieder gelesen oder mit dem Journal abgeglichen.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { annotatedMediaKey } from '@shared/annotation-key';
import { annotationSvg, parseAnnotations } from '@shared/annotations';
import { journalLinkTargets } from '@shared/links';
import type { Profile } from '@shared/ipc';
import type { BookOptions, ExportFormat } from '@shared/export';
import type { UekVariant } from '@shared/uek';
import { formatUekNumber, uekExtent, uekHints } from '@shared/uek-analysis';
import { readUekSettings } from '../journal/uek-data';
import { FachwissenService } from '../fachwissen/fachwissen-service';
import { MerkstellenService } from '../merkstellen/merkstellen-service';
import { bookChapters, bookRegister } from './book-export';
import { buildUekDocx, makeUekDocument, redactUekNode, withoutProfileName } from './uek-document';
import { computeSchoolYear, localIsoDate } from '@shared/school-year';
import type { Db } from '../db/connection';
import { writeAtomically } from '../fs-atomic';
import { JournalNotFoundError, type JournalService } from '../journal/journal-service';
import { sniffImage } from '../media/image-info';
import { referencedMediaIds, type MediaService } from '../media/media-service';
import type { DocxImage, TiptapNode } from './docx-content';
import { referencedDrawings } from './drawing-export';
import { drawingToSvg } from '@shared/drawing';
import { buildCollectionDocument, collectionTitle } from './docx-collection';
import { buildJournalDocument, packDocx, type DocxDesign } from './docx-document';
import { displayTitle, type ExportAuthor, type ExportJournal } from './docx-journal';
import { buildPdfDocument, type PdfDocument } from './pdf-document';

export class ExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExportError'; // Meldung geht unverändert an die Oberfläche (ipc-handler.ts)
  }
}

// Wandelt ein Bild (WebP) in PNG um. In der App: verborgenes, gesichertes
// Chromium-Fenster (image-convert.ts); in Tests: Attrappe.
export type ImageConverter = (data: Uint8Array) => Promise<Uint8Array>;
// Rechnet Foto + Beschriftung (SVG) zu einem Bild zusammen (AJ-32, für Word).
// In der App: verborgenes Fenster (image-convert.ts); in Tests: Attrappe.
export type ImageAnnotator = (image: DocxImage, svg: string) => Promise<Uint8Array>;
// Rastert ein SVG (Zeichnung) für Word als PNG; Breite/Höhe = logische Grösse
export type SvgRasterizer = (svg: string, width: number, height: number) => Promise<Uint8Array>;
export type PdfPrinter = (document: PdfDocument) => Promise<Uint8Array>;

// Vorschlag für den Dateinamen: «2026-03-14 Farbmessung am Druckbogen.docx».
// Datum vorne, damit Exporte im Explorer chronologisch stehen. Zeichen, die
// Windows in Dateinamen verbietet, fallen weg; reservierte Namen (CON, NUL …)
// und Punkte/Leerzeichen am Ende ebenso.
export function suggestFileName(title: string, workDate: string, format: ExportFormat = 'docx'): string {
  return `${workDate} ${safeFileName(displayTitle(title), 'Journal')}.${format}`;
}

// Text als Teil eines Windows-Dateinamens (auch für Ordnernamen, z. B. beim
// Import eines .ajournal, AJ-14): verbotene Zeichen und Steuerzeichen → Leerzeichen,
// höchstens 80 Zeichen, keine Punkte/Leerzeichen am Ende, reservierte Namen mit «_».
export function safeFileName(text: string, fallback: string): string {
  const clean = text
    // eslint-disable-next-line no-control-regex -- Steuerzeichen bewusst entfernen
    .replace(/[\u0000-\u001f<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '');
  const name = clean || fallback;
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name) ? `_${name}` : name;
}

export function withExportExtension(file: string, format: ExportFormat = 'docx'): string {
  return file.toLowerCase().endsWith(`.${format}`) ? file : `${file}.${format}`;
}

// Atomar schreiben: erst vollständig in eine Temp-Datei im Zielordner, dann
// umbenennen. So entsteht nie eine halbe Word-Datei, und eine bestehende Datei
// (Überschreiben hat der Dialog bestätigt) bleibt bei einem Fehler unverändert.
export async function writeFileAtomic(file: string, data: Uint8Array): Promise<void> {
  try {
    await writeAtomically(file, (tmp) => writeFile(tmp, data, { flush: true }));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    // Windows sperrt Dateien, die in Word geöffnet sind
    if (code === 'EBUSY' || code === 'EPERM' || code === 'EACCES') {
      throw new ExportError(
        `«${path.basename(file)}» konnte nicht gespeichert werden. Ist die Datei noch geöffnet? Schliesse sie oder wähle einen anderen Namen.`,
      );
    }
    if (code === 'ENOENT' || code === 'ENOSPC' || code === 'EROFS') {
      throw new ExportError(
        'Die Datei konnte nicht gespeichert werden. Ist der Ordner (z. B. USB-Stick) noch erreichbar und genug Platz frei?',
      );
    }
    throw err;
  }
}

export class ExportService {
  constructor(
    private readonly getDb: () => Db,
    private readonly journals: JournalService,
    private readonly media: MediaService,
    private readonly convertToPng: ImageConverter,
    // Uhr für das Exportdatum (Titelseite, Dateiname des Sammel-DOCX); im Test fest
    private readonly now: () => Date = () => new Date(),
    // Beschriftete Bilder für Word zusammenrechnen; ohne: Originalfoto
    private readonly annotate: ImageAnnotator | null = null,
    // Zeichnungen für Word rastern (fehlt er, erscheint «[Zeichnung fehlt]»)
    private readonly rasterizeSvg?: SvgRasterizer,
  ) {}

  private get db() {
    return this.getDb();
  }

  author(): ExportAuthor {
    const r = this.db.prepare('SELECT display_name, company FROM profile').get() as
      { display_name: string; company: string | null } | undefined;
    return { displayName: r?.display_name ?? '', company: r?.company ?? null };
  }

  private specialization(): Profile['specialization'] | null {
    const r = this.db.prepare('SELECT specialization FROM profile').get() as
      { specialization: Profile['specialization'] } | undefined;
    return r?.specialization ?? null;
  }

  // Journal so aufbereitet, wie es im Dokument erscheint (Namen statt IDs)
  loadJournal(id: string): ExportJournal {
    let j;
    try {
      j = this.journals.get(id);
    } catch (err) {
      // z. B. in der Zwischenzeit gelöscht: verständliche Meldung statt «Interner Fehler»
      if (err instanceof JournalNotFoundError) {
        throw new ExportError('Ein ausgewähltes Journal gibt es nicht mehr. Bitte die Auswahl prüfen.');
      }
      throw err;
    }
    const names = (sql: string) => (this.db.prepare(sql).all(id) as { name: string }[]).map((r) => r.name);
    const start = this.db.prepare('SELECT apprenticeship_start AS s FROM profile').get() as
      { s: string | null } | undefined;
    // Semester nur, wenn das Lehrjahr berechnet ist (bei manueller Angabe unbekannt)
    const computed = j.schoolYearOverride === null ? computeSchoolYear(start?.s ?? null, j.workDate) : null;
    return {
      id: j.id,
      kind: j.kind,
      title: j.title,
      workDate: j.workDate,
      schoolYear: j.schoolYear,
      semester: computed?.semester ?? null,
      learningPlace: j.learningPlace,
      categories: names(
        `SELECT c.name FROM journal_category x JOIN category c ON c.id = x.category_id
         WHERE x.journal_id = ? ORDER BY c.sort_order, c.name COLLATE NOCASE`,
      ),
      tags: names(
        `SELECT t.name FROM journal_tag x JOIN tag t ON t.id = x.tag_id
         WHERE x.journal_id = ? ORDER BY t.name COLLATE NOCASE`,
      ),
      sections: j.sections.map((section) => ({ ...section, doc: section.doc as unknown as TiptapNode })),
    };
  }

  // Titel aller Journale, auf die im Text verlinkt wird
  linkTitles(journal: ExportJournal): Map<string, string> {
    const titles = new Map<string, string>();
    const get = this.db.prepare('SELECT title FROM journal WHERE id = ?');
    for (const target of journalLinkTargets(journal.sections)) {
      const r = get.get(target) as { title: string } | undefined;
      if (r) titles.set(target, displayTitle(r.title));
    }
    return titles;
  }

  // Bilder laden: nur über die Datenbank aufgelöste Dateien in media/, Format
  // aus den Bytes geprüft. WebP (kann Word nicht sicher anzeigen) → PNG.
  // Fehlt eine Datei oder schlägt die Umwandlung fehl, fehlt nur dieses Bild
  // (Platzhalter + Hinweis im Dokument) – der Export bricht nicht ab.
  async loadImages(journal: ExportJournal, withAnnotated = true): Promise<Map<string, DocxImage>> {
    const out = await this.loadPlainImages(journal);
    // Beschriftete Bilder (AJ-32) für Word: Foto + Formen als ein Bild unter
    // eigenem Schlüssel. Das PDF legt die Formen selbst als SVG darüber.
    if (withAnnotated && this.annotate) {
      for (const fig of annotatedFigures(journal.sections)) {
        const base = out.get(fig.mediaId);
        const key = annotatedMediaKey(fig.mediaId, fig.annotations);
        if (!base || !key || out.has(key)) continue;
        try {
          const data = await this.annotate(
            base,
            annotationSvg(parseAnnotations(fig.annotations), base.widthPx, base.heightPx),
          );
          const info = sniffImage(data);
          if (!info || info.mime === 'image/webp') continue;
          out.set(key, {
            data,
            type: info.mime === 'image/png' ? 'png' : 'jpg',
            widthPx: info.width,
            heightPx: info.height,
          });
        } catch (err) {
          // Dann eben das Originalfoto ohne Beschriftung (Export bricht nicht ab)
          console.error('[export] Bildbeschriftung nicht übernommen:', err);
        }
      }
    }
    return out;
  }

  private async loadPlainImages(journal: ExportJournal): Promise<Map<string, DocxImage>> {
    const out = new Map<string, DocxImage>();
    const ids = referencedMediaIds(journal.sections);
    for (const id of ids) {
      const found = this.media.resolve(id);
      if (!found) continue;
      let data: Uint8Array;
      try {
        data = new Uint8Array(await readFile(found.file));
      } catch {
        continue;
      }
      let info = sniffImage(data);
      if (info?.mime === 'image/webp') {
        try {
          data = await this.convertToPng(data);
          info = sniffImage(data);
        } catch (err) {
          console.error('[export] WebP-Umwandlung fehlgeschlagen:', err);
          continue;
        }
      }
      if (!info || info.mime === 'image/webp') continue;
      out.set(id, {
        data,
        type: info.mime === 'image/png' ? 'png' : 'jpg',
        widthPx: info.width,
        heightPx: info.height,
      });
    }
    // Zeichnungen: als Vektor beschrieben, für Word als PNG in doppelter Auflösung
    for (const [key, scene] of referencedDrawings(journal.sections)) {
      if (!this.rasterizeSvg) continue;
      try {
        const png = await this.rasterizeSvg(drawingToSvg(scene), scene.w, scene.h);
        if (sniffImage(png)?.mime !== 'image/png') continue;
        out.set(key, { data: png, type: 'png', widthPx: scene.w, heightPx: scene.h });
      } catch (err) {
        console.error('[export] Zeichnung konnte nicht gerastert werden:', err);
      }
    }
    return out;
  }

  // Einzel-DOCX als Bytes + Hinweise
  async journalDocx(id: string, design?: DocxDesign): Promise<{ data: Uint8Array; warnings: string[] }> {
    const journal = this.loadJournal(id);
    const images = await this.loadImages(journal);
    const { doc, warnings } = buildJournalDocument({
      journal,
      author: this.author(),
      media: (mediaId) => images.get(mediaId),
      linkTitles: this.linkTitles(journal),
      design,
    });
    return { data: await packDocx(doc), warnings };
  }

  // --- Sammel-DOCX (AJ-13) --------------------------------------------------

  // Vor dem Speichern-Dialog prüfen, ob es alle Journale noch gibt – sonst
  // würde erst nach der Wahl des Speicherorts ein Fehler erscheinen.
  assertJournalsExist(ids: readonly string[]): void {
    const has = this.db.prepare('SELECT 1 FROM journal WHERE id = ?');
    if (ids.some((id) => !has.get(id))) {
      throw new ExportError('Ein ausgewähltes Journal gibt es nicht mehr. Bitte die Auswahl prüfen.');
    }
  }

  qvIds(ids: readonly string[]): string[] {
    const eligible = this.db.prepare(
      "SELECT 1 FROM journal WHERE id = ? AND kind = 'lernbericht' AND qv_selected = 1",
    );
    const selected = ids.filter((id) => eligible.get(id));
    if (!selected.length) throw new ExportError('Merke mindestens einen Lernbericht für die QV-Abgabe vor.');
    return selected;
  }

  async exportBook(options: BookOptions, format: ExportFormat, target: string, print: PdfPrinter) {
    const selected = this.journals
      .list({ includeArchived: options.includeArchived })
      .filter(
        (journal) =>
          journal.kind === 'uek_arbeit' ||
          journal.status === 'completed' ||
          (options.includeDrafts && journal.status === 'draft') ||
          (options.includeArchived && journal.status === 'archived'),
      );
    if (!selected.length) throw new ExportError('Für diese Auswahl gibt es keine Einträge im Fachbuch.');
    const categories = this.db
      .prepare('SELECT id, name FROM category ORDER BY sort_order, name COLLATE NOCASE')
      .all() as { id: string; name: string }[];
    const chapters = bookChapters(selected, categories);
    const ids = chapters.flatMap((chapter) => chapter.ids);
    const selection = new Map(selected.map((journal) => [journal.id, journal]));
    const register = bookRegister({
      ids,
      tags: this.db
        .prepare('SELECT x.journal_id AS id, t.name FROM journal_tag x JOIN tag t ON t.id = x.tag_id')
        .all() as { id: string; name: string }[],
      terms: new FachwissenService(this.getDb).scan().journals,
      marks: new MerkstellenService(this.getDb).list(),
    });
    const input = await this.loadDocumentData(ids, format === 'docx');
    for (const journal of input.journals) {
      const status = selection.get(journal.id)!.status;
      if (status === 'draft') journal.draftLabel = 'Entwurf';
      if (status === 'archived') journal.draftLabel = 'Archiviert';
    }
    const info = {
      title: 'Fachbuch',
      createdOn: localIsoDate(this.now()),
      specialization: this.specialization(),
    };
    let data: Uint8Array;
    let warnings: string[];
    if (format === 'docx') {
      const built = buildCollectionDocument({
        ...input,
        info,
        chapters,
        register,
        media: (id) => input.images.get(id),
      });
      data = await packDocx(built.doc);
      warnings = built.warnings;
    } else {
      const built = buildPdfDocument({ ...input, collection: info, chapters, register });
      data = await print(built.document);
      warnings = built.warnings;
    }
    await writeFileAtomic(target, data);
    return { bytes: data.byteLength, warnings };
  }

  suggestedUekName(id: string, format: ExportFormat, variant: UekVariant): string {
    const journal = this.journals.get(id);
    if (!journal.uek) throw new ExportError('Wähle eine üK-Arbeit.');
    const title =
      variant === 'anonymous'
        ? withoutProfileName(this.author().displayName)(journal.title).replace(/\[Name entfernt\]/g, '')
        : journal.title;
    const suffix = safeFileName(title, '').replace(/\s+/g, '-');
    return `uek-arbeit-${journal.uek.slot}${suffix ? `-${suffix}` : ''}.${format}`;
  }

  async exportUek(id: string, variant: UekVariant, format: ExportFormat, target: string, print: PdfPrinter) {
    const { uek } = this.journals.get(id);
    if (!uek) throw new ExportError('Wähle eine üK-Arbeit.');
    const journal = this.loadJournal(id);
    const settings = readUekSettings(this.db);
    const originalAuthor = this.author();
    const name = variant === 'print' ? originalAuthor.displayName.trim() : '';
    const author = { displayName: name, company: null };
    const redact = withoutProfileName(originalAuthor.displayName);
    const linkTitles = this.linkTitles(journal);
    const work = makeUekDocument(journal, uek, settings, name);
    if (variant === 'anonymous') {
      work.title = redact(work.title);
      work.cover = work.cover.map(redact);
      work.sections = work.sections.map((section) => ({
        ...section,
        heading: section.heading && redact(section.heading),
        declaration: section.declaration && redact(section.declaration),
        doc: section.doc && redactUekNode(section.doc, redact),
      }));
      for (const [id, title] of linkTitles) linkTitles.set(id, redact(title));
    }
    const renderedJournal: ExportJournal = {
      ...journal,
      sections: work.sections.flatMap((section, index) =>
        section.doc ? [{ id: String(index), heading: section.heading, doc: section.doc }] : [],
      ),
    };
    const images = await this.loadImages(renderedJournal, format === 'docx');
    if (variant === 'anonymous') {
      // Durch erneutes Kodieren werden Metadaten des eingebetteten Bildes entfernt.
      for (const [id, image] of images) {
        try {
          const data = await this.convertToPng(image.data);
          if (sniffImage(data)?.mime === 'image/png') {
            images.set(id, { ...image, data, type: 'png' });
            continue;
          }
        } catch {
          // Der Dokumentexport meldet das fehlende Bild.
        }
        images.delete(id);
      }
    }
    let data: Uint8Array;
    let warnings: string[];
    if (format === 'docx') {
      const built = buildUekDocx({ work, author, linkTitles, media: (id) => images.get(id) });
      data = await packDocx(built.doc);
      warnings = built.warnings;
    } else {
      const built = buildPdfDocument({ journals: [journal], author, images, linkTitles, uek: work });
      data = await print(built.document);
      warnings = built.warnings;
    }
    await writeFileAtomic(target, data);
    const extent = uekExtent(uek.analysis, settings);
    return {
      bytes: data.byteLength,
      summary: `${formatUekNumber(extent.count)} Zeichen · ${extent.status}`,
      warnings: [
        ...uekHints(journal.title, uek, uek.analysis, settings, variant === 'print' ? name : undefined),
        ...warnings,
      ],
    };
  }

  // Sammel-DOCX als Bytes + Hinweise. ids = Reihenfolge im Dokument (vom IPC
  // bereits auf Anzahl und Doppelte geprüft).
  async collectionDocx(
    ids: readonly string[],
    title: string,
    design?: DocxDesign,
  ): Promise<{ data: Uint8Array; warnings: string[] }> {
    const { journals, author, images, linkTitles } = await this.loadDocumentData(ids);
    const { doc, warnings } = buildCollectionDocument({
      journals,
      author,
      media: (mediaId) => images.get(mediaId),
      linkTitles,
      info: { title, createdOn: localIsoDate(this.now()), specialization: this.specialization() },
      design,
    });
    return { data: await packDocx(doc), warnings };
  }

  private async loadDocumentData(ids: readonly string[], withAnnotated = true) {
    const journals = ids.map((id) => this.loadJournal(id));
    const author = this.author();
    const images = new Map<string, DocxImage>();
    const linkTitles = new Map<string, string>();
    for (const journal of journals) {
      for (const [id, image] of await this.loadImages(journal, withAnnotated)) images.set(id, image);
      for (const [id, title] of this.linkTitles(journal)) linkTitles.set(id, title);
    }
    return { journals, author, images, linkTitles };
  }

  async exportPdf(ids: readonly string[], title: string | undefined, target: string, print: PdfPrinter) {
    const collection =
      title === undefined
        ? undefined
        : { title, createdOn: localIsoDate(this.now()), specialization: this.specialization() };
    const input = await this.loadDocumentData(ids, false);
    const { document, warnings } = buildPdfDocument({ ...input, collection });
    const data = await print(document);
    await writeFileAtomic(target, data);
    return { bytes: data.byteLength, warnings };
  }

  // Vorschlag «2026-11-24 Lerndokumentation.docx»: Exportdatum + Titel
  suggestedCollectionName(title: string, format?: ExportFormat): string {
    return suggestFileName(collectionTitle(title), localIsoDate(this.now()), format);
  }

  async exportCollectionDocx(
    ids: readonly string[],
    title: string,
    target: string,
  ): Promise<{ bytes: number; warnings: string[] }> {
    const { data, warnings } = await this.collectionDocx(ids, title);
    await writeFileAtomic(target, data);
    return { bytes: data.byteLength, warnings };
  }

  suggestedName(id: string, format?: ExportFormat): string {
    const j = this.journals.get(id);
    return suggestFileName(j.title, j.workDate, format);
  }

  // Exportieren und an den gewählten Ort schreiben
  async exportJournalDocx(id: string, target: string): Promise<{ bytes: number; warnings: string[] }> {
    const { data, warnings } = await this.journalDocx(id);
    await writeFileAtomic(target, data);
    return { bytes: data.byteLength, warnings };
  }
}

// Alle Bilder mit Beschriftung in den Abschnitten eines Journals
export function annotatedFigures(
  sections: readonly { doc: TiptapNode }[],
): { mediaId: string; annotations: unknown }[] {
  const out: { mediaId: string; annotations: unknown }[] = [];
  const walk = (n: TiptapNode) => {
    if (n.type === 'figure' && Array.isArray(n.attrs?.['annotations']) && n.attrs['annotations'].length)
      out.push({ mediaId: String(n.attrs['mediaId'] ?? ''), annotations: n.attrs['annotations'] });
    for (const c of n.content ?? []) walk(c);
  };
  for (const s of sections) walk(s.doc);
  return out;
}
