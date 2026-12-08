import { describe, expect, it } from 'vitest';
import { ipcContract, TitleBarColorSchema } from '@shared/ipc';
import {
  ACCENT_COLORS,
  TEXT_BACKGROUNDS,
  accentPalette,
  accentStylesheet,
  contrast,
  isAccentColor,
  titleBarOverlayColors,
} from './accent-color';

describe('Akzentfarben', () => {
  it('haben eindeutige IDs und Nummern', () => {
    expect(new Set(ACCENT_COLORS.map((c) => c.id)).size).toBe(ACCENT_COLORS.length);
    expect(new Set(ACCENT_COLORS.map((c) => c.pms)).size).toBe(ACCENT_COLORS.length);
  });

  it('kennen weiterhin alle früher gespeicherten Farben', () => {
    for (const id of [
      'brick',
      'ochre',
      'ink',
      'slate',
      'sage',
      'petrol',
      'lavender',
      'raspberry',
      'amber',
      'orange',
      'royal-blue',
      'turquoise',
    ])
      expect(isAccentColor(id)).toBe(true);
  });

  it.each(ACCENT_COLORS.map((c) => [c.id, c.hex] as const))(
    '%s erfüllt die Kontraste (WCAG AA)',
    (_id, hex) => {
      const { light, dark } = accentPalette(hex);
      for (const p of [light, dark]) {
        const backgrounds = TEXT_BACKGROUNDS.map((k) => p[k]);
        for (const bg of [...backgrounds, p.selected, p.contextTab])
          expect(contrast(p.accent, bg)).toBeGreaterThanOrEqual(4.5);
        // Grundtöne im Farbton der Akzentfarbe: Schrift bleibt gut lesbar
        for (const bg of backgrounds) {
          expect(contrast(p.ink, bg)).toBeGreaterThanOrEqual(7);
          expect(contrast(p.inkMuted, bg)).toBeGreaterThanOrEqual(4.5);
        }
        // Eingabefelder und Knöpfe: Rahmen sichtbar (WCAG 1.4.11)
        expect(contrast(p.borderStrong, p.surface)).toBeGreaterThanOrEqual(3);
      }
      for (const bg of [light.selected, light.contextTab])
        expect(contrast(light.accentStrong, bg)).toBeGreaterThanOrEqual(7);
      for (const action of [light.action, light.actionHover, dark.action, dark.actionHover])
        expect(contrast('#ffffff', action)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(ACCENT_COLORS.flatMap((c) => [[c.id, c.hex, 'hell'] as const, [c.id, c.hex, 'dunkel'] as const]))(
    '%s: Titelleiste %s erfüllt die Kontraste (WCAG AA)',
    (_id, hex, mode) => {
      const p = accentPalette(hex)[mode === 'hell' ? 'light' : 'dark'];
      for (const bg of [p.titlebar, p.titlebarField]) {
        // Text: Name, Kontext, Suchfeld, Platzhalter
        expect(contrast(p.titlebarInk, bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.titlebarMuted, bg)).toBeGreaterThanOrEqual(4.5);
        // Nicht-Text: Rahmen des Suchfelds und Fokusrand (WCAG 1.4.11)
        expect(contrast(p.titlebarBorder, bg)).toBeGreaterThanOrEqual(3);
        expect(contrast(p.titlebarFocus, bg)).toBeGreaterThanOrEqual(3);
      }
      for (const c of Object.values(p)) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    },
  );

  it('liefert die Farben für die nativen Fensterknöpfe je Modus', () => {
    const light = titleBarOverlayColors('royal-blue', false);
    const dark = titleBarOverlayColors('royal-blue', true);
    expect(light.color).not.toBe(dark.color);
    expect(contrast(light.color, light.symbolColor)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark.color, dark.symbolColor)).toBeGreaterThanOrEqual(4.5);
    expect(titleBarOverlayColors('brick', false).color).not.toBe(light.color);
  });

  it('IPC app:setTitleBarColor nimmt nur #rrggbb an', () => {
    const ok = { color: '#1a2B3c', symbolColor: '#ffffff' };
    expect(ipcContract['app:setTitleBarColor'].request.safeParse(ok).success).toBe(true);
    for (const bad of [
      { color: 'red', symbolColor: '#ffffff' },
      { color: '#fff', symbolColor: '#ffffff' },
      { color: '#1a2b3c80', symbolColor: '#ffffff' },
      { color: 'rgb(0,0,0)', symbolColor: '#ffffff' },
      { color: '#1a2b3c; background: url(x)', symbolColor: '#ffffff' },
      { color: '#1a2b3c' },
      { ...ok, height: 80 },
      undefined,
    ])
      expect(TitleBarColorSchema.safeParse(bad).success).toBe(false);
    for (const { id } of ACCENT_COLORS)
      for (const dark of [false, true])
        expect(TitleBarColorSchema.safeParse(titleBarOverlayColors(id, dark)).success).toBe(true);
  });

  it('erzeugt für jede Farbe eine Regel', () => {
    const css = accentStylesheet();
    for (const { id } of ACCENT_COLORS) expect(css).toContain(`[data-accent='${id}']`);
    expect(css).toMatch(/^:root, \[data-accent='brick'\]/);
    expect(css).toContain('--lj-titlebar: light-dark(');
    expect(css).toContain('--lj-ink-muted: light-dark(');
    expect(css).toContain('--lj-border-strong: light-dark(');
  });

  it('Titelleiste bleibt in der Akzentfarbe: Gelb wird nicht zu Oliv, Orange nicht zu Braun', () => {
    const hue = (hex: string) => {
      const n = Number.parseInt(hex.slice(1), 16);
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      return { r, g, b, max: Math.max(r, g, b) };
    };
    // Prozessgelb: helle, gelbe Leiste mit dunkler Schrift
    const yellow = accentPalette('#fedd00').light;
    expect(hue(yellow.titlebar).max).toBeGreaterThan(200);
    expect(contrast(yellow.titlebarInk, '#000000')).toBeLessThan(contrast(yellow.titlebarInk, '#ffffff'));
    // Leuchtorange: bleibt ein kräftiges Orange (Rot deutlich über Blau)
    const orange = hue(accentPalette('#fe5000').light.titlebar);
    expect(orange.r).toBeGreaterThan(170);
    expect(orange.r - orange.b).toBeGreaterThan(120);
  });

  it('Grundtöne folgen dem Farbton der Akzentfarbe', () => {
    const blue = accentPalette('#214bb8').light;
    const red = accentPalette('#da291c').light;
    expect(blue.canvas).not.toBe(red.canvas);
    const n = (hex: string) => Number.parseInt(hex.slice(1), 16);
    // Blau: Fläche bläulich (B > R), Rot: rötlich (R > B)
    expect(n(blue.canvas) & 255).toBeGreaterThan(n(blue.canvas) >> 16);
    expect(n(red.canvas) >> 16).toBeGreaterThan(n(red.canvas) & 255);
  });
});
