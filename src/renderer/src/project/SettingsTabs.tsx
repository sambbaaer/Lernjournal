// Einstellungsbereiche: auf breiten Fenstern als Navigation links, auf schmalen
// als scrollbare Reihe oben. Beides ist dieselbe Tabliste.
import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { BookMarked, Cable, CircleDot, GraduationCap, LayoutTemplate, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../state/AppContext';
import type { SettingsTab } from '../state/app-state';
import { handleRovingKeys } from '../shell/roving';
import { DotSettingsPanel } from './DotSettingsPanel';
import { McpSettings } from './McpSettings';
import { ProjectSettingsPanel } from './ProjectSettingsPanel';
import { settingsCard } from './settings-ui';
import { SettingsPanel } from './SettingsPanel';
import { TemplateManager } from '../templates/TemplateManager';
import { UekSettingsPanel } from '../uek/UekSettingsPanel';

const tabs: { id: SettingsTab; title: string; icon: typeof CircleDot }[] = [
  { id: 'general', title: 'Allgemein', icon: SlidersHorizontal },
  { id: 'project', title: 'Projekt & Daten', icon: BookMarked },
  { id: 'uek', title: 'üK-Arbeiten', icon: GraduationCap },
  { id: 'templates', title: 'Vorlagen', icon: LayoutTemplate },
  { id: 'dot', title: 'Dot', icon: CircleDot },
  { id: 'mcp', title: 'MCP', icon: Cable },
];

// Gleiche Schwelle wie die Tailwind-Klassen «lg:» unten
const WIDE = '(min-width: 64rem)';
function observeWide(changed: () => void) {
  const query = matchMedia(WIDE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

export function SettingsTabs() {
  const { state, dispatch } = useApp();
  const id = useId();
  const tabRefs = useRef<Partial<Record<SettingsTab, HTMLButtonElement | null>>>({});
  const wide = useSyncExternalStore(observeWide, () => matchMedia(WIDE).matches);

  useEffect(() => {
    if (state.focusRequest !== 'settings-mcp') return;
    tabRefs.current.mcp?.focus();
    dispatch({ type: 'requestFocus', target: null });
  }, [state.focusRequest, dispatch]);

  useEffect(() => {
    tabRefs.current[state.settingsTab]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [state.settingsTab]);

  const needsProject = <p className={`${settingsCard} text-sm text-ink-muted`}>Zuerst ein Projekt öffnen.</p>;
  const panels: Record<SettingsTab, ReactNode> = {
    general: <SettingsPanel />,
    project: state.project ? <ProjectSettingsPanel key={state.project.id} /> : needsProject,
    uek: state.project ? <UekSettingsPanel key={state.project.id} /> : needsProject,
    templates: state.project ? <TemplateManager /> : needsProject,
    dot: <DotSettingsPanel />,
    mcp: <McpSettings />,
  };

  return (
    <div className="space-y-5 lg:flex lg:items-start lg:gap-8 lg:space-y-0">
      <div
        role="tablist"
        aria-label="Einstellungsbereiche"
        aria-orientation={wide ? 'vertical' : 'horizontal'}
        className="flex gap-1 overflow-x-auto p-0.5 lg:sticky lg:top-6 lg:w-48 lg:shrink-0 lg:flex-col"
        onKeyDown={(event) => handleRovingKeys(event, wide ? 'vertical' : 'horizontal', '[role="tab"]')}
      >
        {tabs.map(({ id: tab, title, icon: Icon }) => {
          const selected = state.settingsTab === tab;
          return (
            <button
              key={tab}
              ref={(el) => {
                tabRefs.current[tab] = el;
              }}
              role="tab"
              type="button"
              id={`${id}-tab-${tab}`}
              aria-selected={selected}
              aria-controls={`${id}-panel-${tab}`}
              tabIndex={selected ? 0 : -1}
              onFocus={() => dispatch({ type: 'selectSettingsTab', tab })}
              onClick={() => dispatch({ type: 'selectSettingsTab', tab })}
              className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:-outline-offset-2 ${
                selected
                  ? 'bg-selected font-semibold text-accent-strong'
                  : 'text-ink-muted hover:bg-hover hover:text-ink'
              }`}
            >
              <Icon aria-hidden="true" size={17} className="shrink-0" />
              {title}
            </button>
          );
        })}
      </div>
      <div className="min-w-0 flex-1 lg:max-w-3xl">
        {tabs.map(({ id: tab }) => (
          <div
            key={tab}
            role="tabpanel"
            id={`${id}-panel-${tab}`}
            aria-labelledby={`${id}-tab-${tab}`}
            hidden={state.settingsTab !== tab}
          >
            {panels[tab]}
          </div>
        ))}
      </div>
    </div>
  );
}
