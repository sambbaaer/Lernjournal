import { z } from 'zod';

export const actions = [
  'new-journal',
  'search',
  'reminder-new-journal',
  'reminder-snooze',
  'writing-break',
  'writing-extend',
  'writing-finish',
] as const;
export type ActionName = (typeof actions)[number];
export const Launch = z
  .enum(['new-journal', 'search', 'reminder-new-journal', 'reminder-snooze', 'import-archive'])
  .nullable();
export const Badge = z.strictObject({ kind: z.enum(['none', 'reminder', 'handover']) });
export const WRITING_EXTENSION_MS = 5 * 60000;
export function canExtendWriting(total: number): boolean {
  return total + WRITING_EXTENSION_MS <= 480 * 60000;
}

export const TimerCommand = z.union([
  z.strictObject({ action: z.literal('start'), minutes: z.int().min(1).max(240), focus: z.boolean() }),
  z.strictObject({ action: z.enum(['pause', 'resume', 'stop', 'extend', 'break', 'continue', 'read']) }),
]);
export type TimerInput = z.infer<typeof TimerCommand>;
export const TimerState = z.strictObject({
  mode: z.enum(['idle', 'writing', 'paused', 'finished', 'break', 'rested']),
  remaining: z.number().nonnegative(),
  total: z.number().nonnegative(),
  focusAvailable: z.boolean(),
  focusStatus: z.enum(['off', 'linked', 'independent', 'interrupted']),
});
export type TimerSnapshot = z.infer<typeof TimerState>;
export const ReminderSettings = z.strictObject({
  enabled: z.boolean(),
  days: z.int().min(1).max(365),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  snoozedUntil: z.iso.datetime().nullable(),
  dot: z.boolean(),
});
export type ReminderConfig = z.infer<typeof ReminderSettings>;
