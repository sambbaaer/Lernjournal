import { JOURNAL_REMINDER } from '@shared/backup';
import type { ReminderConfig } from '@shared/windows';
const DAY = 86400000;
// Die Frist ist in 24-Stunden-Tagen definiert. Erst anschliessend wird auf
// lokale Uhrzeit und Montag bis Freitag aufgerundet (inkl. Sommerzeit).
export function nextReminder(settings: ReminderConfig, base: number, now: number) {
  if (!settings.enabled || !Number.isFinite(base) || base > now + JOURNAL_REMINDER.clockToleranceMs)
    return null;
  const snooze = Date.parse(settings.snoozedUntil ?? '');
  const validSnooze =
    snooze > now && snooze - now <= JOURNAL_REMINDER.snoozeDays * DAY + JOURNAL_REMINDER.clockToleranceMs;
  const due = Math.max(now + 1000, base + settings.days * DAY, validSnooze ? snooze : 0);
  const at = new Date(due);
  at.setHours(Number(settings.time.slice(0, 2)), Number(settings.time.slice(3)), 0, 0);
  while (at.getTime() < due || at.getDay() === 0 || at.getDay() === 6) at.setDate(at.getDate() + 1);
  return at.getTime();
}
