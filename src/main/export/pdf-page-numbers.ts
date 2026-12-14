// Die Seiten kennt erst der Chromium-Drucker. Sein erster Durchlauf liefert
// die benannten Ziele und den Seitenbaum für unsere internen Links. Gelesen
// werden ausschliesslich die von Chromium erzeugten PDF-Bytes.
export function pdfAnchorPages(pdf: Uint8Array): Map<string, number> {
  const text = Buffer.from(pdf).toString('latin1');
  const objects = new Map<string, string>();
  for (const match of text.matchAll(/^(\d+) 0 obj\r?\n([^]*?)^endobj\b/gm)) {
    const dictionary = match[2]!.split(/\r?\nstream\b/, 1)[0]!;
    objects.set(match[1]!, dictionary);
  }
  const catalog = [...objects.values()].find((value) => /\/Type\s*\/Catalog\b/.test(value));
  const root = catalog?.match(/\/Pages\s+(\d+) 0 R/)?.[1];
  if (!root) return new Map();
  const pages = new Map<string, number>();
  const seen = new Set<string>();
  function visit(id: string) {
    if (seen.has(id)) return;
    seen.add(id);
    const object = objects.get(id) ?? '';
    if (/\/Type\s*\/Page\b/.test(object)) pages.set(id, pages.size + 1);
    else
      for (const kid of object.match(/\/Kids\s*\[([^\]]*)\]/)?.[1]?.matchAll(/(\d+) 0 R/g) ?? [])
        visit(kid[1]!);
  }
  visit(root);

  const result = new Map<string, number>();
  // Skia schreibt Ziele als PDF-Namen. Die alternative Namenstabelle benutzt
  // Literal-Strings. Unsere Ziel-IDs bestehen nur aus ASCII-Zeichen.
  for (const dictionary of objects.values()) {
    for (const match of dictionary.matchAll(
      /(?:\/([a-zA-Z0-9_#-]+)|\(([a-zA-Z0-9_-]+)\))\s*\[\s*(\d+) 0 R\s+\/XYZ\b/g,
    )) {
      const name = (match[1] ?? match[2]!).replace(/#([0-9a-f]{2})/gi, (_, hex: string) =>
        String.fromCharCode(parseInt(hex, 16)),
      );
      const page = pages.get(match[3]!);
      if (page) result.set(name, page);
    }
  }
  return result;
}

export function withPdfPageNumbers(html: string, pdf: Uint8Array): string {
  const pages = pdfAnchorPages(pdf);
  return html.replace(
    /(data-page-for="([a-zA-Z0-9_-]+)">)–(?=<\/span>)/g,
    (original, start: string, id: string) => {
      const page = pages.get(id);
      return page === undefined ? original : `${start}${page}`;
    },
  );
}
