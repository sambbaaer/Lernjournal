// Einheitlicher «Hier ist noch nichts»-Zustand mit Hinweis, was zu tun ist.
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-border bg-surface px-6 py-9 text-center">
      <span className="grid size-11 place-items-center rounded-lg bg-selected text-accent-strong">
        <Icon aria-hidden="true" size={23} strokeWidth={1.6} />
      </span>
      <p className="mt-3 font-semibold">{title}</p>
      <div className="mt-1 max-w-md text-sm text-ink-muted">{children}</div>
    </div>
  );
}
