// Store-Screenshots (docs/STORE.md): startet die gebaute App mit einem frei
// erfundenen Beispielprojekt in einem Temp-Ordner und speichert PNGs nach
// docs/store/screenshots/. Aufruf: npm run build && node scripts/store-screenshots.mjs
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launchApp } from '../e2e/helpers.mjs';

// --release speichert die Serie für den aktuellen Store-Eintrag separat.
const release = process.argv.includes('--release');
const windows = process.argv.includes('--windows');
const OUT = path.resolve(
  release ? 'docs/store/0.5.3' : windows ? 'docs/store/windows' : 'docs/store/screenshots',
);
const WIDTH = release ? 1792 : 1600;
const HEIGHT = release ? 1008 : 900;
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
    categories: 6,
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
    categories: 4,
    sections: [
      doc(
        p(
          'Beim letzten Flyer brauchte ich 180 Bogen, bis die Farben stimmten. Beim Nachdruck wollte ich mit weniger Makulatur auskommen.',
        ),
      ),
      doc(
        p(
          'Ich habe die Farbzonen mit den Daten aus der Druckvorstufe voreingestellt. Am ersten Bogen habe ich den Passer geprüft und die optische Dichte am Druckkontrollstreifen gemessen.',
        ),
      ),
      doc(
        p(
          'Diesmal genügten 110 Bogen. Das sind 70 weniger. Beim nächsten Auftrag möchte ich die Messwerte der ersten Bogen vergleichen.',
        ),
      ),
    ],
  },
  {
    title: 'Tonwertzunahme mit dem Densitometer messen',
    date: '2026-10-29',
    place: 'schule',
    status: 'completed',
    tags: ['Farbmessung'],
    categories: 4,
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
    categories: 2,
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
    categories: 3,
    sections: [
      doc(p('Für eine 16-seitige A5-Broschüre sollte ich die Seitenfolge am Falzmuster prüfen.')),
      doc(
        p(
          'Mit dem Standbogen ausgeschossen, Anschnitt und Greiferrand berücksichtigt, Nutzen berechnet und die Bogenwendung festgelegt.',
        ),
      ),
      doc(p('Am gefalzten Muster habe ich sofort gesehen, welche Seiten auf dem Kopf standen.')),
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

const result = await page.evaluate(
  async ({ journals, markQv }) => {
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
          meta: {
            title: j.title,
            workDate: j.date,
            learningPlace: j.place,
            schoolYearOverride: markQv ? 2 : null,
          },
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
      ids.push(created.id);
    }
    must(await api.journal.link({ id: ids[0], otherId: ids[1] }));
    // Verknüpfungen vor dem Schreibschutz abgeschlossener Journale anlegen.
    for (const [index, j] of journals.entries()) {
      if (j.status !== 'draft') must(await api.journal.setStatus({ id: ids[index], status: j.status }));
    }
    if (markQv) {
      for (const id of [ids[0], ids[2]]) must(await api.journal.setQvSelected({ id, selected: true }));
    }
    return ids;
  },
  { journals: JOURNALS, markQv: release },
);

// Renderer neu laden, damit Listen und Start die Beispieldaten zeigen
await page.reload();
await page.waitForSelector('[aria-label="Hauptnavigation"]');
const nav = (name) =>
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name, exact: true });
const shot = async (name) => {
  await page.mouse.move(5, HEIGHT - 5);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(600);
  await page.screenshot({ scale: 'css', path: path.join(OUT, name) });
  console.log('gespeichert:', name);
};

if (release) {
  try {
    page.setDefaultTimeout(8000);
    await page.setViewportSize({ width: WIDTH, height: HEIGHT });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page
      .getByRole('region', { name: 'Wie oft soll ich auftauchen?' })
      .getByRole('button', { name: /Lebendig/ })
      .click();
    await page.getByTestId('dot-button').waitFor();
    await nav('Start').click();
    await page.locator('.home-view').waitFor();
    await shot('01-start.png');

    await nav('Journale').click();
    await page.getByRole('row', { name: /Gummituch wechseln/ }).waitFor();
    await page.getByRole('row', { name: /Gummituch wechseln/ }).click();
    await shot('06-journale.png');

    await page.getByRole('row', { name: /Gummituch wechseln/ }).dblclick();
    await page.getByLabel('Titel des Journals').waitFor();
    await page.getByRole('list', { name: 'Fachbegriffe' }).waitFor();
    await page.mouse.click(5, HEIGHT - 5); // Fokus aus dem Titel
    await shot('02-journal.png');

    await page
      .getByRole('list', { name: 'Fachbegriffe' })
      .getByRole('button', { name: 'Optische Dichte' })
      .click();
    await page.getByText(/Automatisch erkannt/).waitFor();
    await shot('05-fachbuch-fachbegriff.png');

    await nav('Export').click();
    await page.getByRole('button', { name: 'Eigene Auswahl', exact: true }).click();
    await page.getByRole('button', { name: 'Mehrere Journale', exact: true }).click();
    await page.getByLabel('Titel auf der Titelseite').fill('Meine Lernberichte im zweiten Lehrjahr');
    for (const name of [/Papier klimatisieren/, /Tonwertzunahme mit/, /Gummituch wechseln/]) {
      await page.getByRole('checkbox', { name }).check();
    }
    await shot('08-export.png');
    await page.keyboard.press('Escape');
    await nav('üK-Arbeiten').click();
    await page.getByRole('button', { name: 'üK-Arbeit 1 von 3 anlegen' }).click();
    await page.getByLabel('Thema der üK-Arbeit').fill('Farbführung im Bogenoffset');
    await page.getByLabel('Hauptthema', { exact: true }).fill('Druckqualität beurteilen');
    await page.getByLabel('üK', { exact: true }).fill('Bogenoffsetdruck');
    await page.getByLabel('Klasse', { exact: true }).fill('MT 25');
    await page.getByLabel('Schule', { exact: true }).fill('Berufsfachschule');
    await page.getByLabel('Abgabetermin', { exact: true }).fill('2027-01-15');
    await page
      .getByRole('textbox', { name: 'Vorwort', exact: true })
      .fill(
        'Wie erkenne ich, ob ein Druckbogen zu viel Farbe hat? Im üK habe ich meinen ersten Eindruck mit den Messwerten am Druckkontrollstreifen verglichen.',
      );
    await page
      .getByRole('textbox', { name: 'Zielformulierungen', exact: true })
      .fill(
        'Ich vergleiche drei Druckbogen unter Normlicht und prüfe mit dem Densitometer, ob die Messwerte zu meinem visuellen Eindruck passen.',
      );
    await page
      .getByRole('textbox', { name: 'Hauptteil', exact: true })
      .fill(
        'Für meinen Vergleich habe ich drei Bogen aus dem gleichen Auftrag nebeneinandergelegt. Unter Normlicht wirkte das Blau auf dem zweiten Bogen deutlich dunkler.',
      );
    await page.keyboard.press('Control+s');
    await page.getByRole('button', { name: 'Gespeichert', exact: true }).waitFor();
    await page.mouse.click(5, HEIGHT - 5);
    await page.locator('#document').evaluate((e) => (e.scrollTop = 0));
    await shot('07-uek.png');
    await nav('Einstellungen').click();
    await page.getByLabel('Farbschema').selectOption('dark');
    await nav('Journale').click();
    await page.getByRole('row', { name: /Makulatur beim Einrichten/ }).dblclick();
    await page.getByRole('button', { name: 'Schreibzeit', exact: true }).click();
    await page.getByRole('button', { name: '25 Min.' }).click();
    const bar = page.getByRole('group', { name: 'Schreibzeit' });
    await bar.getByRole('timer').waitFor();
    await page.getByRole('textbox', { name: 'Durchführung', exact: true }).click();
    await page.getByRole('tab', { name: 'Einfügen', exact: true }).click();
    await page.waitForTimeout(4000);
    await shot('04-schreibzeit.png');
    await bar.getByText('Stopp').click();
    await nav('Einstellungen').click();
    await page.getByLabel('Farbschema').selectOption('light');
    await nav('Journale').click();
    await page.getByRole('row', { name: /Makulatur beim Einrichten/ }).dblclick();
    const article = page.getByRole('article', { name: 'Journal' });
    await article.getByRole('textbox', { name: 'Durchführung' }).click();
    await article.getByText('Einfügen', { exact: true }).click();
    await page.getByRole('button', { name: 'Zeichnung / Druck-Schema …' }).click();
    const editor = page.getByRole('dialog', { name: 'Zeichnung erstellen' });
    await editor.getByRole('combobox').first().selectOption('offset-unit');
    await page.keyboard.press('F11');
    await editor.getByRole('button', { name: 'Zurück' }).waitFor();
    await page.mouse.click(WIDTH * 0.78, HEIGHT * 0.5);
    await shot('03-druckschema.png');
  } finally {
    await app.close();
  }
} else if (windows) {
  // Bestehende Bilder der veröffentlichten Version unverändert lassen.
  try {
    await page.setViewportSize({ width: WIDTH, height: HEIGHT });
    await nav('Start').click();
    await page.getByTestId('dot-dock').waitFor();
    await shot('01-dot.png');
    await nav('Journale').click();
    await page.getByRole('row', { name: /Makulatur beim Einrichten/ }).dblclick();
    await page.getByRole('button', { name: 'Schreibzeit', exact: true }).click();
    await shot('02-schreibzeit.png');
    await page.getByRole('button', { name: '25 Min.' }).click();
    const bar = page.getByRole('group', { name: 'Schreibzeit' });
    await bar.getByRole('timer').waitFor();
    await page.getByRole('textbox', { name: 'Durchführung', exact: true }).click();
    await page.getByRole('tab', { name: 'Einfügen', exact: true }).click();
    await page.waitForTimeout(4000);
    await shot('03-schreibmodus.png');
    await bar.getByText('Stopp').click();
    const article = page.getByRole('article', { name: 'Journal' });
    await article.getByRole('textbox', { name: 'Durchführung' }).click();
    await article.getByText('Einfügen', { exact: true }).click();
    await page.getByRole('button', { name: 'Zeichnung / Druck-Schema …' }).click();
    const editor = page.getByRole('dialog', { name: 'Zeichnung erstellen' });
    await editor.getByRole('combobox').first().selectOption('offset-unit');
    await page.keyboard.press('F11');
    await editor.getByRole('button', { name: 'Zurück' }).waitFor();
    await shot('04-zeichnung.png');
  } finally {
    await app.close();
  }
} else {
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
}
