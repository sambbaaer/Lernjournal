// Skripte für das verborgene Umwandlungsfenster: eingesetzter Text darf das
// Skript nicht verändern (Fehler: «$&», «$'» usw. galten als Ersetzungsmuster).
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ BrowserWindow: class {} }));

const { fillScript, svgRasterScript } = await import('./image-convert');

describe('Umwandlungsskript', () => {
  it('übernimmt Sonderzeichen im SVG unverändert', () => {
    const svg = `<svg><text>Preis 5$' und $& und $$ und __W__</text></svg>`;
    const script = svgRasterScript(svg, 400.4, 300);
    expect(script).toContain(`const svg = ${JSON.stringify(svg)};`);
    expect(script).toContain('const w = 400, h = 300');
    // Das Skript bleibt gültiges JavaScript
    expect(() => new Function(`return ${script}`)).not.toThrow();
  });

  it('lässt unbekannte Platzhalter stehen', () => {
    expect(fillScript('a __X__ b __Y__', { X: '$`' })).toBe('a $` b __Y__');
  });
});
