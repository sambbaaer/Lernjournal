// Befehlsliste: Jeder Befehl hat genau EINE Definition mit Text, Tastenkürzel
// und Verfügbarkeit. Menüband, Datei-Menü und Tastatur benutzen dieselben
// Befehle – dadurch stimmen Tooltips, Kürzel und Verhalten immer überein.
import { saveNow } from '../editor/save-registry';
import { createJournal } from '../journal/actions';
import type { Action, AppState } from './app-state';

export type CommandId =
  | 'file.open'
  | 'journal.new'
  | 'journal.save'
  | 'journal.find'
  | 'search.quick'
  | 'global.search'
  | 'region.next'
  | 'region.previous';

export type Command = {
  id: CommandId;
  label: string;
  shortcut?: string;
  // Warum nicht verfügbar? null = verfügbar. Wird als Tooltip angezeigt.
  disabledReason: (s: AppState) => string | null;
  run: (s: AppState, dispatch: (a: Action) => void) => void;
};

const NO_JOURNAL = 'Nur in einem geöffneten Journal verfügbar';

export const commands: Record<CommandId, Command> = {
  'file.open': {
    id: 'file.open',
    label: 'Datei',
    shortcut: 'Alt+D',
    disabledReason: () => null,
    run: (s, d) => d(s.backstage ? { type: 'closeBackstage' } : { type: 'openBackstage' }),
  },
  'journal.new': {
    id: 'journal.new',
    label: 'Neues Journal',
    shortcut: 'Ctrl+N',
    disabledReason: (s) => (s.project ? null : 'Zuerst ein Lernjournal-Projekt öffnen'),
    // Läuft das Anlegen noch, nicht ein zweites Journal anlegen (Taste doppelt gedrückt)
    run: (s, d) => {
      if (!s.creatingJournal) void createJournal(d);
    },
  },
  'journal.save': {
    id: 'journal.save',
    label: 'Speichern',
    shortcut: 'Ctrl+S',
    disabledReason: () => null,
    // Es wird automatisch gespeichert. Der Befehl (Strg+S, Speichern-Symbol in
    // der Titelleiste) speichert Ausstehendes sofort und sagt, was passiert ist –
    // niemals «Gespeichert», wenn nichts gespeichert wurde (SPEC).
    run: (s, d) => {
      if (s.openJournal && s.view === 'journal') {
        if (s.pristineJournalId === s.openJournal.id) {
          d({
            type: 'notice',
            text: 'Noch nichts zu speichern – das neue Journal wird gespeichert, sobald du etwas schreibst.',
          });
          return;
        }
        const hadChanges = s.saveStatus.kind === 'pending' || s.saveStatus.kind === 'error';
        const saving = saveNow();
        if (saving) {
          void saving.then((ok) => {
            if (!ok) return; // Fehler zeigt die Statusleiste mit «Erneut versuchen»
            // Mit Änderungen meldet die Statusleiste «Gespeichert»; sonst ein Hinweis
            if (!hadChanges)
              d({
                type: 'notice',
                text: 'Keine offenen Änderungen – Lernjournal speichert automatisch.',
              });
          });
          return;
        }
      }
      if (s.saveStatus.kind === 'idle' || s.saveStatus.kind === 'saved')
        d({ type: 'notice', text: 'Nichts zu speichern – Änderungen werden automatisch gespeichert.' });
    },
  },
  'journal.find': {
    id: 'journal.find',
    label: 'Im Journal suchen',
    shortcut: 'Ctrl+F',
    disabledReason: () => NO_JOURNAL,
    run: () => {},
  },
  'global.search': {
    id: 'global.search',
    label: 'Journale durchsuchen',
    shortcut: 'Ctrl+K',
    disabledReason: (s) => (s.project ? null : 'Zuerst ein Lernjournal-Projekt öffnen'),
    run: (_s, d) => d({ type: 'requestFocus', target: 'global-search' }),
  },
  // Schnellsuche (AJ-26): Journale, Schlagwörter, Kategorien, Volltext und Befehle
  'search.quick': {
    id: 'search.quick',
    label: 'Schnellsuche',
    shortcut: 'Ctrl+Shift+K',
    disabledReason: (s) => (s.project ? null : 'Zuerst ein Lernjournal-Projekt öffnen'),
    run: (s, d) => d(s.quickSearchOpen ? { type: 'closeQuickSearch' } : { type: 'openQuickSearch' }),
  },
  // F6/Umschalt+F6 werden in der App-Shell behandelt (brauchen DOM-Fokus)
  'region.next': {
    id: 'region.next',
    label: 'Nächster Bereich',
    shortcut: 'F6',
    disabledReason: () => null,
    run: () => {},
  },
  'region.previous': {
    id: 'region.previous',
    label: 'Vorheriger Bereich',
    shortcut: 'Shift+F6',
    disabledReason: () => null,
    run: () => {},
  },
};
