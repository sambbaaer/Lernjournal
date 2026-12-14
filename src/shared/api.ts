// Form der Brücke, die das Preload-Skript als `window.lernjournal` bereitstellt.
// Bewusst fachlich benannt (project.open), nicht technisch (invoke(channel)):
// Die Oberfläche kann keine beliebigen Kanäle ansprechen.
import type { ArchiveProgress } from './archive';
import type { ContextMenuInfo } from './context-menu';
import type { IpcChannel, IpcRequest, IpcResponse, IpcResult } from './ipc';

type Call<C extends IpcChannel> =
  undefined extends IpcRequest<C>
    ? (req?: IpcRequest<C>) => Promise<IpcResult<IpcResponse<C>>>
    : (req: IpcRequest<C>) => Promise<IpcResult<IpcResponse<C>>>;

export interface LernjournalApi {
  app: {
    setFullScreen: Call<'app:setFullScreen'>;
    setTaskbarBadge: Call<'app:setTaskbarBadge'>;
    takeLaunch: Call<'app:takeLaunch'>;
    writingTimer: Call<'app:writingTimer'>;
    openFocusSettings: Call<'app:openFocusSettings'>;
    scheduleReminder: Call<'app:scheduleReminder'>;
    getInfo: Call<'app:getInfo'>;
    closeReady: Call<'app:closeReady'>;
    pasteInEditor: Call<'app:pasteInEditor'>;
    notifyJournalReminder: Call<'app:notifyJournalReminder'>;
    editCommand: Call<'app:editCommand'>;
    spelling: Call<'app:spelling'>;
    setTitleBarColor: Call<'app:setTitleBarColor'>;
    // Rechtsklick in der Oberfläche: Angaben von Chromium (Rechtschreibung, Bearbeiten)
    onContextMenu(listener: (info: ContextMenuInfo) => void): () => void;
    // Der Hauptprozess meldet «Fenster wird geschlossen – bitte speichern».
    // Gibt eine Funktion zum Abmelden zurück.
    onBeforeClose(listener: () => void): () => void;
    onLaunchAction(listener: () => void): () => void;
    onTimerChanged(listener: () => void): () => void;
  };
  project: {
    getState: Call<'project:getState'>;
    chooseFolder: Call<'project:chooseFolder'>;
    inspectFolder: Call<'project:inspectFolder'>;
    create: Call<'project:create'>;
    open: Call<'project:open'>;
    close: Call<'project:close'>;
    showFolder: Call<'project:showFolder'>;
    // Erinnerung an die Projektübergabe ausblenden (AJ-15)
    snoozeExportReminder: Call<'project:snoozeExportReminder'>;
    updateUekSettings: Call<'project:updateUekSettings'>;
  };
  profile: {
    update: Call<'profile:update'>;
  };
  media: {
    add: Call<'media:add'>;
  };
  photoInbox: {
    getState: Call<'photoInbox:getState'>;
    list: Call<'photoInbox:list'>;
    chooseFolder: Call<'photoInbox:chooseFolder'>;
    useSuggestion: Call<'photoInbox:useSuggestion'>;
    clearFolder: Call<'photoInbox:clearFolder'>;
    showFolder: Call<'photoInbox:showFolder'>;
    readFile: Call<'photoInbox:readFile'>;
  };
  webLink: {
    preview: Call<'weblink:preview'>;
  };
  template: {
    overview: Call<'template:overview'>;
    save: Call<'template:save'>;
    delete: Call<'template:delete'>;
    setDefault: Call<'template:setDefault'>;
    dismissSuggestion: Call<'template:dismissSuggestion'>;
  };
  journal: {
    list: Call<'journal:list'>;
    get: Call<'journal:get'>;
    create: Call<'journal:create'>;
    createUek: Call<'journal:createUek'>;
    updateMeta: Call<'journal:updateMeta'>;
    updateSections: Call<'journal:updateSections'>;
    setStatus: Call<'journal:setStatus'>;
    setQvSelected: Call<'journal:setQvSelected'>;
    duplicate: Call<'journal:duplicate'>;
    delete: Call<'journal:delete'>;
    discardUntouched: Call<'journal:discardUntouched'>;
    setCategories: Call<'journal:setCategories'>;
    setTags: Call<'journal:setTags'>;
    // Verknüpfungen (AJ-10)
    links: Call<'journal:links'>;
    link: Call<'journal:link'>;
    unlink: Call<'journal:unlink'>;
  };
  // Fachbuch-Suche (AJ-11)
  search: {
    query: Call<'search:query'>;
    rebuild: Call<'search:rebuild'>;
    merkstellen: Call<'merkstellen:list'>;
    fachbegriffe: Call<'fachwissen:scan'>;
  };
  mcp: {
    status: Call<'mcp:status'>;
    setActive: Call<'mcp:setActive'>;
    setDrafts: Call<'mcp:setDrafts'>;
    copy: Call<'mcp:copy'>;
    decide: Call<'mcp:decide'>;
    setAutoStart: Call<'mcp:setAutoStart'>;
    renewToken: Call<'mcp:renewToken'>;
    saveClaudeExtension: Call<'mcp:saveClaudeExtension'>;
    onChanged: (listener: () => void) => () => void;
  };
  // Word-Export (AJ-12 Einzel-DOCX, AJ-13 Sammel-DOCX)
  export: {
    uek: Call<'export:uek'>;
    book: Call<'export:book'>;
    journalDocx: Call<'export:journalDocx'>;
    journalPdf: Call<'export:journalPdf'>;
    collectionDocx: Call<'export:collectionDocx'>;
    collectionPdf: Call<'export:collectionPdf'>;
    showFile: Call<'export:showFile'>;
  };
  // Projektübergabe .ajournal (AJ-14)
  archive: {
    export: Call<'archive:export'>;
    showFile: Call<'archive:showFile'>;
    chooseImport: Call<'archive:chooseImport'>;
    chooseImportTarget: Call<'archive:chooseImportTarget'>;
    import: Call<'archive:import'>;
    // Fortschritt einer laufenden Übergabe, eines Imports oder einer
    // Wiederherstellung (AJ-15). Gibt eine Funktion zum Abmelden zurück.
    onProgress(listener: (progress: ArchiveProgress) => void): () => void;
  };
  // Sicherungen und Wiederherstellung (AJ-15)
  backup: {
    list: Call<'backup:list'>;
    create: Call<'backup:create'>;
    preview: Call<'backup:preview'>;
    chooseRestoreTarget: Call<'backup:chooseRestoreTarget'>;
    restore: Call<'backup:restore'>;
  };
  taxonomy: {
    list: Call<'taxonomy:list'>;
    createCategory: Call<'category:create'>;
    addSuggestions: Call<'category:addSuggestions'>;
    rename: Call<'taxonomy:rename'>;
    merge: Call<'taxonomy:merge'>;
    delete: Call<'taxonomy:delete'>;
  };
}
