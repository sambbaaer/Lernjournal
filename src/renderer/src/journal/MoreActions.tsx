import { useId, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { handleRovingKeys } from '../shell/roving';

// Native Popover schliessen bei Esc und Klick ausserhalb. Die Befehle
// bleiben im DOM, damit auch das Kontextmenü sie auslösen kann.
export function MoreActions({
  compact,
  children,
  disabled = false,
}: {
  compact: boolean;
  children: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  if (!compact) return children;
  return (
    <>
      <button
        type="button"
        aria-label="Weitere Aktionen"
        title="Weitere Aktionen"
        popoverTarget={id}
        disabled={disabled}
        className="grid size-8 place-items-center rounded-md hover:bg-hover disabled:text-ink-disabled"
      >
        <Ellipsis aria-hidden="true" size={18} />
      </button>
      <div
        id={id}
        popover="auto"
        role="group"
        aria-label="Weitere Aktionen"
        className="journal-more rounded-lg border border-border bg-surface p-1 text-sm text-ink shadow-lg"
        onKeyDown={(event) => handleRovingKeys(event, 'vertical', 'button:not(:disabled)')}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('button'))
            event.currentTarget.hidePopover();
        }}
      >
        {children}
      </div>
    </>
  );
}
