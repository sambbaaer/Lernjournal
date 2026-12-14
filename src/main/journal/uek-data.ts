import { DEFAULT_UEK_SETTINGS, UekSettingsSchema, UekWorkSchema } from '@shared/uek';
import type { Db } from '../db/connection';

export function readUekSettings(db: Db) {
  const row = db.prepare('SELECT uek_settings FROM project').get() as
    { uek_settings: string | null } | undefined;
  return row?.uek_settings ? UekSettingsSchema.parse(JSON.parse(row.uek_settings)) : DEFAULT_UEK_SETTINGS;
}

export const UEK_COVER_COLUMNS =
  'slot, main_topic AS mainTopic, course, class_name AS className, due_date AS dueDate, school';

export function verifyUekData(db: Db) {
  readUekSettings(db);
  if (
    db
      .prepare(
        `SELECT 1 FROM journal j LEFT JOIN uek_work u ON u.journal_id = j.id
      WHERE (j.kind = 'uek_arbeit') <> (u.journal_id IS NOT NULL) LIMIT 1`,
      )
      .get()
  ) {
    throw new Error('Titelblatt-Zuordnung ist ungültig');
  }
  for (const row of db.prepare(`SELECT ${UEK_COVER_COLUMNS} FROM uek_work`).iterate()) {
    UekWorkSchema.parse(row);
  }
}
