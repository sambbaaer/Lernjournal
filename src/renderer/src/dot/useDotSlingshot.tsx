// Steinschleuder-Interaktion für Dot:
// Aufziehen per Pointer-Drag mit CMY-Gummiband & Flugbahn-Vorschau,
// Abschuss mit Wand-Abprallern durch das gesamte Fenster und elastische
// Rückkehr an die Ausgangsstelle.
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { DotExpression } from './dot-rig';
import {
  SLINGSHOT_DRAG_THRESHOLD_PX,
  SLINGSHOT_MIN_LAUNCH_PULL_PX,
  SLINGSHOT_RETURN_MS,
  clampPullVector,
  computeTrajectoryPreview,
  createSlingshotBody,
  interpolateReturn,
  slingshotTransform,
  stepSlingshotBody,
  viewportSlingshotBounds,
  type SlingshotBody,
  type SlingshotBounds,
  type SlingshotPull,
} from './dot-slingshot';

export type DotSlingshotPhase = 'idle' | 'pulling' | 'flying' | 'returning';

export type UseDotSlingshotOptions = {
  enabled: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
  anchorRef: RefObject<HTMLElement | null>;
  dotSize: number;
  onPullStart?: () => void;
  onLanded?: (result: { bounces: number }) => void;
  /** Aufziehen oder Flug ohne Landung beendet (Escape, zu kurz gezogen, deaktiviert) */
  onCancelled?: () => void;
};

type DragSession = {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  anchorX: number;
  anchorY: number;
  active: boolean;
  pull: SlingshotPull;
};

const PREVIEW_DOT_COUNT = 5;

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useDotSlingshot({
  enabled,
  buttonRef,
  anchorRef,
  dotSize,
  onPullStart,
  onLanded,
  onCancelled,
}: UseDotSlingshotOptions) {
  const [phase, setPhase] = useState<DotSlingshotPhase>('idle');
  const [expressionOverride, setExpressionOverride] = useState<DotExpression | null>(null);

  const phaseRef = useRef<DotSlingshotPhase>('idle');
  const dragRef = useRef<DragSession | null>(null);
  const rafRef = useRef<number>(0);
  const suppressClickUntilRef = useRef(0);
  const callbacksRef = useRef({ onPullStart, onLanded, onCancelled, dotSize, enabled });
  useEffect(() => {
    callbacksRef.current = { onPullStart, onLanded, onCancelled, dotSize, enabled };
  });

  // Direkte SVG-Refs für 60-fps-Band & Zielpunkte ohne React-Re-Render pro Mausbewegung
  const bandCyanRef = useRef<SVGLineElement>(null);
  const bandMagentaRef = useRef<SVGLineElement>(null);
  const anchorRingRef = useRef<SVGCircleElement>(null);
  const forkLeftRef = useRef<SVGCircleElement>(null);
  const forkRightRef = useRef<SVGCircleElement>(null);
  const previewRefs = useRef<(SVGCircleElement | null)[]>([]);

  const setPhaseSync = useCallback((next: DotSlingshotPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearButtonTransform = useCallback(() => {
    const btn = buttonRef.current;
    if (btn) btn.style.transform = '';
  }, [buttonRef]);

  const stopAnimation = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const resetAll = useCallback(() => {
    stopAnimation();
    dragRef.current = null;
    clearButtonTransform();
    setExpressionOverride(null);
    setPhaseSync('idle');
  }, [clearButtonTransform, setPhaseSync, stopAnimation]);

  const measureAnchor = useCallback((): { x: number; y: number; radius: number } => {
    const rect = (anchorRef.current ?? buttonRef.current)?.getBoundingClientRect();
    const radius = Math.max(18, callbacksRef.current.dotSize * 0.32);
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      return { x: window.innerWidth - 48, y: window.innerHeight - 64, radius };
    }
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      radius,
    };
  }, [anchorRef, buttonRef]);

  const updateOverlaySvg = useCallback((anchorX: number, anchorY: number, pull: SlingshotPull) => {
    const radius = Math.max(18, callbacksRef.current.dotSize * 0.32);
    const dotX = anchorX + pull.x;
    const dotY = anchorY + pull.y;
    const dist = Math.max(1, pull.distance);
    // Senkrechte auf die Zugrichtung für die zwei Gabel-Enden des Gummibands
    const nx = -pull.y / dist;
    const ny = pull.x / dist;
    const forkHalf = Math.min(20, callbacksRef.current.dotSize * 0.24);
    const dotAttach = Math.min(14, callbacksRef.current.dotSize * 0.17);
    const strokeWidth = (2.2 + pull.ratio * 1.4).toFixed(2);

    const a1x = anchorX + nx * forkHalf;
    const a1y = anchorY + ny * forkHalf;
    const a2x = anchorX - nx * forkHalf;
    const a2y = anchorY - ny * forkHalf;

    const ring = anchorRingRef.current;
    if (ring) {
      ring.setAttribute('cx', anchorX.toFixed(1));
      ring.setAttribute('cy', anchorY.toFixed(1));
      ring.setAttribute('r', (radius * 0.92).toFixed(1));
    }

    const fl = forkLeftRef.current;
    if (fl) {
      fl.setAttribute('cx', a1x.toFixed(1));
      fl.setAttribute('cy', a1y.toFixed(1));
    }
    const fr = forkRightRef.current;
    if (fr) {
      fr.setAttribute('cx', a2x.toFixed(1));
      fr.setAttribute('cy', a2y.toFixed(1));
    }

    const cBand = bandCyanRef.current;
    if (cBand) {
      cBand.setAttribute('x1', a1x.toFixed(1));
      cBand.setAttribute('y1', a1y.toFixed(1));
      cBand.setAttribute('x2', (dotX + nx * dotAttach).toFixed(1));
      cBand.setAttribute('y2', (dotY + ny * dotAttach).toFixed(1));
      cBand.setAttribute('stroke-width', strokeWidth);
    }

    const mBand = bandMagentaRef.current;
    if (mBand) {
      mBand.setAttribute('x1', a2x.toFixed(1));
      mBand.setAttribute('y1', a2y.toFixed(1));
      mBand.setAttribute('x2', (dotX - nx * dotAttach).toFixed(1));
      mBand.setAttribute('y2', (dotY - ny * dotAttach).toFixed(1));
      mBand.setAttribute('stroke-width', strokeWidth);
    }

    const bounds: SlingshotBounds = viewportSlingshotBounds(
      anchorX,
      anchorY,
      radius,
      window.innerWidth,
      window.innerHeight,
    );
    const dots = computeTrajectoryPreview(pull, bounds, PREVIEW_DOT_COUNT);
    for (let i = 0; i < PREVIEW_DOT_COUNT; i++) {
      const el = previewRefs.current[i];
      if (!el) continue;
      const d = dots[i];
      if (d) {
        el.setAttribute('cx', d.x.toFixed(1));
        el.setAttribute('cy', d.y.toFixed(1));
        el.setAttribute('r', d.radius.toFixed(1));
        el.setAttribute('opacity', d.opacity.toFixed(2));
      } else {
        el.setAttribute('opacity', '0');
      }
    }
  }, []);

  // Rückkehr an die Ausgangsstelle (elastischer Bogen + Landungs-Plop)
  const startReturn = useCallback(
    (fromX: number, fromY: number, fromAngle: number, bounces: number | null) => {
      stopAnimation();
      setPhaseSync('returning');
      setExpressionOverride(bounces !== null && bounces >= 4 ? 'verwirrt' : 'freudig');

      const startAt = performance.now();
      const duration = Math.max(260, Math.min(SLINGSHOT_RETURN_MS, 240 + Math.hypot(fromX, fromY) * 0.45));

      const frame = (now: number) => {
        if (phaseRef.current !== 'returning') return;
        const t = Math.min(1, (now - startAt) / duration);
        const pose = interpolateReturn(fromX, fromY, fromAngle, t);
        const btn = buttonRef.current;
        if (btn) {
          btn.style.transform = slingshotTransform(pose.x, pose.y, {
            angle: pose.angle,
            scaleX: pose.scaleX,
            scaleY: pose.scaleY,
          });
        }
        if (t < 1) {
          rafRef.current = window.requestAnimationFrame(frame);
        } else {
          rafRef.current = 0;
          clearButtonTransform();
          setExpressionOverride(null);
          setPhaseSync('idle');
          if (bounces !== null) {
            callbacksRef.current.onLanded?.({ bounces });
          } else {
            callbacksRef.current.onCancelled?.();
          }
        }
      };

      rafRef.current = window.requestAnimationFrame(frame);
    },
    [buttonRef, clearButtonTransform, setPhaseSync, stopAnimation],
  );

  // Flug- und Bounce-Schleife quer durch das Fenster
  const startFlight = useCallback(
    (pull: SlingshotPull) => {
      stopAnimation();
      setPhaseSync('flying');
      setExpressionOverride('begeistert');

      let body: SlingshotBody = createSlingshotBody(pull);
      let lastTime = performance.now();
      let dizzyShown = false;

      const frame = (now: number) => {
        if (phaseRef.current !== 'flying') return;
        const dtSeconds = Math.max(0.001, (now - lastTime) / 1000);
        lastTime = now;

        const anchor = measureAnchor();
        const bounds = viewportSlingshotBounds(
          anchor.x,
          anchor.y,
          anchor.radius,
          window.innerWidth,
          window.innerHeight,
        );
        const step = stepSlingshotBody(body, bounds, dtSeconds);
        body = step.body;

        if (!dizzyShown && body.bounces >= 4) {
          dizzyShown = true;
          setExpressionOverride('verwirrt');
        }

        const btn = buttonRef.current;
        if (btn) {
          btn.style.transform = slingshotTransform(body.x, body.y, {
            angle: body.angle,
            squash: body.squash,
            squashWall: body.squashWall,
          });
        }

        if (step.done) {
          rafRef.current = 0;
          startReturn(body.x, body.y, body.angle, body.bounces);
        } else {
          rafRef.current = window.requestAnimationFrame(frame);
        }
      };

      rafRef.current = window.requestAnimationFrame(frame);
    },
    [buttonRef, measureAnchor, setPhaseSync, startReturn, stopAnimation],
  );

  // Escape bricht ein laufendes Aufziehen sauber ab
  useEffect(() => {
    if (phase !== 'pulling') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const drag = dragRef.current;
      dragRef.current = null;
      if (drag?.active) {
        e.preventDefault();
        startReturn(drag.pull.x, drag.pull.y, 0, null);
      } else {
        resetAll();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [phase, resetAll, startReturn]);

  // Wenn das SVG-Overlay bei Eintritt in 'pulling' erstmals gemountet wird, sofort synchron zeichnen
  useEffect(() => {
    if (phase !== 'pulling') return;
    const drag = dragRef.current;
    if (drag?.active) {
      updateOverlaySvg(drag.anchorX, drag.anchorY, drag.pull);
    }
  }, [phase, updateOverlaySvg]);

  // Wenn Steinschleuder deaktiviert wird (Ansichtswechsel, Schreibzeit, Modus «Aus» …), sofort aufräumen
  useEffect(() => {
    if (!enabled && phaseRef.current !== 'idle') {
      resetAll();
      callbacksRef.current.onCancelled?.();
    }
  }, [enabled, resetAll]);

  useEffect(() => () => stopAnimation(), [stopAnimation]);

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (!callbacksRef.current.enabled || prefersReducedMotion()) return;
      if (e.button !== 0) return;
      if (phaseRef.current !== 'idle') return;

      const anchor = measureAnchor();
      dragRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        anchorX: anchor.x,
        anchorY: anchor.y,
        active: false,
        pull: { x: 0, y: 0, distance: 0, ratio: 0 },
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events in Tests unterstützen ggf. kein Pointer-Capture
      }
    },
    [measureAnchor],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      const rawDx = e.clientX - drag.startClientX;
      const rawDy = e.clientY - drag.startClientY;

      if (!drag.active) {
        if (Math.hypot(rawDx, rawDy) < SLINGSHOT_DRAG_THRESHOLD_PX) return;
        drag.active = true;
        suppressClickUntilRef.current = performance.now() + 10_000;
        callbacksRef.current.onPullStart?.();
        setPhaseSync('pulling');
      }

      const pull = clampPullVector(rawDx, rawDy);
      drag.pull = pull;

      const btn = buttonRef.current;
      if (btn) {
        btn.style.transform = slingshotTransform(pull.x, pull.y, { pull });
      }
      updateOverlaySvg(drag.anchorX, drag.anchorY, pull);
      setExpressionOverride(pull.ratio >= 0.65 ? 'ueberrascht' : 'konzentriert');
    },
    [buttonRef, setPhaseSync, updateOverlaySvg],
  );

  const finishDrag = useCallback(
    (e: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      dragRef.current = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignorieren, falls Capture bereits freigegeben wurde
      }

      if (!drag.active) return;
      // Den unmittelbar nach pointerup eventuell folgenden click-Event schlucken
      suppressClickUntilRef.current = performance.now() + 250;

      if (!cancelled && drag.pull.distance >= SLINGSHOT_MIN_LAUNCH_PULL_PX) {
        startFlight(drag.pull);
      } else {
        startReturn(drag.pull.x, drag.pull.y, 0, null);
      }
    },
    [startFlight, startReturn],
  );

  const onPointerUp = useCallback((e: PointerEvent<HTMLButtonElement>) => finishDrag(e, false), [finishDrag]);

  const onPointerCancel = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => finishDrag(e, true),
    [finishDrag],
  );

  const onLostPointerCapture = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      // Nur abbrechen, wenn der Capture unerwartet mitten im Spannen verloren ging
      if (dragRef.current?.pointerId === e.pointerId) {
        finishDrag(e, true);
      }
    },
    [finishDrag],
  );

  const consumeSuppressedClick = useCallback(() => {
    const active = performance.now() <= suppressClickUntilRef.current;
    suppressClickUntilRef.current = 0;
    return active;
  }, []);

  const overlay =
    phase === 'pulling' ? (
      <svg className="lj-dot-slingshot-overlay" data-testid="dot-slingshot-overlay" aria-hidden="true">
        <circle ref={anchorRingRef} className="lj-dot-slingshot-anchor" />
        <line ref={bandCyanRef} className="lj-dot-slingshot-band lj-dot-slingshot-band--c" />
        <line ref={bandMagentaRef} className="lj-dot-slingshot-band lj-dot-slingshot-band--m" />
        <circle ref={forkLeftRef} r="3.2" className="lj-dot-slingshot-fork lj-dot-slingshot-fork--c" />
        <circle ref={forkRightRef} r="3.2" className="lj-dot-slingshot-fork lj-dot-slingshot-fork--m" />
        {Array.from({ length: PREVIEW_DOT_COUNT }, (_, i) => (
          <circle
            key={i}
            ref={(el) => {
              previewRefs.current[i] = el;
            }}
            className="lj-dot-slingshot-aim"
            opacity="0"
          />
        ))}
      </svg>
    ) : null;

  return {
    phase,
    expressionOverride,
    overlay,
    consumeSuppressedClick,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture,
    },
  };
}
