// Player ohne Browser: ein kleines Ersatz-SVG, das nur kann, was der Player braucht.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOT_PARTS_FOR_TEST, fakeSvg } from './dot-test-utils';
import { createDotPlayer } from './dot-player';
import { DOT_POSES, dotPartStyles } from './dot-rig';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Dot-Player', () => {
  it('setzt den Startausdruck sofort (ohne Übergang)', () => {
    const svg = fakeSvg();
    createDotPlayer(svg.el, { initial: 'freudig', idleBlink: false, reducedMotion: () => false });
    expect(svg.vars.get('--dot-t')).toBe('0ms');
    expect(svg.part('ink-c').style.transform).toBe(dotPartStyles(DOT_POSES.freudig)['ink-c']?.transform);
    expect(DOT_PARTS_FOR_TEST.length).toBeGreaterThan(20);
  });

  it('wechselt den Ausdruck mit Übergangsdauer', () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => false });
    p.setExpression('stolz');
    expect(p.expression).toBe('stolz');
    expect(svg.vars.get('--dot-t')).toBe('250ms');
    expect(svg.part('mouth-smirk').style.opacity).toBe('1');
  });

  it('spielt eine Animation bis zum Ende und meldet den Endausdruck', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => false });
    const done = p.play('rosette');
    await vi.advanceTimersByTimeAsync(800);
    expect(svg.vars.get('--dot-idle-ink')).toBe('none');
    await vi.runAllTimersAsync();
    await done;
    expect(svg.vars.get('--dot-idle-ink')).toBe('lj-dot-cmy');
    expect(p.expression).toBe('stolz');
    expect(svg.part('mouth-smirk').style.opacity).toBe('1');
  });

  it('gibt die Druckfarben auch nach einem Abbruch der Rosette frei', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => false });
    const pending = p.play('rosette');
    await vi.advanceTimersByTimeAsync(850);
    p.setExpression('neutral', 0);
    await vi.runAllTimersAsync();
    await pending;
    expect(svg.vars.get('--dot-idle-ink')).toBe('lj-dot-cmy');
    expect(svg.part('body').style.transform).toBe(dotPartStyles(DOT_POSES.neutral)['body']?.transform);
    expect(svg.part('sparkles').style.opacity).toBe('0');
  });

  it('bricht eine laufende Animation ab, wenn eine neue beginnt', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => false });
    const first = p.play('einschlafen');
    await vi.advanceTimersByTimeAsync(100);
    const second = p.play('freude');
    await vi.runAllTimersAsync();
    await Promise.all([first, second]);
    expect(p.expression).toBe('freudig');
  });

  it('kurze Gesten enden nach einer unterbrochenen Animation im Zielausdruck', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => false });
    const lid = svg.part('eye-l-lid').style.transform;
    void p.play('einschlafen');
    await vi.advanceTimersByTimeAsync(700);
    expect(svg.part('eye-l-lid').style.transform).not.toBe(lid);
    void p.play('blinzeln', 'neutral');
    await vi.runAllTimersAsync();
    expect(svg.part('eye-l-lid').style.transform).toBe(lid);
  });

  it('meldet während einer Animation deren Ziel, damit ein Wechsel nicht verloren geht', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => false });
    void p.play('freude');
    expect(p.expression).toBe('neutral');
    expect(p.target).toBe('freudig');
    p.setExpression('neutral');
    expect(p.target).toBe('neutral');
    await vi.runAllTimersAsync();
    expect(p.expression).toBe('neutral');
  });

  it('springt bei «Bewegung reduzieren» direkt in den Endzustand und startet keine Schleife', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => true });
    await p.play('atmen');
    expect(p.expression).toBe('ruhig');
    expect(svg.vars.get('--dot-t')).toBe('0ms');
    expect(svg.classes.has('lj-dot--atmen')).toBe(false);
  });

  it('ist nach «verschwinden» unsichtbar und kommt mit «erscheinen» zurück', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => false });
    const leave = p.play('verschwinden');
    await vi.runAllTimersAsync();
    await leave;
    expect(p.hidden).toBe(true);
    expect(svg.part('figure').style.transform).toContain('scale(0)');
    const back = p.play('erscheinen', 'freudig');
    await vi.runAllTimersAsync();
    await back;
    expect(p.hidden).toBe(false);
    expect(p.expression).toBe('freudig');
  });

  it('blinzelt im Leerlauf nur mit offenen Augen', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'schlafend', reducedMotion: () => false, random: () => 0 });
    const before = svg.part('eye-l-lid').style.transform;
    await vi.advanceTimersByTimeAsync(4100);
    expect(svg.part('eye-l-lid').style.transform).toBe(before); // schlafend: kein Blinzeln
    p.setExpression('neutral', 0);
    await vi.advanceTimersByTimeAsync(3910); // nächstes Blinzeln bei 8000 ms, Augen gerade zu
    expect(svg.part('eye-l-lid').style.transform).toContain('16.5px'); // gerade zu
    p.destroy();
  });

  it('spielt bei aktivem Mimik-Modus lebendige Gesichtszüge und lässt Optionen live umschalten', async () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, {
      initial: 'neutral',
      idleBlink: false,
      idleMimic: true,
      reducedMotion: () => false,
      random: () => 0,
    });
    const baseEye = svg.part('eye-l-pupil').style.transform;
    // Bei random = 0 startet nach 5500 ms «umschauen-links» (Pupille verschiebt sich nach links)
    await vi.advanceTimersByTimeAsync(5600);
    expect(svg.part('eye-l-pupil').style.transform).not.toBe(baseEye);
    // Danach kehrt Dot wieder zur Grundpose zurück
    await vi.advanceTimersByTimeAsync(1500);
    expect(svg.part('eye-l-pupil').style.transform).toBe(baseEye);
    // Live deaktivieren stoppt weitere Mimik-Durchläufe
    p.setIdleOptions({ idleMimic: false });
    await vi.advanceTimersByTimeAsync(7000);
    expect(svg.part('eye-l-pupil').style.transform).toBe(baseEye);
    p.destroy();
  });

  it('bewegt Augen und Pupillen mit setGaze nur bei offenen Augen und kehrt bei (0, 0) zurück', () => {
    const svg = fakeSvg();
    const p = createDotPlayer(svg.el, { initial: 'neutral', idleBlink: false, reducedMotion: () => false });
    const basePupil = svg.part('eye-l-pupil').style.transform;
    p.setGaze(-0.8, -0.5);
    expect(svg.part('eye-l-pupil').style.transform).not.toBe(basePupil);
    expect(svg.part('eye-l-pupil').style.transform).toContain('-3.2px');
    p.setGaze(0, 0);
    expect(svg.part('eye-l-pupil').style.transform).toBe(basePupil);
    // Schlafend: kein Blickwechsel
    p.setExpression('schlafend', 0);
    const sleepingPupil = svg.part('eye-l-pupil').style.transform;
    p.setGaze(0.9, 0.4);
    expect(svg.part('eye-l-pupil').style.transform).toBe(sleepingPupil);
    p.destroy();
  });
});
