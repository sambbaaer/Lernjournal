import { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import appIcon from '../../../../assets/app-icon.svg';
import { titleBarOverlayColors } from '../state/accent-color';
import { useApp } from '../state/AppContext';
import { commands, saveJournal } from '../state/commands';
import { formatShortcut } from '../state/shortcuts';
import { GlobalSearch } from './GlobalSearch';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function SaveButton() {
  const { state, dispatch } = useApp();
  const [confirmation, setConfirmation] = useState(0);
  useEffect(() => {
    if (!confirmation) return;
    const timeout = setTimeout(() => setConfirmation(0), 1400);
    return () => clearTimeout(timeout);
  }, [confirmation]);
  const shortcut = formatShortcut(commands['journal.save'].shortcut!);
  return (
    <>
      <button
        type="button"
        className="window-titlebar-button"
        aria-label="Speichern"
        aria-keyshortcuts="Control+S"
        title={`Speichern (${shortcut})`}
        data-saved={confirmation ? 'true' : undefined}
        onClick={async () => {
          setConfirmation(0);
          if (await saveJournal(state, dispatch)) setConfirmation(Date.now());
        }}
      >
        {confirmation ? (
          <Check aria-hidden="true" size={17} strokeWidth={2.5} />
        ) : (
          <Save aria-hidden="true" size={16} />
        )}
      </button>
      <span className="sr-only" role="status">
        {confirmation ? 'Gespeichert' : ''}
      </span>
    </>
  );
}

// Folgt «Systemeinstellung» dem Windows-Modus? Meldet Wechsel während der Sitzung.
function useSystemDark(): boolean {
  const [dark, setDark] = useState(() => window.matchMedia(DARK_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const update = () => setDark(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return dark;
}

// Der Fensterrahmen und seine Knöpfe kommen von Electron/Windows. Diese
// Leiste zeichnet nur den Inhalt der freien Fläche neben den Knöpfen. Ihre
// Farbe kommt aus der Akzentfarbe (--lj-titlebar*); die nativen Knöpfe
// bekommen dieselbe Farbe über den Hauptprozess (im Kontrastdesign nicht).
export function WindowTitleBar({
  context,
  projectKey,
}: {
  context: string | null;
  projectKey: string | null;
}) {
  const { state } = useApp();
  const systemDark = useSystemDark();
  const dark = state.appearance === 'dark' || (state.appearance === 'system' && systemDark);
  const { color, symbolColor } = titleBarOverlayColors(state.accentColor, dark);

  useEffect(() => {
    void window.lernjournal.app.setTitleBarColor({ color, symbolColor });
  }, [color, symbolColor]);

  return (
    <div className="window-titlebar">
      <div className="window-titlebar-content">
        <div className="window-titlebar-brand">
          <img src={appIcon} alt="" width="23" height="23" draggable={false} aria-hidden="true" />
          <span className="window-titlebar-name" aria-hidden="true">
            Lernjournal
          </span>
          {/* Schnellzugriff wie in Office: Speichern oben links. Lernjournal
              speichert ohnehin automatisch – der Knopf speichert Ausstehendes
              sofort und bestätigt es. */}
          {projectKey && <SaveButton key={`${projectKey}/${state.view}/${state.openJournal?.id ?? ''}`} />}
          {context && (
            <span className="window-titlebar-context truncate" aria-hidden="true">
              {context}
            </span>
          )}
        </div>
        <GlobalSearch key={projectKey} available={Boolean(projectKey)} />
      </div>
    </div>
  );
}
