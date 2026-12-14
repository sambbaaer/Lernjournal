// Dialoge zum Editor (Weblink, Link zu Journal, Zeichnung) wohnen im Menüband.
// Das Rechtsklick-Menü öffnet dieselben Dialoge über diese Anmeldung, damit
// es nur EINE Umsetzung gibt (gleiches Verhalten wie im Menüband).
import type { Editor } from '@tiptap/react';

export type EditorDialogs = {
  webLink: () => void;
  journalLink: () => void;
  drawing: (editor: Editor) => void;
  photoInbox: (editor: Editor) => void;
};

let current: EditorDialogs | null = null;

export function registerEditorDialogs(dialogs: EditorDialogs | null): void {
  current = dialogs;
}

export function editorDialogs(): EditorDialogs | null {
  return current;
}
