# Lernjournal – P0-Abnahme (AJ-17)

## Portable Testversion 0.5.3 vom 17.12.2026 · AJ-83 und AJ-84

- `npm run check` mit 850 bestandenen Tests in 75 Dateien. Zwei LibreOffice-Gegenproben wurden mangels Installation übersprungen. Produktionsbuild erfolgreich.
- 38 ausgewählte Electron-Tests in acht Dateien bestanden (P0, kompakte Ansicht, Dot, Leistung, Projekt, App-Rahmen, neues Journal, Windows). Zusätzliche Sichtkontrollen mit Beispieljournalen in Hell und Dunkel, bei 500 × 480 Pixeln und bei 150 % Dokumentzoom. Beim Scrollen bleibt das Menüband vor Dot. Die Startseite bestand die automatisierte axe-Prüfung in beiden Farbschemata und bei emulierten Kontrastfarben.
- **Rosette.** Der Leerlaufeffekt übersteuerte im Browser die animierten SVG-Transformationen. Bei 88 px Figurengrösse blieb Cyan in der geöffneten Rosette etwa 53 px gross, während Schwarz auf 30 px schrumpfte. Jetzt haben alle vier Punkte in dieser Phase 30 px Durchmesser. Ein Electron-Test prüft die tatsächlich gerenderten Transformationen bei 0° und 30°, das Funkeln und die Rückkehr zum Farbspiel in allen drei Intensitätsstufen. Auch der direkte Endzustand bei reduzierter Bewegung, ein Abbruch und die Steinschleuder sind abgedeckt.
- Offline-Selbsttests bestanden. Geprüft wurden das entpackte Programm mit `fuses,create,reopen` und die portable EXE direkt mit `create,reopen --expect-distribution portable`. Die unsignierte Testdatei liegt unter `dist/test-0.5.3/Lernjournal-Portable-0.5.3.exe`. Keine Store-Einreichung.

## Version 0.5.2 vom 17.12.2026 · AJ-79 bis AJ-82

- **Electron unter Windows.** Insgesamt 139 verschiedene Tests bestanden. Im Gesamtlauf bestanden 135 von 139. Vier Fälle betrafen eine überholte Scroll-Erwartung für das kürzere Kontextmenü, die bisherige HTTP-Vorschau und zwei Barrierefreiheitsprüfungen für denselben zu kleinen Link. Die Klickfläche wurde vergrössert. Tests unterscheiden jetzt zwischen 720 und 560 px Höhe bei 200 % Zoom sowie zwischen HTTP-Textlink und offline eingefügter HTTPS-Karte. Anschliessend bestanden alle 44 erneut ausgeführten Tests, einschliesslich dieser vier Fälle.
- `npm run check` bestanden. 75 Testdateien mit 848 bestandenen Tests. Die zwei Gegenproben mit LibreOffice sind mangels Installation übersprungen. Produktionsbuild erfolgreich. Vite meldet weiterhin grosse JavaScript-Dateien für die Hauptanwendung und das separat geladene HEIC-Modul.
- **Exportvergleich mit 0.5.1.** Gleiches Testjournal «Druckbogen» mit einem Absatz in beiden Versionen als DOCX und PDF exportiert. `word/styles.xml` ist bytegleich (Calibri, SHA-256 `2da6d3c63dd7396e4a3c67b6d74eed98cf79493f31b7fc999416d94f29dfbbf0`). Im PDF stimmen die BaseFont-Namen nach Entfernen der Teilmengenpräfixe überein (ArialMT, SegoeUI-Bold, SegoeUI). Zusätzlich prüfen automatisierte Tests die Word-Formatvorlagen und die PDF-Druckschriften.
- **Oberfläche.** Windows meldet Segoe UI Variable Text mit 14/20 px in Titelleiste, Navigation und Menüs, 16 px im Editor und Segoe UI Variable Display für Startfrage und Fachbuchtitel. Gemessene Radien 4 px für Suche und Schaltflächen, 8 px für Startkarte und Kontextmenü. Fenster ab 500 × 480, Doppelklick, Tastatur, Menüebenen, Kontrastemulation, Speichern und das Einfügen von Bild und Tabelle bei laufender üK-Schreibzeit geprüft.
- **Lokale Zeitmessung.** Drei Starts mit einem vorbereiteten Projekt aus 100 Textjournalen ergaben 1392, 1405 und 1425 ms bis zum angezeigten Entwurf auf der Startseite (inklusive Electron und Playwright). Listenansicht 101, 84 und 86 ms, erster Eintrag 133, 109 und 116 ms. Die Werte hängen von Gerät und Auslastung ab. `e2e/performance.test.mjs` prüft mit 105 Einträgen die erste Anzeige, die Filterung, den Fokus beim Nachladen und das verzögerte Laden der Dialoge. `windows-shell.test.ts` prüft den inaktiven und laufenden Timer.
- **Paket.** Lokaler x64-Store-Build 0.5.2.0 mit konfigurierter Windows-Fokus-Freigabe. `npm run verify:store` und Offline-Selbsttest der entpackten Anwendung mit `fuses,create,reopen` bestanden. Die vier Windows-Vorschaubilder wurden aktualisiert. Das MSIX ist für die Signatur im Store vorgesehen. Keine Einreichung.
- Offen bleiben Windows-Fokus im [installierten MSIX](PLAN-WINDOWS-INTEGRATION.md), Andocken, Mica, echte Windows-Skalierung und Kontrastdesigns, Touch, NVDA und Sichtprüfung in Word 365.

## Version 0.5.1 vom 17.12.2026 · AJ-76 bis AJ-78

- `npm run check` bestanden. 74 Testdateien mit 844 bestandenen Tests. Die zwei LibreOffice-Gegenproben wurden mangels LibreOffice übersprungen.
- Electron unter Windows, insgesamt 138 verschiedene Tests bestanden. Im ersten Lauf bestanden 135 von 136. Der Rechtsklick bei 200 % Zoom zielte ausserhalb des sichtbaren Absatzes. Nach Umstellung auf einen Klick direkt im Absatz bestanden alle 49 erneut ausgeführten Tests. Zwei neue Tests in `e2e/compact.test.mjs` sowie die vier Speichertests mit ergänzter Kontrolle bei 760 × 480 bestanden separat.
- Doppelklick bei 760, 960 und 1280 Pixeln, QV-Vormerkung, Auswahl bei emulierten Kontrastfarben, Archivieren und Wiederherstellen bei 150 % App-Zoom. Während der üK-Schreibzeit wurden ein Bild mit Legende und eine Tabelle eingefügt, die Positionen von Speicherstatus und Zeichenzähler bei Pause und Fortsetzung geprüft. F6 erreicht das Menüband.
- Lokaler Store-Build mit konfigurierter Fokus-Freigabe. `npm run verify:store` und der Offline-Selbsttest des entpackten Programms mit `fuses,create,reopen` bestanden.
- Offen sind der [Gerätetest mit installiertem MSIX](PLAN-WINDOWS-INTEGRATION.md), echte 200 % Windows-Skalierung, Kontrastdesigns, Touch und NVDA. Keine Einreichung.

## Ursprüngliche P0-Abnahme

Stand: 2026-11-24, Version 0.1.0. Massgeblich sind die elf Punkte der SPEC «P0-Abnahme». Dieses Dokument hält fest, **womit** jeder Punkt automatisch nachgewiesen ist und **was noch von Hand** geprüft werden muss. Es steht nur drin, was ein Test oder ein CI-Lauf tatsächlich belegt.

**Ergebnis:** Alle 11 Punkte sind im automatisierten Teil bestanden – unter Linux lokal und auf `windows-latest` in der GitHub-CI (Jobs `windows` und `paket`). **Offen** sind die manuellen Prüfungen (Checkliste unten) und der **Pilot** mit 3–5 Lernenden ([PILOT.md](PILOT.md)). Erst danach gilt AJ-17 als ganz abgeschlossen.

## Testarten und Läufe
| Art | Befehl | Wo |
|---|---|---|
| Unit/Integration (Vitest, echte SQLite-Dateien) | `npm run check` | Linux lokal, Windows-CI Job `windows` |
| Ende-zu-Ende (Playwright gegen die gebaute App) | `npm run test:e2e`; unter Linux `E2E_EXTRA_ARGS=--no-sandbox xvfb-run -a npm run test:e2e` | Linux lokal, Windows-CI Job `windows` |
| Paket (MSIX, Testinstaller, portable EXE, Selbsttest mit Netzwerkprotokoll) | CI-Schritte, `scripts/self-test.mjs`, `scripts/verify-package.mjs` | nur Windows-CI Job `paket` |
| LibreOffice-Gegenprobe der DOCX | in `export.test.ts` / `collection.test.ts`, nur wenn `soffice` installiert ist | Linux lokal (unter Windows-CI übersprungen: kein LibreOffice) |

**Läufe für diese Abnahme:** Linux lokal: Vitest 485/485, E2E 78/78 (Node 22, Electron 45.4.1, `xvfb-run`). Windows-CI: Vitest bestanden (ohne LibreOffice-Gegenprobe), E2E 78/78, Paket-Job grün – siehe «CI-Stand» am Ende.

## Abnahme-Matrix

| # | P0-Abnahme (SPEC) | Automatischer Nachweis | Linux | Windows-CI | Manuell offen |
|---|---|---|---|---|---|
| 1 | Projekt offline anlegen (Profil mit Fachrichtung, Standard Print, Lehrbeginn), nach Neustart öffnen; neues Journal mit einem Klick und Titel | E2E `abnahme` «P0-1» (Print vorgewählt, Lehrbeginn, ein Klick auf «Neues Journal», Titel) und «P0-2» (Neustart öffnet von selbst); `project` «Assistent: Standardwerte, Profil, Anlegen, Neustart öffnet das Projekt automatisch»; `journal` «Strg+N legt ein Journal an …»; Unit `project.test.ts`, `project-handlers.test.ts` | ✔ | ✔ | – |
| 2 | Journal mit drei Abschnitten, mehreren Bildern/Legenden, Lernort und Metadaten dauerhaft speichern; Lehrjahr korrekt abgeleitet | E2E `abnahme` «P0-2» (drei Abschnitte, zwei Bilder mit Legenden, Lernort üK, Arbeitsdatum, «Automatisch (1./2. Lehrjahr)», alles nach Neustart); `images` «Bilder und Legenden überstehen einen Neustart»; `editor` «Inhalt übersteht einen Neustart»; Unit `school-year.test.ts` (13 Grenzfälle), `journal.test.ts` «Metadaten ändern; Lehrjahr berechnet und manuell überschreibbar», `media.test.ts` | ✔ | ✔ | – |
| 3 | Status, Duplizieren, Archivieren, Löschen sicher (Löschen mit Bestätigung, Medien aufgeräumt) | E2E `journal` (abschliessen/Entwurf, duplizieren, archivieren/wiederherstellen, löschen mit Rückfrage und Fokus auf «Abbrechen»), `abnahme` «P0-3» (Kopie hat eigene Bilddateien, Löschen entfernt sie von der Platte); Unit `journal.test.ts` «Löschen entfernt Journal, Zuordnungen, Suchindex und Bilddateien», «Duplizieren …» | ✔ | ✔ | – |
| 4 | Mehrfachkategorien/Tags/Links ohne Inhaltsduplikation; Vorschlag-Kategorien a–g vorhanden und änderbar | E2E `taxonomy` (mehrere Kategorien, Schlagwörter, umbenennen/zusammenführen/löschen, a–g wieder ergänzen, nach Neustart), `links` (Verknüpfung mit Rückverweis, Link im Text, «Erwähnt in», nach Neustart); Unit `taxonomy.test.ts` «Mehrfachzuordnung: … ohne Kopie des Inhalts», «Vorschläge a–g …», `links.test.ts` «liefert frische Titel/Status (keine Kopien)» | ✔ | ✔ | – |
| 5 | Volltextsuche findet Titel, Rich-Text-Begriffe und Bildlegenden, unabhängig von Gross-/Kleinschreibung | E2E `fachbuch` «Suche findet Titel, Text, Bildlegende und Schlagwort – Umlaute und Gross/Klein egal», «Suchindex neu aufbauen … und Suche nach Neustart»; Unit `search.test.ts` (Wortteile, Umlaut-Schreibweisen, Index-Prüfung, Migration) | ✔ | ✔ | – |
| 6 | Einzel-DOCX in Word bearbeitbar: echte Formate, Bilder/Legenden; Exporthinweis erscheint | E2E `export` «Menüband «Exportieren»: Hinweis R-10, Speichern, Inhalt der Word-Datei» (Hinweis, Bild als PNG in `word/media`), «Abbrechen …»; Unit `export.test.ts` (Golden Files für document/styles/numbering/footer/rels, Formatvorlagen, Listen, Tabellen, Legende «Abbildung n» mit SEQ-Feld, LibreOffice-Gegenprobe) | ✔ (inkl. LibreOffice) | ✔ (ohne LibreOffice) | **Öffnen und Bearbeiten in Word 365** |
| 7 | Drei Journale in einer DOCX zusammenfassen, Reihenfolge und TOC vorhanden | E2E `collection` «Auswahl mit Zeitraum, Reihenfolge per Tastatur, Export mit Titelseite und Inhaltsverzeichnis» (drei von vier Journalen nach Zeitraum, Reihenfolge per Tastatur geändert; in der Datei Titelseite, TOC-Feld, die drei Journale in gewählter Reihenfolge, Seitenumbrüche, Sprung zwischen Journalen, `updateFields`); Unit `collection.test.ts` (Golden Files, durchlaufende Abbildungsnummern, Sprünge, LibreOffice) | ✔ (inkl. LibreOffice) | ✔ | **Inhaltsverzeichnis in Word 365 aktualisieren** |
| 8 | Projekt-ZIP auf zweitem Windows-PC vollständig importierbar; manipuliertes ZIP (Pfad-Traversal, falsche Prüfsumme) abgelehnt | E2E `archive` «Import auf einem zweiten Computer …» (neue App mit leeren Benutzerdaten), «Manipulierte Datei …» (Pfad `../../`), «Falsche Prüfsumme …» (Bild verändert, kein Ordner bleibt zurück); Unit `zip.test.ts` (ZIP-Slip, Symlinks, Zip-Bombe …), `archive.test.ts` (Roundtrip, falsche/fehlende Hashes, manipulierte DB) | ✔ | ✔ | **Übergabe auf einen echten zweiten PC** (USB-Stick) |
| 9 | Bestätigte Speicherung übersteht erzwungenen Abbruch; Backup wiederherstellbar | Unit `crash.test.ts` «nach hartem Abbruch: Datei intakt, keine bestätigte Transaktion verloren» (Schreibprozess per SIGKILL); E2E `autosave` «Harter Absturz nach «Gespeichert» …» (ganze App, Windows: `taskkill /T /F`), «Fenster direkt nach dem Tippen schliessen …», «Gesperrte Datenbank …»; E2E `backup` «Wiederherstellen durch Ersetzen …»; Unit `backup.test.ts` (beide Wiederherstellungsarten, Konsistenz unter Schreiblast, beschädigte Sicherungen) | ✔ | ✔ | – |
| 10 | Komplett offline; Store-Paket (MSIX), Installer (ohne Adminrechte) und portable Build auf sauberem Windows getestet | CI-Job `paket`: bauen, `verify-package` (Fuses, `asInvoker`, Inhalt, MSIX-Manifest nur `runFullTrust`), Firewall-Sperre, Selbsttest der entpackten, der **installierten Store-App (MSIX mit Testzertifikat, Paketidentität)**, der über den Testinstaller **installierten** und der **portablen** App mit Chromium-Netzwerkprotokoll (keine Verbindung erlaubt), stille Installation nach `%LOCALAPPDATA%` nur mit HKCU-Einträgen, Deinstallation lässt Daten; E2E `smoke` «Netzwerkzugriffe ins Internet werden blockiert», `self-test` | ✔ (Selbsttest der ungepackten App) | ✔ | **Standardbenutzer auf sauberem Windows 10/11** und **verwaltetes Gerät** (AppLocker/Intune); SmartScreen ohne Signatur |
| 11 | UI Office-vertraut, Tastaturbedienung, Kontrast und hohe DPI getestet | E2E `shell` (F6, Pfeiltasten, Alt+D/Esc, Tastenkürzel, nicht verfügbare Befehle, axe WCAG 2.2 AA, 1024 × 640, 150 % und 200 % Zoom); axe-Prüfungen zusätzlich in `project`, `journal`, `fachbuch`, `images`, `archive`, `backup`, `abnahme` u. a.; Kontraste der Farbtokens dokumentiert in `styles.css` | ✔ | ✔ | **NVDA-Stichprobe**, Windows-Kontrastdesign, echte 200-%-Anzeige |

Legende: ✔ = automatischer Nachweis im genannten Lauf bestanden.

## Bei der Abnahme gefunden und behoben
- **Strg+N mit sofortigem Tippen** (Produktfehler): Bis der Hauptprozess das neue Journal angelegt hatte, war noch das vorherige Journal sichtbar und im Fokus – wer gleich lostippte, änderte dessen Titel oder Text. Bei langsamer Platte oder unter Last betrifft das auch echte Nutzer. Jetzt blendet Strg+N das bisherige Journal sofort aus und zeigt einen Platzhalter mit Titelfeld; das Getippte übernimmt das neue Journal. Regressionstest mit absichtlich verzögertem Anlegen (`journal` «Strg+N und sofort tippen …»). Das war auch die Ursache des seit AJ-11 roten `e2e/fachbuch.test.mjs` und der unter Windows roten `taxonomy`-Tests.
- **Speicherstatus** (Produktfehler, SPEC «nur bei zutreffendem Zustand»): «Gespeichert» blieb stehen, während schon neue, ungespeicherte Änderungen vorlagen. Jetzt verschwindet es bei der ersten neuen Änderung und erscheint erst wieder, wenn alles gespeichert ist.
- **Windows-CI rot seit AJ-15** (Tests): Zeitüberläufe der Sicherungs-/Übergabetests (jedes COMMIT mit `synchronous=FULL` ist auf dem CI-Datenträger 20–30 × langsamer), danach unbehandelte Fehler eines weiterlaufenden Schreibers, und `EPERM` beim Löschen, weil ein Test das asynchrone Schliessen nicht abwartete. Tests schlanker (Kopie direkt statt acht ganzer Übergaben, kleinere Aufbewahrung), sicher endender Schreiber, Zeitlimit 60 s nur für die beiden betroffenen Dateien. Seither lief unter Windows auch die E2E-Suite wieder (sie wurde nach dem roten `npm run check` übersprungen).
- **Absturztest** (Test): wartete unter Umständen auf das Speichern des Titels statt des Textes.

## Manuelle Checkliste für den Besitzer
Mit dem Installer aus dem letzten CI-Lauf (Artefakt `lernjournal-windows`). Ergebnis und Datum direkt hier eintragen.

**A – Sauberes Windows 11 (oder 10 22H2), Standardbenutzer ohne Adminrechte**
- [ ] `Lernjournal-Setup-<Version>.exe` ausführen: keine UAC-Abfrage, Programm startet; SmartScreen-Warnung (unsigniert) notieren
- [ ] Projekt anlegen (Vorschlag `Dokumente\Lernjournal`), Profil mit Lehrbeginn, Journal mit Text und zwei Bildern
- [ ] Netzwerk trennen (Flugmodus) – alles funktioniert weiter
- [ ] Programm schliessen, neu starten: Projekt öffnet von selbst, Inhalt vollständig
- [ ] Portable EXE auf demselben Gerät starten (andere Instanz vorher schliessen)
- [ ] Deinstallieren: Projektordner bleibt erhalten
- [ ] Store-Version (sobald im Store bzw. Testpaket aus Artefakt `lernjournal-msix-testsigniert`, siehe [STORE.md](STORE.md) Abschnitt 5): installieren, unter «Info» steht «Microsoft Store», Projekt öffnen, «Im Ordner anzeigen» nach einem Word-Export öffnet den Explorer, Speichern-/Öffnen-Dialoge erscheinen; deinstallieren: Projektordner bleibt, Zuletzt-Liste ist nach Neuinstallation leer

**B – Verwaltetes Schul- oder Firmengerät (AppLocker/Intune)**
- [ ] Microsoft Store erreichbar? Store-Version installierbar? Sonst Installer bzw. portable EXE starten – erlaubt / blockiert? Meldung notieren, ggf. mit IT-Merkblatt freigeben lassen

**C – Word 365**
- [ ] Einzel-DOCX öffnen: Formatvorlagen «Überschrift 1/2», «Beschriftung», Listen, Tabelle, Bilder mit «Abbildung n», Fusszeile «Seite X von Y»; Text bearbeiten und speichern
- [ ] Sammel-DOCX mit drei Journalen: Titelseite, Frage «Felder aktualisieren» mit Ja beantworten → Inhaltsverzeichnis mit Seitenzahlen, jedes Journal auf neuer Seite, Sprünge zwischen Journalen

**D – Zweiter PC**
- [ ] «Projekt übergeben» auf USB-Stick, auf einem zweiten Windows-PC importieren: Journale, Bilder, Kategorien, Schlagwörter, Verknüpfungen, Suche vollständig

**E – Bedienung**
- [ ] Windows-Anzeige auf 200 % (Laptop mit 1920 × 1080): alles erreichbar, nichts abgeschnitten
- [ ] Windows-Kontrastdesign einschalten: Auswahl, Fokus und Knöpfe erkennbar
- [ ] NVDA-Stichprobe: Navigation, Journal öffnen, Abschnitte, Bildlegende, Statusmeldungen werden vorgelesen

**F – Pilot** mit 3–5 Lernenden der Fachrichtung Print: siehe [PILOT.md](PILOT.md)

## CI-Stand
| Commit | Job `windows` (Check + E2E) | Job `paket` |
|---|---|---|
| `6095b51` (AJ-17 WIP, Strg+N-Fix) | ✔ | ✔ |
| `1a97ec8` (AJ-17 WIP, Abnahme-E2E, letzter Code-Stand) | ✔ (Vitest bestanden, LibreOffice-Gegenprobe übersprungen; E2E 78/78) | ✔ |

| `70d46bb` (AJ-16b WIP, MSIX) | ✔ | ✔ inkl. MSIX installiert, Selbsttest mit Paketidentität, deinstalliert; Job `zertifizierung` (WACK) PASS |
| `6763d01` (AJ-16b WIP) | ✔ | ✔; WACK PASS |

Der abschliessende AJ-17-Commit ändert nur Dokumentation; die CI läuft dafür nicht (`paths-ignore` für `docs/**` und `*.md`). Massgeblich ist darum der Code-Stand `1a97ec8`.

## üK-Arbeiten und Export (AJ-46 bis AJ-52)

- 09.12.2026: `npm run check` mit 722 bestandenen Tests und zwei übersprungenen LibreOffice-Gegenproben. Die Windows-Ende-zu-Ende-Suite bestand 124 von 124 Tests.
- `src/main/export/uek-export.test.ts` prüft Migration aus Datenformat 9, den SQL-Schutz, Suche, Zeichenzählung, QV-Auswahl und Dokumentaufbau.
- `src/main/archive/archive.test.ts` und `src/main/backup/backup.test.ts` prüfen Übergabe, Manipulation und Wiederherstellung.
- `e2e/uek.test.mjs` führt den Ablauf vom Anlegen über Autosave, Bild, Abgabestatus und Neustart bis zu den einzelnen Exportvarianten aus.
- [x] Word 365: Die digitale üK-Testarbeit geöffnet und das Inhaltsverzeichnis aktualisiert. Drei A4-Seiten, 12 pt, Bildlegende, Seitenzahlen ab Seite 2 und beide Unterschriftsfelder bestätigt. Der Profilname fehlt in der digitalen Fassung.
- [x] PDF-Druckvorschau: A4, Titelblatt ohne Seitenzahl, verlinktes Verzeichnis mit Zielseiten und Unterschriftsfelder geprüft.
- [x] Word 365: Im Fachbuch-Testexport das üK-Kapitel im Inhaltsverzeichnis und fünf aktualisierte Seitenverweise im Register bestätigt.
- [ ] Druckfassung auf A4 ausdrucken und Bindung prüfen.
- [ ] üK-Ansicht und Zeichendetails unter Windows bei 200 %, mit Kontrastdesign und NVDA bedienen.

## Windows-Integration, Dot und Schreibzeit (AJ-56 bis AJ-68)

Lokale Prüfung unter Windows am 14.12.2026, Entwicklungsstand 0.4.2 mit SPEC v1.32.

| Prüfung | Ergebnis |
|---|---|
| `npm run check` | Typen, Lint, Formatierung und 784 Tests bestanden, 2 übersprungen |
| Electron | 128 Tests bestanden. Nach den letzten Korrekturen 17 Tests zu Import, Startaktionen, Dot, Schreibzeit, Beschriftung und Zeichnung erneut bestanden. |
| Vollbild | Bei 1280 × 800 CSS-Pixeln wuchs die Zeichenfläche von rund 465 auf 800 Pixel Höhe. F11, Esc und Abbrechen geprüft. |
| Testpakete ohne Windows-Modul | MSIX und NSIS gebaut. Fuses, Anlegen und Wiederöffnen in der gepackten App bestanden. Manifest, Symbole und Archivinhalt geprüft. Die Paketprüfung beanstandet wie erwartet die fehlende `windows.node`. |
| Native Funktionen | Lokal fehlen die Visual-Studio-C++-Buildtools. Kompilierung und Laden im installierten MSIX bleiben über die Windows-CI zu prüfen. Die separate API-Prüfung nach der Microsoft-Zusage ist unten dokumentiert. |

Die [manuelle Prüfung](PLAN-WINDOWS-INTEGRATION.md#manuelle-prüfung-auf-windows-11-nach-jedem-ticket-der-phasen-a-c-d) bleibt offen, insbesondere für Stift und Handballen am x360, NVDA, Taskleiste, Explorer, Benachrichtigungen bei geschlossener App, Fokus und Deinstallation. Keine Freigabe für den Store.

## Dot «Lebendig» (AJ-69)

Am 14.12.2026 unter Windows geprüft. `npm run check` mit 792 bestandenen und zwei übersprungenen Tests. Alle 130 Electron-Tests bestanden.

- Einrichtung und Bestandsprofil derselben Version getestet, einschliesslich «Aus», Schliessen ohne Änderung, Tastaturwahl, Neuladen und Wechsel in den Einstellungen.
- In der laufenden App alle drei Farbkreise mit mehr als sieben Pixeln Abstand vom Körpermittelpunkt und danach weniger als einem halben Pixel gemessen. Mit reduzierter Bewegung keine laufende Animation. In der Schreibpause laufen bei «Lebendig» drei CMY-Animationen, im Standard weiterhin Atmen und Ring.
- Tipp in der Journalliste, Ausblenden beim Filtern sowie sofortiges Einfügen in den vorläufigen Journaltitel geprüft. Der Titel bleibt nach dem Wechsel in das angelegte Journal bestehen.
- Portable x64-Testversion in `dist/dot-lebendig/` mit Paketprüfung und Selbsttest zum Erstellen und Wiederöffnen eines Projekts bestanden. Keine Veröffentlichung.

## Speichern, Schreibzeit und Dot (AJ-70 bis AJ-72)

Am 14.12.2026 unter Windows geprüft. `npm run check` mit 801 bestandenen Tests. Die zwei optionalen LibreOffice-Tests wurden übersprungen. Alle 132 Electron-Tests bestanden im abschliessenden Durchlauf.

- Eine SQLite-Schreibsperre lässt das Speichern im Editor und beim Verlassen scheitern. Nach Freigabe speichert «Erneut versuchen» in der Journalliste den fehlenden Text. Der Inhalt ist nach dem Neustart vorhanden.
- Für den separaten Test mit Strg+N hält der Test die Antwort auf `journal:updateMeta` zurück. Der neue Titel nimmt sofort Eingaben an, beide Titel stimmen nach der Freigabe. Eine dauerhafte SQLite-Sperre prüft den Fehlerfall und eignet sich dafür nicht.
- F6 und Umschalt+F6 erreichen während der Schreibzeit die sichtbaren Bereiche. Nach dem Neuladen ist die Navigation auf der Startseite erreichbar. Die portable Variante bietet keine Uhrzeit für geplante Benachrichtigungen an. Die Zeitgrenze und das Verhalten bei zurückgestellter Uhr sind durch automatisierte Tests abgedeckt.
- Dot zeigt die CMY-Vorschau nur bei «Lebendig». Bei reduzierter Bewegung läuft keine Animation. Ein unterdrückter Fachbegriff bleibt bis zur Anzeige verfügbar.
- Portable x64-Testversion in `dist/update-test/` mit Paketprüfung, SHA-256-Abgleich und Selbsttest zum Anlegen und Wiederöffnen eines Projekts. Keine Veröffentlichung. Die Prüfung der nativen Store-Funktionen am Gerät steht weiterhin aus.

## Windows-Fokus nach der Microsoft-Zusage (AJ-67)

Am 14.12.2026 auf Windows mit der installierten, vom Store signierten Version 0.4.2.0 geprüft.

- Paketname und Herausgeber stimmen mit den Store-Build-Einstellungen überein. Ein lokaler Diagnoseprozess lief über [Invoke-CommandInDesktopPackage](https://learn.microsoft.com/en-us/powershell/module/appx/invoke-commandindesktoppackage) unter der Lernjournal-Paketidentität.
- [TryUnlockFeature](https://learn.microsoft.com/en-us/uwp/api/windows.applicationmodel.limitedaccessfeatures.tryunlockfeature) meldete `Available`. [FocusSessionManager.IsSupported](https://learn.microsoft.com/en-us/uwp/api/windows.ui.shell.focussessionmanager.issupported) meldete `True`. Das Ergebnis war nach dem Entschlüsseln aus dem lokalen DPAPI-Eintrag identisch. Der Test startete und beendete keine Fokussitzung.
- `npm run store:focus` erkennt den Eintrag unter dem eingerichteten Benutzerkonto. `npm run check` bestand mit 804 erfolgreichen und zwei übersprungenen Tests. Die Tests prüfen die Zuordnung zum Paket, Fehler ohne Ausgabe der Werte und den Vorrang vollständiger Build-Variablen.
- Offen bleibt der Ende-zu-Ende-Test mit dem neu gebauten MSIX. Auf dem Testrechner fehlen MSVC und das Windows SDK. Auf dem Gerät Start, Pause, Fortsetzen, Verlängern und Stopp mit und ohne bereits bestehende fremde Fokussitzung überprüfen. Die vorhandene Installation blieb unverändert.
