import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchApp, runAxe, waitForNewSave } from './helpers.mjs';

const question = (page) => page.getByRole('region', { name: 'Wie oft soll ich auftauchen?' });
const nav = (page, name) =>
  page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name, exact: true })
    .click();
const settingsTab = (page, name) => page.getByRole('tab', { name, exact: true }).click();
const prefs = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('lernjournal.preferences')));

test('Dot: dezentes CMY bei «Lebendig», Schreib-Peek mit Zeichenanzahl und eigener Dot-Tab', async () => {
  const { app, page } = await launchApp();
  try {
    page.setDefaultTimeout(10000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const ask = question(page);
    await ask.waitFor();
    await page.getByText('Hallo, Lea!', { exact: true }).waitFor();
    assert.match(
      await page.locator('.home-greeting').evaluate((el) => getComputedStyle(el).fontFamily),
      /Georgia/,
    );
    assert.equal(await page.locator('.lj-dot').count(), 1);
    assert.match(await ask.getByRole('button', { pressed: true }).textContent(), /^Standard/);
    assert.deepEqual(await runAxe(page), []);
    if (process.env.LJ_SCREENSHOTS)
      await page.screenshot({ path: process.env.LJ_SCREENSHOTS + '/dot-frage.png' });
    await ask.getByRole('button', { name: /Lebendig/ }).press('Enter');
    await ask.waitFor({ state: 'hidden' });
    assert.equal((await prefs(page)).dot, 'lebendig');
    assert.equal((await prefs(page)).dotPrefs.cmyIntensity, 'dezent');
    assert.equal((await prefs(page)).dotPrefs.idleMimic, true);
    assert.equal((await prefs(page)).dotPrefs.followCursor, true);
    const dot = page.getByTestId('dot-button');
    const dock = page.getByTestId('dot-dock');
    await dot.waitFor();
    assert.equal(await dock.getAttribute('data-smooth'), 'true');
    // Dezente CMY-Bewegung im gerenderten SVG messen: sichtbar, aber nicht extrem ausgefächert.
    const pose = (spread) =>
      page.waitForFunction((expanded) => {
        const svg = document.querySelector('[data-testid=dot-button] svg');
        if (!svg) return false;
        const body = svg.querySelector('[data-part=body]').getBoundingClientRect();
        return ['c', 'm', 'y'].every((ink) => {
          const el = svg.querySelector('[data-part=ink-' + ink + ']');
          const box = el.getBoundingClientRect();
          const offset = Math.hypot(box.left - body.left, box.top - body.top);
          return (
            getComputedStyle(el).opacity === '1' && (expanded ? offset > 2 && offset < 6.5 : offset < 0.5)
          );
        });
      }, spread);
    await pose(true);
    if (process.env.LJ_SCREENSHOTS)
      await page.screenshot({ path: process.env.LJ_SCREENSHOTS + '/dot-cmy.png' });
    await pose(false);
    const anchor = await page.locator('.home-dot-anchor').boundingBox();
    const figure = await dot.boundingBox();
    assert.ok(Math.abs(anchor.x - figure.x) < 2 && Math.abs(anchor.y - figure.y) < 2);
    assert.equal(await page.locator('.lj-dot').count(), 1);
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

    // Neues Journal schreiben: Dot schaut im Schreib-Peek unten hervor, Klick zeigt Zeichenanzahl
    await page.keyboard.press('Control+N');
    const title = page.getByLabel('Titel des Journals');
    await title.fill('Farbabstimmung');
    const editor = page.getByRole('textbox', { name: 'Durchführung', exact: true });
    await editor.waitFor();
    await editor.click();
    await page.keyboard.type('Druckbogen geprüft und gemessen.');
    assert.equal(await title.inputValue(), 'Farbabstimmung');
    await page.waitForFunction(
      () => document.querySelector('[data-testid=dot-dock]')?.getAttribute('data-state') === 'peek',
    );
    await dot.click();
    await page.waitForFunction(
      () => document.querySelector('[data-testid=dot-dock]')?.getAttribute('data-state') === 'visible',
    );
    await page.getByText(/32 Zeichen \(4 Wörter\)/).waitFor();
    await page.getByRole('button', { name: 'Schreibzeit 25 Min.', exact: true }).waitFor();

    // Reduzierte Bewegung und eigener Einstellungstab «Dot» (vorletzter Tab vor MCP; echter Dot als Live-Vorschau)
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await dot.waitFor();
    assert.equal(await ask.count(), 0);
    assert.equal(await dot.locator('svg').evaluate((svg) => svg.getAnimations({ subtree: true }).length), 0);
    await nav(page, 'Einstellungen');
    assert.deepEqual(await runAxe(page), []);
    const tabLabels = await page.getByRole('tab').allTextContents();
    assert.deepEqual(tabLabels.slice(-2), ['Dot', 'MCP']);
    await settingsTab(page, 'Dot');
    assert.deepEqual(await runAxe(page), []);
    assert.equal(await page.getByRole('radio', { name: /^Lebendig/ }).isChecked(), true);
    // Der echte Dot unten rechts dient direkt als Live-Vorschau (ohne doppelte Vorschau-Box)
    await dot.waitFor();
    assert.equal(await dot.locator('svg').evaluate((svg) => svg.getAnimations({ subtree: true }).length), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(
      () =>
        document.querySelector('[data-testid="dot-button"] svg').getAnimations({ subtree: true }).length >= 3,
    );
    await page.getByRole('button', { name: 'Hervorlugen', exact: true }).click();
    await page.waitForFunction(
      () => document.querySelector('[data-testid=dot-dock]')?.getAttribute('data-state') === 'peek',
    );
    await page.getByRole('button', { name: 'Ganz zeigen', exact: true }).click();
    // Modus auf «Standard» umstellen, aber CMY trotzdem manuell auf «Dezent» konfigurieren (modus-unabhängig)
    await page.getByRole('radio', { name: /^Standard/ }).check();
    assert.equal((await prefs(page)).dot, 'immer');
    assert.equal((await prefs(page)).dotPrefs.cmyIntensity, 'aus');
    await page.getByRole('button', { name: 'Dezent', exact: true }).click();
    assert.equal((await prefs(page)).dotPrefs.cmyIntensity, 'dezent');
    // «Aus» und zurück behält die eigenen Feineinstellungen
    await page.getByRole('radio', { name: /^Aus/ }).check();
    assert.equal(await page.getByRole('button', { name: 'Dezent', exact: true }).count(), 0);
    await page.getByRole('radio', { name: /^Standard/ }).check();
    assert.equal((await prefs(page)).dotPrefs.cmyIntensity, 'dezent');
    // Alle aufgeklappten Gruppen sind barrierefrei; Zurücksetzen lädt die Vorgaben
    for (const name of ['Verhalten', 'Platz und Klick', 'Hinweise'])
      await page.locator('summary').filter({ hasText: name }).click();
    assert.deepEqual(await runAxe(page), []);
    await page.getByRole('button', { name: 'Auf Vorgaben zurücksetzen' }).click();
    assert.equal((await prefs(page)).dotPrefs.cmyIntensity, 'aus');
    await nav(page, 'Journale');
    await dot.waitFor({ state: 'hidden' });
    await nav(page, 'Start');
    assert.equal(await ask.count(), 0);
    // Auf der Startseite ist Dot bei «Standard» immer sichtbar, auch direkt nach dem Schreiben.
    await dot.waitFor();
    assert.equal(await dock.getAttribute('data-state'), 'visible');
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
    assert.equal(await page.locator('.home-dot-anchor').count(), 0);
    await page.getByText('Hallo, Lea!', { exact: true }).waitFor();
    await nav(page, 'Einstellungen');
    await settingsTab(page, 'Dot');
    assert.equal(await page.getByRole('radio', { name: /^Aus/ }).isChecked(), true);
  } finally {
    await app.close();
  }
});

test('Dots Sprechblase ersetzt die Startfrage bis zum Schliessen oder Ausblenden', async (t) => {
  const { app, page } = await launchApp();
  t.after(() => app.close());
  page.setDefaultTimeout(12000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await question(page)
    .getByRole('button', { name: /Lebendig/ })
    .click();
  const dot = page.getByTestId('dot-button');
  const heading = page.getByRole('heading', { name: 'Was hast du heute gelernt?' });
  const bubble = page.locator('.home-welcome').getByRole('status');
  const close = bubble.getByRole('button', { name: 'Hinweis von Dot schliessen' });
  for (const width of [1400, 620]) {
    await page.setViewportSize({ width, height: 800 });
    await dot.waitFor();
    const before = await heading.boundingBox();
    assert.ok(before.width > 1);
    await dot.click();
    await close.waitFor();
    const box = await bubble.boundingBox();
    if (process.env.LJ_SCREENSHOTS)
      await page.screenshot({
        path: process.env.LJ_SCREENSHOTS + '/start-sprechblase-' + width + '.png',
        scale: 'css',
      });
    assert.equal(await page.locator('.lj-dot-bubble').count(), 1);
    assert.ok((await heading.boundingBox()).width <= 1);
    assert.ok(
      Math.abs(box.x - before.x) < 2 && Math.abs(box.y - before.y) < 2,
      JSON.stringify({ before, box }),
    );
    assert.ok(
      box.x + box.width <= width && box.y + box.height <= (await page.locator('.home-intro').boundingBox()).y,
    );
    assert.equal(await bubble.evaluate((el) => el.scrollWidth <= el.clientWidth), true);
    if (width === 1400) await close.click();
    await bubble.waitFor({ state: 'detached' });
    assert.ok((await heading.boundingBox()).width > 1);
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
    await page
      .locator('.home-welcome')
      .getByText(/Fachbegriff des Tages.*Makulatur/)
      .waitFor();
    assert.ok(await seen());
  } finally {
    await app.close();
  }
});

test('Dot schlägt verwandte Journale und Themen vor und übernimmt die Verknüpfungen per Klick auf Dot', async () => {
  const { app, page } = await launchApp();
  try {
    page.setDefaultTimeout(10000);
    await question(page)
      .getByRole('button', { name: /Lebendig/ })
      .click();
    await question(page).waitFor({ state: 'hidden' });

    // Erstes Journal mit Schlagwort «Farbmessung» anlegen
    await page.keyboard.press('Control+N');
    await waitForNewSave(page, () =>
      page.getByLabel('Titel des Journals').fill('Farbmessung im Bogenoffset'),
    );
    await page.getByRole('button', { name: /Journaldetails/ }).click();
    const tagInput = page.getByRole('combobox', { name: 'Schlagwörter' });
    await tagInput.fill('Farbmessung');
    await tagInput.press('Enter');
    await page
      .getByRole('list', { name: 'Schlagwörter dieses Journals' })
      .getByRole('listitem')
      .filter({ hasText: /^Farbmessung$/ })
      .waitFor();
    await page.keyboard.press('Control+S');

    // Zweites, verwandtes Journal anlegen (noch ohne Verknüpfung und ohne Schlagwort)
    await page.keyboard.press('Control+N');
    await waitForNewSave(page, () =>
      page.getByLabel('Titel des Journals').fill('Passerkontrolle Bogenoffset'),
    );
    const editor = page.getByRole('textbox', { name: 'Durchführung', exact: true });
    await editor.click();
    await page.keyboard.type('Farbmessung am Druckbogen durchgeführt und Passer geprüft.');
    await page.keyboard.press('Control+S');

    // Dot zeigt im Schreib-Peek das Vorschlags-Badge; 1. Klick öffnet den Vorschlag,
    // 2. Klick direkt auf Dot übernimmt die Verknüpfungen automatisch.
    const dock = page.getByTestId('dot-dock');
    const dot = page.getByTestId('dot-button');
    await page.waitForFunction(
      () => document.querySelector('[data-testid=dot-dock]')?.getAttribute('data-has-suggestion') === 'true',
    );
    await dot.click();
    await dock.getByText(/Farbmessung im Bogenoffset/).waitFor();
    await dock.getByRole('button', { name: 'Ja, verknüpfen', exact: true }).waitFor();

    // Ein Doppelklick übernimmt nichts ungelesen: erst nach einer halben Sekunde
    await page.waitForTimeout(600);
    // Direkt auf Dot klicken übernimmt alle vorgeschlagenen Verknüpfungen
    await dot.click();
    await dock.getByText(/Erledigt! Ich habe/).waitFor();
    await dock.getByRole('button', { name: 'Details ansehen', exact: true }).click();
    await page
      .getByRole('button', { name: /Farbmessung im Bogenoffset/ })
      .first()
      .waitFor();
    await page
      .getByRole('list', { name: 'Schlagwörter dieses Journals' })
      .getByRole('listitem')
      .filter({ hasText: /^Farbmessung$/ })
      .waitFor();
    assert.equal(await dock.getAttribute('data-has-suggestion'), null);
  } finally {
    await app.close();
  }
});

test('Rosette dreht drei Farbkreise unabhängig vom CMY-Leerlauf und respektiert reduzierte Bewegung', async (t) => {
  const { app, page } = await launchApp();
  t.after(() => app.close());
  page.setDefaultTimeout(8000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await question(page)
    .getByRole('button', { name: /^Lebendig/ })
    .click();
  await nav(page, 'Einstellungen');
  await settingsTab(page, 'Dot');
  const rose = page.getByRole('button', { name: 'Rosette', exact: true });
  const svg = page.getByTestId('dot-button').locator('svg');
  for (const intensity of ['Dezent', 'Deutlich', 'Aus']) {
    await page.getByRole('button', { name: intensity, exact: true }).click();
    await rose.click();
    // Gemessene SVG-Matrizen statt Inline-Styles prüfen. CSS-Animationen können
    // die vorgesehenen Transformationen im Browser überschreiben.
    for (const angle of [0, 30]) {
      await page.waitForFunction((degrees) => {
        const svg = document.querySelector('[data-testid=dot-button] svg');
        const matrix = (name) =>
          new DOMMatrix(getComputedStyle(svg.querySelector('[data-part=' + name + ']')).transform);
        if (Math.abs(matrix('body').a - 34 / 60) > 0.01) return false;
        return ['ink-c', 'ink-m', 'ink-y'].every((part, i) => {
          const m = matrix(part);
          const a = ((degrees + i * 120) * Math.PI) / 180;
          return (
            Math.abs(Math.hypot(m.a, m.b) - 34 / 60) < 0.01 &&
            Math.abs(m.e - 39.26 * Math.sin(a)) < 1 &&
            Math.abs(m.f + 39.26 * Math.cos(a)) < 1
          );
        });
      }, angle);
    }
    await page.waitForFunction(
      () =>
        getComputedStyle(document.querySelector('[data-testid=dot-button] [data-part=sparkles]')).opacity ===
        '1',
    );
    await page.waitForFunction(
      () =>
        document.querySelector('[data-testid=dot-button] svg').style.getPropertyValue('--dot-idle-ink') ===
        'lj-dot-cmy',
    );
    assert.equal(
      await svg.locator('[data-part=ink-c]').evaluate((el) => getComputedStyle(el).animationName),
      intensity === 'Aus' ? 'none' : 'lj-dot-cmy',
    );
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await rose.click();
  assert.equal(await svg.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
  assert.equal(
    await svg.locator('[data-part=mouth-smirk]').evaluate((el) => getComputedStyle(el).opacity),
    '1',
  );
});

test('Dot lässt sich wie eine Steinschleuder aufziehen, prallt durchs Fenster und kehrt zurück', async () => {
  const { app, page } = await launchApp();
  try {
    page.setDefaultTimeout(10000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await question(page)
      .getByRole('button', { name: /Lebendig/ })
      .click();
    await question(page).waitFor({ state: 'hidden' });

    const dock = page.getByTestId('dot-dock');
    const dot = page.getByTestId('dot-button');
    await dot.waitFor({ state: 'visible' });
    // Einblend-Transition (@starting-style) des Docks abwarten, bevor die Ausgangsstelle gemessen wird
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid=dot-dock]');
      if (!el) return false;
      return getComputedStyle(el).opacity === '1' && el.getAnimations().length === 0;
    });
    assert.equal(await dot.getAttribute('data-slingshot-ready'), 'true');

    const before = await dot.boundingBox();
    assert.ok(before, 'Dot-Button muss sichtbar sein');
    const cx = before.x + before.width / 2;
    const cy = before.y + before.height / 2;

    // Aufziehen wie eine Steinschleuder (nach links-oben ziehen -> knallt rechts-unten ab und fliegt los)
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 85, cy - 60, { steps: 6 });

    await page.getByTestId('dot-slingshot-overlay').waitFor({ state: 'visible' });
    assert.equal(await dock.getAttribute('data-slingshot'), 'pulling');

    // Loslassen startet Flug & Bouncing
    await page.mouse.up();
    await page.waitForFunction(() => {
      const state = document.querySelector('[data-testid=dot-dock]')?.getAttribute('data-slingshot');
      return state === 'flying' || state === 'returning';
    });

    // Danach kehrt Dot vollständig an seine Ausgangsstelle zurück und kommentiert den Flug
    await page.waitForFunction(
      () => document.querySelector('[data-testid=dot-dock]')?.getAttribute('data-slingshot') === null,
      undefined,
      { timeout: 10000 },
    );
    await page.locator('.home-hint').getByRole('status').waitFor({ state: 'visible' });

    const after = await dot.boundingBox();
    assert.ok(after, 'Dot-Button muss nach der Rückkehr wieder sichtbar sein');
    assert.equal(await dot.evaluate((el) => el.style.transform), '');
    assert.ok(
      Math.abs(after.x - before.x) <= 2,
      `Dot ist waagrecht wieder an der Ausgangsstelle (vorher ${before.x}, nachher ${after.x})`,
    );
    assert.ok(
      Math.abs(after.y - before.y) <= 2,
      `Dot ist senkrecht wieder an der Ausgangsstelle (vorher ${before.y}, nachher ${after.y})`,
    );

    // Abgebrochenes Aufziehen: Dot kehrt in die ruhige Grundpose zurück
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 85, cy - 60, { steps: 6 });
    await page.getByTestId('dot-slingshot-overlay').waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await page.getByTestId('dot-slingshot-overlay').waitFor({ state: 'detached' });
    await page.waitForFunction(
      () => document.querySelector('[data-testid=dot-dock]')?.getAttribute('data-slingshot') === null,
    );
    assert.equal(await dock.getAttribute('data-state'), 'visible');
  } finally {
    await app.close();
  }
});
