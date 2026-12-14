// Datenformat 10: üK-Arbeiten und Einstellungen, geschützt auch bei direkten DB-Schreibzugriffen.
export const SCHEMA_V10 = /* sql */ `
ALTER TABLE journal ADD COLUMN kind TEXT NOT NULL DEFAULT 'lernbericht'
  CHECK (kind IN ('lernbericht', 'uek_arbeit') AND (kind = 'lernbericht' OR (qv_selected = 0 AND learning_place = 'uek')));

CREATE TRIGGER journal_kind_immutable BEFORE UPDATE OF kind ON journal
WHEN OLD.kind <> NEW.kind
BEGIN
  SELECT RAISE(ABORT, 'Die Journal-Art ist unveränderlich');
END;

CREATE TABLE uek_work (
  journal_id TEXT NOT NULL PRIMARY KEY REFERENCES journal(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL UNIQUE CHECK (typeof(slot) = 'integer' AND slot BETWEEN 1 AND 50),
  main_topic TEXT NOT NULL DEFAULT '' CHECK (length(main_topic) <= 200),
  course TEXT NOT NULL DEFAULT '' CHECK (length(course) <= 200),
  class_name TEXT NOT NULL DEFAULT '' CHECK (length(class_name) <= 100),
  due_date TEXT CHECK (date(due_date, '+0 days') IS due_date),
  school TEXT NOT NULL DEFAULT '' CHECK (length(school) <= 200)
);

CREATE TRIGGER uek_work_kind_insert BEFORE INSERT ON uek_work
WHEN (SELECT kind FROM journal WHERE id = NEW.journal_id) IS NOT 'uek_arbeit'
BEGIN
  SELECT RAISE(ABORT, 'Titelblatt gehört zu einer üK-Arbeit');
END;

CREATE TRIGGER uek_work_journal_immutable BEFORE UPDATE OF journal_id ON uek_work
WHEN OLD.journal_id <> NEW.journal_id
BEGIN
  SELECT RAISE(ABORT, 'Die Zuordnung zur üK-Arbeit ist unveränderlich');
END;

ALTER TABLE project ADD COLUMN uek_settings TEXT CHECK (uek_settings IS NULL OR json_valid(uek_settings));
`;
