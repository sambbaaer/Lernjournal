// E2E: Rich-Text-Editor in den drei Abschnitten (AJ-06).
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { launchApp, runAxe, waitForNewSave } from './helpers.mjs';

let app;
let page;
let dir;

before(async () => {
  ({ app, page, dir } = await launchApp());
  await page.keyboard.press('Control+N');
  await page.getByLabel('Titel des Journals').fill('Farbmessung am Druckbogen');
});
after(async () => {
  await app?.close();
});

const editor = (name) => page.getByRole('textbox', { name, exact: true });
const ribbon = () => page.getByRole('tabpanel');
const tab = (name) => page.getByRole('tab', { name, exact: true });
const saved = () => page.getByTestId('statusbar-live').getByText('Gespeichert').waitFor();

test('Leere Abschnitte zeigen Hilfetexte als Platzhalter', async () => {
  const hint = await editor('Reflexion').locator('p').getAttribute('data-placeholder');
  assert.match(hint, /Was lief gut/);
});

test('Schreiben und formatieren über Menüband und Tastatur; Knopf zeigt Zustand', async () => {
  await editor('Durchführung').click();
  await page.keyboard.type('Messgerät kalibriert. ');
  await ribbon().getByRole('button', { name: 'Fett' }).click();
  assert.equal(await ribbon().getByRole('button', { name: 'Fett' }).getAttribute('aria-pressed'), 'true');
  await page.keyboard.type('Wichtig');
  await page.keyboard.press('Control+B'); // Tiptap-Kürzel
  await page.keyboard.type(' danach normal.');
  await page.keyboard.press('Enter');
  await ribbon().getByRole('button', { name: 'Nummerierung' }).click();
  await page.keyboard.type('Erster Schritt');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Zweiter Schritt');
  await saved();
  const html = await editor('Durchführung').innerHTML();
  assert.match(html, /<strong>Wichtig<\/strong>/);
  assert.match(html, /<ol[^>]*>.*Erster Schritt.*Zweiter Schritt.*<\/ol>/s);
});

test('«Tabelle» erscheint farbig und verschwindet beim Verlassen der Tabelle', async () => {
  await editor('Auftrag / Ausgangslage').click();
  await tab('Einfügen').click();
  await ribbon().getByRole('button', { name: 'Tabelle', exact: true }).click();
  const tableTab = tab('Tabelle');
  await tableTab.waitFor();
  const background = (name) => tab(name).evaluate((el) => getComputedStyle(el).backgroundColor);
  const tableBackground = await background('Tabelle');
  assert.notEqual(tableBackground, await background('Einfügen'));
  assert.equal(await tableTab.getAttribute('aria-selected'), 'false');

  await tab('Exportieren').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await tableTab.getAttribute('aria-selected'), 'true');
  assert.equal(await background('Tabelle'), tableBackground);
  await ribbon().getByRole('button', { name: 'Zeile unterhalb einfügen' }).click();
  assert.equal(await editor('Auftrag / Ausgangslage').locator('tr').count(), 4);
  // Einfügemarke in einen anderen Abschnitt → Register verschwindet
  await editor('Reflexion').click();
  await tableTab.waitFor({ state: 'detached' });

  await editor('Auftrag / Ausgangslage').locator('td').first().click();
  await tableTab.waitFor();
  assert.equal(await background('Tabelle'), tableBackground);
  await editor('Reflexion').click();
  await tab('Start').click();
});

test('Einfügen aus Word: Office-Tags, Skripte und Fremdformate werden entfernt', async () => {
  await editor('Reflexion').click();
  const wordHtml =
    '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body><!--[if gte mso 9]><xml>x</xml><![endif]-->' +
    '<p class="MsoNormal" style="mso-fareast-font-family:Calibri"><span style="color:red;font-size:20pt">Gut lief </span>' +
    '<b>die Farbmessung</b><o:p></o:p></p><script>window.__evil = 1</script><img src="file:///C:/x.png">' +
    '<p><a href="javascript:alert(1)">Gefährlicher Link</a></p></body></html>';
  await page.evaluate((html) => {
    const dt = new DataTransfer();
    dt.setData('text/html', html);
    dt.setData('text/plain', 'Gut lief die Farbmessung');
    document.activeElement.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  }, wordHtml);
  await saved();
  const html = await editor('Reflexion').innerHTML();
  assert.match(html, /Gut lief/);
  assert.match(html, /<strong>die Farbmessung<\/strong>/);
  assert.doesNotMatch(html, /script|<img|javascript:|mso|color:\s*red|o:p/i);
  assert.equal(await page.evaluate(() => window.__evil), undefined);
});

test('Weblink: www-Adresse wird zu https, unzulässige Adressen werden abgelehnt', async () => {
  await editor('Reflexion').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Fogra');
  await page.keyboard.down('Shift');
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
  await page.keyboard.up('Shift');
  await tab('Einfügen').click();
  await ribbon().getByRole('button', { name: 'Weblink' }).click();
  const dialog = page.getByRole('dialog', { name: 'Weblink' });
  await dialog.getByLabel('Adresse').fill('javascript:alert(1)');
  await dialog.getByRole('button', { name: 'Übernehmen' }).click();
  await dialog.getByText('Bitte eine Webadresse eingeben').waitFor();
  assert.deepEqual(await runAxe(page), [], 'Linkdialog');
  const preview = dialog.getByRole('checkbox', { name: 'Als Vorschaukarte einfügen' });
  await dialog.getByLabel('Adresse').fill('http://example.org');
  assert.equal(await preview.isDisabled(), true);
  assert.equal(await preview.isChecked(), false);
  await dialog.getByText(/Neue Vorschauen brauchen HTTPS/).waitFor();
  await dialog.getByLabel('Adresse').fill('www.fogra.org');
  assert.equal(await preview.isEnabled(), true);
  assert.equal(await preview.isChecked(), true);
  await preview.uncheck();
  await dialog.getByRole('button', { name: 'Übernehmen' }).click();
  await saved();
  assert.equal(await editor('Reflexion').locator('a').getAttribute('href'), 'https://www.fogra.org/');
  await tab('Start').click();
});

test('Weblink-Karte übernimmt Seitendaten und Bild, bleibt offline gespeichert und lässt sich umwandeln', async () => {
  // Kein externer Server im Test. Die echte Vorschaulogik ab dem
  // IPC-Ergebnis, Bildaufbereitung und Journalspeicherung bleiben aktiv.
  const png = readFileSync(new URL('fixtures/screenshot.png', import.meta.url)).toString('base64');
  await app.evaluate(({ ipcMain }, png) => {
    ipcMain.removeHandler('weblink:preview');
    ipcMain.handle('weblink:preview', (_event, req) => {
      if (req.kind === 'page')
        return {
          ok: true,
          data: {
            kind: 'page',
            url: 'https://example.org/fachwissen/offset',
            html: '<head><title>Seitentitel</title><meta property="og:title" content="Bogenoffset &amp; Farbe"><meta name="description" content="Grundlagen des indirekten Drucks."><meta property="og:image" content="bild.png"></head>',
          },
        };
      if (req.url !== 'https://example.org/fachwissen/bild.png') return { ok: true, data: null };
      return {
        ok: true,
        data: {
          kind: 'image',
          mime: 'image/png',
          data: new Uint8Array(Buffer.from(png, 'base64')),
        },
      };
    });
  }, png);
  await editor('Durchführung').click();
  await tab('Einfügen').click();
  await ribbon().getByRole('button', { name: 'Weblink' }).click();
  const dialog = () => page.getByRole('dialog', { name: 'Weblink' });
  const url = 'https://example.org/offset';
  await dialog().getByLabel('Adresse').fill(url);
  await waitForNewSave(page, () => dialog().getByRole('button', { name: 'Übernehmen' }).click());
  const card = () => editor('Durchführung').locator('.lj-web-preview');
  assert.match(await card().innerText(), /Bogenoffset & Farbe\s+Grundlagen des indirekten Drucks/);
  assert.match(await card().innerText(), /https:\/\/example.org\/offset/);
  await card().locator('img').waitFor();
  await page.waitForFunction(() => document.querySelector('.lj-web-preview img')?.naturalWidth > 0);
  assert.deepEqual(await runAxe(page), [], 'Weblink-Karte');
  await app.close();
  ({ app, page } = await launchApp({ dir }));
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Journale' })
    .click();
  await page.getByRole('row', { name: /Farbmessung am Druckbogen/ }).dblclick();
  await card().getByText('Bogenoffset & Farbe').waitFor();
  await page.waitForFunction(() => document.querySelector('.lj-web-preview img')?.naturalWidth > 0);
  const targets = { docx: path.join(dir, 'Linkkarte.docx'), pdf: path.join(dir, 'Linkkarte.pdf') };
  await app.evaluate(({ dialog }, targets) => {
    dialog.showSaveDialog = async (...args) => {
      const extension = args.at(-1).filters[0].extensions[0];
      return { canceled: false, filePath: targets[extension] };
    };
  }, targets);
  const exports = await page.evaluate(async () => {
    const list = await window.lernjournal.journal.list({ includeArchived: false });
    const id = list.data.find((journal) => journal.title === 'Farbmessung am Druckbogen').id;
    const req = { id, noticeAccepted: true };
    return [
      await window.lernjournal.export.journalDocx(req),
      await window.lernjournal.export.journalPdf(req),
    ];
  });
  for (const result of exports) assert.equal(result.data?.status, 'saved', JSON.stringify(result));
  const docx = unzipSync(readFileSync(targets.docx));
  const xml = strFromU8(docx['word/document.xml']);
  assert.match(xml, /Bogenoffset &amp; Farbe/);
  assert.ok(xml.includes(url));
  assert.ok(Object.keys(docx).some((file) => file.startsWith('word/media/') && file.endsWith('.png')));
  const pdf = readFileSync(targets.pdf).toString('latin1');
  assert.match(pdf, /^%PDF-/);
  assert.match(pdf, /\/Subtype\s*\/Image\b/);
  assert.ok(pdf.includes(url));

  await card().getByRole('button', { name: 'Weblink-Vorschau bearbeiten' }).click();
  await dialog().getByRole('checkbox', { name: 'Als Vorschaukarte einfügen' }).uncheck();
  await waitForNewSave(page, () => dialog().getByRole('button', { name: 'Übernehmen' }).click());
  assert.equal(await editor('Durchführung').getByRole('link', { name: url }).getAttribute('href'), url);
  assert.equal(await card().count(), 0);

  await editor('Durchführung').press('Control+End');
  await tab('Einfügen').click();
  await ribbon().getByRole('button', { name: 'Weblink' }).click();
  await dialog().getByRole('checkbox', { name: 'Als Vorschaukarte einfügen' }).check();
  await dialog().getByLabel('Adresse').fill('http://localhost/offline');
  assert.equal(
    await dialog().getByRole('checkbox', { name: 'Als Vorschaukarte einfügen' }).isDisabled(),
    true,
  );
  await waitForNewSave(page, () => dialog().getByRole('button', { name: 'Übernehmen' }).click());
  assert.equal(await card().count(), 0);
  const plain = editor('Durchführung').locator('a[href="http://localhost/offline"]');
  await plain.waitFor();
  assert.ok((await plain.boundingBox()).height >= 24);
  assert.deepEqual(await runAxe(page), [], 'HTTP-Textlink');

  // Ein nicht erreichbares HTTPS-Ziel liefert weiterhin eine lokale Karte ohne Bild.
  await editor('Durchführung').press('Control+End');
  await tab('Einfügen').click();
  await ribbon().getByRole('button', { name: 'Weblink' }).click();
  await dialog().getByLabel('Adresse').fill('https://localhost/offline');
  await dialog().getByRole('checkbox', { name: 'Als Vorschaukarte einfügen' }).check();
  await waitForNewSave(page, () => dialog().getByRole('button', { name: 'Übernehmen' }).click());
  await card().getByText('https://localhost/offline', { exact: true }).waitFor();
  assert.equal(await card().locator('img').count(), 0);
  assert.equal(await editor('Durchführung').locator('a[href="https://localhost/offline"]').count(), 0);
});

test('Strg+S speichert sofort; Dokumentansicht mit Inhalt ist barrierefrei', async () => {
  await editor('Reflexion').click();
  await page.keyboard.type(' Nächstes Mal früher prüfen.');
  await page.keyboard.press('Control+S');
  await saved();
  assert.deepEqual(await runAxe(page), []);
});

test('Inhalt übersteht einen Neustart', async () => {
  await app.close();
  ({ app, page } = await launchApp({ dir }));
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Journale' })
    .click();
  await page.getByRole('row', { name: /Farbmessung am Druckbogen/ }).dblclick();
  await editor('Durchführung').waitFor();
  assert.match(await editor('Durchführung').innerHTML(), /<strong>Wichtig<\/strong>/);
  assert.equal(await editor('Auftrag / Ausgangslage').locator('tr').count(), 4);
  assert.match(await editor('Reflexion').textContent(), /Nächstes Mal früher prüfen/);
});

test('Menüband «Start → Einfügen» und der «Einfügen»-Knopf am Seitenende nutzen den Paste-Event', async () => {
  await tab('Start').click();
  await editor('Reflexion').click();
  await page.keyboard.press('End');
  // Simuliert die Windows-Zwischenablage für diesen Aufruf, ohne die tatsächliche zu verändern.
  const stub = (enabled) =>
    app.evaluate(({ BrowserWindow }, enabled) => {
      const contents = BrowserWindow.getAllWindows()[0].webContents;
      if (!enabled) {
        contents.paste = globalThis.__originalPaste;
        contents.pasteAndMatchStyle = globalThis.__originalPastePlain;
        delete globalThis.__originalPaste;
        delete globalThis.__originalPastePlain;
        return;
      }
      globalThis.__originalPaste = contents.paste;
      globalThis.__originalPastePlain = contents.pasteAndMatchStyle;
      contents.paste = () =>
        void contents.executeJavaScript(`(() => {
      const data = new DataTransfer();
      data.setData('text/html', '<p><strong>Einfügeprobe</strong></p>');
      document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    })()`);
      contents.pasteAndMatchStyle = () =>
        void contents.executeJavaScript(`(() => {
      const data = new DataTransfer();
      data.setData('text/plain', ' NurTextProbe');
      document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    })()`);
    }, enabled);
  await stub(true);
  try {
    await ribbon().getByRole('button', { name: 'Einfügen', exact: true }).click();
    await editor('Reflexion').locator('strong').filter({ hasText: 'Einfügeprobe' }).waitFor();

    const doc = page.getByRole('article', { name: 'Journal' });
    const trigger = doc.locator('summary', { hasText: 'Einfügen' });
    await trigger.click();
    const plainPaste = doc.getByRole('button', { name: /Nur Text übernehmen/ });
    const [anchor, item] = await Promise.all([trigger.boundingBox(), plainPaste.boundingBox()]);
    assert.ok(anchor && item && item.y + item.height < anchor.y, 'Einfüge-Menü klappt nach oben');
    await plainPaste.click();
    await editor('Reflexion').getByText('NurTextProbe').waitFor();

    await doc.locator('summary', { hasText: 'Einfügen' }).click();
    await doc.getByRole('button', { name: 'ΔE (Delta E (Farbabstand))' }).click();
    await editor('Reflexion')
      .getByText(/NurTextProbeΔE/)
      .waitFor();
  } finally {
    await stub(false);
  }
});

test('Journalkopf bleibt kompakt und Abschnitte lassen sich frei anpassen', async () => {
  const details = page.getByRole('button', { name: 'Journaldetails' });
  assert.equal(await details.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.getByLabel('Arbeitsdatum').isVisible(), false);
  await details.click();
  await page.getByLabel('Arbeitsdatum').waitFor();
  await details.click();
  await page.getByLabel('Arbeitsdatum').waitFor({ state: 'hidden' });

  await tab('Einfügen').click();
  await ribbon().getByRole('button', { name: 'Abschnitt hinzufügen' }).click();
  const form = page.getByRole('dialog', { name: 'Abschnitt hinzufügen' });
  await form.getByLabel('Überschrift (optional)').fill('Messdaten');
  await form.getByRole('button', { name: 'Hinzufügen' }).click();
  await form.waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Messdaten');
  await page.keyboard.type('Feuchtwasserwerte laut Kontrollbogen.');

  const actions = (heading) => page.getByLabel(`Abschnitt bearbeiten · ${heading}`);
  await actions('Messdaten').click();
  await page.getByRole('button', { name: 'Umbenennen …' }).click();
  const rename = page.getByRole('dialog', { name: 'Abschnitt umbenennen' });
  await rename.getByLabel('Überschrift (optional)').fill('Kontrollwerte');
  await rename.getByRole('button', { name: 'Übernehmen' }).click();
  await actions('Kontrollwerte').click();
  await page.getByRole('button', { name: 'Nach oben verschieben' }).click();
  const headings = () =>
    page.getByRole('article', { name: 'Journal' }).getByRole('heading', { level: 2 }).allTextContents();
  assert.deepEqual(await headings(), [
    'Auftrag / Ausgangslage',
    'Durchführung',
    'Kontrollwerte',
    'Reflexion',
  ]);
  await actions('Auftrag / Ausgangslage').click();
  await page.getByRole('button', { name: 'Abschnitt entfernen …' }).click();
  const remove = page.getByRole('alertdialog', { name: 'Abschnitt entfernen?' });
  await remove.getByRole('button', { name: 'Entfernen' }).click();
  await page.keyboard.press('Control+S');
  await saved();

  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Journale' })
    .click();
  await page.getByRole('row', { name: /Farbmessung am Druckbogen/ }).dblclick();
  await editor('Kontrollwerte').waitFor();
  assert.deepEqual(await headings(), ['Durchführung', 'Kontrollwerte', 'Reflexion']);
  assert.match(await editor('Kontrollwerte').textContent(), /Feuchtwasserwerte laut Kontrollbogen/);
  assert.deepEqual(await runAxe(page), []);
});

test('Ganze Vorlagen werden unter dem vorhandenen Inhalt angehängt und gespeichert', async () => {
  const document = page.getByRole('article', { name: 'Journal' });
  const headings = () => document.getByRole('heading', { level: 2 }).allTextContents();
  const original = await headings();
  const form = page.getByRole('dialog', { name: 'Abschnitt hinzufügen' });

  await document.getByRole('button', { name: 'Abschnitt hinzufügen' }).click();
  await form.waitFor();
  assert.deepEqual(await runAxe(page), []);
  await form.getByRole('button', { name: /^Maschinenwerte/ }).click();
  await form.waitFor({ state: 'detached' });
  const machine = ['Maschine und Einsatz', 'Kennwerte', 'Hinweise zur Praxis'];
  assert.deepEqual(await headings(), [...original, ...machine]);
  await editor('Kennwerte').getByRole('cell', { name: 'Maximales Format' }).waitFor();

  await tab('Einfügen').click();
  await ribbon().getByRole('button', { name: 'Abschnitt hinzufügen' }).click();
  await form.getByRole('button', { name: /^Arbeitsablauf/ }).click();
  await form.waitFor({ state: 'detached' });
  const workflow = ['Vorbereitung', 'Arbeitsschritte', 'Kontrolle und Ergebnis'];
  assert.deepEqual(await headings(), [...original, ...machine, ...workflow]);
  await editor('Arbeitsschritte').locator('ol li').waitFor();
  await page.keyboard.press('Control+S');
  await saved();

  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Journale' })
    .click();
  await page.getByRole('row', { name: /Farbmessung am Druckbogen/ }).dblclick();
  await editor('Arbeitsschritte').locator('ol li').waitFor();
  await saved();
  assert.deepEqual(await headings(), [...original, ...machine, ...workflow]);
  assert.match(await editor('Kontrollwerte').textContent(), /Feuchtwasserwerte laut Kontrollbogen/);
  assert.equal(
    await editor('Maschine und Einsatz').locator('p').getAttribute('data-placeholder'),
    'Hersteller, Modell und Einsatzgebiet.',
  );
});
