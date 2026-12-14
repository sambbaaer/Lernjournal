// Einstellungen › Vorlagen: eigene Vorlagen zusammenstellen, bearbeiten,
// löschen und die Standardvorlage für neue Journale wählen.
import { useState } from 'react';
import { Copy, LayoutTemplate, PencilLine, Plus, Trash2 } from 'lucide-react';
import {
  builtinTemplateSections,
  CUSTOM_TEMPLATES_MAX,
  describeHeadings,
  type CustomTemplate,
  type TemplateRef,
} from '@shared/custom-templates';
import { JOURNAL_TEMPLATE_IDS, type JournalTemplateId } from '@shared/journal';
import { JOURNAL_TEMPLATES } from '@shared/journal-templates';
import { useApp } from '../state/AppContext';
import { ConfirmDialog } from '../shell/ConfirmDialog';
import { deleteTemplate, setDefaultTemplate } from './template-actions';
import { TemplateEditorDialog, type TemplateDraft } from './TemplateEditorDialog';
import { TemplateSuggestionBar } from './TemplateSuggestionBar';

const smallButton =
  'inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-accent-strong hover:bg-selected';

export function TemplateManager() {
  const { state, dispatch } = useApp();
  const { custom, defaultTemplate } = state.templates;
  const [editor, setEditor] = useState<{ title: string; draft: TemplateDraft } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CustomTemplate | null>(null);
  const [newBase, setNewBase] = useState<JournalTemplateId>('report');

  function startFromBuiltin(id: JournalTemplateId) {
    setEditor({
      title: 'Neue Vorlage',
      draft: {
        name: `${JOURNAL_TEMPLATES[id].label} (eigene)`,
        description: '',
        baseTemplate: id,
        sections: builtinTemplateSections(id),
      },
    });
  }

  const radio = (ref: TemplateRef, label: string) => (
    <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
      <input
        type="radio"
        name="default-template"
        className="h-4 w-4 accent-accent"
        checked={defaultTemplate === ref}
        onChange={() => void setDefaultTemplate(dispatch, ref)}
        aria-label={`${label} als Standard für neue Journale`}
      />
      Standard
    </label>
  );

  return (
    <section
      className="space-y-6 rounded-lg border border-border bg-surface p-5"
      aria-labelledby="templates-heading"
    >
      <div>
        <h2 id="templates-heading" className="text-lg font-semibold">
          Journalvorlagen
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Stelle eigene Vorlagen zusammen und wähle, womit «Neues Journal» (Strg+N) startet. Vorlagen gehören
          zum Projekt und reisen bei der Übergabe mit.
        </p>
      </div>

      <TemplateSuggestionBar />

      <div>
        <h3 className="text-base font-semibold">Eigene Vorlagen</h3>
        {custom.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">
            Noch keine. Starte unten von einer mitgelieferten Vorlage oder speichere ein Journal mit «Als
            Vorlage speichern».
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-border-subtle rounded-lg border border-border">
            {custom.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <LayoutTemplate aria-hidden="true" size={19} className="shrink-0 text-accent" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{t.name}</p>
                  <p className="text-xs text-ink-muted">
                    {t.description ? `${t.description} · ` : ''}
                    {describeHeadings(t.sections.map((s) => s.heading))}
                  </p>
                </div>
                {radio(t.id, t.name)}
                <button
                  type="button"
                  className={smallButton}
                  onClick={() => setEditor({ title: 'Vorlage bearbeiten', draft: t })}
                >
                  <PencilLine aria-hidden="true" size={15} /> Bearbeiten
                </button>
                <button
                  type="button"
                  className={smallButton}
                  aria-label={`${t.name} löschen`}
                  onClick={() => setConfirmDelete(t)}
                >
                  <Trash2 aria-hidden="true" size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2">
            Neue Vorlage auf Basis von
            <select
              value={newBase}
              onChange={(e) => setNewBase(e.target.value as JournalTemplateId)}
              className="rounded-md border border-border-strong bg-surface px-2 py-1.5"
            >
              {JOURNAL_TEMPLATE_IDS.map((id) => (
                <option key={id} value={id}>
                  {JOURNAL_TEMPLATES[id].label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={custom.length >= CUSTOM_TEMPLATES_MAX}
            onClick={() => startFromBuiltin(newBase)}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-action px-3 py-1.5 font-semibold text-white hover:bg-action-hover disabled:opacity-60"
          >
            <Plus aria-hidden="true" size={16} /> Vorlage erstellen …
          </button>
        </div>
      </div>

      <div>
        <h3 className="text-base font-semibold">Mitgelieferte Vorlagen</h3>
        <ul className="mt-2 divide-y divide-border-subtle rounded-lg border border-border">
          {JOURNAL_TEMPLATE_IDS.map((id) => (
            <li key={id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{JOURNAL_TEMPLATES[id].label}</p>
                <p className="text-xs text-ink-muted">{JOURNAL_TEMPLATES[id].description}</p>
              </div>
              {radio(id, JOURNAL_TEMPLATES[id].label)}
              <button type="button" className={smallButton} onClick={() => startFromBuiltin(id)}>
                <Copy aria-hidden="true" size={15} /> Als eigene anpassen
              </button>
            </li>
          ))}
        </ul>
      </div>

      {editor && (
        <TemplateEditorDialog title={editor.title} draft={editor.draft} onClose={() => setEditor(null)} />
      )}
      {confirmDelete && (
        <ConfirmDialog
          title="Vorlage löschen?"
          confirmLabel="Löschen"
          danger
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            const t = confirmDelete;
            setConfirmDelete(null);
            void deleteTemplate(dispatch, t.id);
          }}
        >
          «{confirmDelete.name}» wird gelöscht. Bestehende Journale bleiben unverändert.
        </ConfirmDialog>
      )}
    </section>
  );
}
