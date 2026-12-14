// E2E: Update 0.4.0 (AJ-35–AJ-39) – neues Journal erst nach Änderung als
// Entwurf, Speichern-Symbol in der Titelleiste, Journalkopf, Fachbegriffe im
// Journal und im Fachbuch, Ausschalten in den Einstellungen.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchApp, runAxe, waitForNewSave } from './helpers.mjs';

let app;
let page;

before(async () => {
  ({ app, page } = await launchApp());
});
after(async () => {
  await app?.close();
});

const nav = (name) =>
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name, exact: true });
const title = () => page.getByLabel('Titel des Journals');
const article = () => page.getByRole('article', { name: 'Journal' });
const journalCount = () =>
  page.evaluate(async () => {
    const res = await window.lernjournal.journal.list({ includeArchived: true });
    return res.ok ? res.data.length : -1;
  });

test('Unverändertes neues Journal wird beim Verlassen verworfen, kein Entwurf', async () => {
  assert.equal(await journalCount(), 0);
  await page.keyboard.press('Control+N');
  await title().waitFor();
  await article().getByText('Neu', { exact: true }).waitFor();
  await article()
    .getByText(/Wird zum Entwurf, sobald du etwas schreibst/)
    .waitFor();
  // Speichern-Symbol: noch nichts zu speichern
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  await page.getByText(/Noch nichts zu speichern/).waitFor();
  await nav('Start').click();
  await page.waitForFunction(async () => {
    const res = await window.lernjournal.journal.list({ includeArchived: true });
    return res.ok && res.data.length === 0;
  });
  await nav('Journale').click();
  await page.getByText(/Noch keine Journale/).waitFor();
});

test('Eine Änderung macht das neue Journal zum Entwurf; Speichern-Symbol meldet «Keine offenen Änderungen»', async () => {
  await page.keyboard.press('Control+N');
  await title().waitFor();
  await waitForNewSave(page, () => title().fill('Gummituch wechseln an der Bogenoffsetmaschine'));
  await waitForNewSave(page, async () => {
    await page.getByRole('textbox', { name: 'Durchführung', exact: true }).click();
    await page.keyboard.type('Das Gummituch hatte eine Quetschfalte, darum gab es Makulatur. ');
  });
  assert.equal(await article().getByText('Neu', { exact: true }).count(), 0);
  const save = page.getByRole('button', { name: 'Speichern', exact: true });
  await save.click();
  await page.locator('.window-titlebar-button[data-saved="true"]').waitFor();
  await page.getByText(/Keine offenen Änderungen/).waitFor();
  await page.locator('.window-titlebar-button[data-saved="true"]').waitFor({ state: 'detached' });
  await nav('Start').click();
  await nav('Journale').click();
  await page.getByText('Gummituch wechseln an der Bogenoffsetmaschine').first().waitFor();
  assert.equal(await journalCount(), 1);
});

test('Journalkopf: alle Aktionen in einer Zeile unter den Angaben', async () => {
  await page.getByRole('row', { name: /Gummituch wechseln an der Bogenoffsetmaschine/ }).dblclick();
  await title().waitFor();
  const toolbar = article().getByRole('toolbar', { name: 'Journal-Aktionen' });
  await toolbar.waitFor();
  const status = article()
    .getByRole('button', { name: /abgeschlossen/i })
    .first();
  const [a, b] = await Promise.all([status.boundingBox(), toolbar.boundingBox()]);
  assert.ok(a && b);
  // Gleiche Zeile (bei 1280 px Breite), Status links von den Symbolen
  assert.ok(Math.abs(a.y + a.height / 2 - (b.y + b.height / 2)) < 8, JSON.stringify({ a, b }));
  assert.ok(a.x < b.x);
});

test('Fachbegriffe im Journal und im Fachbuch', async () => {
  const terms = page.getByRole('list', { name: 'Fachbegriffe' });
  await terms.getByRole('button', { name: 'Gummituch' }).waitFor();
  await terms.getByRole('button', { name: 'Makulatur' }).waitFor();

  // Zweites Journal mit gemeinsamem Begriff → «Passt dazu»
  await page.keyboard.press('Control+N');
  await title().waitFor();
  await waitForNewSave(page, () => title().fill('Makulatur beim Einrichten reduzieren'));
  await page.getByRole('list', { name: 'Fachbegriffe' }).getByRole('button', { name: 'Makulatur' }).waitFor();
  await page.getByText('Passt dazu').waitFor();
  await page
    .getByRole('complementary', { name: /Fachbegriffe in diesem Journal/ })
    .getByRole('button', { name: /Gummituch wechseln an der Bogenoffsetmaschine/ })
    .waitFor();

  // Begriff anklicken → Fachbuch mit Erklärung und beiden Journalen
  await page.getByRole('list', { name: 'Fachbegriffe' }).getByRole('button', { name: 'Makulatur' }).click();
  await page.getByRole('heading', { name: /Makulatur/, level: 2 }).waitFor();
  await page.getByText(/Automatisch erkannt/).waitFor();
  const list = page.getByRole('list', { name: 'Journale' });
  await list.getByRole('button', { name: /Makulatur beim Einrichten reduzieren/ }).waitFor();
  await list.getByRole('button', { name: /Gummituch wechseln/ }).waitFor();
  await page.getByRole('button', { name: 'Fachbegriffe A–Z' }).click();
  await page
    .getByRole('list', { name: 'Fachbegriffe mit G' })
    .getByRole('button', { name: /Gummituch/ })
    .waitFor();
  const letters = page.getByRole('navigation', { name: 'Fachbegriffe nach Anfangsbuchstaben' });
  await letters.getByRole('button', { name: 'M', exact: true }).click();
  assert.equal(
    await page
      .getByRole('heading', { name: 'M', exact: true })
      .evaluate((element) => element === document.activeElement),
    true,
  );
  assert.equal(await page.getByRole('button', { name: /Passer/ }).count(), 0);
  const results = await runAxe(page);
  assert.deepEqual(results, [], JSON.stringify(results, null, 2));
});

test('Einstellungen: Fachbegriffe ausschalten blendet alles aus', async () => {
  await nav('Einstellungen').click();
  const box = page.getByRole('checkbox', { name: /Fachbegriffe automatisch erkennen/ });
  assert.equal(await box.isChecked(), true);
  await box.uncheck();
  await nav('Fachbuch').click();
  await page.getByRole('heading', { name: 'Register A–Z' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Fachbegriffe', exact: true }).count(), 0);
  await nav('Einstellungen').click();
  await box.check();
});
