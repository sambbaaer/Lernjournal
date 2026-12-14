// Konfigurierbare Einstellungen für Dot (unabhängig vom gewählten Grundmodus).
// Jeder Grundmodus liefert passende Vorgaben; einzelne Optionen lassen sich
// jederzeit im Einstellungstab «Dot» frei überschreiben.
import type { DotMode } from './dot-triggers';

/** Modi mit eigenen Vorgaben; «Aus» behält die Feineinstellungen des vorherigen Modus. */
export type ActiveDotMode = Exclude<DotMode, 'aus'>;

export const DOT_CMY_LEVELS = [
  { id: 'aus', label: 'Aus', detail: 'Keine laufende CMY-Bewegung im Hintergrund.' },
  { id: 'dezent', label: 'Dezent', detail: 'Sanfter Passerhauch um Dot (empfohlen).' },
  { id: 'deutlich', label: 'Deutlich', detail: 'Sichtbarere Druckfarben im ruhigen Wechsel.' },
] as const;
export type DotCmyIntensity = (typeof DOT_CMY_LEVELS)[number]['id'];

export const DOT_CLICK_ACTIONS = [
  {
    id: 'tipp-und-zeichen',
    label: 'Zeichenanzahl & Tipp',
    detail: 'Nennt im Journal die aktuelle Zeichen- und Wortanzahl zusammen mit einem Tipp.',
  },
  {
    id: 'zeichen',
    label: 'Nur Zeichenanzahl',
    detail: 'Zeigt im Journal die Zeichen- und Wortanzahl (ausserhalb des Journals einen Tipp).',
  },
  {
    id: 'tipps',
    label: 'Nur Tipps',
    detail: 'Zeigt beim Klick reihum Tipps zum Schreiben und zur Bedienung.',
  },
] as const;
export type DotClickAction = (typeof DOT_CLICK_ACTIONS)[number]['id'];

export const DOT_BUBBLE_SPEEDS = [
  { id: 'kurz', label: 'Kurz', factor: 0.65 },
  { id: 'normal', label: 'Normal', factor: 1 },
  { id: 'lang', label: 'Lang', factor: 1.55 },
] as const;
export type DotBubbleSpeed = (typeof DOT_BUBBLE_SPEEDS)[number]['id'];

export const DOT_SLEEP_OPTIONS = [
  { minutes: 0, label: 'Nie' },
  { minutes: 1, label: 'Nach 1 Minute' },
  { minutes: 3, label: 'Nach 3 Minuten' },
  { minutes: 5, label: 'Nach 5 Minuten' },
  { minutes: 10, label: 'Nach 10 Minuten' },
] as const;

export const DOT_HINT_LIMITS = [0, 1, 3, 5] as const;

export const DOT_SIZE_RANGE = { min: 56, max: 112, step: 4 } as const;

export type DotPreferences = {
  /** Kantenlänge von Dot in px (56–112) */
  size: number;
  /** CMY-Farbspiel im Hintergrund */
  cmyIntensity: DotCmyIntensity;
  /** Sanftes Ein- und Ausblenden bei Tab- und Ansichtswechseln */
  smoothTransitions: boolean;
  /** Automatisch blinzeln im Leerlauf */
  idleBlink: boolean;
  /** Lebendige Gesichtszüge im Leerlauf (Umschauen, Doppelblinzeln, Zwinkern, Gähnen) */
  idleMimic: boolean;
  /** Augen folgen dem Mauszeiger und beim Schreiben der aktuellen Textstelle */
  followCursor: boolean;
  /** Spielerische Tamagotchi-Reaktionen (Kitzeln, Schwindlig-Kreisen, Schnell-Stupsen) */
  playfulEmotes: boolean;
  /** Minuten ohne Eingabe bis Dot einschläft (0 = nie) */
  sleepAfterMinutes: number;
  /** Beim Schreiben leicht von unten ins Bild schauen statt ganz zu verschwinden */
  peekWhileWriting: boolean;
  /** Was Dot beim Klick anzeigt */
  clickAction: DotClickAction;
  /** Auch in Übersichten (Journale, Fachbuch, üK) ruhig sitzen bleiben */
  stayInOverviews: boolean;
  /** Höchstzahl ungefragter Hinweise pro Sitzung */
  maxHintsPerSession: number;
  /** Anzeigedauer der Sprechblasen */
  bubbleSpeed: DotBubbleSpeed;
  /** Meilensteine feiern */
  showMilestones: boolean;
  /** Tipps in Übersichten anzeigen */
  showOverviewTips: boolean;
  /** Fachbegriff des Tages anzeigen */
  showTermOfDay: boolean;
  /** Schreibzeit-Timer begleiten */
  showWritingTimer: boolean;
  /** Hinweis bei leerer Reflexion */
  showReflectionHint: boolean;
  /** Passende Journale und Themen zum Ein-Klick-Verknüpfen vorschlagen */
  suggestLinks: boolean;
  /** Nach 3× schnellem Wegklicken für diese Sitzung ruhiger werden */
  quietAfterQuickDismiss: boolean;
};

export function dotPresetForMode(mode: DotMode): DotPreferences {
  switch (mode) {
    case 'lebendig':
      return {
        size: 88,
        cmyIntensity: 'dezent',
        smoothTransitions: true,
        idleBlink: true,
        idleMimic: true,
        followCursor: true,
        playfulEmotes: true,
        sleepAfterMinutes: 3,
        peekWhileWriting: true,
        clickAction: 'tipp-und-zeichen',
        stayInOverviews: true,
        maxHintsPerSession: 3,
        bubbleSpeed: 'normal',
        showMilestones: true,
        showOverviewTips: true,
        showTermOfDay: true,
        showWritingTimer: true,
        showReflectionHint: true,
        suggestLinks: true,
        quietAfterQuickDismiss: true,
      };
    case 'meilensteine':
      return {
        size: 72,
        cmyIntensity: 'aus',
        smoothTransitions: true,
        idleBlink: true,
        idleMimic: false,
        followCursor: false,
        playfulEmotes: false,
        sleepAfterMinutes: 10,
        peekWhileWriting: true,
        clickAction: 'tipp-und-zeichen',
        stayInOverviews: false,
        maxHintsPerSession: 0,
        bubbleSpeed: 'normal',
        showMilestones: true,
        showOverviewTips: false,
        showTermOfDay: false,
        showWritingTimer: true,
        showReflectionHint: false,
        suggestLinks: false,
        quietAfterQuickDismiss: true,
      };
    case 'aus':
    case 'immer':
      return {
        size: 76,
        cmyIntensity: 'aus',
        smoothTransitions: true,
        idleBlink: true,
        idleMimic: false,
        followCursor: false,
        playfulEmotes: false,
        sleepAfterMinutes: 10,
        peekWhileWriting: true,
        clickAction: 'tipp-und-zeichen',
        stayInOverviews: false,
        maxHintsPerSession: 1,
        bubbleSpeed: 'normal',
        showMilestones: true,
        showOverviewTips: false,
        showTermOfDay: true,
        showWritingTimer: true,
        showReflectionHint: true,
        suggestLinks: true,
        quietAfterQuickDismiss: true,
      };
  }
}

/** Weichen die Feineinstellungen von den Vorgaben des Modus ab? */
export function dotPrefsCustomized(prefs: DotPreferences, mode: DotMode): boolean {
  const preset = dotPresetForMode(mode);
  return (Object.keys(preset) as (keyof DotPreferences)[]).some((key) => prefs[key] !== preset[key]);
}

function clampSize(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const rounded = Math.round(value / DOT_SIZE_RANGE.step) * DOT_SIZE_RANGE.step;
  return Math.max(DOT_SIZE_RANGE.min, Math.min(DOT_SIZE_RANGE.max, rounded));
}

function validCmy(value: unknown, fallback: DotCmyIntensity): DotCmyIntensity {
  return DOT_CMY_LEVELS.find((l) => l.id === value)?.id ?? fallback;
}

function validClickAction(value: unknown, fallback: DotClickAction): DotClickAction {
  return DOT_CLICK_ACTIONS.find((a) => a.id === value)?.id ?? fallback;
}

function validBubbleSpeed(value: unknown, fallback: DotBubbleSpeed): DotBubbleSpeed {
  return DOT_BUBBLE_SPEEDS.find((s) => s.id === value)?.id ?? fallback;
}

function validSleepMinutes(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return fallback;
  return DOT_SLEEP_OPTIONS.some((o) => o.minutes === value) ? value : fallback;
}

function validHintLimit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return fallback;
  return (DOT_HINT_LIMITS as readonly number[]).includes(value) ? value : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function savedDotPreferences(value: unknown, mode: DotMode): DotPreferences {
  const base = dotPresetForMode(mode);
  if (!value || typeof value !== 'object') return base;
  const raw = value as Record<string, unknown>;
  return {
    size: clampSize(raw['size'], base.size),
    cmyIntensity: validCmy(raw['cmyIntensity'], base.cmyIntensity),
    smoothTransitions: bool(raw['smoothTransitions'], base.smoothTransitions),
    idleBlink: bool(raw['idleBlink'], base.idleBlink),
    idleMimic: bool(raw['idleMimic'], base.idleMimic),
    followCursor: bool(raw['followCursor'], base.followCursor),
    playfulEmotes: bool(raw['playfulEmotes'], base.playfulEmotes),
    sleepAfterMinutes: validSleepMinutes(raw['sleepAfterMinutes'], base.sleepAfterMinutes),
    peekWhileWriting: bool(raw['peekWhileWriting'], base.peekWhileWriting),
    clickAction: validClickAction(raw['clickAction'], base.clickAction),
    stayInOverviews: bool(raw['stayInOverviews'], base.stayInOverviews),
    maxHintsPerSession: validHintLimit(raw['maxHintsPerSession'], base.maxHintsPerSession),
    bubbleSpeed: validBubbleSpeed(raw['bubbleSpeed'], base.bubbleSpeed),
    showMilestones: bool(raw['showMilestones'], base.showMilestones),
    showOverviewTips: bool(raw['showOverviewTips'], base.showOverviewTips),
    showTermOfDay: bool(raw['showTermOfDay'], base.showTermOfDay),
    showWritingTimer: bool(raw['showWritingTimer'], base.showWritingTimer),
    showReflectionHint: bool(raw['showReflectionHint'], base.showReflectionHint),
    suggestLinks: bool(raw['suggestLinks'], base.suggestLinks),
    quietAfterQuickDismiss: bool(raw['quietAfterQuickDismiss'], base.quietAfterQuickDismiss),
  };
}

export function bubbleSpeedFactor(speed: DotBubbleSpeed): number {
  return DOT_BUBBLE_SPEEDS.find((s) => s.id === speed)?.factor ?? 1;
}

export type WritingTextStats = {
  characters: number;
  words: number;
};

/** Zählt Zeichen (ohne führende/nachgestellte Leerzeichen, normalisierte Zeilenumbrüche) und Wörter. */
export function countTextStats(texts: readonly string[]): WritingTextStats {
  const combined = texts
    .map((t) => t.replace(/\r\n?/g, '\n').trim())
    .filter(Boolean)
    .join('\n');
  if (!combined) return { characters: 0, words: 0 };
  const characters = combined.replace(/\s+/g, ' ').length;
  const words = combined.split(/\s+/).filter(Boolean).length;
  return { characters, words };
}

export function formatWritingStats(stats: WritingTextStats): string {
  const charsLabel =
    stats.characters === 1 ? '1 Zeichen' : `${stats.characters.toLocaleString('de-CH')} Zeichen`;
  const wordsLabel = stats.words === 1 ? '1 Wort' : `${stats.words.toLocaleString('de-CH')} Wörter`;
  if (stats.characters === 0) return 'Dieses Journal hat noch keinen Text (0 Zeichen).';
  return `Du hast aktuell ${charsLabel} (${wordsLabel}) in diesem Journal.`;
}
