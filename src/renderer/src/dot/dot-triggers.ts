// Wann zeigt sich Dot, mit welchem Ausdruck, welcher Animation und welchem Satz?
//
// Zwei Schritte, beide reine Funktionen (ohne React, ohne DOM, gut testbar):
//   1. reactionFor(event)  – Was WÜRDE Dot auf dieses Ereignis tun?
//   2. decideDot(reaction, context) – DARF Dot das jetzt? (zeigen, später, gar nicht)
//
// «Smart» heisst hier: feste Regeln über den Zustand der App. Keine KI (im MVP
// ausgeschlossen, AGENTS.md), keine Daten nach aussen, nichts in der Projekt-
// datenbank. Übersicht in Worten: assets/dot/ANIMATIONEN.md.
import type { DotAnimation } from './dot-animations';
import {
  bubbleSpeedFactor,
  dotPresetForMode,
  formatWritingStats,
  type DotBubbleSpeed,
  type DotClickAction,
  type DotPreferences,
  type WritingTextStats,
} from './dot-preferences';
import type { DotExpression } from './dot-rig';
import { formatSuggestionMessage, type DotLinkSuggestion } from './dot-suggestions';

// ---------------------------------------------------------------------------
// Einstellungen
// ---------------------------------------------------------------------------
// «immer» bleibt der gespeicherte Schlüssel für den bisherigen Standard.
export const DOT_MODES = [
  {
    id: 'lebendig',
    label: 'Lebendig',
    detail:
      'Augen folgen Cursor und Schreibstelle, lebendige Gesichtszüge, dezente Druckfarben und in Übersichten dabei.',
  },
  { id: 'immer', label: 'Standard', detail: 'Auf der Startseite und bei einzelnen Anlässen.' },
  { id: 'meilensteine', label: 'Nur Meilensteine', detail: 'Ich feiere deine Fortschritte mit dir.' },
  { id: 'aus', label: 'Aus', detail: 'Ich bleibe ausgeblendet.' },
] as const;
export type DotMode = (typeof DOT_MODES)[number]['id'];
export function withHints(mode: DotMode) {
  return mode === 'immer' || mode === 'lebendig';
}
export function savedDotMode(value: unknown): DotMode {
  return DOT_MODES.find(({ id }) => id === value)?.id ?? 'immer';
}

export type DotConfig = {
  /**
   * Anzahl abgeschlossener Journale, bei denen Dot feiert. Eigener Produkt-
   * entscheid, konfigurierbar (AGENTS.md: Zahlen nie hart codieren).
   */
  milestones: number[];
  /**
   * Mindestzahl Lernberichte fürs QV (offizielle Vorgabe, siehe QUELLEN.md).
   * Wird übergeben, nicht hier festgelegt; der Standard dient nur als Rückfall.
   */
  qvMinimum: number;
};

export const DOT_DEFAULT_CONFIG: DotConfig = { milestones: [1, 6, 12], qvMinimum: 12 };

// ---------------------------------------------------------------------------
// Ereignisse, die die App meldet
// ---------------------------------------------------------------------------
const OVERVIEW_TIPS = {
  journale: 'Suchst du einen Entwurf? Mit dem Statusfilter zeigst du nur offene Journale an.',
  fachbuch: 'Im Register findest du Fachbegriffe, Schlagwörter und deine Merkstellen.',
  uek: 'Gib deiner üK-Arbeit einen Titel, der den Auftrag beschreibt. So findest du sie später leichter wieder.',
};
export type DotOverview = keyof typeof OVERVIEW_TIPS;
export type DotEvent =
  | { type: 'uebersicht'; view: DotOverview }
  // Erster Start überhaupt (nach dem Einrichten des ersten Lernjournals)
  | { type: 'erster-start' }
  // Startansicht wird angezeigt (Projekt offen)
  | {
      type: 'startansicht';
      /** Tage seit dem letzten gespeicherten Journal; null = noch keins */
      daysSinceLastJournal: number | null;
      /** Titel des zuletzt bearbeiteten Entwurfs (für «Weiterschreiben») */
      draftTitle?: string | null;
      /** ID des zuletzt bearbeiteten Entwurfs (für Direktknopf «Entwurf öffnen») */
      draftId?: string | null;
      /** Anzahl offener Entwürfe im Projekt */
      draftCount?: number;
      /** Anzahl abgeschlossener Journale (für QV-Endspurt) */
      completedCount?: number;
    }
  // Offener Entwurf im Journal: Dot bietet optional die Schreibzeit an
  | { type: 'schreibzeit-anbieten' }
  // Passende Journale oder Themen zum Ein-Klick-Verknüpfen vorschlagen
  | {
      type: 'verknuepfung-vorschlagen';
      suggestion: DotLinkSuggestion;
      requested?: boolean;
      stats?: WritingTextStats | null;
    }
  // Bestätigung nach Übernahme der vorgeschlagenen Verknüpfungen
  | { type: 'verknuepfung-uebernommen'; message: string }
  // Projekt hat noch kein einziges Journal
  | { type: 'keine-journale' }
  // Suche ohne Treffer (Titelleisten-Suche, Fachbuch-Suche)
  | { type: 'keine-treffer' }
  // Neues Journal wurde angelegt (count = Anzahl Journale danach)
  | { type: 'journal-angelegt'; count: number }
  // Journal wurde abgeschlossen (count = Anzahl abgeschlossener Journale danach)
  | { type: 'journal-abgeschlossen'; count: number; reflectionEmpty: boolean }
  // Journal-Erinnerung ist fällig (die Infoleiste trägt die Botschaft)
  | { type: 'erinnerung-faellig' }
  // Schreibzeit-Timer (AJ-64)
  | { type: 'schreibzeit-start' }
  | { type: 'schreibzeit-pause' }
  | { type: 'schreibzeit-weiter' }
  | { type: 'schreibzeit-ende'; minutes: number }
  // Lange keine Eingabe (meldet useDotController selbst) bzw. wieder aktiv
  | { type: 'leerlauf' }
  | { type: 'wieder-aktiv' }
  // Klick auf Dot
  | {
      type: 'dot-angeklickt';
      tipIndex: number;
      /** Aktuelle Zeichen- und Wortanzahl, falls ein Journal geöffnet ist */
      stats?: WritingTextStats | null;
      clickAction?: DotClickAction;
      /** Darf Dot in dieser Sprechblase direkt die Schreibzeit anbieten? */
      canOfferWriting?: boolean;
    }
  // Spielerische Tamagotchi-Emotes (Kitzeln, Schwindlig-Kreisen, Schnell-Stupsen, Wecken, Steinschleuder)
  | { type: 'emote-gekitzelt'; index: number }
  | { type: 'emote-schwindlig'; index: number }
  | { type: 'emote-angestupst'; streak: number }
  | { type: 'emote-geweckt' }
  | { type: 'emote-geschleudert'; bounces: number; index: number }
  // Fachbegriff des Tages (aus den Fachbegriff-Karten, ADR 0014)
  | { type: 'fachbegriff-des-tages'; term: string }
  // Erster Start nach einem Update
  | { type: 'update'; version: string; highlight: string }
  // Export (Word/PDF/.ajournal) bzw. Import fertig
  | { type: 'export-fertig' }
  | { type: 'import-fertig' };

// ---------------------------------------------------------------------------
// Reaktionen
// ---------------------------------------------------------------------------
/**
 * Art der Reaktion – bestimmt, wann sie erlaubt ist:
 * - antwort:     Antwort auf eine eigene Handlung (Klick auf Dot, Suche). Immer, ausser «Aus».
 * - schreibzeit: Begleitung des Timers, den die Person selbst gestartet hat. Immer, ausser «Aus».
 * - meilenstein: Erfolgsmoment. Auch bei «Nur Meilensteine»; wartet, falls gerade getippt wird.
 * - hinweis:     ungefragter Satz. Im Standard ein Hinweis, bei «Lebendig» bis zu drei.
 * - stimmung:    nur Ausdruck/Animation ohne Sprechblase bei Standard und «Lebendig».
 */
export type DotCategory = 'antwort' | 'schreibzeit' | 'meilenstein' | 'hinweis' | 'stimmung';

export type DotBubbleAction =
  | { kind: 'start-writing'; minutes: number; label: string; primary?: boolean }
  | { kind: 'open-writing-dialog'; label: string }
  | { kind: 'open-journal'; journalId: string; label: string; primary?: boolean }
  | { kind: 'apply-link-suggestion'; suggestion: DotLinkSuggestion; label: string; primary?: boolean }
  | { kind: 'dismiss-link-suggestion'; signature: string; label: string }
  | { kind: 'show-journal-details'; label: string };

export type DotReaction = {
  /** Kennung (für Abstände zwischen gleichen Hinweisen) */
  id: string;
  category: DotCategory;
  expression: DotExpression; // Endausdruck
  animation?: DotAnimation; // Animation auf dem Weg dorthin
  message?: string; // Sprechblase; ohne = nur Mimik
  /** Optionale direkte Aktions-Buttons unter dem Text in der Sprechblase */
  actions?: DotBubbleAction[];
  /** Sprechblase nach so vielen ms ausblenden (Standard je Kategorie) */
  autoHideMs?: number | null;
  /** Danach verschwindet Dot ganz (z. B. Schreibzeit läuft) */
  thenHide?: boolean;
  /** Mindestabstand bis zur nächsten gleichen Reaktion (ms) */
  cooldownMs?: number;
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Tipps beim Klick auf Dot – der Reihe nach. Bezug: Abschnitte Auftrag,
// Durchführung, Reflexion (SPEC) und bestehende Funktionen.
export const DOT_TIPS = [
  'Tipp: Beschreib zuerst den Auftrag. Was war zu tun, und für wen?',
  'Tipp: Halte bei der Durchführung fest, wie du vorgegangen bist – Schritt für Schritt.',
  'Tipp: In der Reflexion zählt, was du gelernt hast und was du nächstes Mal anders machst.',
  'Tipp: Ein Foto oder eine Skizze sagt oft mehr als ein langer Absatz.',
  'Tipp: Mit Strg+F findest du jedes Journal und jeden Fachbegriff.',
  'Tipp: Wenn ich störe, kannst du mich in den Einstellungen ausblenden.',
] as const;

const TICKLE_LINES = [
  'Hihi, das kitzelt am Rasterpunkt!',
  'Haha, vorsichtig – sonst verschmiert die Druckfarbe!',
  'Kitzlig! Ein bisschen Ruhe, sonst verliere ich den Passer.',
] as const;

const DIZZY_LINES = [
  'Whoa … mir dreht’s den Raster!',
  'Halt, stopp – mein Passer rutscht weg!',
  'Uff, noch eine Runde und ich drucke doppelt!',
] as const;

const POKE_LINES = [
  'Hey, ich bin ein Rasterpunkt, kein Buzzer!',
  'Vorsichtig, die Farbe ist noch frisch!',
  'Okay, okay, ich bin ja schon aufmerksam!',
] as const;

const SLINGSHOT_LINES = [
  'Huiii! Einmal quer über den ganzen Druckbogen!',
  'Perfekte Landung – und nicht mal ein Farbspritzer!',
  'Flugstunde bestanden! Zurück auf meinem Stammplatz.',
] as const;

const SLINGSHOT_DIZZY_LINES = [
  'Whoa – %n Abpraller! Mein Passer braucht kurz Pause.',
  'Uff, %n Banden! Ich sehe kurz CMY doppelt.',
  '%n Treffer am Fensterrahmen – voll im Flipper-Modus!',
] as const;

// Ereignis → Reaktion (ohne zu prüfen, ob Dot gerade darf)
export function reactionFor(event: DotEvent, config: DotConfig = DOT_DEFAULT_CONFIG): DotReaction | null {
  switch (event.type) {
    case 'uebersicht':
      return {
        id: 'tipp-' + event.view,
        category: 'hinweis',
        expression: 'neugierig',
        message: OVERVIEW_TIPS[event.view],
        cooldownMs: DAY,
      };
    case 'erster-start':
      return {
        id: event.type,
        category: 'meilenstein',
        expression: 'freudig',
        animation: 'erscheinen',
        message:
          'Hallo, ich bin Dot! Ich begleite dich beim Festhalten, was du lernst. Wenn ich störe, kannst du mich in den Einstellungen ausblenden.',
        autoHideMs: 12000,
      };

    case 'startansicht': {
      const days = event.daysSinceLastJournal;
      if (days !== null && days >= 14) {
        return {
          id: 'willkommen-zurueck',
          category: 'hinweis',
          expression: 'freudig',
          animation: 'tonwert-auf',
          message: 'Schön, dass du wieder da bist! Was hast du seit dem letzten Journal Neues gemacht?',
          cooldownMs: 7 * DAY,
        };
      }
      if (event.draftTitle) {
        const prefix =
          event.draftCount && event.draftCount >= 3 ? `Du hast ${event.draftCount} offene Entwürfe. ` : '';
        return {
          id: 'weiterschreiben',
          category: 'hinweis',
          expression: 'neugierig',
          animation: 'erscheinen',
          message: `${prefix}Magst du an «${event.draftTitle}» weiterschreiben?`,
          actions: event.draftId
            ? [{ kind: 'open-journal', journalId: event.draftId, label: 'Entwurf öffnen', primary: true }]
            : undefined,
          cooldownMs: 12 * HOUR,
        };
      }
      const remaining = event.completedCount !== undefined ? config.qvMinimum - event.completedCount : null;
      if (remaining !== null && remaining > 0 && remaining <= 2) {
        return {
          id: 'qv-endspurt',
          category: 'hinweis',
          expression: 'stolz',
          animation: 'freude',
          message:
            remaining === 1
              ? `Fast am Ziel – nur noch 1 abgeschlossenes Journal bis zu deinem QV-Ziel (${config.qvMinimum})!`
              : `Stark – nur noch ${remaining} abgeschlossene Journale bis zu deinem QV-Ziel (${config.qvMinimum})!`,
          cooldownMs: DAY,
        };
      }
      // Sonst sitzt Dot einfach da und blinzelt (ohne Sprechblase).
      return { id: 'startansicht', category: 'stimmung', expression: 'neutral', animation: 'erscheinen' };
    }

    case 'schreibzeit-anbieten':
      return {
        id: event.type,
        category: 'hinweis',
        expression: 'neugierig',
        animation: 'erscheinen',
        message:
          'Möchtest du in Ruhe an deinem Eintrag arbeiten? In der Schreibzeit bleiben alle Werkzeuge verfügbar und Erinnerungen pausieren.',
        actions: [
          { kind: 'start-writing', minutes: 25, label: '25 Min. starten', primary: true },
          { kind: 'open-writing-dialog', label: 'Dauer wählen …' },
        ],
        cooldownMs: 4 * HOUR,
        autoHideMs: 11000,
      };

    case 'verknuepfung-vorschlagen': {
      const baseMsg = formatSuggestionMessage(event.suggestion);
      const message =
        event.requested && event.stats ? `${formatWritingStats(event.stats)} ${baseMsg}` : baseMsg;
      return {
        id: `verknuepfung-${event.suggestion.signature}`,
        category: event.requested ? 'antwort' : 'hinweis',
        expression: 'neugierig',
        animation: event.requested ? 'freude' : 'erscheinen',
        message,
        actions: [
          {
            kind: 'apply-link-suggestion',
            suggestion: event.suggestion,
            label: 'Ja, verknüpfen',
            primary: true,
          },
          {
            kind: 'dismiss-link-suggestion',
            signature: event.suggestion.signature,
            label: 'Nicht jetzt',
          },
        ],
        cooldownMs: event.requested ? undefined : 30 * 60 * 1000,
        autoHideMs: 14000,
      };
    }

    case 'verknuepfung-uebernommen':
      return {
        id: event.type,
        category: 'antwort',
        expression: 'stolz',
        animation: 'freude',
        message: event.message,
        actions: [{ kind: 'show-journal-details', label: 'Details ansehen' }],
        autoHideMs: 7500,
      };

    case 'keine-journale':
      return {
        id: event.type,
        category: 'hinweis',
        expression: 'neugierig',
        animation: 'erscheinen',
        message: 'Noch kein Journal. Was hast du diese Woche zum ersten Mal gemacht?',
        cooldownMs: DAY,
      };

    case 'keine-treffer':
      // Die Suche zeigt selbst «keine Treffer»; Dot reagiert nur mit Mimik.
      return { id: event.type, category: 'antwort', expression: 'verwirrt', animation: 'passer' };

    case 'journal-angelegt':
      if (event.count <= 3) {
        return {
          id: event.type,
          category: 'hinweis',
          expression: 'freudig',
          animation: 'staunen',
          message: 'Los geht’s! Beginn mit dem Auftrag: Was war zu tun?',
          autoHideMs: 6000,
        };
      }
      return { id: event.type, category: 'stimmung', expression: 'freudig', animation: 'freude' };

    case 'journal-abgeschlossen': {
      if (config.milestones.includes(event.count)) {
        return {
          id: `meilenstein-${event.count}`,
          category: 'meilenstein',
          expression: 'stolz',
          animation: 'rosette',
          message: milestoneText(event.count, config),
          autoHideMs: 9000,
        };
      }
      if (event.reflectionEmpty) {
        return {
          id: 'reflexion-leer',
          category: 'hinweis',
          expression: 'mitfuehlend',
          animation: 'erscheinen',
          message:
            'Die Reflexion ist noch leer. Zwei Sätze dazu, was du gelernt hast, helfen dir später beim QV.',
          cooldownMs: DAY,
        };
      }
      return { id: event.type, category: 'stimmung', expression: 'freudig', animation: 'freude' };
    }

    case 'erinnerung-faellig':
      // Die Infoleiste spricht; Dot schaut nur etwas traurig, ohne zu drängen.
      return { id: event.type, category: 'stimmung', expression: 'mitfuehlend', animation: 'erscheinen' };

    case 'schreibzeit-start':
      return {
        id: event.type,
        category: 'schreibzeit',
        expression: 'konzentriert',
        animation: 'erscheinen',
        message: 'Schreibzeit läuft. Ich halte mich zurück.',
        autoHideMs: 3000,
        thenHide: true,
      };

    case 'schreibzeit-pause':
      return {
        id: event.type,
        category: 'schreibzeit',
        expression: 'ruhig',
        animation: 'atmen',
        message: 'Pause! Kurz aufstehen, strecken, etwas trinken.',
        autoHideMs: null, // bleibt bis «Weiter»
      };

    case 'schreibzeit-weiter':
      return {
        id: event.type,
        category: 'schreibzeit',
        expression: 'konzentriert',
        animation: 'aufwachen',
        autoHideMs: 1500,
        thenHide: true,
      };

    case 'schreibzeit-ende':
      return {
        id: event.type,
        category: 'schreibzeit',
        expression: 'freudig',
        animation: 'freude',
        message:
          event.minutes > 0
            ? `Geschafft: ${event.minutes} Minuten Schreibzeit. Gönn dir eine Pause!`
            : 'Schreibzeit beendet.',
        autoHideMs: 8000,
      };

    case 'leerlauf':
      return { id: event.type, category: 'stimmung', expression: 'schlafend', animation: 'einschlafen' };

    case 'wieder-aktiv':
      return { id: event.type, category: 'stimmung', expression: 'neutral', animation: 'aufwachen' };

    case 'dot-angeklickt': {
      const tip = DOT_TIPS[Math.abs(event.tipIndex) % DOT_TIPS.length] ?? DOT_TIPS[0];
      const action = event.clickAction ?? 'tipp-und-zeichen';
      let message: string = tip;
      if (event.stats) {
        const praise =
          event.stats.characters >= 1000
            ? ' Richtig ausführlich!'
            : event.stats.characters >= 500
              ? ' Starker Fortschritt!'
              : '';
        if (action === 'zeichen') message = `${formatWritingStats(event.stats)}${praise}`;
        else if (action === 'tipp-und-zeichen')
          message = `${formatWritingStats(event.stats)}${praise} ${tip}`;
      }
      const actions: DotBubbleAction[] | undefined = event.canOfferWriting
        ? [
            { kind: 'start-writing', minutes: 25, label: 'Schreibzeit 25 Min.', primary: true },
            { kind: 'open-writing-dialog', label: 'Dauer wählen …' },
          ]
        : undefined;
      return {
        id: event.type,
        category: 'antwort',
        expression: 'zwinkern',
        animation: 'freude',
        message,
        actions,
        autoHideMs: actions ? 11000 : 9000,
      };
    }

    case 'emote-gekitzelt':
      return {
        id: event.type,
        category: 'antwort',
        expression: 'begeistert',
        animation: 'kichern',
        message: TICKLE_LINES[Math.abs(event.index) % TICKLE_LINES.length],
        autoHideMs: 4200,
      };

    case 'emote-schwindlig':
      return {
        id: event.type,
        category: 'antwort',
        expression: 'verwirrt',
        animation: 'passer',
        message: DIZZY_LINES[Math.abs(event.index) % DIZZY_LINES.length],
        autoHideMs: 4200,
      };

    case 'emote-angestupst':
      if (event.streak >= 7) {
        return {
          id: 'emote-rosette',
          category: 'antwort',
          expression: 'stolz',
          animation: 'rosette',
          message: 'Na gut, du hast dir eine Farbrosette verdient!',
          autoHideMs: 5500,
        };
      }
      return {
        id: event.type,
        category: 'antwort',
        expression: event.streak % 2 === 0 ? 'ueberrascht' : 'zwinkern',
        animation: event.streak % 2 === 0 ? 'staunen' : 'freude',
        message: POKE_LINES[Math.abs(event.streak - 4) % POKE_LINES.length],
        autoHideMs: 4500,
      };

    case 'emote-geweckt':
      return {
        id: event.type,
        category: 'antwort',
        expression: 'freudig',
        animation: 'staunen',
        message: 'Huch! Bin schon wach – ich habe nur kurz vom Passer geträumt.',
        autoHideMs: 5000,
      };

    case 'emote-geschleudert': {
      const dizzy = event.bounces >= 4;
      const pool = dizzy ? SLINGSHOT_DIZZY_LINES : SLINGSHOT_LINES;
      const raw = pool[Math.abs(event.index) % pool.length] ?? SLINGSHOT_LINES[0];
      return {
        id: event.type,
        category: 'antwort',
        expression: dizzy ? 'verwirrt' : 'begeistert',
        animation: dizzy ? 'passer' : 'freude',
        message: raw.replace('%n', String(event.bounces)),
        autoHideMs: 4600,
      };
    }

    case 'fachbegriff-des-tages':
      return {
        id: event.type,
        category: 'hinweis',
        expression: 'neugierig',
        animation: 'erscheinen',
        message: `Fachbegriff des Tages: «${event.term}». Weisst du, was er bedeutet?`,
        cooldownMs: 20 * HOUR,
      };

    case 'update':
      return {
        id: `update-${event.version}`,
        category: 'meilenstein',
        expression: 'begeistert',
        animation: 'staunen',
        message: `Neu in Version ${event.version}: ${event.highlight}`,
        autoHideMs: 10000,
      };

    case 'export-fertig':
    case 'import-fertig':
      return { id: event.type, category: 'stimmung', expression: 'freudig', animation: 'freude' };
  }
}

// Texte zu Meilensteinen. Bewusst vorsichtig formuliert: Ein abgeschlossenes
// Journal ist Material für einen Lernbericht, nicht automatisch einer.
export function milestoneText(count: number, config: DotConfig = DOT_DEFAULT_CONFIG): string {
  if (count === 1) return 'Dein erstes abgeschlossenes Journal. Der Anfang ist gemacht!';
  if (count === config.qvMinimum) {
    return `${count} abgeschlossene Journale! Damit hast du genug Material für die mindestens ${config.qvMinimum} Lernberichte fürs QV.`;
  }
  return `${count} abgeschlossene Journale. Weiter so!`;
}

// ---------------------------------------------------------------------------
// Darf Dot jetzt?
// ---------------------------------------------------------------------------
export type DotContext = {
  mode: DotMode;
  now: number; // ms (Date.now())
  /** Letzter Tastenanschlag in Editor oder Eingabefeld (ms) */
  lastTypingAt: number | null;
  /** Modaler Dialog offen (Export, Import, Sicherung, Zeichnen …) */
  dialogOpen: boolean;
  /** Lesemodus des Journals oder Fachbuch-Leseansicht */
  readMode: boolean;
  /** Vollbild (z. B. Zeichnen) */
  fullscreen: boolean;
  /** Eine Fehlermeldung ist sichtbar – dann nie niedlich sein */
  errorVisible: boolean;
  /** Schreibzeit läuft (Dot ist dann still) */
  writingActive: boolean;
  /** Ungefragte Hinweise in dieser Sitzung */
  hintsShown: number;
  lastHintAt?: number;
  /** Sprechblasen, die schnell (< 3 s) weggeklickt wurden, in dieser Sitzung */
  quickDismissals: number;
  /** Zeitpunkt der letzten Anzeige je Reaktions-Kennung */
  lastShown: Readonly<Record<string, number>>;
  /** Optionale Feineinstellungen (Standard: Vorgaben des aktuellen Modus) */
  prefs?: DotPreferences;
};

export const DOT_TYPING_QUIET_MS = 30_000; // so lange nach dem Tippen bleibt Dot weg
const ACTIVE_HINT_INTERVAL_MS = 90_000;
export const DOT_QUICK_DISMISS_LIMIT = 3; // danach nur noch Meilensteine (für diese Sitzung)

export type DotDecision =
  | { kind: 'show'; reaction: DotReaction }
  | { kind: 'defer'; reaction: DotReaction } // später nochmals versuchen
  | { kind: 'skip'; reason: string };

// Wirksamer Modus: Wer Dot dreimal schnell wegklickt, bekommt nur noch Meilensteine.
export function effectiveMode(ctx: Pick<DotContext, 'mode' | 'quickDismissals' | 'prefs'>): DotMode {
  const autoQuiet = ctx.prefs ? ctx.prefs.quietAfterQuickDismiss : true;
  if (autoQuiet && withHints(ctx.mode) && ctx.quickDismissals >= DOT_QUICK_DISMISS_LIMIT)
    return 'meilensteine';
  return ctx.mode;
}

// Gründe, warum Dot gerade stören würde (leer = frei)
export function busyReasons(ctx: DotContext): string[] {
  const reasons: string[] = [];
  if (ctx.lastTypingAt !== null && ctx.now - ctx.lastTypingAt < DOT_TYPING_QUIET_MS) reasons.push('tippt');
  if (ctx.dialogOpen) reasons.push('dialog');
  if (ctx.readMode) reasons.push('lesemodus');
  if (ctx.fullscreen) reasons.push('vollbild');
  if (ctx.errorVisible) reasons.push('fehler');
  if (ctx.writingActive) reasons.push('schreibzeit');
  return reasons;
}

export function decideDot(reaction: DotReaction | null, ctx: DotContext): DotDecision {
  if (!reaction) return { kind: 'skip', reason: 'keine Reaktion' };
  const mode = effectiveMode(ctx);
  if (mode === 'aus') return { kind: 'skip', reason: 'aus' };
  const prefs = ctx.prefs ?? dotPresetForMode(mode);

  const last = ctx.lastShown[reaction.id];
  if (reaction.cooldownMs && last !== undefined && ctx.now - last < reaction.cooldownMs) {
    return { kind: 'skip', reason: 'kürzlich gezeigt' };
  }

  // Die asynchrone Suche kann mitten im Tippen oder erst nach dem
  // Wechsel zur Leseansicht fertig werden.
  if (reaction.id === 'keine-treffer') {
    const busy = busyReasons(ctx);
    if (busy.length) return { kind: 'skip', reason: busy.join(', ') };
  }

  switch (reaction.category) {
    case 'antwort':
      // Die Person hat es selbst ausgelöst: sofort, auch bei «Nur Meilensteine».
      // Ausnahme: Fehlermeldung sichtbar.
      return ctx.errorVisible ? { kind: 'skip', reason: 'fehler' } : { kind: 'show', reaction };

    case 'schreibzeit':
      if (!prefs.showWritingTimer) return { kind: 'skip', reason: 'Schreibzeit-Begleitung aus' };
      return ctx.errorVisible ? { kind: 'skip', reason: 'fehler' } : { kind: 'show', reaction };

    case 'meilenstein': {
      if (reaction.id.startsWith('meilenstein-') && !prefs.showMilestones)
        return { kind: 'skip', reason: 'Meilensteine aus' };
      const busy = busyReasons(ctx);
      if (busy.includes('fehler')) return { kind: 'skip', reason: 'fehler' };
      // Erfolg nicht verschlucken: warten, bis die Person nicht mehr tippt usw.
      return busy.length ? { kind: 'defer', reaction } : { kind: 'show', reaction };
    }

    case 'hinweis': {
      // Nach dreimaligem schnellem Wegklicken auf «meilensteine» heruntergeschaltet
      if (mode !== ctx.mode && !withHints(mode)) return { kind: 'skip', reason: 'nur Meilensteine' };
      const isLinkSuggestion = reaction.id.startsWith('verknuepfung-');
      if (isLinkSuggestion && !prefs.suggestLinks)
        return { kind: 'skip', reason: 'Verknüpfungsvorschläge aus' };
      if (reaction.id === 'schreibzeit-anbieten' && !prefs.showWritingTimer)
        return { kind: 'skip', reason: 'Schreibzeit-Begleitung aus' };
      if (reaction.id.startsWith('tipp-') && !prefs.showOverviewTips)
        return { kind: 'skip', reason: 'Übersichtstipps aus' };
      if (reaction.id === 'fachbegriff-des-tages' && !prefs.showTermOfDay)
        return { kind: 'skip', reason: 'Fachbegriff aus' };
      if (reaction.id === 'reflexion-leer' && !prefs.showReflectionHint)
        return { kind: 'skip', reason: 'Reflexionshinweis aus' };
      if (!isLinkSuggestion) {
        if (prefs.maxHintsPerSession <= 0) return { kind: 'skip', reason: 'nur Meilensteine' };
        if (ctx.hintsShown >= prefs.maxHintsPerSession) return { kind: 'skip', reason: 'Hinweis-Grenze' };
        if (ctx.lastHintAt !== undefined && ctx.now - ctx.lastHintAt < ACTIVE_HINT_INTERVAL_MS)
          return { kind: 'skip', reason: 'erst kürzlich ein Hinweis' };
      }
      const busy = busyReasons(ctx);
      // Nach dem Abschliessen wechselt der Editor unmittelbar in die Leseansicht.
      if (reaction.id === 'reflexion-leer' && busy.length && !ctx.errorVisible)
        return { kind: 'defer', reaction };
      return busy.length ? { kind: 'skip', reason: busy.join(', ') } : { kind: 'show', reaction };
    }

    case 'stimmung': {
      const sleepFlow = reaction.id === 'leerlauf' || reaction.id === 'wieder-aktiv';
      if (!sleepFlow && !withHints(mode) && !prefs.stayInOverviews)
        return { kind: 'skip', reason: 'nur Meilensteine' };
      const busy = busyReasons(ctx);
      return busy.length ? { kind: 'skip', reason: busy.join(', ') } : { kind: 'show', reaction };
    }
  }
}

// Standarddauer der Sprechblase je Kategorie (ms)
export function bubbleDuration(reaction: DotReaction, speed: DotBubbleSpeed = 'normal'): number | null {
  const factor = bubbleSpeedFactor(speed);
  if (reaction.autoHideMs !== undefined) {
    return reaction.autoHideMs === null ? null : Math.round(reaction.autoHideMs * factor);
  }
  switch (reaction.category) {
    case 'antwort':
      return Math.round(7000 * factor);
    case 'meilenstein':
      return Math.round(8000 * factor);
    case 'hinweis':
      return Math.round(9000 * factor);
    default:
      return Math.round(5000 * factor);
  }
}
