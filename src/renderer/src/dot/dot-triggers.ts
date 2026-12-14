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
import type { DotExpression } from './dot-rig';

// ---------------------------------------------------------------------------
// Einstellungen
// ---------------------------------------------------------------------------
// «immer» bleibt der gespeicherte Schlüssel für den bisherigen Standard.
export const DOT_MODES = [
  {
    id: 'lebendig',
    label: 'Lebendig',
    detail: 'Ich gebe öfter Tipps und zeige in den Übersichten meine Druckfarben.',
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
    }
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
  | { type: 'dot-angeklickt'; tipIndex: number }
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

export type DotReaction = {
  /** Kennung (für Abstände zwischen gleichen Hinweisen) */
  id: string;
  category: DotCategory;
  expression: DotExpression; // Endausdruck
  animation?: DotAnimation; // Animation auf dem Weg dorthin
  message?: string; // Sprechblase; ohne = nur Mimik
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
        return {
          id: 'weiterschreiben',
          category: 'hinweis',
          expression: 'neugierig',
          animation: 'erscheinen',
          message: `Magst du an «${event.draftTitle}» weiterschreiben?`,
          cooldownMs: 12 * HOUR,
        };
      }
      // Sonst sitzt Dot einfach da und blinzelt (ohne Sprechblase).
      return { id: 'startansicht', category: 'stimmung', expression: 'neutral', animation: 'erscheinen' };
    }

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
      return {
        id: event.type,
        category: 'antwort',
        expression: 'zwinkern',
        animation: 'freude',
        message: tip,
        autoHideMs: 9000,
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
};

export const DOT_TYPING_QUIET_MS = 30_000; // so lange nach dem Tippen bleibt Dot weg
const ACTIVE_HINT_INTERVAL_MS = 90_000;
export const DOT_QUICK_DISMISS_LIMIT = 3; // danach nur noch Meilensteine (für diese Sitzung)

export type DotDecision =
  | { kind: 'show'; reaction: DotReaction }
  | { kind: 'defer'; reaction: DotReaction } // später nochmals versuchen
  | { kind: 'skip'; reason: string };

// Wirksamer Modus: Wer Dot dreimal schnell wegklickt, bekommt nur noch Meilensteine.
export function effectiveMode(ctx: Pick<DotContext, 'mode' | 'quickDismissals'>): DotMode {
  if (withHints(ctx.mode) && ctx.quickDismissals >= DOT_QUICK_DISMISS_LIMIT) return 'meilensteine';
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
    case 'schreibzeit':
      // Die Person hat es selbst ausgelöst: sofort, auch bei «Nur Meilensteine».
      // Ausnahme: Fehlermeldung sichtbar.
      return ctx.errorVisible ? { kind: 'skip', reason: 'fehler' } : { kind: 'show', reaction };

    case 'meilenstein': {
      const busy = busyReasons(ctx);
      if (busy.includes('fehler')) return { kind: 'skip', reason: 'fehler' };
      // Erfolg nicht verschlucken: warten, bis die Person nicht mehr tippt usw.
      return busy.length ? { kind: 'defer', reaction } : { kind: 'show', reaction };
    }

    case 'hinweis': {
      if (!withHints(mode)) return { kind: 'skip', reason: 'nur Meilensteine' };
      if (ctx.hintsShown >= (mode === 'lebendig' ? 3 : 1)) return { kind: 'skip', reason: 'Hinweis-Grenze' };
      if (ctx.lastHintAt !== undefined && ctx.now - ctx.lastHintAt < ACTIVE_HINT_INTERVAL_MS)
        return { kind: 'skip', reason: 'erst kürzlich ein Hinweis' };
      const busy = busyReasons(ctx);
      // Nach dem Abschliessen wechselt der Editor unmittelbar in die Leseansicht.
      if (reaction.id === 'reflexion-leer' && busy.length && !ctx.errorVisible)
        return { kind: 'defer', reaction };
      return busy.length ? { kind: 'skip', reason: busy.join(', ') } : { kind: 'show', reaction };
    }

    case 'stimmung': {
      if (!withHints(mode)) return { kind: 'skip', reason: 'nur Meilensteine' };
      const busy = busyReasons(ctx);
      return busy.length ? { kind: 'skip', reason: busy.join(', ') } : { kind: 'show', reaction };
    }
  }
}

// Standarddauer der Sprechblase je Kategorie (ms)
export function bubbleDuration(reaction: DotReaction): number | null {
  if (reaction.autoHideMs !== undefined) return reaction.autoHideMs;
  switch (reaction.category) {
    case 'antwort':
      return 7000;
    case 'meilenstein':
      return 8000;
    case 'hinweis':
      return 9000;
    default:
      return 5000;
  }
}
