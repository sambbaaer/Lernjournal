import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchApp, runAxe } from './helpers.mjs';

test('Dot, Schreibzeit und Startaktionen über die echte Brücke', async () => {
  let { app, page, dir } = await launchApp();
  try {
    page.setDefaultTimeout(8000);
    const dot = page.getByTestId('dot-dock');
    await dot.waitFor();
    assert.deepEqual(await runAxe(page), []);
    await page.keyboard.press('Control+N');
    await page.getByLabel('Titel des Journals').pressSequentially('Farbwerk');
    await page.waitForFunction(
      () => document.querySelector('[data-testid=dot-dock]')?.getAttribute('data-state') === 'peek',
    );
    await page.getByRole('button', { name: 'Schreibzeit', exact: true }).click();
    await page.getByRole('button', { name: '25 Min.' }).click();
    const bar = page.getByRole('group', { name: 'Schreibzeit' });
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
    const region = () => page.evaluate(() => document.activeElement.closest('[data-region]')?.dataset.region);
    await nav.waitFor({ state: 'hidden' });
    await page.getByLabel('Titel des Journals').focus();
    await page.keyboard.press('F6');
    assert.equal(await region(), 'statusbar');
    await page.keyboard.press('F6');
    assert.equal(await region(), 'document');
    await page.keyboard.press('Shift+F6');
    assert.equal(await region(), 'statusbar');
    await bar.getByText('Pause', { exact: true }).click();
    await bar.getByText('+5 Min.').click();
    await page.reload();
    await nav.waitFor();
    await bar.getByText('Weiter').click();
    assert.match(await bar.getByRole('timer').textContent(), /29:|30:00/);
    await bar.getByText('Stopp').click();
    await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByText('Einstellungen').click();
    await page.getByRole('tab', { name: 'Dot', exact: true }).click();
    await page.getByRole('radio', { name: /^Aus/ }).check();
    await app.close();
    ({ app, page } = await launchApp({ dir, withProject: false, args: ['--lj-action=new-journal'] }));
    page.setDefaultTimeout(8000);
    await page.getByLabel('Titel des Journals').waitFor();
    assert.equal(await page.getByLabel('Titel des Journals').inputValue(), '');
    await app.evaluate(({ app }) =>
      app.emit('second-instance', {}, ['Lernjournal.exe', 'lernjournal://search'], '', {}),
    );
    await page.getByRole('heading', { name: 'Fachbuch', exact: true }).waitFor();
    await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByText('Start').click();
    assert.equal(await page.getByTestId('dot-dock').count(), 0);
  } finally {
    await app.close();
  }
});

test('Ungültiges Übergabepaket öffnet einen Fehler im Importdialog', async () => {
  const { app, page } = await launchApp({ withProject: false, args: ['nicht-vorhanden.ajournal'] });
  try {
    await page.getByText(/ungültig, zu gross oder nicht erreichbar/).waitFor({ timeout: 5000 });
  } finally {
    await app.close();
  }
});
