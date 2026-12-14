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
  /** Zufallszahl 0…1 (für Tests ersetzbar) */
  random?: () => number;
};

export type DotPlayer = {
  /** Aktueller Ausdruck (Ende der letzten Animation) */
  readonly expression: DotExpression;
  /** Ist Dot gerade unsichtbar (nach «verschwinden»)? */
  readonly hidden: boolean;
  /** Weich in einen Ausdruck wechseln */
  setExpression(expression: DotExpression, ms?: number): void;
  /** Animation abspielen; endet im Zielausdruck. Bricht eine laufende ab. */
  play(animation: DotAnimation, target?: DotExpression): Promise<void>;
  /** Laufende Animation und Schleifen anhalten (Pose bleibt stehen) */
  stop(): void;
  /** Aufräumen (Zeitgeber, Schleifen) */
  destroy(): void;
};

const BLINK_MIN_MS = 4000;
const BLINK_MAX_MS = 7000;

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
  let current: DotPose = DOT_POSES[expression];
  let hidden = false;
  let run = 0; // Zähler: jede neue Animation macht laufende ungültig
  let busy = false; // läuft gerade eine Animation (dann nicht blinzeln)
  let blinkTimer: ReturnType<typeof setTimeout> | undefined;
  let destroyed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  // Pose anwenden: Dauer setzen, dann die Werte. Der Browser nimmt für den
  // Übergang die Dauer, die beim Ändern des Werts gilt – darum zuerst --dot-t.
  function apply(pose: DotPose, ms: number, ease: string = DOT_EASE.out) {
    const instant = ms <= 0 || reducedMotion();
    svg.style.setProperty('--dot-t', `${instant ? 0 : ms}ms`);
    svg.style.setProperty('--dot-ease', ease);
    const styles = dotPartStyles(pose);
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

  // Augen offen? Nur dann blinzeln (bei geschlossenen Augen sähe man nichts).
  function eyesOpen(p: DotPose) {
    return p.eyes.every((e) => e.closed < 0.5 && e.lid < 0.6) && p.figure.s > 0.5;
  }

  function scheduleBlink() {
    if (options.idleBlink === false || destroyed) return;
    clearTimeout(blinkTimer);
    const delay = BLINK_MIN_MS + random() * (BLINK_MAX_MS - BLINK_MIN_MS);
    blinkTimer = setTimeout(() => void blinkNow(), delay);
  }

  async function blinkNow() {
    if (destroyed) return;
    if (!busy && !hidden && !reducedMotion() && eyesOpen(current)) {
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

  const player: DotPlayer = {
    get expression() {
      return expression;
    },
    get hidden() {
      return hidden;
    },

    setExpression(next, ms = DOT_CHANGE_MS) {
      run++;
      busy = false;
      setLoop(null);
      expression = next;
      hidden = false;
      apply(DOT_POSES[next], ms, DOT_EASE.out);
    },

    async play(animation, target = expression) {
      const token = ++run;
      busy = true;
      setLoop(null);
      // Aus dem unsichtbaren Zustand kommt nur «erscheinen» sinnvoll heraus.
      const from = hidden && animation !== 'erscheinen' ? patchPose(current, { figure: { s: 0 } }) : current;
      const seq = dotSequence(animation, target, from);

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
      hidden = seq.hidden === true;
      busy = false;
    },

    stop() {
      run++;
      busy = false;
      setLoop(null);
    },

    destroy() {
      destroyed = true;
      run++;
      clearTimeout(blinkTimer);
      for (const t of timers) clearTimeout(t);
      timers.clear();
      setLoop(null);
    },
  };

  // Startzustand ohne Übergang, dann Blinzeln planen
  apply(current, 0);
  scheduleBlink();
  return player;
}
