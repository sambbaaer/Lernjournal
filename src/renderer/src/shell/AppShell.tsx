// Gesamtlayout im Office-Stil:
//   ┌ Menüband (Datei + Register + Befehle) ───────────────┐
//   │ Navigation │ Dokumentfläche (aktuelle Ansicht)        │
//   └ Statusleiste ────────────────────────────────────────┘
// Ausserdem: globale Tastenkürzel und F6-Bereichswechsel.
import { Desktop } from './Desktop';
import { WritingEnd, useWriting } from './Writing';
import { ContextMenuHost } from '../contextmenu/ContextMenuHost';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useApp } from '../state/AppContext';
import { VIEW_LABELS, ZOOM_STEPS, type AppState } from '../state/app-state';
import { commands } from '../state/commands';
import { nextRegion, REGIONS, type Region } from '../state/regions';
import { matchesShortcut } from '../state/shortcuts';
import { FachbuchView } from '../fachbuch/FachbuchView';
import { EinstellungenView, JournaleView } from '../views/Views';
import { ExportView } from '../export/ExportView';
import { UekView } from '../uek/UekView';
import { StartView } from '../views/StartView';
import { EditorProvider } from '../editor/EditorContext';
import { ArchiveDialog } from '../archive/ArchiveDialog';
import { ExportReminderBar } from '../backup/ExportReminderBar';
import { RestoreDialog } from '../backup/RestoreDialog';
import { ExportDialog } from '../export/ExportDialog';
import { saveIfNeeded } from '../editor/save-registry';
import { loadJournals, loadTaxonomy } from '../journal/actions';
import { loadTemplates } from '../templates/template-actions';
import { JournalDocument } from '../journal/JournalDocument';
import { JournalReminderBar } from '../journal/JournalReminderBar';
import { JournalTemplateDialog } from '../journal/JournalTemplateDialog';
import { NewJournalPending } from '../journal/NewJournalPending';
import { NewProjectWizard } from '../project/NewProjectWizard';
import { Welcome } from '../project/Welcome';
import { Backstage } from './Backstage';
import { NavigationPane } from './NavigationPane';
import { Ribbon } from './Ribbon';
import { QuickSearch } from '../search/QuickSearch';
import { StatusBar } from './StatusBar';
import { WindowTitleBar } from './WindowTitleBar';

// Erstes sinnvolles Fokusziel eines Bereichs
function focusRegion(region: Region) {
  const el = document.querySelector<HTMLElement>(`[data-region="${region}"]`);
  if (!el) return;
  const preferred =
    el.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ??
    el.querySelector<HTMLElement>('[aria-current="page"]') ??
    (region === 'document' ? el : null) ??
    el.querySelector<HTMLElement>('button, [href], input, [tabindex="0"]') ??
    (region === 'statusbar' ? el : null);
  preferred?.focus();
}

function currentRegion(): Region | null {
  const el = document.activeElement?.closest<HTMLElement>('[data-region]');
  const r = el?.dataset['region'];
  return REGIONS.includes(r as Region) ? (r as Region) : null;
}

function windowContextOf(state: AppState): string | null {
  if (state.wizardOpen) return 'Neues Lernjournal';
  if (!state.project) return null;
  if (state.backstage) return 'Datei';
  if (state.view === 'journal') {
    return state.creatingJournal ? 'Neues Journal' : state.openJournal?.title.trim() || 'Ohne Titel';
  }
  return VIEW_LABELS[state.view];
}

export function AppShell({ version, variant = null }: { version: string | null; variant?: string | null }) {
  const { state, dispatch } = useApp();
  const writing = useWriting().mode !== 'idle';
  const quiet = writing && state.view === 'journal' && !!(state.openJournal || state.creatingJournal);
  const fileButtonRef = useRef<HTMLButtonElement>(null);
  // Aktueller Zustand für den Tastatur-Listener (ohne ihn ständig neu anzumelden)
  const stateRef = useRef<AppState>(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  const windowContext = windowContextOf(state);

  useEffect(() => {
    if (state.focusRequest === 'document') {
      focusRegion('document');
      dispatch({ type: 'requestFocus', target: null });
    }
  }, [state.focusRequest, dispatch]);

  // Auch der System-Fenstertitel (z. B. Alt+Tab) folgt dem aktuellen Inhalt.
  useEffect(() => {
    document.title = windowContext ? `${windowContext} – Lernjournal` : 'Lernjournal';
  }, [windowContext]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const s = stateRef.current;
      if (e.defaultPrevented || s.journalTemplatesOpen || s.journalSectionForm) return;
      const search = commands['global.search'];
      if (matchesShortcut(e, search.shortcut!) || matchesShortcut(e, 'Ctrl+Shift+F')) {
        if (
          s.wizardOpen ||
          search.disabledReason(s) ||
          document.querySelector('dialog[open], [aria-modal="true"]')
        )
          return;
        e.preventDefault();
        search.run(s, dispatch);
        return;
      }
      // Esc schliesst das Datei-Menü, egal wo der Fokus gerade ist
      if (e.key === 'Escape' && s.backstage) {
        e.preventDefault();
        dispatch({ type: 'closeBackstage' });
        return;
      }
      // Ohne geöffnetes Projekt (Startbildschirm/Assistent) keine App-Kürzel
      if (!s.project || s.wizardOpen) return;
      // Ein modaler Dialog (Zeichen-Editor, Vorlage, Export …) ist offen: keine
      // App-Kürzel, sonst schliesst z. B. Strg+N den Dialog samt ungespeicherter
      // Zeichnung und legt ein neues Journal an.
      if (document.querySelector('dialog:modal, [aria-modal="true"]')) return;
      // F6 / Umschalt+F6: zwischen Bereichen springen (nicht im Datei-Menü)
      if (e.key === 'F6' && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (s.backstage) return;
        const visible = REGIONS.filter(
          (region) => document.querySelector(`[data-region="${region}"]`)?.getClientRects().length,
        );
        if (visible.length) focusRegion(nextRegion(currentRegion(), e.shiftKey, visible));
        return;
      }
      // Strg++ / Strg+- / Strg+0: Dokument-Zoom wie in Word
      if (e.ctrlKey && !e.altKey && !s.backstage) {
        const idx = ZOOM_STEPS.indexOf(s.zoomPercent as (typeof ZOOM_STEPS)[number]);
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          if (idx >= 0 && idx < ZOOM_STEPS.length - 1)
            dispatch({ type: 'setZoomPercent', zoomPercent: ZOOM_STEPS[idx + 1]! });
          return;
        }
        if (e.key === '-') {
          e.preventDefault();
          if (idx > 0) dispatch({ type: 'setZoomPercent', zoomPercent: ZOOM_STEPS[idx - 1]! });
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          dispatch({ type: 'setZoomPercent', zoomPercent: 100 });
          return;
        }
      }
      for (const cmd of Object.values(commands)) {
        if (!cmd.shortcut || cmd.id === 'global.search' || cmd.id.startsWith('region.')) continue;
        if (matchesShortcut(e, cmd.shortcut)) {
          e.preventDefault(); // auch bei nicht verfügbaren Befehlen: kein Browser-Standardverhalten
          if (!cmd.disabledReason(s)) cmd.run(s, dispatch);
          return;
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch]);

  // Fenster wird geschlossen: Ausstehendes speichern und dem Hauptprozess melden
  useEffect(
    () =>
      window.lernjournal.app.onBeforeClose(() => {
        void saveIfNeeded()
          .catch(() => false)
          .then((saved) => window.lernjournal.app.closeReady({ saved }));
      }),
    [],
  );

  // Journale laden, sobald ein Projekt offen ist (und bei Projektwechsel neu).
  // Schlüssel mit Pfad: Eine importierte Kopie (AJ-14) hat dieselbe Projekt-ID
  // wie das Original, liegt aber in einem anderen Ordner. Mit projectEpoch:
  // auch nach erneutem Öffnen desselben Projekts (Ersetzen durch eine
  // Sicherung, AJ-15) neu laden.
  const projectKey = state.project ? `${state.project.id}|${state.project.path}|${state.projectEpoch}` : null;
  useEffect(() => {
    if (!projectKey) return;
    void loadJournals(dispatch);
    void loadTaxonomy(dispatch);
    void loadTemplates(dispatch);
  }, [projectKey, dispatch]);

  // Neues Journal, an dem nichts geändert wurde, beim Verlassen verwerfen –
  // es wird erst durch eine Änderung zum Entwurf. Zuerst Ausstehendes
  // speichern; der Hauptprozess löscht nur, was wirklich unberührt ist.
  const discarding = useRef(new Set<string>());
  const pristine = state.pristineJournalId;
  const showingPristine = state.view === 'journal' && state.openJournal?.id === pristine;
  useEffect(() => {
    if (!pristine || showingPristine || discarding.current.has(pristine)) return;
    const id = pristine;
    discarding.current.add(id);
    void (async () => {
      if (!(await saveIfNeeded())) {
        discarding.current.delete(id);
        return;
      }
      const res = await window.lernjournal.journal.discardUntouched({ id }).catch(() => null);
      discarding.current.delete(id);
      dispatch({ type: 'pristineDiscarded', journalId: id });
      // Doch bearbeitet (z. B. Speichern kam zuerst an): Liste neu laden
      if (!res?.ok || !res.data.discarded) void loadJournals(dispatch);
    })();
  }, [pristine, showingPristine, dispatch]);

  // Ohne neues Fokusziel kehrt der Fokus nach dem Datei-Menü zu «Datei» zurück.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !state.backstage && !state.focusRequest) fileButtonRef.current?.focus();
    wasOpen.current = state.backstage !== null;
  }, [state.backstage, state.focusRequest]);

  const views = {
    start: <StartView />,
    journale: <JournaleView />,
    uek: <UekView />,
    journal: state.creatingJournal ? (
      <NewJournalPending />
    ) : state.openJournal ? (
      <JournalDocument key={state.openJournal.id} journal={state.openJournal} />
    ) : (
      <JournaleView />
    ),
    fachbuch: <FachbuchView />,
    export: <ExportView />,
    einstellungen: <EinstellungenView />,
  };

  return (
    <Desktop version={version}>
      <EditorProvider>
        <ContextMenuHost />
        <div className="flex h-full flex-col">
          <WindowTitleBar context={windowContext} projectKey={state.wizardOpen ? null : projectKey} />
          {/* «Zum Inhalt springen» für Tastatur und Screenreader */}
          <a
            href="#document"
            className="skip-link sr-only focus:not-sr-only focus:absolute focus:left-2 focus:z-50 focus:bg-surface focus:p-2"
          >
            Zum Inhalt springen
          </a>
          {!state.projectLoaded ? (
            <main
              className="flex flex-1 items-center justify-center bg-canvas text-sm text-ink-muted"
              aria-busy="true"
            >
              Lädt …
            </main>
          ) : state.wizardOpen ? (
            <NewProjectWizard />
          ) : !state.project ? (
            <Welcome />
          ) : state.backstage ? (
            <Backstage
              page={state.backstage}
              version={version}
              variant={variant}
              onClose={() => dispatch({ type: 'closeBackstage' })}
            />
          ) : (
            <>
              <div hidden={quiet}>
                <Ribbon fileButtonRef={fileButtonRef} />
              </div>
              {/* Erinnerung an eine Kopie ausserhalb des Computers (AJ-15) und Opt-in Journal-Erinnerung */}
              {!writing && (
                <>
                  <ExportReminderBar />
                  <JournalReminderBar />
                </>
              )}
              <div className="flex min-h-0 flex-1">
                {!quiet && <NavigationPane />}
                <main
                  id="document"
                  // relative: Bezugsrahmen für absolut positionierte Elemente (z. B.
                  // unsichtbare Screenreader-Labels «sr-only»). Ohne ihn zählen sie zur
                  // Fensterhöhe, das ganze Fenster wird scrollbar und Menüband/Statusleiste
                  // können beim Springen aus dem Bild rutschen.
                  data-region="document"
                  tabIndex={-1}
                  aria-label={VIEW_LABELS[state.view]}
                  style={state.zoomPercent !== 100 ? { zoom: `${state.zoomPercent}%` } : undefined}
                  onWheel={(e) => {
                    if (!e.ctrlKey) return;
                    e.preventDefault();
                    const idx = ZOOM_STEPS.indexOf(state.zoomPercent as (typeof ZOOM_STEPS)[number]);
                    const next = e.deltaY < 0 ? ZOOM_STEPS[idx + 1] : ZOOM_STEPS[idx - 1];
                    if (next) dispatch({ type: 'setZoomPercent', zoomPercent: next });
                  }}
                  className="workspace-canvas relative min-w-0 flex-1 overflow-auto bg-canvas"
                >
                  {views[state.view]}
                </main>
              </div>
              {/* Schnellsuche Strg+K (AJ-26) */}
              {state.quickSearchOpen && <QuickSearch />}
              {/* Word-Export (AJ-12/13): Hinweis R-10 → Speichern → Ergebnis */}
              {state.exportDialog && (
                <ExportDialog
                  journalIds={state.exportDialog.journalIds}
                  collection={state.exportDialog.collection}
                  book={state.exportDialog.book}
                  uek={state.exportDialog.uek}
                  format={state.exportDialog.format}
                />
              )}
            </>
          )}
          <StatusBar version={version} />
          {/* Projektübergabe .ajournal (AJ-14): auch auf dem Startbildschirm (Import) */}
          {state.archiveDialog && <ArchiveDialog mode={state.archiveDialog} />}
          {state.journalTemplatesOpen && <JournalTemplateDialog />}
          {/* Wiederherstellung (AJ-15): bleibt über das erneute Öffnen hinweg stehen */}
          {state.restoreDialog && (
            <RestoreDialog key={state.restoreDialog.backupId} backupId={state.restoreDialog.backupId} />
          )}
        </div>
        <WritingEnd />
      </EditorProvider>
    </Desktop>
  );
}
