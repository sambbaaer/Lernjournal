// E2E: «Neues Journal» auf der Startseite legt sofort ein Journal an und öffnet
// es (wie Strg+N) – Regressionstest: der Knopf wechselte nur in die Journalseite.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchApp, runAxe } from './helpers.mjs';

let app;
let page;

before(async () => {
  ({ app, page } = await launchApp());
});
after(async () => {
  await app?.close();
});

const nav = (name) =>
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name }).click();
const journalCount = () =>
  page.evaluate(async () => {
    const res = await window.lernjournal.journal.list({ includeArchived: true });
    return res.ok ? res.data.length : -1;
  });

async function clickStartNewJournal() {
  await nav('Start');
  const start = page.locator('.home-view');
  await start.waitFor();
  await start.getByRole('button', { name: 'Neues Journal', exact: true }).click();
}

test('Startseite ohne Journale: «Neues Journal» legt ein Journal an, Fokus im leeren Titel', async () => {
  const before = await journalCount();
  assert.equal(before, 0);
  await nav('Start');
  const start = page.locator('.home-view');
  await start.getByText(/Starte dein erstes Journal/).waitFor();
  await start.getByText(/Startet mit der Vorlage «/).waitFor();
  assert.deepEqual(await runAxe(page), [], 'Startseite ohne Journale');
  await clickStartNewJournal();
  const title = page.getByLabel('Titel des Journals');
  await title.waitFor();
  await page.getByRole('article', { name: 'Journal' }).waitFor();
  assert.equal(await title.inputValue(), '');
  await page.waitForFunction(() => document.activeElement?.id === 'journal-title');
  assert.equal(await journalCount(), before + 1);
});

test('Startseite mit Journalen: erneuter Klick legt ein weiteres Journal an', async () => {
  const title = page.getByLabel('Titel des Journals');
  await title.fill('Farbabstimmung am Leitstand');
  await page.keyboard.press('Control+S');
  const before = await journalCount();

  await clickStartNewJournal();
  await page.getByRole('article', { name: 'Journal' }).waitFor();
  await page.waitForFunction(
    () =>
      document.activeElement?.id === 'journal-title' &&
      /** @type {HTMLInputElement} */ (document.activeElement).value === '',
  );
  assert.equal(await journalCount(), before + 1);
});

test('Startseite: «Mit Vorlage …» öffnet die Vorlagenwahl', async () => {
  await nav('Start');
  await page
    .locator('.home-view')
    .getByRole('button', { name: /Mit Vorlage/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Journalvorlage wählen' });
  await dialog.waitFor();
  const before = await journalCount();
  await dialog.getByRole('button', { name: 'Freier Eintrag' }).click();
  await dialog.waitFor({ state: 'detached' });
  await page.getByRole('article', { name: 'Journal' }).getByRole('textbox', { name: 'Inhalt' }).waitFor();
  assert.equal(await journalCount(), before + 1);
  // Unverändert würde es beim Verlassen verworfen (SPEC v1.27) – Titel setzen
  await page.getByLabel('Titel des Journals').fill('Freier Eintrag zur Farbführung');
  await page.keyboard.press('Control+S');
  await page.getByTestId('statusbar-live').getByText('Gespeichert', { exact: true }).waitFor();
});

test('Startseite: «Neues Journal» nutzt die eigene Standardvorlage (wie Strg+N)', async () => {
  const ok = await page.evaluate(async () => {
    const saved = await window.lernjournal.template.save({
      name: 'Druckauftrag',
      description: '',
      baseTemplate: 'report',
      sections: [
        { heading: 'Auftrag', doc: { type: 'doc', content: [{ type: 'paragraph' }] } },
        { heading: 'Druckdaten', doc: { type: 'doc', content: [{ type: 'paragraph' }] } },
      ],
    });
    if (!saved.ok) return saved;
    return window.lernjournal.template.setDefault({ ref: saved.data.id });
  });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const before = await journalCount();
  await clickStartNewJournal();
  const article = page.getByRole('article', { name: 'Journal' });
  await article.getByRole('textbox', { name: 'Druckdaten' }).waitFor();
  assert.equal(await journalCount(), before + 1);
});
