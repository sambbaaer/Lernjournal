// Hauptansichten Start, Journale, Export und Einstellungen. Das Fachbuch
// (AJ-11) liegt in src/renderer/src/fachbuch/. Noch nicht umgesetzte
// Ansichten zeigen leere Zustände mit klaren Hinweisen statt Scheinfunktionen.
import { useState } from 'react';
import type { ExportFormat } from '@shared/export';
import { FileDown } from 'lucide-react';
import { CollectionPanel } from '../export/CollectionPanel';
import { useApp } from '../state/AppContext';
import { SettingsTabs } from '../project/SettingsTabs';
import { JournalList } from '../journal/JournalList';
import { JournalPicker } from '../journal/JournalPicker';
import { NewJournalButton } from '../journal/NewJournalButton';

export function ViewFrame({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[72rem] space-y-6 px-5 py-7 sm:px-8 lg:px-10 lg:py-9">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4.5">
        <h1 className="workspace-heading text-3xl leading-tight lg:text-[2.35rem]">{title}</h1>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function JournaleView() {
  return (
    <ViewFrame title="Journale" actions={<NewJournalButton />}>
      <JournalList />
    </ViewFrame>
  );
}

const NO_IDS: string[] = []; // stabile Referenz (keine neue Liste bei jedem Rendern)

// Export: Einzel-DOCX (AJ-12) und Sammel-DOCX mit Titelseite und
// Inhaltsverzeichnis (AJ-13, export/CollectionPanel.tsx).
export function ExportView() {
  const { state, dispatch } = useApp();
  const [picking, setPicking] = useState<ExportFormat | null>(null);
  const none = state.journals.length === 0;
  return (
    <ViewFrame title="Export">
      <section
        aria-labelledby="export-single"
        className="space-y-3 rounded-md border border-border bg-surface p-5"
      >
        <h2 id="export-single" className="flex items-center gap-2 text-base font-semibold">
          <FileDown aria-hidden="true" size={18} /> Ein Journal exportieren
        </h2>
        <p className="text-sm">Als PDF zum Weitergeben oder als Word-Dokument zum Weiterbearbeiten.</p>
        {none ? (
          <p className="text-sm text-ink-muted">Noch keine Journale zum Exportieren.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPicking('pdf')}
              className="rounded-sm bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover"
            >
              Journal als PDF wählen …
            </button>
            <button
              type="button"
              onClick={() => setPicking('docx')}
              className="rounded-sm border border-border-strong px-4 py-2 text-sm hover:bg-hover"
            >
              Journal wählen und exportieren …
            </button>
          </div>
        )}
      </section>
      <CollectionPanel />
      {picking && (
        <JournalPicker
          title={`Journal als ${picking === 'pdf' ? 'PDF' : 'Word'} exportieren`}
          confirmLabel="Weiter"
          excludeIds={NO_IDS}
          onCancel={() => setPicking(null)}
          onPick={(id) => {
            setPicking(null);
            dispatch({ type: 'openExport', format: picking, journalIds: [id] });
          }}
        />
      )}
    </ViewFrame>
  );
}

export function EinstellungenView() {
  return (
    <ViewFrame title="Einstellungen">
      <SettingsTabs />
    </ViewFrame>
  );
}
