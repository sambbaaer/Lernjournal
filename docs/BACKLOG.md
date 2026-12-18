# Lernjournal – umsetzbares Backlog

Stand: 2026-11-25. **P0:** AJ-00–AJ-17 (inkl. AJ-16b). **P1:** AJ-18, AJ-20–AJ-23 (AJ-19 Semesterbesprechung → P2) (erst nach bestandener P0-Abnahme inkl. Pilot; Reihenfolge: AJ-18 PDF → AJ-20 QV-Mappe → Rest nach Pilot-Feedback). In Reihenfolge der Abhängigkeiten implementieren. Für jedes Ticket: Funktion, Tests, Dokumentation. `R-xx` siehe [QUELLEN.md](QUELLEN.md).

Grösse: S ≈ 1 Tag, M ≈ 2–4 Tage, L ≈ 1–2 Wochen (grobe Schätzung für eine Person mit KI-Unterstützung).

## Phase 0 – Spikes ✔ abgeschlossen (2026-11-23)

| ID | Umsetzung | Ergebnis | Status |
|---|---|---|---|
| AJ-00a | Spike SQLite in Electron | `node:sqlite` (Electron 45.4.1 / Node 24.22 / SQLite 3.54.1): WAL, FTS5, Online-Backup, Absturztest bestanden – auch als gepackte Windows-EXE mit Fuses in CI → [ADR 0001](adr/0001-sqlite-adapter-node-sqlite.md) | ✔ |
| AJ-00b | Spike DOCX | Tiptap-JSON → DOCX mit Listen, Tabelle, Bild + nummerierter Legende, TOC, internen Links, Seitenzahlen; 9 Tests, LibreOffice-Gegenprobe → [ADR 0002](adr/0002-docx-export.md) | ✔ (Sichtprüfung in Word 365 offen) |
| AJ-00c | Quellen gegenlesen | BiVo (Stand 1.1.2026), Ausführungsbestimmungen 2021, Leitfäden dpsuisse 2025 im Original gelesen → QUELLEN.md, neue Anforderungen R-15/R-16 | ✔ |

## Phase 1 – Fundament

| ID | Umsetzung | Abnahme | Abhängig | Grösse |
|---|---|---|---|---|
| AJ-01 ✔ | Electron/Vite/React/TS/Tailwind Setup, Lint, Vitest, CI auf `windows-latest` | Devstart auf Windows; sichere Preload-Bridge; Fuses gesetzt; CI grün → [ADR 0003](adr/0003-toolchain-und-sicherheitsrahmen.md), [ENTWICKLUNG.md](ENTWICKLUNG.md) | 00a | M |
| AJ-02 ✔ | Office-nahe App-Shell | Datei-Menü (Alt+D, Esc), vereinfachtes Menüband mit 4 Registern, Navigation, Dokumentfläche, Statusleiste; Tastatur inkl. F6, Pfeiltasten, Strg+Umschalt+F; axe-Prüfung WCAG 2.2 AA ohne Verstösse; 1024 × 640 und 150 % Zoom | 01 | M |
| AJ-03 ✔ | Projektanlage/Öffnen/Profil, Onboarding | Startbildschirm, Assistent in 3 Schritten (Vorschlag Dokumente\Lernjournal, Profil mit Fachrichtung Print als Standard, Kategorien a–g), Zuletzt-Liste, automatisches Öffnen beim Start, Rückfrage bei Sperre auf anderem PC, Cloud-Warnung, Pfad-Freigabeliste, Profil in Einstellungen | 02, 04 | M |
| AJ-04 ✔ | SQLite-Schema/Migrationen/Lock | Schema v1 mit Constraints (Status, Lernort, Datum, JSON, Pfade, keine Doppel-/Selbstlinks), Migrationen mit Backup vorher und Rollback, Schutz vor neueren Dateiformaten, Integritätsprüfung; Projektsperre mit Erkennung verwaister Sperren und Fremd-PC-Rückfrage | 00a | M |

## Phase 2 – Editor

| ID | Umsetzung | Abnahme | Abhängig | Grösse |
|---|---|---|---|---|
| AJ-05 ✔ | Journal-CRUD, Status, Lernort | Anlegen (Strg+N), öffnen, Metadaten mit automatischem Speichern, Status Entwurf/Abgeschlossen/Archiviert, duplizieren (mit Kategorien/Schlagwörtern, ohne Links), löschen mit Bestätigung inkl. Bilddateien; Lehrjahr/Semester aus Lehrbeginn (13 Grenzfall-Tests), manuell überschreibbar; Journalliste mit Filter und Tastatur | 04 | M |
| AJ-06 ✔ | Geführter Tiptap-Editor | Ein Editor je Abschnitt mit Hilfetext-Platzhaltern; Menüband (Fett/Kursiv/Unterstrichen, Listen, Überschrift 2/3, Rückgängig) mit Zustandsanzeige; Tabellen mit kontextuellem Register; Weblinks (nur http/https); Einfügen aus Word bereinigt; gemeinsames Schema prüft Inhalte auch im Hauptprozess; Autosave 800 ms / max. 10 s, Strg+S | 05 | L |
| AJ-07 ✔ | Medien/Legenden | Bilder per Dialog, Drag & Drop und Strg+V; EXIF-Ausrichtung übernommen, auf 2400 px verkleinert, neu kodiert (alle Metadaten inkl. GPS entfernt); Hauptprozess prüft Format/Masse aus den Bytes, speichert atomar mit SHA-256; Legende im Bild (Alt-Text), durchsuchbar; Duplikat kopiert Bilder; verwaiste Bilder werden beim Öffnen aufgeräumt | 06 | M |
| AJ-08 ✔ | Autosave und Fehlerzustände | Fenster schliessen speichert Ausstehendes (Close-Guard mit Rückfrage bei Fehler, Frist bei hängender Oberfläche); Speicherfehler mit automatischem Wiederholversuch (2/5/10/30 s) und «Erneut versuchen»; Projektwechsel speichert zuerst; Absturztests: SIGKILL des Schreibprozesses (integrity_check, keine bestätigte Transaktion verloren) und der ganzen App | 06 | M |

## Phase 3 – Fachbuch

| ID | Umsetzung | Abnahme | Abhängig | Grösse |
|---|---|---|---|---|
| AJ-09 ✔ | Kategorien/Tags | Mehrfachzuordnung im Journal (Kategorien per Auswahlliste, Schlagwörter per Eingabe mit Vorschlägen, sofort gespeichert); Umbenennen, Zusammenführen, Löschen in den Einstellungen; Filter Kategorie/«ohne Kategorie»/Schlagwort in der Journalliste; Vorschlag-Kategorien a–g nachträglich ergänzbar (R-05); Namen eindeutig auch bei Umlauten; Schlagwörter ohne Journal werden automatisch entfernt | 05 | M |
| AJ-10 ✔ | Journal-Verknüpfungen | Verknüpfung in beiden Journalen sichtbar und in beiden lösbar (Rückverweis), nur Verweise statt Kopien; Auswahl per Suche (Titel, Datum, Kategorien, Schlagwörter; ohne Gross/Klein und Umlaute); Link zu Journal im Text (Menüband «Einfügen», Strg+Klick öffnet) mit «Erwähnt in» im Ziel; Löschen eines Journals entfernt Links darauf, der Text bleibt | 05 | S |
| AJ-11 ✔ | Fachbuch und FTS5-Suche | Titel, Text, Bildlegenden, Schlagwörter und Kategorien durchsuchbar – auch Wortteile («messung» → «Farbmessung»), ohne Gross/Klein, Akzente und Umlaut-Schreibweisen (ae/ä, ss/ß), Treffer markiert mit «Gefunden in»; Themenansichten (Kategorien, «Ohne Kategorie», Schlagwörter, verwandte Schlagwörter), Suche im Thema, Archiv wählbar; Index in jeder Änderung nachgeführt, beim Öffnen geprüft, «Suchindex neu aufbauen» in den Einstellungen; Schema v2 mit Migration → [ADR 0004](adr/0004-volltextsuche-fachbuch.md) | 09, 10 | L |

## Phase 4 – Word

| ID | Umsetzung | Abnahme | Abhängig | Grösse |
|---|---|---|---|---|
| AJ-12 ✔ | Einzel-DOCX | Export im Hauptprozess mit `docx` 9.16: Formatvorlagen (Überschrift 1–4, Beschriftung, Journal-Metadaten), Kopfblock (Name, Lehrbetrieb, Datum, Lehrjahr/Semester, Lernort, Kategorien, Schlagwörter), Word-Listen (jede neu ab 1, Startwert, Folgeabsätze), Tabellen mit wiederholter Kopfzeile, Bilder auf Satzspiegel mit Legende «Abbildung n» (SEQ-Feld), WebP → PNG, Fusszeile «Seite X von Y»; Exporthinweis (R-10) vor jedem Export, nativer Speichern-Dialog ohne stilles Überschreiben, atomares Schreiben, «Im Ordner anzeigen»; aufrufbar aus Menüband, Journalliste, Ansicht «Export» und Datei-Menü; Golden Files (document/styles/numbering/footer/rels), LibreOffice-Gegenprobe, E2E → [ADR 0002](adr/0002-docx-export.md) | 00b, 07 | L (Sichtprüfung in Word 365 offen) |
| AJ-13 ✔ | Sammel-DOCX | Ansicht «Export»: Auswahl per Kontrollkästchen mit Suche, Zeitraum (Arbeitsdatum von/bis) und Archiv; Reihenfolge standardmässig chronologisch, mit Auf/Ab bzw. Alt+Pfeil änderbar (Fokus wandert mit, Ansage), «Chronologisch sortieren»; Auswahl bleibt beim Ansichtswechsel erhalten. Dokument: Titelseite (Titel frei, Name, Lehrbetrieb, Beruf/Fachrichtung, Zeitraum, Anzahl, Erstelldatum; ohne Fusszeile), TOC-Feld über die Journaltitel (vorbefüllt, Word ergänzt Seitenzahlen beim Öffnen; Hinweis «Felder aktualisieren» im Dialog), «Seitenumbruch oberhalb» je Journal, durchlaufende Abbildungsnummern, Links zwischen enthaltenen Journalen als Sprung; Hinweise mit Journaltitel. IPC `export:collectionDocx` prüft 1–500 IDs ohne Doppelte, Titel ≤ 150 Zeichen, Hinweis R-10; Zielpfad nur aus dem Speichern-Dialog; Golden Files, Dienst mit echter DB, LibreOffice-Gegenprobe, Auswahl-Logik, E2E → [ADR 0002](adr/0002-docx-export.md) | 12 | M (Sichtprüfung in Word 365 offen) |

## Phase 5 – Stabilisierung (automatisiert abgenommen; offen: manuelle Prüfungen und Pilot)

| ID | Umsetzung | Abnahme | Abhängig | Grösse |
|---|---|---|---|---|
| AJ-14 ✔ | .ajournal Import/Export | ZIP mit `journal.sqlite` (Backup-API, VACUUM, ohne WAL), Bildern und `manifest.json` (Formatversion, App-/Schemaversion, Erstellzeit, Grösse + SHA-256 je Datei), nach dem Schreiben vollständig geprüft, atomar; Import nur in neuen/leeren Ordner (Vorschlag Dokumente\Titel) mit Vorschau, Prüfung aller Hashes, Bilder nach Bytes, Datenbank (Version, exaktes Schema, integrity_check, Inhalte nach Editor-Schema), Migration älterer Schemas, Suchindex neu, Aufräumen bei Fehler; neuere Formate abgelehnt; eigener ZIP-Leser auf `node:zlib` ohne neue Abhängigkeit; Grenzen zentral (`ARCHIVE_LIMITS`), beim Entpacken nachgezählt; Angriffstests (ZIP-Slip inkl. Laufwerk/Backslash/Symlink, Zip-Bombe mit gelogenen Grössen und Überlappung, falsche/fehlende Hashes, ungelistete/doppelte Einträge, kaputtes ZIP, manipulierte DB); Datei-Menü «Importieren»/«Exportieren → Projekt übergeben», Menüband, Startbildschirm, Fortschritt; E2E «zweiter Computer» → [ADR 0005](adr/0005-ajournal-paketformat.md) | 07 | M |
| AJ-15 ✔ | Backup/Restore | ZIP je Stand im Ordner `backups` (Backup-API aus eigener Leseverbindung in einem Schritt – auch während gespeichert wird, gilt ebenso für `.ajournal`; Suchindex geleert; Manifest mit Prüfsummen, Fingerabdruck, neuesten Titeln), Bilder einmal im Vorrat `backups/media`; automatisch beim Öffnen (Inhalt geändert, auch nach Absturz), Schliessen/Beenden und täglich nach Änderungen, «Jetzt sichern»; keine Duplikate bei unverändertem Inhalt; Sicherung vor Migration als «vor-update» vereinheitlicht; Rotation letzte 10 + je Monat (Schutz bei verstellter Uhr, Bildvorrat aufgeräumt); Wiederherstellung mit vollständiger Prüfung und Vorschau als neues Lernjournal oder durch Ersetzen mit Sicherheitskopie vorher, Prüfungen wie Import, Suchindex neu; beschädigte Sicherungen erkannt; Erinnerung «Projekt übergeben» nach 30 Tagen mit «Später erinnern», Schema v3; Tests: Konsistenz unter Schreiblast, WAL, Rotation, Roundtrip mit Bildern/Links/Tags/Suche, beide Wiederherstellungsarten, Manipulation, altes Schema, Zeitpunkte, Erinnerungs-Grenzfälle, IPC, E2E → [ADR 0006](adr/0006-sicherungen.md) | 04, 14 | M |
| AJ-16 ✔ | electron-builder Windows | Konfiguration `electron-builder.ts`: NSIS mit einem Klick pro Benutzer (`%LOCALAPPDATA%\Programs`, nur HKCU, kein Elevate-Helfer, Deutsch, Verknüpfungen, Deinstallation lässt Projektordner und App-Daten), portable EXE (`%TEMP%\Lernjournal-Portable`), x64, kein Auto-Update, keine Dateizuordnung, eigenes Symbol (SVG → ICO/PNG), `app.asar` 28,5 → 13,7 MB; Code-Signing über Umgebungsvariablen (Zertifikat oder Azure Trusted Signing, Release erzwingt Signatur), unsigniert ohne Fehler; Selbsttest im gepackten Programm über die echte Brücke (Projekt, Journal mit Bild, Suche, Word, `.ajournal`, Neustart, Import) mit Chromium-Netzwerkprotokoll ohne jede Verbindung – fand und unterbindet den Wörterbuch-Download der Rechtschreibprüfung und unter Windows die WPAD-Proxy-Suche; Fuse-Angriff (RunAsNode, NODE_OPTIONS, --inspect) wirkungslos; Paketprüfung (Fuses, asar-Inhalt ohne Quellen/Tests/Dev-Pakete, Manifest `asInvoker`, SHA-256); Windows-CI-Job `paket`: bauen, prüfen, Firewall-Sperre, Selbsttest entpackt/installiert/portabel, stille Installation und Deinstallation – alles grün auf `windows-latest`; [IT-MERKBLATT.md](IT-MERKBLATT.md) → [ADR 0007](adr/0007-paketierung-und-signing.md) | 01 | M (offen: Zertifikat; Test mit Standardbenutzer auf sauberem bzw. verwaltetem Windows 10/11 → AJ-17; Rechtschreibprüfung ohne Wörterbuch vorerst stumm – mitgeliefertes Wörterbuch als eigenes Ticket) |
| AJ-16b ✔ | Microsoft Store (MSIX) und portable EXE | Entscheid des Besitzers: Store als Hauptweg, portable EXE als Release ohne Store, NSIS bleibt Testinstaller/Alternative. Ziel `appx` (`.msix`, x64) aus demselben Build; Identität aus Partner Center über `LERNJOURNAL_STORE_IDENTITY_NAME`/`…_PUBLISHER`/`…_PUBLISHER_DISPLAY_NAME` (optional `…_DISPLAY_NAME`), sonst erkennbare Platzhalter; Store-Release (`npm run dist:store`) bricht mit Platzhaltern ab, prüft Version (`x.y.z` → `x.y.z.0`, keine Vorabversion) und baut unsigniert; `de-CH`/`de`, Anzeigename «Lernjournal», feste Application-Id, nur `runFullTrust`, einzige Erweiterung Befehlszeilen-Aufruf `lernjournal`; 45 Logos/Kacheln aus `build/icon.svg` (`npm run icon`); Verteilungsart unter «Info» und im Selbsttest; MSIX-Besonderheiten geprüft (schreibgeschützter Programmordner, AppData-Umleitung nur Zuletzt-Liste, Projektordner/Sicherungen/Temp/Dialoge unberührt, Fuses/ASAR-Integrität verträglich); `verify-package` prüft Manifest, Logos, Fuses und gleiche `app.asar` im MSIX; CI signiert mit pro Lauf erzeugtem Testzertifikat, installiert (`Add-AppxPackage`), Selbsttest mit Paketidentität und Netzwerkprotokoll, App-Daten-Umleitung, Deinstallation (Projektordner bleibt), WACK als Hinweis-Job; [STORE.md](STORE.md), [DATENSCHUTZ.md](DATENSCHUTZ.md), IT-Merkblatt → [ADR 0008](adr/0008-microsoft-store-und-portable.md) | 16 | M (offen: Konto und Identität in Partner Center, Einreichung, öffentliche Adresse der Datenschutzerklärung, Screenshots) |
| AJ-17 (✔ automatisiert, offen: manuell + Pilot) | Ende-zu-Ende-Abnahme | alle 11 P0-Tests aus SPEC bestanden, Pilot mit 3–5 Lernenden der Fachrichtung Print (Fokus: Wird das Journalführen einfacher?). **Automatisierter Teil ✔ (2026-11-24):** Abnahme-Matrix [ABNAHME.md](ABNAHME.md) – 11/11 Punkte mit Unit-/E2E-/Paket-Nachweis, Linux lokal und Windows-CI (Jobs `windows` und `paket`) grün; neu `e2e/abnahme.test.mjs` (Projekt mit Lehrbeginn, ein Klick, drei Abschnitte, zwei Bilder, Lehrjahr, Neustart, Bilddateien beim Löschen), falsche Prüfsumme im Import, 200 % Zoom. Dabei behoben: Strg+N mit sofortigem Tippen schrieb ins vorherige Journal (Platzhalter mit Titelfeld), «Gespeichert» stand bei ausstehenden Änderungen, Windows-CI seit AJ-15 rot (Zeitlimits, offene Datenbank), `e2e/fachbuch` seit AJ-11 rot (gleiche Ursache wie Strg+N). **Offen:** manuelle Checkliste in ABNAHME.md (Word 365, zweiter PC, Standardbenutzer auf sauberem/verwaltetem Windows, 200 %/Kontrast/NVDA) und Pilot nach [PILOT.md](PILOT.md) | alle | M |

## P1 – nach MVP

| ID | Umsetzung | Abnahme | Grundlage |
|---|---|---|---|
| AJ-18 ✔ | PDF-Export | Einzel- und Sammel-PDF offline via `printToPDF` mit eingebetteten Schriften, durchsuchbarem Text, Druckbildern und Dateigrösse. Sammlung mit Titelseite, verlinktem Inhaltsverzeichnis und Lesezeichen. | R-08 |
| AJ-20 (Vormerkung und Export umgesetzt) | QV-Mappe | Dauerhafte Vormerkung je Journal (Schema v6), Vorauswahl im Sammelexport übernehmen, filtern und sortieren, konfigurierbare Mindestanzahl, Abgabehinweis und PDF. Kompetenzfilter gemäss R-15 bleibt beim späteren Kompetenzkatalog. | R-08, R-15 |
| ✔ | Dunkelmodus | Hell, Dunkel und Systemeinstellung als lokale App-Einstellung. | Produktentscheid |
| ✔ | Arbeitsoberfläche und globale Suche (0.1.1) | Papierfarben und Graphittöne durchgängig, konsistente Titelleiste, kompakte Navigation und überarbeitete Dokumentansicht. Projektsuche über Titelleiste mit Direkttreffern, Tastaturbedienung und vollständiger Trefferliste im Fachbuch. | Produktentscheid |
| ✔ | Startansicht und Synchronisationshinweis (0.1.2) | Schreibimpuls, Wochenüberblick, letzter Entwurf und direkter Einstieg zur freiwilligen Erinnerung. Erkannte synchronisierte Ordner werden neutral am Speicherort erklärt. | Produktentscheid |
| ✔ | Persönlicher Start und Akzentfarbe (0.1.3) | Kompakter Schreibimpuls mit Vornamen, Monatsüberblick und optionale Lieblingsfarbe aus vier zentralen Paletten im Setup und in den Einstellungen. | Produktentscheid |
| ✔ | Lokaler MCP-Zugang | Pro geöffnetem Projekt freischaltbar (optional automatisch), fester Zugangsschlüssel, Claude-Desktop-Erweiterung `.mcpb`. Suche, Lesen, Vorschläge zur Überarbeitung und Verknüpfung, optional neue Entwürfe mit separater Freigabe. Änderungsprüfung in der App. | Produktentscheid, R-11 |
| AJ-21 | Kompetenzkatalog | versionierter Katalog 34200 offline inkl. Wortlaut, freiwillige Zuordnung Journal ↔ Handlungskompetenz/Leistungsziel, Standardfilter Print + Betrieb | R-09 |
| AJ-34 ✔ | Zeichnungen und Druck-Schemas | Editor-Knoten «drawing» mit geprüfter Vektorbeschreibung, Zeichen-Editor mit Druck-Bausteinen, Legende als Abbildung, PDF als Vektor, Word als PNG (ADR 0013) | Produktentscheid |
| ✔ | Kontextmenü mit Lernjournal-Funktionen | Rechtsklick im Editor, in Listen und Feldern zeigt kontextabhängig Rechtschreibung, Zwischenablage, Link-, Tabellen- und Zeichnungsbefehle sowie hervorgehobene Lernjournal-Funktionen (Fachbuch-Suche, Schlagwort aus Markierung, Journal-Link, Druck-Schema, Fachsymbole, QV, Sammlung, Export). Tastaturbedienbar, axe-geprüft (e2e/contextmenu.test.mjs). | Produktentscheid |
| AJ-22 | Abdeckungsübersicht | Matrix Bereiche a–g × Lehrjahr, Hinweis «Orientierung, keine amtliche Zuordnung» | R-09 |
| AJ-23 (Vorlagen umgesetzt) | Qualitätshinweise und Vorlagen | Lernbericht, freier Eintrag, Maschinenwerte und Arbeitsablauf verfügbar; eigene Vorlagen, Standardvorlage und Vorschlag bei wiederkehrender Anpassung (Schema v8, ADR 0013). Offen sind nicht blockierende Hinweise, z. B. leere Reflexion oder Bild ohne Legende. | Bildungsplan und Produktentscheid |

## Update 1 nach Store-Veröffentlichung (AJ-24–AJ-33) ✔ umgesetzt 2026-11-25

Vorschläge des Besitzers nach der Store-Veröffentlichung, geprüft gegen SPEC und Code, vom Besitzer freigegeben und umgesetzt ([ADR 0012](adr/0012-bausteine-merkstellen-bildbeschriftung.md), Datenformat v7). Tests: Unit (`blocks-export.test.ts`, `start-progress`, `quick-search`, `cross-ref`, `annotation-logic`, `merkstellen`) und E2E (`update-a.test.mjs`, `update-bc.test.mjs`). Gemeinsamer Kostenfaktor aller neuen Editor-Bausteine: Jeder neue Knoten muss in `src/shared/editor-schema.ts` (Prüfung auch im Hauptprozess), in der Suchprojektion (FTS5), im DOCX- und PDF-Export, im Klartext für MCP und in den Golden Files nachgezogen werden. Ältere App-Versionen (portable EXE ohne Auto-Update) dürfen Projekte mit neuen Knoten nicht beschädigen → Schemaversion erhöhen, damit der bestehende Schutz vor neueren Dateiformaten greift.

| ID | Umsetzung | Bewertung und Umsetzung | Grösse |
|---|---|---|---|
| AJ-24 ✔ | Startseite ohne Doppelungen, Fortschritt rechts | Gut machbar, alle Daten vorhanden: «Zuletzt bearbeitet» ohne Wiederholung in «Entwürfe/Abgeschlossen» (z. B. nur «Weiter schreiben» + kompakte Liste), Fortschrittsbereich mit Journalen pro Semester (Lehrjahr/Semester liegen vor), QV-Vormerkungen x von `qvMinimum` (konfigurierbar, nie hart codiert), offene Entwürfe. «Abgedeckte Kompetenzen» erst nach AJ-21/22. | S–M |
| AJ-25 ✔ | Kontextabhängiges Menüband | Machbar: Formatgruppe nur bei aktivem Editor (wie Office-Kontextregister), sonst Suchfeld und Filter Lernort/Zeitraum/Status. Filter «Kompetenz» erst nach AJ-21. Tastatur (F6, Pfeiltasten, Tastentipps) und axe-Prüfung bleiben Pflicht. | S–M |
| AJ-26 ✔ | Schnellsuche (heute Strg+Umschalt+K) | Machbar ohne neuen Index: Befehlspalette über Titel, Schlagwörter, Kategorien und den bestehenden FTS5-Index (AJ-11), dazu Befehle («Neues Journal», «Exportieren …»). Strg+Umschalt+F bleibt. | M |
| AJ-27 ✔ | Querverweise mit `[[` | Machbar: `[[` öffnet die bestehende Journal-Link-Auswahl (AJ-10, inkl. «Erwähnt in»). Erweiterung: `[[Schlagwort]]` springt in die Fachbuch-Themenansicht; braucht eine Link-Variante im Schema, im Export als Text. Eigene «Fachbegriff-Seiten» gibt es nicht (siehe AJ-33). | S–M |
| AJ-28 ✔ | Hinweisboxen «Merke», «Achtung», «Tipp» | Machbar als neuer Blockknoten mit Typ; DOCX als umrandeter Absatz mit Formatvorlage, PDF per CSS. | S–M |
| AJ-29 ✔ | Abhakbare Checklisten | Machbar mit Tiptap TaskList; DOCX/PDF mit ☐/☑. | S |
| AJ-30 ✔ | Störungstabelle (Symptom → Ursache → Massnahme) | Sehr günstig: vorbefüllte Tabelle über «Einfügen» bzw. als Vorlage (AJ-23), kein neuer Knoten nötig. | S |
| AJ-31 ✔ | Rechenblock | Machbar, aber **ohne LaTeX empfohlen**: Lernende kennen LaTeX nicht. Block «Gegeben / Formel / Rechnung / Ergebnis» mit Fachsymbolen (bestehendes Einfügen-Menü). LaTeX (KaTeX, offline) höchstens optional später; Word-Export dann als Bild, weil LaTeX → Word-Formel (OMML) aufwendig ist. | M |
| AJ-32 ✔ | Bild-Schnellbeschriftung | Machbar, grösster Brocken: Pfeile, Kreise, Nummern, Callouts als Vektor-Overlay in der Abbildung (nicht destruktiv, Original bleibt, nachträglich änderbar); für DOCX/PDF gerastert über die bestehende Bildumwandlung im verborgenen Fenster. Tastaturbedienung und Textalternative für Nummern beachten. | L |
| AJ-33 ✔ | «Ins Fachbuch übernehmen» | **Nur umgedeutet machbar:** Eine bereinigte Kopie als Wiki-Artikel widerspricht dem Grundsatz «Fachbuch = Sicht, keine Duplikate» und entspricht den «eigenständigen Wissensseiten» (P2). Vorschlag «Merkstelle»: Markierter Bereich erhält einen Fachbegriff/Titel und erscheint im Fachbuch als eigener Eintrag mit Live-Auszug und Rückverweis ins Journal, der Text bleibt nur im Journal. Echte Wiki-Artikel nur nach SPEC-Änderung (Produktentscheid). | M–L |

Umgesetzt in drei Paketen: A (AJ-24, AJ-25, AJ-26, AJ-30) ohne Datenformat-Änderung, B (AJ-27–AJ-29, AJ-31) und C (AJ-32, AJ-33) gemeinsam mit Datenformat v7. Abweichungen von der Bewertung: In der Ansicht «Journale» zeigt das Menüband nur die Suche (Filter stehen über der Liste); die Journalliste hat für die Aktionen eine eigene Zeile, damit sie bei Auswahlwechsel nicht umbricht. Offen nach Pilot: Filter «Kompetenz» und «abgedeckte Kompetenzen» mit AJ-21/22.

**Definition of Done:** besteht das Leitprinzip «Einfachheit vor Vollständigkeit» (SPEC); offline ohne Anmeldung; sichere IPC; persistente Daten; Tests für Fehler und Normalfall; UI Schweizer Hochdeutsch, Office-vertraut, zugänglich (WCAG 2.2 AA sinngemäss); Dokumentation (SPEC/README/ADR) nachgeführt; keine vorgezogenen Funktionen aus späteren Prioritäten.

## Update 0.4.0 (AJ-35–AJ-39) ✔ umgesetzt 2026-12-08

| Ticket | Titel | Umsetzung | Quelle |
|---|---|---|---|
| AJ-35 ✔ | Startseite ohne Such-/Filterzeile | Das Menüband zeigt auf Start ohne offenes Journal nur die Registerreihe; Suche in der Titelleiste, Filter über der Journalliste (SPEC v1.27) | Rückmeldung |
| AJ-36 ✔ | Neues Journal erst nach Änderung als Entwurf | Kennzeichen «Neu», unverändert verlassen → verworfen (`journal:discardUntouched`), Aufräumen beim Öffnen/Schliessen (`purgeUntouched`) | Rückmeldung |
| AJ-37 ✔ | Journalkopf linksbündig | Angaben in Zeile 1, alle Aktionen in einer linksbündigen Zeile darunter | Rückmeldung |
| AJ-38 ✔ | Speichern-Symbol oben links | Knopf in der Titelleiste (Strg+S), Statusleiste «Gespeichert» bzw. Hinweis «Keine offenen Änderungen» | Rückmeldung |
| AJ-39 ✔ | Fachbegriffe automatisch erkennen | Mitgeliefertes Verzeichnis (BiPla-Glossar, Lexikon), Erkennung im Hauptprozess, Fachbuch-Bereich «Fachbegriffe», «Passt dazu» im Journal, abschaltbar (ADR 0014) | Rückmeldung |

## Update 0.4.1 (AJ-40–AJ-45)

| Ticket | Titel | Umsetzung | Quelle |
|---|---|---|---|
| AJ-40 ✔ | Weblink-Vorschaukarten | Vorauswahl mit Opt-out, lokal gespeicherter Titel, Beschreibung und Bild, sichtbare Adresse in Word und PDF, Datenformat 9 (ADR 0015) | Rückmeldung |
| AJ-41 ✔ | Eigenständiges Glossar | Kurzerklärung, verwandte Begriffe und Bildungsplan-Hinweise ohne externe Verweise in den Fachbegriff-Karten | Rückmeldung |
| AJ-42 ✔ | Druck-Schemas und Drehrichtung | Vereinfachtes Bogenoffset-Druckwerk mit tangentialem Bogenlauf, zusammenhängende Farbwerkswalzen und einzeln einstellbare Drehrichtungen | Rückmeldung |
| AJ-43 ✔ | Abgeschlossene Journale lesen | Schreibschutz in Oberfläche und Journal-Dienst, Hinweis bei Bearbeitungsversuchen, explizit als Entwurf wieder öffnen, QV-Vormerkung bleibt möglich | Rückmeldung |
| AJ-44 ✔ | Bedienelemente und Suche | Einfüge-Menü öffnet nach oben, Speichern zeigt kurz einen Haken, Strg+F fokussiert die Titelleistensuche, Kürzel bleiben im Kontextmenü sichtbar | Rückmeldung |
| AJ-45 ✔ | Fachbuch als Arbeitsbuch | Themen und Nachschlagebereiche mit Suchfeld und Leseansicht direkt im Fachbuch, abgeschlossene Journale vor gekennzeichneten Entwürfen | Rückmeldung |

## üK-Arbeiten und Exportbereiche (Datenformat 10)

| Ticket | Umsetzung | Abnahme |
|---|---|---|
| AJ-46 | Journal-Art und QV-Sperre | Migration, unveränderliche Art, SQL-CHECK gegen QV-Vormerkung, Filter der Lernberichtansichten |
| AJ-47 | üK-Übersicht und Editor | Plätze, Titelblatt, Vorlage, Status, Schreibschutz, Startseite und Leseansicht |
| AJ-48 | Zeichenzähler | Zählweise und Rahmen je Projekt, Abschnittsdetails und gemeinsame Auswertung für Editor und Export |
| AJ-49 | üK-Einzelexport | Druck und Digital (anonym), PDF und DOCX, Inhaltsverzeichnis, Erklärungen und Unterschriftslinien |
| AJ-50 | Exportbereiche | QV-Abgabe mit Prüfung im Hauptprozess, Fachbuch, Eigene Auswahl |
| AJ-51 | Fachbuch-Export | Kapitel ohne doppelte Journale, üK-Kapitel nach Platz und verlinktes Register |
| AJ-52 | Hinweise für üK-Arbeiten | Übersicht, Editor, Ergebnis des Einzelexports |

Siehe [SPEC v1.30](SPEC.md), [ADR 0016](adr/0016-uek-arbeiten.md) und [Abnahme](ABNAHME.md#ük-arbeiten-und-export-aj-46-bis-aj-52). Die Sichtprüfung in Word 365 und der A4-Ausdruck gehören zur manuellen Abnahme.

## Arbeitsfläche, Fachbuch und Export (v1.31)

| ID | Titel | Umfang |
|---|---|---|
| AJ-53 | Responsive Arbeitsfläche | Übersichten passen sich der verfügbaren Breite an. Der Editor wächst mit dem Fenster. |
| AJ-54 | Digitales Fachbuch | Inhaltsverzeichnis, Themenkapitel, A–Z-Register und Blättern in der Leseansicht. |
| AJ-55 | Exportkarten | Geführte Dialoge für QV-Abgabe, Fachbuch, eigene Auswahl und einzelne üK-Arbeiten. |

## Windows-Integration, Dot und Schreibzeit (v1.32)

| ID | Funktion | Umsetzung |
|---|---|---|
| AJ-56 | Zeichnen | Stiftpunkte, Handballenerkennung, Radierer, F11 auch beim Beschriften |
| AJ-57 | Startaktionen | Gemeinsame Warteschlange für Kaltstart und weitere Aufrufe |
| AJ-58 | Protokoll | Feste Aktionen über `lernjournal://` in MSIX und NSIS |
| AJ-59 | Benachrichtigungen | Neues Journal und Windows-Schlummerfunktion |
| AJ-60 | Sprungliste | Neues Journal und Fachbuchsuche |
| AJ-61 | Taskleiste | Markierungen für Journal und Übergabe |
| AJ-62 | Dot | SVG-Komponente und Bilder für Windows eingebunden |
| AJ-63 | Hinweise | Lokale Auslöser, Meilensteine, drei Einstellungen |
| AJ-64 | Schreibzeit | Timer im Hauptprozess, Schreibmodus, Pause, Taskleistensteuerung |
| AJ-65 | Windows-Modul | Node-API, Paketidentität, Paketprüfung und Rückfall ohne Modul |
| AJ-66 | Geplante Erinnerung | Nächster Werktag ab Fälligkeit, Uhrzeit einstellbar |
| AJ-67 | Windows-Fokus | Eigene Sitzung mit Endzeit, manuelle Einstellungen ohne Freigabe |
| AJ-68 | Explorer | Doppelklick und Importbefehl mit Prüfung und Vorschau |

Quellcode umgesetzt. Native Kompilierung, installierte Pakete, x360, Barrierefreiheit und Zustellung auf dem Gerät sind noch zu prüfen. Die Microsoft-Freigabe für AJ-67 liegt vor. Windows bestätigte am 14.12.2026 den Zugriff unter der installierten Paketidentität. Die Prüfung der Schreibzeit mit dem neuen nativen Modul steht aus. Siehe [Prüfliste](PLAN-WINDOWS-INTEGRATION.md), [ADR 0017](adr/0017-startaktionen.md), [ADR 0018](adr/0018-windows-modul.md) und [ADR 0019](adr/0019-archiv-zuordnung.md).

## Dot «Lebendig» (v1.33)

| ID | Funktion | Umsetzung |
|---|---|---|
| AJ-69 | Häufigere Auftritte und CMY-Animation | Einmalige Wahl auf der Startseite auch für bestehende Profile, spätere Änderung in den Einstellungen. Mehr Platz für Dot und zusätzliche Tipps in den Übersichten. Reduzierte Bewegung und Ruhephasen bleiben erhalten. |

## Zuverlässigkeit und Bedienung (v1.34)

| ID | Funktion | Abnahme |
| --- | --- | --- |
| AJ-70 | Speichern nach dem Ansichtswechsel | Bei gesperrter Datenbank bleiben Änderungen in der Übersicht erneut speicherbar. Schliessen, Projektwechsel und Journalaktionen berücksichtigen laufende und fehlgeschlagene Versuche. |
| AJ-71 | Schreibzeit und Erinnerungen | F6 und Umschalt+F6 erreichen nur sichtbare Bereiche. Die Navigation bleibt ausserhalb des Editors verfügbar. Verlängerungen bleiben innerhalb von acht Stunden. Die Uhrzeit erscheint nur bei möglicher Windows-Planung. |
| AJ-72 | Dot in den Einstellungen und auf der Startseite | Vorschau mit reduzierter Bewegung prüfen. Die Suche respektiert Ruhephasen. Nur gezeigte Tagesbegriffe zählen. Keine alten Hinweise nach einem Projektwechsel. |

## Einstellungen, Dot und Schreibzeit (v1.36–1.37, Version 0.5.0)

| ID | Funktion | Abnahme |
| --- | --- | --- |
| AJ-73 | Einstellungen übersichtlicher | Bereiche links, auf schmalen Fenstern oben. Einheitliche Karten, Zeilen und Schalter. Feineinstellungen von Dot eingeklappt. Der Farbfächer bleibt. Tastatur und axe geprüft. |
| AJ-74 | Dot-Fehler | Aufwecken per Klick, keine hängenden Gesichter nach unterbrochenen Animationen oder abgebrochener Steinschleuder, Meilensteine bleiben bei offenem Export vorgemerkt, Vorschläge werden nicht per Doppelklick ungelesen übernommen, «Weiterschreiben» nennt den zuletzt bearbeiteten Entwurf, Feineinstellungen überstehen «Aus». |
| AJ-75 | Rückmeldung von Windows-Fokus | Fokus pro Schreibzeit wählen, bei vorzeitigem Ausschalten der eigenen Sitzung die Restzeit behalten. «Weiter» startet den Fokus erneut. Fremde Sitzungen bleiben separat. [Geräteprüfung](PLAN-WINDOWS-INTEGRATION.md) im aktualisierten MSIX offen. |

## Kompakte Oberfläche und Schreibzeit (v1.38, Version 0.5.1)

| ID | Funktion | Abnahme |
| --- | --- | --- |
| AJ-76 | Journalliste | Stabile Auswahl bei Doppelklick, kontrastreiche Markierung, erkennbare inaktive Befehle, Filter und Zusatzaktionen bei wenig Platz aufklappbar. |
| AJ-77 | Arbeitsfläche | Kompakter Journalkopf, Dot unter dem Schreibimpuls, Bereichsauswahl in schmalen Einstellungen, lesbare Monatsnamen und Farbreferenzen, grössere Klickflächen. Statusleiste mit eigener Fehlerzeile und Platz für die üK-Zeichenzahl. |
| AJ-78 | Schreibzeit mit Werkzeugen | Navigation im Journal ausgeblendet, Menüband bleibt bedienbar. Startdialog erklärt «Einfügen». Bild, Legende und Tabelle bei laufender Zeit sowie F6 in beiden Richtungen prüfen. |

## Windows-Oberfläche und Leistung (v1.39, Version 0.5.2)

| ID | Funktion | Abnahme |
| --- | --- | --- |
| AJ-79 | Schrift und Geometrie | Segoe UI, angepasste Radien, Symbolstärken und Klickflächen. Schriften von Word und PDF mit 0.5.1 vergleichen. |
| AJ-80 | Schmale Fenster und Kontextmenü | 500 × 480, Tastaturzugang zu Bausteinen, kontextabhängige Einträge, Zoom und Kontrast prüfen. |
| AJ-81 | Leistung | Inaktive Timer vermeiden, Foto- und Zeichnungsdialoge bei Bedarf laden, mehr als 100 Journale mit Filter und Tastatur prüfen. |
| AJ-82 | Datenschutz | Vorschauabruf nur über HTTPS, alte HTTP-Karten lesbar, Foto-Eingang dokumentiert. |

## Persönliche Begrüssung und Rosette (v1.40, Testversion 0.5.3)

| ID | Funktion | Abnahme |
| --- | --- | --- |
| AJ-83 | Begrüssung | Vorname in kursiver Georgia, Einstiegsfrage in Segoe UI. Eine Figur bei «Standard» und «Lebendig». Sprechblase anstelle der Frage, bis der Hinweis geschlossen wird oder abläuft. Schmale Fenster, Zoom, Scrollen, Tipps, Ziehen und «Aus» prüfen. |
| AJ-84 | Rosette | Drei sich berührende Farbkreise mit 120° Abstand und gemeinsamer Drehung. Gleiches Verhalten bei Hintergrundfarben «Aus», «Dezent» und «Deutlich». Reduzierte Bewegung und Abbruch prüfen. |
