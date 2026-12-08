// Eigene Vorlage anlegen oder bearbeiten: Name, Beschreibung, Abschnitte
// (Überschrift ändern, verschieben, löschen, hinzufügen) und «als Standard».
// Wird aus den Einstellungen, aus einem Journal («Als Vorlage speichern») und
// aus dem Vorschlag heraus geöffnet.
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import {
  TEMPLATE_DESCRIPTION_MAX,
  TEMPLATE_NAME_MAX,
  TEMPLATE_SECTIONS_MAX,
  type TemplateSection,
} from '@shared/custom-templates';
import {
  DEFAULT_JOURNAL_TEMPLATE,
  EMPTY_DOCUMENT,
  SECTION_HEADING_MAX,
  type JournalTemplateId,
} from '@shared/journal';
import { useApp } from '../state/AppContext';
import { saveTemplate, setDefaultTemplate, withStartContent } from './template-actions';

export type TemplateDraft = {
  id?: string;
  name: string;
  description: string;
  baseTemplate: JournalTemplateId;
  sections: TemplateSection[];
};

type Props = {
  title: string;
  draft: TemplateDraft;
  // Optional: Inhalt des Journals mitnehmen (Tabellen, Listen, Text)
  contentVariant?: TemplateSection[];
  intro?: string;
  onClose: (saved: boolean) => void;
};

type Row = { key: string; heading: string; doc: TemplateSection['doc']; source?: number };

const iconButton =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-hover disabled:opacity-40 disabled:hover:bg-transparent';

export function TemplateEditorDialog({ title, draft, contentVariant, intro, onClose }: Props) {
  const { state, dispatch } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [name, setName] = useState(draft.name);
  const [description, setDescription] = useState(draft.description);
  const toRows = (sections: TemplateSection[]): Row[] =>
    sections.map((s, source) => ({ key: crypto.randomUUID(), heading: s.heading ?? '', doc: s.doc, source }));
  const [rows, setRows] = useState<Row[]>(() => toRows(draft.sections));
  const [withContent, setWithContent] = useState(false);
  const [makeDefault, setMakeDefault] = useState(
    draft.id !== undefined && state.templates.defaultTemplate === draft.id,
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>('input')?.select();
    return () => dialog.close();
  }, []);

  function toggleContent(next: boolean) {
    setWithContent(next);
    // Überschriften behalten, nur den Startinhalt austauschen
    setRows((current) => withStartContent(current, next ? (contentVariant ?? null) : null));
  }

  function move(index: number, direction: -1 | 1) {
    setRows((current) => {
      const next = [...current];
      const to = index + direction;
      if (to < 0 || to >= next.length) return current;
      [next[index], next[to]] = [next[to]!, next[index]!];
      return next;
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError('Bitte einen Namen für die Vorlage eingeben.');
    if (rows.length === 0) return setError('Eine Vorlage braucht mindestens einen Abschnitt.');
    setBusy(true);
    setError(null);
    const result = await saveTemplate(dispatch, {
      id: draft.id,
      name: name.trim(),
      description: description.trim(),
      baseTemplate: draft.baseTemplate,
      sections: rows.map((r) => ({ heading: r.heading.trim() || null, doc: r.doc })),
    });
    if ('error' in result) {
      setBusy(false);
      return setError(result.error);
    }
    const wasDefault = state.templates.defaultTemplate === result.saved.id;
    if (makeDefault && !wasDefault) await setDefaultTemplate(dispatch, result.saved.id);
    else if (!makeDefault && wasDefault) await setDefaultTemplate(dispatch, DEFAULT_JOURNAL_TEMPLATE);
    dispatch({ type: 'notice', text: `Vorlage «${name.trim()}» gespeichert.` });
    onClose(true);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        onClose(false);
      }}
      className="m-auto max-h-[calc(100%_-_2rem)] w-[calc(100%_-_2rem)] max-w-xl overflow-auto rounded-xl border border-border-strong bg-surface text-ink shadow-xl backdrop:bg-black/35"
    >
      <form onSubmit={(e) => void submit(e)} noValidate>
        <div className="border-b border-border bg-paper px-6 py-4 text-accent-strong">
          <h2 id={headingId} className="text-lg font-semibold">
            {title}
          </h2>
        </div>
        <div className="space-y-4 p-6">
          {intro && <p className="text-sm text-ink-muted">{intro}</p>}
          <label className="flex flex-col gap-1 text-sm">
            Name der Vorlage
            <input
              value={name}
              maxLength={TEMPLATE_NAME_MAX}
              required
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border border-border-strong bg-surface px-3 py-2"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Beschreibung (optional)
            <input
              value={description}
              maxLength={TEMPLATE_DESCRIPTION_MAX}
              placeholder="Wofür ist diese Vorlage gedacht?"
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-md border border-border-strong bg-surface px-3 py-2"
            />
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Abschnitte</legend>
            <ol className="space-y-1.5">
              {rows.map((row, index) => (
                <li key={row.key} className="flex items-center gap-1">
                  <span className="w-5 shrink-0 text-right text-xs text-ink-muted" aria-hidden="true">
                    {index + 1}.
                  </span>
                  <input
                    aria-label={`Überschrift von Abschnitt ${index + 1}`}
                    value={row.heading}
                    maxLength={SECTION_HEADING_MAX}
                    placeholder="(ohne Überschrift)"
                    onChange={(e) =>
                      setRows((current) =>
                        current.map((r) => (r.key === row.key ? { ...r, heading: e.target.value } : r)),
                      )
                    }
                    className="min-w-0 flex-1 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    className={iconButton}
                    aria-label={`Abschnitt ${index + 1} nach oben`}
                    title="Nach oben"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp aria-hidden="true" size={16} />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    aria-label={`Abschnitt ${index + 1} nach unten`}
                    title="Nach unten"
                    disabled={index === rows.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown aria-hidden="true" size={16} />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    aria-label={`Abschnitt ${index + 1} entfernen`}
                    title="Entfernen"
                    disabled={rows.length === 1}
                    onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                  >
                    <Trash2 aria-hidden="true" size={16} />
                  </button>
                </li>
              ))}
            </ol>
            <button
              type="button"
              disabled={rows.length >= TEMPLATE_SECTIONS_MAX}
              onClick={() =>
                setRows((current) => [
                  ...current,
                  {
                    key: crypto.randomUUID(),
                    heading: 'Neuer Abschnitt',
                    doc: structuredClone(EMPTY_DOCUMENT),
                  },
                ])
              }
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-accent-strong hover:bg-selected disabled:opacity-50"
            >
              <Plus aria-hidden="true" size={16} /> Abschnitt hinzufügen
            </button>
          </fieldset>

          {contentVariant && (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-accent"
                checked={withContent}
                onChange={(e) => toggleContent(e.target.checked)}
              />
              <span>
                Inhalt als Startinhalt übernehmen
                <span className="block text-xs text-ink-muted">
                  Z. B. Tabellen, Listen oder Zeichnungen. Bilder werden nicht übernommen.
                </span>
              </span>
            </label>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-accent"
              checked={makeDefault}
              onChange={(e) => setMakeDefault(e.target.checked)}
            />
            <span>
              Als Standard für neue Journale verwenden
              <span className="block text-xs text-ink-muted">Gilt für «Neues Journal» und Strg+N.</span>
            </span>
          </label>
          {error && (
            <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-6 py-3">
          <button
            type="button"
            onClick={() => onClose(false)}
            className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-hover"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-action px-3 py-1.5 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-60"
          >
            Vorlage speichern
          </button>
        </div>
      </form>
    </dialog>
  );
}
