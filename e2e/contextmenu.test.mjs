// E2E: Rechtsklick-Kontextmenü mit Lernjournal-Funktionen – Markierung als
// Schlagwort und Fachbuch-Suche, Format/Einfügen/Tabelle aus dem Menü,
// Tastaturbedienung (Umschalt+F10, Pfeiltasten, Esc) und das Journal-Menü
// in der Liste (QV-Vormerkung, Sammlung).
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
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name, exact: true });
const saved = () => page.getByTestId('statusbar-live').getByText('Gespeichert').waitFor();
const menu = (name) => page.getByRole('menu', { name, exact: true });
const firstEditor = () => page.getByRole('article', { name: 'Journal' }).locator('.lj-editor').first();

test('Editor: Markierung als Schlagwort, im Fachbuch suchen, Format und Tabelle', async () => {
  await page.keyboard.press('Control+N');
  await page.getByLabel('Titel des Journals').fill('Farbmessung am Leitstand');
  await saved();
  const ed = firstEditor();
  await ed.click();
  await page.keyboard.type('Heute habe ich Densitometrie geübt.');
  await saved();

  // Wort markieren und mitten auf die Markierung rechts klicken
  const word = await page.evaluate(() => {
    const el = document.querySelector('.lj-editor');
    const node = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
    const i = node.data.indexOf('Densitometrie');
    const r = document.createRange();
    r.setStart(node, i);
    r.setEnd(node, i + 'Densitometrie'.length);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    const b = r.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await page.mouse.click(word.x, word.y, { button: 'right' });
  const m = menu('Journal bearbeiten');
  await m.waitFor();
  assert.deepEqual(await runAxe(page), [], 'Kontextmenü');
  await m.getByRole('menuitem', { name: '«Densitometrie» im Fachbuch suchen' }).waitFor();
  await m.getByRole('menuitem', { name: '«Densitometrie» als Schlagwort' }).click();
  await m.waitFor({ state: 'detached' });
  await page.getByTestId('statusbar-live').getByText('Schlagwort «Densitometrie» hinzugefügt.').waitFor();

  // Tastatur: Umschalt+F10 öffnet das Menü mit Fokus auf dem ersten Eintrag
  await ed.click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+F10');
  await m.waitFor();
  assert.equal(
    await page.evaluate(() => document.activeElement?.getAttribute('role')?.startsWith('menuitem')),
    true,
  );
  await m.getByRole('menuitem', { name: 'Einfügen', exact: true }).press('ArrowRight');
  await menu('Einfügen').getByRole('menuitem', { name: 'Baustein' }).press('ArrowRight');
  await menu('Baustein').getByRole('menuitem', { name: 'Rechenblock' }).waitFor();
  await page.keyboard.press('ArrowLeft');
  await menu('Baustein').waitFor({ state: 'detached' });
  await page.keyboard.press('ArrowLeft');
  await menu('Einfügen').waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  await m.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => !!document.activeElement?.closest('.lj-editor')), true);

  // Einfügen ▸ Tabelle, dann im Tabellen-Menü eine Zeile anfügen
  await ed.click({ button: 'right' });
  await m.waitFor();
  await m.getByRole('menuitem', { name: 'Einfügen', exact: true }).hover();
  await menu('Einfügen').getByRole('menuitem', { name: 'Tabelle', exact: true }).click();
  const table = ed.getByRole('table');
  await table.waitFor();
  assert.equal(await table.getByRole('row').count(), 3);
  await table.getByRole('cell').last().click({ button: 'right' });
  await m.waitFor();
  await m.getByRole('menuitem', { name: 'Tabelle', exact: true }).hover();
  await menu('Tabelle').getByRole('menuitem', { name: 'Zeile unterhalb einfügen' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.lj-editor table tr').length === 4);
  await saved();

  // Markierter Text → Fachbuch-Suche
  await page.evaluate(() => {
    const el = document.querySelector('.lj-editor p');
    const r = document.createRange();
    r.selectNodeContents(el);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(r);
  });
  const p = await ed.locator('p').first().boundingBox();
  await page.mouse.click(p.x + 20, p.y + p.height / 2, { button: 'right' });
  await m.waitFor();
  await m.getByRole('menuitem', { name: /im Fachbuch suchen/ }).click();
  await page
    .getByRole('list', { name: 'Treffer' })
    .getByRole('button', { name: /Farbmessung am Leitstand/ })
    .waitFor();

  // Treffer im Fachbuch haben dasselbe Journal-Menü
  await page
    .getByRole('list', { name: 'Treffer' })
    .getByRole('button', { name: /Farbmessung am Leitstand/ })
    .click({ button: 'right' });
  await menu('Journal').getByRole('menuitem', { name: 'Öffnen' }).waitFor();
  await page.keyboard.press('Escape');
});

test('Journalliste: Rechtsklick bietet QV-Vormerkung und Sammlung', async () => {
  await nav('Journale').click();
  const row = page.getByRole('row', { name: /Farbmessung am Leitstand/ });
  await row.click({ button: 'right' });
  const m = menu('Journal');
  await m.waitFor();
  await m.getByRole('menuitemcheckbox', { name: /Für QV vormerken/ }).click();
  await row.getByText('QV', { exact: true }).waitFor();

  await row.click({ button: 'right' });
  await m.getByRole('menuitem', { name: /Zur Sammlung hinzufügen/ }).click();
  await page
    .getByTestId('statusbar-live')
    .getByText(/Zur Sammlung hinzugefügt \(1 Journal\)/)
    .waitFor();

  // Tastatur: Kontextmenütaste auf der fokussierten Zeile, Pfeiltasten, Esc
  await row.focus();
  await page.keyboard.press('Shift+F10');
  await m.waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await m.waitFor({ state: 'detached' });
  assert.equal(await row.evaluate((el) => el === document.activeElement), true);
});

test('200 % Zoom: Menü bleibt im Fenster und lässt sich bis zum letzten Eintrag bedienen', async () => {
  // Fehler: Das Menü war höher als das Fenster, untere Einträge unerreichbar
  await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setContentSize(1280, 720);
    w.webContents.setZoomFactor(2);
  });
  try {
    await page.getByRole('row', { name: /Farbmessung am Leitstand/ }).dblclick();
    const ed = firstEditor();
    // Das kompakte Menü passt jetzt bei 720 px Höhe. Im kleineren
    // Fenster muss auch ein überlanges Menü bedienbar bleiben.
    for (const height of [720, 560]) {
      await app.evaluate(
        ({ BrowserWindow }, h) => BrowserWindow.getAllWindows()[0].setContentSize(1280, h),
        height,
      );
      await page.waitForFunction((h) => Math.abs(innerHeight - h / 2) < 3, height);
      // Bei 200 % liegt der erste Absatz je nach Fensterhöhe unter dem
      // sichtbaren Bereich. Playwright scrollt das Klickziel zuerst ins Bild.
      await ed
        .locator('p')
        .first()
        .click({ button: 'right', position: { x: 10, y: 8 } });
      const m = menu('Journal bearbeiten');
      await m.waitFor();
      const fits = await m.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          inside: r.top >= 0 && r.bottom <= innerHeight,
          scrollable: el.scrollHeight > el.clientHeight,
        };
      });
      assert.equal(fits.inside, true, 'Menü ragt aus dem Fenster');
      assert.equal(fits.scrollable, height === 560, `Unerwartete Menühöhe bei ${height} px`);
      // Ende springt zum letzten Eintrag, der dabei sichtbar wird
      await page.keyboard.press('End');
      const last = m.locator(':scope > [role^="menuitem"]').last();
      assert.equal(await last.evaluate((el) => el === document.activeElement), true);
      await last.evaluate((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom > innerHeight || r.top < 0) throw new Error('letzter Eintrag nicht sichtbar');
      });
      await page.keyboard.press('Escape');
      await m.waitFor({ state: 'detached' });
    }
  } finally {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(1));
  }
});

test('Speichern im Hintergrund setzt den Fokus im offenen Menü nicht zurück', async () => {
  // Fehler: Jede Zustandsänderung der App (z. B. «Gespeichert») platzierte das
  // Menü neu und setzte den Fokus auf den ersten Eintrag zurück.
  const ed = firstEditor();
  await ed.click();
  await page.keyboard.press('End');
  const before = await page.evaluate(
    () => document.querySelector('[data-saved-at]')?.getAttribute('data-saved-at') ?? '',
  );
  await page.keyboard.type(' Nachtrag');
  await page.keyboard.press('Shift+F10');
  const m = menu('Journal bearbeiten');
  await m.waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('data-label'));
  const chosen = await focused();
  await page.waitForFunction(
    (prev) => (document.querySelector('[data-saved-at]')?.getAttribute('data-saved-at') ?? '') !== prev,
    before,
  );
  await page.waitForTimeout(200);
  assert.equal(await m.isVisible(), true);
  assert.equal(await focused(), chosen);
  await page.keyboard.press('Escape');
  await m.waitFor({ state: 'detached' });
});
