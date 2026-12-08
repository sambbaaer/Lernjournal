import { FilePlus } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { commands } from '../state/commands';
import { formatShortcut } from '../state/shortcuts';

// Primärknopf «Neues Journal»: legt sofort ein Journal mit der Standardvorlage
// an und öffnet es (gleicher Befehl wie Strg+N). Während des Anlegens gesperrt.
export function NewJournalButton({
  className = '',
  showShortcut = false,
}: {
  className?: string;
  showShortcut?: boolean;
}) {
  const { state, dispatch } = useApp();
  const cmd = commands['journal.new'];
  const shortcut = formatShortcut(cmd.shortcut!);
  const busy = state.creatingJournal !== null;
  return (
    <button
      type="button"
      onClick={() => cmd.run(state, dispatch)}
      disabled={busy}
      aria-busy={busy || undefined}
      title={`${cmd.label} (${shortcut})`}
      aria-keyshortcuts={cmd.shortcut}
      className={`inline-flex min-h-9 items-center gap-2 rounded-md bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover disabled:cursor-progress disabled:opacity-70 ${className}`}
    >
      <FilePlus aria-hidden="true" size={18} /> {cmd.label}
      {showShortcut && (
        <kbd
          aria-hidden="true"
          className="ml-1 rounded border border-white/40 px-1.5 py-px font-sans text-xs font-medium text-white/90"
        >
          {shortcut}
        </kbd>
      )}
    </button>
  );
}
