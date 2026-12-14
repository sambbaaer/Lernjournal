// Stellt Zustand und dispatch allen Komponenten zur Verfügung.
import { createContext, useContext, useLayoutEffect, useReducer, type ReactNode } from 'react';
import { JOURNAL_REMINDER } from '@shared/backup';
import { COLLECTION_LIMITS } from '@shared/export';
import { savedDotMode } from '../dot/dot-triggers';
import { savedDotPreferences } from '../dot/dot-preferences';
import { isAccentColor } from './accent-color';
import { initialState, reducer, ZOOM_STEPS, type Action, type AppState } from './app-state';

type Ctx = { scheduledReminders: boolean; state: AppState; dispatch: (a: Action) => void };
const AppContext = createContext<Ctx | null>(null);

const PREFERENCES_KEY = 'lernjournal.preferences';

function withPreferences(state: AppState): AppState {
  try {
    const stored = JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? '{}');
    const appearance = stored.appearance;
    const qvMinimum = stored.qvMinimum;
    const zoomPercent = stored.zoomPercent;
    const journalReminderEnabled = stored.journalReminderEnabled;
    const journalReminderDays = stored.journalReminderDays;
    const journalReminderSnoozedUntil = stored.journalReminderSnoozedUntil;
    const autoTerms = stored.autoTerms;
    const dot = savedDotMode(stored.dot);
    // Bis 0.4.2 fehlte die Angabe: dann gehören die Feineinstellungen zum aktuellen Modus.
    const lastMode = savedDotMode(stored.dotPrefsMode);
    const dotPrefsMode = dot !== 'aus' ? dot : lastMode !== 'aus' ? lastMode : 'immer';
    return {
      ...state,
      dot,
      dotPrefs: savedDotPreferences(stored.dotPrefs, dotPrefsMode),
      dotPrefsMode,
      // Frühere Versionen speicherten auch den Vorgabewert. Nur die ausdrückliche
      // Wahl oder das Schliessen der neuen Frage zählt als Antwort.
      dotChoiceMade: stored.dotChoiceMade === true,
      windowsFocus: stored.windowsFocus !== false,
      reminderTime:
        typeof stored.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(stored.reminderTime)
          ? stored.reminderTime
          : state.reminderTime,
      appearance: appearance === 'dark' || appearance === 'system' ? appearance : state.appearance,
      accentColor: isAccentColor(stored.accentColor) ? stored.accentColor : state.accentColor,
      qvMinimum:
        Number.isInteger(qvMinimum) && qvMinimum >= 1 && qvMinimum <= COLLECTION_LIMITS.maxJournals
          ? qvMinimum
          : state.qvMinimum,
      zoomPercent:
        typeof zoomPercent === 'number' && ZOOM_STEPS.includes(zoomPercent as (typeof ZOOM_STEPS)[number])
          ? zoomPercent
          : state.zoomPercent,
      journalReminderEnabled:
        typeof journalReminderEnabled === 'boolean' ? journalReminderEnabled : state.journalReminderEnabled,
      journalReminderDays:
        Number.isInteger(journalReminderDays) &&
        journalReminderDays >= JOURNAL_REMINDER.minDays &&
        journalReminderDays <= JOURNAL_REMINDER.maxDays
          ? journalReminderDays
          : state.journalReminderDays,
      journalReminderSnoozedUntil:
        typeof journalReminderSnoozedUntil === 'string' ? journalReminderSnoozedUntil : null,
      autoTerms: typeof autoTerms === 'boolean' ? autoTerms : state.autoTerms,
    };
  } catch {
    return state;
  }
}

export function AppProvider({
  children,
  scheduledReminders,
}: {
  children: ReactNode;
  scheduledReminders: boolean;
}) {
  const [state, dispatch] = useReducer(reducer, initialState, withPreferences);
  const {
    appearance,
    accentColor,
    qvMinimum,
    zoomPercent,
    dot,
    dotPrefs,
    dotPrefsMode,
    dotChoiceMade,
    windowsFocus,
    reminderTime,
    journalReminderEnabled,
    journalReminderDays,
    journalReminderSnoozedUntil,
    autoTerms,
  } = state;
  useLayoutEffect(() => {
    document.documentElement.dataset['theme'] = appearance;
    document.documentElement.dataset['accent'] = accentColor;
    try {
      localStorage.setItem(
        PREFERENCES_KEY,
        JSON.stringify({
          appearance,
          accentColor,
          qvMinimum,
          zoomPercent,
          dot,
          dotPrefs,
          dotPrefsMode,
          dotChoiceMade,
          windowsFocus,
          reminderTime,
          journalReminderEnabled,
          journalReminderDays,
          journalReminderSnoozedUntil,
          autoTerms,
        }),
      );
    } catch {
      // Die Einstellung gilt auch ohne verfügbaren lokalen Browser-Speicher in dieser Sitzung.
    }
  }, [
    appearance,
    accentColor,
    qvMinimum,
    zoomPercent,
    dot,
    dotPrefs,
    dotPrefsMode,
    dotChoiceMade,
    windowsFocus,
    reminderTime,
    journalReminderEnabled,
    journalReminderDays,
    journalReminderSnoozedUntil,
    autoTerms,
  ]);
  return (
    <AppContext.Provider value={{ state, dispatch, scheduledReminders }}>{children}</AppContext.Provider>
  );
}

export function useApp(): Ctx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp() ausserhalb von <AppProvider> verwendet');
  return ctx;
}
