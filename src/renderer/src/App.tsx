// Wurzel der Oberfläche: lädt App-Infos und Projektstand über die sichere
// Brücke und zeigt Startbildschirm, Assistent oder die App-Shell.
import { useEffect, useState } from 'react';
import { DISTRIBUTION_LABELS, type AppInfo } from '@shared/ipc';
import { WritingProvider } from './shell/Writing';
import { AppShell } from './shell/AppShell';
import { AppProvider, useApp } from './state/AppContext';

function ProjectLoader() {
  const { dispatch } = useApp();
  useEffect(() => {
    // Öffnet beim Start automatisch das zuletzt verwendete Projekt (im Hauptprozess)
    void window.lernjournal.project.getState().then((res) => {
      if (res.ok) dispatch({ type: 'projectState', ...res.data });
      else dispatch({ type: 'projectState', project: null, recent: [], suggestedLocation: '' });
    });
  }, [dispatch]);
  return null;
}

function McpLoader() {
  const { dispatch } = useApp();
  useEffect(() => {
    let active = true;
    let version = 0;
    const refresh = () => {
      const request = ++version;
      void window.lernjournal.mcp
        .status()
        .then((result) => {
          if (active && request === version && result.ok)
            dispatch({ type: 'mcpStatus', status: result.data });
        })
        .catch(() => {});
    };
    const unsubscribe = window.lernjournal.mcp.onChanged(refresh);
    refresh();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [dispatch]);
  return null;
}

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    window.lernjournal.app
      .getInfo()
      .then((res) => setInfo(res.ok ? res.data : null))
      .catch(() => setInfo(null));
  }, []);

  return (
    <AppProvider scheduledReminders={info?.scheduledReminders ?? false}>
      <ProjectLoader />
      <McpLoader />
      <WritingProvider>
        <AppShell
          version={info?.version ?? null}
          variant={info ? DISTRIBUTION_LABELS[info.distribution] : null}
        />
      </WritingProvider>
    </AppProvider>
  );
}
