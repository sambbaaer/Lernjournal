import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { launchApp, runAxe, waitForNewSave } from './helpers.mjs';

async function setup(t) {
  const { app, page } = await launchApp();
  t.after(() => app.close());
  page.setDefaultTimeout(8000);
  const resize = async (width, height = 480) => {
    await app.evaluate(
      ({ BrowserWindow }, [w, h]) => {
        const win = BrowserWindow.getAllWindows()[0];
        win.unmaximize();
        win.setContentSize(w, h);
      },
      [width, height],
    );
    await page.waitForFunction((w) => Math.abs(innerWidth - w) < 3, width);
  };
  await resize(760);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const nav = (name) =>
    page
      .getByRole('navigation', { name: 'Hauptnavigation' })
      .getByRole('button', { name, exact: true })
      .click();
  const shot = async (name) => {
    if (process.env.LJ_SCREENSHOTS)
      await page.screenshot({ path: resolve(process.env.LJ_SCREENSHOTS, name + '.png'), scale: 'css' });
  };
  return { page, resize, button, nav, shot };
}

test('Journale bleiben beim Auswählen stehen, auch mit QV und im Kontrastdesign', async (t) => {
  const { page, resize, button, nav, shot } = await setup(t);
  const title = page.getByLabel('Titel des Journals');
  const row = page.getByRole('row', { name: /Druckbogen kontrollieren/ });
  await page.getByTestId('dot-dock').waitFor();
  await shot('start');
  const dock = page.getByTestId('dot-dock');
  await dock.getByRole('button', { name: 'Standard', exact: true }).click();
  await dock.getByRole('button', { name: /Lebendig/ }).waitFor();
  await dock.getByRole('button', { name: 'Bisherige Auswahl behalten' }).click();
  await page.keyboard.press('Control+n');
  await waitForNewSave(page, () => title.fill('Druckbogen kontrollieren'));
  await shot('editor');
  await button('Weitere Aktionen').click();
  await button('Als Vorlage speichern').waitFor();
  await shot('editor-mehr');
  await page.keyboard.press('Escape');
  await button('Weitere Aktionen').focus();
  await button('Weitere Aktionen').press('Enter');
  await page.keyboard.press('Tab');
  assert.equal(
    await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
    'Als Vorlage speichern',
  );
  await page.keyboard.press('Escape');
  await nav('Journale');
  await button('Weitere Aktionen').waitFor();
  assert.equal(await button('Öffnen').isDisabled(), true);
  const before = await row.boundingBox();
  await row.click();
  assert.equal((await row.boundingBox()).y, before.y);
  await button('Für QV vormerken').click();
  await page.locator('.journal-tools [aria-pressed=true]').waitFor();
  await button('Weitere Aktionen').click();
  await button('Als PDF').waitFor();
  await shot('mehr');
  await page.keyboard.press('Escape');
  await page.emulateMedia({ forcedColors: 'active' });
  await button('Öffnen').focus();
  assert.equal(
    await row.evaluate((el) => getComputedStyle(el.cells[0], '::before').content.includes('✓')),
    true,
  );
  await shot('kontrast');
  await page.emulateMedia({ forcedColors: 'none' });
  for (const w of [500, 600, 760, 960, 1280]) {
    await resize(w, 600);
    await nav('Start');
    await nav('Journale');
    await row.dblclick({ delay: 80 });
    await title.waitFor();
    assert.equal(await title.inputValue(), 'Druckbogen kontrollieren');
    for (const selector of ['#document', '[data-region="ribbon"]', '[role="toolbar"]']) {
      assert.ok(
        await page
          .locator(selector)
          .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth + 1)),
        selector,
      );
    }
  }
  await resize(500);
  await nav('Journale');
  for (let i = 0; i < 6; i++) await page.keyboard.press('Control+=');
  await button('Zoom 150 % (auf 100 % zurücksetzen)').waitFor();
  await button('Filter').click();
  await page.getByRole('combobox', { name: 'Anzeigen' }).selectOption('draft');
  await button('Filter (1)').click();
  await row.scrollIntoViewIfNeeded();
  await shot('liste-zoom');
  const fits = () => page.locator('#document').evaluate((el) => el.scrollWidth <= el.clientWidth);
  assert.ok(await fits());
  await row.focus();
  await row.press('Enter');
  await title.waitFor();
  await nav('Journale');
  await row.click();
  await button('Weitere Aktionen').click();
  await button('Archivieren').click();
  await row.waitFor({ state: 'hidden' });
  await button('Filter (1)').click();
  await page.getByRole('combobox', { name: 'Anzeigen' }).selectOption('archived');
  await button('Filter (1)').click();
  await row.click();
  await button('Weitere Aktionen').click();
  await button('Wiederherstellen').click();
  await row.waitFor({ state: 'hidden' });
  await nav('Einstellungen');
  const select = page.getByRole('combobox', { name: 'Einstellungsbereich' });
  await select.selectOption('mcp');
  assert.equal(await select.inputValue(), 'mcp');
  await select.selectOption('general');
  await shot('einstellungen');
  assert.ok(await fits());
  await page.keyboard.press('Control+0');
  await resize(1280, 800);
  await page.getByRole('tab', { name: 'Allgemein' }).waitFor();
  assert.equal(
    await page
      .locator('.accent-chip-number')
      .evaluateAll((items) => items.length > 0 && items.every((el) => el.scrollWidth <= el.clientWidth)),
    true,
  );
  await shot('farben');
});

test('Schreibzeit lässt Bilder und Tabellen zu, üK-Zähler und Speichern bleiben getrennt', async (t) => {
  const { page, nav, button, shot, resize } = await setup(t);
  await resize(500);
  await nav('üK-Arbeiten');
  await button('üK-Arbeit 1 von 3 anlegen').click();
  await waitForNewSave(page, () => page.getByLabel('Thema der üK-Arbeit').fill('Farbwerk einrichten'));
  await button('Schreibzeit').click();
  await page
    .getByRole('dialog', { name: 'Schreibzeit' })
    .getByText(/Einfügen/)
    .waitFor();
  await button('25 Min.').click();
  await button('Pause').waitFor();
  assert.equal(await button('Schreibzeit').count(), 0);
  const editor = page.getByRole('textbox', { name: 'Vorwort', exact: true });
  await editor.click();
  await page.getByRole('tab', { name: 'Einfügen' }).click();
  const commands = page.getByRole('tabpanel');
  const chooser = page.waitForEvent('filechooser');
  await commands.getByRole('button', { name: 'Bild', exact: true }).click();
  await (await chooser).setFiles(resolve('e2e/fixtures/bild.webp'));
  await page.getByLabel('Bildlegende').fill('Kontrollstreifen');
  await page.keyboard.press('Enter');
  await commands.getByRole('button', { name: 'Tabelle', exact: true }).click();
  await editor.locator('table').waitFor();
  await editor.locator('img').waitFor();
  const saved = button('Gespeichert');
  await saved.waitFor();
  const counter = page.getByRole('contentinfo').getByRole('button', { name: /Zeichen/ });
  for (const label of ['Pause', 'Weiter']) {
    await button(label).click();
    await button(label === 'Pause' ? 'Weiter' : 'Pause').waitFor();
    const a = await saved.boundingBox(),
      b = await counter.boundingBox();
    assert.ok(a.x + a.width <= b.x || a.y + a.height <= b.y, JSON.stringify({ a, b }));
    assert.ok(b.x + b.width <= 500 && b.y + b.height <= 480);
    await shot('schreibzeit-' + label);
  }
  assert.deepEqual(await runAxe(page), []);
  await button('Stopp').click();
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor();
});
