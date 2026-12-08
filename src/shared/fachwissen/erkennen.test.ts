import { describe, expect, it } from 'vitest';
import { FACHBEGRIFFE } from './begriffe';
import { LEISTUNGSZIELE } from './bildungsplan';
import { begriffsIndex, erkenneBegriffe, fachbegriff, leistungsziel, verwandteJournale } from './erkennen';

describe('Fachbegriffe erkennen', () => {
  it('findet Begriffe als ganze Wörter, auch mit Endungen', () => {
    const ids = erkenneBegriffe(
      'Heute habe ich den Druckbogens-Stand und zwei Druckbogen geprüft. Dann Feuchtwasser.',
    );
    expect(ids).toContain('druckbogen');
    expect(ids).toContain('feuchtmittel'); // Synonym
  });

  it('findet keine Wortteile in fremden Wörtern', () => {
    expect(erkenneBegriffe('Die Nachpassermarke …')).not.toContain('passer');
    expect(erkenneBegriffe('Raster')).not.toContain('rasterweite');
  });

  it('Verb «nutzen» zählt nicht, Nomen «Nutzen» schon', () => {
    expect(erkenneBegriffe('Wir nutzen die Maschine.')).not.toContain('nutzen');
    expect(erkenneBegriffe('Vier Nutzen auf dem Bogen.')).toContain('nutzen');
  });

  it('Abkürzungen nur in genauer Schreibweise', () => {
    expect(erkenneBegriffe('Das GzD kam zurück.')).toContain('gzd');
    expect(erkenneBegriffe('gzd')).not.toContain('gzd');
    expect(erkenneBegriffe('Der pH-Wert lag bei 5.')).toContain('ph-wert');
    expect(erkenneBegriffe('Umrechnung in CMYK')).toContain('subtraktive-farbmischung');
  });

  it('Mehrwortbegriffe, ß und Zeilenumbrüche', () => {
    expect(erkenneBegriffe('Der Kunde gab das Gut zum\nDruck.')).toContain('gzd');
    expect(erkenneBegriffe('Ausschießen nach Schema')).toContain('ausschiessen');
    // Adjektiv am Anfang klein im Satz
    expect(erkenneBegriffe('Wir massen die optische Dichte der Volltöne.')).toContain('optische-dichte');
    expect(erkenneBegriffe('Bei additiver Farbmischung')).toEqual([]);
    expect(erkenneBegriffe('die additive Farbmischung am Bildschirm')).toContain('additive-farbmischung');
    // Name als Wortform, auch wenn er nicht unter den Formen stand
    expect(erkenneBegriffe('Das Feuchtmittel vor dem Start kontrolliert.')).toContain('feuchtmittel');
    // Gross geschriebene Abkürzung bleibt genau
    expect(erkenneBegriffe('Der ph-wert stimmt')).not.toContain('ph-wert');
    expect(erkenneBegriffe('Der pH-Wert stimmt')).toContain('ph-wert');
  });

  it('leerer Text ergibt nichts', () => {
    expect(erkenneBegriffe('')).toEqual([]);
  });

  it('Daten sind stimmig: Verweise, Leistungsziele, eindeutige Formen', () => {
    const ids = new Set(FACHBEGRIFFE.map((b) => b.id));
    const formen = new Map<string, string>();
    for (const b of FACHBEGRIFFE) {
      expect(b.formen.length).toBeGreaterThan(0);
      for (const s of b.siehe) expect(ids.has(s)).toBe(true);
      for (const z of b.ziele) expect(LEISTUNGSZIELE[z], `${b.id} → ${z}`).toBeDefined();
      for (const f of b.formen) {
        const k = f.toLowerCase();
        expect(formen.get(k) ?? b.id, `Form «${f}»`).toBe(b.id);
        formen.set(k, b.id);
      }
    }
    expect(fachbegriff('ausschiessen')?.kurz).toMatch(/Druckbogen/);
    expect(leistungsziel('d5.2')).toMatchObject({ stufe: 'K3', kompetenz: expect.stringMatching(/Nutzen/) });
  });

  it('verwandte Journale: mehr gemeinsame Begriffe zuerst, ohne sich selbst', () => {
    const index = begriffsIndex([
      { id: 'a', terms: ['passer', 'gummituch', 'makulatur'] },
      { id: 'b', terms: ['passer', 'gummituch'] },
      { id: 'c', terms: ['makulatur'] },
      { id: 'd', terms: [] },
      { id: 'x', terms: ['passer'] },
    ]);
    const r = verwandteJournale(index, 'a', (id) => id !== 'x');
    expect(r.map((x) => x.id)).toEqual(['b', 'c']);
    expect(r[0]!.gemeinsam).toEqual(['passer', 'gummituch']);
  });
});
