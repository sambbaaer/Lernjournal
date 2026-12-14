// Preload-Skript: läuft VOR der Oberfläche, in einer eigenen, isolierten Welt.
// Es stellt der Oberfläche genau eine Sache bereit: `window.lernjournal`.
//
// Wichtig: Wir reichen NIE ipcRenderer selbst weiter (sonst könnte die Seite
// beliebige Kanäle aufrufen), sondern nur fertige, benannte Funktionen.
import { contextBridge, ipcRenderer } from 'electron';
import type { LernjournalApi } from '@shared/api';
import { sanitizeContextMenuInfo } from '@shared/context-menu';

const api: LernjournalApi = {
  app: {
    setFullScreen: (req) => ipcRenderer.invoke('app:setFullScreen', req),
    setTaskbarBadge: (req) => ipcRenderer.invoke('app:setTaskbarBadge', req),
    takeLaunch: (req) => ipcRenderer.invoke('app:takeLaunch', req),
    writingTimer: (req) => ipcRenderer.invoke('app:writingTimer', req),
    openFocusSettings: (req) => ipcRenderer.invoke('app:openFocusSettings', req),
    scheduleReminder: (req) => ipcRenderer.invoke('app:scheduleReminder', req),
    getInfo: () => ipcRenderer.invoke('app:getInfo'),
    closeReady: (req) => ipcRenderer.invoke('app:closeReady', req),
    pasteInEditor: (req) => ipcRenderer.invoke('app:pasteInEditor', req),
    notifyJournalReminder: (req) => ipcRenderer.invoke('app:notifyJournalReminder', req),
    editCommand: (req) => ipcRenderer.invoke('app:editCommand', req),
    spelling: (req) => ipcRenderer.invoke('app:spelling', req),
    setTitleBarColor: (req) => ipcRenderer.invoke('app:setTitleBarColor', req),
    // Rechtsklick: nur die erwarteten, begrenzten Felder weitergeben
    onContextMenu: (listener) => {
      const wrapped = (_e: unknown, info: unknown) => listener(sanitizeContextMenuInfo(info));
      ipcRenderer.on('lj:context-menu', wrapped);
      return () => ipcRenderer.removeListener('lj:context-menu', wrapped);
    },
    // Nur dieses eine Ereignis vom Hauptprozess, ohne Ereignisdaten weiterzugeben
    onBeforeClose: (listener) => {
      const wrapped = () => listener();
      ipcRenderer.on('lj:before-close', wrapped);
      return () => ipcRenderer.removeListener('lj:before-close', wrapped);
    },
    onLaunchAction: (listener) => {
      const wrapped = () => listener();
      ipcRenderer.on('lj:launch-action', wrapped);
      return () => ipcRenderer.removeListener('lj:launch-action', wrapped);
    },
    onTimerChanged: (listener) => {
      const wrapped = () => listener();
      ipcRenderer.on('lj:timer-changed', wrapped);
      return () => ipcRenderer.removeListener('lj:timer-changed', wrapped);
    },
  },
  project: {
    getState: () => ipcRenderer.invoke('project:getState'),
    chooseFolder: (req) => ipcRenderer.invoke('project:chooseFolder', req),
    inspectFolder: (req) => ipcRenderer.invoke('project:inspectFolder', req),
    create: (req) => ipcRenderer.invoke('project:create', req),
    open: (req) => ipcRenderer.invoke('project:open', req),
    close: () => ipcRenderer.invoke('project:close'),
    showFolder: () => ipcRenderer.invoke('project:showFolder'),
    snoozeExportReminder: () => ipcRenderer.invoke('project:snoozeExportReminder'),
    updateUekSettings: (req) => ipcRenderer.invoke('project:updateUekSettings', req),
  },
  profile: {
    update: (req) => ipcRenderer.invoke('profile:update', req),
  },
  media: {
    add: (req) => ipcRenderer.invoke('media:add', req),
  },
  photoInbox: {
    getState: () => ipcRenderer.invoke('photoInbox:getState'),
    list: () => ipcRenderer.invoke('photoInbox:list'),
    chooseFolder: () => ipcRenderer.invoke('photoInbox:chooseFolder'),
    useSuggestion: (req) => ipcRenderer.invoke('photoInbox:useSuggestion', req),
    clearFolder: () => ipcRenderer.invoke('photoInbox:clearFolder'),
    showFolder: () => ipcRenderer.invoke('photoInbox:showFolder'),
    readFile: (req) => ipcRenderer.invoke('photoInbox:readFile', req),
  },
  webLink: {
    preview: (req) => ipcRenderer.invoke('weblink:preview', req),
  },
  template: {
    overview: () => ipcRenderer.invoke('template:overview'),
    save: (req) => ipcRenderer.invoke('template:save', req),
    delete: (req) => ipcRenderer.invoke('template:delete', req),
    setDefault: (req) => ipcRenderer.invoke('template:setDefault', req),
    dismissSuggestion: (req) => ipcRenderer.invoke('template:dismissSuggestion', req),
  },
  journal: {
    list: (req) => ipcRenderer.invoke('journal:list', req),
    get: (req) => ipcRenderer.invoke('journal:get', req),
    create: (req) => ipcRenderer.invoke('journal:create', req),
    createUek: (req) => ipcRenderer.invoke('journal:createUek', req),
    updateMeta: (req) => ipcRenderer.invoke('journal:updateMeta', req),
    updateSections: (req) => ipcRenderer.invoke('journal:updateSections', req),
    setStatus: (req) => ipcRenderer.invoke('journal:setStatus', req),
    setQvSelected: (req) => ipcRenderer.invoke('journal:setQvSelected', req),
    duplicate: (req) => ipcRenderer.invoke('journal:duplicate', req),
    delete: (req) => ipcRenderer.invoke('journal:delete', req),
    discardUntouched: (req) => ipcRenderer.invoke('journal:discardUntouched', req),
    setCategories: (req) => ipcRenderer.invoke('journal:setCategories', req),
    setTags: (req) => ipcRenderer.invoke('journal:setTags', req),
    links: (req) => ipcRenderer.invoke('journal:links', req),
    link: (req) => ipcRenderer.invoke('journal:link', req),
    unlink: (req) => ipcRenderer.invoke('journal:unlink', req),
  },
  search: {
    query: (req) => ipcRenderer.invoke('search:query', req),
    rebuild: () => ipcRenderer.invoke('search:rebuild'),
    merkstellen: () => ipcRenderer.invoke('merkstellen:list'),
    fachbegriffe: () => ipcRenderer.invoke('fachwissen:scan'),
  },
  mcp: {
    status: () => ipcRenderer.invoke('mcp:status'),
    setActive: (req) => ipcRenderer.invoke('mcp:setActive', req),
    setDrafts: (req) => ipcRenderer.invoke('mcp:setDrafts', req),
    copy: (req) => ipcRenderer.invoke('mcp:copy', req),
    decide: (req) => ipcRenderer.invoke('mcp:decide', req),
    setAutoStart: (req) => ipcRenderer.invoke('mcp:setAutoStart', req),
    renewToken: () => ipcRenderer.invoke('mcp:renewToken'),
    saveClaudeExtension: () => ipcRenderer.invoke('mcp:saveClaudeExtension'),
    onChanged: (listener) => {
      const wrapped = () => listener();
      ipcRenderer.on('lj:mcp-changed', wrapped);
      return () => ipcRenderer.removeListener('lj:mcp-changed', wrapped);
    },
  },
  export: {
    uek: (req) => ipcRenderer.invoke('export:uek', req),
    book: (req) => ipcRenderer.invoke('export:book', req),
    journalDocx: (req) => ipcRenderer.invoke('export:journalDocx', req),
    journalPdf: (req) => ipcRenderer.invoke('export:journalPdf', req),
    collectionDocx: (req) => ipcRenderer.invoke('export:collectionDocx', req),
    collectionPdf: (req) => ipcRenderer.invoke('export:collectionPdf', req),
    showFile: () => ipcRenderer.invoke('export:showFile'),
  },
  archive: {
    export: () => ipcRenderer.invoke('archive:export'),
    showFile: () => ipcRenderer.invoke('archive:showFile'),
    chooseImport: (req) => ipcRenderer.invoke('archive:chooseImport', req),
    chooseImportTarget: () => ipcRenderer.invoke('archive:chooseImportTarget'),
    import: () => ipcRenderer.invoke('archive:import'),
    // Nur dieses Ereignis, und nur die zwei erwarteten Felder weitergeben
    onProgress: (listener) => {
      const wrapped = (_e: unknown, p: { step?: unknown; percent?: unknown } | undefined) =>
        listener({
          step: typeof p?.step === 'string' ? p.step.slice(0, 200) : '',
          percent: typeof p?.percent === 'number' ? p.percent : null,
        });
      ipcRenderer.on('lj:archive-progress', wrapped);
      return () => ipcRenderer.removeListener('lj:archive-progress', wrapped);
    },
  },
  backup: {
    list: () => ipcRenderer.invoke('backup:list'),
    create: () => ipcRenderer.invoke('backup:create'),
    preview: (req) => ipcRenderer.invoke('backup:preview', req),
    chooseRestoreTarget: (req) => ipcRenderer.invoke('backup:chooseRestoreTarget', req),
    restore: (req) => ipcRenderer.invoke('backup:restore', req),
  },
  taxonomy: {
    list: () => ipcRenderer.invoke('taxonomy:list'),
    createCategory: (req) => ipcRenderer.invoke('category:create', req),
    addSuggestions: () => ipcRenderer.invoke('category:addSuggestions'),
    rename: (req) => ipcRenderer.invoke('taxonomy:rename', req),
    merge: (req) => ipcRenderer.invoke('taxonomy:merge', req),
    delete: (req) => ipcRenderer.invoke('taxonomy:delete', req),
  },
};

contextBridge.exposeInMainWorld('lernjournal', api);
