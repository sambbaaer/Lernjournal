// Dokumentansicht eines Journals: «Seite» mit Titel, Metadaten und den
// Abschnitten der Vorlage. Alles wird automatisch gespeichert:
// kurz nach der letzten Änderung, bei Dauertippen spätestens alle 10 Sekunden,
// beim Verlassen der Ansicht und mit Strg+S sofort (SPEC «Autosave»).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { JSONContent } from '@tiptap/react';
import {
  Archive,
  ChevronDown,
  CircleCheck,
  Copy,
  LayoutTemplate,
  LockKeyhole,
  PencilLine,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { templateSectionsFromJournal, templateSignature, type TemplateRef } from '@shared/custom-templates';
import {
  EMPTY_DOCUMENT,
  isJournalReadOnly,
  JOURNAL_READ_ONLY_NOTICE,
  LEARNING_PLACE_LABELS,
  plainTextOf,
  withSectionDocument,
  type JournalDetail,
  type JournalMeta,
  type JournalSection,
  type Sections,
} from '@shared/journal';
import { sectionHint } from '@shared/journal-templates';
import { DEFAULT_UEK_SETTINGS, UEK_SECTIONS } from '@shared/uek';
import { analyzeUek, countsForUek, uekHints } from '@shared/uek-analysis';
import { UekHints } from '../uek/UekView';
import { effectiveSchoolYear } from '@shared/school-year';
import { useApp } from '../state/AppContext';
import { useDot } from '../dot/DotProvider';
import { countTextStats } from '../dot/dot-preferences';
import { SectionEditor } from '../editor/SectionEditor';
import { registerSaveNow, saveOnUnmount } from '../editor/save-registry';
import { ConfirmDialog } from '../shell/ConfirmDialog';
import { useCompact } from '../shell/use-compact';
import { MoreActions } from './MoreActions';
import { deleteJournal, displayTitle, duplicateJournal, formatDate, setJournalStatus } from './actions';
import { StatusBadge } from './StatusBadge';
import { JournalDetails } from './JournalDetails';
import { JournalInsertMenu } from './JournalInsertMenu';
import { JournalSectionActions } from './JournalSectionActions';
import { JournalSectionForm } from './JournalSectionForm';
import { QvMarkButton } from './QvMarkButton';
import { loadTemplates, templateLabel, templateSectionsToAppend } from '../templates/template-actions';
import { TemplateEditorDialog } from '../templates/TemplateEditorDialog';
import { TemplateSuggestionBar } from '../templates/TemplateSuggestionBar';
import { JournalTerms } from '../fachwissen/JournalTerms';

const SAVE_DELAY_MS = 800; // SPEC: speichern nach kurzer Ruhephase
const MAX_WAIT_MS = 10_000; // SPEC: bei Dauertippen spätestens alle 10 s
// Zeitquelle für die Speicherplanung (nur in Event-Handlern verwendet, nie beim Rendern)
const currentTime = () => Date.now();

function metaOf(j: JournalDetail): JournalMeta {
  const { uek } = j;
  return {
    title: j.title,
    workDate: j.workDate,
    learningPlace: j.learningPlace,
    schoolYearOverride: j.schoolYearOverride,
    ...(uek && {
      uek: {
        mainTopic: uek.mainTopic,
        course: uek.course,
        className: uek.className,
        dueDate: uek.dueDate,
        school: uek.school,
      },
    }),
  };
}

const actionButton =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-hover';

export function JournalDocument({ journal }: { journal: JournalDetail }) {
  const { ref: actionsRef, compact } = useCompact(720);
  const { state, dispatch } = useApp();
  const { registerWritingStats, registerJournalText } = useDot();
  const isUek = Boolean(journal.uek);
  const isCompleted = isJournalReadOnly(journal);
  const statusPending = state.journalStatusPending.includes(journal.id);
  const readOnly = isCompleted || statusPending;
  const readOnlyNotice = isUek
    ? 'Diese üK-Arbeit ist als abgegeben markiert. Wähle «Wieder als Entwurf», um sie zu bearbeiten.'
    : JOURNAL_READ_ONLY_NOTICE;
  const explainReadOnly = () => dispatch({ type: 'notice', text: readOnlyNotice });
  // Im Platzhalter getippter Titel (Strg+N, AJ-17) – nur beim ersten Anzeigen
  // dieses Journals übernommen, danach gilt das eigene Titelfeld
  const [typedTitle] = useState(() =>
    state.newJournalTitle?.journalId === journal.id && state.newJournalTitle.title
      ? state.newJournalTitle.title
      : null,
  );
  const [meta, setMeta] = useState<JournalMeta>(() =>
    typedTitle === null ? metaOf(journal) : { ...metaOf(journal), title: typedTitle },
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sectionLayout, setSectionLayout] = useState(journal.sections);
  const analysis = state.uekLive?.id === journal.id ? state.uekLive.analysis : journal.uek?.analysis;
  const [initialSections] = useState(journal.sections);
  useEffect(() => {
    if (!isUek || sectionLayout === initialSections) return;
    const timer = setTimeout(
      () => dispatch({ type: 'uekLive', id: journal.id, analysis: analyzeUek(sectionLayout) }),
      220,
    );
    return () => clearTimeout(timer);
  }, [dispatch, initialSections, isUek, journal.id, sectionLayout]);
  const [confirmRemove, setConfirmRemove] = useState<JournalSection | null>(null);
  const [addedSection, setAddedSection] = useState<string | null>(null);
  // Abschnitte im Moment von «Als Vorlage speichern» (null = Dialog zu)
  const [savingTemplate, setSavingTemplate] = useState<Sections | null>(null);
  // Abschnittsfolge zuletzt an den Hauptprozess gemeldet: Ändert sie sich,
  // Vorlagen-Vorschlag neu berechnen lassen
  const savedSignature = useRef(templateSignature(journal.sections.map((s) => s.heading)));
  // Ausstehende Änderungen, getrennt nach Metadaten und Inhalt
  const pending = useRef<{ meta?: JournalMeta; sections?: Sections }>({});
  const sectionsRef = useRef<Sections>(journal.sections);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstPendingAt = useRef<number | null>(null);
  const saving = useRef<Promise<void> | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  // Speichert ausstehende Änderungen. «Gespeichert» erst nach Bestätigung durch
  // den Hauptprozess (= Transaktion abgeschlossen), sonst Fehlermeldung.
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCount = useRef(0);
  // Verweis auf die aktuelle flush-Funktion (für den automatischen Wiederholversuch)
  const flushRef = useRef<(() => Promise<boolean>) | null>(null);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    if (retryTimer.current) clearTimeout(retryTimer.current);
    timer.current = null;
    retryTimer.current = null;
    // Ein anderer Aufruf kann nach dem Warten bereits den nächsten Stapel
    // gestartet haben. Auch diesen abwarten, bevor ein Abschluss möglich ist.
    while (saving.current) await saving.current;
    const todo = pending.current;
    if (!todo.meta && !todo.sections) return true;
    pending.current = {};
    firstPendingAt.current = null;
    dispatch({ type: 'setSaveStatus', journalId: journal.id, status: { kind: 'saving' } });
    let ok = true;
    const run = (async () => {
      try {
        if (todo.meta) {
          const res = await window.lernjournal.journal.updateMeta({ id: journal.id, meta: todo.meta });
          if (res.ok) dispatch({ type: 'journalUpserted', journal: res.data });
          else ok = false;
        }
        if (todo.sections) {
          const res = await window.lernjournal.journal.updateSections({
            id: journal.id,
            sections: todo.sections,
          });
          if (res.ok) {
            dispatch({ type: 'journalUpserted', journal: res.data });
            const signature = templateSignature(todo.sections.map((section) => section.heading));
            if (signature !== savedSignature.current) {
              savedSignature.current = signature;
              void loadTemplates(dispatch);
            }
          } else ok = false;
        }
      } catch {
        ok = false; // z. B. Hauptprozess nicht erreichbar
      }
      if (ok) {
        retryCount.current = 0;
        // «Gespeichert» nur, wenn wirklich alles gespeichert ist: Kam während
        // des Speicherns schon wieder etwas dazu, bleibt die Anzeige ausstehend.
        const more = pending.current.meta || pending.current.sections;
        dispatch({
          type: 'setSaveStatus',
          journalId: journal.id,
          status: more ? { kind: 'pending' } : { kind: 'saved', at: Date.now() },
        });
      } else {
        // Nichts verlieren: beim nächsten Versuch erneut senden (neuere Änderungen haben Vorrang)
        pending.current = {
          meta: pending.current.meta ?? todo.meta,
          sections: pending.current.sections ?? todo.sections,
        };
        dispatch({
          type: 'setSaveStatus',
          journalId: journal.id,
          status: { kind: 'error', message: 'Wird automatisch erneut versucht.' },
        });
        // Automatisch erneut versuchen: nach 2, 5, 10, dann alle 30 Sekunden
        const delays = [2000, 5000, 10000, 30000];
        const delay = delays[Math.min(retryCount.current, delays.length - 1)]!;
        retryCount.current++;
        retryTimer.current = setTimeout(() => void flushRef.current?.(), delay);
      }
    })();
    saving.current = run;
    await run;
    saving.current = null;
    return ok && !pending.current.meta && !pending.current.sections;
  }, [dispatch, journal.id]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // Ansicht verlassen: geplanten Wiederholversuch beenden (das Aufräumen unten speichert ein letztes Mal)
  useEffect(
    () => () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    },
    [],
  );

  function schedule() {
    const now = currentTime();
    // Erste Änderung an einem neuen Journal: Ab jetzt ist es ein Entwurf
    if (state.pristineJournalId === journal.id) dispatch({ type: 'journalTouched', journalId: journal.id });
    // Erste ungespeicherte Änderung: ein «Gespeichert» von vorhin trifft nicht
    // mehr zu (ein Fehler bleibt dagegen sichtbar, bis erneut gespeichert ist)
    if (firstPendingAt.current === null && !saving.current && state.saveStatus.kind !== 'error')
      dispatch({ type: 'setSaveStatus', journalId: journal.id, status: { kind: 'pending' } });
    firstPendingAt.current ??= now;
    if (timer.current) clearTimeout(timer.current);
    const waited = now - firstPendingAt.current;
    timer.current = setTimeout(() => void flush(), waited >= MAX_WAIT_MS ? 0 : SAVE_DELAY_MS);
  }

  function change(next: JournalMeta) {
    if (readOnly) return;
    setMeta(next);
    pending.current.meta = next;
    schedule();
  }

  function queueSections(sections: Sections) {
    if (readOnly) return;
    sectionsRef.current = sections;
    pending.current.sections = sections;
    schedule();
  }

  function changeSection(id: string, doc: JSONContent) {
    changeLayout(withSectionDocument(sectionsRef.current, id, doc as JournalSection['doc']));
  }

  function changeLayout(sections: Sections) {
    if (readOnly) return;
    queueSections(sections);
    setSectionLayout(sections);
  }

  function moveSection(id: string, direction: -1 | 1) {
    const sections = [...sectionsRef.current];
    const from = sections.findIndex((section) => section.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= sections.length) return;
    [sections[from], sections[to]] = [sections[to]!, sections[from]!];
    changeLayout(sections);
  }

  function saveSectionHeading(heading: string | null) {
    const id = state.journalSectionForm?.sectionId;
    if (id) {
      changeLayout(
        sectionsRef.current.map((section) => (section.id === id ? { ...section, heading } : section)),
      );
    } else {
      const newId = crypto.randomUUID();
      changeLayout([...sectionsRef.current, { id: newId, heading, doc: structuredClone(EMPTY_DOCUMENT) }]);
      setAddedSection(newId);
    }
    dispatch({ type: 'closeJournalSectionForm' });
  }

  function appendTemplate(ref: TemplateRef) {
    const sections = templateSectionsToAppend(ref, state.templates);
    changeLayout([...sectionsRef.current, ...sections]);
    setAddedSection(sections[0]?.id ?? null);
    dispatch({ type: 'closeJournalSectionForm' });
  }

  // Beim Verlassen der Ansicht (Navigation, anderes Journal) sofort speichern
  useEffect(
    () => () => {
      flushRef.current = () => saveOnUnmount(flush);
      void saveOnUnmount(flush);
    },
    [flush],
  );

  // Strg+S: sofort speichern
  useEffect(() => {
    registerSaveNow(flush);
    return () => registerSaveNow(null);
  }, [flush]);

  // Live-Zeichen- und Wortanzahl sowie Klartext für Dot bereitstellen (ohne Re-Render beim Tippen)
  useEffect(() => {
    registerWritingStats(() =>
      countTextStats(sectionsRef.current.map((section) => plainTextOf(section.doc))),
    );
    registerJournalText(() => sectionsRef.current.map((section) => plainTextOf(section.doc)).join('\n'));
    return () => {
      registerWritingStats(null);
      registerJournalText(null);
    };
  }, [registerWritingStats, registerJournalText]);

  // Neues, leeres Journal: Cursor direkt in den Titel, ans Ende des schon
  // Getippten. Als Layout-Effekt, damit der Fokus steht, bevor die nächste
  // Taste verarbeitet wird (sonst ginge sie zwischen Platzhalter und Journal verloren).
  useLayoutEffect(() => {
    const input = titleRef.current;
    if (journal.title || !input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, [journal.id, journal.title]);

  // Getippten Titel aus dem Platzhalter wie eine eigene Eingabe speichern
  useLayoutEffect(() => {
    if (state.newJournalTitle) dispatch({ type: 'newJournalTitleTaken' });
    if (typedTitle === null) return;
    pending.current.meta = { ...metaOf(journal), title: typedTitle };
    schedule();
    // Nur beim ersten Anzeigen; journal/schedule ändern sich danach bewusst nicht mehr
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const year = effectiveSchoolYear(
    state.project?.profile.apprenticeshipStart ?? null,
    meta.workDate,
    meta.schoolYearOverride,
  );
  const isPristine = state.pristineJournalId === journal.id;
  const editingSection = sectionLayout.find(({ id }) => id === state.journalSectionForm?.sectionId);

  return (
    <div className="workspace-frame journal-writing py-6 lg:py-8">
      <article
        className="document-paper border border-border bg-surface px-5 py-6 sm:px-8 sm:py-8 lg:px-11"
        aria-label={isUek ? 'üK-Arbeit' : 'Journal'}
      >
        <label htmlFor="journal-title" className="sr-only">
          {isUek ? 'Thema der üK-Arbeit' : 'Titel des Journals'}
        </label>
        <input
          ref={titleRef}
          id="journal-title"
          value={meta.title}
          maxLength={200}
          placeholder={isUek ? 'Thema der üK-Arbeit' : 'Titel des Journals'}
          readOnly={readOnly}
          onDoubleClick={isCompleted ? explainReadOnly : undefined}
          onChange={(e) => change({ ...meta, title: e.target.value })}
          onBlur={() => void flush()}
          className="workspace-heading w-full border-0 border-b border-transparent bg-transparent pb-1 text-[clamp(1.75rem,3.2vw,2.4rem)] leading-tight placeholder:text-ink-muted focus:border-accent"
        />

        {/* Zeile 1: Stand und Eckdaten. Zeile 2: alle Aktionen in EINER
            linksbündigen Reihe – bricht sie um, läuft sie einfach weiter
            (statt zwei Gruppen, die von links und rechts umbrechen). */}
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
          {isPristine ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-accent px-2 py-0.5 text-xs text-accent-strong">
              <Sparkles aria-hidden="true" size={12} /> Neu
            </span>
          ) : isUek ? (
            <span className="font-semibold">{isCompleted ? 'Abgegeben' : 'Entwurf'}</span>
          ) : (
            <StatusBadge status={journal.status} />
          )}
          <span>
            {formatDate(meta.workDate)} · {LEARNING_PLACE_LABELS[meta.learningPlace]}
            {year ? ` · ${year}. Lehrjahr` : ''}
          </span>
          {isPristine && <span>· Wird zum Entwurf, sobald du etwas schreibst.</span>}
        </div>
        <div ref={actionsRef} className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2">
          <button
            type="button"
            className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold ${
              journal.status === 'draft'
                ? 'border-transparent bg-action text-white hover:bg-action-hover'
                : 'border-border-strong bg-surface text-ink-muted hover:bg-hover'
            }`}
            disabled={statusPending}
            onClick={() => void setJournalStatus(dispatch, journal.id, isCompleted ? 'draft' : 'completed')}
          >
            {isCompleted ? (
              <>
                <PencilLine aria-hidden="true" size={17} className="shrink-0" /> Wieder als Entwurf
              </>
            ) : (
              <>
                <CircleCheck aria-hidden="true" size={17} className="shrink-0" />{' '}
                {isUek ? 'Als abgegeben markieren' : 'Als abgeschlossen markieren'}
              </>
            )}
          </button>
          {isUek ? (
            <button
              type="button"
              className="rounded-sm border border-border-strong px-3 py-1.5 text-sm hover:bg-hover"
              aria-haspopup="dialog"
              onClick={() => dispatch({ type: 'openExport', journalIds: [journal.id], uek: 'choose' })}
            >
              Exportieren …
            </button>
          ) : (
            <QvMarkButton journal={journal} />
          )}
          <button
            type="button"
            aria-expanded={state.journalDetailsOpen}
            aria-controls="journal-details"
            onClick={() => dispatch({ type: 'toggleJournalDetails' })}
            className="flex min-h-8 items-center gap-1 rounded-md px-2 text-sm font-medium text-accent-strong hover:bg-hover"
          >
            Journaldetails{' '}
            <ChevronDown
              aria-hidden="true"
              size={14}
              className={state.journalDetailsOpen ? 'rotate-180' : ''}
            />
          </button>
          <div
            role="toolbar"
            aria-label="Journal-Aktionen"
            className="flex items-center border-l border-border-subtle pl-1"
          >
            <MoreActions compact={compact && !isUek}>
              {!isUek && (
                <>
                  <button
                    type="button"
                    className={actionButton}
                    aria-label="Als Vorlage speichern"
                    data-command="save-template"
                    title="Als Vorlage speichern"
                    aria-haspopup="dialog"
                    onClick={() => setSavingTemplate(sectionsRef.current)}
                  >
                    <LayoutTemplate aria-hidden="true" size={16} />
                  </button>
                  <button
                    type="button"
                    className={actionButton}
                    aria-label="Duplizieren"
                    title="Duplizieren"
                    onClick={() => void duplicateJournal(dispatch, journal.id)}
                  >
                    <Copy aria-hidden="true" size={16} />
                  </button>
                  {journal.status !== 'archived' && (
                    <button
                      type="button"
                      className={actionButton}
                      aria-label="Archivieren"
                      title="Archivieren"
                      onClick={async () => {
                        if (await flush()) void setJournalStatus(dispatch, journal.id, 'archived');
                      }}
                    >
                      <Archive aria-hidden="true" size={16} />
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                className={actionButton}
                aria-label="Löschen"
                title="Löschen"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 aria-hidden="true" size={16} />
              </button>
            </MoreActions>
          </div>
        </div>
        {isCompleted && (
          <p className="mt-3 flex items-center gap-2 rounded-md border border-border bg-ribbon px-3 py-2 text-sm text-ink">
            <LockKeyhole aria-hidden="true" size={16} className="shrink-0" />
            {readOnlyNotice}
          </p>
        )}
        <JournalDetails
          journal={state.openJournal?.id === journal.id ? state.openJournal : journal}
          meta={meta}
          onChange={change}
          onCommit={() => void flush()}
          readOnly={readOnly}
        />

        {meta.uek && (
          <fieldset className="mt-4 rounded-md border border-border p-3 text-sm">
            <legend className="px-1 font-semibold">Titelblatt</legend>
            <p className="mb-3 text-ink-muted">
              {state.project?.profile.displayName.trim() || 'Für den Druck fehlt der Name im Profil.'}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['mainTopic', 'Hauptthema', 200],
                  ['course', 'üK', 200],
                  ['className', 'Klasse', 100],
                  ['dueDate', 'Abgabetermin', 10],
                  ['school', 'Schule', 200],
                ] as const
              ).map(([key, label, max]) => (
                <label key={key} className="flex min-w-0 flex-col gap-1">
                  {label}
                  <input
                    className="min-w-0 rounded-sm border border-border-strong bg-surface px-2 py-1.5"
                    type={key === 'dueDate' ? 'date' : 'text'}
                    value={meta.uek?.[key] ?? ''}
                    maxLength={max}
                    readOnly={readOnly}
                    onChange={(event) => {
                      if (meta.uek)
                        change({
                          ...meta,
                          uek: {
                            ...meta.uek,
                            [key]: key === 'dueDate' ? event.target.value || null : event.target.value,
                          },
                        });
                    }}
                    onBlur={() => void flush()}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {meta.uek && analysis && (
          <div className="mt-3">
            <UekHints
              hints={uekHints(
                meta.title,
                meta.uek,
                analysis,
                state.project?.uekSettings ?? DEFAULT_UEK_SETTINGS,
                state.project?.profile.displayName ?? '',
              )}
            />
          </div>
        )}
        <div className="mt-4 border-t border-border">
          {sectionLayout.map(({ id, heading, doc, countForUek }, index) => (
            <section
              key={id}
              aria-labelledby={heading ? `sec-${id}` : undefined}
              className={heading || readOnly ? 'mt-4' : 'mt-3 [&_.lj-editor]:min-h-44'}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                {heading && (
                  <h2 id={`sec-${id}`} className="workspace-heading text-xl text-ink">
                    {heading}
                  </h2>
                )}
                {!readOnly && (
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    {isUek && (
                      <label className="flex items-center gap-1 text-xs text-ink-muted">
                        <input
                          type="checkbox"
                          aria-label={`${heading ?? `Abschnitt ${index + 1}`} zählt zum Umfang`}
                          className="accent-accent"
                          checked={countsForUek({ id, countForUek })}
                          onChange={(event) =>
                            changeLayout(
                              sectionsRef.current.map((section) =>
                                section.id === id
                                  ? { ...section, countForUek: event.target.checked }
                                  : section,
                              ),
                            )
                          }
                        />
                        Zählt zum Umfang
                      </label>
                    )}
                    <JournalSectionActions
                      label={heading ?? `Abschnitt ${index + 1}`}
                      canMoveUp={index > 0}
                      canMoveDown={index < sectionLayout.length - 1}
                      onRename={() => dispatch({ type: 'openJournalSectionForm', sectionId: id })}
                      onMove={(direction) => moveSection(id, direction)}
                      onRemove={() => setConfirmRemove({ id, heading, doc })}
                    />
                  </div>
                )}
              </div>
              <SectionEditor
                key={readOnly ? 'lesen' : 'bearbeiten'}
                journalId={journal.id}
                label={heading ?? 'Inhalt'}
                hint={
                  isUek
                    ? (UEK_SECTIONS.find((section) => section.id === id)?.hint ?? '')
                    : sectionHint(journal.template, id, heading)
                }
                content={doc as JSONContent}
                autofocus={addedSection === id}
                readOnly={readOnly}
                onEditAttempt={isCompleted ? explainReadOnly : undefined}
                onChange={(next) => changeSection(id, next)}
              />
            </section>
          ))}
        </div>
        {!readOnly && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => dispatch({ type: 'openJournalSectionForm' })}
              aria-haspopup="dialog"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-accent-strong hover:bg-selected"
            >
              <Plus aria-hidden="true" size={16} /> Abschnitt hinzufügen
            </button>
            <JournalInsertMenu journalId={journal.id} />
          </div>
        )}
        {!isUek &&
          !readOnly &&
          state.templates.suggestion?.signature ===
            templateSignature(sectionLayout.map((section) => section.heading)) && (
            <TemplateSuggestionBar className="mt-5" />
          )}
      </article>
      {/* Hinweise unter dem Blatt: nicht Teil des Journals, nicht im Export */}
      <JournalTerms journalId={journal.id} />

      {savingTemplate && (
        <TemplateEditorDialog
          title="Als Vorlage speichern"
          intro="Speichert den Aufbau dieses Journals als eigene Vorlage."
          draft={{
            name:
              meta.title.trim().slice(0, 60) ||
              `${templateLabel(journal.template, state.templates)} (eigene)`,
            description: '',
            baseTemplate: journal.template,
            sections: templateSectionsFromJournal(savingTemplate, false),
          }}
          contentVariant={templateSectionsFromJournal(savingTemplate, true)}
          onClose={() => setSavingTemplate(null)}
        />
      )}

      {!readOnly && state.journalSectionForm && (
        <JournalSectionForm
          current={editingSection?.heading}
          onSubmit={saveSectionHeading}
          onChooseTemplate={editingSection ? undefined : appendTemplate}
          onCancel={() => dispatch({ type: 'closeJournalSectionForm' })}
        />
      )}

      {!readOnly && confirmRemove && (
        <ConfirmDialog
          title="Abschnitt entfernen?"
          confirmLabel="Entfernen"
          danger
          onCancel={() => setConfirmRemove(null)}
          onConfirm={() => {
            changeLayout(sectionsRef.current.filter(({ id }) => id !== confirmRemove.id));
            setConfirmRemove(null);
          }}
        >
          {confirmRemove.heading
            ? `«${confirmRemove.heading}» wird mit seinem Inhalt entfernt.`
            : 'Dieser Abschnitt wird mit seinem Inhalt entfernt.'}
        </ConfirmDialog>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Journal endgültig löschen?"
          confirmLabel="Löschen"
          danger
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            void deleteJournal(dispatch, journal.id);
          }}
        >
          <p>
            «{displayTitle(meta.title)}» wird mit allen Bildern gelöscht. Das lässt sich nicht rückgängig
            machen.
          </p>
          {(state.openJournalLinks.linked.length > 0 || state.openJournalLinks.mentionedIn.length > 0) && (
            <p className="mt-2">
              Verknüpfungen und Links aus anderen Journalen auf dieses Journal werden entfernt. Der Text der
              anderen Journale bleibt erhalten.
            </p>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
