// Akzentfarben im Stil von Pantone-Farbfächern (nur Bildschirmannäherung).
//
// Jede Farbe hat einen Referenzton (das Farbfeld) und eine Nummer. Die Nummern
// und Namen sind ein Augenzwinkern für Polygraf*innen – sie müssen nicht exakt
// zum Farbton passen. Die eigentlichen Oberflächenfarben (Text, Knöpfe,
// Auswahl) werden aus dem Referenzton berechnet, sodass die Kontraste in hell
// und dunkel immer stimmen (siehe accent-color.test.ts).
//
// IDs nie ändern: Sie stehen in den gespeicherten Einstellungen.

export const ACCENT_COLORS = [
  { id: 'brick', pms: '7609 C', name: 'Ziegelrot', hex: '#8a4234' },
  { id: 'warm-red', pms: '032 C', name: 'Signalrot', hex: '#ef3340' },
  { id: 'swiss-red', pms: '485 C', name: 'Schweizerrot', hex: '#da291c' },
  { id: 'raspberry', pms: '7433 C', name: 'Himbeerrot', hex: '#96395e' },
  { id: 'rhodamine', pms: 'Rhodamine Red C', name: 'Rhodamin', hex: '#e10098' },
  { id: 'purple', pms: 'Purple C', name: 'Violett', hex: '#bb29bb' },
  { id: 'lavender', pms: '668 C', name: 'Lavendel', hex: '#6d5387' },
  { id: 'blue-072', pms: '072 C', name: 'Ultramarin', hex: '#10069f' },
  { id: 'reflex-blue', pms: 'Reflex Blue C', name: 'Reflexblau', hex: '#001489' },
  { id: 'royal-blue', pms: '286 C', name: 'Königsblau', hex: '#214bb8' },
  { id: 'ink', pms: '2374 C', name: 'Tintenblau', hex: '#405878' },
  { id: 'process-cyan', pms: 'Process Cyan C', name: 'Prozesscyan', hex: '#00a3e0' },
  { id: 'turquoise', pms: '326 C', name: 'Türkis', hex: '#1bb3a9' },
  { id: 'petrol', pms: '7715 C', name: 'Petrol', hex: '#20636a' },
  { id: 'green', pms: 'Green C', name: 'Grün', hex: '#00ab84' },
  { id: 'sage', pms: '5615 C', name: 'Salbeigrün', hex: '#4b624e' },
  { id: 'process-yellow', pms: 'Process Yellow C', name: 'Prozessgelb', hex: '#fedd00' },
  { id: 'amber', pms: '1235 C', name: 'Bernstein', hex: '#ffbc27' },
  { id: 'ochre', pms: '140 C', name: 'Ocker', hex: '#855a20' },
  { id: 'orange-021', pms: '021 C', name: 'Leuchtorange', hex: '#fe5000' },
  { id: 'orange', pms: '165 C', name: 'Orange', hex: '#f96732' },
  { id: 'slate', pms: '425 C', name: 'Schiefer', hex: '#53575d' },
] as const;

export type AccentColor = (typeof ACCENT_COLORS)[number]['id'];
export const DEFAULT_ACCENT: AccentColor = 'brick';

export function isAccentColor(value: unknown): value is AccentColor {
  return ACCENT_COLORS.some(({ id }) => id === value);
}

export function accentLabel(id: AccentColor): string {
  const color = ACCENT_COLORS.find((c) => c.id === id)!;
  return `PMS ${color.pms}`;
}

// --- Farbrechnung (OKLCH) ----------------------------------------------------

type Rgb = [number, number, number]; // 0…1, sRGB (gamma)

function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function rgbToHex(rgb: Rgb): string {
  return `#${rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function rgbToOklch([r, g, b]: Rgb): [number, number, number] {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}

// Liefert null, wenn die Farbe ausserhalb von sRGB liegt
function oklchToRgb(L: number, C: number, h: number): Rgb | null {
  const A = C * Math.cos(h);
  const B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  if (lin.some((c) => c < -1e-4 || c > 1 + 1e-4)) return null;
  return lin.map((c) => toGamma(Math.min(1, Math.max(0, c)))) as Rgb;
}

// Farbton behalten, Buntheit so weit nötig senken, bis die Farbe darstellbar ist
function inGamut(L: number, C: number, h: number): string {
  let lo = 0;
  let hi = C;
  let best = oklchToRgb(L, 0, h)!;
  const direct = oklchToRgb(L, C, h);
  if (direct) return rgbToHex(direct);
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const rgb = oklchToRgb(L, mid, h);
    if (rgb) {
      best = rgb;
      lo = mid;
    } else hi = mid;
  }
  return rgbToHex(best);
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLinear) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Hellste (dark=false) bzw. dunkelste Variante des Farbtons, die gegen alle
// Hintergründe mindestens `ratio` erreicht.
function readable(hex: string, against: string[], ratio: number, dark: boolean, maxChroma: number): string {
  const [, C, h] = rgbToOklch(hexToRgb(hex));
  const chroma = Math.min(C, maxChroma);
  const ok = (L: number) => against.every((bg) => contrast(inGamut(L, chroma, h), bg) >= ratio);
  // dark=false: von hell nach dunkel suchen (Text auf hellem Grund)
  let lo = dark ? 0.5 : 0.05;
  let hi = dark ? 0.98 : 0.75;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (dark ? ok(mid) : !ok(mid)) hi = mid;
    else lo = mid;
  }
  return inGamut(dark ? hi : lo, chroma, h);
}

function tint(hex: string, L: number, maxChroma: number): string {
  const [, C, h] = rgbToOklch(hexToRgb(hex));
  return inGamut(L, Math.min(C, maxChroma), h);
}

// --- Grundtöne ---------------------------------------------------------------
//
// Flächen, Rahmen und Schrift sind keine festen Beige-/Brauntöne mehr, sondern
// Graustufen mit einem Hauch des Akzent-Farbtons. Helligkeit (L) und höchste
// Buntheit (C) entsprechen den früheren Werten, damit Kontraste und Wirkung
// gleich bleiben – nur der Farbstich folgt der gewählten Farbe.
const NEUTRALS = {
  // [hell L, hell C, dunkel L, dunkel C]
  canvas: [0.954, 0.009, 0.223, 0.006],
  surface: [0.994, 0.005, 0.258, 0.007],
  ribbon: [0.969, 0.009, 0.241, 0.006],
  paper: [0.916, 0.022, 0.287, 0.013],
  hover: [0.937, 0.0125, 0.305, 0.01],
  pressed: [0.903, 0.017, 0.351, 0.014],
  border: [0.853, 0.019, 0.38, 0.011],
  borderSubtle: [0.905, 0.016, 0.33, 0.008],
  borderStrong: [0.579, 0.023, 0.641, 0.024],
  ink: [0.275, 0.012, 0.947, 0.008],
  inkMuted: [0.468, 0.023, 0.794, 0.017],
  inkDisabled: [0.518, 0.022, 0.662, 0.018],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export type NeutralKey = keyof typeof NEUTRALS;

function neutrals(hex: string, dark: boolean): Record<NeutralKey, string> {
  return Object.fromEntries(
    Object.entries(NEUTRALS).map(([key, [lL, lC, dL, dC]]) => [
      key,
      dark ? tint(hex, dL, dC) : tint(hex, lL, lC),
    ]),
  ) as Record<NeutralKey, string>;
}

// Flächen, auf denen Akzentschrift stehen kann
export const TEXT_BACKGROUNDS = ['surface', 'canvas', 'ribbon', 'paper', 'hover'] as const;

type PaletteKey =
  | NeutralKey
  | 'accent'
  | 'accentStrong'
  | 'action'
  | 'actionHover'
  | 'selected'
  | 'contextTab'
  // Titelleiste: farbige Fläche aus dem Farbton (auch für die nativen
  // Fensterknöpfe, siehe WindowTitleBar.tsx und app:setTitleBarColor)
  | 'titlebar'
  | 'titlebarInk'
  | 'titlebarMuted'
  | 'titlebarField'
  | 'titlebarBorder'
  | 'titlebarFocus';

export type AccentPalette = {
  reference: string;
  light: Record<PaletteKey, string>;
  dark: Record<PaletteKey, string>;
};

type TitleBarKey = Extract<PaletteKey, `titlebar${string}`>;

const lightInk = (hex: string) => tint(hex, 0.975, 0.012);
const darkInk = (hex: string) => tint(hex, 0.24, 0.04);

// Warme Töne (Orange bis Gelbgrün) werden im dunklen Modus fast grau, sonst
// ergäbe die dunkle Fläche Braun oder Oliv
function isWarm(h: number): boolean {
  const deg = ((h * 180) / Math.PI + 360) % 360;
  return deg >= 45 && deg <= 115;
}

function titleBarSet(
  hex: string,
  titlebar: string,
  titlebarField: string,
  ink: string,
  inkIsDark: boolean,
): Record<TitleBarKey, string> {
  const against = [titlebar, titlebarField];
  return {
    titlebar,
    titlebarInk: ink,
    // Helle Schrift: hellste passende Variante; dunkle Schrift: dunkelste
    titlebarMuted: readable(hex, against, 4.8, !inkIsDark, 0.035),
    titlebarField,
    titlebarBorder: readable(hex, against, 3.2, !inkIsDark, 0.06),
    titlebarFocus: inkIsDark ? tint(hex, 0.3, 0.08) : tint(hex, 0.88, 0.08),
  };
}

// Heller Modus: die Akzentfarbe selbst, so kräftig und so nah am Farbfeld wie
// möglich. Zwei Varianten: helle Schrift (Fläche nötigenfalls abgedunkelt) oder
// dunkle Schrift (Fläche nötigenfalls aufgehellt). Gewählt wird die, die den
// Farbton weniger verändert – so wird Orange nicht zu Rostbraun und Gelb nicht
// zu Oliv. Helle Schrift hat bei kleiner Abweichung Vorrang (ruhiger).
const LIGHT_INK_TOLERANCE = 0.13;

function titleBarLight(hex: string): Record<TitleBarKey, string> {
  const [refL, C, h] = rgbToOklch(hexToRgb(hex));
  const chroma = Math.min(C, 0.2);
  const bar = (L: number) => inGamut(L, chroma, h);
  const readableOn = (ink: string, field: (L: number) => string) => (L: number) =>
    contrast(ink, bar(L)) >= 4.8 && contrast(ink, field(L)) >= 4.8;

  const light = lightInk(hex);
  const lightField = (L: number) => inGamut(L + 0.05, chroma * 0.8, h);
  const lightOk = readableOn(light, lightField);
  let La = Math.min(refL, 0.65);
  while (La > 0.2 && !lightOk(La)) La -= 0.005;

  const dark = darkInk(hex);
  const darkField = (L: number) => inGamut(Math.min(L + 0.04, 0.97), chroma * 0.6, h);
  const darkOk = readableOn(dark, darkField);
  let Lb = Math.min(Math.max(refL, 0.55), 0.92);
  while (Lb < 0.95 && !darkOk(Lb)) Lb += 0.005;

  const devLight = refL - La;
  const devDark = Lb - refL;
  if (devLight <= LIGHT_INK_TOLERANCE || devLight <= devDark || !darkOk(Lb))
    return titleBarSet(hex, bar(La), lightField(La), light, false);
  return titleBarSet(hex, bar(Lb), darkField(Lb), dark, true);
}

// Dunkler Modus: gedämpfte, dunkle Fläche im Farbton (passt zum Graphit)
function titleBarDark(hex: string): Record<TitleBarKey, string> {
  const [, , h] = rgbToOklch(hexToRgb(hex));
  const maxChroma = isWarm(h) ? 0.03 : 0.07;
  return titleBarSet(hex, tint(hex, 0.3, maxChroma), tint(hex, 0.35, maxChroma * 0.8), lightInk(hex), false);
}

const cache = new Map<string, AccentPalette>();

export function accentPalette(hex: string): AccentPalette {
  const hit = cache.get(hex);
  if (hit) return hit;
  const ln = neutrals(hex, false);
  const dn = neutrals(hex, true);
  const lightSelected = tint(hex, 0.935, 0.04);
  const lightContext = tint(hex, 0.915, 0.045);
  const darkSelected = tint(hex, 0.33, 0.045);
  const darkContext = tint(hex, 0.35, 0.05);
  const light = TEXT_BACKGROUNDS.map((k) => ln[k]);
  const dark = TEXT_BACKGROUNDS.map((k) => dn[k]);
  const palette: AccentPalette = {
    reference: hex,
    light: {
      ...ln,
      accent: readable(hex, [...light, lightSelected], 4.8, false, 0.2),
      accentStrong: readable(hex, [...light, lightSelected, lightContext], 7.2, false, 0.16),
      action: readable(hex, ['#ffffff'], 5.6, false, 0.2),
      actionHover: readable(hex, ['#ffffff'], 7.5, false, 0.2),
      selected: lightSelected,
      contextTab: lightContext,
      ...titleBarLight(hex),
    },
    dark: {
      ...dn,
      accent: readable(hex, [...dark, darkSelected], 6, true, 0.14),
      accentStrong: readable(hex, [...dark, darkSelected, darkContext], 9, true, 0.1),
      action: readable(hex, ['#ffffff'], 5, false, 0.16),
      actionHover: readable(hex, ['#ffffff'], 6.5, false, 0.16),
      selected: darkSelected,
      contextTab: darkContext,
      ...titleBarDark(hex),
    },
  };
  cache.set(hex, palette);
  return palette;
}

// CSS-Name je Palettenwert: accentStrong → --lj-accent-strong
const cssName = (key: string) => `--lj-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

// CSS für alle Akzentfarben: wird einmal beim Start als <style> eingefügt.
export function accentStylesheet(): string {
  return ACCENT_COLORS.map(({ id, hex }) => {
    const { reference, light: l, dark: d } = accentPalette(hex);
    const selector = id === DEFAULT_ACCENT ? `:root, [data-accent='${id}']` : `[data-accent='${id}']`;
    const vars = (Object.keys(l) as PaletteKey[])
      .map((k) => `  ${cssName(k)}: light-dark(${l[k]}, ${d[k]});`)
      .join('\n');
    return `${selector} {\n  --lj-reference: ${reference};\n${vars}\n}`;
  }).join('\n');
}

// Farben für die nativen Windows-Fensterknöpfe (Minimieren, Maximieren,
// Schliessen): dieselbe Fläche wie die Titelleiste im aktiven Modus.
export function titleBarOverlayColors(
  id: AccentColor,
  dark: boolean,
): { color: string; symbolColor: string } {
  const color = ACCENT_COLORS.find((c) => c.id === id) ?? ACCENT_COLORS[0];
  const palette = accentPalette(color.hex)[dark ? 'dark' : 'light'];
  return { color: palette.titlebar, symbolColor: palette.titlebarInk };
}

export function installAccentStylesheet(doc: Document = document): void {
  if (doc.getElementById('lj-accents')) return;
  const style = doc.createElement('style');
  style.id = 'lj-accents';
  style.textContent = accentStylesheet();
  // Vor styles.css einfügen? Nein: Die Regeln stehen nur hier, Reihenfolge egal.
  doc.head.append(style);
}
