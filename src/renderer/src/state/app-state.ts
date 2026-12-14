// Zentraler Zustand der Oberfläche (ohne Journal-Daten – die kommen über IPC).
// Ein Reducer statt vieler einzelner useState: alle Zustandswechsel stehen
// an einer Stelle und lassen sich ohne Oberfläche testen.

// 'journal' = ein einzelnes Journal ist geöffnet (Dokumentansicht)
export type View = 'start' | 'journale' | 'journal' | 'uek' | 'fachbuch' | 'export' | 'einstellungen';
export type RibbonTab = 'start' | 'einfuegen' | 'journal' | 'exportieren' | 'tabelle';
export type BackstagePage = 'neu' | 'oeffnen' | 'importieren' | 'exportieren' | 'einstellungen' | 'info';

import type { ProjectInfo } from '@shared/ipc';
import { JOURNAL_REMINDER } from '@shared/backup';
import { DEFAULT_QV_MINIMUM, type BookOptions, type CollectionMode, type ExportFormat } from '@shared/export';
import type { UekAnalysis, UekSettings, UekVariant } from '@shared/uek';
import type { JournalDetail, JournalSummary } from '@shared/journal';
import { EMPTY_LINKS, type JournalLinks } from '@shared/links';
import { MCP_OFF, type McpStatus } from '@shared/mcp';
import { EMPTY_TAXONOMY, type Taxonomy } from '@shared/taxonomy';
import { DEFAULT_JOURNAL_TEMPLATE, learningReports } from '@shared/journal';
import type { TemplateOverview } from '@shared/custom-templates';
import { INITIAL_FACHBUCH, type FachbuchState } from '../fachbuch/fachbuch-logic';
import { DEFAULT_FILTER, type JournalFilter } from '../journal/journal-filter';
import type { DotMode } from '../dot/dot-triggers';
import { dotPresetForMode, type ActiveDotMode, type DotPreferences } from '../dot/dot-preferences';
import type { AccentColor } from './accent-color';

export type RecentProject = { path: string; title: string; lastOpened: string };

// Speicherstatus: nur Zustände, die auch WIRKLICH zutreffen dürfen (SPEC).
// 'idle' = noch kein Journal gespeichert oder aus der Datenbank geladen.
export type SaveStatus =
  | { kind: 'idle' | 'pending' | 'saving' }
  | { kind: 'saved'; at: number }
  | { kind: 'error'; message: string };

const NO_DETAIL_WRITES = { active: 0, error: null };
export const EMPTY_TEMPLATES: TemplateOverview = {
  custom: [],
  defaultTemplate: DEFAULT_JOURNAL_TEMPLATE,
  suggestion: null,
};

export type AppState = {
  settingsTab: SettingsTab;
  mcp: McpStatus;
  appearance: Appearance;
  accentColor: AccentColor;
  qvMinimum: number;
  uekLive?: { id: string; analysis: UekAnalysis };
  // Dokument-Zoom (wie rechts unten in Word: 75–150 %, Standard 100 %)
  zoomPercent: number;
  dot: DotMode;
  dotPrefs: DotPreferences;
  /** Modus, zu dem die Feineinstellungen gehören (bleibt bei «Aus» erhalten) */
  dotPrefsMode: ActiveDotMode;
  dotChoiceMade: boolean;
  reminderTime: string;
  windowsFocus: boolean;
  journalReminderEnabled: boolean;
  journalReminderDays: number;
  journalReminderSnoozedUntil: string | null;
  // Fachbegriffe automatisch erkennen und verknüpfen (ADR 0014, Standard: an)
  autoTerms: boolean;
  view: View;
  ribbonTab: RibbonTab;
  backstage: BackstagePage | null; // null = Datei-Menü geschlossen
  saveStatus: SaveStatus;
  journalStatusPending: string[];
  journalDetailSave: { active: number; error: string | null };
  // Kurze Meldung in der Statusleiste (z. B. «Folgt in einem späteren Schritt»)
  notice: string | null;
  // Fokuswunsch, den eine Ansicht nach dem Rendern erfüllt (z. B. Suchfeld)
  // 'journal-categories'/'journal-tags': Menüband «Journal → Ordnen» springt
  // zu den Feldern im geöffneten Journal; 'journal-links' öffnet «Journal verknüpfen» (AJ-10);
  // 'settings-backups' springt in den Einstellungen zu «Sicherungen» (AJ-15)
  focusRequest:
    | 'global-search'
    | 'fachbuch-results'
    | 'document'
    | 'journal-categories'
    | 'journal-tags'
    | 'journal-links'
    | 'settings-backups'
    | 'settings-mcp'
    | 'settings-journal-reminder'
    | null;
  // Projekt: null = keines geöffnet → Startbildschirm/Assistent
  project: ProjectInfo | null;
  // Zählt jedes Öffnen eines Projekts. Die Oberfläche lädt Journale neu, wenn
  // er sich ändert – auch wenn dasselbe Projekt (gleiche ID, gleicher Ordner)
  // neu geöffnet wurde, z. B. nach dem Ersetzen durch eine Sicherung (AJ-15).
  projectEpoch: number;
  projectLoaded: boolean; // erster Abruf beim Start erledigt?
  recent: RecentProject[];
  suggestedLocation: string;
  // Assistent «Neues Lernjournal» sichtbar (auch wenn schon ein Projekt offen war)
  wizardOpen: boolean;
  // Journale des Projekts (Übersicht, ohne Inhalt) und das geöffnete Journal
  journals: JournalSummary[];
  journalsLoaded: boolean;
  openJournal: JournalDetail | null;
  journalTemplatesOpen: boolean;
  journalDetailsOpen: boolean;
  journalSectionForm: { sectionId?: string } | null;
  // Neues Journal wird angelegt (Strg+N, AJ-17): Solange der Hauptprozess
  // antwortet, zeigt die Dokumentfläche statt des bisherigen Journals einen
  // Platzhalter mit eigenem Titelfeld. Ohne ihn landete, wer direkt nach
  // Strg+N lostippte, im noch angezeigten VORHERIGEN Journal (Titel oder
  // Text überschrieben). `title` = bisher im Platzhalter getippt,
  // `returnView` = Ansicht, in die ein Fehlschlag zurückführt (z. B. Start).
  creatingJournal: { title: string; returnView: View } | null;
  // Im Platzhalter getippter Titel, den das eben angelegte Journal beim
  // ersten Anzeigen übernimmt (und speichert). Danach wieder null.
  newJournalTitle: { journalId: string; title: string } | null;
  // Eben angelegtes Journal, an dem noch nichts geändert wurde: Es ist noch
  // kein Entwurf (nicht in Listen) und wird beim Verlassen verworfen.
  pristineJournalId: string | null;
  // Verknüpfungen und Rückverweise des geöffneten Journals (AJ-10)
  openJournalLinks: JournalLinks;
  // Kategorien und Schlagwörter des Projekts (AJ-09)
  taxonomy: Taxonomy;
  // Eigene Vorlagen, Standardvorlage und Vorschlag «als Vorlage speichern»
  templates: TemplateOverview;
  // Fachbuch (AJ-11): Suchbegriff, gewähltes Thema, Archiv ein/aus. Im
  // zentralen Zustand, damit die Suche erhalten bleibt, wenn man ein Journal
  // aus den Treffern öffnet und wieder zum Fachbuch zurückkehrt.
  fachbuch: FachbuchState;
  // Filter der Journalliste (AJ-25): zentral, weil ihn auch das Menüband
  // ausserhalb des Editors anbietet
  journalFilter: JournalFilter;
  // Schnellsuche Strg+K (AJ-26) geöffnet
  quickSearchOpen: boolean;
  // Auswahl für einen Querverweis (AJ-27): aus dem Menüband oder nach «[[» im Text
  crossRef: { source: 'ribbon' | 'brackets' } | null;
  // Dialog «Merkstelle» (AJ-33) für die Markierung im aktiven Abschnitt
  merkstelleDialog: boolean;
  // Aus dem Fachbuch zu einer Merkstelle springen: Der Abschnitt mit dieser
  // Merkstelle markiert sie im Editor und scrollt hin (danach wieder null)
  revealMerkstelle: string | null;
  // Word-Export: offener Exportdialog mit den gewählten Journalen. Ohne
  // `collection` ein Einzel-DOCX (AJ-12, genau ein Journal), mit `collection`
  // ein Sammel-DOCX (AJ-13) in der Reihenfolge der Liste.
  exportDialog: ExportDialogState | null;
  // Zusammenstellung für das Sammel-DOCX (AJ-13): gewählte Journale in der
  // Reihenfolge im Dokument und Titel der Titelseite. Im zentralen Zustand,
  // damit die Auswahl erhalten bleibt, wenn man zwischendurch ein Journal
  // öffnet und zur Ansicht «Export» zurückkehrt.
  collection: CollectionState;
  qvCollection: CollectionState | null;
  // Projektübergabe .ajournal (AJ-14): offener Dialog «Projekt übergeben»
  // bzw. «Projekt importieren». Bleibt beim Projektwechsel bestehen – der
  // Import öffnet das neue Projekt und zeigt danach im selben Dialog das Ergebnis.
  archiveDialog: ArchiveDialogMode | null;
  // Wiederherstellung einer Sicherung (AJ-15): offener Dialog mit der ID aus
  // der Liste. Wie archiveDialog im zentralen Zustand, weil das Ersetzen das
  // Projekt neu öffnet und der Dialog danach das Ergebnis zeigt.
  restoreDialog: { backupId: string } | null;
};

export type ArchiveDialogMode = 'export' | 'import' | 'launch';

export type Appearance = 'light' | 'dark' | 'system';
export type SettingsTab = 'general' | 'dot' | 'project' | 'templates' | 'mcp' | 'uek';
export type ExportDialogState = {
  journalIds: string[];
  format?: ExportFormat;
  collection?: { title: string; mode?: CollectionMode };
  book?: BookOptions;
  uek?: UekVariant | 'choose';
};
export type CollectionState = { ids: string[]; title: string };
export const INITIAL_COLLECTION: CollectionState = { ids: [], title: '' };

export const ZOOM_STEPS = [80, 90, 100, 110, 125, 150] as const;

export const initialState: AppState = {
  settingsTab: 'general',
  mcp: MCP_OFF,
  appearance: 'light',
  accentColor: 'brick',
  qvMinimum: DEFAULT_QV_MINIMUM,
  zoomPercent: 100,
  dot: 'immer',
  dotPrefs: dotPresetForMode('immer'),
  dotPrefsMode: 'immer',
  dotChoiceMade: false,
  reminderTime: '17:00',
  windowsFocus: true,
  journalReminderEnabled: false,
  journalReminderDays: JOURNAL_REMINDER.defaultDays,
  journalReminderSnoozedUntil: null,
  autoTerms: true,
  view: 'start',
  ribbonTab: 'start',
  backstage: null,
  saveStatus: { kind: 'idle' },
  journalStatusPending: [],
  journalDetailSave: NO_DETAIL_WRITES,
  notice: null,
  focusRequest: null,
  project: null,
  projectEpoch: 0,
  projectLoaded: false,
  recent: [],
  suggestedLocation: '',
  wizardOpen: false,
  journals: [],
  journalsLoaded: false,
  openJournal: null,
  journalTemplatesOpen: false,
  journalDetailsOpen: false,
  journalSectionForm: null,
  creatingJournal: null,
  newJournalTitle: null,
  pristineJournalId: null,
  openJournalLinks: EMPTY_LINKS,
  taxonomy: EMPTY_TAXONOMY,
  templates: EMPTY_TEMPLATES,
  fachbuch: INITIAL_FACHBUCH,
  journalFilter: DEFAULT_FILTER,
  quickSearchOpen: false,
  crossRef: null,
  merkstelleDialog: false,
  revealMerkstelle: null,
  exportDialog: null,
  collection: INITIAL_COLLECTION,
  qvCollection: null,
  archiveDialog: null,
  restoreDialog: null,
};

export type Action =
  | { type: 'setAppearance'; appearance: Appearance }
  | { type: 'setAccentColor'; accentColor: AccentColor }
  | { type: 'setQvMinimum'; minimum: number }
  | { type: 'setZoomPercent'; zoomPercent: number }
  | { type: 'setJournalReminder'; enabled?: boolean; days?: number; snoozedUntil?: string | null }
  | {
      type: 'windowsSettings';
      change: Partial<Pick<AppState, 'dot' | 'reminderTime' | 'windowsFocus'>>;
      keepDotPrefs?: boolean;
    }
  | { type: 'setDotPrefs'; change: Partial<DotPreferences> }
  | { type: 'resetDotPrefs' }
  | { type: 'setAutoTerms'; enabled: boolean }
  | { type: 'navigate'; view: View }
  | { type: 'showBackups' }
  | { type: 'showDotSettings' }
  | { type: 'showJournalReminderSettings' }
  | { type: 'showMcp' }
  | { type: 'selectSettingsTab'; tab: SettingsTab }
  | { type: 'mcpStatus'; status: McpStatus }
  | { type: 'mcpJournalApplied'; journal: JournalDetail }
  | { type: 'selectRibbonTab'; tab: RibbonTab }
  | { type: 'openBackstage'; page?: BackstagePage }
  | { type: 'closeBackstage' }
  | { type: 'setSaveStatus'; journalId: string; status: SaveStatus }
  | { type: 'journalDetailWriteStarted'; journalId: string }
  | { type: 'journalDetailWriteFinished'; journalId: string; error?: string }
  | { type: 'notice'; text: string | null }
  | { type: 'requestFocus'; target: AppState['focusRequest'] }
  | { type: 'journalStatusPending'; id: string; pending: boolean }
  | { type: 'projectState'; project: ProjectInfo | null; recent: RecentProject[]; suggestedLocation: string }
  | { type: 'projectOpened'; project: ProjectInfo }
  | { type: 'projectClosed' }
  | { type: 'profileUpdated'; profile: ProjectInfo['profile'] }
  | { type: 'uekSettingsUpdated'; settings: UekSettings }
  | { type: 'uekLive'; id: string; analysis: UekAnalysis }
  | { type: 'openWizard' }
  | { type: 'closeWizard' }
  | { type: 'journalsLoaded'; journals: JournalSummary[] }
  | { type: 'journalUpserted'; journal: JournalSummary }
  | { type: 'journalRemoved'; id: string }
  | { type: 'journalOpened'; journal: JournalDetail }
  | { type: 'openJournalTemplates' }
  | { type: 'closeJournalTemplates' }
  | { type: 'toggleJournalDetails' }
  | { type: 'openJournalSectionForm'; sectionId?: string }
  | { type: 'closeJournalSectionForm' }
  // Strg+N (AJ-17): Anlegen gestartet / Titel im Platzhalter / angelegt /
  // fehlgeschlagen / Titel vom neuen Journal übernommen
  | { type: 'journalCreating' }
  | { type: 'journalCreatingTitle'; title: string }
  | { type: 'journalCreated'; journal: JournalDetail }
  | { type: 'journalCreateFailed' }
  | { type: 'newJournalTitleTaken' }
  | { type: 'journalTouched'; journalId: string }
  | { type: 'pristineDiscarded'; journalId: string }
  | { type: 'journalClosed' }
  | { type: 'taxonomyLoaded'; taxonomy: Taxonomy }
  | { type: 'templatesLoaded'; templates: TemplateOverview }
  | { type: 'linksLoaded'; journalId: string; links: JournalLinks }
  | { type: 'fachbuchChanged'; change: Partial<FachbuchState> }
  | { type: 'setJournalFilter'; filter: Partial<JournalFilter> }
  | { type: 'openQuickSearch' }
  | { type: 'closeQuickSearch' }
  | { type: 'openCrossRef'; source: 'ribbon' | 'brackets' }
  | { type: 'closeCrossRef' }
  | { type: 'openMerkstelleDialog' }
  | { type: 'revealMerkstelle'; id: string | null }
  | { type: 'closeMerkstelleDialog' }
  | ({ type: 'openExport' } & ExportDialogState)
  | { type: 'closeExport' }
  | {
      type: 'collectionChanged';
      change: Partial<CollectionState>;
      mode?: CollectionMode;
      initial?: CollectionState;
    }
  | { type: 'openArchive'; mode: ArchiveDialogMode }
  | { type: 'closeArchive' }
  | { type: 'openRestore'; backupId: string }
  | { type: 'closeRestore' }
  // Projektübergabe gespeichert bzw. Erinnerung ausgeblendet (AJ-15)
  | { type: 'exportRecorded'; lastExportAt: string }
  | { type: 'exportReminderSnoozed'; until: string };

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setAppearance':
      return { ...state, appearance: action.appearance };
    case 'setAccentColor':
      return { ...state, accentColor: action.accentColor };
    case 'setQvMinimum':
      return { ...state, qvMinimum: action.minimum };
    case 'setZoomPercent': {
      const clamped = Math.max(80, Math.min(150, Math.round(action.zoomPercent)));
      return { ...state, zoomPercent: clamped };
    }
    case 'windowsSettings': {
      const nextDot = action.change.dot;
      // Vorgaben nur bei einem echten Moduswechsel laden. «Aus» und zurück
      // behält die eigenen Feineinstellungen.
      const nextMode = nextDot === undefined || nextDot === 'aus' ? state.dotPrefsMode : nextDot;
      const shouldPreset = !action.keepDotPrefs && nextMode !== state.dotPrefsMode;
      return {
        ...state,
        ...action.change,
        dotPrefs: shouldPreset ? dotPresetForMode(nextMode) : state.dotPrefs,
        dotPrefsMode: nextMode,
        dotChoiceMade: state.dotChoiceMade || nextDot !== undefined,
      };
    }
    case 'setDotPrefs':
      return {
        ...state,
        dotPrefs: { ...state.dotPrefs, ...action.change },
      };
    case 'resetDotPrefs':
      return {
        ...state,
        dotPrefs: dotPresetForMode(state.dotPrefsMode),
      };
    case 'setAutoTerms':
      return {
        ...state,
        autoTerms: action.enabled,
        // Ausgeschaltet: eine gewählte Fachbegriff-Ansicht im Fachbuch verlassen
        fachbuch:
          !action.enabled && (state.fachbuch.scope.kind === 'term' || state.fachbuch.scope.kind === 'terms')
            ? { ...state.fachbuch, scope: { kind: 'contents' }, query: '' }
            : state.fachbuch,
      };
    case 'setJournalReminder':
      return {
        ...state,
        ...(action.enabled !== undefined ? { journalReminderEnabled: action.enabled } : {}),
        ...(action.days !== undefined
          ? {
              journalReminderDays: Math.max(
                JOURNAL_REMINDER.minDays,
                Math.min(JOURNAL_REMINDER.maxDays, Math.round(action.days)),
              ),
            }
          : {}),
        ...(action.snoozedUntil !== undefined ? { journalReminderSnoozedUntil: action.snoozedUntil } : {}),
      };
    case 'navigate':
      // Navigieren schliesst das Datei-Menü, wie in Office. Wer während des
      // Anlegens wegnavigiert, will das neue Journal nicht mehr öffnen.
      return {
        ...state,
        view: action.view,
        // Ausserhalb des Journals sind «Einfügen» und «Tabelle» ohne Ziel:
        // zurück auf «Start» mit Suche und Filtern (AJ-25, ruhiges Dashboard)
        ribbonTab:
          action.view !== 'journal' && (state.ribbonTab === 'einfuegen' || state.ribbonTab === 'tabelle')
            ? 'start'
            : state.ribbonTab,
        backstage: null,
        notice: null,
        creatingJournal: null,
        journalSectionForm: null,
      };
    case 'showBackups':
      return {
        ...reducer(state, { type: 'navigate', view: 'einstellungen' }),
        settingsTab: 'project',
        focusRequest: 'settings-backups',
      };
    case 'showDotSettings':
      return {
        ...reducer(state, { type: 'navigate', view: 'einstellungen' }),
        settingsTab: 'dot',
      };
    case 'showJournalReminderSettings':
      return {
        ...reducer(state, { type: 'navigate', view: 'einstellungen' }),
        settingsTab: 'general',
        focusRequest: 'settings-journal-reminder',
      };
    case 'showMcp':
      return {
        ...reducer(state, { type: 'navigate', view: 'einstellungen' }),
        settingsTab: 'mcp',
        focusRequest: 'settings-mcp',
      };
    case 'selectSettingsTab':
      return { ...state, settingsTab: action.tab };
    case 'mcpStatus':
      return { ...state, mcp: action.status };
    case 'mcpJournalApplied': {
      const { sections, createdAt, ...summary } = action.journal;
      const updated = reducer(state, { type: 'journalUpserted', journal: summary });
      return updated.openJournal?.id === summary.id
        ? {
            ...updated,
            openJournal: { ...summary, sections, createdAt },
            saveStatus: { kind: 'saved', at: Date.parse(summary.updatedAt) },
          }
        : updated;
    }
    case 'selectRibbonTab':
      return { ...state, ribbonTab: action.tab };
    case 'openBackstage':
      return { ...state, backstage: action.page ?? 'neu' };
    case 'closeBackstage':
      return { ...state, backstage: null };
    case 'setSaveStatus':
      return state.openJournal?.id === action.journalId ? { ...state, saveStatus: action.status } : state;
    case 'journalStatusPending':
      return {
        ...state,
        journalStatusPending: action.pending
          ? [...state.journalStatusPending, action.id]
          : state.journalStatusPending.filter((id) => id !== action.id),
      };
    case 'journalDetailWriteStarted':
      if (state.openJournal?.id !== action.journalId) return state;
      return { ...state, journalDetailSave: { active: state.journalDetailSave.active + 1, error: null } };
    case 'journalDetailWriteFinished':
      if (state.openJournal?.id !== action.journalId || !state.journalDetailSave.active) return state;
      return {
        ...state,
        journalDetailSave: {
          active: state.journalDetailSave.active - 1,
          error: action.error ?? state.journalDetailSave.error,
        },
      };
    case 'notice':
      return { ...state, notice: action.text };
    case 'requestFocus':
      return {
        ...state,
        focusRequest: action.target,
        journalDetailsOpen: state.journalDetailsOpen || !!action.target?.startsWith('journal-'),
      };
    case 'projectState':
      return {
        ...state,
        project: action.project,
        recent: action.recent,
        suggestedLocation: action.suggestedLocation,
        projectLoaded: true,
      };
    case 'projectOpened': {
      const p = action.project;
      const recent = [
        { path: p.path, title: p.title, lastOpened: new Date().toISOString() },
        ...state.recent.filter((r) => r.path.toLowerCase() !== p.path.toLowerCase()),
      ].slice(0, 10);
      return {
        ...state,
        project: p,
        projectEpoch: state.projectEpoch + 1,
        recent,
        wizardOpen: false,
        backstage: null,
        view: 'start',
        saveStatus: { kind: 'idle' },
        journalDetailSave: NO_DETAIL_WRITES,
        journals: [],
        journalsLoaded: false,
        openJournal: null,
        journalTemplatesOpen: false,
        journalDetailsOpen: false,
        journalSectionForm: null,
        creatingJournal: null,
        newJournalTitle: null,
        pristineJournalId: null,
        openJournalLinks: EMPTY_LINKS,
        taxonomy: EMPTY_TAXONOMY,
        templates: EMPTY_TEMPLATES,
        fachbuch: INITIAL_FACHBUCH,
        journalFilter: DEFAULT_FILTER,
        quickSearchOpen: false,
        crossRef: null,
        merkstelleDialog: false,
        revealMerkstelle: null,
        exportDialog: null,
        collection: INITIAL_COLLECTION,
        qvCollection: null,
        notice: p.migratedFromVersion
          ? 'Projekt auf das neue Datenformat aktualisiert. Eine Sicherung liegt im Ordner «backups».'
          : null,
      };
    }
    case 'projectClosed':
      return {
        ...state,
        project: null,
        backstage: null,
        view: 'start',
        saveStatus: { kind: 'idle' },
        journalDetailSave: NO_DETAIL_WRITES,
        notice: null,
        journals: [],
        journalsLoaded: false,
        openJournal: null,
        journalTemplatesOpen: false,
        journalDetailsOpen: false,
        journalSectionForm: null,
        creatingJournal: null,
        newJournalTitle: null,
        pristineJournalId: null,
        openJournalLinks: EMPTY_LINKS,
        taxonomy: EMPTY_TAXONOMY,
        templates: EMPTY_TEMPLATES,
        fachbuch: INITIAL_FACHBUCH,
        journalFilter: DEFAULT_FILTER,
        quickSearchOpen: false,
        crossRef: null,
        merkstelleDialog: false,
        revealMerkstelle: null,
        exportDialog: null,
        collection: INITIAL_COLLECTION,
        qvCollection: null,
      };
    case 'profileUpdated':
      return state.project ? { ...state, project: { ...state.project, profile: action.profile } } : state;
    case 'openWizard':
      return { ...state, wizardOpen: true, backstage: null };
    case 'closeWizard':
      return { ...state, wizardOpen: false };
    case 'uekSettingsUpdated':
      return state.project
        ? { ...state, project: { ...state.project, uekSettings: action.settings } }
        : state;
    case 'uekLive':
      return state.openJournal?.id === action.id
        ? { ...state, uekLive: { id: action.id, analysis: action.analysis } }
        : state;
    case 'journalsLoaded':
      return { ...state, journals: action.journals, journalsLoaded: true };
    case 'journalUpserted': {
      const j = action.journal;
      const exists = state.journals.some((x) => x.id === j.id);
      const journals = exists ? state.journals.map((x) => (x.id === j.id ? j : x)) : [j, ...state.journals];
      // Geöffnetes Journal mit neuen Metadaten aktualisieren (Inhalt bleibt)
      const openJournal = state.openJournal?.id === j.id ? { ...state.openJournal, ...j } : state.openJournal;
      // Gespeicherte Änderung: Ab jetzt ist das neue Journal ein Entwurf
      const pristineJournalId = state.pristineJournalId === j.id ? null : state.pristineJournalId;
      return { ...state, journals: sortJournals(journals), openJournal, pristineJournalId };
    }
    case 'journalRemoved': {
      // Rückverweise auf das gelöschte Journal aus der Anzeige entfernen
      // (der Hauptprozess hat Verknüpfungen und Text-Links bereits gelöscht)
      const drop = (l: JournalLinks['linked']) => l.filter((x) => x.id !== action.id);
      return {
        ...state,
        openJournalLinks: {
          linked: drop(state.openJournalLinks.linked),
          mentionedIn: drop(state.openJournalLinks.mentionedIn),
        },
        journals: state.journals.filter((x) => x.id !== action.id),
        pristineJournalId: state.pristineJournalId === action.id ? null : state.pristineJournalId,
        // Gelöschtes Journal auch aus der Zusammenstellung für das Sammel-DOCX
        collection: state.collection.ids.includes(action.id)
          ? { ...state.collection, ids: state.collection.ids.filter((x) => x !== action.id) }
          : state.collection,
        openJournal: state.openJournal?.id === action.id ? null : state.openJournal,
        saveStatus: state.openJournal?.id === action.id ? { kind: 'idle' } : state.saveStatus,
        journalDetailSave: state.openJournal?.id === action.id ? NO_DETAIL_WRITES : state.journalDetailSave,
        view: state.openJournal?.id === action.id ? (state.openJournal.uek ? 'uek' : 'journale') : state.view,
      };
    }
    case 'openJournalTemplates':
      return state.project && !state.creatingJournal ? { ...state, journalTemplatesOpen: true } : state;
    case 'closeJournalTemplates':
      return { ...state, journalTemplatesOpen: false };
    case 'toggleJournalDetails':
      return { ...state, journalDetailsOpen: !state.journalDetailsOpen };
    case 'openJournalSectionForm':
      return { ...state, journalSectionForm: { sectionId: action.sectionId } };
    case 'closeJournalSectionForm':
      return { ...state, journalSectionForm: null };
    case 'journalCreating':
      // Bisheriges Journal sofort ausblenden (es speichert beim Ausblenden
      // Ausstehendes), Platzhalter mit leerem Titelfeld zeigen
      return {
        ...state,
        // Aus einem Journal heraus: das bisherige ist ausgeblendet → Liste
        creatingJournal: { title: '', returnView: state.view === 'journal' ? 'journale' : state.view },
        journalTemplatesOpen: false,
        journalDetailsOpen: false,
        journalSectionForm: null,
        newJournalTitle: null,
        openJournal: null,
        openJournalLinks: EMPTY_LINKS,
        view: 'journal',
        backstage: null,
        notice: null,
        saveStatus: { kind: 'idle' },
        journalDetailSave: NO_DETAIL_WRITES,
      };
    case 'journalCreatingTitle':
      if (state.creatingJournal)
        return { ...state, creatingJournal: { ...state.creatingJournal, title: action.title } };
      // Taste kam an, nachdem das Journal angelegt, aber bevor es angezeigt
      // wurde: in den zu übernehmenden Titel, damit nichts verloren geht
      if (state.newJournalTitle)
        return { ...state, newJournalTitle: { ...state.newJournalTitle, title: action.title } };
      return state;
    case 'journalCreated': {
      // Mit schon getipptem Titel wird gleich gespeichert: sofort ein Entwurf
      const typed = Boolean(state.creatingJournal?.title);
      if (typed) {
        const withList = reducer(state, { type: 'journalUpserted', journal: action.journal });
        return {
          ...reducer(withList, { type: 'journalOpened', journal: action.journal }),
          saveStatus: { kind: 'pending' as const },
          newJournalTitle: { journalId: action.journal.id, title: state.creatingJournal!.title },
        };
      }
      // Noch unberührt: nicht in die Listen, kein «Gespeichert». Inzwischen
      // wegnavigiert? Dann verwirft die App-Shell es gleich wieder.
      if (!state.creatingJournal) return { ...state, pristineJournalId: action.journal.id };
      return {
        ...reducer(state, { type: 'journalOpened', journal: action.journal }),
        saveStatus: { kind: 'idle' as const },
        newJournalTitle: { journalId: action.journal.id, title: '' },
        pristineJournalId: action.journal.id,
      };
    }
    case 'journalTouched':
      return state.pristineJournalId === action.journalId ? { ...state, pristineJournalId: null } : state;
    case 'pristineDiscarded':
      return state.pristineJournalId === action.journalId ? { ...state, pristineJournalId: null } : state;
    case 'journalCreateFailed':
      // Zurück, woher man kam (Start bleibt Start) – nicht stillschweigend in
      // die Journalliste, als wäre «Neues Journal» nur eine Navigation
      return state.creatingJournal
        ? {
            ...state,
            creatingJournal: null,
            view: state.view === 'journal' ? state.creatingJournal.returnView : state.view,
          }
        : state;
    case 'newJournalTitleTaken':
      return { ...state, newJournalTitle: null };
    case 'journalOpened':
      return {
        ...state,
        creatingJournal: null,
        uekLive: undefined,
        openJournal: action.journal,
        journalDetailsOpen: state.openJournal?.id === action.journal.id && state.journalDetailsOpen,
        journalSectionForm: null,
        // Gleiches Journal erneut geöffnet: bisherige Anzeige behalten, bis neu geladen
        openJournalLinks: state.openJournal?.id === action.journal.id ? state.openJournalLinks : EMPTY_LINKS,
        view: 'journal',
        backstage: null,
        saveStatus: { kind: 'saved', at: Date.parse(action.journal.updatedAt) },
        journalDetailSave: NO_DETAIL_WRITES,
      };
    case 'journalClosed':
      return {
        ...state,
        openJournal: null,
        openJournalLinks: EMPTY_LINKS,
        saveStatus: { kind: 'idle' },
        journalDetailSave: NO_DETAIL_WRITES,
      };
    case 'templatesLoaded':
      return { ...state, templates: action.templates };
    case 'taxonomyLoaded':
      return { ...state, taxonomy: action.taxonomy };
    case 'linksLoaded':
      // Antwort für ein inzwischen geschlossenes Journal verwerfen (Wettlauf beim schnellen Wechseln)
      return state.openJournal?.id === action.journalId
        ? { ...state, openJournalLinks: action.links }
        : state;
    case 'fachbuchChanged':
      return { ...state, fachbuch: { ...state.fachbuch, ...action.change } };
    case 'setJournalFilter':
      return { ...state, journalFilter: { ...state.journalFilter, ...action.filter } };
    case 'openQuickSearch':
      return { ...state, quickSearchOpen: true, backstage: null };
    case 'closeQuickSearch':
      return { ...state, quickSearchOpen: false };
    case 'openCrossRef':
      return { ...state, crossRef: { source: action.source } };
    case 'closeCrossRef':
      return { ...state, crossRef: null };
    case 'openMerkstelleDialog':
      return { ...state, merkstelleDialog: true };
    case 'closeMerkstelleDialog':
      return { ...state, merkstelleDialog: false };
    case 'revealMerkstelle':
      return { ...state, revealMerkstelle: action.id };
    case 'openExport':
      // Ohne Journal kein Dialog; das Datei-Menü schliesst (wie beim Navigieren)
      return action.journalIds.length || action.book
        ? {
            ...state,
            exportDialog: {
              journalIds: action.journalIds,
              ...(action.format && { format: action.format }),
              ...(action.collection && { collection: action.collection }),
              ...(action.book && { book: action.book }),
              ...(!action.collection &&
                !action.book &&
                (action.uek || state.journals.some((j) => j.id === action.journalIds[0] && j.uek)) && {
                  uek: action.uek ?? 'choose',
                }),
            },
            backstage: null,
          }
        : state;
    case 'closeExport':
      return { ...state, exportDialog: null };
    case 'collectionChanged':
      return action.mode === 'qv'
        ? {
            ...state,
            qvCollection: {
              ...(state.qvCollection ?? action.initial ?? INITIAL_COLLECTION),
              ...action.change,
            },
          }
        : { ...state, collection: { ...state.collection, ...action.change } };
    case 'openArchive':
      // Das Datei-Menü schliesst; ein offener Word-Exportdialog ebenso (nur ein Dialog zugleich)
      return { ...state, archiveDialog: action.mode, backstage: null, exportDialog: null };
    case 'closeArchive':
      return { ...state, archiveDialog: null };
    case 'openRestore':
      // Wie bei der Übergabe: nur ein Dialog zugleich, Datei-Menü schliesst
      return {
        ...state,
        restoreDialog: { backupId: action.backupId },
        backstage: null,
        exportDialog: null,
        archiveDialog: null,
      };
    case 'closeRestore':
      return { ...state, restoreDialog: null };
    case 'exportRecorded':
      return state.project
        ? {
            ...state,
            project: { ...state.project, lastExportAt: action.lastExportAt, exportReminderUntil: null },
          }
        : state;
    case 'exportReminderSnoozed':
      return state.project
        ? { ...state, project: { ...state.project, exportReminderUntil: action.until } }
        : state;
  }
}

// Anzahl Journale für die Anzeige. Sobald die Liste geladen ist, zählt sie –
// sie wird bei jedem Anlegen/Duplizieren/Löschen nachgeführt. Der Wert aus
// ProjectInfo stammt vom Öffnen des Projekts und veraltet danach (Bug: «0»
// in den Einstellungen trotz vorhandener Journale).
export function journalCounts(state: AppState): { total: number; archived: number } {
  if (!state.journalsLoaded) return { total: state.project?.journalCount ?? 0, archived: 0 };
  const reports = learningReports(state.journals);
  return {
    total: reports.length,
    archived: reports.filter((j) => j.status === 'archived').length,
  };
}

// Neuestes Arbeitsdatum zuerst, bei Gleichstand zuletzt geändert zuerst
export function sortJournals(list: JournalSummary[]): JournalSummary[] {
  return [...list].sort(
    (a, b) => b.workDate.localeCompare(a.workDate) || b.updatedAt.localeCompare(a.updatedAt),
  );
}

export const VIEW_LABELS: Record<View, string> = {
  start: 'Start',
  journale: 'Journale',
  uek: 'üK-Arbeiten',
  journal: 'Journal',
  fachbuch: 'Fachbuch',
  export: 'Export',
  einstellungen: 'Einstellungen',
};
