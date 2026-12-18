import { useEffect, useState } from 'react';
import { ArrowRight, Bell, ChevronRight, LayoutTemplate, NotebookPen } from 'lucide-react';
import { LEARNING_PLACE_LABELS, learningReports, type JournalSummary } from '@shared/journal';
import { localIsoDate } from '@shared/school-year';
import { displayTitle, formatDate, openJournal } from '../journal/actions';
import { NewJournalButton } from '../journal/NewJournalButton';
import { StatusBadge } from '../journal/StatusBadge';
import { useApp } from '../state/AppContext';
import { DotChoice } from '../dot/DotChoice';
import { Dot } from '../dot/Dot';
import { useDot } from '../dot/DotProvider';
import { templateLabel } from '../templates/template-actions';
import { StartProgressPanel } from './ProgressPanel';

const shortMonth = new Intl.DateTimeFormat('de-CH', { month: 'short' });
const namedMonth = new Intl.DateTimeFormat('de-CH', { month: 'long' });
const monthAndYear = new Intl.DateTimeFormat('de-CH', { month: 'long', year: 'numeric' });

function MonthOverview({ month, journals }: { month: string; journals: JournalSummary[] }) {
  const { state, dispatch } = useApp();
  const current = new Date(`${month}-01T12:00:00`);
  const dates = Array.from(
    { length: 12 },
    (_, index) => new Date(current.getFullYear(), current.getMonth() - 11 + index, 1, 12),
  );
  const counts = new Map<string, number>();
  for (const { workDate } of journals) {
    const key = workDate.slice(0, 7);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const currentCount = counts.get(month) ?? 0;

  return (
    <section aria-labelledby="home-month" className="home-month">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <h2 id="home-month" className="text-sm font-semibold">
          Letzte 12 Monate
        </h2>
        <p className="text-xs text-ink-muted">
          {state.journalsLoaded
            ? `${namedMonth.format(current)} · ${currentCount} ${currentCount === 1 ? 'Eintrag' : 'Einträge'}`
            : 'Lädt …'}
        </p>
      </div>
      <ol className="home-months" aria-label="Journale pro Monat nach Arbeitsdatum">
        {dates.map((date) => {
          const iso = localIsoDate(date).slice(0, 7);
          const count = counts.get(iso) ?? 0;
          const description = `${monthAndYear.format(date)} · ${count} ${count === 1 ? 'Eintrag' : 'Einträge'}`;
          return (
            <li
              key={iso}
              aria-current={iso === month ? 'date' : undefined}
              data-filled={count > 0 || undefined}
              title={description}
            >
              <span className="sr-only">{description}</span>
              <span aria-hidden="true" className="home-month-cell">
                <span>{shortMonth.format(date).replace(/\.$/, '')}</span>
                <span className="home-month-count">{count > 0 ? count : '–'}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="home-reminder-link mt-2 inline-flex min-h-7 items-center gap-2 rounded-md text-left text-xs font-medium text-accent-strong"
        onClick={() => dispatch({ type: 'showJournalReminderSettings' })}
      >
        <Bell size={15} aria-hidden="true" className="shrink-0" />
        {state.journalReminderEnabled ? 'Erinnerung anpassen' : 'Erinnerung einstellen'}
      </button>
    </section>
  );
}

export function StartView() {
  const { state, dispatch } = useApp();
  const { mode, chooseMode, greetingSize, homeHintRef } = useDot();
  const [month, setMonth] = useState(() => localIsoDate().slice(0, 7));
  useEffect(() => {
    const tick = () => setMonth(localIsoDate().slice(0, 7));
    const timer = setInterval(tick, 60_000);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, []);

  const firstName = state.project?.profile.displayName.trim().split(/\s+/)[0];
  const reports = learningReports(state.journals);
  const works = state.journals.filter((journal) => journal.uek).sort((a, b) => a.uek!.slot - b.uek!.slot);
  const active = reports
    .filter((j) => j.status !== 'archived')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const draft = active.find((j) => j.status === 'draft');
  const recent = active.filter((j) => j.id !== draft?.id).slice(0, 4);
  const open = (id: string) => void openJournal(dispatch, id);
  const noJournals = state.journalsLoaded && reports.length === 0;

  return (
    <div className="home-view workspace-frame py-6 lg:py-8">
      <div className="home-hero">
        <div className="home-invitation">
          <div className="home-welcome">
            {greetingSize && (
              <div className="home-dot-anchor" style={{ width: greetingSize, height: greetingSize }}>
                {chooseMode && <Dot expression="freudig" size={greetingSize} />}
              </div>
            )}
            <div className="min-w-0">
              <p className="home-greeting">{firstName ? `Hallo, ${firstName}!` : 'Hallo!'}</p>
              <h1 className="home-question">Was hast du heute gelernt?</h1>
              <div ref={homeHintRef} className="home-hint" />
            </div>
          </div>
          <p className="home-intro">
            {noJournals
              ? 'Starte dein erstes Journal mit einem Moment aus deinem Arbeitstag.'
              : 'Halte einen konkreten Moment für dein Fachbuch fest.'}
          </p>
          <div className="home-new flex flex-wrap items-center gap-x-3 gap-y-1">
            <NewJournalButton />
            <button
              type="button"
              aria-haspopup="dialog"
              disabled={state.creatingJournal !== null}
              onClick={() => dispatch({ type: 'openJournalTemplates' })}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-accent-strong hover:bg-selected disabled:opacity-50"
            >
              <LayoutTemplate aria-hidden="true" size={16} /> Mit Vorlage …
            </button>
          </div>
          <p className="mt-1.5 text-xs text-ink-muted">
            Startet mit der Vorlage «{templateLabel(state.templates.defaultTemplate, state.templates)}».
          </p>
        </div>
        <MonthOverview month={month} journals={active} />
      </div>

      {chooseMode && <DotChoice mode={mode} choose={chooseMode} />}
      <div className="home-session">
        {draft ? (
          <section aria-labelledby="home-draft" className="home-draft">
            <h2 id="home-draft" className="flex items-center gap-2 text-sm font-semibold text-accent-strong">
              <NotebookPen size={17} aria-hidden="true" /> Letzter Entwurf
            </h2>
            <p className="workspace-heading mt-3 break-words text-2xl leading-tight">
              {displayTitle(draft.title)}
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              {formatDate(draft.workDate)} · {LEARNING_PLACE_LABELS[draft.learningPlace]}
            </p>
            <button
              className="home-continue"
              type="button"
              data-journal-id={draft.id}
              onClick={() => open(draft.id)}
            >
              Weiterschreiben <ArrowRight aria-hidden="true" size={17} />
            </button>
          </section>
        ) : (
          <section aria-labelledby="home-prompts" className="home-draft">
            <h2 id="home-prompts" className="text-base font-semibold">
              Drei Fragen für deinen Lernbericht
            </h2>
            <ul className="home-prompts mt-3 space-y-2 text-sm text-ink-muted">
              <li>Was war der Auftrag?</li>
              <li>Wie bist du vorgegangen?</li>
              <li>Was nimmst du fürs nächste Mal mit?</li>
            </ul>
          </section>
        )}

        {recent.length > 0 && (
          <section aria-labelledby="start-recent" className="home-recent">
            <h2 id="start-recent" className="text-base font-semibold">
              Zuletzt bearbeitet
            </h2>
            <ul className="mt-2 divide-y divide-border-subtle">
              {recent.map((journal) => (
                <li key={journal.id}>
                  <button
                    type="button"
                    className="home-recent-row"
                    data-journal-id={journal.id}
                    onClick={() => open(journal.id)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{displayTitle(journal.title)}</span>
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        {formatDate(journal.workDate)}
                      </span>
                    </span>
                    <StatusBadge status={journal.status} />
                    <ChevronRight size={15} aria-hidden="true" className="shrink-0 text-ink-muted" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <StartProgressPanel />
      </div>
      {works.length > 0 && (
        <section className="mt-5 rounded-md border border-border bg-surface p-4" aria-labelledby="start-uek">
          <h2 id="start-uek" className="font-semibold">
            üK-Arbeiten
          </h2>
          <ul className="mt-2 divide-y divide-border-subtle">
            {works.map((journal) => (
              <li key={journal.id}>
                <button
                  type="button"
                  onClick={() => open(journal.id)}
                  className="flex w-full flex-wrap gap-x-3 gap-y-1 rounded-sm px-2 py-2 text-left text-sm hover:bg-hover"
                >
                  <span className="font-semibold">üK-Arbeit {journal.uek!.slot}</span>
                  <span>{journal.title.trim() || 'Thema noch offen'}</span>
                  {journal.uek!.dueDate && (
                    <span className="text-ink-muted">Abgabe {formatDate(journal.uek!.dueDate)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
