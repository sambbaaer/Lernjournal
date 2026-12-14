// Einstellungen → Tab «Allgemein»: Darstellung, Lernen & Schreiben sowie Erinnerungen.
// Dot hat einen eigenen Tab («Dot»), projektbezogene Daten liegen unter «Projekt & Daten».
import { useEffect, useId, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { JOURNAL_REMINDER } from '@shared/backup';
import { COLLECTION_LIMITS } from '@shared/export';
import { DOT_MODES } from '../dot/dot-triggers';
import { useWriting } from '../shell/Writing';
import { useApp } from '../state/AppContext';
import type { Appearance } from '../state/app-state';
import { AccentColorField } from './AccentColorField';
import { PhotoInboxSettings } from './PhotoInboxSettings';

const card = 'rounded-lg border border-border bg-surface p-5 space-y-4';

export function SettingsPanel() {
  const { state, dispatch, scheduledReminders } = useApp();
  const writing = useWriting();
  const baseId = useId();
  const reminderRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.focusRequest !== 'settings-journal-reminder') return;
    reminderRef.current?.focus();
    dispatch({ type: 'requestFocus', target: null });
  }, [state.focusRequest, dispatch]);

  const currentDotLabel = DOT_MODES.find(({ id }) => id === state.dot)?.label ?? state.dot;

  return (
    <div className="mt-6 max-w-4xl space-y-6">
      {/* Darstellung */}
      <section aria-labelledby="settings-appearance" className={card}>
        <div>
          <h2 id="settings-appearance" className="text-lg font-semibold">
            Darstellung
          </h2>
          <p className="mt-0.5 text-sm text-ink-muted">Passe Helligkeit und Akzentfarbe der Oberfläche an.</p>
        </div>
        <div className="flex flex-wrap items-end gap-5 text-sm">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${baseId}-appearance`} className="font-medium">
              Farbschema
            </label>
            <select
              id={`${baseId}-appearance`}
              value={state.appearance}
              onChange={(e) => dispatch({ type: 'setAppearance', appearance: e.target.value as Appearance })}
              className="rounded-sm border border-border-strong bg-surface px-3 py-2"
            >
              <option value="light">Hell</option>
              <option value="dark">Dunkel</option>
              <option value="system">Systemeinstellung</option>
            </select>
          </div>
          <AccentColorField
            label="Akzentfarbe"
            value={state.accentColor}
            onChange={(accentColor) => dispatch({ type: 'setAccentColor', accentColor })}
          />
        </div>
      </section>

      {/* Lernen & Schreiben */}
      <section aria-labelledby="settings-learning" className={card}>
        <div>
          <h2 id="settings-learning" className="text-lg font-semibold">
            Lernen &amp; Schreiben
          </h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            Vorgaben für das QV, die Fachbegriff-Erkennung und den Fokus beim Schreiben.
          </p>
        </div>

        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor={`${baseId}-qv-min`} className="font-medium">
              Mindestanzahl Journale für das QV
            </label>
            <input
              id={`${baseId}-qv-min`}
              type="number"
              min={1}
              max={COLLECTION_LIMITS.maxJournals}
              defaultValue={state.qvMinimum}
              onBlur={(e) => {
                const count = e.target.valueAsNumber;
                if (e.target.validity.valid && Number.isInteger(count))
                  dispatch({ type: 'setQvMinimum', minimum: count });
                else e.target.value = String(state.qvMinimum);
              }}
              className="w-24 rounded-sm border border-border-strong bg-surface px-3 py-1.5"
            />
          </div>

          <div className="border-t border-border-subtle pt-4">
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={state.autoTerms}
                onChange={(e) => dispatch({ type: 'setAutoTerms', enabled: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-accent"
              />
              <span>
                <span className="font-medium">Fachbegriffe automatisch erkennen</span>
                <span className="block text-ink-muted">
                  Erkennt Fachbegriffe aus Bildungsplan und Fachlexikon in deinen Journalen und verknüpft sie
                  im Fachbuch mit Erklärungen, Leistungszielen und verwandten Journalen. Läuft nur auf diesem
                  Computer; deine Texte werden nicht verändert.
                </span>
              </span>
            </label>
          </div>

          {writing.focusAvailable && (
            <div className="border-t border-border-subtle pt-4">
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={state.windowsFocus}
                  onChange={(e) =>
                    dispatch({ type: 'windowsSettings', change: { windowsFocus: e.target.checked } })
                  }
                  className="mt-0.5 h-4 w-4 accent-accent"
                />
                <span>
                  <span className="font-medium">Windows-Fokus in der Schreibzeit</span>
                  <span className="block text-ink-muted">
                    Aktiviert während laufender Schreibzeit automatisch den Windows-Fokusmodus.
                  </span>
                </span>
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
            <div>
              <p className="font-medium">Dot (Maskottchen)</p>
              <p className="text-ink-muted">
                Aktueller Modus: <strong>{currentDotLabel}</strong>. Grösse, Mimik, CMY-Farbspiel,
                Schreib-Peek und Auslöser findest du im eigenen Tab.
              </p>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'selectSettingsTab', tab: 'dot' })}
              className="inline-flex items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium hover:bg-hover"
            >
              Dot konfigurieren <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Foto-Eingang (Smartphone) */}
      <PhotoInboxSettings />

      {/* Benachrichtigungen & Erinnerungen */}
      <section aria-labelledby="settings-reminders" className={card}>
        <div>
          <h2 id="settings-reminders" className="text-lg font-semibold">
            Erinnerungen
          </h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            Optionale Erinnerung, wenn längere Zeit kein neues Journal festgehalten wurde.
          </p>
        </div>

        <div className="space-y-3 text-sm">
          <label className="flex items-start gap-2.5">
            <input
              ref={reminderRef}
              type="checkbox"
              checked={state.journalReminderEnabled}
              onChange={(e) =>
                dispatch({
                  type: 'setJournalReminder',
                  enabled: e.target.checked,
                  snoozedUntil: null,
                })
              }
              className="mt-0.5 h-4 w-4 accent-accent"
            />
            <span>
              <span className="font-medium">Windows-Erinnerung für neue Journale</span>
              <span className="block text-ink-muted">
                Zeigt eine Windows-Benachrichtigung, wenn längere Zeit kein Auftrag festgehalten wurde.
              </span>
            </span>
          </label>
          {state.journalReminderEnabled && (
            <div className="ml-6 flex flex-wrap items-center gap-3">
              {scheduledReminders ? (
                <label className="flex items-center gap-2">
                  Werktags um{' '}
                  <input
                    className="rounded-sm border border-border-strong bg-surface px-2 py-1"
                    type="time"
                    value={state.reminderTime}
                    onChange={(e) => {
                      if (e.target.value)
                        dispatch({ type: 'windowsSettings', change: { reminderTime: e.target.value } });
                    }}
                  />
                </label>
              ) : (
                <span className="text-ink-muted">
                  Diese Version erinnert dich, solange Lernjournal geöffnet ist.
                </span>
              )}
              <label htmlFor="settings-reminder-days">Erinnerungsabstand (Tage)</label>
              <input
                id="settings-reminder-days"
                type="number"
                min={JOURNAL_REMINDER.minDays}
                max={JOURNAL_REMINDER.maxDays}
                defaultValue={state.journalReminderDays}
                onBlur={(e) => {
                  const days = e.target.valueAsNumber;
                  if (
                    e.target.validity.valid &&
                    Number.isInteger(days) &&
                    days >= JOURNAL_REMINDER.minDays &&
                    days <= JOURNAL_REMINDER.maxDays
                  )
                    dispatch({ type: 'setJournalReminder', days });
                  else e.target.value = String(state.journalReminderDays);
                }}
                className="w-20 rounded-sm border border-border-strong bg-surface px-2.5 py-1.5"
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
