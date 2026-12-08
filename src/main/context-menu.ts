// Rechtsklick-Kontextmenü (Hauptprozess-Seite).
//
// In der eigenen Oberfläche zeichnet der Renderer das Menü selbst, weil nur er
// weiss, worauf geklickt wurde (Journal-Link, Tabelle, Zeichnung, Journal in
// der Liste …) und die Lernjournal-Funktionen dort anbieten kann. Der
// Hauptprozess liefert ihm dafür, was nur Chromium kennt: Rechtschreib-
// vorschläge und ob Rückgängig/Einfügen gerade möglich ist.
//
// Rechtschreibkorrekturen nimmt der Hauptprozess nur an, wenn sie zu den
// zuletzt gemeldeten Vorschlägen gehören – der Renderer kann so keine
// beliebigen Wörter ins Windows-Wörterbuch schreiben.
import { app, BrowserWindow, Menu, type ContextMenuParams, type WebContents } from 'electron';
import {
  SPELLING_SUGGESTIONS_MAX,
  SPELLING_WORD_MAX,
  type ContextMenuInfo,
  type EditCommand,
} from '@shared/context-menu';

let lastSpelling: { contents: WebContents; word: string; suggestions: string[] } | null = null;

export function contextInfoFromParams(params: ContextMenuParams): ContextMenuInfo {
  const word = params.misspelledWord.slice(0, SPELLING_WORD_MAX);
  return {
    isEditable: params.isEditable,
    selectionText: params.selectionText.slice(0, 500),
    misspelledWord: word,
    suggestions: word
      ? params.dictionarySuggestions
          .filter((s) => s.length > 0 && s.length <= SPELLING_WORD_MAX)
          .slice(0, SPELLING_SUGGESTIONS_MAX)
      : [],
    canUndo: params.editFlags.canUndo,
    canRedo: params.editFlags.canRedo,
    canCut: params.editFlags.canCut,
    canCopy: params.editFlags.canCopy,
    canPaste: params.editFlags.canPaste,
    canSelectAll: params.editFlags.canSelectAll,
    source: params.menuSourceType === 'keyboard' ? 'keyboard' : 'mouse',
  };
}

function showEmojiPanel() {
  const a = app as unknown as { showEmojiPanel?: () => void };
  if (typeof a.showEmojiPanel === 'function') a.showEmojiPanel();
}

export function installContextMenu(contents: WebContents, isAppUi: (url: string) => boolean): void {
  contents.on('context-menu', (_event, params) => {
    const info = contextInfoFromParams(params);
    lastSpelling = info.misspelledWord
      ? { contents, word: info.misspelledWord, suggestions: info.suggestions }
      : null;
    // Eigene Oberfläche: Menü mit Lernjournal-Funktionen im Renderer
    if (isAppUi(contents.getURL())) {
      contents.send('lj:context-menu', info);
      return;
    }
    showNativeMenu(contents, info);
  });
}

// Rückfall für andere Inhalte (z. B. ein Fenster ohne eigene Oberfläche):
// vertrautes Windows-Menü mit Rechtschreibung und Zwischenablage.
function showNativeMenu(contents: WebContents, info: ContextMenuInfo) {
  if (!info.isEditable && !info.selectionText.trim()) return;
  const items: Electron.MenuItemConstructorOptions[] = [];
  for (const s of info.suggestions) items.push({ label: s, click: () => contents.replaceMisspelling(s) });
  if (info.misspelledWord) {
    items.push(
      {
        label: 'Zum Wörterbuch hinzufügen',
        click: () => contents.session.addWordToSpellCheckerDictionary(info.misspelledWord),
      },
      { type: 'separator' },
    );
  }
  if (info.isEditable) {
    items.push({ label: 'Ausschneiden', enabled: info.canCut, click: () => contents.cut() });
  }
  items.push({ label: 'Kopieren', enabled: info.canCopy, click: () => contents.copy() });
  if (info.isEditable) {
    items.push({ label: 'Einfügen', enabled: info.canPaste, click: () => contents.paste() });
  }
  const win = BrowserWindow.fromWebContents(contents);
  Menu.buildFromTemplate(items).popup(win ? { window: win } : undefined);
}

// IPC «app:editCommand»: Bearbeiten-Befehl im fokussierten Feld ausführen
export function runEditCommand(contents: WebContents, command: EditCommand): boolean {
  switch (command) {
    case 'undo':
      contents.undo();
      return true;
    case 'redo':
      contents.redo();
      return true;
    case 'cut':
      contents.cut();
      return true;
    case 'copy':
      contents.copy();
      return true;
    case 'paste':
      contents.paste();
      return true;
    case 'pasteAndMatchStyle':
      contents.pasteAndMatchStyle();
      return true;
    case 'selectAll':
      contents.selectAll();
      return true;
    case 'emoji':
      if (process.platform !== 'win32') return false;
      showEmojiPanel();
      return true;
  }
}

// IPC «app:spelling»: nur zuletzt gemeldete Vorschläge bzw. das gemeldete Wort
export function applySpelling(req: { replace: string } | { learn: true }): boolean {
  const s = lastSpelling;
  if (!s || s.contents.isDestroyed()) return false;
  if ('replace' in req) {
    if (!s.suggestions.includes(req.replace)) return false;
    s.contents.replaceMisspelling(req.replace);
  } else {
    s.contents.session.addWordToSpellCheckerDictionary(s.word);
  }
  lastSpelling = null;
  return true;
}
