// Einzeldokument und Sammlung, DOCX oder PDF. Nur der native Dialog im
// Hauptprozess bestimmt den Speicherort. Der IPC-Vertrag verlangt R-10.
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { ExportFormat, ExportResult } from '@shared/export';
import type { Handlers } from '../ipc-handler';
import { ExportError, withExportExtension, type ExportService, type PdfPrinter } from './export-service';

export type ExportHandlerDeps = {
  service: ExportService;
  printPdf: PdfPrinter;
  chooseSavePath: (suggested: string, format: ExportFormat) => Promise<string | null>;
  showInFolder: (file: string) => void;
};

type ExportChannel =
  | 'export:journalDocx'
  | 'export:collectionDocx'
  | 'export:journalPdf'
  | 'export:collectionPdf'
  | 'export:uek'
  | 'export:book'
  | 'export:showFile';

export function createExportHandlers(deps: ExportHandlerDeps): Pick<Handlers, ExportChannel> {
  let busy = false;
  // Die Oberfläche darf nur die zuletzt hier exportierte Datei anzeigen.
  let lastFile: string | null = null;
  const { service } = deps;

  async function save(
    format: ExportFormat,
    suggest: () => string,
    write: (target: string) => Promise<{ bytes: number; warnings: string[]; summary?: string }>,
  ): Promise<ExportResult> {
    if (busy) throw new ExportError('Ein Export läuft bereits. Bitte einen Moment warten.');
    busy = true;
    try {
      const chosen = await deps.chooseSavePath(suggest(), format);
      if (!chosen) return { status: 'canceled' };
      const target = withExportExtension(chosen, format);
      if (target !== chosen && existsSync(target)) {
        throw new ExportError(
          'Eine Datei mit diesem Namen ist bereits vorhanden. Bitte wähle den vollständigen Namen mit Endung oder einen anderen Namen.',
        );
      }
      const result = await write(target);
      lastFile = target;
      return { status: 'saved', fileName: path.basename(target), ...result };
    } finally {
      busy = false;
    }
  }

  function journal(format: ExportFormat, id: string) {
    return save(
      format,
      () => {
        service.assertJournalsExist([id]);
        return service.suggestedName(id, format);
      },
      (target) =>
        format === 'pdf'
          ? service.exportPdf([id], undefined, target, deps.printPdf)
          : service.exportJournalDocx(id, target),
    );
  }

  function collection(format: ExportFormat, ids: string[], title: string, qv: boolean) {
    function selected() {
      if (qv) return service.qvIds(ids);
      service.assertJournalsExist(ids);
      return ids;
    }
    return save(
      format,
      () => {
        selected();
        return service.suggestedCollectionName(title, format);
      },
      (target) =>
        format === 'pdf'
          ? service.exportPdf(selected(), title, target, deps.printPdf)
          : service.exportCollectionDocx(selected(), title, target),
    );
  }

  return {
    'export:journalDocx': ({ id }) => journal('docx', id),
    'export:collectionDocx': ({ ids, title, mode }) => collection('docx', ids, title, mode === 'qv'),
    'export:journalPdf': ({ id }) => journal('pdf', id),
    'export:collectionPdf': ({ ids, title, mode }) => collection('pdf', ids, title, mode === 'qv'),
    'export:uek': ({ id, variant, format }) =>
      save(
        format,
        () => service.suggestedUekName(id, format, variant),
        (target) => service.exportUek(id, variant, format, target, deps.printPdf),
      ),
    'export:book': ({ format, includeArchived, includeDrafts }) =>
      save(
        format,
        () => service.suggestedCollectionName('Fachbuch', format),
        (target) => service.exportBook({ includeArchived, includeDrafts }, format, target, deps.printPdf),
      ),
    'export:showFile': () => {
      if (!lastFile) return { shown: false };
      deps.showInFolder(lastFile);
      return { shown: true };
    },
  };
}
