import { DRAWING_MAX_POINTS, type Shape } from '@shared/drawing';
type Point = { x: number; y: number };

// Die Koordinaten bleiben im SVG-System. Auch die zusätzlichen Stiftproben
// durchlaufen denselben Abstandstest und die bisherige Grenze des Dateiformats.
export function mergePoints(previous: number[], samples: Point[]) {
  const result = previous.slice();
  for (const { x, y } of samples) {
    const i = result.length;
    if (i + 2 > DRAWING_MAX_POINTS) break;
    if (i && Math.hypot(x - result[i - 2]!, y - result[i - 1]!) < 0.45) continue;
    result.push(x, y);
  }
  return result;
}

// Abstand zum nächsten Punkt auf der Strecke, auch zwischen weit auseinander
// liegenden Messpunkten. Nur der oberste getroffene Freihandstrich wird entfernt.
export function hitStroke(shapes: Shape[], p: Point) {
  return shapes.findLastIndex((s) => {
    if (s.kind !== 'pen') return false;
    const a = s.points;
    for (let i = 2; i < a.length; i += 2) {
      const x = a[i - 2]!,
        y = a[i - 1]!,
        dx = a[i]! - x,
        dy = a[i + 1]! - y;
      const t = Math.max(0, Math.min(1, ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(p.x - x - t * dx, p.y - y - t * dy) <= s.width / 2 + 4) return true;
    }
    return false;
  });
}
