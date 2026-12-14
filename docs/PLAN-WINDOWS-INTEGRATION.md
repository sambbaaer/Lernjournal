# Umsetzungsplan: Windows-Integration, Dot und Schreibzeit

Stand: 2026-12-14 · Entwurf · Grundlage für die Umsetzung mit KI-Coding-Sessions (Claude Code, Kilo Code, Antigravity)

Dieser Plan beschreibt die geplanten Features als einzelne Tickets. Jedes Ticket ist so geschnitten, dass **eine KI-Session es vollständig umsetzen kann**: mit Kontext, betroffenen Dateien, Akzeptanzkriterien, Tests und einem fertigen Start-Prompt.

> **Ticketnummern:** Der Plan beginnt bei AJ-46 (letzte Nummer im GitHub-Stand: AJ-45). Falls lokal schon weitere Nummern vergeben sind, vor dem Übertrag in `docs/BACKLOG.md` neu nummerieren.

---

## 1. Überblick

| Phase | Ticket | Titel | Aufwand | Native? | Abhängig von |
|---|---|---|---|---|---|
| A | AJ-46 | Stift-Basis und Vollbild-Zeichnen | S | – | – |
| A | AJ-47 | Startaktionen (Argumente der zweiten Instanz) | S–M | – | – |
| A | AJ-48 | Protokoll `lernjournal://` (ADR 0016) | S–M | – | AJ-47 |
| A | AJ-49 | Toast-Buttons über das Protokoll | S | – | AJ-48 |
| A | AJ-50 | Sprungliste | S | – | AJ-47 |
| A | AJ-51 | Markierung auf dem Taskleisten-Symbol | S | – | – |
| B | AJ-52 | Dot: Grafik und Komponente (Modul fertig, Einbinden offen) | S | – | – |
| B | AJ-53 | Dot: Auftrittsregeln und Einstellungen (Regeln fertig, Einstellung offen) | S | – | AJ-52 |
| C | AJ-54 | Schreibzeit-Timer (ohne Windows-Fokus) | M | – | AJ-51 (optional AJ-53) |
| D | AJ-55 | Natives Windows-Modul: Grundgerüst (ADR 0017) | M–L | ✔ | – |
| D | AJ-56 | Geplante Erinnerung bei geschlossener App | M | ✔ | AJ-48, AJ-49, AJ-55 |
| D | AJ-57 | Windows-Fokus in der Schreibzeit | S–M | ✔ | AJ-54, AJ-55, **LAF-Token** |
| E | AJ-58 | `.ajournal` per Doppelklick und Kontextmenü (ADR 0018) | M | – | AJ-47 |

**Empfohlene Reihenfolge:** A → B und C parallel → D → E.
Phase A und B brauchen keinen nativen Code und lassen sich als ein Store-Update (0.5.0) ausliefern. Phase D hängt am nativen Modul und für AJ-57 zusätzlich am Microsoft-Token (Antrag: [store/laf-antrag-fokussitzung.md](store/laf-antrag-fokussitzung.md)). Den Antrag **sofort** einreichen, weil die Antwort Wochen dauern kann.

**Nicht geplant** (bewusst verworfen): Widgets, Teilen-Ziel, modernes Explorer-Kontextmenü, Windows AI, Tray-App mit Autostart, Druckstärke beim Stift, Funktionen für die portable EXE.

```
AJ-46 ─────────────────────────────────────────────┐
AJ-47 ──┬── AJ-48 ── AJ-49 ──┐                     │
        ├── AJ-50            ├── AJ-56 (+AJ-55)    ├── Store-Update
        └── AJ-58            │                     │
AJ-51 ──── AJ-54 ────────────┴── AJ-57 (+AJ-55, Token)
AJ-52 ──── AJ-53 ──────────────────────────────────┘
```

---

## 2. Arbeitsweise mit KI

### Grundregeln für jede Session

1. **Ein Ticket pro Session und pro Branch.** Kleine, prüfbare Schritte. Grosse Tickets (AJ-55) zuerst im Planmodus besprechen.
2. **Kontext zuerst lesen lassen:** `AGENTS.md`, `docs/SPEC.md`, `docs/ENTWICKLUNG.md`, dieser Plan und die im Ticket genannten Dateien. Den Prompt aus dem Ticket verwenden.
3. **Erst Plan, dann Code:** Die KI soll zuerst ihren Plan nennen (betroffene Dateien, neue IPC-Kanäle, Tests). Du prüfst ihn, bevor sie schreibt.
4. **Bestehende Muster verwenden:** IPC nach dem Muster in `docs/ENTWICKLUNG.md` («Einen neuen IPC-Befehl hinzufügen»): Vertrag mit zod in `src/shared/ipc.ts`, Brücke in `src/shared/api.ts` und `src/preload/index.ts`, Umsetzung im Dispatcher in `src/main/index.ts`, Test in `src/main/*.test.ts`.
5. **Sicherheitsrahmen nie aufweichen:** `contextIsolation`, Sandbox, keine Renderer-Rechte auf Dateisystem oder Datenbank. Alles, was von aussen kommt (Startargumente, Protokoll-Links, Dateipfade), läuft durch eine Whitelist bzw. den bestehenden Pfad-Guard.
6. **Vor jedem Commit `npm run check`.** E2E-Tests (`npm run test:e2e`) bei Änderungen an Oberfläche oder Hauptprozess.
7. **Dokumentation im selben Ticket:** SPEC (neue Version), BACKLOG, ENTWICKLUNG, bei Architekturentscheiden ein ADR. Texte in Schweizer Hochdeutsch mit «…» und ss.
8. **Code stark kommentieren:** was er tut und warum.
9. **Windows-Teile kann die KI im Linux-Container nicht prüfen.** Sie muss das im Ticket ausdrücklich sagen. Prüfung über die Windows-CI (`.github/workflows/ci.yml`) und die manuelle Checkliste unten.

### Manuelle Prüfung auf Windows 11 (nach jedem Ticket der Phasen A, C, D)

Auf dem **Tower-PC (Windows 11)** und, wo es um Stift oder Tablet-Modus geht, auf dem **HP Elite x360 1040**:

- [ ] Store-Testpaket (MSIX mit Testzertifikat, `npm run dist:store` ohne Identität) installiert und gestartet
- [ ] NSIS-Testinstaller: Installieren, Feature prüfen, Deinstallieren, danach keine Reste (Registry `HKCU\Software\Classes\lernjournal`, Sprungliste, geplante Toasts)
- [ ] Bedienung nur mit Tastatur möglich
- [ ] 200 % Skalierung, Kontrastdesign, NVDA liest neue Elemente vor
- [ ] Verhalten mit «Nicht stören» und bei abgeschalteten Benachrichtigungen

### Allgemeiner Start-Prompt (vor jedes Ticket-Prompt setzen)

```text
Du arbeitest am Projekt Lernjournal (Electron 45, React/TS, Tiptap, node:sqlite).
Lies zuerst AGENTS.md, docs/SPEC.md, docs/ENTWICKLUNG.md und
docs/PLAN-WINDOWS-INTEGRATION.md (Abschnitt 2 und das genannte Ticket).
Halte dich an die bestehenden Muster (IPC-Vertrag mit zod, Dispatcher, Tests).
Nenne mir zuerst deinen Plan: betroffene Dateien, neue IPC-Kanäle, Tests,
Doku-Änderungen und was du unter Linux nicht prüfen kannst. Warte auf mein OK.
Kommentiere den Code ausführlich (was und warum). Vor dem Commit: npm run check.
Texte für die Oberfläche in Schweizer Hochdeutsch mit «…» und ss.
```

---

## 3. Phase A – Windows-Integration ohne nativen Code

### AJ-46 Stift-Basis und Vollbild-Zeichnen · S

**Nutzen:** Zeichnen auf dem x360 im Tablet-Modus fühlt sich natürlich an; die Zeichenfläche ist heute auf dem x360 nur rund 420 px hoch.

**Umfang:**
- Glattere Linien: Im Freihand-Werkzeug `getCoalescedEvents()` auswerten (Rückfall auf das Einzelereignis, wenn nicht vorhanden).
- Handballenerkennung: Solange ein Stift (`pointerType === 'pen'`) aktiv oder in der Nähe ist, `touch`-Ereignisse ignorieren.
- Radierer-Ende (`buttons & 32`): Strich unter dem Stift löschen, als ein Rückgängig-Schritt.
- Vollbild im Zeichnungs- und Annotationseditor: Knopf «Vollbild» und **F11**, Esc zurück. Dialog füllt das Fenster, Fenster im Vollbildmodus (`BrowserWindow.setFullScreen` über IPC), Werkzeuge in einer schlanken Leiste, Farben/Breiten als Aufklappmenü.
- **Kein** neues Datenformat (Druckstärke ist ausdrücklich nicht Teil des Plans).

**Dateien:** `src/renderer/src/drawing/DrawingEditor.tsx`, `src/renderer/src/editor/AnnotationEditor.tsx`, `src/shared/drawing.ts` (nur falls Hilfsfunktionen), `src/shared/ipc.ts`, `src/shared/api.ts`, `src/preload/index.ts`, `src/main/index.ts` (Kanal `app:setFullScreen`), `src/renderer/src/styles.css`.

**Akzeptanzkriterien:**
- Zeichnung im Vollbild ist mindestens 70 % höher als im Fenster (1280 × 800 CSS-px).
- Verlassen des Vollbilds stellt den vorherigen Fensterzustand wieder her, auch beim Schliessen des Dialogs über «Abbrechen».
- Gespeicherte Zeichnungen sind identisch, egal ob im Vollbild gezeichnet oder nicht.
- Fingerberührung erzeugt keinen Strich, solange der Stift aktiv ist; mit Maus und Finger allein funktioniert alles wie bisher.

**Tests:** Unit-Tests für Punkt-Zusammenführung und Radierer-Treffer (reine Funktionen auslagern); E2E: Vollbild öffnen/schliessen, Tastatur F11/Esc.

**Manuell:** x360 mit Stift: Schrift, Radierer, Hand aufgelegt.

```text
Ticket AJ-46: Stift-Basis und Vollbild-Zeichnen (siehe Plan).
Ziel: glattere Freihandlinien mit getCoalescedEvents, Handballenerkennung,
Radierer-Ende des Stifts und ein Vollbildmodus für Zeichnungs- und
Annotationseditor (Knopf + F11, Esc zurück). Kein neues Datenformat.
Lagere die Logik für Punkte und Radierer-Treffer in testbare reine Funktionen aus.
```

### AJ-47 Startaktionen (Argumente der zweiten Instanz) · S–M

**Nutzen:** Unsichtbare Grundlage für Sprungliste, Protokoll-Links und Doppelklick auf `.ajournal`.

**Umfang:**
- Neues Modul `src/main/launch-actions.ts`: liest Argumente (`process.argv` beim Kaltstart, `argv` aus `second-instance`) und erkennt **nur** bekannte Aktionen aus einer Whitelist: `new-journal`, `search`, `reminder-new-journal`, `reminder-snooze`, später `import-archive` (AJ-58). Alles andere wird verworfen.
- Format: `--lj-action=<name>` sowie `lernjournal://<name>` (Vorbereitung für AJ-48).
- Aktion wird an den Renderer gemeldet (Kanal `lj:launch-action`), **gepuffert**, bis der Renderer bereit ist (Kaltstart).
- Renderer führt die Aktion aus: `new-journal` öffnet das zuletzt verwendete Projekt (falls nötig) und legt ein Journal an; ohne Projekt nur die Startansicht.

**Dateien:** neu `src/main/launch-actions.ts` + Test, `src/main/index.ts` (`second-instance`, Start), `src/shared/ipc.ts`, `src/preload/index.ts`, `src/renderer/src/state/app-state.ts`, `src/renderer/src/App.tsx`.

**Akzeptanzkriterien:**
- Unbekannte oder manipulierte Argumente (Pfade, Sonderzeichen, überlange Werte) lösen nichts aus.
- Kaltstart und zweite Instanz verhalten sich gleich.
- Bestehender Selbsttest (`LERNJOURNAL_SMOKE_TEST`) bleibt unberührt.

**Tests:** Unit-Tests für den Parser (gültig, ungültig, Protokoll-Form, Electron-eigene Argumente ignorieren); E2E: App mit `--lj-action=new-journal` starten.

```text
Ticket AJ-47: Startaktionen (siehe Plan). Baue einen Parser mit strikter Whitelist
für Startargumente (--lj-action=… und lernjournal://…), werte ihn beim Kaltstart und
im second-instance-Handler aus und melde die Aktion gepuffert an den Renderer.
Keine Dateipfade in diesem Ticket. Ausführliche Tests für ungültige Eingaben.
```

### AJ-48 Protokoll `lernjournal://` · S–M · ADR 0016

**Nutzen:** Windows kann Lernjournal gezielt mit einer Aktion starten (Toast-Buttons, geplante Erinnerung).

**Umfang:**
- **ADR 0016** «Protokoll für Startaktionen»: revidiert den Teil von ADR 0008 «kein Protokoll»; begründet, warum nur Whitelist-Aktionen und keine Daten übertragen werden.
- MSIX: Erweiterung `windows.protocol` (Name `lernjournal`) in `build/appx-extensions.xml`.
- NSIS: `protocols` in `electron-builder.ts`; Deinstallation entfernt den Eintrag (prüfen).
- Kein `setAsDefaultProtocolClient` zur Laufzeit (sonst Registry-Reste ausserhalb des Installers).
- Test `verify-store` bzw. Manifest-Test um die neue Erweiterung ergänzen.

**Dateien:** `build/appx-extensions.xml`, `electron-builder.ts`, `scripts/verify-store.mjs`, `docs/adr/0016-…md`, `docs/adr/0008-…md` (Verweis), `docs/STORE.md`, `docs/IT-MERKBLATT.md`.

**Akzeptanzkriterien:** `start lernjournal://new-journal` öffnet im installierten MSIX und im NSIS-Build ein neues Journal; nach Deinstallation ist das Protokoll weg.

```text
Ticket AJ-48: Protokoll lernjournal:// (siehe Plan). Registriere das Protokoll im
MSIX-Manifest und im NSIS-Installer (nicht zur Laufzeit), verbinde es mit dem
Parser aus AJ-47 und schreibe ADR 0016, das ADR 0008 in diesem Punkt revidiert.
Ergänze die Manifest-Prüfung und das IT-Merkblatt.
```

### AJ-49 Toast-Buttons über das Protokoll · S

**Nutzen:** Die Journal-Erinnerung reagiert zuverlässig; «Später» erledigt Windows selbst.

**Umfang:**
- Toast-XML in `app:notifyJournalReminder` umbauen: `activationType="protocol"` mit `lernjournal://reminder-new-journal`; Schlummern über `activationType="system"` (`arguments="snooze"`) mit Auswahl 1 Std./4 Std./1 Tag; `scenario="reminder"`.
- Electron-Events `action` nicht mehr für die Buttons verwenden (Klick auf den Toast-Text bleibt `click`).
- XML-Aufbau in eine reine, getestete Funktion auslagern (Escaping!).

**Dateien:** `src/main/index.ts` (Abschnitt Erinnerung), neu `src/main/toast-xml.ts` + Test.

**Akzeptanzkriterien:** «Neues Journal» legt ein Journal an; «Später» startet Lernjournal **nicht** und der Toast kommt nach der gewählten Zeit wieder; Text mit `<`, `&`, `"` wird korrekt angezeigt.

```text
Ticket AJ-49: Toast-Buttons über das Protokoll (siehe Plan). Baue die
Erinnerungs-Benachrichtigung auf protokollbasierte Buttons und Windows-eigenes
Schlummern um. Lagere den XML-Aufbau in eine getestete Funktion mit Escaping aus.
```

### AJ-50 Sprungliste · S

**Umfang:** `app.setJumpList()` mit den Aufgaben «Neues Journal» und «Im Fachbuch suchen» (Argumente aus AJ-47). Keine «Zuletzt verwendet»-Kategorie (keine Dateizuordnung nötig). Bei Store: `process.execPath` im gepackten Build prüfen. Nur `win32`.

**Dateien:** `src/main/index.ts` oder neu `src/main/jump-list.ts`, Symbole unter `build/` bzw. `assets/`.

**Akzeptanzkriterien:** Rechtsklick auf das Taskleisten- und Startmenü-Symbol zeigt beide Aufgaben; funktioniert bei geschlossener und geöffneter App.

```text
Ticket AJ-50: Sprungliste (siehe Plan) mit «Neues Journal» und «Im Fachbuch
suchen», gestützt auf die Startaktionen aus AJ-47. Nur unter Windows setzen.
```

### AJ-51 Markierung auf dem Taskleisten-Symbol · S

**Umfang:** Kanal `app:setTaskbarBadge` mit `{ kind: 'none' | 'reminder' | 'handover' }`; Hauptprozess setzt `win.setOverlayIcon()` mit mitgelieferten 16/32-px-Bildern (kein Canvas nötig) und einer Beschreibung für Screenreader. Auslöser: `JournalReminderBar.tsx` und `ExportReminderBar.tsx`. Wird später vom Timer (AJ-54) mitbenutzt.

**Akzeptanzkriterien:** Markierung erscheint, sobald eine Erinnerung fällig ist, und verschwindet nach Erledigen oder «Später».

```text
Ticket AJ-51: Overlay-Markierung auf dem Taskleisten-Symbol (siehe Plan).
Neuer IPC-Kanal nach dem Muster, mitgelieferte Bilder, Beschreibung für
Screenreader, Auslöser aus den beiden Erinnerungsleisten.
```

---

## 4. Phase B – Dot, der Rasterpunkt

**Figur:** «Dot», ein schwarzer Rasterpunkt mit weissem Gesicht. Er reagiert, indem Cyan, Magenta und Gelb hinter ihm hervortreten (Passerversatz, Rosette, Tonwert). Grafische Grundlage: SVG nach dem Prompt aus der Planung (Ausdrücke und Animationszeilen).

> **Stand 2026-12-14:** Rig, Animationen, Player, Regeln, Ablage unten rechts und Toast-Bilder sind umgesetzt und getestet (`src/renderer/src/dot/`, 35 Tests). Offen ist nur noch das Einbinden in die App: Anleitung und Prompt in [assets/dot/EINBINDEN.md](../assets/dot/EINBINDEN.md), Verhalten in [assets/dot/ANIMATIONEN.md](../assets/dot/ANIMATIONEN.md). AJ-52 und AJ-53 werden zusammen in einer Session eingebunden.

### AJ-52 Dot: Grafik und Komponente · M

**Umfang:**
- Gestaltungsvorlage: `assets/dot/dot-entwurf.svg` und `assets/dot/README.md` (Farbversätze, Rig-Bauteile, Zeiten, offene Gestaltungspunkte).
- Dot als **Rig** aus festen Bauteilen nachbauen (Körper, CMY-Kreise, Augen mit Ober-/Unterlid, geschlossene Augen, Brauen, Mund), nicht die Formen des Entwurfs direkt überblenden. Werte pro Ausdruck in `src/renderer/src/dot/expressions.ts`; jeder Ausdruck muss dem Entwurf entsprechen (Screenshot-Vergleich).
- React-Komponente `<Dot expression="freudig" size={…} />`, die **eine** SVG rendert und zwischen Ausdrücken mit CSS-Übergängen wechselt (Blinzeln, Squash & Stretch, Rosette, Tonwert, Passer-Wackler).
- `prefers-reduced-motion`: keine Animation, nur Endzustand.
- Barrierefreiheit: dekorativ (`aria-hidden`), der Text daneben trägt die Information.
- Hell- und Dunkelmodus, Kontrastdesign (Dot bleibt erkennbar).
- Bilder für Toasts (PNG, 2 Grössen) per Skript aus derselben Quelle erzeugen (analog `scripts/render-icon.mjs`).

**Dateien:** neu `src/renderer/src/dot/` (Komponente, Daten, CSS, Tests), `scripts/render-dot.mjs`, `assets/`.

**Akzeptanzkriterien:** Alle Ausdrücke aus dem SVG-Entwurf sind verfügbar; Wechsel ohne Flackern; axe-core meldet keine Probleme; keine Animation mit reduzierter Bewegung.

```text
Ticket AJ-52: Dot-Komponente (siehe Plan). Übernimm die Ausdrücke aus
assets/dot/dot-entwurf.svg (siehe assets/dot/README.md) als Rig mit festen Bauteilen (nicht als Einzelbilder) und baue
eine React-Komponente mit CSS-Übergängen. Beachte prefers-reduced-motion,
Dunkelmodus und Kontrastdesign. Erzeuge PNG-Varianten für Windows-Benachrichtigungen
per Skript.
```

### AJ-53 Dot: Auftrittsregeln und Einstellungen · M

**Umfang:**
- Regelwerk als reine Funktion `decideDot(context) → { expression, message } | null` in `src/renderer/src/dot/rules.ts`. **Keine KI**, nur Zustand der App.
- Kontext: Ansicht, Fokus im Editor, letzter Tastenanschlag, offene Dialoge, Lesemodus, Vollbild, Fehlerzustand, Anzahl Journale, Tage seit letztem Journal, abgeschlossenes Journal mit leerer Reflexion, Schreibzeit-Zustand, Tageszeit, erster Start nach Update, Wegklick-Zähler.
- **Erscheint:** Startansicht, leere Zustände, Meilensteine (Zahlen konfigurierbar, nicht hart codiert), Abschluss mit leerer Reflexion (einmal), Schreibzeit, Fachbegriff des Tages (aus ADR 0014).
- **Bleibt weg:** beim Tippen (< 30 s), Lesemodus, Vollbild, Dialoge, Fehlermeldungen, Exporte (nie), max. ein ungefragter Auftritt pro Sitzung; dreimal schnell weggeklickt → nur noch Meilensteine.
- Einstellung «Dot: Immer · Nur Meilensteine · Aus» (Speicherort wie die bestehende Journal-Erinnerung, siehe `SettingsPanel.tsx`).
- Texte zentral in einer Datei, Schweizer Hochdeutsch, freundlich, ohne Schuldgefühle.

**Akzeptanzkriterien:** Jede Regel mit Unit-Test belegt (Tabellentests); E2E: Dot erscheint auf der Startansicht und nicht beim Tippen; Einstellung «Aus» blendet alles aus.

```text
Ticket AJ-53: Dot-Auftrittsregeln (siehe Plan). Baue das Regelwerk als reine,
tabellengetestete Funktion. Keine KI, keine Netzwerkzugriffe, keine neuen Daten in
der Projektdatenbank ausser der Einstellung. Meilenstein-Zahlen konfigurierbar.
```

---

## 5. Phase C – Schreibzeit

### AJ-54 Schreibzeit-Timer (ohne Windows-Fokus) · M

**Nutzen:** Ein Klick startet eine ruhige Schreibphase; die Taskleisten-Funktionen bekommen einen echten Zweck.

**Umfang:**
- Menüband «Start» → «Schreibzeit» (25 / 45 Min. / eigene Dauer); Statusleiste mit Restzeit, Pause, Stopp.
- **Timer im Hauptprozess** (läuft weiter, wenn der Renderer neu lädt), Zustand per IPC.
- Beim Start: **Schreibmodus** (Menüband und Seitenleisten ausblenden, ähnlich Lesemodus), eigene Infoleisten und Erinnerungen stumm, Taskleisten-Fortschritt (`setProgressBar`), Vorschau-Knöpfe `setThumbarButtons` (Pause/Weiter, +5 Min., Stopp), Dot «konzentriert» und dann ausgeblendet.
- **Plan B für den Fokus:** Knopf «Windows-Fokus einstellen …» öffnet die Einstellungsseite (über `shell.openExternal` mit einer festen `ms-settings:`-Adresse, Whitelist).
- Am Ende: Toast mit `[5 Min. Pause] [Noch 10 Min.] [Fertig]` (über AJ-48/49), Hinweis bei leerer Reflexion, Pausenbildschirm mit Dot «ruhig».
- **Keine Zeiterfassung, keine Statistik, nichts speichern.**

**Dateien:** neu `src/main/writing-timer.ts` + Test, `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts`, Renderer: Menüband, Statusleiste, neuer Schreibmodus in `src/renderer/src/shell/`.

**Akzeptanzkriterien:** Timer genau auf ±1 s; Pause/Weiter/Stopp aus App und Taskleiste; nach Stopp alles wie vorher (Menüband, Fortschritt, Markierung); keine Daten in DB oder `userData`.

```text
Ticket AJ-54: Schreibzeit-Timer (siehe Plan). Timer im Hauptprozess, Schreibmodus
im Renderer, Taskleisten-Fortschritt, Thumbbar-Knöpfe, Toast am Ende über das
Protokoll. Für den Windows-Fokus nur der Knopf zur Einstellungsseite (Plan B).
Nichts speichern, keine Statistik.
```

---

## 6. Phase D – Natives Windows-Modul

### AJ-55 Natives Modul: Grundgerüst · M–L · ADR 0017

**Nutzen:** Einmaliger Aufbau für alle Windows-Funktionen, die Electron nicht anbietet.

**Umfang:**
- **Spike zuerst** (halber Tag): winapp CLI (`create-addon`) gegen ein eigenes N-API-Addon mit C++/WinRT (`node-addon-api`, `node-gyp`, `@electron/rebuild`) vergleichen. Kriterien: Build in der Windows-CI, Grösse, Wartbarkeit, keine Laufzeitabhängigkeit ausser Windows.
- **ADR 0017** «Natives Windows-Modul» mit Entscheid und Sicherheitsrahmen.
- Ordner `native/windows/` mit dem Modul, Funktionen vorerst: `isPackaged()`, `scheduleToast()`, `removeScheduledToasts()`, `tryStartFocus()`, `endFocus()` (als Gerüst).
- Loader `src/main/native/windows.ts`: lädt das Modul nur unter Windows und mit Paketidentität; sonst ein **Rückfall-Objekt** mit gleicher Schnittstelle (alle Funktionen melden «nicht verfügbar»). Damit laufen Linux-Tests und NSIS weiterhin.
- Packaging: `.node`-Datei ausserhalb von `app.asar` (`asarUnpack`), `verify-package` ergänzen.
- CI: Modul in `ci.yml` bauen; Selbsttest der installierten MSIX ruft `isPackaged()` auf.

**Akzeptanzkriterien:** `npm run check` unter Linux grün (Rückfall); Windows-CI baut, packt und lädt das Modul im installierten MSIX; NSIS-Build startet ohne Fehler.

```text
Ticket AJ-55: Natives Windows-Modul (siehe Plan). Beginne mit einem kurzen Spike
(winapp CLI vs. eigenes N-API-Addon mit C++/WinRT) und lege mir den Vergleich vor.
Danach Grundgerüst mit Loader und Rückfall-Objekt, ADR 0017, CI-Build und
asarUnpack. Unter Linux muss alles ohne das Modul laufen.
```

### AJ-56 Geplante Erinnerung bei geschlossener App · M

**Umfang:**
- Beim Speichern eines Journals, beim Schliessen und beim Ändern der Einstellung: alte geplante Erinnerung entfernen, neue planen (`ScheduledToastNotification` über AJ-55) für «fällig ab» am nächsten Werktag zur eingestellten Uhrzeit (Standard 17:00, einstellbar).
- Inhalt wie AJ-49 (Protokoll-Button, System-Schlummern), Bild von Dot.
- Einstellung aus → alle geplanten Erinnerungen entfernen.
- NSIS / ohne Modul: Verhalten wie heute (nur bei offener App).

**Akzeptanzkriterien:** Toast erscheint bei geschlossener App zur geplanten Zeit; nach neuem Journal wird verschoben; nach Deinstallation keine Erinnerung mehr.

**Manuell:** PC zur geplanten Zeit ausgeschaltet bzw. gesperrt: Verhalten dokumentieren.

```text
Ticket AJ-56: Geplante Erinnerung (siehe Plan). Nutze scheduleToast und
removeScheduledToasts aus dem nativen Modul. Berechnung des Zeitpunkts als reine,
getestete Funktion (Werktage, Uhrzeit, Uhr verstellt).
```

### AJ-57 Windows-Fokus in der Schreibzeit · S–M · braucht LAF-Token

**Umfang:**
- `LimitedAccessFeatures.TryUnlockFeature` mit Feature-ID, Token und Attestierung aus **Umgebungsvariablen** beim Store-Build (nie im Repo), analog `LERNJOURNAL_STORE_*`.
- Laufzeitprüfung: Windows 11, `FocusSessionManager.IsSupported`.
- Beim Start der Schreibzeit `TryStartFocusSession(endTime)`, nur wenn noch keine Fokussitzung aktiv ist; beim Stopp/Ende nur die **eigene** Sitzung beenden; in der Pause aus.
- Einstellung «Windows-Fokus in der Schreibzeit» (Standard an, wenn verfügbar); sonst Plan B aus AJ-54.

**Akzeptanzkriterien:** Fokus an/aus genau mit dem Timer; Absturz während der Schreibzeit → Windows beendet den Fokus zur Endzeit; ohne Token kein Fehler, nur Plan B.

```text
Ticket AJ-57: Windows-Fokus (siehe Plan und docs/store/laf-antrag-fokussitzung.md).
Token, Feature-ID und Attestierung nur über Umgebungsvariablen. Nur eigene
Fokussitzungen beenden. Ohne Token oder unter Windows 10 sauber auf Plan B fallen.
```

---

## 7. Phase E – optional

### AJ-58 `.ajournal` per Doppelklick und Kontextmenü · M · ADR 0018

**Umfang:**
- **ADR 0018** revidiert ADR 0007/0008 «keine Dateizuordnung»: Begründung (Gerätewechsel), Pfad nur über den bestehenden Pfad-Guard, Import nie stillschweigend.
- MSIX: `uap:FileTypeAssociation` für `.ajournal` mit Symbol `build/ajournal.ico` und Verb «In Lernjournal importieren»; NSIS: `fileAssociations` in `electron-builder.ts`.
- Startaktion `import-archive` mit Pfad (AJ-47 erweitern): Pfad prüfen (Endung, existiert, Datei, Grösse) und **den bestehenden Import-Dialog** mit Vorschau öffnen.

**Akzeptanzkriterien:** Doppelklick öffnet den Import-Dialog (auch bei laufender App); ungültige Pfade zeigen eine klare Meldung; nach Deinstallation keine Zuordnung mehr.

```text
Ticket AJ-58: Dateizuordnung .ajournal (siehe Plan). ADR 0018 zuerst. Pfad aus den
Startargumenten nur über den bestehenden Pfad-Guard freigeben, immer mit dem
Import-Dialog und Vorschau. Kein stiller Import.
```

---

## 8. Auslieferung

| Store-Update | Inhalt | Voraussetzung |
|---|---|---|
| 0.5.0 | Phase A, Phase B, AJ-54 | Windows-CI grün, manuelle Prüfung, Store-Texte/Screenshots in `docs/store/` |
| 0.6.0 | AJ-55, AJ-56 (+ AJ-57, falls Token da) | Natives Modul in CI stabil |
| später | AJ-57 (falls Token später), AJ-58 | Token bzw. Entscheid nach Pilot |

Nach jedem Update: SPEC-Version erhöhen, `AGENTS.md` (Current Focus) und `docs/BACKLOG.md` nachführen, Store-Texte («Neu in dieser Version») ergänzen.

## 9. Offene Entscheide

- [x] SVG-Entwurf von Dot freigeben (Grundlage für AJ-52), abgelegt als `assets/dot/dot-entwurf.svg` (2026-12-14)
- [ ] LAF-Antrag eingereicht am: ____ · Antwort: ____
- [ ] Standard-Uhrzeit der geplanten Erinnerung (Vorschlag: Werktag 17:00)
- [ ] Meilenstein-Zahlen für Dot (Vorschlag: 1, 6, 12; konfigurierbar)
- [ ] AJ-58 umsetzen: ja/nein (nach Pilot entscheiden)
