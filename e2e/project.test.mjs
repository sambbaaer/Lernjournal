// E2E: Projekt anlegen, öffnen, Profil, Neustart (AJ-03).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { launchApp, openJournalDetails, runAxe, waitForNewSave } from './helpers.mjs';

test('Erster Start: Startbildschirm mit Hinweis «inoffizielles Hilfsmittel», barrierefrei', async () => {
  const { app, page } = await launchApp({ withProject: false });
  try {
    await page.getByText('Inoffizielles Hilfsmittel.').waitFor();
    assert.equal(await page.title(), 'Lernjournal');
    const start = page.getByRole('main', { name: 'Lernjournal' });
    await start
      .locator('img')
      .first()
      .evaluate((img) => img.decode());
    for (const name of [/Neues Lernjournal anlegen/, /Vorhandenes öffnen/, /Projekt importieren/]) {
      const icon = start.getByRole('button', { name }).locator('img');
      await icon.evaluate((img) => img.decode());
    }
    assert.equal(await start.locator('img').count(), 4);
    assert.deepEqual(await runAxe(page), []);
  } finally {
    await app.close();
  }
});

test('Erkannter OneDrive-Ordner zeigt einen neutralen Hinweis am Speicherort', async () => {
  const { app, page, dir } = await launchApp({ withProject: false });
  const location = path.join(dir, 'OneDrive', 'Lernjournal');
  mkdirSync(location, { recursive: true });
  try {
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] });
    }, location);
    await page.getByRole('button', { name: /Neues Lernjournal anlegen/ }).click();
    await page.getByRole('button', { name: /Anderen Ordner wählen/ }).click();
    const hint = page.getByText('Ordner in OneDrive.', { exact: true });
    await hint.waitFor();
    assert.equal(await hint.locator('xpath=ancestor::*[@role="alert" or @role="status"]').count(), 0);
    await page.getByRole('button', { name: 'Weiter' }).click();
    await page.getByLabel('Dein Name').fill('Lea Muster');
    await page.getByRole('button', { name: 'Weiter' }).click();
    await page.getByRole('button', { name: 'Lernjournal anlegen' }).click();
    await page.getByRole('heading', { level: 1, name: 'Was hast du heute gelernt?' }).waitFor();
    await page.getByText('Hallo, Lea!', { exact: true }).waitFor();
    assert.ok(existsSync(path.join(location, 'journal.sqlite')));
    assert.equal(await hint.count(), 0);
    await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
    await page.getByRole('tab', { name: 'Projekt & Daten', exact: true }).click();
    await page
      .getByRole('region', { name: 'Projekt' })
      .getByText('Ordner in OneDrive.', { exact: true })
      .waitFor();
  } finally {
    await app.close();
  }
});

test('Startseite spricht Lea an und zeigt Journale nach Monat, Entwurf und Erinnerung', async () => {
  const { app, page } = await launchApp();
  const months = page.getByRole('region', { name: 'Letzte 12 Monate' });
  const currentMonth = months.locator('[aria-current="date"]');
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  try {
    await page.getByRole('heading', { level: 1, name: 'Was hast du heute gelernt?' }).waitFor();
    await page.getByText('Hallo, Lea!', { exact: true }).waitFor();
    await page.getByRole('heading', { name: 'Drei Fragen für deinen Lernbericht' }).waitFor();
    await currentMonth.getByText(/0 Einträge/).waitFor({ state: 'attached' });
    assert.equal(await months.getByRole('listitem').count(), 12);
    await page.getByRole('button', { name: 'Neues Journal', exact: true }).click();
    await page.getByLabel('Titel des Journals').fill('Erster Andruck');
    await page.getByTestId('statusbar-live').getByText('Gespeichert', { exact: true }).waitFor();
    await nav.getByRole('button', { name: 'Start', exact: true }).click();
    await currentMonth.getByText(/1 Eintrag/).waitFor({ state: 'attached' });
    const draft = page.getByRole('region', { name: 'Letzter Entwurf' });
    await draft.getByText('Erster Andruck').waitFor();
    assert.deepEqual(await runAxe(page), []);
    await draft.getByRole('button', { name: 'Weiterschreiben' }).click();
    await page.getByLabel('Titel des Journals').waitFor();
    assert.equal(await page.getByLabel('Titel des Journals').inputValue(), 'Erster Andruck');
    const today = new Date();
    const previous = new Date(today.getFullYear(), today.getMonth() - 1, 10, 12);
    const workDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short' }).format(previous);
    await openJournalDetails(page);
    await waitForNewSave(page, () => page.getByLabel('Arbeitsdatum', { exact: true }).fill(workDate));
    await nav.getByRole('button', { name: 'Start', exact: true }).click();
    await currentMonth.getByText(/0 Einträge/).waitFor({ state: 'attached' });
    const filledMonths = months.locator('[data-filled="true"]');
    assert.equal(await filledMonths.count(), 1);
    const expectedMonth = new Intl.DateTimeFormat('de-CH', { month: 'long', year: 'numeric' }).format(
      previous,
    );
    assert.equal(await filledMonths.getAttribute('title'), `${expectedMonth} · 1 Eintrag`);
    await months.getByRole('button', { name: 'Erinnerung einstellen' }).click();
    const reminder = page.getByRole('checkbox', { name: /Windows-Erinnerung für neue Journale/ });
    await reminder.waitFor();
    assert.equal(await reminder.evaluate((input) => input === document.activeElement), true);
    assert.equal(await reminder.isChecked(), false);
    await reminder.check();
    await page.getByText(/solange Lernjournal geöffnet ist/).waitFor();
    assert.equal(await page.locator('input[type="time"]').count(), 0);
  } finally {
    await app.close();
  }
});

test('Assistent: Standardwerte, Profil, Anlegen, Neustart öffnet das Projekt automatisch', async () => {
  const { app, page, dir } = await launchApp({ withProject: false });
  let projectPath;
  try {
    await page.getByRole('button', { name: /Neues Lernjournal anlegen/ }).click();
    // Schritt 1: Vorschlag liegt in «Dokumente\Lernjournal» des Testordners
    projectPath = (await page.getByTestId('wizard-location').textContent()).trim();
    assert.equal(projectPath, path.join(dir, 'Dokumente', 'Lernjournal'));
    assert.deepEqual(await runAxe(page), [], 'Schritt 1');
    await page.getByRole('button', { name: 'Weiter' }).click();
    // Schritt 2: Fachrichtung Print ist vorausgewählt
    assert.equal(await page.getByRole('radio', { name: 'Print', exact: true }).isChecked(), true);
    await page.getByLabel('Dein Name').fill('Lea Muster');
    await page.getByLabel(/Lehrbetrieb/).fill('Druckerei Beispiel AG');
    await page.getByLabel(/Lehrbeginn/).fill('2025-08-04');
    const colors = page.getByRole('group', { name: 'Lieblingsfarbe (optional)' });
    assert.equal(await colors.getByRole('radio', { name: 'PMS 7609 C – Ziegelrot' }).isChecked(), true);
    // Assistent und Einstellungen zeigen denselben Farbfächer
    assert.equal(await colors.getByRole('radio').count(), 22);
    for (const name of ['PMS 032 C – Signalrot', 'PMS Rhodamine Red C – Rhodamin', 'PMS Green C – Grün']) {
      await colors.getByRole('radio', { name, exact: true }).waitFor();
    }
    await colors.getByRole('radio', { name: 'PMS 7715 C – Petrol' }).check();
    assert.equal(await page.locator('main').getAttribute('data-accent'), 'petrol');
    assert.equal(await page.locator('html').getAttribute('data-accent'), 'brick');
    assert.deepEqual(await runAxe(page), [], 'Schritt 2');
    await page.getByRole('button', { name: 'Weiter' }).click();
    // Schritt 3: Kategorien a–g vorgeschlagen
    await page.getByText('e – Ausführen von Druckaufträgen').waitFor();
    assert.deepEqual(await runAxe(page), [], 'Schritt 3');
    await page.getByRole('button', { name: 'Lernjournal anlegen' }).click();

    await page.getByRole('heading', { level: 1, name: 'Was hast du heute gelernt?' }).waitFor();
    await page.getByText('Hallo, Lea!', { exact: true }).waitFor();
    assert.equal(await page.locator('html').getAttribute('data-accent'), 'petrol');
    for (const f of ['journal.sqlite', 'media', 'backups', 'exports', 'project.lock']) {
      assert.ok(existsSync(path.join(projectPath, f)), `${f} fehlt`);
    }
  } finally {
    await app.close();
  }
  // Nach dem Beenden ist die Sperre freigegeben
  assert.equal(existsSync(path.join(projectPath, 'project.lock')), false, 'Sperre nicht freigegeben');

  // Neustart mit denselben Benutzerdaten: Projekt wird automatisch geöffnet
  const second = await launchApp({ withProject: false, dir });
  try {
    await second.page.getByRole('heading', { level: 1, name: 'Was hast du heute gelernt?' }).waitFor();
    await second.page.getByText('Hallo, Lea!', { exact: true }).waitFor();
    const newJournal = second.page.getByRole('button', { name: 'Neues Journal', exact: true });
    assert.equal(
      await newJournal.evaluate((button) => getComputedStyle(button).backgroundColor),
      'rgb(47, 112, 120)',
    );
    await second.page
      .getByRole('navigation', { name: 'Hauptnavigation' })
      .getByRole('button', { name: 'Einstellungen' })
      .click();
    const accents = second.page.getByRole('group', { name: 'Akzentfarbe' });
    assert.equal(await accents.getByRole('radio').count(), 22);
    assert.equal(
      await accents.getByRole('radio', { name: 'PMS 7715 C – Petrol', exact: true }).isChecked(),
      true,
    );
    await accents.getByRole('radio', { name: 'PMS 286 C – Königsblau', exact: true }).check();
    assert.equal(await second.page.locator('html').getAttribute('data-accent'), 'royal-blue');

    await second.page.getByRole('tab', { name: 'Projekt & Daten', exact: true }).click();
    assert.equal(await second.page.getByLabel(/Lehrbetrieb/).inputValue(), 'Druckerei Beispiel AG');
    assert.equal(await second.page.getByLabel(/Lehrbeginn/).inputValue(), '2025-08-04');
    assert.equal(await second.page.getByTestId('project-path').textContent(), projectPath);
    await second.page.getByRole('button', { name: 'Projekt schliessen', exact: true }).click();
    await second.page.getByRole('button', { name: /Neues Lernjournal anlegen/ }).click();
    await second.page.getByRole('button', { name: 'Weiter', exact: true }).click();
    // Der Assistent zeigt dieselben Farben und übernimmt die aktuelle Wahl
    assert.equal(
      await second.page.getByRole('radio', { name: 'PMS 286 C – Königsblau', exact: true }).isChecked(),
      true,
    );
  } finally {
    await second.app.close();
  }
});

test('Einstellungen: Profil ändern, speichern, barrierefrei; Projekt schliessen und wieder öffnen', async () => {
  const { app, page } = await launchApp();
  try {
    await page
      .getByRole('navigation', { name: 'Hauptnavigation' })
      .getByRole('button', { name: 'Einstellungen' })
      .click();
    await page.getByRole('tab', { name: 'Projekt & Daten', exact: true }).click();
    assert.deepEqual(await runAxe(page), []);
    await page.getByRole('radio', { name: 'Printmediatechnik' }).check();
    await page.getByRole('button', { name: 'Profil speichern' }).click();
    await page.getByTestId('statusbar-live').getByText('Profil gespeichert.').waitFor();

    await page.getByRole('button', { name: 'Projekt schliessen' }).click();
    await page.locator('#welcome-title').waitFor();
    await page.getByRole('button', { name: /Mein Lernjournal/ }).click();
    await page.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor();
    await page
      .getByRole('navigation', { name: 'Hauptnavigation' })
      .getByRole('button', { name: 'Einstellungen' })
      .click();
    await page.getByRole('tab', { name: 'Projekt & Daten', exact: true }).click();
    assert.equal(await page.getByRole('radio', { name: 'Printmediatechnik' }).isChecked(), true);
  } finally {
    await app.close();
  }
});

test('Renderer kann keine beliebigen Ordner anlegen oder öffnen', async () => {
  const { app, page, dir } = await launchApp();
  try {
    const fremd = path.join(dir, 'nicht-freigegeben');
    const r = await page.evaluate(async (p) => {
      const profile = { displayName: '', company: null, apprenticeshipStart: null, specialization: 'print' };
      const created = await window.lernjournal.project.create({
        path: p,
        title: 'X',
        profile,
        seedCategories: false,
      });
      const opened = await window.lernjournal.project.open({ path: 'C:\\\\Windows' });
      return [created.ok && created.data.status, opened.ok && opened.data.status];
    }, fremd);
    assert.deepEqual(r, ['not-allowed', 'not-allowed']);
    assert.equal(existsSync(fremd), false);
  } finally {
    await app.close();
  }
});
