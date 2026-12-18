// Dot – das Maskottchen von Lernjournal: ein schwarzer Rasterpunkt, hinter dem
// Cyan, Magenta und Gelb hervortreten (Passerversatz), um zu reagieren.
//
// Diese Datei ist das «Rig»: Dot besteht aus festen Bauteilen (Körper,
// Farbkreise, Augen mit Lidern, geschlossene Augen, Brauen, Münder, Zusätze).
// Ein Ausdruck ist nur ein Satz Zahlen für diese Bauteile (DotPose). Weil jedes
// Bauteil in jedem Ausdruck existiert und nur Position, Grösse, Drehung und
// Deckkraft ändert, kann der Browser zwischen BELIEBIGEN Ausdrücken weich
// überblenden (CSS-Übergänge auf transform und opacity, siehe dot.css).
//
// Gestaltungsvorlage: assets/dot/dot-entwurf.svg (Werte daraus übernommen,
// Koordinaten relativ zum Mittelpunkt des Punkts).
//
// WICHTIG: Diese Datei hat bewusst KEINE Imports und keinen DOM-Zugriff. So
// können sie auch Node-Skripte direkt laden (scripts/render-dot.mjs erzeugt
// daraus PNGs für Windows-Benachrichtigungen und die Vorschau).

// ---------------------------------------------------------------------------
// Farben (Prozessfarben wie im Entwurf)
// ---------------------------------------------------------------------------
export const DOT_COLORS = {
  k: '#000000',
  c: '#00A0E3',
  m: '#E5007E',
  y: '#FFED00',
  face: '#FFFFFF',
  extra: '#6B6B6B', // «z z z» beim Schlafen
} as const;

// Dot hat Radius 60 im Koordinatensystem -100…100 (viewBox unten). Platz rund
// herum braucht es für Farbversatz, Rosette, Funken und «z z z».
export const DOT_RADIUS = 60;
export const DOT_VIEWBOX = '-100 -100 200 200';

// ---------------------------------------------------------------------------
// Ausdrücke
// ---------------------------------------------------------------------------
// Technische Namen ohne Umlaute (für Code, CSS und Dateinamen). Die Anzeige-
// namen stehen in DOT_EXPRESSION_LABELS.
export const DOT_EXPRESSIONS = [
  'neutral',
  'freudig',
  'stolz',
  'neugierig',
  'ueberrascht',
  'konzentriert',
  'verwirrt',
  'mitfuehlend',
  'zwinkern',
  'schlaefrig',
  'schlafend',
  'begeistert',
  'klein',
  'ruhig',
] as const;
export type DotExpression = (typeof DOT_EXPRESSIONS)[number];

export const DOT_EXPRESSION_LABELS: Record<DotExpression, string> = {
  neutral: 'neutral',
  freudig: 'freudig',
  stolz: 'stolz',
  neugierig: 'neugierig',
  ueberrascht: 'überrascht',
  konzentriert: 'konzentriert',
  verwirrt: 'verwirrt',
  mitfuehlend: 'mitfühlend',
  zwinkern: 'zwinkern',
  schlaefrig: 'schläfrig',
  schlafend: 'schlafend',
  begeistert: 'begeistert',
  klein: 'klein',
  ruhig: 'ruhig',
};

// ---------------------------------------------------------------------------
// Bauteile einer Pose
// ---------------------------------------------------------------------------
// Ein Farbkreis (C, M oder Y) hinter Dot.
export type Ink = {
  d: number; // Abstand vom Mittelpunkt in px (Versatz)
  a: number; // Richtung in Grad, im Uhrzeigersinn ab 12 Uhr (0 = oben, 90 = rechts)
  s: number; // Grösse relativ zu Dot (1 = gleich gross; Rosette: kleiner)
  o: number; // Deckkraft 0…1 (0 = versteckt, damit kein Farbsaum am Rand blitzt)
};

// Ein Auge. Aufbau (von hinten nach vorne): weisser Augapfel, schwarze Pupille
// mit Lichtpunkt, schwarzes Oberlid, schwarzes Unterlid (beide auf den
// Augapfel zugeschnitten), weisser Bogen für das geschlossene Auge.
export type EyePose = {
  x: number; // Mittelpunkt relativ zu Dot
  y: number;
  sx: number; // Grösse des Augapfels (1 = 14 × 16 px Radius wie im Entwurf)
  sy: number;
  px: number; // Blickrichtung: Verschiebung der Pupille
  py: number;
  ps: number; // Grösse der Pupille
  lid: number; // Oberlid: 0 = offen, 1 = zu
  tilt: number; // Neigung des Oberlids in Grad (+ = innen tiefer beim linken Auge)
  low: number; // Unterlid / Wange: 0 = weg, 1 = drückt bis über die Mitte (lachende Augen)
  closed: number; // Deckkraft des geschlossenen Auges (weisser Bogen) 0…1
  arc: number; // Form des Bogens: 1 = ⌒ (lachend), -1 = ‿ (schlafend), 0 = Strich
  ay: number; // Höhe des Bogens relativ zum Augenmittelpunkt
  glint: number; // zweiter, kleiner Lichtpunkt (begeistert) 0…1
};

// Eine Braue: kurzer weisser Bogen.
export type BrowPose = {
  x: number;
  y: number;
  rot: number; // Drehung in Grad
  curve: number; // Krümmung: 1 = Bogen, 0 = gerade
  o: number; // Deckkraft
};

// Alle Münder existieren gleichzeitig; sichtbar ist nur einer (Überblendung).
export const DOT_MOUTHS = ['none', 'smile', 'grin', 'bigGrin', 'smirk', 'o', 'wave', 'flat'] as const;
export type MouthKind = (typeof DOT_MOUTHS)[number];

export type DotPose = {
  figure: { s: number; x: number; y: number }; // ganze Figur: Grösse (Tonwert) und Lage
  body: { sx: number; sy: number }; // Körper stauchen/strecken (Gesicht folgt)
  ink: { c: Ink; m: Ink; y: Ink };
  eyes: [EyePose, EyePose]; // links, rechts (aus Sicht der Betrachtenden)
  brows: [BrowPose, BrowPose];
  mouth: { kind: MouthKind; s: number };
  extras: { zzz: number; sparkles: number; ring: number }; // Deckkraft 0…1
};

// Teil-Pose für Abwandlungen: jedes Feld optional, Augen/Brauen einzeln.
export type DotPosePatch = {
  figure?: Partial<DotPose['figure']>;
  body?: Partial<DotPose['body']>;
  ink?: { c?: Partial<Ink>; m?: Partial<Ink>; y?: Partial<Ink> };
  eyes?: [Partial<EyePose>?, Partial<EyePose>?];
  /** Gleiche Änderung für beide Augen (wird vor `eyes` angewendet) */
  bothEyes?: Partial<EyePose>;
  brows?: [Partial<BrowPose>?, Partial<BrowPose>?];
  mouth?: Partial<DotPose['mouth']>;
  extras?: Partial<DotPose['extras']>;
};

// ---------------------------------------------------------------------------
// Grundpose «neutral» (aus dem Entwurf) und Hilfsfunktionen
// ---------------------------------------------------------------------------
const INK_HIDDEN: Ink = { d: 0, a: 0, s: 1, o: 0 };

const EYE_NEUTRAL: Omit<EyePose, 'x'> = {
  y: -5,
  sx: 1,
  sy: 1,
  px: 0,
  py: 0,
  ps: 1,
  lid: 0,
  tilt: 0,
  low: 0,
  closed: 0,
  arc: 1,
  ay: -2.5,
  glint: 0,
};

// Brauen sitzen über den Augen und sind im Normalfall unsichtbar.
const BROW_HIDDEN_L: BrowPose = { x: -21, y: -31, rot: 0, curve: 1, o: 0 };
const BROW_HIDDEN_R: BrowPose = { x: 21, y: -31, rot: 0, curve: 1, o: 0 };

export const DOT_NEUTRAL: DotPose = {
  figure: { s: 1, x: 0, y: 0 },
  body: { sx: 1, sy: 1 },
  ink: { c: INK_HIDDEN, m: INK_HIDDEN, y: INK_HIDDEN },
  eyes: [
    { ...EYE_NEUTRAL, x: -21 },
    { ...EYE_NEUTRAL, x: 21 },
  ],
  brows: [BROW_HIDDEN_L, BROW_HIDDEN_R],
  mouth: { kind: 'none', s: 1 },
  extras: { zzz: 0, sparkles: 0, ring: 0 },
};

// Farbkreis sichtbar machen: Abstand und Richtung wie im Entwurf.
export function ink(d: number, a: number, s = 1): Ink {
  return { d, a, s, o: 1 };
}

// Pose aus einer Grundpose und einer Abwandlung zusammensetzen. Gibt immer ein
// NEUES Objekt zurück (die Grundposen bleiben unverändert).
export function patchPose(base: DotPose, patch: DotPosePatch): DotPose {
  const eye = (i: 0 | 1): EyePose => ({
    ...base.eyes[i],
    ...patch.bothEyes,
    // Beim rechten Auge wird die Neigung gespiegelt, damit «bothEyes: { tilt }»
    // beide Lider symmetrisch (innen tiefer bzw. höher) neigt.
    ...(patch.bothEyes?.tilt !== undefined && i === 1 ? { tilt: -patch.bothEyes.tilt } : {}),
    ...patch.eyes?.[i],
  });
  return {
    figure: { ...base.figure, ...patch.figure },
    body: { ...base.body, ...patch.body },
    ink: {
      c: { ...base.ink.c, ...patch.ink?.c },
      m: { ...base.ink.m, ...patch.ink?.m },
      y: { ...base.ink.y, ...patch.ink?.y },
    },
    eyes: [eye(0), eye(1)],
    brows: [
      { ...base.brows[0], ...patch.brows?.[0] },
      { ...base.brows[1], ...patch.brows?.[1] },
    ],
    mouth: { ...base.mouth, ...patch.mouth },
    extras: { ...base.extras, ...patch.extras },
  };
}

// ---------------------------------------------------------------------------
// Die 14 Ausdrücke (Werte aus assets/dot/dot-entwurf.svg)
// ---------------------------------------------------------------------------
// Farbversatz siehe Tabelle in assets/dot/README.md.
const P = (patch: DotPosePatch) => patchPose(DOT_NEUTRAL, patch);

export const DOT_POSES: Record<DotExpression, DotPose> = {
  neutral: DOT_NEUTRAL,

  // Lachende Wangen drücken von unten, offenes Lächeln, drei Farbsicheln.
  freudig: P({
    ink: { c: ink(6, -60), m: ink(6, 60), y: ink(6, 180) },
    bothEyes: { y: -6, low: 0.38, py: -1 },
    mouth: { kind: 'grin' },
  }),

  // Halb gesenkte Lider, kleines schiefes Lächeln, etwas grösser.
  stolz: P({
    figure: { s: 64 / 60 },
    ink: { c: ink(9, 0), m: ink(9, 120), y: ink(9, -120) },
    bothEyes: { y: -3, lid: 0.32, tilt: -4, py: 1, ps: 0.8 },
    mouth: { kind: 'smirk' },
  }),

  // Blick nach oben rechts zur Cyan-Sichel, rechte Braue gehoben.
  neugierig: P({
    ink: { c: ink(6, 60) },
    eyes: [
      { x: -17, y: -9, px: 2, py: -2 },
      { x: 25, y: -9, px: 2, py: -2 },
    ],
    brows: [{}, { x: 26, y: -33, rot: -10, o: 1 }],
  }),

  // Grosse runde Augen, beide Brauen hoch, kleiner runder Mund, Farben springen heraus.
  ueberrascht: P({
    ink: { c: ink(12, 0), m: ink(12, 120), y: ink(12, -120) },
    bothEyes: { y: -7, sx: 16 / 14, sy: 1, ps: 1.15, py: -0.5 },
    brows: [{ o: 1 }, { o: 1 }],
    mouth: { kind: 'o' },
  }),

  // Leicht elliptisch, Lider schräg (innen tiefer), kleiner gerader Mund.
  // Der Mund fehlt im Entwurf; er unterscheidet «konzentriert» von «schläfrig».
  konzentriert: P({
    body: { sx: 57 / 60, sy: 63 / 60 },
    bothEyes: { lid: 0.32, tilt: 5, ps: 0.7, py: 1.5 },
    mouth: { kind: 'flat' },
  }),

  // Ungleiche Augen, schräge Braue, Wellenmund, Passerfehler.
  verwirrt: P({
    ink: { c: ink(7, 30), m: ink(4, -150), y: ink(9, -60) },
    eyes: [
      { x: -20, y: -6, sx: 15 / 14, sy: 17 / 16, px: -1 },
      { x: 22, y: -4, sx: 11 / 14, sy: 13 / 16, ps: 0.85, px: 1 },
    ],
    brows: [{ x: -22.5, y: -33, rot: -13, curve: 0.2, o: 1 }, {}],
    mouth: { kind: 'wave' },
  }),

  // Weiche, leicht besorgte Augen (Lider innen höher), kleiner, gelbe Sichel unten.
  mitfuehlend: P({
    figure: { s: 54 / 60 },
    ink: { y: ink(5, 180) },
    bothEyes: { lid: 0.2, tilt: -14, py: 1.5, ps: 0.9 },
  }),

  // Linkes Auge offen, rechtes zwinkert (⌒), Magenta-Sichel rechts.
  zwinkern: P({
    ink: { m: ink(6, 90) },
    eyes: [{}, { lid: 1, closed: 1, arc: 1, ay: -2 }],
    mouth: { kind: 'smile' },
  }),

  // Schwere, hängende Lider, kleine tiefe Pupillen.
  schlaefrig: P({
    bothEyes: { lid: 0.58, ps: 0.55, py: 4, tilt: 0 },
  }),

  // Augen zu (‿), «z z z» steigt auf.
  schlafend: P({
    bothEyes: { lid: 1, closed: 1, arc: -1, ay: -5 },
    extras: { zzz: 1 },
  }),

  // Grosse Glanzaugen mit zweitem Lichtpunkt, breites Lachen, Funken.
  begeistert: P({
    ink: { c: ink(10, -60), m: ink(10, 60), y: ink(10, 180) },
    eyes: [
      { x: -22, y: -6, sx: 16 / 14, sy: 18 / 16, ps: 1.15, glint: 1 },
      { x: 22, y: -6, sx: 16 / 14, sy: 18 / 16, ps: 1.15, glint: 1 },
    ],
    mouth: { kind: 'bigGrin' },
    extras: { sparkles: 1 },
  }),

  // Langer Unterbruch: nur noch ein 30-%-Punkt (heller Tonwert).
  klein: P({ figure: { s: 18 / 60 } }),

  // Pause: Augen ruhig geschlossen (⌒), Cyan-Ring.
  ruhig: P({
    bothEyes: { lid: 1, closed: 1, arc: 1, ay: -3 },
    extras: { ring: 1 },
  }),
};

// ---------------------------------------------------------------------------
// Pose → Darstellung der Bauteile
// ---------------------------------------------------------------------------
// Jedes Bauteil im SVG trägt data-part="…". Für jede Pose berechnen wir pro
// Bauteil eine CSS-Transformation und eine Deckkraft. WICHTIG für weiche
// Übergänge: Die Liste der Transformationsfunktionen eines Bauteils ist immer
// gleich (z. B. immer «translate rotate scale»), nur die Zahlen ändern sich.
export type PartStyle = { transform?: string; opacity?: number };
export type PartStyles = Record<string, PartStyle>;

const n = (v: number) => Math.round(v * 1000) / 1000; // kurze, stabile Zahlen
const px = (v: number) => `${n(v)}px`;

// Lider: Oberlid ist ein Rechteck, dessen Unterkante bei lid = 0 knapp über dem
// Augapfel liegt (−16.5) und bei lid = 1 knapp darunter (+16.5).
const lidY = (lid: number) => -16.5 + 33 * lid;
// Unterlid ist eine Ellipse (Radius 20 × 14); ihre Oberkante wandert von +16.5
// (weg) bis −4 (lachende Augen).
const lowY = (low: number) => 30.5 - 20.5 * low;

function eyeStyles(prefix: string, e: EyePose): PartStyles {
  return {
    [`${prefix}`]: { transform: `translate(${px(e.x)}, ${px(e.y)}) scale(${n(e.sx)}, ${n(e.sy)})` },
    [`${prefix}-pupil`]: { transform: `translate(${px(e.px)}, ${px(e.py)}) scale(${n(e.ps)})` },
    [`${prefix}-glint`]: { opacity: n(e.glint) },
    [`${prefix}-lid`]: { transform: `translate(0px, ${px(lidY(e.lid))}) rotate(${n(e.tilt)}deg)` },
    [`${prefix}-low`]: { transform: `translate(0px, ${px(lowY(e.low))})` },
    [`${prefix}-arc`]: {
      transform: `translate(0px, ${px(e.ay)}) scale(1, ${n(e.arc)})`,
      opacity: n(e.closed),
    },
  };
}

function inkStyle(i: Ink): PartStyle {
  // Erst in Richtung drehen, dann nach «oben» verschieben, dann skalieren.
  return { transform: `rotate(${n(i.a)}deg) translate(0px, ${px(-i.d)}) scale(${n(i.s)})`, opacity: n(i.o) };
}

export function dotPartStyles(p: DotPose): PartStyles {
  const styles: PartStyles = {
    figure: { transform: `translate(${px(p.figure.x)}, ${px(p.figure.y)}) scale(${n(p.figure.s)})` },
    'ink-c': inkStyle(p.ink.c),
    'ink-m': inkStyle(p.ink.m),
    'ink-y': inkStyle(p.ink.y),
    body: { transform: `scale(${n(p.body.sx)}, ${n(p.body.sy)})` },
    // Das Gesicht folgt dem Stauchen/Strecken des Körpers.
    face: { transform: `scale(${n(p.body.sx)}, ${n(p.body.sy)})` },
    ...eyeStyles('eye-l', p.eyes[0]),
    ...eyeStyles('eye-r', p.eyes[1]),
    'brow-l': browStyle(p.brows[0]),
    'brow-r': browStyle(p.brows[1]),
    mouth: { transform: `translate(0px, 18px) scale(${n(p.mouth.s)})` },
    zzz: { opacity: n(p.extras.zzz) },
    sparkles: { opacity: n(p.extras.sparkles) },
    ring: { opacity: n(p.extras.ring) },
  };
  for (const kind of DOT_MOUTHS) {
    if (kind === 'none') continue;
    styles[`mouth-${kind}`] = { opacity: p.mouth.kind === kind ? 1 : 0 };
  }
  return styles;
}

function browStyle(b: BrowPose): PartStyle {
  return {
    transform: `translate(${px(b.x)}, ${px(b.y)}) rotate(${n(b.rot)}deg) scale(1, ${n(b.curve)})`,
    opacity: n(b.o),
  };
}

// ---------------------------------------------------------------------------
// SVG-Markup
// ---------------------------------------------------------------------------
// Münder relativ zum Punkt (0, 18) – die Mund-Gruppe wird dorthin verschoben,
// damit «scale» um die Mundmitte wirkt. Formen aus dem Entwurf.
const MOUTH_SHAPES: Record<Exclude<MouthKind, 'none'>, { d: string; filled: boolean }> = {
  smile: { d: 'M-6 -3 Q0 2 6 -3', filled: false },
  grin: { d: 'M-14 -6 Q0 -4 14 -6 C12 2 6 6 0 6 S-12 2 -14 -6 Z', filled: true },
  bigGrin: { d: 'M-17 -4 Q0 -3 17 -4 C15 6 7 10 0 10 S-15 6 -17 -4 Z', filled: true },
  smirk: { d: 'M-6 -3 Q1 3 7 -4', filled: false },
  o: { d: 'M-4.5 0.5 A4.5 5.5 0 1 1 4.5 0.5 A4.5 5.5 0 1 1 -4.5 0.5 Z', filled: true },
  wave: { d: 'M-7 -1 C-3 -7 2 4 7 -2', filled: false },
  flat: { d: 'M-5 -1 L5 -1', filled: false },
};

const STAR = 'M0 -6 L1.65 -1.65 6 0 1.65 1.65 0 6 -1.65 1.65 -6 0 -1.65 -1.65 Z';

export type DotMarkupOptions = {
  /** Eindeutiger Präfix für die clipPath-IDs (mehrere Dots auf einer Seite). */
  idPrefix?: string;
  /**
   * Feiner Rand um Dot. Standard: CSS-Variable --dot-outline (dot.css setzt sie
   * im Dunkelmodus hell). Für PNG-Bilder eine feste Farbe übergeben.
   */
  outline?: string;
  /** Styles inline schreiben (true für PNGs/Vorschau; die App setzt sie per Player). */
  inlineStyles?: boolean;
  /** Nur dotSvg: anderer Bildausschnitt, z. B. enger für Benachrichtigungen */
  viewBox?: string;
};

function styleAttr(s: PartStyle | undefined, multiply = false): string {
  if (!s) return multiply ? ' style="mix-blend-mode:multiply"' : '';
  const parts: string[] = multiply ? ['mix-blend-mode:multiply'] : [];
  if (s.transform !== undefined) parts.push(`transform:${s.transform}`);
  if (s.opacity !== undefined) parts.push(`opacity:${s.opacity}`);
  return parts.length ? ` style="${parts.join(';')}"` : '';
}

function eyeMarkup(side: 'l' | 'r', clipId: string, st: (part: string) => string): string {
  const p = `eye-${side}`;
  // Reihenfolge = Zeichenreihenfolge: Augapfel, Pupille, Lider (zugeschnitten
  // auf den Augapfel), Bogen für das geschlossene Auge.
  return `<g data-part="${p}"${st(p)}>
  <g clip-path="url(#${clipId})">
    <ellipse rx="14" ry="16" fill="${DOT_COLORS.face}"/>
    <g data-part="${p}-pupil"${st(`${p}-pupil`)}>
      <ellipse cy="0.5" rx="9.5" ry="11.5" fill="${DOT_COLORS.k}"/>
      <circle cx="-3.42" cy="-4.2" r="3.2" fill="${DOT_COLORS.face}"/>
      <circle data-part="${p}-glint"${st(`${p}-glint`)} cx="4" cy="4.5" r="1.5" fill="${DOT_COLORS.face}"/>
    </g>
    <g data-part="${p}-lid"${st(`${p}-lid`)}><rect x="-22" y="-60" width="44" height="60" fill="${DOT_COLORS.k}"/></g>
    <g data-part="${p}-low"${st(`${p}-low`)}><ellipse rx="20" ry="14" fill="${DOT_COLORS.k}"/></g>
  </g>
  <path data-part="${p}-arc"${st(`${p}-arc`)} d="M-10.5 0 Q0 -14 10.5 0" fill="none" stroke="${DOT_COLORS.face}" stroke-width="5" stroke-linecap="round"/>
</g>`;
}

// Inneres Markup des <svg> (ohne das <svg>-Element selbst). Der Inhalt ist
// komplett in diesem Code festgelegt (keine Benutzerdaten), darf also in React
// per dangerouslySetInnerHTML eingesetzt werden.
export function dotInnerMarkup(pose: DotPose, options: DotMarkupOptions = {}): string {
  const prefix = (options.idPrefix ?? 'dot').replace(/[^A-Za-z0-9_-]/g, '');
  const styles = dotPartStyles(pose);
  const st = (part: string) =>
    styleAttr(options.inlineStyles ? styles[part] : undefined, part.startsWith('ink-'));
  const outline = options.outline ?? 'var(--dot-outline, transparent)';
  const clipL = `${prefix}-clip-l`;
  const clipR = `${prefix}-clip-r`;
  const mouths = (Object.keys(MOUTH_SHAPES) as Exclude<MouthKind, 'none'>[])
    .map((kind) => {
      const m = MOUTH_SHAPES[kind];
      const paint = m.filled
        ? `fill="${DOT_COLORS.face}"`
        : `fill="none" stroke="${DOT_COLORS.face}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
      return `<path data-part="mouth-${kind}"${st(`mouth-${kind}`)} d="${m.d}" ${paint}/>`;
    })
    .join('\n    ');
  const brow = (side: 'l' | 'r') =>
    `<path data-part="brow-${side}"${st(`brow-${side}`)} d="M-6 2 Q0 -4 6 2" fill="none" stroke="${DOT_COLORS.face}" stroke-width="5" stroke-linecap="round"/>`;

  // clipPath-Koordinaten gelten im Raum des Elements, das sie verwendet (dem
  // Auge) – sie wachsen also mit, wenn das Auge skaliert wird.
  return `<defs>
  <clipPath id="${clipL}"><ellipse rx="14.2" ry="16.2"/></clipPath>
  <clipPath id="${clipR}"><ellipse rx="14.2" ry="16.2"/></clipPath>
</defs>
<g data-part="breath">
<g data-part="figure"${st('figure')}>
  <circle data-part="ring"${st('ring')} r="66" fill="none" stroke="${DOT_COLORS.c}" stroke-width="3" stroke-opacity="0.6"/>
  <g data-part="inks" style="isolation:isolate">
    <circle data-part="ink-c"${st('ink-c')} r="${DOT_RADIUS}" fill="${DOT_COLORS.c}"/>
    <circle data-part="ink-m"${st('ink-m')} r="${DOT_RADIUS}" fill="${DOT_COLORS.m}"/>
    <circle data-part="ink-y"${st('ink-y')} r="${DOT_RADIUS}" fill="${DOT_COLORS.y}"/>
  </g>
  <circle data-part="body"${st('body')} r="${DOT_RADIUS}" fill="${DOT_COLORS.k}" stroke="${outline}" stroke-width="2.5"/>
  <g data-part="face"${st('face')}>
    ${eyeMarkup('l', clipL, st)}
    ${eyeMarkup('r', clipR, st)}
    ${brow('l')}
    ${brow('r')}
    <g data-part="mouth"${st('mouth')}>
    ${mouths}
    </g>
  </g>
  <g data-part="zzz"${st('zzz')} fill="${DOT_COLORS.extra}" font-family="system-ui, 'Segoe UI', sans-serif" font-weight="600">
    <text data-z="1" x="50" y="-44" font-size="12">z</text>
    <text data-z="2" x="62" y="-58" font-size="16">z</text>
    <text data-z="3" x="77" y="-74" font-size="20">z</text>
  </g>
  <!-- Funken: Position über die äussere Gruppe, damit die CSS-Animation
       (Funkeln) die Lage nicht überschreibt. -->
  <g data-part="sparkles"${st('sparkles')}>
    <g transform="translate(-74 -31)"><path data-star="1" d="${STAR}" fill="${DOT_COLORS.c}"/></g>
    <g transform="translate(72 -39)"><path data-star="2" d="${STAR}" fill="${DOT_COLORS.m}"/></g>
    <g transform="translate(66 49)"><path data-star="3" d="${STAR}" fill="${DOT_COLORS.y}"/></g>
  </g>
</g>
</g>`;
}

// Vollständiges, eigenständiges SVG (für Skripte, PNGs und Vorschau). Die
// Übergangsregeln aus dot.css fehlen hier absichtlich: ein Standbild.
export function dotSvg(pose: DotPose, size: number, options: DotMarkupOptions = {}): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${options.viewBox ?? DOT_VIEWBOX}" width="${size}" height="${size}">
<style>[data-part]{transform-box:view-box;transform-origin:0 0}</style>
${dotInnerMarkup(pose, { inlineStyles: true, ...options })}
</svg>`;
}
