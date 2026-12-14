import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { launchApp, runAxe } from './helpers.mjs';

test('üK-Arbeit schreiben, wieder öffnen und in den vorgesehenen Varianten exportieren', async (t) => {
  let { app, page, dir } = await launchApp();
  t.after(async () => app?.close());
  const nav = (name) =>
    page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name, exact: true });
  await nav('Einstellungen').click();
  await page.getByRole('tab', { name: 'üK-Arbeiten', exact: true }).click();
  await page.getByLabel('Mindestumfang in Zeichen').fill('60');
  await page.getByRole('button', { name: 'Einstellungen speichern' }).click();
  await page.getByText('Einstellungen für üK-Arbeiten gespeichert.').waitFor();
  await nav('üK-Arbeiten').click();
  await page.getByRole('button', { name: 'üK-Arbeit 1 von 3 anlegen' }).click();
  await page.getByLabel('Thema der üK-Arbeit').fill('Farbführung im Bogenoffset');
  assert.equal(await nav('üK-Arbeiten').getAttribute('aria-current'), 'page');
  await page.getByLabel('Klasse', { exact: true }).fill('MT 25');
  await page.getByLabel('Schule', { exact: true }).fill('Berufsfachschule');
  await page.getByLabel('Abgabetermin', { exact: true }).fill('2027-01-15');
  await page.getByRole('button', { name: /Zeichen.*zu kurz/ }).waitFor();
  const body = page.getByRole('textbox', { name: 'Hauptteil', exact: true });
  await body.fill('Die Farbführung am Druckwerk untersucht Lea Muster.');
  await page.getByRole('button', { name: /Zeichen.*im Rahmen/ }).waitFor();
  await page.getByRole('button', { name: /Zeichen.*im Rahmen/ }).click();
  await page
    .getByRole('dialog', { name: 'Zeichenumfang' })
    .getByText('Quellenverzeichnis', { exact: true })
    .waitFor();
  await page.keyboard.press('Escape');
  await body.click();
  await page.getByRole('tab', { name: 'Einfügen', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page
    .getByRole('tabpanel', { name: 'Einfügen' })
    .getByRole('button', { name: 'Bild', exact: true })
    .click();
  await (await chooser).setFiles(path.resolve('e2e/fixtures/bild.webp'));
  await page.getByLabel('Bildlegende').fill('Kontrollstreifen');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+S');
  await page.getByRole('button', { name: 'Gespeichert', exact: true }).waitFor();
  await nav('üK-Arbeiten').click();
  await page.getByRole('button', { name: 'Als abgegeben markieren' }).click();
  await page.getByText(/^Abgegeben · /).waitFor();
  await app.close();
  ({ app, page } = await launchApp({ dir }));
  await nav('Journale').click();
  assert.equal(await page.getByText('Farbführung im Bogenoffset', { exact: true }).count(), 0);
  await nav('Fachbuch').click();
  await page
    .getByRole('list', { name: 'Kapitel' })
    .getByRole('button', { name: /^üK-Arbeiten/ })
    .click();
  await page.getByText('Farbführung im Bogenoffset', { exact: true }).waitFor();
  await nav('Export').click();
  await page.getByRole('button', { name: 'QV-Abgabe', exact: true }).click();
  await page.getByText('0 von mindestens 12 Lernberichten ausgewählt.').waitFor();
  assert.equal(await page.getByText('Farbführung im Bogenoffset', { exact: true }).count(), 0);
  await page.keyboard.press('Escape');
  await nav('üK-Arbeiten').click();
  await page.getByRole('button', { name: 'Öffnen', exact: true }).click();
  assert.equal(await page.getByLabel('Klasse', { exact: true }).inputValue(), 'MT 25');
  assert.equal(await page.getByLabel('Thema der üK-Arbeit').getAttribute('readonly'), '');
  assert.deepEqual(await runAxe(page), []);
  await app.evaluate(({ app }) => {
    globalThis.__testPdfUrls = [];
    app.on('web-contents-created', (_event, contents) => {
      contents.on('did-finish-load', () => {
        const url = contents.getURL();
        if (url.includes('/print/document')) globalThis.__testPdfUrls.push(url);
      });
    });
  });

  async function saveAs(name, variant, format) {
    const target = path.join(dir, name);
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, target);
    if (variant === 'print') {
      await page.getByRole('button', { name: 'Exportieren …', exact: true }).click();
      await page
        .getByRole('dialog', { name: 'üK-Arbeit exportieren' })
        .getByLabel('Variante')
        .selectOption(variant);
    } else {
      await nav('Export').click();
      await page.getByRole('button', { name: 'üK-Arbeit', exact: true }).click();
      const setup = page.getByRole('dialog', { name: 'üK-Arbeit vorbereiten' });
      await setup.getByRole('radio', { name: /^Digital \(anonym\)/ }).check();
      assert.deepEqual(await runAxe(page), []);
      await setup
        .getByRole('button', { name: `Als ${format === 'pdf' ? 'PDF' : 'Word'} exportieren …` })
        .click();
    }
    const dialog = page.getByRole('dialog', { name: 'üK-Arbeit exportieren' });
    await dialog.getByRole('button', { name: /Verstanden, weiter/ }).click();
    await dialog.getByText(name, { exact: true }).waitFor({ timeout: 30000 });
    await dialog.getByRole('button', { name: 'Schliessen' }).click();
    return readFileSync(target);
  }
  const print = await saveAs('uek-druck.pdf', 'print', 'pdf');
  assert.match(print.toString('latin1'), /\/Outlines\b/);
  assert.match(print.toString('latin1'), /\/Subtype\s*\/Image\b/);
  assert.ok(
    (await app.evaluate(() => globalThis.__testPdfUrls)).some((url) => url.includes('seitenzahlen=1')),
  );
  const digital = await saveAs('uek-digital.docx', 'anonymous', 'docx');
  const parts = unzipSync(digital);
  for (const [name, bytes] of Object.entries(parts))
    assert.doesNotMatch(strFromU8(bytes, true), /Lea Muster/i, name);
  assert.match(strFromU8(parts['word/document.xml']), /Eigenständigkeitserklärung/);
  assert.match(strFromU8(parts['word/document.xml']), /\[Name entfernt\]/);
  assert.match(strFromU8(parts['word/styles.xml']), /w:sz w:val="24"/);
  assert.ok(Object.keys(parts).some((part) => part.startsWith('word/media/')));
  const anonymousPdf = await saveAs('uek-digital.pdf', 'anonymous', 'pdf');
  assert.doesNotMatch(anonymousPdf.toString('latin1'), /Lea Muster/i);
  await nav('Export').click();
  await page.getByRole('button', { name: 'Fachbuch', exact: true }).last().click();
  const target = path.join(dir, 'fachbuch.docx');
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
  }, target);
  await page.getByRole('button', { name: 'Als Word exportieren …', exact: true }).click();
  const book = page.getByRole('dialog', { name: 'Fachbuch als Word exportieren' });
  await book.getByRole('button', { name: /Verstanden, weiter/ }).click();
  await book.getByText('fachbuch.docx', { exact: true }).waitFor({ timeout: 30000 });
  const doc = strFromU8(unzipSync(readFileSync(target))['word/document.xml']);
  assert.match(doc, /üK-Arbeiten/);
  assert.equal([...doc.matchAll(/<w:bookmarkStart\b[^>]*w:name="j_/g)].length, 1);
});
