// Nur für Tests: ein Ersatz für das Dot-SVG ohne Browser (Vitest läuft in Node).
// Es bildet genau das nach, was der Player braucht: Bauteile über data-part
// finden, Inline-Styles setzen, CSS-Variablen und Klassen.
import { DOT_NEUTRAL, dotPartStyles } from './dot-rig';

// Alle Bauteile, die das Rig kennt (aus den Styles der Grundpose)
export const DOT_PARTS_FOR_TEST = Object.keys(dotPartStyles(DOT_NEUTRAL));

type FakePart = { dataset: { part: string }; style: { transform: string; opacity: string } };

export function fakeSvg() {
  const parts = new Map<string, FakePart>(
    DOT_PARTS_FOR_TEST.map((name) => [
      name,
      { dataset: { part: name }, style: { transform: '', opacity: '' } },
    ]),
  );
  const vars = new Map<string, string>();
  const classes = new Set<string>();
  const el = {
    querySelectorAll: () => ({ forEach: (fn: (p: FakePart) => void) => parts.forEach((p) => fn(p)) }),
    style: { setProperty: (k: string, v: string) => vars.set(k, v) },
    classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) },
    getBoundingClientRect: () => ({}),
  } as unknown as SVGSVGElement;
  const part = (name: string): FakePart => {
    const p = parts.get(name);
    if (!p) throw new Error(`Bauteil ${name} fehlt`);
    return p;
  };
  return { el, vars, classes, part };
}
