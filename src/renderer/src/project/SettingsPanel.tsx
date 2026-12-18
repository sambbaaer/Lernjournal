// Einstellungen → «Allgemein»: Darstellung, Lernen & Schreiben, Erinnerungen und Foto-Eingang.
// Dot hat einen eigenen Bereich, projektbezogene Daten liegen unter «Projekt & Daten».
import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { JOURNAL_REMINDER } from '@shared/backup';
import { COLLECTION_LIMITS } from '@shared/export';
import { useWriting } from '../shell/Writing';
import { useApp } from '../state/AppContext';
import type { Appearance } from '../state/app-state';
import { AccentColorField } from './AccentColorField';
import { PhotoInboxSettings } from './PhotoInboxSettings';
import {
  SettingRow,
  SettingRows,
  SettingsCard,
  SettingSwitch,
  settingsButton,
  settingsField,
} from './settings-ui';

// Zahlenfelder übernehmen den Wert beim Verlassen; Enter soll dasselbe tun.
function commitOnEnter(e: KeyboardEvent<HTMLInputElement>) {
  if (e.key === 'Enter') e.currentTarget.blur();
}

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

  async function openWindowsFocus() {
    const result = await window.lernjournal.app.openFocusSettings();
    if (!result.ok || !result.data)
      dispatch({ type: 'notice', text: 'Die Windows-Einstellungen konnten nicht geöffnet werden.' });
  }

  return (
    <div className="space-y-5">
      <SettingsCard id="settings-appearance" title="Darstellung">
        <SettingRows>
          <SettingRow title="Farbschema" htmlFor={`${baseId}-appearance`}>
            <select
              id={`${baseId}-appearance`}
              value={state.appearance}
              onChange={(e) => dispatch({ type: 'setAppearance', appearance: e.target.value as Appearance })}
              className={settingsField}
            >
              <option value="light">Hell</option>
              <option value="dark">Dunkel</option>
              <option value="system">Wie Windows</option>
            </select>
          </SettingRow>
          {/* Eigener Rahmen: Auf einem fieldset liefe die Trennlinie durch die Beschriftung */}
          <div>
            <AccentColorField
              label="Akzentfarbe"
              value={state.accentColor}
              onChange={(accentColor) => dispatch({ type: 'setAccentColor', accentColor })}
            />
          </div>
        </SettingRows>
      </SettingsCard>

      <SettingsCard id="settings-learning" title="Lernen & Schreiben">
        <SettingRows>
          <SettingRow
            title="Mindestanzahl Journale für das QV"
            htmlFor={`${baseId}-qv-min`}
            detail="Daran misst Lernjournal deinen Fortschritt."
          >
            <input
              id={`${baseId}-qv-min`}
              type="number"
              min={1}
              max={COLLECTION_LIMITS.maxJournals}
              defaultValue={state.qvMinimum}
              onKeyDown={commitOnEnter}
              onBlur={(e) => {
                const count = e.target.valueAsNumber;
                if (e.target.validity.valid && Number.isInteger(count))
                  dispatch({ type: 'setQvMinimum', minimum: count });
                else e.target.value = String(state.qvMinimum);
              }}
              className={`w-20 ${settingsField}`}
            />
          </SettingRow>
          <SettingSwitch
            title="Fachbegriffe automatisch erkennen"
            detail="Verbindet Fachbegriffe im Fachbuch mit Erklärungen und verwandten Journalen. Läuft nur auf diesem Computer und verändert deine Texte nicht."
            checked={state.autoTerms}
            onChange={(enabled) => dispatch({ type: 'setAutoTerms', enabled })}
          />
          {writing.focusAvailable ? (
            <SettingSwitch
              title="Windows-Fokus in der Schreibzeit"
              detail="Startet den Fokus standardmässig mit der Schreibzeit. «Pause» beendet die eigene Fokussitzung, «Weiter» startet sie für die Restzeit neu. Schaltest du den Fokus in Windows aus, pausiert die Schreibzeit."
              checked={state.windowsFocus}
              onChange={(windowsFocus) => dispatch({ type: 'windowsSettings', change: { windowsFocus } })}
            />
          ) : (
            <SettingRow
              title="Windows-Fokus in der Schreibzeit"
              detail="Auf diesem Computer kann Lernjournal den Fokus nicht selbst starten. Du kannst ihn in Windows einschalten."
            >
              <button type="button" className={settingsButton} onClick={() => void openWindowsFocus()}>
                In Windows öffnen …
              </button>
            </SettingRow>
          )}
        </SettingRows>
      </SettingsCard>

      <SettingsCard id="settings-reminders" title="Erinnerungen">
        <SettingRows>
          <SettingSwitch
            inputRef={reminderRef}
            title="Windows-Erinnerung für neue Journale"
            detail={
              scheduledReminders
                ? 'Meldet sich, wenn du längere Zeit kein Journal geschrieben hast.'
                : 'Meldet sich, wenn du längere Zeit kein Journal geschrieben hast. Diese Version erinnert dich nur, solange Lernjournal geöffnet ist.'
            }
            checked={state.journalReminderEnabled}
            onChange={(enabled) => dispatch({ type: 'setJournalReminder', enabled, snoozedUntil: null })}
          />
          {state.journalReminderEnabled && (
            <SettingRow
              title="Erinnerungsabstand (Tage)"
              htmlFor="settings-reminder-days"
              detail="So lange wartet Lernjournal nach deinem letzten Journal."
            >
              <input
                id="settings-reminder-days"
                type="number"
                min={JOURNAL_REMINDER.minDays}
                max={JOURNAL_REMINDER.maxDays}
                defaultValue={state.journalReminderDays}
                onKeyDown={commitOnEnter}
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
                className={`w-20 ${settingsField}`}
              />
            </SettingRow>
          )}
          {state.journalReminderEnabled && scheduledReminders && (
            <SettingRow title="Uhrzeit (werktags)" htmlFor={`${baseId}-reminder-time`}>
              <input
                id={`${baseId}-reminder-time`}
                className={settingsField}
                type="time"
                value={state.reminderTime}
                onChange={(e) => {
                  if (e.target.value)
                    dispatch({ type: 'windowsSettings', change: { reminderTime: e.target.value } });
                }}
              />
            </SettingRow>
          )}
        </SettingRows>
      </SettingsCard>

      <PhotoInboxSettings />
    </div>
  );
}
