import { describe, expect, it } from 'vitest';
import { gazeVector } from './dot-gaze';

describe('Dot-Blickrichtung (gazeVector)', () => {
  it('blickt bei sehr kleiner Distanz geradeaus', () => {
    expect(gazeVector({ x: 100, y: 100 }, { x: 100, y: 100 })).toEqual({ nx: 0, ny: 0 });
    expect(gazeVector({ x: 102, y: 101 }, { x: 100, y: 100 })).toEqual({ nx: 0, ny: 0 });
  });

  it('richtet den Blick korrekt nach oben links bzw. rechts aus und bleibt im Bereich -1…1', () => {
    const upLeft = gazeVector({ x: 100, y: 100 }, { x: 900, y: 700 });
    expect(upLeft.nx).toBeLessThan(-0.5);
    expect(upLeft.ny).toBeLessThan(-0.4);
    expect(upLeft.nx).toBeGreaterThanOrEqual(-1);
    expect(upLeft.ny).toBeGreaterThanOrEqual(-1);

    const right = gazeVector({ x: 600, y: 300 }, { x: 300, y: 300 });
    expect(right.nx).toBeGreaterThan(0.6);
    expect(Math.abs(right.ny)).toBeLessThan(0.001);
  });
});
