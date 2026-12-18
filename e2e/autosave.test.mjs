// E2E: Speichern ohne Datenverlust (AJ-08) – Schliessen, harter Absturz,
// gesperrte Datenbank mit automatischem Wiederholversuch.
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { launchApp, waitForNewSave } from './helpers.mjs';

const editor = (page, name) => page.getByRole('textbox', { name, exact: true });
const live = (page) => page.getByTestId('statusbar-live');

async function openJournal(page, title) {
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Journale' })
    .click();
  await page.getByRole('row', { name: new RegExp(title) }).dblclick();
  await editor(page, 'Reflexion').waitFor();
}

// Harter Abbruch des ganzen Prozessbaums. Unter Windows beendet SIGKILL nur den
// Hauptprozess; die Electron-Kindprozesse würden weiterlaufen und die
// Einzelinstanz-Sperre halten. taskkill /T /F entspricht «Task beenden».
function hardKill(app) {
  const pid = app.process().pid;
  if (process.platform === 'win32')
    execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  else app.process().kill('SIGKILL');
}

function exited(app) {
  return new Promise((resolve) => app.process().once('exit', resolve));
}

test('Fenster direkt nach dem Tippen schliessen: Änderungen werden noch gespeichert', async () => {
  const first = await launchApp();
  await first.page.keyboard.press('Control+N');
  await first.page.getByLabel('Titel des Journals').fill('Schliessen-Test');
  await editor(first.page, 'Reflexion').click();
  await first.page.keyboard.type('Zuletzt getippter Satz.');
  // Sofort schliessen – vor Ablauf der 800 ms Ruhephase
  const done = exited(first.app);
  await first.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  await done;

  const second = await launchApp({ dir: first.dir });
  try {
    await openJournal(second.page, 'Schliessen-Test');
    assert.match(await editor(second.page, 'Reflexion').textContent(), /Zuletzt getippter Satz\./);
  } finally {
    await second.app.close();
  }
});

test('Harter Absturz nach «Gespeichert»: Daten intakt, verwaiste Sperre übernommen', async () => {
  const first = await launchApp();
  await first.page.keyboard.press('Control+N');
  // Erst den Titel fertig speichern lassen: Sonst könnte das Abwarten unten
  // auf das Speichern des Titels (beim Verlassen des Feldes) statt auf den Text
  // treffen, und der Test bräche den Prozess zu früh ab.
  await waitForNewSave(first.page, () => first.page.getByLabel('Titel des Journals').fill('Absturz-Test'));
  await editor(first.page, 'Durchführung').click();
  await waitForNewSave(first.page, () => first.page.keyboard.type('Vor dem Absturz gespeichert.'));
  const done = exited(first.app);
  hardKill(first.app); // wie Stromausfall oder Task-Manager «Task beenden»
  await done;

  // Datenbank direkt prüfen
  const dbFile = path.join(first.dir, 'Dokumente', 'Lernjournal', 'journal.sqlite');
  const db = new DatabaseSync(dbFile);
  assert.deepEqual({ ...db.prepare('PRAGMA integrity_check').get() }, { integrity_check: 'ok' });
  db.close();

  const second = await launchApp({ dir: first.dir });
  try {
    await openJournal(second.page, 'Absturz-Test');
    assert.match(await editor(second.page, 'Durchführung').textContent(), /Vor dem Absturz gespeichert\./);
  } finally {
    await second.app.close();
  }
});

test('Gesperrte Datenbank: «Speichern fehlgeschlagen», Wiederholversuch speichert ohne Verlust', async () => {
  const { app, page, dir } = await launchApp();
  try {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(760, 480));
    await page.keyboard.press('Control+N');
    await page.getByLabel('Titel des Journals').fill('Sperre-Test');
    await live(page).getByText('Gespeichert').waitFor();

    // Fremder Prozess sperrt die Datenbank für Schreibzugriffe (z. B. Backup-Software)
    const blocker = new DatabaseSync(path.join(dir, 'Dokumente', 'Lernjournal', 'journal.sqlite'));
    blocker.exec('PRAGMA busy_timeout = 0; BEGIN EXCLUSIVE');
    await editor(page, 'Reflexion').click();
    await page.keyboard.type('Text während der Sperre.');
    await live(page).getByText('Speichern fehlgeschlagen').waitFor({ timeout: 20000 });
    assert.doesNotMatch(await live(page).textContent(), /Gespeichert/);
    const retry = live(page).getByRole('button', { name: 'Erneut versuchen' });
    assert.ok(
      await retry.evaluate((button) => {
        const r = button.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
      }),
    );

    // Auch der Versuch beim Verlassen scheitert. Der Speichern-Knopf in
    // der Übersicht muss die Änderungen des geschlossenen Editors erreichen.
    await page
      .getByRole('navigation', { name: 'Hauptnavigation' })
      .getByRole('button', { name: 'Journale' })
      .click();
    await page.getByLabel('Titel des Journals').waitFor({ state: 'hidden' });
    await live(page).getByText('Speichern fehlgeschlagen').waitFor({ timeout: 20000 });

    // Sperre aufheben → «Erneut versuchen» speichert
    blocker.exec('ROLLBACK');
    blocker.close();
    await live(page).getByRole('button', { name: 'Erneut versuchen' }).click();
    await live(page).getByText('Gespeichert').waitFor({ timeout: 15000 });
  } finally {
    await app.close();
  }
  const again = await launchApp({ dir });
  try {
    await openJournal(again.page, 'Sperre-Test');
    assert.match(await editor(again.page, 'Reflexion').textContent(), /Text während der Sperre\./);
  } finally {
    await again.app.close();
  }
});

test('Strg+N nimmt den neuen Titel schon während des vorherigen Speicherns an', async () => {
  const { app, page } = await launchApp();
  try {
    page.setDefaultTimeout(10000);
    const title = page.getByLabel('Titel des Journals');
    await page.keyboard.press('Control+N');
    await waitForNewSave(page, () => title.fill('Erster Auftrag'));
    // Nur die Speicherantwort zurückhalten. Eine SQLite-Sperre blockiert
    // auch die Tastatureingabe im Hauptprozess und führt zum Fehlerfall oben.
    await app.evaluate(({ ipcMain }) => {
      const handlers = ipcMain._invokeHandlers;
      const save = handlers.get('journal:updateMeta');
      if (!save) throw new Error('Speicherfunktion nicht gefunden');
      const gate = new Promise((resolve) => {
        globalThis.releaseSave = resolve;
      });
      handlers.set('journal:updateMeta', async (...args) => {
        handlers.set('journal:updateMeta', save);
        const result = await save(...args);
        await gate;
        return result;
      });
    });
    try {
      await title.fill('Erster Auftrag fertig');
      await page.keyboard.press('Control+N');
      await page.keyboard.type('Zweiter Auftrag');
      assert.equal(await title.inputValue(), 'Zweiter Auftrag');
      assert.equal(await page.getByText('Neues Journal wird angelegt …').isVisible(), true);
    } finally {
      await app.evaluate(() => globalThis.releaseSave());
    }
    await editor(page, 'Reflexion').waitFor();
    await live(page).getByText('Gespeichert').waitFor();
    assert.equal(await title.inputValue(), 'Zweiter Auftrag');
    await openJournal(page, 'Erster Auftrag fertig');
    assert.equal(await title.inputValue(), 'Erster Auftrag fertig');
  } finally {
    await app.close();
  }
});
