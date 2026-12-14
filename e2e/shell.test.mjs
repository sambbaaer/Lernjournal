// E2E: Office-ähnliche App-Shell (AJ-02) – Navigation, Tastatur, Fokus,
// Barrierefreiheit und Fenstergrössen.
import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { focusedRegion, launchApp, runAxe } from './helpers.mjs';

let app;
let page;

before(async () => {
  ({ app, page } = await launchApp());
});
after(async () => {
  await app?.close();
});

// Vor jedem Test in einen definierten Zustand: Datei-Menü zu, Startansicht.
async function reset() {
  if (await page.locator('[role="dialog"][aria-label="Datei"]').count()) await page.keyboard.press('Escape');
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Start' })
    .click();
}

test('Navigation wechselt Ansicht und Fenstertitel', async () => {
  await reset();
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  await nav.getByRole('button', { name: 'Journale' }).click();
  await page.getByRole('heading', { level: 1, name: 'Journale' }).waitFor();
  assert.equal(await page.title(), 'Journale – Lernjournal');
  assert.equal(await nav.getByRole('button', { name: 'Journale' }).getAttribute('aria-current'), 'page');
  // Electron übernimmt den Seitentitel in die Windows-Titelleiste
  const winTitle = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
  assert.equal(winTitle, 'Journale – Lernjournal');
});

test(
  'Windows-Titelleiste rendert das Lernjournal-Symbol neben dem Bereich der nativen Fensterknöpfe',
  {
    skip: process.platform !== 'win32',
  },
  async () => {
    await reset();
    await page.waitForFunction(() => navigator.windowControlsOverlay?.visible);
    const titlebar = await page.evaluate(() => {
      const overlay = navigator.windowControlsOverlay.getTitlebarAreaRect();
      const content = document.querySelector('.window-titlebar-content').getBoundingClientRect();
      const icon = document.querySelector('.window-titlebar img');
      return {
        height: content.height,
        right: content.right,
        overlayRight: overlay.right,
        innerWidth,
        iconWidth: icon.naturalWidth,
      };
    });
    assert.ok(titlebar.height >= 32);
    assert.ok(titlebar.right <= titlebar.overlayRight && titlebar.overlayRight < titlebar.innerWidth);
    assert.ok(titlebar.iconWidth > 0);
  },
);

test('Pfeiltasten wandern in der Navigation', async () => {
  await reset();
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Start' })
    .focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { level: 1, name: 'üK-Arbeiten' }).waitFor();
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'üK-Arbeiten' })
    .focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { level: 1, name: 'Fachbuch' }).waitFor();
});

test('Strg+Umschalt+F fokussiert die globale Suche in der Titelleiste', async () => {
  await reset();
  await page.keyboard.press('Control+Shift+F');
  await page.waitForFunction(() => document.activeElement?.id === 'global-search');
  assert.equal(await page.title(), 'Start – Lernjournal');
  await page.keyboard.press('Escape');
});

test('F6 springt zwischen Menüband, Navigation, Dokument und Statusleiste', async () => {
  await reset();
  await page.evaluate(() => document.activeElement?.blur());
  const order = [];
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('F6');
    order.push(await focusedRegion(page));
  }
  assert.deepEqual(order, ['ribbon', 'navigation', 'document', 'statusbar', 'ribbon']);
  await page.keyboard.press('Shift+F6');
  assert.equal(await focusedRegion(page), 'statusbar');
});

test('Register im Menüband mit Pfeiltasten wechseln', async () => {
  await reset();
  await page.getByRole('tab', { name: 'Start' }).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getByRole('tab', { name: 'Einfügen' }).getAttribute('aria-selected'), 'true');
  await page.getByRole('tabpanel').getByRole('button', { name: 'Bild' }).waitFor();
  assert.equal(await page.getByRole('tabpanel').getByText('Medien', { exact: true }).count(), 0);
  await page.keyboard.press('End');
  assert.equal(await page.getByRole('tab', { name: 'Exportieren' }).getAttribute('aria-selected'), 'true');
  await page.getByRole('tab', { name: 'Start' }).click();
});

test('Nicht verfügbare Befehle erklären den Grund und tun nichts', async () => {
  await reset();
  // Ausserhalb des Editors zeigt «Start» Suche und Filter statt ausgegrauter Formatierung (AJ-25)
  assert.equal(await page.getByRole('tabpanel').getByRole('button', { name: 'Fett' }).count(), 0);
  await page.getByRole('tab', { name: 'Einfügen' }).click();
  const image = page.getByRole('tabpanel').getByRole('button', { name: 'Bild' });
  assert.equal(await image.getAttribute('aria-disabled'), 'true');
  assert.match(await image.getAttribute('title'), /Bild.*Zuerst in einen Abschnitt des Journals klicken/);
  await image.click({ force: true }); // bewusst trotz aria-disabled klicken
  assert.equal(await page.title(), 'Start – Lernjournal');
  await page.getByRole('tab', { name: 'Start' }).click();
});

test('Datei-Menü: Alt+D öffnet, Esc schliesst, Fokus zurück auf «Datei»', async () => {
  await reset();
  await page.keyboard.press('Alt+D');
  const dialog = page.getByRole('dialog', { name: 'Datei' });
  await dialog.waitFor();
  assert.equal(await page.title(), 'Datei – Lernjournal');
  await page.keyboard.press('Control+f');
  await page.waitForFunction(() => document.activeElement?.id === 'global-search');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')), true);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Datei');
});

test('Strg+S behauptet ohne Änderungen nie «Gespeichert»', async () => {
  await reset();
  await page.keyboard.press('Control+S');
  const live = page.getByTestId('statusbar-live');
  await live.getByText('Nichts zu speichern', { exact: false }).waitFor();
  assert.doesNotMatch(await live.textContent(), /Gespeichert/);
});

test('Barrierefreiheit (axe, WCAG 2.2 AA): Start, Fachbuch, Datei-Menü ohne Verstösse', async () => {
  await reset();
  const results = {};
  results.start = await runAxe(page);
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Fachbuch' })
    .click();
  results.fachbuch = await runAxe(page);
  await page.keyboard.press('Alt+D');
  await page.getByRole('button', { name: 'Info' }).click();
  results.datei = await runAxe(page);
  await page.keyboard.press('Escape');
  for (const [view, violations] of Object.entries(results)) {
    assert.deepEqual(violations, [], `${view}: ${JSON.stringify(violations, null, 2)}`);
  }
});

test('Dunkelmodus: Oberfläche und geöffnete globale Suche bestehen die axe-Prüfung', async () => {
  await reset();
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Einstellungen' })
    .click();
  const scheme = page.getByLabel('Farbschema');
  await scheme.selectOption('dark');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  try {
    await page.keyboard.press('Control+f');
    await page.waitForFunction(() => document.activeElement?.id === 'global-search');
    assert.deepEqual(await runAxe(page), []);
  } finally {
    await page.keyboard.press('Escape');
    await scheme.selectOption('light');
  }
});

test('Kompakte Fenstergrösse, 150 % und 200 % Zoom ohne horizontales Scrollen', async () => {
  await reset();
  const noHorizontalScroll = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(760, 480));
  await page.waitForTimeout(300);
  assert.equal(await noHorizontalScroll(), true, 'bei 760 × 480');
  await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setContentSize(1600, 960);
    w.webContents.setZoomFactor(1.5);
  });
  await page.waitForTimeout(300);
  assert.equal(await noHorizontalScroll(), true, 'bei 150 % Zoom');

  // 200 % auf einer Fläche in Full-HD-Grösse (ohne Windows-Taskleiste).
  // Menüband, Navigation und Statusleiste müssen ganz sichtbar sein.
  await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setContentSize(1920, 1000);
    w.webContents.setZoomFactor(2);
  });
  await page.waitForTimeout(300);
  const at200 = await page.evaluate(() => {
    const visible = (sel) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return (
        !!r && r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
      );
    };
    return {
      viewport: `${innerWidth} × ${innerHeight}`,
      noScroll: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      nav: visible('[aria-label="Hauptnavigation"]'),
      status: visible('[data-region="statusbar"]'),
      ribbon: visible('[data-region="ribbon"]'),
    };
  });
  assert.deepEqual(
    { ...at200, viewport: undefined },
    { viewport: undefined, noScroll: true, nav: true, status: true, ribbon: true },
    `bei 200 % Zoom (Fläche ${at200.viewport})`,
  );
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(1));
});

test('Fachbuch und Exportkarten passen sich dem Arbeitsbereich an', async () => {
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  const resize = async (width, height) => {
    await app.evaluate(
      ({ BrowserWindow }, [w, h]) => {
        BrowserWindow.getAllWindows()[0].setContentSize(w, h);
      },
      [width, height],
    );
    await page.waitForFunction((w) => innerWidth >= w - 20 && innerWidth <= w + 20, width);
  };
  const layout = () =>
    page.locator('#document').evaluate((workspace) => {
      const contents = workspace.querySelector('.fachbuch-contents');
      const frame = workspace.querySelector('.workspace-frame');
      const columns = contents ? getComputedStyle(contents).gridTemplateColumns.split(' ').length : 0;
      return { columns, width: frame?.clientWidth, scrolls: workspace.scrollWidth > workspace.clientWidth };
    });
  await nav.getByRole('button', { name: 'Fachbuch' }).click();
  await resize(1600, 900);
  const wide = await layout();
  assert.equal(wide.columns, 2);
  assert.ok(wide.width > 1200);
  assert.equal(wide.scrolls, false);
  await resize(760, 480);
  const narrow = await layout();
  assert.equal(narrow.columns, 1);
  assert.equal(narrow.scrolls, false);
  await nav.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: 'üK-Arbeit', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'üK-Arbeit vorbereiten' });
  await dialog.getByText(/Lege zuerst/).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await layout().then(({ scrolls }) => scrolls), false);
});
