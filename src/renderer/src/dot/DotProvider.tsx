// Dot in der App: Ablage unten rechts, Sprechblase, Schreib-Peek und Steuerung.
//
// Einbinden (einmal, z. B. in Desktop um den Inhalt):
//   <DotProvider mode={settings.dot} preferences={settings.dotPrefs} view={…} …>
//     …
//   </DotProvider>
//
// Ereignisse melden (überall darunter):
//   const dot = useDot();
//   dot.emit({ type: 'keine-treffer' });
//
// Die Regeln, WANN Dot etwas zeigt, stehen in dot-triggers.ts; hier wird
// umgesetzt: weiches Ein-/Ausblenden bei Ansichtswechseln, Schreib-Peek am
// unteren Rand, Sprechblase, Tippen/Leerlauf erkennen und Meilensteine nachholen.
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { dotSequence, sequenceDuration, type DotAnimation } from './dot-animations';
import { Dot, type DotSequenceItem } from './Dot';
import { observeDotGestures } from './dot-gestures';
import { dotPresetForMode, type DotPreferences, type WritingTextStats } from './dot-preferences';
import { DOT_POSES, type DotExpression } from './dot-rig';
import type { DotLinkSuggestion } from './dot-suggestions';
import { useDotSlingshot } from './useDotSlingshot';
import {
  DOT_DEFAULT_CONFIG,
  DOT_QUICK_DISMISS_LIMIT,
  DOT_TYPING_QUIET_MS,
  withHints,
  bubbleDuration,
  busyReasons,
  decideDot,
  effectiveMode,
  reactionFor,
  type DotBubbleAction,
  type DotCategory,
  type DotConfig,
  type DotContext,
  type DotEvent,
  type DotMode,
  type DotOverview,
  type DotReaction,
} from './dot-triggers';

export type DotView = 'start' | DotOverview | 'journal' | 'dot-settings' | 'other';
export type DotDockState = 'visible' | 'peek' | 'hidden';

export type DotApi = {
  homeHintRef?: (node: HTMLDivElement | null) => void;
  greetingSize?: number | undefined;
  chooseMode?: ((mode: DotMode) => void) | undefined;
  /** Ereignis melden; Dot entscheidet selbst, ob und wie er reagiert */
  emit(event: DotEvent): boolean;
  /** Aktuelle Einstellung (z. B. für die Einstellungsseite) */
  mode: DotMode;
  /** Live-Zeichen- und Wortanzahl des geöffneten Journals für Klicks bereitstellen */
  registerWritingStats(getter: (() => WritingTextStats) | null): void;
  /** Aktuellen Klartext des geöffneten Journals für Verknüpfungsvorschläge bereitstellen */
  registerJournalText(getter: (() => string) | null): void;
  /** Letzten aus dem geöffneten Journal gelesenen Klartext abrufen */
  readJournalText(): string;
  /** Animation direkt auf dem echten Dot unten rechts abspielen (für «Einstellungen → Dot») */
  previewAnimation(animation: DotAnimation, target: DotExpression): void;
  /** Ob der echte Dot im Tab «Dot» gerade im Schreib-Peek-Test steht */
  previewPeek: boolean;
  setPreviewPeek(peek: boolean): void;
};

// Ohne Provider (Tests, Vorschau) ist emit ein No-op – Komponenten dürfen
// useDot() also immer aufrufen.
const DotApiContext = createContext<DotApi>({
  emit: () => false,
  mode: 'aus',
  registerWritingStats: () => undefined,
  registerJournalText: () => undefined,
  readJournalText: () => '',
  previewAnimation: () => undefined,
  previewPeek: false,
  setPreviewPeek: () => undefined,
});
export const useDot = () => useContext(DotApiContext);

export type DotProviderProps = {
  mode: DotMode;
  preferences?: DotPreferences;
  projectEpoch?: number | null;
  config?: DotConfig;
  view?: DotView;
  /** Vorübergehend ausgeblendet (z. B. Exportansicht, Assistent, Backstage), blendet weich aus */
  suppressed?: boolean;
  onChoose?: ((mode: DotMode) => void) | undefined;
  /** Aktion aus einem Knopf in Dots Sprechblase ausführen (z. B. Schreibzeit starten) */
  onAction?: (action: DotBubbleAction) => void;
  /** Aktuell anstehender Verknüpfungsvorschlag für das geöffnete Journal (für Peek-Badge & Direktklick) */
  pendingSuggestion?: DotLinkSuggestion | null;
  readMode?: boolean;
  fullscreen?: boolean;
  errorVisible?: boolean;
  writingActive?: boolean;
  /** Optionale Überschreibung der Leerlaufzeit (ms) für Tests */
  idleMs?: number;
  /** Dreimal schnell weggeklickt: App kann z. B. die Einstellung anpassen */
  onQuickDismissLimit?: () => void;
  /** Grösse von Dot in px (Fallback, falls preferences nicht gesetzt) */
  size?: number;
  children?: ReactNode;
};

type Shown = {
  visible: boolean;
  expression: DotExpression;
  sequence: DotSequenceItem[];
  sequenceKey: number;
  message: string | null;
  category: DotCategory | null;
  reaction: DotReaction | null;
};

const HIDDEN: Shown = {
  visible: false,
  expression: 'neutral',
  sequence: [],
  sequenceKey: 0,
  message: null,
  category: null,
  reaction: null,
};

const LINGER_MS = 4000; // so lange bleibt Dot nach einer Reaktion ohne Sprechblase
const LEAVE_MS = 350; // Dauer von «verschwinden»
const QUICK_DISMISS_MS = 3000;
const APPLY_GUARD_MS = 500; // Doppelklick auf Dot darf einen Vorschlag nicht ungelesen übernehmen
const RETRY_MS = 5000; // zurückgestellte Meilensteine so oft erneut prüfen

// Liegt der Fokus in einem Eingabeelement (Editor, Feld)?
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.closest(
      'input:not([type]),input[type=text],input[type=search],textarea,[contenteditable="true"]',
    ) !== null
  );
}

// Auch die älteren Dialoge (aria-modal), die Leseseite im Fachbuch
// und lokale Fehlermeldungen sperren eine bereits sichtbare Sprechblase.
function blocked() {
  return Boolean(
    document.querySelector(
      'dialog[open],[aria-modal="true"],[data-reading="true"],[role="alert"]:not(:empty)',
    ),
  );
}
function observeDialogs(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['open', 'aria-modal', 'data-reading'],
  });
  return () => observer.disconnect();
}

export function DotProvider({
  mode,
  preferences,
  projectEpoch = null,
  config = DOT_DEFAULT_CONFIG,
  view = 'other',
  suppressed = false,
  onChoose,
  onAction,
  pendingSuggestion = null,
  readMode = false,
  fullscreen = false,
  errorVisible = false,
  writingActive = false,
  idleMs,
  onQuickDismissLimit,
  size,
  children,
}: DotProviderProps) {
  const prefs = useMemo(
    () => preferences ?? { ...dotPresetForMode(mode), ...(size !== undefined ? { size } : {}) },
    [preferences, mode, size],
  );
  const hidden = useSyncExternalStore(observeDialogs, blocked);
  const [typing, setTyping] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [peekSleeping, setPeekSleeping] = useState(false);
  const [previewPeek, setPreviewPeekState] = useState(false);
  const [shown, setShown] = useState<Shown>(HIDDEN);
  // Beim Projektwechsel dürfen alte Titel und zurückgestellte Reaktionen
  // nicht in das nächste Projekt gelangen. Der Editor bleibt dabei montiert.
  const [scope, setScope] = useState(projectEpoch);
  if (scope !== projectEpoch) {
    setScope(projectEpoch);
    setShown(HIDDEN);
  }
  const shownRef = useRef(shown);
  useLayoutEffect(() => {
    shownRef.current = shown;
  });

  const writingStatsGetter = useRef<(() => WritingTextStats) | null>(null);
  const registerWritingStats = useCallback((getter: (() => WritingTextStats) | null) => {
    writingStatsGetter.current = getter;
  }, []);
  const journalTextGetter = useRef<(() => string) | null>(null);
  const registerJournalText = useCallback((getter: (() => string) | null) => {
    journalTextGetter.current = getter;
  }, []);
  const readJournalText = useCallback(() => journalTextGetter.current?.() ?? '', []);

  // Aktuelle Props für Rückrufe (ohne Neuaufbau der Funktionen)
  const props = useRef({
    mode,
    prefs,
    config,
    view,
    suppressed,
    readMode,
    fullscreen,
    errorVisible,
    writingActive,
    onAction,
    pendingSuggestion,
    onQuickDismissLimit,
  });
  useLayoutEffect(() => {
    props.current = {
      mode,
      prefs,
      config,
      view,
      suppressed,
      readMode,
      fullscreen,
      errorVisible,
      writingActive,
      onAction,
      pendingSuggestion,
      onQuickDismissLimit,
    };
  });

  // Sitzungszustand (nicht gespeichert: beginnt bei jedem Programmstart neu)
  const session = useRef({
    lastTypingAt: null as number | null,
    hintsShown: 0,
    lastHintAt: undefined as number | undefined,
    quickDismissals: 0,
    lastShown: {} as Record<string, number>,
    retry: 0,
    bubbleAt: 0,
    sleeping: false,
    key: 0,
  });
  const timers = useRef({ bubble: 0, leave: 0, linger: 0 });

  const context = useCallback((): DotContext => {
    const p = props.current;
    const s = session.current;
    return {
      mode: p.suppressed ? 'aus' : p.mode,
      now: Date.now(),
      lastTypingAt: s.lastTypingAt,
      dialogOpen: blocked(),
      readMode: p.readMode,
      fullscreen: p.fullscreen,
      errorVisible: p.errorVisible,
      writingActive: p.writingActive,
      hintsShown: s.hintsShown,
      lastHintAt: s.lastHintAt,
      quickDismissals: s.quickDismissals,
      lastShown: s.lastShown,
      prefs: p.prefs,
    };
  }, []);

  const canCompanion = useCallback(() => {
    const p = props.current;
    const eff = effectiveMode({
      mode: p.mode,
      quickDismissals: session.current.quickDismissals,
      prefs: p.prefs,
    });
    if (eff === 'aus' || p.suppressed) return false;
    if (p.view === 'dot-settings') return true;
    if (p.view === 'start') return withHints(eff) || p.prefs.stayInOverviews;
    if (p.view === 'journale' || p.view === 'fachbuch' || p.view === 'uek') return p.prefs.stayInOverviews;
    return false;
  }, []);

  // Reaktionen auf der Startseite oder im Begleiter-Modus dürfen in eine ruhige Pose übergehen.
  const mayStay = useCallback(() => {
    const ctx = context();
    return canCompanion() && busyReasons(ctx).length === 0;
  }, [canCompanion, context]);

  const canPeekInView = useCallback(() => {
    const p = props.current;
    return (
      p.mode !== 'aus' &&
      !p.suppressed &&
      !p.readMode &&
      !p.fullscreen &&
      !p.errorVisible &&
      !p.writingActive &&
      p.prefs.peekWhileWriting &&
      p.view === 'journal'
    );
  }, []);

  const clearTimers = () => {
    window.clearTimeout(timers.current.bubble);
    window.clearTimeout(timers.current.leave);
    window.clearTimeout(timers.current.linger);
  };

  useLayoutEffect(() => {
    clearTimers();
    const state = session.current;
    state.sleeping = false;
    return () => window.clearTimeout(state.retry);
  }, [projectEpoch]);

  // Dot zieht sich zurück: im Schreib-Peek direkt weich nach unten gleiten;
  // sonst bei sanftem Übergang ausblenden oder die Verschwinden-Animation spielen.
  const leave = useCallback(
    (softOnly = false) => {
      clearTimers();
      const cur = shownRef.current;
      if (!cur.visible) return;
      session.current.sleeping = false;
      if (canPeekInView() || softOnly || props.current.prefs.smoothTransitions) {
        setShown(HIDDEN);
        return;
      }
      const key = ++session.current.key;
      setShown({
        ...cur,
        message: null,
        sequence: [{ animation: 'verschwinden', target: cur.expression }],
        sequenceKey: key,
      });
      timers.current.leave = window.setTimeout(() => setShown(HIDDEN), LEAVE_MS + 50);
    },
    [canPeekInView],
  );

  // Nach Sprechblase/Animation: bleiben, in Schreib-Peek gleiten oder gehen?
  const settle = useCallback(
    (thenHide: boolean | undefined, delay: number) => {
      window.clearTimeout(timers.current.linger);
      timers.current.linger = window.setTimeout(() => {
        if (thenHide || !mayStay()) leave();
        // In die ruhige Grundpose zurück: Nach «zwinkern» bliebe sonst ein Auge zu.
        else
          setShown((cur) => ({
            ...cur,
            expression: session.current.sleeping ? cur.expression : 'neutral',
            message: null,
            category: null,
            reaction: null,
          }));
      }, delay);
    },
    [leave, mayStay],
  );

  const hideBubble = useCallback(() => {
    window.clearTimeout(timers.current.bubble);
    const r = shownRef.current.reaction;
    setShown((cur) => ({ ...cur, message: null }));
    settle(r?.thenHide, canPeekInView() ? 350 : 1200);
  }, [canPeekInView, settle]);

  const dockStateRef = useRef<DotDockState>('hidden');

  // Reaktion anzeigen
  const present = useCallback(
    (reaction: DotReaction) => {
      clearTimers();
      const s = session.current;
      s.lastShown[reaction.id] = Date.now();
      // Verknüpfungsvorschläge haben ihre eigene Einstellung und verbrauchen keinen Hinweis.
      if (reaction.category === 'hinweis' && !reaction.id.startsWith('verknuepfung-')) {
        s.hintsShown++;
        s.lastHintAt = s.lastShown[reaction.id];
      }
      s.sleeping = reaction.id === 'leerlauf';

      const cur = shownRef.current;
      const alreadyOnScreen = cur.visible || dockStateRef.current !== 'hidden';
      const items: DotSequenceItem[] = [];
      const anim: DotAnimation | undefined = reaction.animation;
      // War Dot komplett unsichtbar (und nutzt keinen reinen Dock-Fade), kommt er zuerst herein.
      if (!alreadyOnScreen && !props.current.prefs.smoothTransitions && anim !== 'erscheinen') {
        items.push({ animation: 'erscheinen', target: 'neutral' });
      }
      if (anim && !(alreadyOnScreen && anim === 'erscheinen')) {
        items.push({ animation: anim, target: reaction.expression });
      } else if (!alreadyOnScreen && !props.current.prefs.smoothTransitions) {
        items.push({ animation: 'erscheinen', target: reaction.expression });
      }

      setShown({
        visible: true,
        expression: reaction.expression,
        sequence: items,
        sequenceKey: items.length ? ++s.key : cur.sequenceKey,
        message: reaction.message ?? null,
        category: reaction.category,
        reaction,
      });

      // Wie lange dauert die Bewegung? (für «danach» ohne Sprechblase)
      const motionMs = items.reduce(
        (sum, it) => sum + sequenceDuration(dotSequence(it.animation, it.target, DOT_POSES[it.target])),
        0,
      );
      if (reaction.message) {
        s.bubbleAt = Date.now();
        const d = bubbleDuration(reaction, props.current.prefs.bubbleSpeed);
        if (d !== null) timers.current.bubble = window.setTimeout(hideBubble, Math.max(d, motionMs));
      } else if (reaction.animation !== 'atmen' && reaction.id !== 'leerlauf') {
        settle(reaction.thenHide, motionMs + LINGER_MS);
      }
    },
    [hideBubble, settle],
  );

  const emit = useCallback(
    (event: DotEvent) => {
      const decision = decideDot(reactionFor(event, props.current.config), context());
      if (decision.kind === 'show') {
        window.clearTimeout(session.current.retry);
        present(decision.reaction);
      } else if (decision.kind === 'defer') {
        // Nur für den neuesten zurückgestellten Meilenstein auf Ruhe warten.
        const state = session.current;
        const pending = decision.reaction;
        window.clearTimeout(state.retry);
        state.retry = window.setTimeout(function retry() {
          if (!props.current.suppressed || props.current.mode === 'aus') {
            const next = decideDot(pending, context());
            if (next.kind === 'show') present(pending);
            if (next.kind !== 'defer') return;
          }
          state.retry = window.setTimeout(retry, RETRY_MS);
        }, RETRY_MS);
      }
      return decision.kind === 'show';
    },
    [context, present],
  );

  // Schliessen-Knopf / Esc: schnelles Wegklicken zählt mit
  const dismiss = useCallback(() => {
    const s = session.current;
    const cur = shownRef.current;
    // Antworten auf eigene Klicks zählen nicht: Wer Dot selbst fragt, ist nicht genervt.
    if (cur.message && cur.category !== 'antwort' && Date.now() - s.bubbleAt < QUICK_DISMISS_MS) {
      s.quickDismissals++;
      if (props.current.prefs.quietAfterQuickDismiss && s.quickDismissals === DOT_QUICK_DISMISS_LIMIT) {
        setQuiet(true);
        props.current.onQuickDismissLimit?.();
      }
    }
    hideBubble();
  }, [hideBubble]);

  const setPreviewPeek = useCallback((peek: boolean) => {
    setPreviewPeekState(peek);
    if (peek) {
      clearTimers();
      setShown(HIDDEN);
    }
  }, []);

  const previewAnimation = useCallback((animation: DotAnimation, target: DotExpression) => {
    clearTimers();
    setPreviewPeekState(false);
    setPeekSleeping(false);
    session.current.sleeping = target === 'schlafend';
    setShown({
      visible: true,
      expression: target,
      sequence: [{ animation, target }],
      sequenceKey: ++session.current.key,
      message: null,
      category: 'antwort',
      reaction: null,
    });
  }, []);

  // Tipps, Zeichenanzahl & spielerische Tamagotchi-Reaktionen beim Klick
  const tipIndex = useRef(0);
  const emoteCounts = useRef({ tickle: 0, dizzy: 0, slingshot: 0 });
  const clickStreak = useRef({ count: 0, lastAt: 0 });
  const consumeSuppressedClickRef = useRef<() => boolean>(() => false);
  const clickDot = useCallback(() => {
    if (consumeSuppressedClickRef.current()) return;
    const p = props.current;
    const now = Date.now();
    // Zeigt Dot gerade einen Verknüpfungsvorschlag an, übernimmt ein direkter Klick auf Dot ihn sofort.
    const activeApply =
      shownRef.current.visible && shownRef.current.message
        ? shownRef.current.reaction?.actions?.find((a) => a.kind === 'apply-link-suggestion')
        : undefined;
    if (activeApply) {
      if (now - session.current.bubbleAt < APPLY_GUARD_MS) return;
      hideBubble();
      p.onAction?.(activeApply);
      return;
    }
    if (p.prefs.playfulEmotes && (session.current.sleeping || peekSleeping)) {
      session.current.sleeping = false;
      setPeekSleeping(false);
      clickStreak.current = { count: 0, lastAt: now };
      emit({ type: 'emote-geweckt' });
      return;
    }
    setPeekSleeping(false);
    // Liegt im Journal ein offener Verknüpfungsvorschlag bereit, zeigt Dot beim Klick zuerst diesen (inkl. Zeichenanzahl).
    if (
      p.view === 'journal' &&
      p.pendingSuggestion &&
      p.prefs.suggestLinks &&
      !p.readMode &&
      !p.writingActive
    ) {
      const stats = writingStatsGetter.current?.() ?? null;
      emit({ type: 'verknuepfung-vorschlagen', suggestion: p.pendingSuggestion, requested: true, stats });
      return;
    }
    if (p.prefs.playfulEmotes && dockStateRef.current === 'visible') {
      const nextCount = now - clickStreak.current.lastAt <= 2200 ? clickStreak.current.count + 1 : 1;
      clickStreak.current = { count: nextCount >= 7 ? 0 : nextCount, lastAt: now };
      if (nextCount >= 4) {
        emit({ type: 'emote-angestupst', streak: nextCount });
        return;
      }
    } else {
      clickStreak.current = { count: 1, lastAt: now };
    }
    const stats = p.view === 'journal' ? (writingStatsGetter.current?.() ?? null) : null;
    const canOfferWriting =
      p.view === 'journal' && !p.readMode && !p.writingActive && p.prefs.showWritingTimer;
    emit({
      type: 'dot-angeklickt',
      tipIndex: tipIndex.current++,
      stats,
      clickAction: p.prefs.clickAction,
      canOfferWriting,
    });
  }, [emit, hideBubble, peekSleeping]);

  // Sobald die Person weiter schreibt, schliesst eine offene Antwort – im Journal
  // gleitet Dot dabei in den Schreib-Peek statt komplett zu verschwinden.
  useEffect(() => {
    let resume = 0;
    const onKey = (e: Event) => {
      if (!isEditable(e.target) || document.getElementById('wizard-title')) return;
      session.current.lastTypingAt = Date.now();
      setTyping(true);
      window.clearTimeout(resume);
      resume = window.setTimeout(() => setTyping(false), DOT_TYPING_QUIET_MS);
      const cur = shownRef.current;
      if (cur.visible) leave(true);
    };
    document.addEventListener('keydown', onKey, true);
    // Eingefügten Text erst nach Reacts onChange beobachten. Ein Rendern
    // während der Capture-Phase kann den Titel beim Wechsel vom temporären
    // Eingabefeld zum gerade angelegten Journal verwerfen.
    document.addEventListener('input', onKey);
    return () => {
      window.clearTimeout(resume);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('input', onKey);
    };
  }, [leave]);

  const dotButtonRef = useRef<HTMLButtonElement>(null);

  // Leerlauf: ohne Eingabe einschlafen (wenn Dot ruhig sitzt oder im Journal-Peek wartet),
  // bei Aktivität sanft wieder aufwachen.
  const sleepMs =
    idleMs !== undefined ? idleMs : prefs.sleepAfterMinutes > 0 ? prefs.sleepAfterMinutes * 60_000 : null;
  useEffect(() => {
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      if (sleepMs === null) return;
      timer = window.setTimeout(() => {
        const cur = shownRef.current;
        if (dockStateRef.current === 'peek') {
          setPeekSleeping(true);
        } else if (dockStateRef.current === 'visible' && !cur.message && mayStay()) {
          emit({ type: 'leerlauf' });
        }
      }, sleepMs);
    };
    const onActivity = (e: Event) => {
      // Klick (oder Enter/Leertaste) auf den schlafenden Dot: Das Wecken übernimmt
      // clickDot – sonst wäre er beim Klick schon wach und erschräke nie.
      const pokes =
        e.target instanceof Node &&
        dotButtonRef.current?.contains(e.target) === true &&
        (e.type === 'pointerdown' || (e instanceof KeyboardEvent && (e.key === 'Enter' || e.key === ' ')));
      if (pokes && props.current.prefs.playfulEmotes) return arm();
      setPeekSleeping((prev) => (prev ? false : prev));
      if (session.current.sleeping && shownRef.current.visible) {
        session.current.sleeping = false;
        emit({ type: 'wieder-aktiv' });
      }
      arm();
    };
    const events = ['pointerdown', 'keydown', 'wheel'] as const;
    events.forEach((ev) => document.addEventListener(ev, onActivity, { capture: true, passive: true }));
    arm();
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => document.removeEventListener(ev, onActivity, { capture: true }));
    };
  }, [emit, sleepMs, mayStay]);

  // Sobald etwas Störendes beginnt (Lesemodus, Vollbild, Fehler, Schreibzeit)
  // oder die Ansicht gewechselt wird: Dot blendet sauber aus.
  useEffect(() => {
    const cur = shownRef.current;
    if (!cur.visible) return;
    if (mode === 'aus' || suppressed || (cur.category === 'schreibzeit' && !writingActive))
      return leave(true);
    if (
      prefs.maxHintsPerSession <= 0 &&
      (!cur.category || cur.category === 'hinweis' || (cur.category === 'stimmung' && !prefs.stayInOverviews))
    )
      return leave(true);
    const disturbing = readMode || fullscreen || errorVisible;
    const keep =
      cur.category === 'antwort' || cur.category === 'schreibzeit' || cur.category === 'meilenstein';
    if (disturbing && !(keep && !errorVisible)) return leave(true);
    if (writingActive && cur.category !== 'schreibzeit') return leave(true);
    // Hinweise der Startseite dürfen nach der Navigation keine Listen überdecken.
    if (view !== 'start' && !keep) leave(true);
  }, [
    mode,
    suppressed,
    view,
    readMode,
    fullscreen,
    errorVisible,
    writingActive,
    prefs.maxHintsPerSession,
    prefs.stayInOverviews,
    leave,
  ]);

  // Übersichtstipps erst nach kurzem Verweilen in einer Übersicht (konfigurierbar in jedem Modus)
  useEffect(() => {
    if (mode === 'aus' || suppressed || !prefs.showOverviewTips) return;
    if (view !== 'journale' && view !== 'fachbuch' && view !== 'uek') return;
    const timer = window.setTimeout(() => {
      if (!shownRef.current.visible) emit({ type: 'uebersicht', view });
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [view, mode, suppressed, prefs.showOverviewTips, emit]);

  // Beim Verlassen des Tabs «Dot» den Schreib-Peek-Test und Preview-Ausdrücke sauber beenden
  const prevViewRef = useRef(view);
  useEffect(() => {
    if (prevViewRef.current === 'dot-settings' && view !== 'dot-settings') {
      setPreviewPeekState(false);
      if (shownRef.current.visible && !shownRef.current.message && !shownRef.current.reaction) {
        leave(true);
      }
    }
    prevViewRef.current = view;
  }, [view, leave]);

  // Aufräumen
  useEffect(() => () => clearTimers(), []);

  const clear = !hidden && !suppressed && !errorVisible && !readMode && !fullscreen;
  const ask = clear && !typing && !writingActive ? onChoose : undefined;
  const [homeHint, setHomeHint] = useState<HTMLDivElement | null>(null);
  const greet = view === 'start' && (withHints(mode) || Boolean(clear && shown.message)) && !writingActive;
  const greetingSize = greet ? prefs.size : undefined;
  const api = useMemo<DotApi>(
    () => ({
      chooseMode: ask,
      homeHintRef: setHomeHint,
      greetingSize,
      emit,
      mode,
      registerWritingStats,
      registerJournalText,
      readJournalText,
      previewAnimation,
      previewPeek,
      setPreviewPeek,
    }),
    [
      ask,
      greetingSize,
      emit,
      mode,
      registerWritingStats,
      registerJournalText,
      readJournalText,
      previewAnimation,
      previewPeek,
      setPreviewPeek,
    ],
  );

  // Sichtbarkeitszustand berechnen: voll sichtbar, Schreib-Peek oder sanft ausgeblendet.
  // Auf der Startseite darf Dot bei «Standard» und «Lebendig» immer sichtbar bleiben;
  // im Tab «Einstellungen → Dot» dient der echte Dot unten rechts als Live-Vorschau.
  const effectiveQuiet = quiet && prefs.quietAfterQuickDismiss;
  const inDotSettings = view === 'dot-settings';
  const alwaysOnStart = view === 'start' && withHints(mode);
  const companion =
    inDotSettings ||
    alwaysOnStart ||
    (!effectiveQuiet &&
      ((view === 'start' && prefs.stayInOverviews) ||
        ((view === 'journale' || view === 'fachbuch' || view === 'uek') && prefs.stayInOverviews)));
  const fullVisible =
    clear &&
    mode !== 'aus' &&
    !(inDotSettings && previewPeek) &&
    (shown.visible ||
      (inDotSettings && !writingActive) ||
      (alwaysOnStart && !writingActive) ||
      (companion && !typing && !writingActive));
  const peeking =
    !fullVisible &&
    clear &&
    mode !== 'aus' &&
    !writingActive &&
    ((inDotSettings && previewPeek) || (prefs.peekWhileWriting && view === 'journal'));
  const dockState: DotDockState = fullVisible ? 'visible' : peeking ? 'peek' : 'hidden';

  useLayoutEffect(() => {
    dockStateRef.current = dockState;
  }, [dockState]);

  // Spielerische Gesten (Kitzeln, Schwindlig-Kreisen & Steinschleuder)
  const peekFrameRef = useRef<HTMLDivElement>(null);
  const canSlingshot =
    prefs.playfulEmotes && !ask && mode !== 'aus' && !writingActive && dockState !== 'hidden';
  const handleSlingshotPullStart = useCallback(() => {
    clearTimers();
    session.current.sleeping = false;
    setPeekSleeping(false);
    setShown((cur) => (cur.message ? { ...cur, message: null } : cur));
  }, []);
  const handleSlingshotLanded = useCallback(
    ({ bounces }: { bounces: number }) => {
      emit({
        type: 'emote-geschleudert',
        bounces,
        index: emoteCounts.current.slingshot++,
      });
    },
    [emit],
  );
  // Aufziehen abgebrochen: Die Zeitgeber wurden beim Aufziehen angehalten, darum hier neu setzen.
  const handleSlingshotCancelled = useCallback(() => {
    if (shownRef.current.visible) settle(shownRef.current.reaction?.thenHide, 600);
  }, [settle]);
  const slingshot = useDotSlingshot({
    enabled: canSlingshot,
    buttonRef: dotButtonRef,
    anchorRef: peekFrameRef,
    dotSize: prefs.size,
    onPullStart: handleSlingshotPullStart,
    onLanded: handleSlingshotLanded,
    onCancelled: handleSlingshotCancelled,
  });
  useLayoutEffect(() => {
    consumeSuppressedClickRef.current = slingshot.consumeSuppressedClick;
  }, [slingshot.consumeSuppressedClick]);
  const slingshotActive = slingshot.phase !== 'idle';

  useEffect(() => {
    const el = dotButtonRef.current;
    if (
      !el ||
      !prefs.playfulEmotes ||
      dockState !== 'visible' ||
      slingshotActive ||
      ask ||
      mode === 'aus' ||
      writingActive
    )
      return;
    return observeDotGestures(el, (gesture) => {
      // Eine Frage mit Knöpfen nicht durch eine Mausbewegung wegwischen
      if (shownRef.current.message && shownRef.current.reaction?.actions?.length) return;
      if (gesture === 'tickle') emit({ type: 'emote-gekitzelt', index: emoteCounts.current.tickle++ });
      else emit({ type: 'emote-schwindlig', index: emoteCounts.current.dizzy++ });
    });
  }, [prefs.playfulEmotes, dockState, slingshotActive, ask, mode, writingActive, emit]);

  const activeExpression: DotExpression =
    slingshot.expressionOverride ??
    (shown.visible
      ? shown.expression
      : dockState === 'peek' && peekSleeping
        ? 'schlafend'
        : greet
          ? 'freudig'
          : 'neutral');
  const showCmy =
    dockState === 'visible' &&
    !slingshotActive &&
    !effectiveQuiet &&
    activeExpression !== 'schlafend' &&
    activeExpression !== 'ruhig';
  const cmyClass = !showCmy
    ? ''
    : prefs.cmyIntensity === 'dezent'
      ? 'lj-dot--cmy-dezent'
      : prefs.cmyIntensity === 'deutlich'
        ? 'lj-dot--cmy-deutlich'
        : '';

  const hasSuggestionBadge =
    Boolean(pendingSuggestion) &&
    prefs.suggestLinks &&
    view === 'journal' &&
    !readMode &&
    !writingActive &&
    dockState === 'peek';

  const buttonLabel =
    shown.visible && shown.message && shown.reaction?.actions?.some((a) => a.kind === 'apply-link-suggestion')
      ? 'Dot: vorgeschlagene Verknüpfungen übernehmen'
      : hasSuggestionBadge
        ? 'Dot hat einen Verknüpfungsvorschlag – klicken zum Anzeigen'
        : dockState === 'peek'
          ? 'Dot hervorholen: Zeichenanzahl oder Tipp anzeigen'
          : 'Dot: Tipp oder Zeichenanzahl anzeigen';

  const bubble = dockState === 'visible' && shown.message && (
    <div
      role="status"
      className="lj-dot-bubble flex items-start gap-2 rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink shadow-xl"
    >
      <div className="min-w-0 flex-1 space-y-2">
        <p>{shown.message}</p>
        {shown.reaction?.actions && shown.reaction.actions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {shown.reaction.actions.map((act) => (
              <button
                key={act.label}
                type="button"
                onClick={() => {
                  hideBubble();
                  props.current.onAction?.(act);
                }}
                className={
                  'primary' in act && act.primary
                    ? 'rounded-sm bg-action px-2.5 py-1 text-xs font-semibold text-white hover:bg-action-hover'
                    : 'rounded-sm border border-border-strong bg-canvas px-2.5 py-1 text-xs font-medium text-ink hover:bg-hover'
                }
              >
                {act.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hinweis von Dot schliessen"
        title="Schliessen"
        className="-mr-1 grid size-7 shrink-0 place-items-center rounded-sm text-ink-muted hover:bg-hover hover:text-ink"
      >
        <X aria-hidden="true" size={14} />
      </button>
    </div>
  );

  return (
    <DotApiContext.Provider value={api}>
      {children}
      {!ask && mode !== 'aus' && (
        <>
          {slingshot.overlay}
          <div
            className="lj-dot-dock"
            data-testid="dot-dock"
            data-state={dockState}
            data-greeting={greet && homeHint ? 'true' : undefined}
            data-smooth={prefs.smoothTransitions ? 'true' : 'false'}
            data-has-suggestion={hasSuggestionBadge && !slingshotActive ? 'true' : undefined}
            data-slingshot={slingshotActive ? slingshot.phase : undefined}
            hidden={dockState === 'hidden'}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && shown.message) dismiss();
            }}
          >
            {greet && homeHint && bubble ? createPortal(bubble, homeHint) : bubble}
            <div ref={peekFrameRef} className="lj-dot-peek-frame">
              <button
                ref={dotButtonRef}
                type="button"
                className="lj-dot-button"
                data-slingshot-ready={canSlingshot ? 'true' : undefined}
                onClick={clickDot}
                {...slingshot.handlers}
                aria-label={buttonLabel}
                title={
                  dockState === 'peek'
                    ? 'Dot hervorholen (oder ziehen als Steinschleuder)'
                    : canSlingshot
                      ? 'Dot (klicken für Tipps oder ziehen als Steinschleuder)'
                      : 'Dot'
                }
                data-testid="dot-button"
              >
                <Dot
                  expression={activeExpression}
                  sequence={shown.sequence}
                  sequenceKey={shown.sequenceKey}
                  idleBlink={prefs.idleBlink && dockState !== 'hidden' && !slingshotActive}
                  idleMimic={prefs.idleMimic && dockState === 'visible' && !shown.message && !slingshotActive}
                  followCursor={prefs.followCursor && dockState !== 'hidden' && !slingshotActive}
                  className={cmyClass}
                  size={prefs.size}
                />
              </button>
            </div>
          </div>
        </>
      )}
    </DotApiContext.Provider>
  );
}
