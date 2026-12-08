// Automatische Fachbegriff-Erkennung (ADR 0014): welche eingebauten
// Fachbegriffe stehen in welchem Journal? Gelesen wird der gespeicherte Text
// (Titel, Abschnitte, Bildlegenden). Nichts wird gespeichert oder verändert –
// das Ergebnis ist eine Sicht wie das Fachbuch selbst. Ein Zwischenspeicher je
// Journal (Schlüssel: Änderungszeit) hält wiederholte Abfragen schnell.
import { plainTextOf } from '@shared/journal';
import { erkenneBegriffe } from '@shared/fachwissen/erkennen';
import type { FachwissenScan } from '@shared/fachwissen/ipc';
import type { Db } from '../db/connection';

type Row = { id: string; updated_at: string };

export class FachwissenService {
  private cache = new Map<string, { updatedAt: string; terms: string[] }>();
  private cacheDb: Db | null = null;

  constructor(private readonly getDb: () => Db) {}

  scan(): FachwissenScan {
    const db = this.getDb();
    if (db !== this.cacheDb) {
      this.cache.clear();
      this.cacheDb = db;
    }
    const rows = db.prepare('SELECT id, updated_at FROM journal').all() as Row[];
    const read = db.prepare('SELECT title, sections_json FROM journal WHERE id = ?');
    const captions = db.prepare("SELECT caption FROM media WHERE journal_id = ? AND caption <> ''");
    const seen = new Set<string>();
    const journals: FachwissenScan['journals'] = [];
    for (const r of rows) {
      seen.add(r.id);
      let entry = this.cache.get(r.id);
      if (!entry || entry.updatedAt !== r.updated_at) {
        const j = read.get(r.id) as { title: string; sections_json: string } | undefined;
        if (!j) continue;
        entry = {
          updatedAt: r.updated_at,
          terms: erkenneBegriffe(textOf(j, captions.all(r.id) as { caption: string }[])),
        };
        this.cache.set(r.id, entry);
      }
      if (entry.terms.length) journals.push({ id: r.id, terms: entry.terms });
    }
    for (const id of this.cache.keys()) if (!seen.has(id)) this.cache.delete(id);
    return { journals };
  }
}

function textOf(j: { title: string; sections_json: string }, captions: { caption: string }[]): string {
  const parts = [j.title];
  try {
    const sections = JSON.parse(j.sections_json) as { heading?: string | null; doc?: unknown }[];
    for (const s of Array.isArray(sections) ? sections : []) parts.push(plainTextOf(s.doc));
  } catch {
    // Unlesbarer Inhalt: nur der Titel zählt
  }
  for (const c of captions) parts.push(c.caption);
  return parts.join('\n');
}
