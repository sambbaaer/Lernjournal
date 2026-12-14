import { useState } from 'react';
import { DEFAULT_UEK_SETTINGS } from '@shared/uek';
import { formatUekNumber, uekExtent, uekHints } from '@shared/uek-analysis';
import { localIsoDate } from '@shared/school-year';
import { FachbuchReader } from '../fachbuch/FachbuchReader';
import {
  deleteJournal,
  formatDate,
  openJournal,
  setJournalStatus,
  taxonomyErrorText,
} from '../journal/actions';
import { ConfirmDialog } from '../shell/ConfirmDialog';
import { useApp } from '../state/AppContext';
import { ViewFrame } from '../views/Views';

const button =
  'rounded-sm border border-border-strong px-3 py-1.5 text-sm hover:bg-hover disabled:opacity-50';
const primary =
  'rounded-sm bg-action px-3 py-1.5 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-50';

function dueNote(date: string, today: string) {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  return days < 0
    ? 'überfällig'
    : days === 0
      ? 'heute fällig'
      : days === 1
        ? 'noch 1 Tag'
        : `noch ${days} Tage`;
}

export function UekView() {
  const { state, dispatch } = useApp();
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ id: string; title: string } | null>(null);
  const [today] = useState(() => localIsoDate(new Date()));
  const settings = state.project?.uekSettings ?? DEFAULT_UEK_SETTINGS;
  const name = state.project?.profile.displayName ?? '';
  const works = new Map(
    state.journals.filter((journal) => journal.uek).map((journal) => [journal.uek!.slot, journal]),
  );
  const slots = [
    ...new Set([...Array.from({ length: settings.slots }, (_, i) => i + 1), ...works.keys()]),
  ].sort((a, b) => a - b);

  async function create(slot: number) {
    setBusy(true);
    try {
      const res = await window.lernjournal.journal.createUek({ slot });
      if (!res.ok) throw new Error(taxonomyErrorText(res, 'Die üK-Arbeit konnte nicht angelegt werden.'));
      dispatch({ type: 'journalUpserted', journal: res.data });
      dispatch({ type: 'journalOpened', journal: res.data });
    } catch (error) {
      dispatch({
        type: 'notice',
        text: error instanceof Error ? error.message : 'Die üK-Arbeit konnte nicht angelegt werden.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ViewFrame title="üK-Arbeiten">
      {reading ? (
        <FachbuchReader
          key={reading}
          id={reading}
          onBack={() => setReading(null)}
          onReadJournal={setReading}
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] gap-4">
          {slots.map((slot) => {
            const journal = works.get(slot);
            const work = journal?.uek;
            const title =
              slot <= settings.slots ? `üK-Arbeit ${slot} von ${settings.slots}` : `üK-Arbeit ${slot}`;
            const heading = `uek-slot-${slot}`;
            return (
              <section
                key={slot}
                aria-labelledby={heading}
                className="min-w-0 space-y-3 rounded-md border border-border bg-surface p-5"
              >
                <h2 id={heading} className="text-base font-semibold">
                  {title}
                </h2>
                {!journal || !work ? (
                  <button
                    type="button"
                    className={primary}
                    disabled={busy || !state.journalsLoaded}
                    aria-label={`${title} anlegen`}
                    onClick={() => void create(slot)}
                  >
                    Anlegen
                  </button>
                ) : (
                  (() => {
                    const extent = uekExtent(work.analysis, settings);
                    const hints = uekHints(journal.title, work, work.analysis, settings, name);
                    const submitted = journal.completedAt !== null;
                    return (
                      <>
                        <p className="workspace-heading break-words text-xl">
                          {journal.title.trim() || 'Thema noch offen'}
                        </p>
                        <div className="space-y-1 text-sm">
                          {(work.mainTopic || work.course) && (
                            <p className="break-words text-ink-muted">
                              {[work.mainTopic, work.course].filter(Boolean).join(' · ')}
                            </p>
                          )}
                          {work.dueDate && (
                            <p>
                              Abgabe {formatDate(work.dueDate)}
                              {!submitted && ` · ${dueNote(work.dueDate, today)}`}
                            </p>
                          )}
                          <p>
                            {submitted ? 'Abgegeben' : 'Entwurf'} ·{' '}
                            <span className={extent.inRange ? 'text-success' : 'text-warning'}>
                              {formatUekNumber(extent.count)} Zeichen · {extent.status}
                            </span>
                          </p>
                        </div>
                        <UekHints hints={hints} />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={primary}
                            onClick={() => void openJournal(dispatch, journal.id)}
                          >
                            Öffnen
                          </button>
                          <button type="button" className={button} onClick={() => setReading(journal.id)}>
                            Lesen
                          </button>
                          <button
                            type="button"
                            className={button}
                            aria-haspopup="dialog"
                            onClick={() =>
                              dispatch({ type: 'openExport', journalIds: [journal.id], uek: 'choose' })
                            }
                          >
                            Exportieren …
                          </button>
                          <button
                            type="button"
                            className={button}
                            disabled={state.journalStatusPending.includes(journal.id)}
                            onClick={() =>
                              void setJournalStatus(dispatch, journal.id, submitted ? 'draft' : 'completed')
                            }
                          >
                            {submitted ? 'Wieder als Entwurf' : 'Als abgegeben markieren'}
                          </button>
                          <button
                            type="button"
                            className={button}
                            onClick={() =>
                              setRemoving({ id: journal.id, title: journal.title.trim() || title })
                            }
                          >
                            Löschen …
                          </button>
                        </div>
                      </>
                    );
                  })()
                )}
              </section>
            );
          })}
        </div>
      )}
      {removing && (
        <ConfirmDialog
          title="üK-Arbeit löschen?"
          confirmLabel="Löschen"
          danger
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            void deleteJournal(dispatch, removing.id);
            setRemoving(null);
          }}
        >
          «{removing.title}» wird mit ihrem Inhalt gelöscht.
        </ConfirmDialog>
      )}
    </ViewFrame>
  );
}

export function UekHints({ hints }: { hints: string[] }) {
  if (!hints.length) return null;
  return (
    <details className="rounded-sm border border-border bg-ribbon px-3 py-2 text-sm">
      <summary className="cursor-pointer font-semibold">
        {hints.length === 1 ? '1 Hinweis' : `${hints.length} Hinweise`}
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {hints.map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ul>
    </details>
  );
}
