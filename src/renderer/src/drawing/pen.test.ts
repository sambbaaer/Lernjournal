import { expect, it } from 'vitest';
import { mergePoints, hitStroke } from './pen';
import { DRAWING_MAX_POINTS } from '@shared/drawing';
it('übernimmt Zwischenpunkte einmal und respektiert die Punktgrenze', () => {
  const start = [1, 1];
  expect(
    mergePoints(start, [
      { x: 1, y: 1 },
      { x: 2, y: 2 },
      { x: 5, y: 3 },
    ]),
  ).toEqual([1, 1, 2, 2, 5, 3]);
  expect(start).toEqual([1, 1]);
  expect(mergePoints(Array(DRAWING_MAX_POINTS).fill(0), [{ x: 4, y: 5 }])).toHaveLength(DRAWING_MAX_POINTS);
});
it('radiert den obersten Strich, auch zwischen zwei Messpunkten, nie die Verlängerung', () => {
  const s = { kind: 'pen' as const, points: [0, 0, 0, 0, 100, 100], stroke: '#000000', width: 2 };
  expect(hitStroke([s, s], { x: 50, y: 52 })).toBe(1);
  expect(hitStroke([s], { x: 50, y: 85 })).toBe(-1);
  expect(hitStroke([s], { x: 110, y: 110 })).toBe(-1);
});
