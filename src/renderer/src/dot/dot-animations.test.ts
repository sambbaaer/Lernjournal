import { describe, expect, it } from 'vitest';
import { DOT_ANIMATIONS, dotSequence, sequenceDuration } from './dot-animations';
import { DOT_EXPRESSIONS, DOT_POSES } from './dot-rig';

describe('Dot-Animationen', () => {
  it('liefert für jede Animation und jeden Startausdruck gültige Schritte', () => {
    for (const name of DOT_ANIMATIONS) {
      for (const from of DOT_EXPRESSIONS) {
        const seq = dotSequence(name, 'neutral', DOT_POSES[from]);
        expect(seq.steps.length, name).toBeGreaterThan(0);
        expect(DOT_EXPRESSIONS).toContain(seq.end);
        for (const s of seq.steps) expect(s.ms).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('bleibt kurz genug, um nicht zu nerven', () => {
    for (const name of DOT_ANIMATIONS) {
      const ms = sequenceDuration(dotSequence(name, 'neutral', DOT_POSES.neutral));
      // Rosette ist der längste Moment (Meilenstein), alles andere unter 2 s.
      expect(ms, name).toBeLessThanOrEqual(name === 'rosette' ? 3500 : 2000);
    }
  });

  it('blinzelt in 160 ms und kehrt zur Ausgangspose zurück', () => {
    const from = DOT_POSES.freudig;
    const seq = dotSequence('blinzeln', 'freudig', from);
    expect(sequenceDuration(seq)).toBe(160);
    expect(seq.steps[0]?.pose.eyes[0].lid).toBe(1);
    expect(seq.steps[1]?.pose).toBe(from);
  });

  it('endet im verlangten Ausdruck bzw. im passenden Standard', () => {
    expect(dotSequence('freude', 'neutral', DOT_POSES.neutral).end).toBe('freudig');
    expect(dotSequence('freude', 'zwinkern', DOT_POSES.neutral).end).toBe('zwinkern');
    expect(dotSequence('rosette', 'neutral', DOT_POSES.neutral).end).toBe('stolz');
    expect(dotSequence('einschlafen', 'neutral', DOT_POSES.neutral).end).toBe('schlafend');
    expect(dotSequence('passer', 'neutral', DOT_POSES.neutral).end).toBe('verwirrt');
    expect(dotSequence('atmen', 'neutral', DOT_POSES.neutral)).toMatchObject({ end: 'ruhig', loop: 'atmen' });
  });

  it('beginnt «erscheinen» unsichtbar und endet bei «verschwinden» unsichtbar', () => {
    const appear = dotSequence('erscheinen', 'freudig', DOT_POSES.neutral);
    expect(appear.steps[0]).toMatchObject({ ms: 0 });
    expect(appear.steps[0]?.pose.figure.s).toBe(0);
    const leave = dotSequence('verschwinden', 'neutral', DOT_POSES.neutral);
    expect(leave.hidden).toBe(true);
    expect(leave.steps.at(-1)?.pose.figure.s).toBe(0);
  });
});
