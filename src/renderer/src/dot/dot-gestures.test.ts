import { describe, expect, it } from 'vitest';
import { createGestureDetector, type DotBox } from './dot-gestures';

const BOX: DotBox = { cx: 200, cy: 200, radius: 32 };

describe('Dot-Gesten (dot-gestures)', () => {
  it('erkennt Kitzeln bei schnellem Hin- und Herfahren über Dot und hält den Cooldown ein', () => {
    const d = createGestureDetector();
    const xs = [190, 210, 190, 210, 190, 210];
    let hit: string | null = null;
    xs.forEach((x, i) => {
      const res = d.feed(x, 200, BOX, 1000 + i * 100);
      if (res) hit = res;
    });
    expect(hit).toBe('tickle');

    // Innerhalb des Cooldowns (4 s) nicht sofort erneut auslösen
    let second: string | null = null;
    xs.forEach((x, i) => {
      const res = d.feed(x, 200, BOX, 2000 + i * 100);
      if (res) second = res;
    });
    expect(second).toBeNull();
  });

  it('erkennt Schwindlig-Kreisen um Dot nach gut zwei vollen Runden', () => {
    const d = createGestureDetector();
    const steps = 40;
    const totalAngle = Math.PI * 5; // 2.5 Runden
    let hit: string | null = null;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * totalAngle;
      const x = BOX.cx + Math.cos(a) * 70;
      const y = BOX.cy + Math.sin(a) * 70;
      const res = d.feed(x, y, BOX, 5000 + i * 35);
      if (res) {
        hit = res;
        break;
      }
    }
    expect(hit).toBe('dizzy');
  });

  it('löst bei normalem geradem Vorbeifahren nichts aus', () => {
    const d = createGestureDetector();
    for (let i = 0; i < 20; i++) {
      expect(d.feed(50 + i * 20, 140, BOX, 1000 + i * 40)).toBeNull();
    }
  });
});
