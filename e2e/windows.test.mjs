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
    const start = page.getByRole('dialog', { name: 'Schreibzeit' });
    await start.getByRole('button', { name: 'Windows-Fokus einstellen …' }).waitFor();
    assert.equal(await start.getByRole('checkbox').count(), 0);
    await page.getByRole('button', { name: '25 Min.' }).click();
    const bar = page.getByRole('group', { name: 'Schreibzeit' });
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
    const region = () => page.evaluate(() => document.activeElement.closest('[data-region]')?.dataset.region);
    await nav.waitFor({ state: 'hidden' });
    await page.getByLabel('Titel des Journals').focus();
    await page.keyboard.press('F6');
    assert.equal(await region(), 'statusbar');
    await page.keyboard.press('F6');
    assert.equal(await region(), 'ribbon');
    await page.keyboard.press('F6');
    assert.equal(await region(), 'document');
    await page.keyboard.press('Shift+F6');
    assert.equal(await region(), 'ribbon');
    await page.keyboard.press('Shift+F6');
    assert.equal(await region(), 'statusbar');
    await bar.getByText('Pause', { exact: true }).click();
    await bar.getByRole('timer').filter({ hasText: 'Pausiert' }).waitFor();
    await bar.getByText('+5 Min.').click();
    await page.reload();
    await nav.waitFor();
    await bar.getByRole('timer').filter({ hasText: 'Pausiert' }).waitFor();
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

test('Windows-Fokus lässt sich für einen Durchgang abwählen und zeigt Unterbrechungen an', async () => {
  const { app, page } = await launchApp();
  try {
    page.setDefaultTimeout(8000);
    // Der Entwicklungslauf hat keine Store-Identität. Nur für dieses Fenster
    // die Antworten am Timer-IPC simulieren, ohne den Gerätefokus zu ändern.
    await app.evaluate(({ ipcMain, BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      const data = { mode: 'idle', total: 0, remaining: 0, focusAvailable: true, focusStatus: 'off' };
      ipcMain.removeHandler('app:writingTimer');
      ipcMain.handle('app:writingTimer', (event, request) => {
        if (request.action === 'start') {
          data.mode = request.focus ? 'paused' : 'writing';
          data.total = data.remaining = request.minutes * 60000;
          data.focusStatus = request.focus ? 'interrupted' : 'off';
        } else if (request.action === 'stop') {
          data.mode = 'idle';
          data.focusStatus = 'off';
        }
        if (request.action !== 'read') event.sender.send('lj:timer-changed');
        return { ok: true, data };
      });
      win.webContents.send('lj:timer-changed');
    });
    await page.keyboard.press('Control+N');
    const open = page.getByRole('button', { name: 'Schreibzeit', exact: true });
    const choice = page.getByRole('checkbox', { name: 'Windows-Fokus mitstarten' });
    const start = page.getByRole('button', { name: '25 Min.', exact: true });
    const bar = page.getByRole('group', { name: 'Schreibzeit' });
    await open.click();
    assert.equal(await choice.isChecked(), true);
    await choice.uncheck();
    await start.click();
    await bar.getByRole('button', { name: 'Pause' }).waitFor();
    await bar.getByRole('button', { name: 'Stopp' }).click();
    await open.click();
    assert.equal(await choice.isChecked(), true);
    await start.click();
    await bar.getByRole('status').filter({ hasText: 'Windows-Fokus aus' }).waitFor();
    await bar.getByRole('button', { name: 'Weiter' }).waitFor();
    assert.match(await bar.getByRole('timer').textContent(), /^Pausiert 25:00/);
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
