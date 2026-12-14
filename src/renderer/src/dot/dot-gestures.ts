// Erkennt spielerische Maus-Gesten rund um Dot (Tamagotchi-Emotes):
// - «tickle» (Kitzeln): schnelles Hin- und Herfahren direkt über Dot
// - «dizzy»  (Schwindlig): zügiges Kreisen um Dot (~2 volle Runden)

export type DotGesture = 'tickle' | 'dizzy';

export type DotBox = {
  cx: number;
  cy: number;
  radius: number;
};

const TICKLE_WINDOW_MS = 1200;
const TICKLE_FLIPS_REQUIRED = 4;
const TICKLE_MIN_DELTA_PX = 6;
const TICKLE_COOLDOWN_MS = 4000;

const DIZZY_WINDOW_MS = 1900;
const DIZZY_ANGLE_REQUIRED = Math.PI * 4.2; // ~2.1 volle Runden
const DIZZY_MIN_RADIUS_PX = 16;
const DIZZY_MAX_RADIUS_PX = 240;
const DIZZY_COOLDOWN_MS = 4500;

function wrapAngle(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export type GestureDetector = {
  /** Mauspunkt melden; liefert eine erkannte Geste zurück oder null */
  feed(x: number, y: number, box: DotBox, now: number): DotGesture | null;
  reset(): void;
};

export function createGestureDetector(): GestureDetector {
  // Kitzeln: Richtungswechsel über Dot
  let lastInside: { x: number; y: number } | null = null;
  let lastDirX = 0;
  let lastDirY = 0;
  let flipTimes: number[] = [];
  let lastTickleAt = -Infinity;

  // Schwindlig: akkumulierte Winkeländerungen um Dots Mittelpunkt
  let lastAngle: number | null = null;
  let lastAngleAt = 0;
  let angleSamples: { t: number; da: number }[] = [];
  let lastDizzyAt = -Infinity;

  function resetTickle() {
    lastInside = null;
    lastDirX = 0;
    lastDirY = 0;
    flipTimes = [];
  }

  function resetDizzy() {
    lastAngle = null;
    lastAngleAt = 0;
    angleSamples = [];
  }

  return {
    feed(x, y, box, now) {
      const dx = x - box.cx;
      const dy = y - box.cy;
      const dist = Math.hypot(dx, dy);

      // 1. Kitzeln prüfen (innerhalb von Dot + kleine Toleranz)
      const hitRadius = Math.max(24, box.radius + 10);
      if (dist <= hitRadius) {
        if (lastInside) {
          const stepX = x - lastInside.x;
          const stepY = y - lastInside.y;
          let flipped = false;
          if (Math.abs(stepX) >= TICKLE_MIN_DELTA_PX) {
            const dir = Math.sign(stepX);
            if (lastDirX !== 0 && dir !== lastDirX) flipped = true;
            lastDirX = dir;
            lastInside = { x, y };
          }
          if (Math.abs(stepY) >= TICKLE_MIN_DELTA_PX) {
            const dir = Math.sign(stepY);
            if (lastDirY !== 0 && dir !== lastDirY) flipped = true;
            lastDirY = dir;
            lastInside = { x, y };
          }
          if (flipped) {
            flipTimes.push(now);
            flipTimes = flipTimes.filter((t) => now - t <= TICKLE_WINDOW_MS);
            if (flipTimes.length >= TICKLE_FLIPS_REQUIRED && now - lastTickleAt >= TICKLE_COOLDOWN_MS) {
              lastTickleAt = now;
              resetTickle();
              resetDizzy();
              return 'tickle';
            }
          }
        } else {
          lastInside = { x, y };
        }
      } else {
        resetTickle();
      }

      // 2. Schwindlig-Kreisen prüfen (im Ring rund um Dot)
      if (dist >= DIZZY_MIN_RADIUS_PX && dist <= DIZZY_MAX_RADIUS_PX) {
        const angle = Math.atan2(dy, dx);
        if (lastAngle !== null && now - lastAngleAt <= 450) {
          const da = wrapAngle(angle - lastAngle);
          if (Math.abs(da) > 0.02 && Math.abs(da) < Math.PI * 0.85) {
            angleSamples.push({ t: now, da });
            angleSamples = angleSamples.filter((s) => now - s.t <= DIZZY_WINDOW_MS);
            const total = angleSamples.reduce((sum, s) => sum + s.da, 0);
            if (Math.abs(total) >= DIZZY_ANGLE_REQUIRED && now - lastDizzyAt >= DIZZY_COOLDOWN_MS) {
              lastDizzyAt = now;
              resetDizzy();
              resetTickle();
              return 'dizzy';
            }
          }
        } else if (now - lastAngleAt > 450) {
          angleSamples = [];
        }
        lastAngle = angle;
        lastAngleAt = now;
      } else {
        resetDizzy();
      }

      return null;
    },

    reset() {
      resetTickle();
      resetDizzy();
    },
  };
}

/** Beobachtet Maus-Gesten (Kitzeln & Kreisen) rund um ein Ziel-Element. */
export function observeDotGestures(
  target: HTMLElement,
  onGesture: (gesture: DotGesture) => void,
): () => void {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return () => undefined;

  const detector = createGestureDetector();

  function onPointerMove(e: PointerEvent) {
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const box: DotBox = {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      // Der schwarze Körper von Dot nimmt 60 % der SVG-Box ein
      radius: Math.min(rect.width, rect.height) * 0.35,
    };
    const gesture = detector.feed(e.clientX, e.clientY, box, Date.now());
    if (gesture) onGesture(gesture);
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  return () => {
    window.removeEventListener('pointermove', onPointerMove);
    detector.reset();
  };
}
