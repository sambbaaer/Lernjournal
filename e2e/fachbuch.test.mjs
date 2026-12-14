// E2E: Fachbuch und Volltextsuche (AJ-11) – Titel, Text, Bildlegenden und
// Schlagwörter finden (Umlaute egal), Themenansichten, Tastatur, Suche bleibt
// beim Zurückkehren erhalten, Suchindex neu aufbauen, nach Neustart.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { launchApp, openJournalDetails, runAxe, waitForNewSave } from './helpers.mjs';

let app;
let page;
let dir;

before(async () => {
  ({ app, page, dir } = await launchApp());
});
after(async () => {
  await app?.close();
});

const nav = (name) =>
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name, exact: true });
const chapters = () => page.getByRole('list', { name: 'Kapitel' });
const chapterSelect = () => page.getByRole('combobox', { name: 'Kapitel wählen' });
const contents = () => page.getByRole('button', { name: 'Inhaltsverzeichnis', exact: true });
const saved = () => page.getByTestId('statusbar-live').getByText('Gespeichert').waitFor();
const editor = (name) => page.getByRole('textbox', { name, exact: true });
const title = () => page.getByLabel('Titel des Journals');
const searchBox = () => page.getByRole('combobox', { name: 'Journale durchsuchen' });
const preview = () => page.getByRole('listbox', { name: 'Journaltreffer' });
const hits = () => page.getByRole('list', { name: 'Treffer' });
const hit = (name) => hits().getByRole('button', { name });

async function newJournal(name) {
  await page.keyboard.press('Control+N');
  await title().fill(name);
  await saved();
}

// Suchbegriff eingeben und warten, bis die Anzahl Treffer für GENAU diesen Begriff dasteht
async function search(q) {
  await searchBox().fill(q);
  await searchBox().press('Enter');
  await page
    .getByRole('status')
    .filter({ hasText: new RegExp(`^\\d+ Treffer für «${q}»`) })
    .waitFor();
}

test('Journale mit Text, Bildlegende, Schlagwort und Kategorie anlegen', async () => {
  await newJournal('Kühlung der Druckmaschine');
  await waitForNewSave(page, async () => {
    await editor('Durchführung').click();
    await page.keyboard.type('Farbmessung mit dem Spektralfotometer. ');
  });
  // Bild mit Legende
  await page.getByRole('tab', { name: 'Einfügen', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('tabpanel').getByRole('button', { name: 'Bild' }).click();
  await (await chooser).setFiles(path.resolve('e2e/fixtures/bild.webp'));
  await waitForNewSave(page, async () => {
    await page.getByLabel('Bildlegende').fill('Kontrollstreifen am Bogen');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Fertig.');
  });
  // Schlagwort und Kategorie
  await openJournalDetails(page);
  await waitForNewSave(page, async () => {
    await page
      .getByRole('article', { name: 'Journal' })
      .getByLabel('Schlagwörter', { exact: true })
      .fill('Offset');
    await page.keyboard.press('Enter');
  });
  await page.getByRole('button', { name: 'Auswählen' }).click();
  await waitForNewSave(page, () =>
    page
      .getByRole('group', { name: 'Kategorien für dieses Journal' })
      .getByLabel(/^e – Ausführen von Druckaufträgen/)
      .check(),
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Als abgeschlossen markieren', exact: true }).click();
  await page.getByRole('button', { name: 'Wieder als Entwurf', exact: true }).waitFor();

  await newJournal('Papier lagern');
  await waitForNewSave(page, async () => {
    await editor('Reflexion').click();
    await page.keyboard.type('Luftfeuchtigkeit im Lager beachten.');
  });
});

test('Globale Suche startet im Editor und findet Titel, Text, Bildlegende und Schlagwort', async () => {
  await editor('Auftrag / Ausgangslage').fill('Rakelwinkel vor dem Probedruck prüfen.');
  await page.keyboard.press('Control+Shift+F');
  await searchBox().waitFor();
  await page.waitForFunction(() => document.activeElement?.id === 'global-search');
  assert.equal(await title().inputValue(), 'Papier lagern');
  await searchBox().fill('Rakelw');
  const newlySaved = preview().getByRole('option', { name: /Papier lagern/ });
  await newlySaved.waitFor();
  assert.match(await newlySaved.textContent(), /Rakelwinkel/);

  await search('kuehlung');
  await hit(/Kühlung der Druckmaschine/).waitFor();
  assert.equal(await hits().locator('mark').first().textContent(), 'Kühlung');

  await search('SPEKTRAL');
  assert.match(await hit(/Kühlung/).textContent(), /Spektralfotometer.*Gefunden in: Text/s);
  // Markiert wird genau der gesuchte Teil
  assert.equal(await hits().locator('mark').first().textContent(), 'Spektral');

  await search('kontrollstreif');
  assert.match(await hit(/Kühlung/).textContent(), /Bildlegende: Kontrollstreifen am Bogen/);

  // Wortteil in zusammengesetztem Wort; zu kurze Eingabe sucht noch nicht
  await search('maschine');
  assert.equal(await hits().locator('mark').first().textContent(), 'maschine');
  await searchBox().fill('UV');
  await page.getByRole('status').filter({ hasText: 'Suchbegriffe ab 3 Zeichen eingeben.' }).waitFor();

  await search('offset');
  assert.match(await hit(/Kühlung/).textContent(), /Gefunden in: Schlagwort/);

  await search('Lagerhalle');
  await page.getByText('Keine Treffer für «Lagerhalle»').waitFor();

  await search('luftfeucht');
  const results = await runAxe(page);
  assert.deepEqual(results, [], JSON.stringify(results, null, 2));
});

test('Themenansichten: Kategorie, «Ohne Kategorie», Schlagwort; Suche im Thema', async () => {
  await page.getByRole('button', { name: /Suche zurücksetzen/ }).click();
  await contents().click();
  await page.getByRole('heading', { name: 'Register A–Z' }).waitFor();

  await chapters()
    .getByRole('button', { name: /^e – Ausführen von Druckaufträgen/ })
    .click();
  await page.getByRole('heading', { name: 'e – Ausführen von Druckaufträgen', level: 2 }).waitFor();
  const journalsList = page.getByRole('list', { name: 'Journale' });
  assert.equal(await journalsList.getByRole('button').count(), 1);
  assert.match(await journalsList.textContent(), /Kühlung der Druckmaschine/);
  // Verwandte Schlagwörter des Themas
  await page.getByRole('button', { name: /^Offset \(1\)/ }).waitFor();

  await chapterSelect().selectOption({ label: 'Ohne Kategorie' });
  assert.match(await journalsList.textContent(), /Papier lagern/);
  assert.doesNotMatch(await journalsList.textContent(), /Kühlung/);

  // Die globalen Treffer lassen sich auf das Thema e einschränken.
  await search('luft');
  await chapterSelect().selectOption({
    label: await chapterSelect()
      .locator('option', { hasText: /^e – Ausführen/ })
      .textContent(),
  });
  await page.getByText(/1 weiterer Treffer ausserhalb von «e – Ausführen/).waitFor();
  await page.getByRole('button', { name: 'In allen Journalen suchen' }).click();
  await hit(/Papier lagern/).waitFor();

  const results = await runAxe(page);
  assert.deepEqual(results, [], JSON.stringify(results, null, 2));
});

test('Globale Direktwahl öffnet mit Pfeiltaste und Enter ein Journal', async () => {
  await nav('Einstellungen').click();
  await page.keyboard.press('Control+f');
  await searchBox().fill('luft');
  await preview()
    .getByRole('option', { name: /Papier lagern/ })
    .waitFor();
  await page.keyboard.press('ArrowDown');
  assert.equal(
    await preview()
      .getByRole('option', { name: /Papier lagern/ })
      .getAttribute('aria-selected'),
    'true',
  );
  await page.keyboard.press('Enter');
  await title().waitFor();
  assert.equal(await title().inputValue(), 'Papier lagern');

  await nav('Fachbuch').click();
  assert.equal(await searchBox().inputValue(), 'luft');
  await hit(/Papier lagern/).waitFor();
});

test('Fachbuch zeigt abgeschlossene Journale vor Entwürfen und öffnet sie zum Lesen', async () => {
  await page.getByRole('searchbox', { name: 'Im Fachbuch suchen' }).fill('');
  await contents().click();
  if (process.env.LJ_SCREENSHOTS)
    await page.screenshot({ path: path.join(process.env.LJ_SCREENSHOTS, 'fachbuch-uebersicht.png') });
  await chapters()
    .getByRole('button', { name: /^Alle Journale/ })
    .click();
  const list = page.getByRole('list', { name: 'Journale', exact: true });
  const [complete, draft] = await list.getByRole('button').allTextContents();
  assert.match(complete, /Kühlung der Druckmaschine.*Abgeschlossen/);
  assert.match(draft, /Papier lagern.*Entwurf/);
  await list.getByRole('button', { name: /Kühlung der Druckmaschine/ }).click();
  const reader = page.getByRole('article', { name: 'Kühlung der Druckmaschine' });
  await reader.getByRole('heading', { name: 'Durchführung' }).waitFor();
  await reader.getByText('Kontrollstreifen am Bogen').waitFor();
  await reader.locator('img').waitFor();
  assert.equal(await reader.locator('[contenteditable="true"]').count(), 0);
  assert.deepEqual(await runAxe(page), []);
  if (process.env.LJ_SCREENSHOTS)
    await page.screenshot({ path: path.join(process.env.LJ_SCREENSHOTS, 'fachbuch-lesen.png') });
  await page.getByRole('button', { name: /Nächster Eintrag.*Papier lagern/ }).click();
  const draftReader = page.getByRole('article', { name: 'Papier lagern' });
  await draftReader.getByText(/Luftfeuchtigkeit im Lager/).waitFor();
  assert.equal(await draftReader.locator('[contenteditable="true"]').count(), 0);
  await page.getByRole('button', { name: /Vorheriger Eintrag.*Kühlung/ }).click();
  await reader.waitFor();
  await page.getByRole('button', { name: 'Zur Übersicht' }).click();
  await list.waitFor();
});

test('Suchindex neu aufbauen (Einstellungen) und Suche nach Neustart', async () => {
  await nav('Einstellungen').click();
  await page.getByRole('tab', { name: 'Projekt & Daten', exact: true }).click();
  await page.getByRole('button', { name: 'Suchindex neu aufbauen' }).click();
  await page.getByTestId('statusbar-live').getByText('Suchindex neu aufgebaut (2 Journale).').waitFor();

  await app.close();
  ({ app, page } = await launchApp({ dir }));
  await page.keyboard.press('Control+Shift+F');
  await search('kontrollstreifen');
  await hit(/Kühlung der Druckmaschine/).waitFor();
});
