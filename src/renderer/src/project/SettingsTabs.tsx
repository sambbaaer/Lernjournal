import { useEffect, useId, useRef } from 'react';
import { useApp } from '../state/AppContext';
import type { SettingsTab } from '../state/app-state';
import { handleRovingKeys } from '../shell/roving';
import { DotSettingsPanel } from './DotSettingsPanel';
import { McpSettings } from './McpSettings';
import { ProjectSettingsPanel } from './ProjectSettingsPanel';
import { SettingsPanel } from './SettingsPanel';
import { TemplateManager } from '../templates/TemplateManager';
import { UekSettingsPanel } from '../uek/UekSettingsPanel';

const tabs: { id: SettingsTab; title: string }[] = [
  { id: 'general', title: 'Allgemein' },
  { id: 'project', title: 'Projekt & Daten' },
  { id: 'uek', title: 'üK-Arbeiten' },
  { id: 'templates', title: 'Vorlagen' },
  { id: 'dot', title: 'Dot' },
  { id: 'mcp', title: 'MCP' },
];

export function SettingsTabs() {
  const { state, dispatch } = useApp();
  const id = useId();
  const mcpRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Partial<Record<SettingsTab, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (state.focusRequest !== 'settings-mcp') return;
    mcpRef.current?.focus();
    dispatch({ type: 'requestFocus', target: null });
  }, [state.focusRequest, dispatch]);

  useEffect(() => {
    tabRefs.current[state.settingsTab]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [state.settingsTab]);

  return (
    <>
      <div
        role="tablist"
        aria-label="Einstellungsbereiche"
        className="flex flex-nowrap gap-1 overflow-x-auto border-b border-border"
        onKeyDown={(event) => handleRovingKeys(event, 'horizontal', '[role="tab"]')}
      >
        {tabs.map((tab) => {
          const selected = state.settingsTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
                if (tab.id === 'mcp') mcpRef.current = el;
              }}
              role="tab"
              type="button"
              id={`${id}-tab-${tab.id}`}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onFocus={() => dispatch({ type: 'selectSettingsTab', tab: tab.id })}
              onClick={() => dispatch({ type: 'selectSettingsTab', tab: tab.id })}
              className={`relative shrink-0 whitespace-nowrap px-4 py-2.5 text-sm transition-colors after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:content-[''] ${
                selected
                  ? 'text-accent-strong after:border-accent'
                  : 'text-ink-muted after:border-transparent hover:text-ink'
              }`}
            >
              {tab.title}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel-general`}
        aria-labelledby={`${id}-tab-general`}
        hidden={state.settingsTab !== 'general'}
      >
        <SettingsPanel />
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel-dot`}
        aria-labelledby={`${id}-tab-dot`}
        hidden={state.settingsTab !== 'dot'}
      >
        <DotSettingsPanel />
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel-project`}
        aria-labelledby={`${id}-tab-project`}
        hidden={state.settingsTab !== 'project'}
      >
        {state.project ? (
          <ProjectSettingsPanel key={state.project.id} />
        ) : (
          <p className="mt-6 text-sm text-ink-muted">Zuerst ein Projekt öffnen.</p>
        )}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel-templates`}
        aria-labelledby={`${id}-tab-templates`}
        hidden={state.settingsTab !== 'templates'}
      >
        {state.project ? (
          <TemplateManager />
        ) : (
          <p className="mt-6 text-sm text-ink-muted">
            Vorlagen gehören zu einem Projekt. Zuerst ein Projekt öffnen.
          </p>
        )}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel-uek`}
        aria-labelledby={`${id}-tab-uek`}
        hidden={state.settingsTab !== 'uek'}
      >
        {state.project && <UekSettingsPanel key={state.project.id} />}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel-mcp`}
        aria-labelledby={`${id}-tab-mcp`}
        hidden={state.settingsTab !== 'mcp'}
      >
        <McpSettings />
      </div>
    </>
  );
}
