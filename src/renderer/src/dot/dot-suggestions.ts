// Regelbasierte, komplett lokale Vorschlags-Engine für Dot:
// Findet für das geöffnete Journal passende, noch nicht verknüpfte Journale
// sowie fehlende Kategorien und Schlagwörter anhand von Fachbegriffen,
// gemeinsamen Schlagwörtern und Titel-/Textübereinstimmungen.
import { erkenneBegriffe, fachbegriff } from '@shared/fachwissen/erkennen';
import type { JournalSummary } from '@shared/journal';
import { searchKey } from '@shared/links';
import { nameKey, type Taxonomy } from '@shared/taxonomy';

export type SuggestedJournalLink = {
  id: string;
  title: string;
  reasons: string[];
  score: number;
};

export type SuggestedCategory = {
  id: string;
  name: string;
};

export type DotLinkSuggestion = {
  /** Eindeutige Signatur dieses Vorschlags (für Cooldown & Ablehnung) */
  signature: string;
  journalId: string;
  journals: SuggestedJournalLink[];
  categories: SuggestedCategory[];
  tags: string[];
};

export type SuggestionInput = {
  current: Pick<JournalSummary, 'id' | 'title' | 'categoryIds' | 'tagIds' | 'status'>;
  /** Aktueller Klartext aus allen Abschnitten des geöffneten Journals */
  currentText: string;
  /** Alle Journale des Projekts */
  allJournals: readonly JournalSummary[];
  /** Bereits direkt oder im Text verknüpfte Journal-IDs */
  linkedIds: ReadonlySet<string>;
  /** Projekt-Kategorien und -Schlagwörter */
  taxonomy: Taxonomy;
  /** Optional: Fachbegriffe je Journal aus search.fachbegriffe() */
  scannedTermsByJournal?: ReadonlyMap<string, readonly string[]>;
};

const STOPWORDS = new Set([
  'ab',
  'aber',
  'alle',
  'alles',
  'also',
  'arbeit',
  'arbeiten',
  'auch',
  'auftrag',
  'aus',
  'bei',
  'beim',
  'bericht',
  'betrieb',
  'bis',
  'dabei',
  'damit',
  'dann',
  'das',
  'dass',
  'dem',
  'den',
  'der',
  'des',
  'die',
  'dies',
  'diese',
  'diesem',
  'diesen',
  'dieser',
  'dieses',
  'durch',
  'ein',
  'eine',
  'einem',
  'einen',
  'einer',
  'eines',
  'fuer',
  'ganz',
  'gemacht',
  'habe',
  'haben',
  'hat',
  'heute',
  'hier',
  'ich',
  'ihr',
  'ihre',
  'immer',
  'ist',
  'jetzt',
  'journal',
  'kann',
  'kein',
  'keine',
  'konnte',
  'machen',
  'mehr',
  'mein',
  'meine',
  'mit',
  'muss',
  'nach',
  'neue',
  'neuen',
  'neuer',
  'nicht',
  'noch',
  'nur',
  'oder',
  'ohne',
  'sehr',
  'sein',
  'seine',
  'sich',
  'sind',
  'so',
  'soll',
  'thema',
  'ueber',
  'und',
  'uns',
  'unter',
  'vom',
  'von',
  'vor',
  'war',
  'waren',
  'was',
  'weil',
  'wenn',
  'werden',
  'wie',
  'wieder',
  'wir',
  'wird',
  'woche',
  'wurde',
  'wurden',
  'zum',
  'zur',
  'zwei',
]);

function significantWords(text: string): Set<string> {
  const words = searchKey(text)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 5 && !STOPWORDS.has(w));
  return new Set(words);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(haystackNorm: string, phraseNorm: string): boolean {
  if (!phraseNorm || phraseNorm.length < 3) return false;
  const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(phraseNorm)}($|[^a-z0-9])`);
  return re.test(haystackNorm);
}

/**
 * Ermittelt sinnvolle, hochrelevante Verknüpfungs- und Themenvorschläge
 * für das aktuell geöffnete Journal. Gibt null zurück, wenn nichts sicher passt.
 */
export function computeDotSuggestions(input: SuggestionInput): DotLinkSuggestion | null {
  const { current, currentText, allJournals, linkedIds, taxonomy, scannedTermsByJournal } = input;
  const fullText = `${current.title}\n${currentText}`.trim();
  if (fullText.length < 10) return null;

  const fullNorm = searchKey(fullText);
  const currentTitleWords = significantWords(current.title);
  const currentBodyWords = significantWords(fullText);

  // Fachbegriffe im aktuellen Journal direkt lokal erkennen (sofort aktuell, auch ungespeichert)
  const detectedTermIds = erkenneBegriffe(fullText);
  const currentTerms = new Set(detectedTermIds);
  const currentTagIds = new Set(current.tagIds);
  const currentCategoryIds = new Set(current.categoryIds);

  const tagById = new Map(taxonomy.tags.map((t) => [t.id, t.name]));

  // --- 1. Verwandte Journale finden ------------------------------------------
  const journalCandidates: SuggestedJournalLink[] = [];
  for (const other of allJournals) {
    if (other.id === current.id) continue;
    if (other.status === 'archived') continue;
    if (linkedIds.has(other.id)) continue;

    let score = 0;
    const reasons: string[] = [];

    // a) Gemeinsame Fachbegriffe
    const otherTerms = scannedTermsByJournal?.get(other.id) ?? erkenneBegriffe(other.title);
    const sharedTermNames: string[] = [];
    for (const termId of otherTerms) {
      if (!currentTerms.has(termId)) continue;
      const info = fachbegriff(termId);
      if (info) sharedTermNames.push(info.name);
    }
    if (sharedTermNames.length > 0) {
      score += Math.min(sharedTermNames.length, 3) * 3;
      reasons.push(...sharedTermNames.slice(0, 2));
    }

    // b) Gemeinsame Schlagwörter
    const sharedTags: string[] = [];
    for (const tagId of other.tagIds) {
      if (!currentTagIds.has(tagId)) continue;
      const name = tagById.get(tagId);
      if (name) sharedTags.push(name);
    }
    if (sharedTags.length > 0) {
      score += Math.min(sharedTags.length, 3) * 3;
      for (const name of sharedTags) {
        if (!reasons.includes(name) && reasons.length < 2) reasons.push(name);
      }
    }

    // c) Titelwörter des anderen Journals im aktuellen Titel/Text (oder umgekehrt)
    const otherTitleWords = significantWords(other.title);
    const sharedWords: string[] = [];
    for (const w of otherTitleWords) {
      if (currentTitleWords.has(w)) {
        score += 3;
        sharedWords.push(w);
      } else if (currentBodyWords.has(w)) {
        score += 2;
        sharedWords.push(w);
      }
    }

    // d) Leichter Bonus bei gemeinsamer Kategorie (reicht allein nicht)
    if (score > 0 && other.categoryIds.some((cId) => currentCategoryIds.has(cId))) {
      score += 1;
    }

    if (score >= 3) {
      journalCandidates.push({
        id: other.id,
        title: other.title.trim() || 'Ohne Titel',
        reasons: reasons.slice(0, 2),
        score,
      });
    }
  }

  journalCandidates.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'de-CH'));
  const suggestedJournals = journalCandidates.slice(0, 2);

  // --- 2. Passende, noch fehlende Kategorien finden --------------------------
  // Zähle, auf welche Handlungskompetenzbereiche (a–g) die erkannten Fachbegriffe zeigen.
  const areaHits = new Map<string, number>();
  for (const termId of detectedTermIds) {
    const info = fachbegriff(termId);
    if (!info) continue;
    const termAreas = new Set<string>();
    for (const ziel of info.ziele) {
      const letter = ziel.slice(0, 1).toLowerCase();
      if (letter >= 'a' && letter <= 'g') termAreas.add(letter);
    }
    for (const letter of termAreas) {
      areaHits.set(letter, (areaHits.get(letter) ?? 0) + 1);
    }
  }

  const categoryCandidates: { id: string; name: string; score: number }[] = [];
  for (const cat of taxonomy.categories) {
    if (currentCategoryIds.has(cat.id)) continue;
    let score = 0;

    // Handlungskompetenzbereich «a – …» bis «g – …»
    const areaMatch = /^([a-g])\s*[–-]/i.exec(cat.name.trim());
    if (areaMatch) {
      const letter = areaMatch[1]!.toLowerCase();
      const hits = areaHits.get(letter) ?? 0;
      // Mindestens 2 passende Fachbegriffe (oder 1 wenn noch gar keine Kategorie gesetzt ist)
      if (hits >= 2 || (hits >= 1 && currentCategoryIds.size === 0)) {
        score += hits * 2;
      }
    }

    // Eigene Kategorie oder Stichwort aus dem Kategorienamen direkt im Text erwähnt
    const cleanName = cat.name.replace(/^[a-g]\s*[–-]\s*/i, '').trim();
    const catNorm = searchKey(cleanName);
    if (catNorm.length >= 4 && containsWholePhrase(fullNorm, catNorm)) {
      score += 4;
    }

    if (score >= 2) {
      categoryCandidates.push({ id: cat.id, name: cat.name, score });
    }
  }
  categoryCandidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'de-CH'));
  const suggestedCategories: SuggestedCategory[] = categoryCandidates
    .slice(0, 2)
    .map(({ id, name }) => ({ id, name }));

  // --- 3. Passende, noch fehlende bestehende Schlagwörter finden -------------
  const currentTagKeys = new Set(
    current.tagIds
      .map((id) => tagById.get(id))
      .filter((n): n is string => Boolean(n))
      .map(nameKey),
  );
  const suggestedTags: string[] = [];
  for (const tag of taxonomy.tags) {
    if (currentTagKeys.has(nameKey(tag.name))) continue;
    const norm = searchKey(tag.name);
    if (containsWholePhrase(fullNorm, norm)) {
      suggestedTags.push(tag.name);
      if (suggestedTags.length >= 3) break;
    }
  }

  // Wenn das Journal noch gar keine Schlagwörter hat und schon etwas Text vorhanden ist,
  // bieten wir bis zu 2 erkannte Fachbegriffe als Schlagwörter an.
  if (
    suggestedTags.length === 0 &&
    currentTagKeys.size === 0 &&
    detectedTermIds.length > 0 &&
    fullText.length >= 60
  ) {
    for (const termId of detectedTermIds) {
      const info = fachbegriff(termId);
      if (!info || info.name.length > 36) continue;
      if (currentTagKeys.has(nameKey(info.name))) continue;
      suggestedTags.push(info.name);
      if (suggestedTags.length >= 2) break;
    }
  }

  if (suggestedJournals.length === 0 && suggestedCategories.length === 0 && suggestedTags.length === 0) {
    return null;
  }

  const signature = [
    current.id,
    'J:' +
      suggestedJournals
        .map((j) => j.id)
        .sort()
        .join(','),
    'C:' +
      suggestedCategories
        .map((c) => c.id)
        .sort()
        .join(','),
    'T:' + suggestedTags.map(nameKey).sort().join(','),
  ].join('|');

  return {
    signature,
    journalId: current.id,
    journals: suggestedJournals,
    categories: suggestedCategories,
    tags: suggestedTags,
  };
}

function joinList(items: readonly string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0]!;
  return `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`;
}

/** Formuliert eine klare, freundliche Vorschlags-Nachricht für Dots Sprechblase. */
export function formatSuggestionMessage(suggestion: DotLinkSuggestion): string {
  const parts: string[] = [];
  if (suggestion.journals.length > 0) {
    const names = joinList(suggestion.journals.map((j) => `«${j.title}»`));
    const reason = suggestion.journals[0]?.reasons.length
      ? ` (${suggestion.journals[0].reasons.join(', ')})`
      : '';
    parts.push(
      suggestion.journals.length === 1 ? `mit ${names}${reason} verknüpfen` : `mit ${names} verknüpfen`,
    );
  }
  const topics: string[] = [
    ...suggestion.categories.map((c) => `«${c.name}»`),
    ...suggestion.tags.map((t) => `«${t}»`),
  ];
  if (topics.length > 0) {
    parts.push(
      topics.length === 1 ? `das Thema ${topics[0]} zuordnen` : `die Themen ${joinList(topics)} zuordnen`,
    );
  }
  return `Soll ich dieses Journal ${parts.join(' und ')}? Klick einfach auf mich oder «Ja, verknüpfen».`;
}

/** Formuliert die Bestätigung, nachdem Dot die Verknüpfungen übernommen hat. */
export function formatAppliedSuggestionMessage(applied: {
  journals: readonly string[];
  categories: readonly string[];
  tags: readonly string[];
}): string {
  const parts: string[] = [];
  if (applied.journals.length > 0) {
    parts.push(`${joinList(applied.journals.map((t) => `«${t}»`))} verknüpft`);
  }
  const topics = [...applied.categories, ...applied.tags].map((t) => `«${t}»`);
  if (topics.length > 0) {
    parts.push(`${joinList(topics)} als ${topics.length === 1 ? 'Thema' : 'Themen'} zugeordnet`);
  }
  if (parts.length === 0) return 'Alles war bereits verknüpft!';
  return `Erledigt! Ich habe ${parts.join(' und ')}.`;
}
