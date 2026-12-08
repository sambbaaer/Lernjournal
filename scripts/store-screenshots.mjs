// Store-Screenshots (docs/STORE.md): startet die gebaute App mit einem frei
// erfundenen Beispielprojekt in einem Temp-Ordner und speichert PNGs nach
// docs/store/screenshots/. Aufruf: npm run build && node scripts/store-screenshots.mjs
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launchApp } from '../e2e/helpers.mjs';

const OUT = path.resolve('docs/store/screenshots');
const WIDTH = 1600;
const HEIGHT = 900;
mkdirSync(OUT, { recursive: true });

const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const list = (items) => ({
  type: 'bulletList',
  content: items.map((t) => ({ type: 'listItem', content: [p(t)] })),
});
const doc = (...content) => ({ type: 'doc', content });

// Frei erfundene Beispielinhalte (Fachrichtung Print), keine echten Betriebe
const JOURNALS = [
  {
    title: 'Gummituch wechseln am Druckwerk',
    date: '2026-11-18',
    place: 'betrieb',
    status: 'completed',
    tags: ['Gummituch', 'Wartung'],
    categories: 2,
    sections: [
      doc(
        p(
          'Beim Fortdruck eines Flyers zeigte sich auf allen Bogen eine helle Stelle. Mein Berufsbildner bat mich, das Gummituch im zweiten Druckwerk zu prüfen und zu wechseln.',
        ),
      ),
      doc(
        list([
          'Maschine gesichert, Schutzvorrichtung geöffnet, Gummituch mit Waschmittel gereinigt.',
          'Quetschfalte gefunden, Gummituch ausgebaut und das neue mit dem Drehmomentschlüssel gespannt.',
          'Unterlage mit der Messuhr kontrolliert und Passer an den Druckmarken geprüft.',
        ]),
        p('Nach 50 Bogen Makulatur stimmte die optische Dichte wieder mit dem Gut zum Druck überein.'),
      ),
      doc(
        p(
          'Ich weiss jetzt, wie sich ein beschädigtes Gummituch im Druckbild zeigt. Nächstes Mal prüfe ich zuerst die Druckabwicklung, bevor ich Farbe nachstelle.',
        ),
      ),
    ],
  },
  {
    title: 'Makulatur beim Einrichten reduzieren',
    date: '2026-11-25',
    place: 'betrieb',
    status: 'draft',
    tags: ['Einrichten'],
    categories: 2,
    sections: [
      doc(p('Ziel: weniger Makulatur beim Einrichten eines vierfarbigen Auftrags.')),
      doc(
        p(
          'Farbzonen aus den Daten der Druckplatte voreingestellt, Feuchtmittel vor dem Start kontrolliert und den Passer früh an den Druckmarken eingestellt.',
        ),
      ),
      doc(p('Statt 180 brauchte ich 110 Bogen bis zum Gut zum Druck.')),
    ],
  },
  {
    title: 'Tonwertzunahme mit dem Densitometer messen',
    date: '2026-10-29',
    place: 'schule',
    status: 'completed',
    tags: ['Farbmessung'],
    categories: 3,
    sections: [
      doc(p('Im Unterricht haben wir die Tonwertzunahme eines Testdrucks gemessen.')),
      doc(
        p(
          'Mit dem Densitometer die optische Dichte der Volltöne und der 40 %- und 80 %-Felder gemessen und die Werte mit der Druckkennlinie verglichen.',
        ),
      ),
      doc(p('Die Rasterweite beeinflusst die Tonwertzunahme stärker, als ich dachte.')),
    ],
  },
  {
    title: 'Papier klimatisieren und Laufrichtung prüfen',
    date: '2026-09-16',
    place: 'betrieb',
    status: 'completed',
    tags: ['Papier'],
    categories: 1,
    sections: [
      doc(p('Ein neuer Bedruckstoff kam kalt aus dem Lager und wellte sich an der Kante.')),
      doc(
        p(
          'Palette 24 Stunden im Drucksaal gelagert, Laufrichtung von Papier mit der Reissprobe bestimmt und das Flächengewicht kontrolliert.',
        ),
      ),
      doc(p('Ohne Klimatisierung hätte es Probleme beim Papiertransport gegeben.')),
    ],
  },
  {
    title: 'Druckbogen ausschiessen für eine Broschüre',
    date: '2026-12-02',
    place: 'schule',
    status: 'draft',
    tags: ['Druckvorstufe'],
    categories: 0,
    sections: [
      doc(p('Eine 16-seitige Broschüre im Format A5 sollte auf einem Druckbogen SRA3 Platz finden.')),
      doc(
        p(
          'Mit dem Standbogen ausgeschossen, Anschnitt und Greiferrand berücksichtigt, Nutzen berechnet und die Bogenwendung festgelegt.',
        ),
      ),
      doc(p('Der Schön- und Widerdruck mit Umschlagen spart eine Druckplatte.')),
    ],
  },
];

const { app, page } = await launchApp();
await app.evaluate(
  ({ BrowserWindow }, size) => {
    const win = BrowserWindow.getAllWindows()[0];
    win.unmaximize();
    win.setContentSize(size.w, size.h);
    win.center();
  },
  { w: WIDTH, h: HEIGHT },
);

const result = await page.evaluate(async (journals) => {
  const api = window.lernjournal;
  const must = (r) => {
    if (!r.ok) throw new Error(JSON.stringify(r));
    return r.data;
  };
  const taxonomy = must(await api.taxonomy.addSuggestions());
  const ids = [];
  for (const j of journals) {
    const created = must(await api.journal.create());
    const sections = created.sections.map((s, i) => ({ ...s, doc: j.sections[i] ?? s.doc }));
    must(
      await api.journal.updateMeta({
        id: created.id,
        meta: { title: j.title, workDate: j.date, learningPlace: j.place, schoolYearOverride: null },
      }),
    );
    must(await api.journal.updateSections({ id: created.id, sections }));
    must(await api.journal.setTags({ id: created.id, names: j.tags }));
    must(
      await api.journal.setCategories({
        id: created.id,
        categoryIds: [taxonomy.categories[j.categories].id],
      }),
    );
    if (j.status !== 'draft') must(await api.journal.setStatus({ id: created.id, status: j.status }));
    ids.push(created.id);
  }
  must(await api.journal.link({ id: ids[0], otherId: ids[1] }));
  return ids;
}, JOURNALS);

// Renderer neu laden, damit Listen und Start die Beispieldaten zeigen
await page.reload();
await page.waitForSelector('[aria-label="Hauptnavigation"]');
const nav = (name) =>
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name, exact: true });
const shot = async (name) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, name) });
  console.log('gespeichert:', name);
};

await nav('Start').click();
await page.locator('.home-view').waitFor();
await shot('01-start.png');

await nav('Journale').click();
await page.getByRole('row', { name: /Gummituch wechseln/ }).waitFor();
await shot('02-journale.png');

await page.getByRole('row', { name: /Gummituch wechseln/ }).dblclick();
await page.getByLabel('Titel des Journals').waitFor();
await page.getByRole('list', { name: 'Fachbegriffe' }).waitFor();
await page.mouse.click(5, HEIGHT - 5); // Fokus aus dem Titel
await shot('03-journal.png');

// Abschnitte und Fachbegriffe zusammen zeigen: erster Abschnitt oben
await page.getByRole('heading', { name: 'Auftrag / Ausgangslage' }).evaluate((h) => {
  h.scrollIntoView({ block: 'start' });
});
await shot('04-journal-fachbegriffe.png');

await page
  .getByRole('list', { name: 'Fachbegriffe' })
  .getByRole('button', { name: 'Optische Dichte' })
  .click();
await page.getByText(/Automatisch erkannt/).waitFor();
await shot('05-fachbuch-fachbegriff.png');

await page.getByRole('combobox', { name: 'Journale durchsuchen' }).fill('Passer');
await page.getByRole('combobox', { name: 'Journale durchsuchen' }).press('Enter');
await page
  .getByRole('status')
  .filter({ hasText: /Treffer für «Passer»/ })
  .waitFor();
await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());
await shot('06-fachbuch-suche.png');

console.log(`${result.length} Beispieljournale, Screenshots in ${OUT}`);
await app.close();
