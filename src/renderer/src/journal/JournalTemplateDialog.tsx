import { useId, useLayoutEffect, useRef } from 'react';
import { ClipboardList, File, Footprints, LayoutTemplate, Settings2, Table2 } from 'lucide-react';
import type { TemplateRef } from '@shared/custom-templates';
import { JOURNAL_TEMPLATE_IDS } from '@shared/journal';
import { JOURNAL_TEMPLATES } from '@shared/journal-templates';
import { useApp } from '../state/AppContext';
import { TemplateSuggestionBar } from '../templates/TemplateSuggestionBar';
import { createJournal } from './actions';

const icons = { report: ClipboardList, blank: File, machine: Table2, workflow: Footprints };

export function JournalTemplateChoices({ onChoose }: { onChoose: (ref: TemplateRef) => void }) {
  const { state } = useApp();
  const { custom, defaultTemplate } = state.templates;
  const choices = [
    ...custom.map((t) => ({
      ref: t.id as TemplateRef,
      label: t.name,
      description: t.description || `${t.sections.length} Abschnitte`,
      Icon: LayoutTemplate,
      own: true,
    })),
    ...JOURNAL_TEMPLATE_IDS.map((id) => ({
      ref: id as TemplateRef,
      label: JOURNAL_TEMPLATES[id].label,
      description: JOURNAL_TEMPLATES[id].description,
      Icon: icons[id],
      own: false,
    })),
  ].sort((a, b) => Number(b.ref === defaultTemplate) - Number(a.ref === defaultTemplate));

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {choices.map(({ ref, label, description, Icon, own }) => (
        <button
          key={ref}
          type="button"
          onClick={() => onChoose(ref)}
          className="flex items-start gap-3 rounded-lg border border-border-strong p-4 text-left hover:border-accent hover:bg-selected focus-visible:outline-offset-2"
        >
          <Icon aria-hidden="true" size={21} className="mt-0.5 shrink-0 text-accent" />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-1.5 font-semibold">
              <span className="break-words">{label}</span>
              {ref === defaultTemplate && (
                <span className="rounded-full bg-selected px-2 py-0.5 text-xs font-semibold text-accent-strong">
                  Standard
                </span>
              )}
              {own && <span className="text-xs font-normal text-ink-muted">· eigene</span>}
            </span>
            <span className="mt-1 block text-sm text-ink-muted">{description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function JournalTemplateDialog() {
  const { dispatch } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function cancel() {
    dispatch({ type: 'closeJournalTemplates' });
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
      className="m-auto max-h-[calc(100%_-_2rem)] w-[calc(100%_-_2rem)] max-w-2xl overflow-auto rounded-xl border border-border-strong bg-surface text-ink shadow-xl backdrop:bg-black/35"
    >
      <div className="border-b border-border bg-paper px-6 py-4 text-accent-strong">
        <h2 id={headingId} className="text-lg font-semibold">
          Journalvorlage wählen
        </h2>
      </div>
      <div className="space-y-4 p-6">
        <TemplateSuggestionBar />
        <JournalTemplateChoices onChoose={(id) => void createJournal(dispatch, id)} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-6 py-3">
        <button
          type="button"
          onClick={() => {
            cancel();
            dispatch({ type: 'selectSettingsTab', tab: 'templates' });
            dispatch({ type: 'navigate', view: 'einstellungen' });
          }}
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-accent-strong hover:bg-hover"
        >
          <Settings2 aria-hidden="true" size={16} /> Vorlagen verwalten …
        </button>
        <button
          type="button"
          onClick={cancel}
          className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-hover"
        >
          Abbrechen
        </button>
      </div>
    </dialog>
  );
}
