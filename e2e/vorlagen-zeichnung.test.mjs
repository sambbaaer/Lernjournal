// E2E: eigene Vorlagen (Verwaltung, Standardvorlage) und Zeichnungen im Journal.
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
const live = () => page.getByTestId('statusbar-live');
const shot = async (name) => {
  if (process.env.LJ_SCREENSHOTS)
    await page.screenshot({ path: `${process.env.LJ_SCREENSHOTS}/${name}.png` });
};

test('Eigene Vorlage zusammenstellen und als Standard für Strg+N verwenden', async () => {
  await nav('Einstellungen');
  await page.getByRole('tab', { name: 'Vorlagen' }).click();
  await page.getByRole('heading', { name: 'Journalvorlagen' }).waitFor();
  await page.getByRole('button', { name: 'Vorlage erstellen …' }).click();

  const dialog = page.getByRole('dialog', { name: 'Neue Vorlage' });
  await dialog.waitFor();
  // Dialoge sind nicht mehr fensterbreit (Fehler: globale Dialogregel übersteuerte max-w-*)
  const box = await dialog.boundingBox();
  const viewport = await page.evaluate(() => window.innerWidth);
  assert.ok(box.width <= 36 * 16 + 2, `Dialog ist ${box.width}px breit (Fenster ${viewport}px)`);
  await shot('vorlage-dialog');
  assert.deepEqual(await runAxe(page), [], 'Vorlagen-Dialog');

  await dialog.getByLabel('Name der Vorlage').fill('Kurzbericht');
  await dialog.getByLabel('Überschrift von Abschnitt 2').fill('Was ich gemacht habe');
  await dialog.getByRole('button', { name: 'Abschnitt 3 entfernen' }).click();
  await dialog.getByLabel('Als Standard für neue Journale verwenden').check();
  await dialog.getByRole('button', { name: 'Vorlage speichern' }).click();
  await dialog.waitFor({ state: 'detached' });
  await page.getByText('Kurzbericht', { exact: true }).waitFor();
  assert.equal(
    await page.getByRole('radio', { name: 'Kurzbericht als Standard für neue Journale' }).isChecked(),
    true,
  );
  await shot('vorlagen-einstellungen');

  await page.keyboard.press('Control+N');
  const article = page.getByRole('article', { name: 'Journal' });
  await article.getByRole('heading', { name: 'Was ich gemacht habe' }).waitFor();
  assert.deepEqual(await article.getByRole('heading', { level: 2 }).allTextContents(), [
    'Auftrag / Ausgangslage',
    'Was ich gemacht habe',
  ]);

  // Vorlagen-Auswahl zeigt die eigene Vorlage als «Standard» zuoberst
  await page.getByRole('button', { name: 'Vorlagen' }).click();
  const choose = page.getByRole('dialog', { name: 'Journalvorlage wählen' });
  await choose.waitFor();
  const first = choose.getByRole('button').first();
  assert.match(await first.textContent(), /Kurzbericht.*Standard/);
  await shot('vorlagen-auswahl');
  await page.keyboard.press('Escape');
  await choose.waitFor({ state: 'detached' });
});

test('Zeichnung mit Druck-Baustein einfügen, beschriften und wieder bearbeiten', async () => {
  const article = page.getByRole('article', { name: 'Journal' });
  await page.getByLabel('Titel des Journals').fill('Aufbau Offsetdruckwerk');
  await article.getByRole('textbox', { name: 'Was ich gemacht habe' }).click();

  await article.getByText('Einfügen', { exact: true }).click();
  await page.getByRole('button', { name: 'Zeichnung / Druck-Schema …' }).click();
  const editor = page.getByRole('dialog', { name: 'Zeichnung erstellen' });
  await editor.waitFor();
  const paper = editor.locator('.drawing-canvas');
  await page.setViewportSize({ width: 1280, height: 800 });
  const beforeFull = await paper.boundingBox();
  await page.keyboard.press('F11');

  await editor.getByRole('button', { name: 'Zurück' }).waitFor();
  await page.waitForFunction(
    () => document.querySelector('.drawing-canvas').getBoundingClientRect().height >= 790,
  );
  const afterFull = await paper.boundingBox();
  assert.ok(afterFull.height >= beforeFull.height * 1.7);
  assert.equal(
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen()),
    true,
  );
  await page.keyboard.press('Escape');
  await editor.getByRole('button', { name: 'Vollbild' }).waitFor();
  await editor.getByRole('combobox').first().selectOption('offset-unit');
  const cylinders = editor.getByLabel('Zylinder / Walze auswählen');
  const direction = editor.getByLabel('Drehrichtung', { exact: true });
  assert.equal(await direction.inputValue(), 'cw');
  await cylinders.selectOption({ label: 'Zylinder / Walze 2' });
  assert.equal(await direction.inputValue(), 'ccw');
  await editor.getByRole('button', { name: 'Drehrichtung umkehren' }).click();
  assert.equal(await direction.inputValue(), 'cw');
  await cylinders.selectOption({ label: 'Zylinder / Walze 3' });
  await direction.selectOption('none');

  // Rechteck aufziehen
  await editor.getByRole('button', { name: 'Rechteck' }).click();
  const canvas = editor.getByRole('application', { name: 'Zeichenfläche' });
  const c = await canvas.boundingBox();
  await page.mouse.move(c.x + c.width * 0.7, c.y + c.height * 0.1);
  await page.mouse.down();
  await page.mouse.move(c.x + c.width * 0.9, c.y + c.height * 0.3, { steps: 5 });
  await page.mouse.up();
  await shot('zeichnung-editor');
  assert.deepEqual(await runAxe(page), [], 'Zeichen-Editor');

  await editor.getByRole('button', { name: 'Einfügen', exact: true }).click();
  await editor.waitFor({ state: 'detached' });
  const figure = article.locator('figure[data-drawing]');
  await figure.locator('.lj-drawing-frame > svg').waitFor();
  await figure.getByLabel('Legende der Zeichnung').fill('Offset-Druckwerk mit Zylindern');
  await page.keyboard.press('Control+S');
  await live().getByText('Gespeichert').waitFor();
  await shot('zeichnung-im-journal');

  // Bearbeiten öffnet die gespeicherte Zeichnung; Abbrechen ändert nichts
  const before = await figure.locator('.lj-drawing-frame > svg rect').count();
  await figure.hover();
  await figure.getByRole('button', { name: 'Zeichnung bearbeiten' }).click();
  const edit = page.getByRole('dialog', { name: 'Zeichnung bearbeiten' });
  await edit.waitFor();
  assert.equal(await edit.getByRole('button', { name: 'Rückgängig' }).isDisabled(), true);
  await edit.getByLabel('Zylinder / Walze auswählen').selectOption({ label: 'Zylinder / Walze 2' });
  assert.equal(await edit.getByLabel('Drehrichtung', { exact: true }).inputValue(), 'cw');
  await edit.getByLabel('Zylinder / Walze auswählen').selectOption({ label: 'Zylinder / Walze 3' });
  assert.equal(await edit.getByLabel('Drehrichtung', { exact: true }).inputValue(), 'none');
  await page.keyboard.press('Escape'); // Auswahl aufheben
  await edit.getByRole('button', { name: 'Abbrechen' }).click();
  await edit.waitFor({ state: 'detached' });
  assert.equal(await figure.locator('.lj-drawing-frame > svg rect').count(), before);

  // Nach dem Wechsel der Ansicht ist alles noch da
  await nav('Journale');
  await page.getByRole('row', { name: /Aufbau Offsetdruckwerk/ }).dblclick();
  await article.locator('figure[data-drawing] .lj-drawing-frame > svg').waitFor();
  assert.equal(
    await article.getByLabel('Legende der Zeichnung').inputValue(),
    'Offset-Druckwerk mit Zylindern',
  );
});

test('Zeichen-Editor: App-Kürzel wie Strg+N wirken nicht, solange der Dialog offen ist', async () => {
  // Fehler: Strg+N schloss den Zeichen-Editor samt Zeichnung und legte ein neues Journal an
  const article = page.getByRole('article', { name: 'Journal' });
  await article.getByRole('textbox', { name: 'Was ich gemacht habe' }).click();
  await article.getByText('Einfügen', { exact: true }).click();
  await page.getByRole('button', { name: 'Zeichnung / Druck-Schema …' }).click();
  const editor = page.getByRole('dialog', { name: 'Zeichnung erstellen' });
  await editor.waitFor();
  await page.keyboard.press('Control+N');
  await page.keyboard.press('F6');
  await page.waitForTimeout(300);
  assert.equal(await editor.isVisible(), true);
  assert.equal(await page.getByLabel('Titel des Journals').inputValue(), 'Aufbau Offsetdruckwerk');
  await editor.getByRole('button', { name: 'Vollbild' }).click();
  await editor.getByRole('button', { name: 'Zurück' }).waitFor();
  await editor.getByRole('button', { name: 'Abbrechen' }).click();
  await editor.waitFor({ state: 'detached' });
  assert.equal(
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen()),
    false,
  );
});
