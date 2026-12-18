// Spielt Posen und Animationen auf einem Dot-SVG ab (ohne React).
//
// Der Player kennt nur das SVG mit den data-part-Bauteilen (dotInnerMarkup).
// Für jeden Schritt setzt er die Übergangsdauer (CSS-Variable --dot-t) und die
// neuen transform/opacity-Werte; den Rest erledigt der Browser (dot.css).
//
// Bewusst ohne React, damit dieselbe Logik in der App (Dot.tsx) und in der
// Vorschau-Seite (scripts/render-dot.mjs) läuft.
import { dotSequence, DOT_CHANGE_MS, DOT_EASE, type DotAnimation } from './dot-animations';
import { DOT_POSES, dotPartStyles, patchPose, type DotExpression, type DotPose } from './dot-rig';

export type DotPlayerOptions = {
  initial: DotExpression;
  /** Prüft «Bewegung reduzieren» (Windows-Einstellung). Standard: prefers-reduced-motion. */
  reducedMotion?: () => boolean;
  /** Im Leerlauf ab und zu blinzeln (Standard: ja) */
  idleBlink?: boolean;
  /** Im Leerlauf mit Gesichtszügen spielen (Umschauen, Doppelblinzeln, Zwinkern, Gähnen) */
  idleMimic?: boolean;
  /** Zufallszahl 0…1 (für Tests ersetzbar) */
  random?: () => number;
};

export type DotPlayer = {
  /** Aktueller Ausdruck (Ende der letzten Animation) */
  readonly expression: DotExpression;
  /** Ausdruck, in dem eine laufende Animation enden wird (sonst = expression) */
  readonly target: DotExpression;
  /** Ist Dot gerade unsichtbar (nach «verschwinden»)? */
  readonly hidden: boolean;
  /** Weich in einen Ausdruck wechseln */
  setExpression(expression: DotExpression, ms?: number): void;
  /** Animation abspielen; endet im Zielausdruck. Bricht eine laufende ab. */
  play(animation: DotAnimation, target?: DotExpression): Promise<void>;
  /** Leerlauf-Optionen (Blinzeln / Mimik) live anpassen */
  setIdleOptions(opts: { idleBlink?: boolean; idleMimic?: boolean }): void;
  /** Blickrichtung setzen (normalisiert -1…1 je Achse); (0, 0) blickt geradeaus */
  setGaze(nx: number, ny: number): void;
  /** Laufende Animation und Schleifen anhalten (Pose bleibt stehen) */
  stop(): void;
  /** Aufräumen (Zeitgeber, Schleifen) */
  destroy(): void;
};

const BLINK_MIN_MS = 4000;
const BLINK_MAX_MS = 7000;
const MIMIC_MIN_MS = 5500;
const MIMIC_MAX_MS = 10500;
// Kurze Gesten kehren in ihre Ausgangspose zurück. Als Ausgang gilt immer der
// Zielausdruck: Sonst bliebe Dot nach einer unterbrochenen Animation in einer
// Zwischenpose (z. B. mit halb geschlossenen Lidern) stehen.
const GESTURES: ReadonlySet<DotAnimation> = new Set([
  'blinzeln',
  'doppelblinzeln',
  'umschauen-links',
  'umschauen-rechts',
  'zwinkern-kurz',
  'gaehnen',
]);
const IDLE_MIMICS: readonly DotAnimation[] = [
  'umschauen-links',
  'umschauen-rechts',
  'doppelblinzeln',
  'zwinkern-kurz',
  'umschauen-links',
  'umschauen-rechts',
  'gaehnen',
];

export function createDotPlayer(svg: SVGSVGElement, options: DotPlayerOptions): DotPlayer {
  const reducedMotion =
    options.reducedMotion ??
    (() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const random = options.random ?? Math.random;

  // Alle Bauteile einmal nachschlagen
  const parts = new Map<string, SVGElement>();
  svg.querySelectorAll<SVGElement>('[data-part]').forEach((el) => {
    const name = el.dataset['part'];
    if (name) parts.set(name, el);
  });

  let expression: DotExpression = options.initial;
  let target: DotExpression = expression;
  let current: DotPose = DOT_POSES[expression];
  let hidden = false;
  let run = 0; // Zähler: jede neue Animation macht laufende ungültig
  let busy = false; // läuft gerade eine Animation (dann nicht blinzeln)
  let idleBlinkEnabled = options.idleBlink !== false;
  let idleMimicEnabled = options.idleMimic === true;
  let gazeX = 0;
  let gazeY = 0;
  let blinkTimer: ReturnType<typeof setTimeout> | undefined;
  let mimicTimer: ReturnType<typeof setTimeout> | undefined;
  let lastMimic: DotAnimation | null = null;
  let destroyed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  // Augen offen? Nur dann blinzeln oder dem Cursor folgen (bei geschlossenen Augen sähe man nichts).
  function eyesOpen(p: DotPose) {
    return p.eyes.every((e) => e.closed < 0.5 && e.lid < 0.6) && p.figure.s > 0.5;
  }

  function withGaze(pose: DotPose): DotPose {
    if ((gazeX === 0 && gazeY === 0) || !eyesOpen(pose) || pose.extras.zzz > 0) return pose;
    const ex = gazeX * 2.2;
    const ey = gazeY * 1.8;
    const px = gazeX * 4.0;
    const py = gazeY * 4.2;
    return patchPose(pose, {
      eyes: [
        {
          x: pose.eyes[0].x + ex,
          y: pose.eyes[0].y + ey,
          px: pose.eyes[0].px + px,
          py: pose.eyes[0].py + py,
        },
        {
          x: pose.eyes[1].x + ex,
          y: pose.eyes[1].y + ey,
          px: pose.eyes[1].px + px,
          py: pose.eyes[1].py + py,
        },
      ],
    });
  }

  // Pose anwenden: Dauer setzen, dann die Werte. Der Browser nimmt für den
  // Übergang die Dauer, die beim Ändern des Werts gilt – darum zuerst --dot-t.
  function apply(pose: DotPose, ms: number, ease: string = DOT_EASE.out, includeGaze = true) {
    const instant = ms <= 0 || reducedMotion();
    svg.style.setProperty('--dot-t', `${instant ? 0 : ms}ms`);
    svg.style.setProperty('--dot-ease', ease);
    const visual = includeGaze ? withGaze(pose) : pose;
    const styles = dotPartStyles(visual);
    for (const [name, style] of Object.entries(styles)) {
      const el = parts.get(name);
      if (!el) continue;
      if (style.transform !== undefined) el.style.transform = style.transform;
      if (style.opacity !== undefined) el.style.opacity = String(style.opacity);
    }
    current = pose;
    // Sofort-Schritt (z. B. Start von «erscheinen» bei Grösse 0): Stil jetzt
    // berechnen lassen. Sonst sieht der Browser nur den nächsten Wert im selben
    // Frame, und der Übergang dorthin fällt aus.
    if (instant) void svg.getBoundingClientRect();
  }

  function applyGazeOnly(ms = 95) {
    if (busy || hidden || reducedMotion() || !eyesOpen(current)) return;
    svg.style.setProperty('--dot-t', `${ms}ms`);
    svg.style.setProperty('--dot-ease', DOT_EASE.out);
    const styles = dotPartStyles(withGaze(current));
    for (const name of ['eye-l', 'eye-r', 'eye-l-pupil', 'eye-r-pupil'] as const) {
      const el = parts.get(name);
      const style = styles[name];
      if (el && style?.transform !== undefined) el.style.transform = style.transform;
    }
  }

  function wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      if (ms <= 0) return resolve();
      const t = setTimeout(() => {
        timers.delete(t);
        resolve();
      }, ms);
      timers.add(t);
    });
  }

  function setLoop(loop: 'atmen' | null) {
    svg.classList.toggle('lj-dot--atmen', loop === 'atmen');
  }

  // Das Leerlauf-Farbspiel und die Posen bewegen dieselben drei SVG-Kreise.
  // CSS-Keyframes würden die Transformationen der Rosette sonst überstimmen.
  function idleInk(enabled: boolean) {
    svg.style.setProperty('--dot-idle-ink', enabled ? 'lj-dot-cmy' : 'none');
  }

  function scheduleBlink() {
    clearTimeout(blinkTimer);
    if (!idleBlinkEnabled || destroyed) return;
    const delay = BLINK_MIN_MS + random() * (BLINK_MAX_MS - BLINK_MIN_MS);
    blinkTimer = setTimeout(() => void blinkNow(), delay);
  }

  async function blinkNow() {
    if (destroyed) return;
    if (idleBlinkEnabled && !busy && !hidden && !reducedMotion() && eyesOpen(current)) {
      const token = run;
      const base = current;
      const seq = dotSequence('blinzeln', expression, base);
      for (const step of seq.steps) {
        if (token !== run) break; // eine echte Animation hat übernommen
        apply(step.pose, step.ms, step.ease);
        await wait(step.ms);
      }
    }
    scheduleBlink();
  }

  function scheduleMimic() {
    clearTimeout(mimicTimer);
    if (!idleMimicEnabled || destroyed) return;
    const delay = MIMIC_MIN_MS + random() * (MIMIC_MAX_MS - MIMIC_MIN_MS);
    mimicTimer = setTimeout(() => void mimicNow(), delay);
  }

  async function mimicNow() {
    if (destroyed) return;
    if (idleMimicEnabled && !busy && !hidden && !reducedMotion() && eyesOpen(current)) {
      const choices = IDLE_MIMICS.filter((m) => m !== lastMimic);
      const pick = choices[Math.floor(random() * choices.length)] ?? 'doppelblinzeln';
      lastMimic = pick;
      const token = run;
      const base = current;
      busy = true;
      try {
        const seq = dotSequence(pick, expression, base);
        const keepGaze = pick !== 'umschauen-links' && pick !== 'umschauen-rechts';
        for (const step of seq.steps) {
          if (token !== run || destroyed) break;
          apply(step.pose, step.ms, step.ease, keepGaze);
          await wait(step.ms + (step.hold ?? 0));
        }
        if (token === run && !destroyed && !keepGaze) apply(base, 180, DOT_EASE.out, true);
      } finally {
        if (token === run) busy = false;
      }
    }
    scheduleMimic();
  }

  const player: DotPlayer = {
    get expression() {
      return expression;
    },
    get target() {
      return target;
    },
    get hidden() {
      return hidden;
    },

    setExpression(next, ms = DOT_CHANGE_MS) {
      run++;
      busy = false;
      idleInk(true);
      setLoop(null);
      expression = next;
      target = next;
      hidden = false;
      apply(DOT_POSES[next], ms, DOT_EASE.out);
    },

    async play(animation, goal = expression) {
      const token = ++run;
      busy = true;
      setLoop(null);
      // Aus dem unsichtbaren Zustand kommt nur «erscheinen» sinnvoll heraus.
      const base = GESTURES.has(animation) ? DOT_POSES[goal] : current;
      const from =
        hidden && animation !== 'erscheinen' && !GESTURES.has(animation)
          ? patchPose(base, { figure: { s: 0 } })
          : base;
      const seq = dotSequence(animation, goal, from);
      target = seq.end;
      idleInk(
        GESTURES.has(animation) ||
          !seq.steps.some(({ pose }) => pose.ink.c.o || pose.ink.m.o || pose.ink.y.o),
      );

      if (reducedMotion()) {
        // Ohne Bewegung: direkt in den Endzustand (keine Schleife).
        const last = seq.steps[seq.steps.length - 1]?.pose ?? DOT_POSES[seq.end];
        apply(seq.hidden ? patchPose(last, { figure: { s: 0 } }) : DOT_POSES[seq.end], 0);
      } else {
        hidden = false;
        for (const step of seq.steps) {
          if (token !== run || destroyed) return; // abgelöst: nichts mehr tun
          apply(step.pose, step.ms, step.ease);
          await wait(step.ms + (step.hold ?? 0));
        }
        if (token !== run || destroyed) return;
        if (seq.loop) setLoop(seq.loop);
      }
      expression = seq.end;
      idleInk(true);
      hidden = seq.hidden === true;
      busy = false;
      // Blick nachführen, falls sich der Zeiger während der Animation bewegt hat
      if (!hidden && (gazeX !== 0 || gazeY !== 0)) applyGazeOnly();
    },

    setIdleOptions(opts) {
      if (opts.idleBlink !== undefined && opts.idleBlink !== idleBlinkEnabled) {
        idleBlinkEnabled = opts.idleBlink;
        scheduleBlink();
      }
      if (opts.idleMimic !== undefined && opts.idleMimic !== idleMimicEnabled) {
        idleMimicEnabled = opts.idleMimic;
        scheduleMimic();
      }
    },

    setGaze(nx, ny) {
      const clampedX = Math.max(-1, Math.min(1, Number.isFinite(nx) ? nx : 0));
      const clampedY = Math.max(-1, Math.min(1, Number.isFinite(ny) ? ny : 0));
      if (Math.abs(clampedX - gazeX) < 0.01 && Math.abs(clampedY - gazeY) < 0.01) return;
      gazeX = clampedX;
      gazeY = clampedY;
      applyGazeOnly();
    },

    stop() {
      run++;
      idleInk(true);
      busy = false;
      setLoop(null);
    },

    destroy() {
      destroyed = true;
      idleInk(true);
      run++;
      clearTimeout(blinkTimer);
      clearTimeout(mimicTimer);
      for (const t of timers) clearTimeout(t);
      timers.clear();
      setLoop(null);
    },
  };

  // Startzustand ohne Übergang, dann Blinzeln und optionales Mimik-Spiel planen
  apply(current, 0);
  scheduleBlink();
  scheduleMimic();
  return player;
}
