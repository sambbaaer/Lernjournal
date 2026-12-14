import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchApp, runAxe, waitForNewSave } from './helpers.mjs';

const question = (page) => page.getByRole('region', { name: 'Wie oft soll ich auftauchen?' });
const nav = (page, name) =>
  page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name, exact: true })
    .click();
const prefs = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('lernjournal.preferences')));

test('Dot fragt beim Einrichten und bewegt sichtbar alle drei Druckfarben nur bei «Lebendig»', async () => {
  const { app, page } = await launchApp();
  try {
    page.setDefaultTimeout(9000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const ask = question(page);
    await ask.waitFor();
    assert.match(await ask.getByRole('button', { pressed: true }).textContent(), /^Standard/);
    assert.deepEqual(await runAxe(page), []);
    if (process.env.LJ_SCREENSHOTS)
      await page.screenshot({ path: process.env.LJ_SCREENSHOTS + '/dot-frage.png' });
    await ask.getByRole('button', { name: /Lebendig/ }).press('Enter');
    await ask.waitFor({ state: 'hidden' });
    assert.equal((await prefs(page)).dot, 'lebendig');
    const dot = page.getByTestId('dot-button');
    await dot.waitFor();
    // Tatsächliche Positionen im gerenderten SVG messen, einschliesslich
    // Skalierung und Sichtbarkeit. Eine CSS-Klasse allein genügt hier nicht.
    const pose = (spread) =>
      page.waitForFunction((expanded) => {
        const svg = document.querySelector('[data-testid=dot-button] svg');
        if (!svg) return false;
        const body = svg.querySelector('[data-part=body]').getBoundingClientRect();
        return ['c', 'm', 'y'].every((ink) => {
          const el = svg.querySelector('[data-part=ink-' + ink + ']');
          const box = el.getBoundingClientRect();
          const offset = Math.hypot(box.left - body.left, box.top - body.top);
          return getComputedStyle(el).opacity === '1' && (expanded ? offset > 7 : offset < 0.5);
        });
      }, spread);
    await pose(true);
    if (process.env.LJ_SCREENSHOTS)
      await page.screenshot({ path: process.env.LJ_SCREENSHOTS + '/dot-cmy.png' });
    await pose(false);
    await nav(page, 'Journale');
    await dot.waitFor();
    await page.getByText(/Suchst du einen Entwurf/).waitFor();
    await dot.click();
    await page
      .getByText(/^Tipp:/)
      .first()
      .waitFor();
    const filter = page.getByPlaceholder('Titel filtern');
    await filter.fill('Farben');
    assert.equal(await filter.inputValue(), 'Farben');
    await dot.waitFor({ state: 'hidden' });
    await nav(page, 'Export');
    await dot.waitFor({ state: 'hidden' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await dot.waitFor();
    assert.equal(await ask.count(), 0);
    assert.equal(await dot.locator('svg').evaluate((svg) => svg.getAnimations({ subtree: true }).length), 0);
    await nav(page, 'Einstellungen');
    const setting = page.getByLabel('Dot (Maskottchen)');
    assert.equal(await setting.inputValue(), 'lebendig');
    const preview = page.getByTestId('dot-preview');
    await preview.waitFor();
    assert.equal(await preview.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(
      () =>
        document.querySelector('[data-testid="dot-preview"]').getAnimations({ subtree: true }).length >= 3,
    );
    await setting.selectOption('immer');
    await preview.waitFor({ state: 'hidden' });
    await nav(page, 'Journale');
    await dot.waitFor({ state: 'hidden' });
    await nav(page, 'Start');
    assert.equal(await ask.count(), 0);
    // Direktes Einfügen muss auch während des Wechsels vom vorläufigen
    // zum gespeicherten Journal vollständig ankommen.
    await page.reload();
    await page.locator('.home-view').waitFor();
    await page.keyboard.press('Control+N');
    const title = page.getByLabel('Titel des Journals');
    await title.fill('Farbabstimmung');
    await page.getByRole('textbox', { name: 'Durchführung', exact: true }).waitFor();
    assert.equal(await title.inputValue(), 'Farbabstimmung');
  } finally {
    await app.close();
  }
});

test('Dot fragt auch alte Profile derselben Version und respektiert «Aus» beim Schliessen', async () => {
  const { app, page } = await launchApp();
  try {
    page.setDefaultTimeout(8000);
    await question(page).waitFor();
    await page.evaluate(() => {
      const key = 'lernjournal.preferences';
      const old = JSON.parse(localStorage.getItem(key));
      old.dot = 'aus';
      delete old.dotChoiceMade;
      localStorage.setItem(key, JSON.stringify(old));
    });
    await page.reload();
    const ask = question(page);
    await ask.waitFor();
    assert.match(await ask.getByRole('button', { pressed: true }).textContent(), /^Aus/);
    assert.equal((await prefs(page)).dot, 'aus');
    await ask.getByRole('button', { name: 'Bisherige Auswahl behalten' }).click();
    await ask.waitFor({ state: 'hidden' });
    assert.equal((await prefs(page)).dotChoiceMade, true);
    await page.reload();
    await page.locator('.home-view').waitFor();
    assert.equal(await page.getByTestId('dot-dock').count(), 0);
    await nav(page, 'Einstellungen');
    assert.equal(await page.getByLabel('Dot (Maskottchen)').inputValue(), 'aus');
  } finally {
    await app.close();
  }
});

test('Ein unterdrückter Fachbegriff bleibt für den nächsten Start verfügbar', async () => {
  const { app, page } = await launchApp();
  try {
    page.setDefaultTimeout(9000);
    await question(page)
      .getByRole('button', { name: /^Standard/ })
      .click();
    await page.getByTestId('dot-button').waitFor();
    await page.keyboard.press('Control+N');
    await waitForNewSave(page, () => page.getByLabel('Titel des Journals').fill('Makulatur'));
    await page.keyboard.press('Control+S');
    await nav(page, 'Start');
    await page.locator('.home-view').waitFor();
    // Die erste Begrüssung hat den einzigen Standard-Hinweis bereits verbraucht.
    await page.evaluate(() => window.lernjournal.search.fachbegriffe());
    const seen = () => page.evaluate(() => localStorage.getItem('lj-dot-term'));
    assert.equal(await seen(), null);
    await page.reload();
    await page.getByText(/Fachbegriff des Tages.*Makulatur/).waitFor();
    assert.ok(await seen());
  } finally {
    await app.close();
  }
});
