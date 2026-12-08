// Hinweis- und Warnflächen (Infoleiste wie in Office).
import { CircleAlert, Cloud, Info } from 'lucide-react';
import type { ReactNode } from 'react';

export function SyncFolderHint({ provider }: { provider: string }) {
  return (
    <p className="flex items-start gap-2 text-sm text-ink-muted">
      <Cloud aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
      <span>
        <span className="font-medium text-ink">Ordner in {provider}.</span> Beim Gerätewechsel das Projekt
        zuerst schliessen und warten, bis die Synchronisation abgeschlossen ist.
      </span>
    </p>
  );
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 border-l-4 border-danger bg-danger-bg px-4 py-3 text-sm"
    >
      <CircleAlert aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-danger" />
      <div>{children}</div>
    </div>
  );
}

export function UnofficialHint() {
  return (
    <p className="flex items-start gap-2 border-l-4 border-accent bg-selected px-4 py-3 text-sm">
      <Info aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
      <span>
        <strong>Inoffizielles Hilfsmittel.</strong> Lernjournal wird nicht von SBFI, dpsuisse oder
        Prüfungsorganen herausgegeben. Lernjournal speichert deine Daten im gewählten Projektordner.
      </span>
    </p>
  );
}

export function ConfirmForce({
  message,
  onConfirm,
  onCancel,
}: {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="alertdialog"
      aria-labelledby="force-title"
      className="space-y-3 border-l-4 border-warning bg-warning-bg px-4 py-3 text-sm"
    >
      <p id="force-title" className="font-semibold">
        Projekt ist anderswo geöffnet
      </p>
      <p>{message}</p>
      <p>
        Wenn du es trotzdem öffnest, können Änderungen auf dem anderen Computer verloren gehen. Öffne es nur,
        wenn du sicher bist, dass es dort nicht mehr verwendet wird (z. B. nach einem Absturz).
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-sm border border-border-strong bg-surface px-3 py-1.5 font-semibold hover:bg-hover"
        >
          Trotzdem öffnen
        </button>
        <button type="button" onClick={onCancel} className="rounded-sm px-3 py-1.5 hover:bg-hover">
          Abbrechen
        </button>
      </div>
    </div>
  );
}
