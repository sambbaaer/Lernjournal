// «Inhalt als Startinhalt übernehmen» nach dem Verschieben von Abschnitten
// (Fehler: Inhalt wurde nach Position statt nach Ursprung zugeordnet).
import { describe, expect, it } from 'vitest';
import { EMPTY_DOCUMENT } from '@shared/journal';
import { withStartContent } from './template-actions';

const doc = (text: string) => ({
  type: 'doc' as const,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

describe('withStartContent', () => {
  const content = [
    { heading: 'Auftrag', doc: doc('A') },
    { heading: 'Durchführung', doc: doc('B') },
  ];

  it('ordnet den Inhalt dem Ursprung zu, auch nach dem Verschieben', () => {
    const rows = [
      { key: '2', heading: 'Durchführung', doc: EMPTY_DOCUMENT, source: 1 },
      { key: 'neu', heading: 'Neuer Abschnitt', doc: EMPTY_DOCUMENT },
      { key: '1', heading: 'Auftrag', doc: EMPTY_DOCUMENT, source: 0 },
    ];
    const out = withStartContent(rows, content);
    expect(out.map((r) => r.doc)).toEqual([doc('B'), EMPTY_DOCUMENT, doc('A')]);
    expect(out.map((r) => r.key)).toEqual(['2', 'neu', '1']);
  });

  it('ohne Inhalt: alle Abschnitte leer', () => {
    const rows = [{ key: '1', heading: 'Auftrag', doc: doc('A'), source: 0 }];
    expect(withStartContent(rows, null)[0]!.doc).toEqual(EMPTY_DOCUMENT);
  });
});
