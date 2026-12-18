import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './helpers.mjs';

test('Grosse Journalliste begrenzt die erste Ansicht, filtert alle Einträge und behält den Tastaturfokus', async (t) => {
  const first = await launchApp();

  try {
    await first.page.evaluate(async () => {
      const api = window.lernjournal;
      function ok(r) {
        if (!r.ok) throw new Error('Testjournal konnte nicht gespeichert werden. ' + JSON.stringify(r));
        return r.data;
      }
      for (let i = 0; i < 105; i++) {
        const j = ok(await api.journal.create());
        ok(
          await api.journal.updateMeta({
            id: j.id,
            meta: {
              title: 'Kontrolle ' + i,
              workDate: '2026-10-16',
              learningPlace: 'betrieb',
              schoolYearOverride: null,
            },
          }),
        );
        ok(
          await api.journal.updateSections({
            id: j.id,
            sections: j.sections.map((s) => ({
              ...s,
              doc: {
                type: 'doc',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Druckbogen und Farbmessung am Leitstand. '.repeat(10) }],
                  },
                ],
              },
            })),
          }),
        );
      }
    });
  } finally {
    await first.app.close();
  }

  const started = performance.now();
  const { app, page } = await launchApp({ dir: first.dir, withProject: false });
  t.after(() => app.close());
  page.setDefaultTimeout(12000);
  await page.locator('.home-draft').waitFor();
  const home = performance.now();
  assert.match(
    await page.locator('.home-question').evaluate((el) => getComputedStyle(el).fontFamily),
    /Segoe UI Variable Display/,
  );
  assert.equal(
    await page.locator('.window-titlebar-content').evaluate((el) => getComputedStyle(el).fontSize),
    '14px',
  );
  const lazy = () =>
    page.evaluate(
      () =>
        performance
          .getEntriesByType('resource')
          .filter((e) => /\/(DrawingEditor|PhotoInboxDialog|libheif-bundle)-/.test(e.name)).length,
    );
  assert.equal(await lazy(), 0);
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Journale', exact: true })
    .click();
  const rows = page.locator('tr[data-id]');
  await rows.nth(99).waitFor();
  t.diagnostic(
    '105 Journale, Start inkl. Electron ' +
      Math.round(home - started) +
      ' ms, Liste ' +
      Math.round(performance.now() - home) +
      ' ms',
  );
  assert.equal(await rows.count(), 100);
  const more = page.getByRole('button', { name: 'Weitere Journale anzeigen (100 von 105)' });
  await more.waitFor();
  const shown = await rows.evaluateAll((items) =>
    items.map((el) => el.cells[0].querySelector('span').textContent),
  );
  const hidden = Array.from({ length: 105 }, (_, i) => 'Kontrolle ' + i).find(
    (title) => !shown.includes(title),
  );
  const filter = page.getByLabel('Journale nach Titel filtern');
  assert.ok(hidden);
  await filter.fill(hidden);
  await rows
    .filter({ has: page.getByText(hidden, { exact: true }) })
    .first()
    .waitFor();
  await filter.fill('');
  await rows.nth(99).press('ArrowDown');
  await rows.nth(100).waitFor();
  assert.equal(await rows.count(), 105);
  assert.equal(await rows.nth(100).evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press('Enter');
  await page.locator('.lj-editor').first().waitFor();
  assert.equal(
    await page
      .locator('.lj-editor')
      .first()
      .evaluate((el) => getComputedStyle(el).fontSize),
    '16px',
  );
  assert.equal(await lazy(), 0);
});
