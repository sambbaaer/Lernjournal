// Erzeugt src/shared/fachwissen/begriffe.ts aus glossar.txt und lexikon.txt.
// Aufruf: node scripts/fachwissen/generate.mjs src/shared/fachwissen/begriffe.ts
// Zeilenformat: id|Name|Formen;…|Kurzerklärung|siehe;…|Leistungsziele;…|Dossiers;…
import { readFileSync, writeFileSync } from 'node:fs';
const [, , out] = process.argv;
const rows = [];
for (const f of ['glossar.txt', 'lexikon.txt']) {
  for (const line of readFileSync(new URL(f, import.meta.url), 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [id, name, formen, kurz, siehe, ziele = '', dossiers = ''] = line.split('|');
    rows.push({
      id,
      name,
      formen: formen
        .split(';')
        .map((x) => x.trim())
        .filter(Boolean),
      kurz: kurz.trim() || null,
      siehe: siehe.split(';').filter(Boolean),
      ziele: ziele.split(';').filter(Boolean),
      dossiers: dossiers.split(';').filter(Boolean),
      quelle: f.endsWith('glossar.txt') ? 'glossar' : 'lexikon',
    });
  }
}
const ids = new Set(rows.map((r) => r.id));
if (ids.size !== rows.length) throw new Error('doppelte IDs');
for (const r of rows) {
  // Der Name selbst ist eine Wortform, wenn er ein schlichter Begriff ist
  // (höchstens zwei Wörter, ohne Klammer, «und», «von», «an»)
  const schlicht = /^[\p{L}-]+(?: [\p{L}-]+)?$/u.test(r.name) && !/ (?:und|von|an) /.test(` ${r.name} `);
  if (schlicht && !r.formen.some((f) => f.toLowerCase() === r.name.toLowerCase())) r.formen.unshift(r.name);
  if (!r.formen.length) throw new Error('keine Formen: ' + r.id);
  r.siehe = r.siehe.filter((s) => ids.has(s) && s !== r.id);
}
// Wortformen eindeutig: dieselbe Form darf nicht zwei Begriffen gehören
const owner = new Map();
for (const r of rows)
  for (const f of r.formen) {
    const k = f.toLowerCase();
    if (owner.has(k) && owner.get(k) !== r.id) console.warn('Form doppelt:', f, owner.get(k), r.id);
    owner.set(k, r.id);
  }
const q = (s) => JSON.stringify(s);
const arr = (a) => `[${a.map(q).join(', ')}]`;
let ts = `// Eingebaute Fachbegriffe für die automatische Erkennung (SPEC v1.27, ADR 0014).
// ERZEUGT – Quelle und Erzeugung: docs/adr/0014-fachbegriffe-automatisch.md.
//
// «glossar»: Begriff, Synonyme, Kurzerklärung und Querbezüge aus dem Glossar
// des Ben-Wikis (Lern mit Ben), abgefragt über die BiPla-Anbindung.
// «lexikon»: Fachbegriffe aus den Dossiers (Lexikon-Anbindung); Zuordnung zu
// Dossier und Leistungszielen, ohne eigene Erklärung.
// Die Liste wird in der Oberfläche NIE als Ganzes angezeigt – sichtbar sind
// nur Begriffe, die in den eigenen Journalen vorkommen.
import type { Fachbegriff } from './types';

export const FACHBEGRIFFE: readonly Fachbegriff[] = [
`;
for (const r of rows) {
  ts += `  {\n    id: ${q(r.id)},\n    name: ${q(r.name)},\n    formen: ${arr(r.formen)},\n    kurz: ${r.kurz ? q(r.kurz) : 'null'},\n    siehe: ${arr(r.siehe)},\n    ziele: ${arr(r.ziele)},\n    dossiers: ${arr(r.dossiers)},\n    quelle: ${q(r.quelle)},\n  },\n`;
}
ts += '];\n';
writeFileSync(out, ts);
console.log(rows.length, 'Begriffe');
