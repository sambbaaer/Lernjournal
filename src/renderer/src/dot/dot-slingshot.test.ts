import { describe, expect, it } from 'vitest';
import {
  SLINGSHOT_MAX_FLIGHT_MS,
  SLINGSHOT_MAX_PULL_PX,
  clampPullVector,
  computeLaunchVelocity,
  computeTrajectoryPreview,
  createSlingshotBody,
  interpolateReturn,
  slingshotTransform,
  stepSlingshotBody,
  viewportSlingshotBounds,
} from './dot-slingshot';
import { reactionFor } from './dot-triggers';

describe('dot-slingshot', () => {
  it('begrenzt den Zugvektor elastisch auf maxPull', () => {
    const small = clampPullVector(30, 40);
    expect(small.distance).toBeCloseTo(50, 3);
    expect(small.x).toBeCloseTo(30, 3);
    expect(small.y).toBeCloseTo(40, 3);

    const huge = clampPullVector(800, 0);
    expect(huge.distance).toBeLessThanOrEqual(SLINGSHOT_MAX_PULL_PX);
    expect(huge.distance).toBeGreaterThan(SLINGSHOT_MAX_PULL_PX * 0.85);
    expect(huge.ratio).toBeLessThanOrEqual(1);
  });

  it('schiesst entgegengesetzt zur Zugrichtung ab', () => {
    const pull = clampPullVector(60, 45);
    const { vx, vy } = computeLaunchVelocity(pull);
    expect(vx).toBeLessThan(-900);
    expect(vy).toBeLessThan(-650);
  });

  it('prallt an den Fensterrändern ab und kommt sicher wieder zur Ruhe', () => {
    const bounds = viewportSlingshotBounds(1100, 700, 26, 1200, 800);
    // Kräftig nach unten rechts ziehen -> Abschuss quer nach oben links durchs Fenster
    const pull = clampPullVector(95, 70);
    let body = createSlingshotBody(pull);
    let steps = 0;
    let done = false;

    while (!done && steps < 400) {
      const res = stepSlingshotBody(body, bounds, 1 / 60);
      body = res.body;
      done = res.done;
      steps++;
      // Bleibt immer innerhalb der Fenstergrenzen
      expect(bounds.anchorX + body.x).toBeGreaterThanOrEqual(bounds.minX - 0.01);
      expect(bounds.anchorX + body.x).toBeLessThanOrEqual(bounds.maxX + 0.01);
      expect(bounds.anchorY + body.y).toBeGreaterThanOrEqual(bounds.minY - 0.01);
      expect(bounds.anchorY + body.y).toBeLessThanOrEqual(bounds.maxY + 0.01);
    }

    expect(done).toBe(true);
    expect(body.bounces).toBeGreaterThanOrEqual(2);
    expect(body.elapsedMs).toBeLessThanOrEqual(SLINGSHOT_MAX_FLIGHT_MS + 50);
  });

  it('berechnet Vorschau-Punkte erst ab Mindestspannung', () => {
    const bounds = viewportSlingshotBounds(900, 600, 24, 1000, 700);
    const tiny = clampPullVector(8, 5);
    expect(computeTrajectoryPreview(tiny, bounds)).toEqual([]);

    const pulled = clampPullVector(50, 40);
    const dots = computeTrajectoryPreview(pulled, bounds, 5);
    expect(dots).toHaveLength(5);
    expect(dots[0]!.x).toBeLessThan(bounds.anchorX);
    expect(dots[0]!.opacity).toBeGreaterThan(dots[4]!.opacity);
  });

  it('kehrt exakt zur Ausgangsstelle (0, 0, 0°) zurück', () => {
    const start = interpolateReturn(-420, -260, 750, 0);
    expect(start.x).toBeCloseTo(-420, 1);
    expect(start.y).toBeCloseTo(-260, 1);

    const end = interpolateReturn(-420, -260, 750, 1);
    expect(end.x).toBeCloseTo(0, 3);
    expect(end.y).toBeCloseTo(0, 3);
    expect(end.angle).toBeCloseTo(0, 3);
    expect(end.scaleX).toBeCloseTo(1, 3);
    expect(end.scaleY).toBeCloseTo(1, 3);
  });

  it('erzeugt gültige CSS-Transforms für Zug und Wand-Squash', () => {
    const pull = clampPullVector(60, 20);
    expect(slingshotTransform(pull.x, pull.y, { pull })).toContain('translate3d(');
    expect(slingshotTransform(-20, -10, { angle: 45, squash: 0.8, squashWall: 'left' })).toContain(
      'rotate(45.0deg)',
    );
  });

  it('reagiert nach dem Flug passend zur Anzahl Abpraller', () => {
    const calm = reactionFor({ type: 'emote-geschleudert', bounces: 2, index: 0 });
    expect(calm?.category).toBe('antwort');
    expect(calm?.expression).toBe('begeistert');

    const dizzy = reactionFor({ type: 'emote-geschleudert', bounces: 5, index: 0 });
    expect(dizzy?.expression).toBe('verwirrt');
    expect(dizzy?.animation).toBe('passer');
    expect(dizzy?.message).toContain('5');
  });
});
