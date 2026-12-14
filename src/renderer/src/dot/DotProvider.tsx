// Dot in der App: Ablage unten rechts, Sprechblase und Steuerung.
//
// Einbinden (einmal, z. B. in AppShell um den Inhalt):
//   <DotProvider mode={settings.dot} view={isStart ? 'start' : 'other'} readMode={…}
//                fullscreen={…} writingActive={…} config={{ milestones, qvMinimum }}>
//     …
//   </DotProvider>
//
// Ereignisse melden (überall darunter):
//   const dot = useDot();
//   dot.emit({ type: 'keine-treffer' });
//
// Die Regeln, WANN Dot etwas zeigt, stehen in dot-triggers.ts; hier wird nur
// umgesetzt: zeigen, Sprechblase ein-/ausblenden, wieder verschwinden,
// Tippen/Leerlauf erkennen und zurückgestellte Meilensteine nachholen.
import { DotChoice } from './DotChoice';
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
import { DOT_POSES, type DotExpression } from './dot-rig';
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
  type DotCategory,
  type DotConfig,
  type DotContext,
  type DotEvent,
  type DotMode,
  type DotOverview,
  type DotReaction,
} from './dot-triggers';

export type DotApi = {
  /** Ereignis melden; Dot entscheidet selbst, ob und wie er reagiert */
  emit(event: DotEvent): boolean;
  /** Aktuelle Einstellung (z. B. für die Einstellungsseite) */
  mode: DotMode;
};

// Ohne Provider (Tests, Vorschau) ist emit ein No-op – Komponenten dürfen
// useDot() also immer aufrufen.
const DotApiContext = createContext<DotApi>({ emit: () => false, mode: 'aus' });
export const useDot = () => useContext(DotApiContext);

export type DotProviderProps = {
  mode: DotMode;
  projectEpoch?: number | null;
  config?: DotConfig;
  view?: 'start' | DotOverview | 'other';
  onChoose?: ((mode: DotMode) => void) | undefined;
  readMode?: boolean;
  fullscreen?: boolean;
  errorVisible?: boolean;
  writingActive?: boolean;
  /** Ohne Eingabe so lange (ms) → Dot schläft ein (nur wenn er sitzt). Standard 10 Min. */
  idleMs?: number;
  /** Dreimal schnell weggeklickt: App kann z. B. die Einstellung anpassen */
  onQuickDismissLimit?: () => void;
  /** Grösse von Dot in px */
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
  projectEpoch = null,
  config = DOT_DEFAULT_CONFIG,
  view = 'other',
  onChoose,
  readMode = false,
  fullscreen = false,
  errorVisible = false,
  writingActive = false,
  idleMs = 10 * 60 * 1000,
  onQuickDismissLimit,
  size = 72,
  children,
}: DotProviderProps) {
  const hidden = useSyncExternalStore(observeDialogs, blocked);
  const [typing, setTyping] = useState(false);
  const [quiet, setQuiet] = useState(false);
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

  // Aktuelle Props für Rückrufe (ohne Neuaufbau der Funktionen)
  const props = useRef({
    mode,
    config,
    view,
    readMode,
    fullscreen,
    errorVisible,
    writingActive,
    onQuickDismissLimit,
  });
  useLayoutEffect(() => {
    props.current = {
      mode,
      config,
      view,
      readMode,
      fullscreen,
      errorVisible,
      writingActive,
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
    pending: null as DotReaction | null,
    bubbleAt: 0,
    sleeping: false,
    key: 0,
  });
  const timers = useRef({ bubble: 0, leave: 0, linger: 0 });

  const context = useCallback((): DotContext => {
    const p = props.current;
    const s = session.current;
    return {
      mode: p.mode,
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
    };
  }, []);

  // Reaktionen auf der Startseite dürfen in eine ruhige Pose übergehen.
  const mayStay = useCallback(() => {
    const ctx = context();
    return props.current.view === 'start' && withHints(effectiveMode(ctx)) && busyReasons(ctx).length === 0;
  }, [context]);

  const clearTimers = () => {
    window.clearTimeout(timers.current.bubble);
    window.clearTimeout(timers.current.leave);
    window.clearTimeout(timers.current.linger);
  };

  useLayoutEffect(() => {
    clearTimers();
    session.current.pending = null;
    session.current.sleeping = false;
  }, [projectEpoch]);

  // Dot verabschiedet sich (Animation «verschwinden», dann ausblenden)
  const leave = useCallback(() => {
    clearTimers();
    const cur = shownRef.current;
    if (!cur.visible) return;
    const key = ++session.current.key;
    setShown({
      ...cur,
      message: null,
      sequence: [{ animation: 'verschwinden', target: cur.expression }],
      sequenceKey: key,
    });
    timers.current.leave = window.setTimeout(() => setShown(HIDDEN), LEAVE_MS + 50);
  }, []);

  // Nach Sprechblase/Animation: bleiben oder gehen?
  const settle = useCallback(
    (thenHide: boolean | undefined, delay: number) => {
      window.clearTimeout(timers.current.linger);
      timers.current.linger = window.setTimeout(() => {
        if (thenHide || !mayStay()) leave();
        else setShown((cur) => ({ ...cur, message: null, category: null, reaction: null }));
      }, delay);
    },
    [leave, mayStay],
  );

  const hideBubble = useCallback(() => {
    window.clearTimeout(timers.current.bubble);
    const r = shownRef.current.reaction;
    setShown((cur) => ({ ...cur, message: null }));
    settle(r?.thenHide, 1200);
  }, [settle]);

  // Reaktion anzeigen
  const present = useCallback(
    (reaction: DotReaction) => {
      clearTimers();
      const s = session.current;
      s.lastShown[reaction.id] = Date.now();
      if (reaction.category === 'hinweis') {
        s.hintsShown++;
        s.lastHintAt = s.lastShown[reaction.id];
      }
      s.sleeping = reaction.id === 'leerlauf';

      const cur = shownRef.current;
      const items: DotSequenceItem[] = [];
      const anim: DotAnimation | undefined = reaction.animation;
      // War Dot unsichtbar, kommt er zuerst herein (ausser die Animation tut das selbst).
      if (!cur.visible && anim !== 'erscheinen') items.push({ animation: 'erscheinen', target: 'neutral' });
      if (anim) items.push({ animation: anim, target: reaction.expression });
      else items.push({ animation: 'erscheinen', target: reaction.expression });

      setShown({
        visible: true,
        expression: reaction.expression,
        sequence: items,
        sequenceKey: ++s.key,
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
        const d = bubbleDuration(reaction);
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
        session.current.pending = null;
        present(decision.reaction);
      } else if (decision.kind === 'defer') {
        session.current.pending = decision.reaction; // neuester Meilenstein gewinnt
      }
      return decision.kind === 'show';
    },
    [context, present],
  );

  // Schliessen-Knopf / Esc: schnelles Wegklicken zählt mit
  const dismiss = useCallback(() => {
    const s = session.current;
    if (shownRef.current.message && Date.now() - s.bubbleAt < QUICK_DISMISS_MS) {
      s.quickDismissals++;
      if (s.quickDismissals === DOT_QUICK_DISMISS_LIMIT) {
        setQuiet(true);
        props.current.onQuickDismissLimit?.();
      }
    }
    hideBubble();
  }, [hideBubble]);

  // Tipps beim Klick: der Reihe nach
  const tipIndex = useRef(0);
  const clickDot = useCallback(() => {
    emit({ type: 'dot-angeklickt', tipIndex: tipIndex.current++ });
  }, [emit]);

  // Sobald die Person weiter schreibt, verschwindet auch eine gerade sichtbare Antwort.
  useEffect(() => {
    let resume = 0;
    const onKey = (e: Event) => {
      if (!isEditable(e.target) || document.getElementById('wizard-title')) return;
      session.current.lastTypingAt = Date.now();
      setTyping(true);
      window.clearTimeout(resume);
      resume = window.setTimeout(() => setTyping(false), DOT_TYPING_QUIET_MS);
      const cur = shownRef.current;
      if (cur.visible) leave();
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

  // Leerlauf: ohne Eingabe einschlafen (nur wenn Dot ohnehin sitzt), bei Eingabe aufwachen
  useEffect(() => {
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const cur = shownRef.current;
        if (cur.visible && !cur.message && mayStay()) emit({ type: 'leerlauf' });
      }, idleMs);
    };
    const onActivity = () => {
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
  }, [emit, idleMs, mayStay]);

  // Zurückgestellte Meilensteine nachholen, sobald es wieder ruhig ist
  useEffect(() => {
    const t = window.setInterval(() => {
      const pending = session.current.pending;
      if (!pending) return;
      const decision = decideDot(pending, context());
      if (decision.kind === 'show') {
        session.current.pending = null;
        present(pending);
      } else if (decision.kind === 'skip') {
        session.current.pending = null;
      }
    }, RETRY_MS);
    return () => window.clearInterval(t);
  }, [context, present]);

  // Sobald etwas Störendes beginnt (Lesemodus, Vollbild, Fehler, Schreibzeit)
  // oder die Startansicht verlassen wird: Dot geht, ausser er antwortet gerade.
  useEffect(() => {
    const cur = shownRef.current;
    if (!cur.visible) return;
    if (mode === 'aus' || (cur.category === 'schreibzeit' && !writingActive)) return leave();
    if (
      mode === 'meilensteine' &&
      (!cur.category || cur.category === 'hinweis' || cur.category === 'stimmung')
    )
      return leave();
    const disturbing = readMode || fullscreen || errorVisible;
    const keep =
      cur.category === 'antwort' || cur.category === 'schreibzeit' || cur.category === 'meilenstein';
    if (disturbing && !(keep && !errorVisible)) return leave();
    if (writingActive && cur.category !== 'schreibzeit') return leave();
    // Hinweise der Startseite dürfen nach der Navigation keine Listen überdecken.
    if (view !== 'start' && !keep) leave();
  }, [mode, view, readMode, fullscreen, errorVisible, writingActive, leave]);

  // Erst nach kurzem Verweilen in einer Übersicht. Die normalen Ruhephasen
  // und das Hinweislimit werden beim Auslösen nochmals in decideDot geprüft.
  useEffect(() => {
    if (mode !== 'lebendig' || view === 'start' || view === 'other') return;
    const timer = window.setTimeout(() => {
      if (!shownRef.current.visible) emit({ type: 'uebersicht', view });
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [view, mode, emit]);

  // Aufräumen
  useEffect(() => () => clearTimers(), []);

  const api = useMemo<DotApi>(() => ({ emit, mode }), [emit, mode]);

  // Die ruhige Figur braucht keine künstlich erzeugten Ereignisse. Auch
  // nach Dialogen und der Tipp-Pause kehrt sie ohne neue Sprechblase zurück.
  const clear = !hidden && !errorVisible && !readMode && !fullscreen;
  const ask = clear && !typing && !writingActive ? onChoose : undefined;
  const lively = mode === 'lebendig' && !quiet;
  const companion = lively && view !== 'other' && !typing && !writingActive;
  const visible = clear && mode !== 'aus' && (shown.visible || companion);
  return (
    <DotApiContext.Provider value={api}>
      {children}
      {ask && <DotChoice mode={mode} choose={ask} />}
      {!ask && visible && (
        <div className="lj-dot-dock" data-testid="dot-dock">
          {shown.message && (
            <div
              role="status"
              className="lj-dot-bubble flex items-start gap-2 rounded-md border border-border-strong bg-surface px-3 py-2 text-sm text-ink shadow-xl"
              onKeyDown={(e) => {
                if (e.key === 'Escape') dismiss();
              }}
            >
              <p className="min-w-0 flex-1">{shown.message}</p>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Hinweis von Dot schliessen"
                title="Schliessen"
                className="-mr-1 shrink-0 rounded-sm p-0.5 text-ink-muted hover:bg-hover hover:text-ink"
              >
                <X aria-hidden="true" size={14} />
              </button>
            </div>
          )}
          <button
            type="button"
            className="lj-dot-button"
            onClick={clickDot}
            aria-label="Dot: Tipp anzeigen"
            title="Dot"
            data-testid="dot-button"
          >
            <Dot
              key={shown.visible ? 'reaction' : 'companion'}
              expression={shown.expression}
              sequence={shown.sequence}
              sequenceKey={shown.sequenceKey}
              className={lively && shown.expression !== 'schlafend' ? 'lj-dot--cmy' : ''}
              size={lively ? 100 : size}
            />
          </button>
        </div>
      )}
    </DotApiContext.Provider>
  );
}
