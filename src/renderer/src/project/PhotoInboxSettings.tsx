// Einstellungskarte «Foto-Eingang (Smartphone)» im Tab «Allgemein».
// Ermöglicht das einmalige Verknüpfen eines lokalen Ordners (z. B. OneDrive,
// iCloud oder USB-Fotoordner) für den Ein-Klick-Import im Editor.
import { useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink, FolderOpen, Trash2 } from 'lucide-react';
import type { PhotoInboxState } from '@shared/photo-inbox';
import { useApp } from '../state/AppContext';
import { settingsCard } from './settings-ui';

export function PhotoInboxSettings() {
  const { dispatch } = useApp();
  const [inbox, setInbox] = useState<PhotoInboxState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void window.lernjournal.photoInbox.getState().then((res) => {
      if (active && res.ok) setInbox(res.data);
    });
    return () => {
      active = false;
    };
  }, []);

  async function chooseFolder() {
    setBusy(true);
    const res = await window.lernjournal.photoInbox.chooseFolder();
    setBusy(false);
    if (res.ok) {
      setInbox(res.data);
      if (res.data.folderName) {
        dispatch({ type: 'notice', text: `Foto-Eingang auf «${res.data.folderName}» gesetzt.` });
      }
    } else {
      dispatch({ type: 'notice', text: res.error.message });
    }
  }

  async function applySuggestion(id: string) {
    setBusy(true);
    const res = await window.lernjournal.photoInbox.useSuggestion({ id });
    setBusy(false);
    if (res.ok) {
      setInbox(res.data);
      if (res.data.folderName) {
        dispatch({ type: 'notice', text: `Foto-Eingang auf «${res.data.folderName}» gesetzt.` });
      }
    } else {
      dispatch({ type: 'notice', text: res.error.message });
    }
  }

  async function clearFolder() {
    setBusy(true);
    const res = await window.lernjournal.photoInbox.clearFolder();
    setBusy(false);
    if (res.ok) {
      setInbox(res.data);
      dispatch({ type: 'notice', text: 'Foto-Eingang-Verknüpfung entfernt.' });
    }
  }

  return (
    <section aria-labelledby="settings-photo-inbox" className={`${settingsCard} space-y-4`}>
      <div>
        <h2 id="settings-photo-inbox" className="text-lg font-semibold">
          Foto-Eingang (Smartphone)
        </h2>
        <p className="mt-0.5 text-sm text-ink-muted">
          Wähle den Ordner, in dem deine Handyfotos ankommen, zum Beispiel von OneDrive oder iCloud. Die
          neuesten Aufnahmen findest du dann im Journal unter «Einfügen → Handyfotos».
        </p>
      </div>

      {inbox?.folderPath ? (
        <div className="space-y-3 text-sm">
          <div className="rounded-md border border-border-subtle bg-surface-muted/40 px-3.5 py-2.5">
            <p className="font-medium text-ink">{inbox.folderName}</p>
            <p className="mt-0.5 break-all text-xs text-ink-muted">{inbox.folderPath}</p>
            {!inbox.folderExists && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-danger">
                <AlertTriangle aria-hidden="true" size={14} />
                Dieser Ordner ist momentan nicht erreichbar (z. B. USB-Gerät nicht angesteckt).
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void chooseFolder()}
              className="inline-flex items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium hover:bg-hover disabled:opacity-50"
            >
              <FolderOpen aria-hidden="true" size={15} />
              Ordner ändern …
            </button>
            {inbox.folderExists && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void window.lernjournal.photoInbox.showFolder()}
                className="inline-flex items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium hover:bg-hover disabled:opacity-50"
              >
                <ExternalLink aria-hidden="true" size={15} />
                Im Explorer öffnen
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void clearFolder()}
              className="inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-sm text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-50"
            >
              <Trash2 aria-hidden="true" size={15} />
              Verknüpfung entfernen
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void chooseFolder()}
              className="inline-flex items-center gap-1.5 rounded-sm bg-action px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-50"
            >
              <FolderOpen aria-hidden="true" size={15} />
              Ordner wählen …
            </button>
            <span className="text-xs text-ink-muted">Noch kein Foto-Eingang verknüpft.</span>
          </div>

          {inbox && inbox.suggestions.length > 0 && (
            <div className="space-y-1.5 border-t border-border-subtle pt-3">
              <p className="text-xs font-medium text-ink-muted">Gefundene Ordner auf diesem Computer:</p>
              <div className="flex flex-wrap gap-2">
                {inbox.suggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={busy}
                    title={s.path}
                    onClick={() => void applySuggestion(s.id)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium hover:border-accent hover:bg-hover disabled:opacity-50"
                  >
                    <FolderOpen aria-hidden="true" size={13} className="text-accent-strong" />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
