// Zeichnungen und einfache Illustrationen (z. B. Schemas eines Offset-Druckwerks).
//
// Anders als Bilder liegen Zeichnungen nicht als Datei im Projektordner,
// sondern als kleine Vektorbeschreibung direkt im Journal (Knoten «drawing»).
// So bleiben sie jederzeit bearbeitbar, reisen ohne Zusatzdateien mit
// .ajournal und Sicherung und werden für PDF als Vektor, für Word als
// scharfes PNG ausgegeben.
//
// Die Beschreibung ist eine Whitelist: nur bekannte Formen, Zahlen in
// sinnvollen Grenzen und Farben als #rrggbb. Darstellung als SVG entsteht
// immer aus diesen geprüften Daten (nie aus gespeichertem Markup).
import { z } from 'zod';

export const DRAWING_WIDTH = 800;
export const DRAWING_HEIGHTS = [300, 500, 700] as const;
export const DRAWING_MAX_SHAPES = 400;
export const DRAWING_MAX_POINTS = 3000; // Zahlen je Freihandlinie (x, y, x, y …)
export const DRAWING_FONT = "'Segoe UI', Arial, sans-serif";

const Color = z.string().regex(/^#[0-9a-f]{6}$/i);
const Fill = z.union([Color, z.literal('none')]);
const Coord = z.number().finite().min(-1000).max(3000);
const Size = z.number().finite().min(0).max(3000);
const StrokeWidth = z.number().finite().min(0.5).max(24);
const Dash = z.boolean();

export const ShapeSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('line'),
    x1: Coord,
    y1: Coord,
    x2: Coord,
    y2: Coord,
    stroke: Color,
    width: StrokeWidth,
    dash: Dash,
    start: z.enum(['none', 'arrow']),
    end: z.enum(['none', 'arrow']),
  }),
  z.strictObject({
    kind: z.literal('rect'),
    x: Coord,
    y: Coord,
    w: Size,
    h: Size,
    stroke: Color,
    fill: Fill,
    width: StrokeWidth,
    dash: Dash,
    rounded: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('ellipse'),
    cx: Coord,
    cy: Coord,
    rx: Size,
    ry: Size,
    stroke: Color,
    fill: Fill,
    width: StrokeWidth,
    dash: Dash,
  }),
  z.strictObject({
    kind: z.literal('pen'),
    points: z
      .array(Coord)
      .min(4)
      .max(DRAWING_MAX_POINTS)
      .refine((p) => p.length % 2 === 0),
    stroke: Color,
    width: StrokeWidth,
  }),
  z.strictObject({
    kind: z.literal('text'),
    x: Coord,
    y: Coord,
    text: z.string().min(1).max(300),
    size: z.number().finite().min(8).max(72),
    color: Color,
    bold: z.boolean(),
  }),
  // Zylinder oder Walze im Querschnitt, optional mit Drehrichtung
  z.strictObject({
    kind: z.literal('cylinder'),
    cx: Coord,
    cy: Coord,
    r: z.number().finite().min(3).max(600),
    stroke: Color,
    fill: Fill,
    width: StrokeWidth,
    turn: z.enum(['none', 'cw', 'ccw']),
  }),
  // Passkreuz (Registermarke)
  z.strictObject({
    kind: z.literal('register'),
    cx: Coord,
    cy: Coord,
    r: z.number().finite().min(3).max(300),
    stroke: Color,
    width: StrokeWidth,
  }),
]);
export type Shape = z.infer<typeof ShapeSchema>;
export type ShapeKind = Shape['kind'];

export const DrawingSceneSchema = z.strictObject({
  v: z.literal(1),
  w: z.number().int().min(200).max(1600),
  h: z.number().int().min(100).max(1200),
  shapes: z.array(ShapeSchema).max(DRAWING_MAX_SHAPES),
});
export type DrawingScene = z.infer<typeof DrawingSceneSchema>;

export function emptyScene(h: number = 500): DrawingScene {
  return { v: 1, w: DRAWING_WIDTH, h, shapes: [] };
}

// Druckfarben und Grundfarben für die Werkzeugleiste
export const DRAWING_COLORS = [
  { name: 'Schwarz (K)', hex: '#1d1d1b' },
  { name: 'Cyan', hex: '#009fe3' },
  { name: 'Magenta', hex: '#e5007d' },
  { name: 'Gelb (Yellow)', hex: '#ffed00' },
  { name: 'Rot', hex: '#e30613' },
  { name: 'Grün', hex: '#009640' },
  { name: 'Blau', hex: '#2f4fa2' },
  { name: 'Orange', hex: '#f39200' },
  { name: 'Grau', hex: '#878787' },
  { name: 'Hellgrau', hex: '#dadada' },
  { name: 'Weiss', hex: '#ffffff' },
] as const;

// --- SVG-Beschreibung ---------------------------------------------------------
// Neutrale Elementliste: daraus entstehen SVG-Text (Export) und React-Elemente
// (Editor) – so sehen Bildschirm, PDF und Word gleich aus.

export type SvgEl = {
  tag: 'line' | 'rect' | 'ellipse' | 'circle' | 'polyline' | 'polygon' | 'path' | 'text';
  attrs: Record<string, string | number>;
  lines?: string[];
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const dashArray = (width: number) => `${r1(width * 3)} ${r1(width * 2)}`;

function arrowHead(
  tipX: number,
  tipY: number,
  fromX: number,
  fromY: number,
  width: number,
  color: string,
  size = arrowLength(width),
): SvgEl | null {
  const len = Math.hypot(tipX - fromX, tipY - fromY);
  if (len < 0.01) return null;
  const ux = (tipX - fromX) / len;
  const uy = (tipY - fromY) / len;
  const bx = tipX - ux * size;
  const by = tipY - uy * size;
  const px = -uy * size * 0.5;
  const py = ux * size * 0.5;
  return {
    tag: 'polygon',
    attrs: {
      points: `${r1(tipX)},${r1(tipY)} ${r1(bx + px)},${r1(by + py)} ${r1(bx - px)},${r1(by - py)}`,
      fill: color,
      stroke: 'none',
    },
  };
}

export function arrowLength(width: number): number {
  return Math.max(9, width * 3.6);
}

function stroked(stroke: string, width: number, dash: boolean): Record<string, string | number> {
  return {
    stroke,
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    ...(dash ? { 'stroke-dasharray': dashArray(width) } : {}),
  };
}

export function shapeElements(shape: Shape): SvgEl[] {
  switch (shape.kind) {
    case 'line': {
      const { x1, y1, x2, y2, width, stroke } = shape;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      const cut = Math.min(arrowLength(width) * 0.75, len / 2);
      const sx = shape.start === 'arrow' ? x1 + ux * cut : x1;
      const sy = shape.start === 'arrow' ? y1 + uy * cut : y1;
      const ex = shape.end === 'arrow' ? x2 - ux * cut : x2;
      const ey = shape.end === 'arrow' ? y2 - uy * cut : y2;
      const out: SvgEl[] = [
        {
          tag: 'line',
          attrs: { x1: r1(sx), y1: r1(sy), x2: r1(ex), y2: r1(ey), ...stroked(stroke, width, shape.dash) },
        },
      ];
      if (shape.end === 'arrow') {
        const head = arrowHead(x2, y2, x1, y1, width, stroke);
        if (head) out.push(head);
      }
      if (shape.start === 'arrow') {
        const head = arrowHead(x1, y1, x2, y2, width, stroke);
        if (head) out.push(head);
      }
      return out;
    }
    case 'rect':
      return [
        {
          tag: 'rect',
          attrs: {
            x: r1(shape.x),
            y: r1(shape.y),
            width: r1(shape.w),
            height: r1(shape.h),
            rx: shape.rounded ? r1(Math.min(12, shape.w / 4, shape.h / 4)) : 0,
            fill: shape.fill,
            ...stroked(shape.stroke, shape.width, shape.dash),
          },
        },
      ];
    case 'ellipse':
      return [
        {
          tag: 'ellipse',
          attrs: {
            cx: r1(shape.cx),
            cy: r1(shape.cy),
            rx: r1(shape.rx),
            ry: r1(shape.ry),
            fill: shape.fill,
            ...stroked(shape.stroke, shape.width, shape.dash),
          },
        },
      ];
    case 'pen': {
      const pts: string[] = [];
      for (let i = 0; i < shape.points.length; i += 2)
        pts.push(`${r1(shape.points[i]!)},${r1(shape.points[i + 1]!)}`);
      return [
        {
          tag: 'polyline',
          attrs: { points: pts.join(' '), fill: 'none', ...stroked(shape.stroke, shape.width, false) },
        },
      ];
    }
    case 'text':
      return [
        {
          tag: 'text',
          attrs: {
            x: r1(shape.x),
            y: r1(shape.y),
            'font-size': shape.size,
            'font-family': DRAWING_FONT,
            'font-weight': shape.bold ? 700 : 400,
            fill: shape.color,
          },
          lines: shape.text.split('\n'),
        },
      ];
    case 'cylinder': {
      const { cx, cy, r, stroke, width } = shape;
      const out: SvgEl[] = [
        {
          tag: 'circle',
          attrs: { cx: r1(cx), cy: r1(cy), r: r1(r), fill: shape.fill, ...stroked(stroke, width, false) },
        },
        {
          tag: 'circle',
          attrs: { cx: r1(cx), cy: r1(cy), r: r1(Math.max(1.5, r * 0.07)), fill: stroke, stroke: 'none' },
        },
      ];
      if (shape.turn !== 'none' && r >= 8) {
        // Über einen Halbkreis um die Achse. Die Spitze folgt der Tangente
        // und bleibt auch bei kleiner Walze innerhalb des Umfangs.
        const ar = r * 0.65;
        const cw = shape.turn === 'cw';
        const a0 = ((cw ? 155 : 25) * Math.PI) / 180;
        const a1 = ((cw ? 25 : 155) * Math.PI) / 180;
        const p0 = [cx + ar * Math.cos(a0), cy + ar * Math.sin(a0)] as const;
        const p1 = [cx + ar * Math.cos(a1), cy + ar * Math.sin(a1)] as const;
        const aw = Math.max(0.8, Math.min(width, r * 0.08));
        out.push({
          tag: 'path',
          attrs: {
            d: `M ${r1(p0[0])} ${r1(p0[1])} A ${r1(ar)} ${r1(ar)} 0 1 ${cw ? 1 : 0} ${r1(p1[0])} ${r1(p1[1])}`,
            fill: 'none',
            ...stroked(stroke, aw, false),
          },
        });
        // Tangente am Endpunkt (Drehrichtung)
        const tx = cw ? -Math.sin(a1) : Math.sin(a1);
        const ty = cw ? Math.cos(a1) : -Math.cos(a1);
        const head = arrowHead(
          p1[0] + tx * 0.01,
          p1[1] + ty * 0.01,
          p1[0] - tx * 10,
          p1[1] - ty * 10,
          aw,
          stroke,
          Math.min(r * 0.55, Math.max(9, r * 0.3)),
        );
        if (head) out.push(head);
      }
      return out;
    }
    case 'register': {
      const { cx, cy, r, stroke, width } = shape;
      const s = stroked(stroke, width, false);
      return [
        { tag: 'circle', attrs: { cx: r1(cx), cy: r1(cy), r: r1(r * 0.6), fill: 'none', ...s } },
        { tag: 'line', attrs: { x1: r1(cx - r), y1: r1(cy), x2: r1(cx + r), y2: r1(cy), ...s } },
        { tag: 'line', attrs: { x1: r1(cx), y1: r1(cy - r), x2: r1(cx), y2: r1(cy + r), ...s } },
      ];
    }
  }
}

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function elToString(el: SvgEl): string {
  const attrs = Object.entries(el.attrs)
    .map(([k, v]) => `${k}="${escapeXml(String(v))}"`)
    .join(' ');
  if (el.tag === 'text') {
    const size = Number(el.attrs['font-size']) || 16;
    const x = el.attrs['x'];
    const spans = (el.lines ?? [])
      .map(
        (line, i) =>
          `<tspan x="${escapeXml(String(x))}" dy="${i === 0 ? 0 : r1(size * 1.2)}">${escapeXml(line) || ' '}</tspan>`,
      )
      .join('');
    return `<text ${attrs}>${spans}</text>`;
  }
  return `<${el.tag} ${attrs}/>`;
}

// Vollständiges SVG-Dokument (für PDF eingebettet, für Word gerastert)
export function drawingToSvg(
  scene: DrawingScene,
  opts: { title?: string; background?: boolean } = {},
): string {
  const body = scene.shapes.flatMap(shapeElements).map(elToString).join('');
  const bg =
    opts.background === false
      ? ''
      : `<rect x="0" y="0" width="${scene.w}" height="${scene.h}" fill="#ffffff"/>`;
  const title = opts.title ? `<title>${escapeXml(opts.title)}</title>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.w} ${scene.h}" width="${scene.w}" height="${scene.h}">${title}${bg}${body}</svg>`;
}

// --- Geometrie für den Editor --------------------------------------------------

export type Box = { x: number; y: number; w: number; h: number };

export function shapeBounds(shape: Shape): Box {
  switch (shape.kind) {
    case 'line':
      return {
        x: Math.min(shape.x1, shape.x2),
        y: Math.min(shape.y1, shape.y2),
        w: Math.abs(shape.x2 - shape.x1),
        h: Math.abs(shape.y2 - shape.y1),
      };
    case 'rect':
      return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
    case 'ellipse':
      return { x: shape.cx - shape.rx, y: shape.cy - shape.ry, w: shape.rx * 2, h: shape.ry * 2 };
    case 'pen': {
      const xs = shape.points.filter((_, i) => i % 2 === 0);
      const ys = shape.points.filter((_, i) => i % 2 === 1);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
    }
    case 'text': {
      const lines = shape.text.split('\n');
      const w = Math.max(...lines.map((l) => l.length)) * shape.size * 0.56;
      return { x: shape.x, y: shape.y - shape.size, w, h: shape.size * 1.2 * lines.length };
    }
    case 'cylinder':
    case 'register':
      return { x: shape.cx - shape.r, y: shape.cy - shape.r, w: shape.r * 2, h: shape.r * 2 };
  }
}

export function moveShape(shape: Shape, dx: number, dy: number): Shape {
  switch (shape.kind) {
    case 'line':
      return { ...shape, x1: shape.x1 + dx, y1: shape.y1 + dy, x2: shape.x2 + dx, y2: shape.y2 + dy };
    case 'rect':
    case 'text':
      return { ...shape, x: shape.x + dx, y: shape.y + dy };
    case 'ellipse':
    case 'cylinder':
    case 'register':
      return { ...shape, cx: shape.cx + dx, cy: shape.cy + dy };
    case 'pen':
      return { ...shape, points: shape.points.map((p, i) => p + (i % 2 === 0 ? dx : dy)) };
  }
}

// Zahlen runden und in die erlaubten Grenzen bringen (vor dem Speichern)
export function tidyScene(scene: DrawingScene): DrawingScene {
  const clamp = (n: number) => Math.round(Math.min(3000, Math.max(-1000, n)) * 10) / 10;
  const shapes = scene.shapes.slice(0, DRAWING_MAX_SHAPES).map((s) => {
    const out: Record<string, unknown> = { ...s };
    for (const [k, v] of Object.entries(s)) {
      if (typeof v === 'number' && !['width', 'size'].includes(k)) out[k] = clamp(v);
      if (k === 'points' && Array.isArray(v))
        out[k] = (v as number[]).slice(0, DRAWING_MAX_POINTS).map(clamp);
    }
    return out as Shape;
  });
  return { ...scene, shapes: shapes.filter((s) => ShapeSchema.safeParse(s).success) };
}

// --- Bausteine für Druck-Schemas ------------------------------------------------

export const PRINT_PRESETS = [
  {
    id: 'offset-unit',
    label: 'Offset-Druckwerk (Bogen)',
    description: 'Prinzip eines Bogenoffset-Druckwerks mit Farbwerk, Feuchtwerk und Druckspalt',
  },
  { id: 'inking', label: 'Farbwerk-Walzen', description: 'Walzenkette vom Farbkasten zur Platte' },
  { id: 'register', label: 'Passkreuze', description: 'Vier Passkreuze in CMYK' },
  { id: 'color-bar', label: 'CMYK-Farbbalken', description: 'Kontrollstreifen mit Volltonfeldern' },
  {
    id: 'crop-marks',
    label: 'Beschnitt und Schneidmarken',
    description: 'Endformat mit Anschnitt und Schnittmarken',
  },
  { id: 'sheet-flow', label: 'Bogenlauf', description: 'Bogen mit Laufrichtung' },
] as const;
export type PrintPresetId = (typeof PRINT_PRESETS)[number]['id'];

const K = '#1d1d1b';
const label = (x: number, y: number, text: string, size = 14): Shape => ({
  kind: 'text',
  x,
  y,
  text,
  size,
  color: K,
  bold: false,
});
const cyl = (cx: number, cy: number, r: number, turn: 'cw' | 'ccw' | 'none', fill = '#ffffff'): Shape => ({
  kind: 'cylinder',
  cx,
  cy,
  r,
  stroke: K,
  fill,
  width: 2,
  turn,
});
const arrow = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke = K,
  width = 2,
): Extract<Shape, { kind: 'line' }> => ({
  kind: 'line',
  x1,
  y1,
  x2,
  y2,
  stroke,
  width,
  dash: false,
  start: 'none',
  end: 'arrow',
});
const leader = (x1: number, y1: number, x2: number, y2: number): Shape => ({
  ...arrow(x1, y1, x2, y2, '#646464', 1),
  end: 'none',
});

// Bausteine um (ox, oy) herum anordnen (links oben)
export function printPreset(id: PrintPresetId, ox: number, oy: number): Shape[] {
  const at = (shapes: Shape[]) => shapes.map((s) => moveShape(s, ox, oy));
  switch (id) {
    case 'offset-unit':
      // Vereinfachter Bogenoffset. An der Platte folgen in Drehrichtung
      // Feuchten, Einfärben und Übertragen ans Gummituch. Gegenläufige
      // Zylinder führen den Bogen am Druckspalt nach rechts.
      return at([
        cyl(320, 168, 50, 'cw', '#e5eaf0'),
        cyl(320, 268, 50, 'ccw', '#eee2ef'),
        cyl(320, 384, 66, 'cw', '#f3eedf'),
        cyl(320, 101, 17, 'ccw', '#dadada'), // Farbauftragswalze
        cyl(320, 68, 16, 'cw', '#dadada'),
        cyl(256, 168, 14, 'ccw', '#c5e6f4'), // Feuchtauftragswalze
        cyl(229, 168, 13, 'cw', '#c5e6f4'),
        leader(343, 83, 374, 83),
        label(381, 89, 'Farbwerk', 17),
        leader(190, 168, 208, 168),
        label(86, 174, 'Feuchtwerk', 17),
        leader(378, 168, 401, 168),
        label(408, 174, 'Plattenzylinder', 17),
        leader(378, 268, 401, 268),
        label(408, 274, 'Gummituchzylinder', 17),
        leader(394, 384, 417, 384),
        label(424, 390, 'Druckzylinder', 17),
        arrow(136, 318, 528, 318, '#2f4fa2', 2.5),
        label(136, 302, 'Bogenlauf', 17),
      ]);
    case 'inking':
      return at([
        {
          kind: 'rect',
          x: 0,
          y: 72,
          w: 100,
          h: 30,
          stroke: K,
          fill: '#dadada',
          width: 2,
          dash: false,
          rounded: false,
        },
        cyl(114, 102, 14, 'cw', '#dadada'),
        cyl(146, 102, 18, 'ccw', '#dadada'),
        cyl(185, 102, 21, 'cw', '#dadada'),
        cyl(226, 102, 20, 'ccw', '#dadada'),
        cyl(295, 102, 49, 'cw', '#e5eaf0'),
        label(5, 125, 'Farbkasten', 15),
        leader(114, 122, 114, 144),
        label(91, 163, 'Duktor', 15),
        leader(185, 74, 185, 54),
        label(162, 46, 'Reiber', 15),
        leader(226, 128, 226, 144),
        label(175, 163, 'Auftragswalze', 15),
        leader(352, 102, 372, 102),
        label(380, 108, 'Plattenzylinder', 15),
      ]);
    case 'register':
      return at(
        (['#009fe3', '#e5007d', '#ffed00', K] as const).map((stroke, i): Shape => ({
          kind: 'register',
          cx: 25 + i * 70,
          cy: 25,
          r: 22,
          stroke,
          width: 1.5,
        })),
      );
    case 'color-bar':
      return at([
        ...(['#009fe3', '#e5007d', '#ffed00', K] as const).map((fill, i): Shape => ({
          kind: 'rect',
          x: i * 60,
          y: 0,
          w: 60,
          h: 40,
          stroke: K,
          fill,
          width: 1,
          dash: false,
          rounded: false,
        })),
        ...['C', 'M', 'Y', 'K'].map((t, i) => label(i * 60 + 24, 62, t, 14)),
      ]);
    case 'crop-marks': {
      const W = 260;
      const H = 170;
      const b = 12; // Anschnitt
      const m = 24; // Abstand der Marken
      const marks: Shape[] = [];
      for (const [x, y, sx, sy] of [
        [0, 0, -1, -1],
        [W, 0, 1, -1],
        [0, H, -1, 1],
        [W, H, 1, 1],
      ] as const) {
        marks.push({
          kind: 'line',
          x1: x + sx * (b + 4),
          y1: y,
          x2: x + sx * (b + m),
          y2: y,
          stroke: K,
          width: 1,
          dash: false,
          start: 'none',
          end: 'none',
        });
        marks.push({
          kind: 'line',
          x1: x,
          y1: y + sy * (b + 4),
          x2: x,
          y2: y + sy * (b + m),
          stroke: K,
          width: 1,
          dash: false,
          start: 'none',
          end: 'none',
        });
      }
      return at(
        [
          {
            kind: 'rect',
            x: -b,
            y: -b,
            w: W + 2 * b,
            h: H + 2 * b,
            stroke: '#e30613',
            fill: '#fdeaea',
            width: 1,
            dash: true,
            rounded: false,
          },
          {
            kind: 'rect',
            x: 0,
            y: 0,
            w: W,
            h: H,
            stroke: K,
            fill: '#ffffff',
            width: 1.5,
            dash: false,
            rounded: false,
          },
          label(W / 2 - 40, H / 2 + 5, 'Endformat', 14),
          label(-b, H + b + 40, 'Anschnitt (rot) · Schneidmarken', 12),
          ...marks,
        ].map((s) => moveShape(s as Shape, 40, 40)),
      );
    }
    case 'sheet-flow':
      return at([
        {
          kind: 'rect',
          x: 0,
          y: 0,
          w: 220,
          h: 140,
          stroke: K,
          fill: '#ffffff',
          width: 2,
          dash: false,
          rounded: false,
        },
        arrow(75, 113, 75, 29, '#2f4fa2', 2.5),
        label(93, 77, 'Transportrichtung', 14),
        label(8, -10, 'Greiferkante', 12),
        {
          kind: 'line',
          x1: 0,
          y1: 3,
          x2: 220,
          y2: 3,
          stroke: '#e30613',
          width: 4,
          dash: false,
          start: 'none',
          end: 'none',
        },
      ]);
  }
}
