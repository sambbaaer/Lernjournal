// E2E: Journale anlegen, bearbeiten, Status, duplizieren, archivieren, löschen (AJ-05).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchApp, openJournalDetails, runAxe } from './helpers.mjs';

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
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name }).click();
const live = () => page.getByTestId('statusbar-live');

test('Vorlagen sind mit Tastatur bedienbar und erzeugen die passende Journalseite', async () => {
  const button = page.getByRole('button', { name: 'Vorlagen' });
  const dialog = page.getByRole('dialog', { name: 'Journalvorlage wählen' });
  const choose = async (name) => {
    await button.click();
    await dialog.getByRole('button', { name }).click();
    await dialog.waitFor({ state: 'detached' });
  };
  await button.focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  assert.deepEqual(await runAxe(page), [], 'Vorlagenauswahl');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await button.evaluate((el) => el === document.activeElement), true);

  await choose('Freier Eintrag');
  const article = page.getByRole('article', { name: 'Journal' });
  await article.getByRole('textbox', { name: 'Inhalt' }).waitFor();
  assert.equal(await article.locator('[contenteditable="true"]').count(), 1);

  await choose('Arbeitsablauf');
  const steps = article.getByRole('textbox', { name: 'Arbeitsschritte' });
  await steps.locator('ol li').waitFor();

  await choose('Maschinenwerte');
  const title = page.getByLabel('Titel des Journals');
  await title.fill('Maschinendaten Bogenoffset');
  const table = article.getByRole('textbox', { name: 'Kennwerte' }).getByRole('table');
  const values = table.getByRole('row', { name: /Maximale Geschwindigkeit/ }).getByRole('cell');
  await values.nth(1).click();
  await page.keyboard.type('15000');
  await page.keyboard.press('Control+S');
  await live().getByText('Gespeichert').waitFor();
  await nav('Journale');
  const row = page.getByRole('row', { name: /Maschinendaten Bogenoffset.*Maschinenwerte/ });
  await row.dblclick();
  await table.getByRole('cell', { name: '15000' }).waitFor();

  await nav('Start');
});

test('Strg+N legt ein Journal an; Titel und Metadaten werden automatisch gespeichert', async () => {
  await page.keyboard.press('Control+N');
  const title = page.getByLabel('Titel des Journals');
  await title.waitFor();
  // Neues Journal: Cursor steht direkt im Titel
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'journal-title');
  await title.fill('Plattenwechsel an der Bogenoffset');
  await openJournalDetails(page);
  await page.getByLabel('Lernort').selectOption('uek');
  await live().getByText('Gespeichert').waitFor();
  assert.equal(await page.title(), 'Plattenwechsel an der Bogenoffset – Lernjournal');
  assert.deepEqual(await runAxe(page), [], 'Dokumentansicht');

  await nav('Journale');
  const row = page.getByRole('row', { name: /Plattenwechsel an der Bogenoffset/ });
  await row.waitFor();
  assert.match(await row.textContent(), /üK/);
  assert.match(await row.textContent(), /Entwurf/);
});

test('Beschriftete Abschlussaktion im Journalkopf markiert und öffnet den Entwurf erneut', async () => {
  await page.getByRole('row', { name: /Plattenwechsel/ }).dblclick();
  const journal = page.getByRole('article', { name: 'Journal' });
  const complete = journal.getByRole('button', { name: 'Als abgeschlossen markieren', exact: true });
  const draft = journal.getByRole('button', { name: 'Wieder als Entwurf', exact: true });
  await complete.waitFor();
  assert.equal((await complete.innerText()).trim(), 'Als abgeschlossen markieren');
  assert.equal(
    await journal
      .getByRole('toolbar', { name: 'Journal-Aktionen' })
      .getByRole('button', { name: 'Als abgeschlossen markieren', exact: true })
      .count(),
    0,
  );
  const body = journal.getByRole('textbox', { name: 'Durchführung' });
  await body.fill('Platte gewechselt und kontrolliert.');
  await complete.click();
  await draft.waitFor();
  assert.equal((await draft.innerText()).trim(), 'Wieder als Entwurf');
  assert.equal(await journal.locator('[contenteditable="true"]').count(), 0);
  assert.equal(await journal.getByLabel('Titel des Journals').getAttribute('readonly'), '');
  assert.equal(await body.textContent(), 'Platte gewechselt und kontrolliert.');
  await body.dblclick();
  await live()
    .getByText(/Wähle «Wieder als Entwurf»/)
    .waitFor();
  await body.press('Delete');
  assert.equal(await body.textContent(), 'Platte gewechselt und kontrolliert.');
  // Die Vormerkung wird erst nach dem Speichern angezeigt
  await journal.getByRole('button', { name: 'Für QV vormerken' }).click();
  await journal.getByRole('button', { name: 'Für QV vormerken', pressed: true }).waitFor();
  assert.deepEqual(await runAxe(page), [], 'Abgeschlossenes Journal');
  await draft.click();
  await complete.waitFor();
  await body.fill('Platte gewechselt, kontrolliert und freigegeben.');
  await complete.click();
  await draft.waitFor();
  await nav('Journale');
  assert.match(await page.getByRole('row', { name: /Plattenwechsel/ }).textContent(), /Abgeschlossen/);
});

test('Duplizieren öffnet eine Kopie als Entwurf', async () => {
  await page.getByRole('row', { name: /Plattenwechsel/ }).click();
  await page
    .getByRole('toolbar', { name: 'Aktionen für ausgewähltes Journal' })
    .getByRole('button', { name: 'Duplizieren' })
    .click();
  assert.equal(
    await page.getByLabel('Titel des Journals').inputValue(),
    'Kopie von Plattenwechsel an der Bogenoffset',
  );
  await nav('Journale');
  assert.equal(await page.getByRole('row', { name: /Plattenwechsel/ }).count(), 2);
});

test('Archivieren blendet aus, Filter «Archiviert» zeigt, Wiederherstellen holt zurück', async () => {
  await page.getByRole('row', { name: /^Kopie von/ }).click();
  await page.getByRole('button', { name: 'Archivieren' }).click();
  await page.getByRole('row', { name: /^Kopie von/ }).waitFor({ state: 'detached' });
  await page.getByRole('combobox', { name: 'Anzeigen' }).selectOption('archived');
  await page.getByRole('row', { name: /^Kopie von/ }).click();
  await page.getByRole('button', { name: 'Wiederherstellen' }).click();
  await page.getByRole('row', { name: /^Kopie von/ }).waitFor({ state: 'detached' });
  await page.getByRole('combobox', { name: 'Anzeigen' }).selectOption('active');
  await page.getByRole('row', { name: /^Kopie von/ }).waitFor();
});

test('Löschen: Entf fragt nach (Fokus auf Abbrechen), Esc bricht ab, Bestätigen löscht', async () => {
  const row = page.getByRole('row', { name: /^Kopie von/ });
  await row.focus();
  await page.keyboard.press('Delete');
  const dialog = page.getByRole('alertdialog', { name: 'Journal endgültig löschen?' });
  await dialog.waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Abbrechen');
  assert.deepEqual(await runAxe(page), [], 'Bestätigungsdialog');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await row.count(), 1);

  await row.focus();
  await page.keyboard.press('Delete');
  await dialog.getByRole('button', { name: 'Löschen' }).click();
  await row.waitFor({ state: 'detached' });
  await live().getByText('Journal gelöscht.').waitFor();
  assert.deepEqual(await runAxe(page), [], 'Journalliste');
});

test('Startseite zeigt zuletzt bearbeitete Journale; Daten überstehen einen Neustart', async () => {
  await nav('Start');
  await page
    .getByRole('region', { name: 'Zuletzt bearbeitet' })
    .getByText('Plattenwechsel an der Bogenoffset')
    .waitFor();
  await app.close();
  ({ app, page } = await launchApp({ dir }));
  await nav('Journale');
  const row = page.getByRole('row', { name: /Plattenwechsel/ });
  await row.waitFor();
  assert.equal(await row.count(), 1);
  assert.match(await row.textContent(), /Abgeschlossen/);
});

// Regression AJ-17: Wer direkt nach Strg+N lostippt, darf nie das vorherige
// Journal ändern – auch wenn das Anlegen dauert (langsamer Datenträger, Last).
// Der Hauptprozess antwortet hier absichtlich erst nach 1,5 s.
test('Strg+N und sofort tippen: Eingabe landet im neuen Journal, das vorherige bleibt unverändert', async () => {
  await page.getByRole('row', { name: /Plattenwechsel/ }).dblclick();
  const title = page.getByLabel('Titel des Journals');
  assert.equal(await title.inputValue(), 'Plattenwechsel an der Bogenoffset');
  await title.focus(); // Cursor im vorherigen Journal – dort darf nichts ankommen

  // journal:create verzögern (nur im Test, direkt an der Handler-Tabelle von ipcMain)
  const delay = (ms) =>
    app.evaluate(({ ipcMain }, wait) => {
      const handlers = ipcMain._invokeHandlers;
      if (!(handlers instanceof Map) || !handlers.has('journal:create'))
        throw new Error('ipcMain-Handler «journal:create» nicht gefunden');
      globalThis.__ljCreate ??= handlers.get('journal:create');
      const original = globalThis.__ljCreate;
      handlers.set(
        'journal:create',
        wait
          ? async (...args) => (await new Promise((r) => setTimeout(r, wait)), original(...args))
          : original,
      );
    }, ms);
  await delay(1500);
  try {
    await page.keyboard.press('Control+N');
    await page.keyboard.type('Rakel wechseln');
    // Das Anlegen läuft noch: Platzhalter mit dem Getippten, altes Journal ausgeblendet
    assert.equal(
      await page.getByRole('status').filter({ hasText: 'Neues Journal wird angelegt' }).count(),
      1,
    );
    await page.getByText('Neues Journal wird angelegt …').waitFor({ state: 'detached' });
    await page.keyboard.type(' an der Siebdruckmaschine'); // weitertippen im neuen Journal
  } finally {
    await delay(0);
  }
  assert.equal(await title.inputValue(), 'Rakel wechseln an der Siebdruckmaschine');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'journal-title');
  await live().getByText('Gespeichert').waitFor();

  await nav('Journale');
  await page.getByRole('row', { name: /^Rakel wechseln an der Siebdruckmaschine/ }).waitFor();
  const old = page.getByRole('row', { name: /^Plattenwechsel an der Bogenoffset/ });
  assert.equal(await old.count(), 1, 'vorheriges Journal heisst noch gleich');
  await old.dblclick();
  assert.equal(await title.inputValue(), 'Plattenwechsel an der Bogenoffset');
});
