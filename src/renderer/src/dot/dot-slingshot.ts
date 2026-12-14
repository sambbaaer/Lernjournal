// Steinschleuder-Physik für Dot: Aufziehen, Abschuss, Abprallen an allen
// vier Fensterkanten und sanfte Rückkehr an die Ausgangsstelle.
//
// Alle Berechnungen sind reine Funktionen (ohne DOM/React) und damit direkt
// unit-testbar. Koordinaten (x, y) sind Verschiebungen relativ zu Dots
// Ausgangs-Mittelpunkt (anchorX, anchorY) im Viewport.

export const SLINGSHOT_DRAG_THRESHOLD_PX = 8;
export const SLINGSHOT_MIN_LAUNCH_PULL_PX = 18;
export const SLINGSHOT_MAX_PULL_PX = 135;
export const SLINGSHOT_LAUNCH_SPEED = 17.5;
export const SLINGSHOT_GRAVITY = 960; // px/s²
export const SLINGSHOT_RESTITUTION = 0.82;
export const SLINGSHOT_MAX_FLIGHT_MS = 3600;
export const SLINGSHOT_RETURN_MS = 580;

export type SlingshotWall = 'left' | 'right' | 'top' | 'bottom';

export type SlingshotPull = {
  /** Verschiebung in px relativ zur Ausgangsstelle */
  x: number;
  y: number;
  /** Tatsächliche Zugweite in px (0..maxPull) */
  distance: number;
  /** Normierte Spannung (0..1) */
  ratio: number;
};

export type SlingshotBounds = {
  /** Mittelpunkt von Dot in Ruhestellung (Viewport-Koordinaten) */
  anchorX: number;
  anchorY: number;
  /** Erlaubter Bereich für Dots Mittelpunkt im Viewport */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

export type SlingshotBody = {
  /** Verschiebung relativ zu (anchorX, anchorY) in px */
  x: number;
  y: number;
  /** Geschwindigkeit in px/s */
  vx: number;
  vy: number;
  /** Drehung in Grad */
  angle: number;
  /** Drehgeschwindigkeit in Grad/s */
  angularVelocity: number;
  /** Bisherige Wand- und Bodenabpraller */
  bounces: number;
  /** Vergangene Flugzeit in ms */
  elapsedMs: number;
  /** Kurzlebiger Squash-Effekt nach einem Wandtreffer (0..1) */
  squash: number;
  squashWall: SlingshotWall | null;
};

export type SlingshotStepResult = {
  body: SlingshotBody;
  hitWall: SlingshotWall | null;
  done: boolean;
};

export type TrajectoryDot = {
  x: number;
  y: number;
  opacity: number;
  radius: number;
};

/**
 * Begrenzt den Zugvektor elastisch auf maxPull: Bis 65 % linear, danach
 * spürbar strafferes Gummiband bis zum Maximum.
 */
export function clampPullVector(
  rawDx: number,
  rawDy: number,
  maxPull: number = SLINGSHOT_MAX_PULL_PX,
): SlingshotPull {
  const rawDist = Math.hypot(rawDx, rawDy);
  if (rawDist <= 0.001 || maxPull <= 0) {
    return { x: 0, y: 0, distance: 0, ratio: 0 };
  }
  const linearEnd = maxPull * 0.65;
  let dist: number;
  if (rawDist <= linearEnd) {
    dist = rawDist;
  } else {
    const extra = rawDist - linearEnd;
    const headroom = maxPull - linearEnd;
    // Sanfte hyperbolische Sättigung – fühlt sich wie echtes Gummi an
    dist = linearEnd + headroom * (extra / (extra + headroom * 1.15));
  }
  dist = Math.min(dist, maxPull);
  const scale = dist / rawDist;
  return {
    x: rawDx * scale,
    y: rawDy * scale,
    distance: dist,
    ratio: Math.min(1, dist / maxPull),
  };
}

/** Abschussgeschwindigkeit entgegengesetzt zur Zugrichtung (px/s). */
export function computeLaunchVelocity(
  pull: SlingshotPull,
  speedMultiplier: number = SLINGSHOT_LAUNCH_SPEED,
): { vx: number; vy: number } {
  const boost = 1 + 0.25 * pull.ratio;
  return {
    vx: -pull.x * speedMultiplier * boost,
    vy: -pull.y * speedMultiplier * boost,
  };
}

/** Berechnet die Bewegungs-Grenzen im Viewport für einen Dot mit gegebenem Radius. */
export function viewportSlingshotBounds(
  anchorX: number,
  anchorY: number,
  radius: number,
  viewportWidth: number,
  viewportHeight: number,
  padding = 10,
): SlingshotBounds {
  const margin = Math.max(12, radius + padding);
  const maxX = Math.max(margin, viewportWidth - margin);
  const maxY = Math.max(margin, viewportHeight - margin);
  return {
    anchorX,
    anchorY,
    minX: Math.min(margin, maxX),
    maxX,
    minY: Math.min(margin, maxY),
    maxY,
  };
}

/** Erzeugt den Startkörper direkt beim Loslassen der Steinschleuder. */
export function createSlingshotBody(pull: SlingshotPull): SlingshotBody {
  const { vx, vy } = computeLaunchVelocity(pull);
  return {
    x: pull.x,
    y: pull.y,
    vx,
    vy,
    angle: 0,
    angularVelocity: clampNumber(vx * 0.22, -480, 480),
    bounces: 0,
    elapsedMs: 0,
    squash: 0,
    squashWall: null,
  };
}

/**
 * Ein Physik-Schritt (dtSeconds typisch 1/60 s, intern auf <= 0.04 s gekappt).
 * Prüft alle 4 Fensterkanten, zählt Abpraller und meldet, wann Dot zur Ruhe kommt.
 */
export function stepSlingshotBody(
  prev: SlingshotBody,
  bounds: SlingshotBounds,
  dtSeconds: number,
): SlingshotStepResult {
  const dt = clampNumber(dtSeconds, 0.001, 0.04);
  const elapsedMs = prev.elapsedMs + dt * 1000;

  // Luftwiderstand pro Zeitschritt (framerate-unabhängig)
  const airDamp = Math.pow(0.994, dt * 60);
  let vx = prev.vx * airDamp;
  let vy = prev.vy * airDamp + SLINGSHOT_GRAVITY * dt;

  let x = prev.x + vx * dt;
  let y = prev.y + vy * dt;

  let bounces = prev.bounces;
  let hitWall: SlingshotWall | null = null;
  let angularVelocity = prev.angularVelocity * Math.pow(0.988, dt * 60);
  let squash = Math.max(0, prev.squash - dt * 6.5);
  let squashWall = squash > 0.02 ? prev.squashWall : null;

  const relMinX = bounds.minX - bounds.anchorX;
  const relMaxX = bounds.maxX - bounds.anchorX;
  const relMinY = bounds.minY - bounds.anchorY;
  const relMaxY = bounds.maxY - bounds.anchorY;

  const impactThreshold = 90;

  if (x < relMinX) {
    x = relMinX;
    if (Math.abs(vx) >= impactThreshold) {
      bounces++;
      hitWall = 'left';
      squash = Math.min(1, Math.abs(vx) / 950);
      squashWall = 'left';
      angularVelocity = clampNumber(-vy * 0.45, -720, 720);
    }
    vx = Math.abs(vx) * SLINGSHOT_RESTITUTION;
  } else if (x > relMaxX) {
    x = relMaxX;
    if (Math.abs(vx) >= impactThreshold) {
      bounces++;
      hitWall = 'right';
      squash = Math.min(1, Math.abs(vx) / 950);
      squashWall = 'right';
      angularVelocity = clampNumber(vy * 0.45, -720, 720);
    }
    vx = -Math.abs(vx) * SLINGSHOT_RESTITUTION;
  }

  if (y < relMinY) {
    y = relMinY;
    if (Math.abs(vy) >= impactThreshold) {
      bounces++;
      hitWall = 'top';
      squash = Math.min(1, Math.abs(vy) / 950);
      squashWall = 'top';
      angularVelocity = clampNumber(vx * 0.45, -720, 720);
    }
    vy = Math.abs(vy) * SLINGSHOT_RESTITUTION;
  } else if (y > relMaxY) {
    y = relMaxY;
    const impactSpeed = Math.abs(vy);
    if (impactSpeed >= impactThreshold) {
      bounces++;
      hitWall = 'bottom';
      squash = Math.min(1, impactSpeed / 950);
      squashWall = 'bottom';
      angularVelocity = clampNumber(vx * 0.4, -720, 720);
      vy = -impactSpeed * SLINGSHOT_RESTITUTION;
    } else {
      vy = 0;
    }
    // Bodenreibung bremst flaches Ausrollen angenehm ab
    vx *= Math.pow(0.92, dt * 60);
  }

  const angle = prev.angle + angularVelocity * dt;
  const speed = Math.hypot(vx, vy);
  const nearFloor = relMaxY - y <= 8;
  const settled =
    elapsedMs >= SLINGSHOT_MAX_FLIGHT_MS || (elapsedMs >= 550 && ((nearFloor && speed < 115) || speed < 55));

  return {
    body: {
      x,
      y,
      vx,
      vy,
      angle,
      angularVelocity,
      bounces,
      elapsedMs,
      squash,
      squashWall,
    },
    hitWall,
    done: settled,
  };
}

/**
 * Berechnet kleine Vorschau-Punkte entlang der Anfangs-Flugbahn im Viewport,
 * damit beim Spannen sofort klar ist, wohin Dot abhebt.
 */
export function computeTrajectoryPreview(
  pull: SlingshotPull,
  bounds: SlingshotBounds,
  count = 5,
): TrajectoryDot[] {
  if (pull.distance < SLINGSHOT_MIN_LAUNCH_PULL_PX) return [];
  let sim = createSlingshotBody(pull);
  const dots: TrajectoryDot[] = [];
  const stepSeconds = 0.032;
  for (let i = 0; i < count; i++) {
    // 2 kleine Teilschritte pro Punkt für sauberes Abprallen an nahen Rändern
    sim = stepSlingshotBody(sim, bounds, stepSeconds).body;
    sim = stepSlingshotBody(sim, bounds, stepSeconds).body;
    const t = i / Math.max(1, count - 1);
    dots.push({
      x: bounds.anchorX + sim.x,
      y: bounds.anchorY + sim.y,
      opacity: Math.max(0.2, 0.78 - t * 0.52),
      radius: Math.max(2.6, 5.2 - t * 2.1),
    });
  }
  return dots;
}

/** Normiert einen beliebigen Winkel auf [-180, 180] für kürzestes Zurückdrehen. */
export function normalizeAngle(deg: number): number {
  const mod = (((deg + 180) % 360) + 360) % 360;
  return mod - 180;
}

/**
 * Berechnet die geschmeidige Rückkehr von (fromX, fromY, fromAngle) zurück zu (0, 0, 0)
 * mit leichtem Bogen und sanftem Einrasten am Ende.
 */
export function interpolateReturn(
  fromX: number,
  fromY: number,
  fromAngle: number,
  progress: number,
): { x: number; y: number; angle: number; scaleX: number; scaleY: number } {
  const t = clampNumber(progress, 0, 1);
  // Sanfte Back-Easing-Kurve (leichtes Überschwingen beim Landen)
  const c1 = 1.35;
  const c3 = c1 + 1;
  const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);

  const dist = Math.hypot(fromX, fromY);
  const arcLift = Math.min(54, dist * 0.14) * Math.sin(t * Math.PI);
  const x = fromX * (1 - eased);
  const y = fromY * (1 - eased) - arcLift;
  const startAngle = normalizeAngle(fromAngle);
  const angle = startAngle * (1 - t);

  // Kleiner Landungs-Plop gegen Ende der Rückkehr (t ~ 0.82..1)
  let scaleX = 1;
  let scaleY = 1;
  if (t > 0.8) {
    const lt = (t - 0.8) / 0.2;
    const plop = Math.sin(lt * Math.PI) * 0.08;
    scaleX = 1 + plop;
    scaleY = 1 - plop;
  }
  return { x, y, angle, scaleX, scaleY };
}

/** Berechnet Squash & Stretch für die Steinschleuder-Verformung als CSS-Transform-String. */
export function slingshotTransform(
  x: number,
  y: number,
  opts: {
    angle?: number;
    pull?: SlingshotPull | null;
    squash?: number;
    squashWall?: SlingshotWall | null;
    scaleX?: number;
    scaleY?: number;
  } = {},
): string {
  const tx = `${x.toFixed(1)}px`;
  const ty = `${y.toFixed(1)}px`;

  if (opts.pull && opts.pull.distance > 1) {
    const pullAngle = (Math.atan2(opts.pull.y, opts.pull.x) * 180) / Math.PI;
    const stretch = 1 + opts.pull.ratio * 0.18;
    const compress = 1 - opts.pull.ratio * 0.12;
    return `translate3d(${tx}, ${ty}, 0) rotate(${pullAngle.toFixed(1)}deg) scale(${stretch.toFixed(3)}, ${compress.toFixed(3)}) rotate(${(-pullAngle).toFixed(1)}deg)`;
  }

  let sx = opts.scaleX ?? 1;
  let sy = opts.scaleY ?? 1;
  if (opts.squash && opts.squash > 0.02 && opts.squashWall) {
    const amount = opts.squash * 0.24;
    if (opts.squashWall === 'left' || opts.squashWall === 'right') {
      sx = 1 - amount;
      sy = 1 + amount * 0.85;
    } else {
      sx = 1 + amount * 0.85;
      sy = 1 - amount;
    }
  }

  const rot = opts.angle ? ` rotate(${opts.angle.toFixed(1)}deg)` : '';
  const sc =
    Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002 ? ` scale(${sx.toFixed(3)}, ${sy.toFixed(3)})` : '';
  return `translate3d(${tx}, ${ty}, 0)${sc}${rot}`;
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
