import { useEffect, useEffectEvent, useLayoutEffect, useRef, type ReactNode } from 'react';
import { JOURNAL_REMINDER } from '@shared/backup';
import { isJournalReadOnly, learningReports } from '@shared/journal';
import { fachbegriff } from '@shared/fachwissen/erkennen';
import { withHints } from '../dot/dot-triggers';
import { DotProvider, useDot } from '../dot/DotProvider';
import { useApp } from '../state/AppContext';
import { saveIfNeeded } from '../editor/save-registry';
import { createJournal } from '../journal/actions';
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
  const { mode } = useWriting();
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
  // Planung vor dem Effekt der Infoleiste senden, damit nur ein Toast erscheint.
  useLayoutEffect(() => {
    if (project || !enabled)
      void window.lernjournal.app.scheduleReminder({
        enabled,
        days,
        snoozedUntil,
        time,
        dot: withHints(dot),
      });
  }, [project, enabled, days, snoozedUntil, time, dot]);
  return (
    <DotProvider
      projectEpoch={s.project ? s.projectEpoch : null}
      mode={s.project && !s.wizardOpen && !s.backstage && s.view !== 'export' ? s.dot : 'aus'}
      view={
        s.view === 'start' || s.view === 'journale' || s.view === 'uek' || s.view === 'fachbuch'
          ? s.view
          : 'other'
      }
      onChoose={
        start && s.journalsLoaded && !s.dotChoiceMade
          ? (dot) => dispatch({ type: 'windowsSettings', change: { dot } })
          : undefined
      }
      config={{ milestones: [1, 6, s.qvMinimum], qvMinimum: s.qvMinimum }}
      readMode={readMode}
      errorVisible={s.saveStatus.kind === 'error' || Boolean(s.journalDetailSave.error)}
      writingActive={mode !== 'idle'}
    >
      <DotEvents start={start} version={version} />
      {children}
    </DotProvider>
  );
}

function DotEvents({ start, version }: { start: boolean; version: string | null }) {
  const { state: s } = useApp();
  const { emit } = useDot();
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
      emit({
        type: 'startansicht',
        daysSinceLastJournal: Math.floor((Date.now() - latest) / 86400000),
        draftTitle: reports.find((j) => j.status === 'draft')?.title,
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
          highlight: 'Neu sind die Schreibzeit und das Zeichnen im Vollbild.',
        });
      if (
        s.autoTerms &&
        reports.length &&
        withHints(s.dot) &&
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
