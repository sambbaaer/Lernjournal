// Automatische Erkennung von Fachbegriffen in Journaltexten (ADR 0014).
//
// Rein lokal und ohne Netz: Der Text wird mit den eingebauten Begriffen
// verglichen. Gefunden wird ein Begriff als ganzes Wort, auch mit üblichen
// deutschen Endungen («Druckbogens», «Rasterpunkte»). Abkürzungen und
// gemischte Schreibweisen («GzD», «pH», «CMYK») nur genau so geschrieben;
// sonst entscheidet bei einzelnen Wörtern der erste Buchstabe – «Nutzen»
// (Nomen) zählt, «nutzen» (Verb) nicht; Mehrwortbegriffe («optische Dichte»)
// dürfen klein beginnen. ß und ss gelten als gleich.
import { FACHBEGRIFFE } from './begriffe';
import { HANDLUNGSKOMPETENZEN, LEISTUNGSZIELE } from './bildungsplan';
import type { Fachbegriff, Leistungsziel } from './types';

export type { Fachbegriff, Leistungsziel } from './types';

const ENDUNG = '(?:e|en|n|s|es|er|ern|ns)?';
const GRENZE_VORNE = '(?<![\\p{L}\\p{N}])';
const GRENZE_HINTEN = '(?![\\p{L}\\p{N}])';

function normalisieren(text: string): string {
  return text.normalize('NFC').replace(/ß/g, 'ss');
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Genaue Schreibweise nötig? Abkürzungen, Ziffern, Grossbuchstaben im Wort
// («GzD», «pH», «CMYK») – nicht der Anfang eines weiteren Wortes («Optische Dichte»)
function genau(form: string): boolean {
  return /\p{N}/u.test(form) || form.split(/[\s-]+/).some((wort) => /\p{Lu}/u.test(wort.slice(1)));
}

type Muster = { begriff: string; form: string; exakt: boolean; re: RegExp };

function musterFuer(b: Fachbegriff): Muster[] {
  return b.formen.map((roh) => {
    const form = normalisieren(roh);
    const endung = /\p{L}$/u.test(form) ? ENDUNG : '';
    const body = escapeRegex(form.toLowerCase()).replace(/ /g, '\\s+');
    return {
      begriff: b.id,
      form,
      exakt: genau(form),
      re: new RegExp(`${GRENZE_VORNE}${body}${endung}${GRENZE_HINTEN}`, 'gu'),
    };
  });
}

let alleMuster: Muster[] | null = null;
function muster(): Muster[] {
  alleMuster ??= FACHBEGRIFFE.flatMap(musterFuer);
  return alleMuster;
}

// IDs der Begriffe, die im Text vorkommen (in der Reihenfolge der Begriffsliste)
export function erkenneBegriffe(text: string): string[] {
  const original = normalisieren(text);
  const klein = original.toLowerCase();
  // Kleinschreibung ändert die Länge (seltene Sonderzeichen)? Dann ohne Prüfung der Schreibweise
  const vergleichbar = klein.length === original.length;
  const gefunden = new Set<string>();
  for (const m of muster()) {
    if (gefunden.has(m.begriff)) continue;
    m.re.lastIndex = 0;
    for (let treffer = m.re.exec(klein); treffer; treffer = m.re.exec(klein)) {
      if (passt(m, vergleichbar ? original.slice(treffer.index, treffer.index + m.form.length) : null)) {
        gefunden.add(m.begriff);
        break;
      }
    }
  }
  return FACHBEGRIFFE.filter((b) => gefunden.has(b.id)).map((b) => b.id);
}

function passt(m: Muster, stelle: string | null): boolean {
  if (stelle === null) return true;
  if (m.exakt) return stelle.replace(/\s+/g, ' ') === m.form;
  // Mehrwortbegriffe beginnen im Satz oft klein («die optische Dichte»)
  if (/\s/.test(m.form)) return true;
  return stelle[0] === m.form[0];
}

const NACH_ID = new Map(FACHBEGRIFFE.map((b) => [b.id, b]));

export function fachbegriff(id: string): Fachbegriff | undefined {
  return NACH_ID.get(id);
}

export function leistungsziel(id: string): (Leistungsziel & { id: string; kompetenz: string | null }) | null {
  const z = LEISTUNGSZIELE[id];
  if (!z) return null;
  const hk = id.split('.')[0]!;
  return { ...z, id, kompetenz: HANDLUNGSKOMPETENZEN[hk] ?? null };
}

// Begriffs-Index über alle Journale: Begriff → Journale und Journal → Begriffe
export type BegriffsIndex = {
  nachBegriff: Map<string, string[]>;
  nachJournal: Map<string, string[]>;
};

export function begriffsIndex(journale: readonly { id: string; terms: readonly string[] }[]): BegriffsIndex {
  const nachBegriff = new Map<string, string[]>();
  const nachJournal = new Map<string, string[]>();
  for (const j of journale) {
    nachJournal.set(j.id, [...j.terms]);
    for (const t of j.terms) {
      const liste = nachBegriff.get(t);
      if (liste) liste.push(j.id);
      else nachBegriff.set(t, [j.id]);
    }
  }
  return { nachBegriff, nachJournal };
}

// Verwandte Journale: teilen Fachbegriffe mit dem gegebenen Journal. Je mehr
// gemeinsame Begriffe, desto weiter oben; bei Gleichstand der seltenere
// Begriff (er verbindet gezielter) – dann die Reihenfolge der Eingabe.
export function verwandteJournale(
  index: BegriffsIndex,
  journalId: string,
  erlaubt: (id: string) => boolean,
  limit = 4,
): { id: string; gemeinsam: string[] }[] {
  const eigene = index.nachJournal.get(journalId) ?? [];
  const punkte = new Map<string, { gemeinsam: string[]; gewicht: number }>();
  for (const t of eigene) {
    const andere = (index.nachBegriff.get(t) ?? []).filter((id) => id !== journalId && erlaubt(id));
    // Begriffe, die fast überall stehen, verbinden kaum etwas
    const gewicht = 1 / Math.max(1, andere.length);
    for (const id of andere) {
      const p = punkte.get(id) ?? { gemeinsam: [], gewicht: 0 };
      p.gemeinsam.push(t);
      p.gewicht += gewicht;
      punkte.set(id, p);
    }
  }
  return [...punkte.entries()]
    .sort((a, b) => b[1].gemeinsam.length - a[1].gemeinsam.length || b[1].gewicht - a[1].gewicht)
    .slice(0, limit)
    .map(([id, p]) => ({ id, gemeinsam: p.gemeinsam }));
}
