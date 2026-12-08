// Vorschlag: «Du passt Journale immer gleich an – als Vorlage speichern?»
// Erscheint im Vorlagen-Dialog und im Journal, dessen Abschnitte genau dieser
// wiederkehrenden Anpassung entsprechen.
import { useState } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { describeHeadings, sectionsForHeadings } from '@shared/custom-templates';
import { JOURNAL_TEMPLATES } from '@shared/journal-templates';
import { useApp } from '../state/AppContext';
import { dismissSuggestion } from './template-actions';
import { TemplateEditorDialog } from './TemplateEditorDialog';

export function TemplateSuggestionBar({ className = '' }: { className?: string }) {
  const { state, dispatch } = useApp();
  const [editing, setEditing] = useState(false);
  const suggestion = state.templates.suggestion;
  if (!suggestion) return null;
  const base = JOURNAL_TEMPLATES[suggestion.baseTemplate].label;

  return (
    <>
      <div
        role="status"
        className={`flex flex-wrap items-start gap-3 rounded-lg border border-border bg-selected px-4 py-3 text-sm ${className}`}
      >
        <Lightbulb aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-accent-strong">Eigene Vorlage gefällig?</p>
          <p className="mt-0.5 text-ink">
            Du hast {suggestion.journalCount} Journale gleich aufgebaut:{' '}
            {describeHeadings(suggestion.headings)}.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-md bg-action px-3 py-1.5 text-sm font-semibold text-white hover:bg-action-hover"
            >
              Als Vorlage speichern …
            </button>
            <button
              type="button"
              onClick={() => void dismissSuggestion(dispatch, suggestion.signature)}
              className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-hover"
            >
              Nicht mehr vorschlagen
            </button>
          </div>
        </div>
        <button
          type="button"
          aria-label="Vorschlag ausblenden"
          title="Nicht mehr vorschlagen"
          onClick={() => void dismissSuggestion(dispatch, suggestion.signature)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-hover"
        >
          <X aria-hidden="true" size={16} />
        </button>
      </div>
      {editing && (
        <TemplateEditorDialog
          title="Als Vorlage speichern"
          intro={`Aufbauend auf «${base}». Überschriften lassen sich hier noch anpassen.`}
          draft={{
            name: `${base} (angepasst)`,
            description: '',
            baseTemplate: suggestion.baseTemplate,
            sections: sectionsForHeadings(suggestion.baseTemplate, suggestion.headings),
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
