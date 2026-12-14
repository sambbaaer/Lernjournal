import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { JOURNAL_REMINDER } from '@shared/backup';
import { isJournalReadOnly, learningReports, plainTextOf } from '@shared/journal';
import { fachbegriff } from '@shared/fachwissen/erkennen';
import { nameKey } from '@shared/taxonomy';
import { DotProvider, useDot } from '../dot/DotProvider';
import {
  computeDotSuggestions,
  formatAppliedSuggestionMessage,
  type DotLinkSuggestion,
} from '../dot/dot-suggestions';
import type { DotBubbleAction } from '../dot/dot-triggers';
import { useApp } from '../state/AppContext';
import { saveIfNeeded } from '../editor/save-registry';
import {
  createJournal,
  linkJournals,
  openJournal,
  setJournalCategories,
  setJournalTags,
} from '../journal/actions';
import { reflectionEmpty, useWriting } from './Writing';

const modal = 'dialog[open],[aria-modal="true"]';

// Das Signal enthält keine Argumente. Erst wenn das Projekt, die Vorlagen
// und die Oberfläche bereit sind, wird eine Aktion einmalig abgeholt.
function useLaunch() {
  const { state, dispatch } = useApp();
  const ready =
    state.projectLoaded &&
    (!state.project || state.journalsLoaded) &&
    !state.wizardOpen &&
    !state.creatingJournal;
  const draining = useRef(false);
  const processQueue = useEffectEvent(async (again: () => void) => {
    if (!ready || document.querySelector(modal)) return;
    if (draining.current) return again();
    let consumed = false;
    draining.current = true;
    try {
      const result = await window.lernjournal.app.takeLaunch();
      if (!result.ok || !result.data) return;
      consumed = true;
      if (result.data === 'import-archive') {
        dispatch({ type: 'openArchive', mode: 'launch' });
        return;
      }
      if (!state.project) {
        const last = state.recent[0];
        if (!last || result.data === 'reminder-snooze') return;
        const opened = await window.lernjournal.project.open({ path: last.path, force: false });
        if (!opened.ok || opened.data.status !== 'opened') return;
        dispatch({ type: 'projectOpened', project: opened.data.project });
      }
      if (result.data === 'reminder-snooze') {
        dispatch({
          type: 'setJournalReminder',
          snoozedUntil: new Date(Date.now() + JOURNAL_REMINDER.snoozeDays * 86400000).toISOString(),
        });
        return;
      }
      if (!(await saveIfNeeded())) return;
      if (result.data === 'search') {
        dispatch({ type: 'navigate', view: 'fachbuch' });
        dispatch({ type: 'requestFocus', target: 'global-search' });
      } else {
        dispatch({ type: 'closeBackstage' });
        await createJournal(dispatch);
      }
    } finally {
      draining.current = false;
      // Mehrere Starts während eines Dialogs erzeugen nur ein Signal.
      if (consumed) again();
    }
  });
  useEffect(() => {
    let pending = false;
    let disposed = false;
    let frame = 0;
    const drain = () => {
      pending = true;
      if (ready && !document.querySelector(modal)) {
        pending = false;
        void processQueue(() => {
          if (disposed) return;
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(drain);
        });
      }
    };
    const off = window.lernjournal.app.onLaunchAction(drain);
    const observer = new MutationObserver(() => {
      if (pending) drain();
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open', 'aria-modal'],
    });
    drain();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      off();
      observer.disconnect();
    };
  }, [ready, state.archiveDialog]);
}

export function Desktop({ children, version }: { children: ReactNode; version: string | null }) {
  const { state: s, dispatch } = useApp();
  const { mode, startWriting, openWritingDialog } = useWriting();
  const [pendingSuggestion, setPendingSuggestion] = useState<DotLinkSuggestion | null>(null);
  const [suggestionScope, setSuggestionScope] = useState(s.projectEpoch);
  if (suggestionScope !== s.projectEpoch) {
    setSuggestionScope(s.projectEpoch);
    setPendingSuggestion(null);
  }
  const dismissedSuggestions = useRef(new Set<string>());
  const applySuggestionRef = useRef<((suggestion: DotLinkSuggestion) => Promise<void>) | null>(null);
  useLaunch();
  const start = Boolean(s.project && s.view === 'start' && !s.backstage && !s.wizardOpen);
  const readMode = s.view === 'journal' && !!s.openJournal && isJournalReadOnly(s.openJournal);
  const project = s.project?.path;
  const {
    journalReminderEnabled: enabled,
    journalReminderDays: days,
    journalReminderSnoozedUntil: snoozedUntil,
    reminderTime: time,
    dot,
  } = s;

  // Bei Projektwechsel abgelehnte Vorschläge zurücksetzen
  useEffect(() => {
    dismissedSuggestions.current.clear();
  }, [s.projectEpoch]);

  // Planung vor dem Effekt der Infoleiste senden, damit nur ein Toast erscheint.
  useLayoutEffect(() => {
    if (project || !enabled)
      void window.lernjournal.app.scheduleReminder({
        enabled,
        days,
        snoozedUntil,
        time,
        dot: dot !== 'aus',
      });
  }, [project, enabled, days, snoozedUntil, time, dot]);

  const handleDotAction = useCallback(
    (act: DotBubbleAction) => {
      switch (act.kind) {
        case 'start-writing':
          startWriting(act.minutes);
          break;
        case 'open-writing-dialog':
          openWritingDialog();
          break;
        case 'open-journal':
          void openJournal(dispatch, act.journalId);
          break;
        case 'apply-link-suggestion':
          dismissedSuggestions.current.add(act.suggestion.signature);
          setPendingSuggestion(null);
          void applySuggestionRef.current?.(act.suggestion);
          break;
        case 'dismiss-link-suggestion':
          dismissedSuggestions.current.add(act.signature);
          setPendingSuggestion(null);
          break;
        case 'show-journal-details':
          if (!s.journalDetailsOpen) dispatch({ type: 'toggleJournalDetails' });
          break;
      }
    },
    [dispatch, openWritingDialog, s.journalDetailsOpen, startWriting],
  );

  return (
    <DotProvider
      projectEpoch={s.project ? s.projectEpoch : null}
      mode={s.dot}
      preferences={s.dotPrefs}
      suppressed={!s.project || s.wizardOpen || Boolean(s.backstage) || s.view === 'export'}
      view={
        s.view === 'einstellungen' && s.settingsTab === 'dot'
          ? 'dot-settings'
          : s.view === 'start' ||
              s.view === 'journale' ||
              s.view === 'uek' ||
              s.view === 'fachbuch' ||
              s.view === 'journal'
            ? s.view
            : 'other'
      }
      onChoose={
        start && s.journalsLoaded && !s.dotChoiceMade
          ? (dot) => dispatch({ type: 'windowsSettings', change: { dot } })
          : undefined
      }
      onAction={handleDotAction}
      pendingSuggestion={
        s.view === 'journal' &&
        s.openJournal &&
        !readMode &&
        mode === 'idle' &&
        pendingSuggestion?.journalId === s.openJournal.id
          ? pendingSuggestion
          : null
      }
      config={{ milestones: [1, 6, s.qvMinimum], qvMinimum: s.qvMinimum }}
      readMode={readMode}
      errorVisible={s.saveStatus.kind === 'error' || Boolean(s.journalDetailSave.error)}
      writingActive={mode !== 'idle'}
    >
      <DotEvents
        start={start}
        version={version}
        dismissedSuggestions={dismissedSuggestions}
        onSuggestion={setPendingSuggestion}
        applySuggestionRef={applySuggestionRef}
      />
      {children}
    </DotProvider>
  );
}

function DotEvents({
  start,
  version,
  dismissedSuggestions,
  onSuggestion,
  applySuggestionRef,
}: {
  start: boolean;
  version: string | null;
  dismissedSuggestions: React.MutableRefObject<Set<string>>;
  onSuggestion: (suggestion: DotLinkSuggestion | null) => void;
  applySuggestionRef: React.MutableRefObject<((suggestion: DotLinkSuggestion) => Promise<void>) | null>;
}) {
  const { state: s, dispatch } = useApp();
  const { emit, readJournalText } = useDot();
  const { mode, total } = useWriting();
  const previous = useRef(s);
  const lastMode = useRef(mode);
  const home = useRef<{ epoch: number } | null>(null);
  useEffect(() => {
    const prev = previous.current;
    previous.current = s;
    const old = lastMode.current;
    lastMode.current = mode;
    if (old !== mode) {
      if (mode === 'writing') emit({ type: old === 'paused' ? 'schreibzeit-weiter' : 'schreibzeit-start' });
      if (mode === 'paused') emit({ type: 'schreibzeit-pause' });
      if (mode === 'finished') emit({ type: 'schreibzeit-ende', minutes: Math.round(total / 60000) });
    }
    if (!s.project || !start || !s.journalsLoaded) home.current = null;
    if (!s.project || !s.journalsLoaded || !version) return;
    const reports = learningReports(s.journals);
    if (
      prev.project?.path === s.project.path &&
      prev.projectEpoch === s.projectEpoch &&
      prev.journalsLoaded &&
      prev.journals !== s.journals
    ) {
      const before = learningReports(prev.journals);
      const count = reports.filter((j) => j.status === 'completed').length;
      if (count > before.filter((j) => j.status === 'completed').length)
        emit({ type: 'journal-abgeschlossen', count, reflectionEmpty: reflectionEmpty(s.openJournal) });
      else if (reports.length > before.length) emit({ type: 'journal-angelegt', count: reports.length });
    }
    if (!start) return;
    const choseStandard = s.dot === 'immer' && s.dotChoiceMade && !prev.dotChoiceMade;
    if (home.current?.epoch === s.projectEpoch && !choseStandard) return;
    const visit = { epoch: s.projectEpoch };
    home.current = visit;
    const greet = () => {
      if (home.current !== visit) return;
      if (!reports.length) {
        emit({ type: 'keine-journale' });
        return;
      }
      const latest = reports.reduce((n, j) => Math.max(n, Date.parse(j.updatedAt)), 0);
      // Zuletzt bearbeitet zuerst; die Liste selbst ist nach Arbeitsdatum sortiert.
      const drafts = reports
        .filter((j) => j.status === 'draft')
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      const completedCount = reports.filter((j) => j.status === 'completed').length;
      emit({
        type: 'startansicht',
        daysSinceLastJournal: Math.floor((Date.now() - latest) / 86400000),
        draftTitle: drafts[0]?.title,
        draftId: drafts[0]?.id,
        draftCount: drafts.length,
        completedCount,
      });
    };
    const today = new Date().toDateString();
    try {
      const last = localStorage.getItem('lj-dot-version');
      localStorage.setItem('lj-dot-version', version);
      // Die neue Auswahl ersetzt Begrüssung und Update-Hinweis. Die Version
      // allein genügt nicht, um auch alte Profile derselben Version zu erreichen.
      if (!s.dotChoiceMade) return;
      if (!last && s.projectEpoch > 0 && !s.archiveDialog) return void emit({ type: 'erster-start' });
      if (last && version !== last)
        return void emit({
          type: 'update',
          version,
          highlight: 'Neu sind Handyfotos, der Windows-Fokus und übersichtlichere Einstellungen.',
        });
      if (
        s.autoTerms &&
        reports.length &&
        s.dot !== 'aus' &&
        s.dotPrefs.showTermOfDay &&
        s.dotPrefs.maxHintsPerSession > 0 &&
        localStorage.getItem('lj-dot-term') !== today
      ) {
        // Wie im Fachbuch nur Begriffe aus eigenen Einträgen verwenden.
        void window.lernjournal.search
          .fachbegriffe()
          .then((result) => {
            if (home.current !== visit) return;
            if (!result.ok || !previous.current.autoTerms) return greet();
            const ids = Array.from(new Set(result.data.journals.flatMap((j) => j.terms)));
            if (!ids.length) return greet();
            const term = fachbegriff(ids[Math.floor(Date.now() / 86400000) % ids.length] ?? '');
            if (!term || !emit({ type: 'fachbegriff-des-tages', term: term.name })) return greet();
            try {
              localStorage.setItem('lj-dot-term', today);
            } catch {
              // Ohne lokalen Speicher gilt weiterhin das Hinweislimit der Sitzung.
            }
          })
          .catch(greet);
        return;
      }
    } catch {
      /* Ohne lokalen Speicher bleiben die Hinweise sitzungsbezogen. */
    }
    greet();
  }, [s, mode, total, start, version, emit]);

  // Beim Öffnen eines bestehenden Entwurfs bietet Dot nach kurzer Ruhe optional die Schreibzeit an.
  const openJournalId = s.view === 'journal' ? s.openJournal?.id : null;
  const openEditableDraft = Boolean(
    openJournalId &&
    s.openJournal &&
    !isJournalReadOnly(s.openJournal) &&
    s.pristineJournalId !== openJournalId &&
    mode === 'idle',
  );
  useEffect(() => {
    if (!openEditableDraft || !s.dotPrefs.showWritingTimer || s.dot === 'aus') return;
    const timer = window.setTimeout(() => {
      emit({ type: 'schreibzeit-anbieten' });
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [openJournalId, openEditableDraft, s.dotPrefs.showWritingTimer, s.dot, emit]);

  // Ein-Klick-Übernahme vorgeschlagener Verknüpfungen, Kategorien und Schlagwörter
  useEffect(() => {
    applySuggestionRef.current = async (suggestion: DotLinkSuggestion) => {
      const cur = previous.current;
      const open = cur.openJournal;
      if (!open || open.id !== suggestion.journalId || isJournalReadOnly(open)) return;

      const applied = { journals: [] as string[], categories: [] as string[], tags: [] as string[] };
      let failed = false;

      for (const target of suggestion.journals) {
        const ok = await linkJournals(dispatch, open.id, target.id);
        if (ok) applied.journals.push(target.title);
        else failed = true;
      }

      if (suggestion.categories.length > 0) {
        const nextCatIds = Array.from(
          new Set([...open.categoryIds, ...suggestion.categories.map((c) => c.id)]),
        );
        if (nextCatIds.length > open.categoryIds.length) {
          const ok = await setJournalCategories(dispatch, open.id, nextCatIds);
          if (ok) applied.categories.push(...suggestion.categories.map((c) => c.name));
          else failed = true;
        }
      }

      if (suggestion.tags.length > 0) {
        const tagById = new Map(cur.taxonomy.tags.map((t) => [t.id, t.name]));
        const currentTags = open.tagIds
          .map((id) => tagById.get(id))
          .filter((name): name is string => Boolean(name));
        const existingKeys = new Set(currentTags.map(nameKey));
        const additions = suggestion.tags.filter((name) => !existingKeys.has(nameKey(name)));
        if (additions.length > 0) {
          const ok = await setJournalTags(dispatch, open.id, [...currentTags, ...additions]);
          if (ok) applied.tags.push(...additions);
          else failed = true;
        }
      }

      // Nach einem Fehler nie «Alles war bereits verknüpft» melden; die Meldung zeigt die Aktion selbst.
      const none = !applied.journals.length && !applied.categories.length && !applied.tags.length;
      if (failed && none) return;
      const msg = formatAppliedSuggestionMessage(applied);
      dispatch({ type: 'notice', text: msg });
      emit({ type: 'verknuepfung-uebernommen', message: msg });
    };
    return () => {
      applySuggestionRef.current = null;
    };
  }, [applySuggestionRef, dispatch, emit]);

  // Live-Suche nach passenden Journalen und Themen für das geöffnete, bearbeitbare Journal
  const autoSuggestedRef = useRef(new Set<string>());
  const saveKey = s.saveStatus.kind === 'saved' ? s.saveStatus.at : s.saveStatus.kind;
  const openJournal = s.view === 'journal' ? s.openJournal : null;
  const editableJournal = Boolean(
    openJournal && !isJournalReadOnly(openJournal) && s.dot !== 'aus' && s.dotPrefs.suggestLinks,
  );
  useEffect(() => {
    if (!editableJournal || !openJournal || mode !== 'idle') {
      onSuggestion(null);
      return;
    }
    let cancelled = false;
    let autoTimer = 0;

    const evaluate = async () => {
      const scan = await window.lernjournal.search.fachbegriffe().catch(() => null);
      if (cancelled) return;
      const scannedMap = new Map<string, readonly string[]>();
      if (scan?.ok) {
        for (const entry of scan.data.journals) scannedMap.set(entry.id, entry.terms);
      }
      const liveText =
        readJournalText() || openJournal.sections.map((sec) => plainTextOf(sec.doc)).join('\n');
      const linkedIds = new Set<string>([
        ...s.openJournalLinks.linked.map((j) => j.id),
        ...s.openJournalLinks.mentionedIn.map((j) => j.id),
      ]);
      const suggestion = computeDotSuggestions({
        current: openJournal,
        currentText: liveText,
        allJournals: s.journals,
        linkedIds,
        taxonomy: s.taxonomy,
        scannedTermsByJournal: scannedMap,
      });
      if (cancelled) return;
      if (!suggestion || dismissedSuggestions.current.has(suggestion.signature)) {
        onSuggestion(null);
        return;
      }
      onSuggestion(suggestion);
      // Nach einer ruhigen Phase (ohne aktives Tippen) schlägt Dot den Fund auch von sich aus vor.
      if (!autoSuggestedRef.current.has(suggestion.signature)) {
        autoTimer = window.setTimeout(() => {
          if (cancelled || dismissedSuggestions.current.has(suggestion.signature)) return;
          if (emit({ type: 'verknuepfung-vorschlagen', suggestion })) {
            autoSuggestedRef.current.add(suggestion.signature);
          }
        }, 8000);
      }
    };

    const debounce = window.setTimeout(() => void evaluate(), 600);
    return () => {
      cancelled = true;
      window.clearTimeout(debounce);
      window.clearTimeout(autoTimer);
    };
  }, [
    editableJournal,
    openJournal,
    mode,
    saveKey,
    s.journals,
    s.taxonomy,
    s.openJournalLinks,
    readJournalText,
    dismissedSuggestions,
    onSuggestion,
    emit,
  ]);

  return null;
}

// Eine Markierung für zwei unabhängige Leisten. Beim Ausblenden der
// vorderen Erinnerung wird automatisch die andere wieder sichtbar.
const badges = new Set<'reminder' | 'handover'>();
export function useBadge(kind: 'reminder' | 'handover', visible: boolean) {
  useEffect(() => {
    if (!visible) return;
    function refresh() {
      void window.lernjournal.app.setTaskbarBadge({
        kind: badges.has('reminder') ? 'reminder' : badges.has('handover') ? 'handover' : 'none',
      });
    }
    badges.add(kind);
    refresh();
    return () => {
      badges.delete(kind);
      refresh();
    };
  }, [kind, visible]);
}
