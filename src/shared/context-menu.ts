// Rechtsklick-Kontextmenü: was der Hauptprozess der Oberfläche meldet.
//
// Chromium kennt beim Rechtsklick Dinge, die die Seite selbst nicht sieht:
// das falsch geschriebene Wort und die Vorschläge der Windows-Rechtschreibprüfung
// sowie, ob Rückgängig/Einfügen gerade möglich ist. Der Hauptprozess schickt
// diese Angaben an die Oberfläche, die daraus ein Menü mit den Lernjournal-
// Funktionen baut (statt eines nackten Windows-Menüs).
//
// Die Daten kommen über IPC herein und werden deshalb im Preload hart
// zurechtgestutzt (sanitizeContextMenuInfo), bevor die Seite sie sieht.

export const EDIT_COMMANDS = [
  'undo',
  'redo',
  'cut',
  'copy',
  'paste',
  'pasteAndMatchStyle',
  'selectAll',
  'emoji',
] as const;
export type EditCommand = (typeof EDIT_COMMANDS)[number];

export const SPELLING_WORD_MAX = 100;
export const SPELLING_SUGGESTIONS_MAX = 6;
const SELECTION_MAX = 500;

export type ContextMenuInfo = {
  isEditable: boolean;
  selectionText: string;
  misspelledWord: string;
  suggestions: string[];
  canUndo: boolean;
  canRedo: boolean;
  canCut: boolean;
  canCopy: boolean;
  canPaste: boolean;
  canSelectAll: boolean;
  // «keyboard»: Kontextmenütaste oder Umschalt+F10 (Menü an der Einfügemarke)
  source: 'mouse' | 'keyboard';
};

export const EMPTY_CONTEXT_INFO: ContextMenuInfo = {
  isEditable: false,
  selectionText: '',
  misspelledWord: '',
  suggestions: [],
  canUndo: false,
  canRedo: false,
  canCut: false,
  canCopy: false,
  canPaste: false,
  canSelectAll: false,
  source: 'mouse',
};

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const bool = (v: unknown) => v === true;

// Unbekanntes Objekt aus dem IPC → genau die erwarteten Felder, begrenzt
export function sanitizeContextMenuInfo(raw: unknown): ContextMenuInfo {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const suggestions = Array.isArray(r['suggestions'])
    ? r['suggestions']
        .filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= SPELLING_WORD_MAX)
        .slice(0, SPELLING_SUGGESTIONS_MAX)
    : [];
  return {
    isEditable: bool(r['isEditable']),
    selectionText: str(r['selectionText'], SELECTION_MAX),
    misspelledWord: str(r['misspelledWord'], SPELLING_WORD_MAX),
    suggestions,
    canUndo: bool(r['canUndo']),
    canRedo: bool(r['canRedo']),
    canCut: bool(r['canCut']),
    canCopy: bool(r['canCopy']),
    canPaste: bool(r['canPaste']),
    canSelectAll: bool(r['canSelectAll']),
    source: r['source'] === 'keyboard' ? 'keyboard' : 'mouse',
  };
}
