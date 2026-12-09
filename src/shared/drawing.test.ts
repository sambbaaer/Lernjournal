import { describe, expect, it } from 'vitest';
import {
  DrawingSceneSchema,
  PRINT_PRESETS,
  drawingToSvg,
  emptyScene,
  moveShape,
  printPreset,
  shapeBounds,
  shapeElements,
  tidyScene,
  type DrawingScene,
} from './drawing';
import { InvalidContentError, validateSections } from './editor-schema';
import { plainTextOf } from './journal';

const scene = (shapes: unknown[]): DrawingScene => ({ ...emptyScene(300), shapes }) as DrawingScene;
const drawingDoc = (s: unknown, caption = 'Druckwerk') => ({
  type: 'doc' as const,
  content: [{ type: 'drawing', attrs: { scene: s, caption } }],
});

describe('Zeichnungen', () => {
  it('alle Druck-Bausteine sind gültige Formen', () => {
    for (const { id } of PRINT_PRESETS) {
      const s = scene(printPreset(id, 20, 20));
      expect(DrawingSceneSchema.safeParse(s).success, id).toBe(true);
      expect(s.shapes.length).toBeGreaterThan(0);
    }
  });

  it('Walzen und Zylinder berühren sich und drehen an den Kontaktstellen gegenläufig', () => {
    const offset = printPreset('offset-unit', 0, 0);
    const cylinders = offset.filter((shape) => shape.kind === 'cylinder');
    const inking = printPreset('inking', 0, 0).filter((shape) => shape.kind === 'cylinder');
    const tangent = (a: (typeof cylinders)[number], b: (typeof cylinders)[number]) => {
      expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeCloseTo(a.r + b.r, 3);
      expect(a.turn).not.toBe(b.turn);
    };
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [0, 3],
      [3, 4],
      [0, 5],
      [5, 6],
    ] as const)
      tangent(cylinders[a]!, cylinders[b]!);
    for (let i = 1; i < inking.length; i++) tangent(inking[i - 1]!, inking[i]!);
    const blanket = cylinders[1]!;
    const impression = cylinders[2]!;
    const paper = offset.find((shape) => shape.kind === 'line' && shape.end === 'arrow');
    expect(blanket.turn).toBe('ccw');
    expect(impression.turn).toBe('cw');
    expect(paper).toMatchObject({ y1: blanket.cy + blanket.r, y2: impression.cy - impression.r });
    if (paper?.kind !== 'line') throw new Error('Bogenlauf fehlt');
    expect(paper.x1).toBeLessThan(blanket.cx);
    expect(paper.x2).toBeGreaterThan(blanket.cx);
    const path = (turn: typeof blanket.turn) =>
      shapeElements({ ...blanket, turn }).find((element) => element.tag === 'path')?.attrs['d'];
    expect(path('cw')).not.toBe(path('ccw'));
    expect(path('none')).toBeUndefined();
  });

  it('werden beim Speichern geprüft (nur bekannte Formen, Farben, Zahlen)', () => {
    const ok = scene(printPreset('offset-unit', 0, 0));
    expect(() => validateSections([{ id: 'auftrag', heading: null, doc: drawingDoc(ok) }])).not.toThrow();
    for (const bad of [
      scene([{ kind: 'script', x: 0 }]),
      scene([
        {
          kind: 'rect',
          x: 0,
          y: 0,
          w: 10,
          h: 10,
          stroke: 'red',
          fill: 'none',
          width: 1,
          dash: false,
          rounded: false,
        },
      ]),
      scene([{ kind: 'text', x: 0, y: 0, text: 'x', size: 12, color: '#000000', bold: false, onclick: 'x' }]),
      { ...ok, w: 99999 },
      null,
    ])
      expect(() => validateSections([{ id: 'auftrag', heading: null, doc: drawingDoc(bad) }])).toThrow(
        InvalidContentError,
      );
  });

  it('SVG maskiert Text und enthält keine Verweise', () => {
    const svg = drawingToSvg(
      scene([
        {
          kind: 'text',
          x: 10,
          y: 20,
          text: '<script>alert(1)</script> & "x"',
          size: 14,
          color: '#1d1d1b',
          bold: true,
        },
      ]),
      { title: 'A < B' },
    );
    expect(svg).not.toContain('<script');
    expect(svg).toContain('&lt;script&gt;');
    expect(svg).toContain('<title>A &lt; B</title>');
    expect(svg).not.toMatch(/href|url\(/);
  });

  it('Pfeile, Zylinder mit Drehrichtung und Passkreuze werden gezeichnet', () => {
    const svg = drawingToSvg(
      scene([
        {
          kind: 'line',
          x1: 0,
          y1: 0,
          x2: 100,
          y2: 0,
          stroke: '#1d1d1b',
          width: 2,
          dash: true,
          start: 'none',
          end: 'arrow',
        },
        {
          kind: 'cylinder',
          cx: 100,
          cy: 100,
          r: 50,
          stroke: '#1d1d1b',
          fill: '#ffffff',
          width: 2,
          turn: 'cw',
        },
        { kind: 'register', cx: 200, cy: 100, r: 20, stroke: '#009fe3', width: 1 },
      ]),
    );
    expect(svg.match(/<polygon/g)?.length).toBe(2); // Pfeilspitze + Drehpfeil
    expect(svg).toContain('stroke-dasharray');
    expect(svg).toContain('<path');
    expect(svg.match(/<line/g)?.length).toBe(3);
  });

  it('Verschieben, Begrenzung und Aufräumen', () => {
    const rect = {
      kind: 'rect',
      x: 10,
      y: 10,
      w: 20,
      h: 30,
      stroke: '#1d1d1b',
      fill: 'none',
      width: 1,
      dash: false,
      rounded: false,
    } as const;
    expect(shapeBounds(moveShape(rect, 5, -5))).toEqual({ x: 15, y: 5, w: 20, h: 30 });
    const tidy = tidyScene(scene([{ ...rect, x: 10.123456 }]));
    expect(tidy.shapes[0]).toMatchObject({ x: 10.1 });
  });

  it('Legende zählt für Suche und Vorschau', () => {
    expect(plainTextOf(drawingDoc(scene([]), 'Aufbau Druckwerk'))).toContain('Aufbau Druckwerk');
  });
});
