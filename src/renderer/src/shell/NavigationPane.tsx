// Linke Navigation zwischen den Hauptansichten (SPEC «Navigation»).
import {
  BookOpen,
  FileOutput,
  GraduationCap,
  House,
  NotebookPen,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { VIEW_LABELS, type View } from '../state/app-state';
import { handleRovingKeys } from './roving';

const ITEMS: { view: View; icon: LucideIcon }[] = [
  { view: 'start', icon: House },
  { view: 'journale', icon: NotebookPen },
  { view: 'uek', icon: GraduationCap },
  { view: 'fachbuch', icon: BookOpen },
  { view: 'export', icon: FileOutput },
];

export function NavigationPane() {
  const { state, dispatch } = useApp();
  const button = (view: View, Icon: LucideIcon) => {
    // Ein geöffnetes Journal gehört zur Ansicht «Journale»
    const current =
      state.view === view ||
      (state.view === 'journal' && view === (state.openJournal?.uek ? 'uek' : 'journale'));
    return (
      <li key={view}>
        <button
          type="button"
          data-roving
          aria-label={VIEW_LABELS[view]}
          title={VIEW_LABELS[view]}
          aria-current={current ? 'page' : undefined}
          tabIndex={current ? 0 : -1}
          onClick={() => dispatch({ type: 'navigate', view })}
          className={`workspace-nav-item flex w-full items-center gap-2.5 rounded-md border border-transparent px-2 text-left text-sm ${
            current
              ? 'bg-selected font-semibold text-accent-strong'
              : 'text-ink-muted hover:bg-hover hover:text-ink'
          }`}
        >
          <Icon aria-hidden="true" size={18} className="shrink-0" strokeWidth={1.75} />
          <span>{VIEW_LABELS[view]}</span>
        </button>
      </li>
    );
  };
  return (
    <nav
      data-region="navigation"
      aria-label="Hauptnavigation"
      className="flex w-14 shrink-0 flex-col justify-between border-r border-border bg-ribbon px-1.5 py-3 min-[901px]:w-40 min-[901px]:px-2.5 lg:w-44"
      onKeyDown={(e) => handleRovingKeys(e, 'vertical')}
    >
      <ul className="space-y-1">{ITEMS.map((i) => button(i.view, i.icon))}</ul>
      <ul className="border-t border-border-subtle pt-2">{button('einstellungen', Settings)}</ul>
    </nav>
  );
}
