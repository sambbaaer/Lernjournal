import { describe, expect, it } from 'vitest';
import {
  DOT_EXPRESSIONS,
  DOT_MOUTHS,
  DOT_NEUTRAL,
  DOT_POSES,
  dotInnerMarkup,
  dotPartStyles,
  dotSvg,
  patchPose,
} from './dot-rig';

// Liste der Transformationsfunktionen («translate rotate scale»): Sie muss für
// ein Bauteil in JEDEM Ausdruck gleich sein, sonst springt der CSS-Übergang.
const fnList = (t: string | undefined) => (t ?? '').replace(/\([^)]*\)/g, '()');

describe('Dot-Rig', () => {
  it('hat für jeden Ausdruck eine Pose', () => {
    for (const e of DOT_EXPRESSIONS) expect(DOT_POSES[e]).toBeDefined();
  });

  it('liefert für jeden Ausdruck dieselben Bauteile mit derselben Transformationsart', () => {
    const base = dotPartStyles(DOT_NEUTRAL);
    for (const e of DOT_EXPRESSIONS) {
      const styles = dotPartStyles(DOT_POSES[e]);
      expect(Object.keys(styles).sort()).toEqual(Object.keys(base).sort());
      for (const [part, style] of Object.entries(styles)) {
        expect(fnList(style.transform), `${e}/${part}`).toBe(fnList(base[part]?.transform));
      }
    }
  });

  it('hält Deckkraft und Lider im gültigen Bereich', () => {
    for (const e of DOT_EXPRESSIONS) {
      const p = DOT_POSES[e];
      for (const i of [p.ink.c, p.ink.m, p.ink.y]) expect(i.o).toBeGreaterThanOrEqual(0);
      for (const eye of p.eyes) {
        expect(eye.lid).toBeGreaterThanOrEqual(0);
        expect(eye.lid).toBeLessThanOrEqual(1);
        expect(eye.closed).toBeGreaterThanOrEqual(0);
        expect(eye.closed).toBeLessThanOrEqual(1);
      }
    }
  });

  it('übernimmt den Farbversatz aus dem Entwurf (Stichproben)', () => {
    expect(DOT_POSES.freudig.ink.c).toMatchObject({ d: 6, a: -60, o: 1 });
    expect(DOT_POSES.ueberrascht.ink.y).toMatchObject({ d: 12, a: -120 });
    expect(DOT_POSES.verwirrt.ink.m).toMatchObject({ d: 4, a: -150 });
    expect(DOT_POSES.mitfuehlend.ink.c.o).toBe(0);
    expect(DOT_POSES.klein.figure.s).toBeCloseTo(0.3);
  });

  it('zeigt genau einen Mund (oder keinen)', () => {
    for (const e of DOT_EXPRESSIONS) {
      const styles = dotPartStyles(DOT_POSES[e]);
      const visible = DOT_MOUTHS.filter((m) => m !== 'none' && styles[`mouth-${m}`]?.opacity === 1);
      expect(visible.length, e).toBe(DOT_POSES[e].mouth.kind === 'none' ? 0 : 1);
    }
  });

  it('verändert die Grundposen beim Abwandeln nicht', () => {
    const before = JSON.stringify(DOT_NEUTRAL);
    const p = patchPose(DOT_NEUTRAL, { bothEyes: { lid: 1, tilt: 10 }, ink: { c: { d: 9 } } });
    expect(JSON.stringify(DOT_NEUTRAL)).toBe(before);
    expect(p.eyes[0].tilt).toBe(10);
    expect(p.eyes[1].tilt).toBe(-10); // gespiegelt
    expect(p.ink.c.d).toBe(9);
  });

  it('erzeugt Markup mit eindeutigen clipPath-IDs und ohne fremde Zeichen im Präfix', () => {
    const a = dotInnerMarkup(DOT_NEUTRAL, { idPrefix: 'a:1"<x>' });
    expect(a).toContain('id="a1x-clip-l"');
    expect(a).not.toContain('"<');
    expect(dotInnerMarkup(DOT_NEUTRAL, { idPrefix: 'b' })).toContain('url(#b-clip-r)');
  });

  it('schreibt im Standbild die Pose inline', () => {
    const svg = dotSvg(DOT_POSES.schlafend, 96, { outline: '#ffffff' });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('width="96"');
    expect(svg).toContain('data-part="zzz" style="opacity:1"');
    expect(svg).toContain('stroke="#ffffff"');
  });
});
