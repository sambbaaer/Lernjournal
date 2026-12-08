// Eigene Vorlagen: Aufrufe an den Hauptprozess + Zustand aktualisieren.
import {
  isBuiltinTemplate,
  journalSectionsFromTemplate,
  type CustomTemplate,
  type CustomTemplateInput,
  type TemplateSection,
  type TemplateOverview,
  type TemplateRef,
} from '@shared/custom-templates';
import { JOURNAL_TEMPLATES, newJournalSections } from '@shared/journal-templates';
import { EMPTY_DOCUMENT, type Sections } from '@shared/journal';
import type { Action } from '../state/app-state';

type Dispatch = (a: Action) => void;

export async function loadTemplates(d: Dispatch): Promise<void> {
  const res = await window.lernjournal.template.overview().catch(() => null);
  if (res?.ok) d({ type: 'templatesLoaded', templates: res.data });
}

// Liefert die gespeicherte Vorlage oder eine verständliche Meldung
export async function saveTemplate(
  d: Dispatch,
  input: CustomTemplateInput & { id?: string },
): Promise<{ saved: CustomTemplate } | { error: string }> {
  const res = await window.lernjournal.template.save(input).catch(() => null);
  if (!res) return { error: 'Vorlage konnte nicht gespeichert werden.' };
  if (!res.ok)
    return {
      error:
        res.error.code === 'INVALID_REQUEST' && res.error.message !== 'Ungültige Daten'
          ? res.error.message
          : 'Vorlage konnte nicht gespeichert werden. Bitte Name und Abschnitte prüfen.',
    };
  await loadTemplates(d);
  return { saved: res.data };
}

export async function deleteTemplate(d: Dispatch, id: string): Promise<void> {
  const res = await window.lernjournal.template.delete({ id }).catch(() => null);
  if (!res?.ok) d({ type: 'notice', text: 'Vorlage konnte nicht gelöscht werden.' });
  else d({ type: 'notice', text: 'Vorlage gelöscht.' });
  await loadTemplates(d);
}

export async function setDefaultTemplate(d: Dispatch, ref: TemplateRef): Promise<void> {
  const res = await window.lernjournal.template.setDefault({ ref }).catch(() => null);
  if (!res?.ok) d({ type: 'notice', text: 'Standardvorlage konnte nicht geändert werden.' });
  await loadTemplates(d);
}

export async function dismissSuggestion(d: Dispatch, signature: string): Promise<void> {
  const res = await window.lernjournal.template.dismissSuggestion({ signature }).catch(() => null);
  if (res?.ok) d({ type: 'templatesLoaded', templates: res.data });
}

export function templateLabel(ref: TemplateRef, overview: TemplateOverview): string {
  if (isBuiltinTemplate(ref)) return JOURNAL_TEMPLATES[ref].label;
  return overview.custom.find((t) => t.id === ref)?.name ?? 'Eigene Vorlage';
}

// Abschnitte einer Vorlage zum Anhängen an ein bestehendes Journal (neue IDs)
export function templateSectionsToAppend(ref: TemplateRef, overview: TemplateOverview): Sections {
  if (isBuiltinTemplate(ref))
    return newJournalSections(ref).map((section) => ({ ...section, id: crypto.randomUUID() }));
  const custom = overview.custom.find((t) => t.id === ref);
  return custom ? journalSectionsFromTemplate(custom.sections, () => crypto.randomUUID()) : [];
}

// «Inhalt als Startinhalt übernehmen»: jeder Abschnitt bekommt den Inhalt
// seines Ursprungs (source = Position in der Ausgangsvorlage), auch wenn er
// inzwischen verschoben wurde; neue Abschnitte und content = null → leer.
export function withStartContent<R extends { source?: number; doc: TemplateSection['doc'] }>(
  rows: R[],
  content: readonly TemplateSection[] | null,
): R[] {
  return rows.map((row) => ({
    ...row,
    doc:
      content && row.source !== undefined
        ? (content[row.source]?.doc ?? structuredClone(EMPTY_DOCUMENT))
        : structuredClone(EMPTY_DOCUMENT),
  }));
}
