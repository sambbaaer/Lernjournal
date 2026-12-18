// Statusleiste unten: Hinweise, Speicherstatus, direkter Zugang zu Sicherungen und Word-typischer Dokument-Zoom.
import { useWriting, WritingStatus } from './Writing';
import { CircleAlert, LoaderCircle, Check, History, Minus, Plus } from 'lucide-react';
import { useRef } from 'react';
import { DEFAULT_UEK_SETTINGS, type UekAnalysis, type UekSettings } from '@shared/uek';
import { formatUekNumber, uekExtent } from '@shared/uek-analysis';
import { saveNow } from '../editor/save-registry';
import { useApp } from '../state/AppContext';
import { ZOOM_STEPS, type SaveStatus } from '../state/app-state';

const backupButton =
  'flex min-h-6 items-center gap-1 whitespace-nowrap rounded-sm px-2 font-semibold hover:bg-selected';

function SaveIndicator({ status, onBackups }: { status: SaveStatus; onBackups: () => void }) {
  switch (status.kind) {
    case 'idle':
      return (
        <button type="button" onClick={onBackups} className={backupButton}>
          <History aria-hidden="true" size={14} /> Sicherungen
        </button>
      );
    case 'pending':
      return <span>Änderungen ausstehend</span>;
    case 'saving':
      return (
        <span className="flex items-center gap-1">
          <LoaderCircle aria-hidden="true" size={14} className="animate-spin" />
          Speichert …
        </span>
      );
    case 'saved':
      return (
        <button
          type="button"
          onClick={onBackups}
          className={`${backupButton} text-success`}
          data-saved-at={status.at}
          title={`Sicherungen anzeigen · Zuletzt gespeichert am ${new Date(status.at).toLocaleString('de-CH')}`}
          aria-description="Zeigt die verfügbaren Sicherungen zur Wiederherstellung."
        >
          <Check aria-hidden="true" size={14} />
          Gespeichert
        </button>
      );
    case 'error':
      return (
        <span className="flex flex-wrap items-center gap-1 font-semibold text-danger">
          <CircleAlert aria-hidden="true" size={14} />
          Speichern fehlgeschlagen. {status.message}
          <button
            type="button"
            onClick={() => void saveNow()}
            className="ml-1 shrink-0 rounded-sm border border-danger px-2 py-0.5 font-semibold hover:bg-danger-bg"
          >
            Erneut versuchen
          </button>
        </span>
      );
  }
}

export function StatusBar({ version }: { version: string | null }) {
  const { state, dispatch } = useApp();
  const writing = useWriting().mode !== 'idle';
  const { saveStatus, journalDetailSave, openJournal, project, creatingJournal, zoomPercent } = state;
  let status = saveStatus;
  if (saveStatus.kind !== 'error' && journalDetailSave.active > 0) status = { kind: 'saving' };
  if (status.kind === 'saved' && openJournal)
    status = { ...status, at: Math.max(status.at, Date.parse(openJournal.updatedAt)) };
  const detailError = status.kind !== 'error' && !journalDetailSave.active && journalDetailSave.error;
  const uek = state.view === 'journal' && openJournal?.uek;
  const analysis = uek && (state.uekLive?.id === openJournal?.id ? state.uekLive?.analysis : uek.analysis);

  const zoomIdx = ZOOM_STEPS.indexOf(zoomPercent as (typeof ZOOM_STEPS)[number]);
  const prevZoom = zoomIdx > 0 ? ZOOM_STEPS[zoomIdx - 1] : null;
  const nextZoom = zoomIdx >= 0 && zoomIdx < ZOOM_STEPS.length - 1 ? ZOOM_STEPS[zoomIdx + 1] : null;

  return (
    <footer
      data-region="statusbar"
      aria-label="Statusleiste"
      tabIndex={-1}
      className="flex min-h-8 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-t border-border bg-ribbon px-3 text-xs text-ink-muted"
    >
      <WritingStatus />
      <div className="contents" data-testid="statusbar-live">
        <span
          className="flex-1 truncate not-empty:min-w-20"
          aria-live="polite"
          title={state.notice ?? undefined}
        >
          {state.notice}
        </span>
        {project && (
          <button
            type="button"
            onClick={() => void window.lernjournal.project.showFolder()}
            className={`min-h-6 max-w-[min(18vw,16rem)] truncate rounded-md px-1.5 py-0.5 hover:bg-selected ${writing ? 'hidden xl:block' : ''}`}
            title={`${project.path} · Im Explorer öffnen`}
          >
            {project.title}
          </button>
        )}
        {project && state.mcp.proposals.length > 0 && (
          <button type="button" className={backupButton} onClick={() => dispatch({ type: 'showMcp' })}>
            MCP-Vorschläge ({state.mcp.proposals.length})
          </button>
        )}
        <div
          aria-live="polite"
          className={
            status.kind === 'error' || detailError ? 'order-last basis-full py-1 wrap-anywhere' : 'shrink-0'
          }
        >
          {project &&
            !creatingJournal &&
            !state.wizardOpen &&
            (detailError ? (
              <span className="flex items-center gap-1 font-semibold text-danger">
                <CircleAlert aria-hidden="true" size={14} /> {detailError}
              </span>
            ) : (
              <SaveIndicator status={status} onBackups={() => dispatch({ type: 'showBackups' })} />
            ))}
        </div>
      </div>
      {analysis && <UekCounter analysis={analysis} settings={project?.uekSettings ?? DEFAULT_UEK_SETTINGS} />}
      {project && !state.wizardOpen && !state.backstage && (
        <div
          className="flex shrink-0 items-center gap-0.5 border-l border-border-subtle pl-2"
          role="group"
          aria-label="Dokument-Zoom"
        >
          <button
            type="button"
            disabled={!prevZoom}
            aria-label="Verkleinern"
            title="Ansicht verkleinern (Strg+-)"
            onClick={() => prevZoom && dispatch({ type: 'setZoomPercent', zoomPercent: prevZoom })}
            className="flex h-6 w-6 items-center justify-center rounded-sm hover:bg-selected disabled:opacity-40"
          >
            <Minus aria-hidden="true" size={12} />
          </button>
          <button
            type="button"
            aria-label={`Zoom ${zoomPercent} % (auf 100 % zurücksetzen)`}
            title="Auf 100 % zurücksetzen (Strg+0)"
            onClick={() => dispatch({ type: 'setZoomPercent', zoomPercent: 100 })}
            className="min-h-6 min-w-11 rounded-sm px-1 py-0.5 text-center tabular-nums hover:bg-selected"
          >
            {zoomPercent} %
          </button>
          <button
            type="button"
            disabled={!nextZoom}
            aria-label="Vergrössern"
            title="Ansicht vergrössern (Strg++)"
            onClick={() => nextZoom && dispatch({ type: 'setZoomPercent', zoomPercent: nextZoom })}
            className="flex h-6 w-6 items-center justify-center rounded-sm hover:bg-selected disabled:opacity-40"
          >
            <Plus aria-hidden="true" size={12} />
          </button>
        </div>
      )}
      {version && (
        <span className="hidden shrink-0 whitespace-nowrap tabular-nums xl:inline">Version {version}</span>
      )}
    </footer>
  );
}

function UekCounter({ analysis, settings }: { analysis: UekAnalysis; settings: UekSettings }) {
  const writing = useWriting().mode !== 'idle';
  const dialog = useRef<HTMLDialogElement>(null);
  const extent = uekExtent(analysis, settings);
  const frame = `${formatUekNumber(settings.minimum)}–${formatUekNumber(settings.maximum)}`;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={`max-w-[45vw] rounded-sm px-2 py-1 text-left font-semibold hover:bg-selected ${extent.inRange ? 'text-success' : 'text-warning'}`}
        onClick={() => dialog.current?.showModal()}
      >
        {formatUekNumber(extent.count)} Zeichen <span className="hidden lg:inline">· Rahmen {frame}</span>
        <span className={writing ? 'sr-only min-[900px]:not-sr-only' : undefined}> · {extent.status}</span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="uek-count-heading"
        className="m-auto max-h-[85vh] w-[min(92vw,40rem)] overflow-auto rounded-md border border-border bg-surface p-5 text-sm text-ink backdrop:bg-black/30"
      >
        <h2 id="uek-count-heading" className="text-lg font-semibold">
          Zeichenumfang
        </h2>
        <p className="mt-2">
          {formatUekNumber(extent.count)} Zeichen {settings.withSpaces ? 'mit' : 'ohne'} Leerzeichen · Rahmen{' '}
          {frame} · {extent.status}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border">
                <th scope="col">Abschnitt</th>
                <th scope="col">Zum Umfang</th>
                <th scope="col">Mit Leerzeichen</th>
                <th scope="col">Ohne Leerzeichen</th>
              </tr>
            </thead>
            <tbody>
              {analysis.sections.map((section, i) => (
                <tr key={section.id} className="border-b border-border">
                  <th scope="row" className="py-2 pr-2">
                    {section.heading ?? `Abschnitt ${i + 1}`}
                  </th>
                  <td>{section.counted ? 'Gezählt' : 'Ausgenommen'}</td>
                  <td>{formatUekNumber(section.withSpaces)}</td>
                  <td>{formatUekNumber(section.withoutSpaces)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2} className="py-2">
                  Total
                </th>
                <td>{formatUekNumber(analysis.total.withSpaces)}</td>
                <td>{formatUekNumber(analysis.total.withoutSpaces)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <button
          className="mt-3 rounded-sm border border-border-strong px-3 py-1.5 hover:bg-hover"
          type="button"
          onClick={() => dialog.current?.close()}
        >
          Schliessen
        </button>
      </dialog>
    </>
  );
}
