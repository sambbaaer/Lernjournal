# Agent-Anweisungen – Lernjournal

Lies README.md, docs/SPEC.md, docs/BACKLOG.md und docs/QUELLEN.md. SPEC ist massgeblich; QUELLEN.md trennt offizielle Vorgaben (BiVo, Bildungsplan, QV) von eigenen Produktentscheiden. Stand: Phase 0, AJ-01 (Grundgerüst) und AJ-02 (App-Shell) abgeschlossen; AJ-04 (Schema/Migrationen/Sperre) und AJ-03 (Projekt anlegen/öffnen) ebenfalls; AJ-05 (Journal-CRUD), AJ-06 (Editor), AJ-07 (Bilder) und AJ-08 (Autosave/Absturzsicherheit) ebenfalls – Phase 2 «Editor» komplett; AJ-09 (Kategorien/Tags), AJ-10 (Journal-Verknüpfungen) und AJ-11 (Fachbuch und FTS5-Suche) abgeschlossen – Phase 3 «Fachbuch» komplett; AJ-12 (Einzel-DOCX) und AJ-13 (Sammel-DOCX) abgeschlossen – Phase 4 «Word» komplett (Sichtprüfung in Word 365 offen); AJ-14 (.ajournal Import/Export), AJ-15 (Backup/Restore) und AJ-16 (Paketierung, IT-Merkblatt docs/IT-MERKBLATT.md) abgeschlossen; AJ-16b (Microsoft Store als MSIX + portable EXE, NSIS als Testinstaller, ADR 0008, docs/STORE.md) abgeschlossen – offen: Partner-Center-Identität und Einreichung; Phase 5: AJ-17 (Ende-zu-Ende-Abnahme) automatisiert abgenommen – alle 11 P0-Punkte belegt in docs/ABNAHME.md, Windows-CI grün; offen sind die manuellen Prüfungen (Word 365, zweiter PC, Standardbenutzer/verwaltetes Windows, 200 %/Kontrast/NVDA) und der Pilot (docs/PILOT.md). Nächster Schritt: Pilot durchführen, danach P1 mit AJ-18 (PDF). Entwicklungsanleitung und IPC-Muster: docs/ENTWICKLUNG.md. Vor jedem Commit `npm run check`.

- App-Name **Lernjournal**; Office-vertraute, eigenständige Desktop-UI, keine kopierten Microsoft-Assets.
- Windows, Electron + React/TS + Tiptap + SQLite (`node:sqlite`, ADR 0001) + `docx` (ADR 0002); offline-first.
- Verteilung: Microsoft Store (MSIX) + portable EXE, NSIS nur als Testinstaller (ADR 0008); Store-Identität nur über `LERNJOURNAL_STORE_*`, nie ins Repo; nichts, was eine Deinstallation überleben muss, in AppData oder den Programmordner schreiben.
- Ein Journal = ein Dokument; Fachbuch ist eine Sicht über dieselben Journale (Tags, Kategorien, Links, Suche), keine Duplikate.
- Editor: Auftrag, Durchführung, Reflexion, jeweils freie Rich-Text-Inhalte.
- Daten lokal als Projektordner; versionierte ZIP-Übergabe `.ajournal`; DOCX nur exportieren, nie stillschweigend synchronisieren.
- Keine Accounts, Cloud, KI, Klassenverwaltung oder Noten im MVP.
- Sicherheit: Electron `contextIsolation: true`, `nodeIntegration: false`, Sandbox, valide IPC, keine Renderer-FS/DB-Rechte.
- Migrationen, Datenintegrität, konsistente SQLite-Backups und Wiederherstellungstests obligatorisch.
- Texte Schweizer Hochdeutsch mit «…» und ss; Tastaturbedienung und gute Kontraste.
- Offizielle dpsuisse-/SBFI-Vorgaben nicht mit eigenen Bewertungsideen verwechseln; Zahlen aus Vorgaben (z. B. Anzahl QV-Lerndokumentationen) konfigurierbar halten, nie hart codieren.
- Fokus Fachrichtung **Print**; inoffizielles Hilfsmittel für Lernende, Einfachheit vor Vollständigkeit (alle Zuordnungen freiwillig).
- QV: mind. 12 Lernberichte, eingereicht mit der Aufgabenstellung **vor** der IPA, als PDF in PkOrg; Lerndokumentation ist Hilfsmittel während der IPA und wird nicht bewertet. Nicht mit dem IPA-«Arbeitsjournal» verwechseln.
- Ein Journal entspricht einer «Lerndokumentation» nach BiVo Art. 12; der Bildungsbericht ist Sache des Betriebs und kein App-Feature.
- Architekturentscheide als ADR unter docs/adr/; Spike-Code nur überführt (TS, Tests) übernehmen.
- Pro Ticket Tests und Dokumentationspflege; aktuelle Bibliotheksversionen erst bei Implementierung prüfen.

## Current Focus: Portable Testversion 0.5.3 mit persönlicher Begrüssung und korrigierter Rosette
## Status: In Arbeit – Einstellungen neu geordnet, Dot-Fehler behoben, Version auf 0.5.3 erhöht. Offen: Geräteprüfung des Windows-Fokus mit dem installierten Paket und Einreichung.
## Last Actions:
- AJ-83/AJ-84 (0.5.3) · Persönliche Anrede in Georgia kursiv, Dot bei «Standard» und «Lebendig» direkt neben dem Gruss. Rosette nach SVG-Entwurf, das CMY-Farbspiel pausiert während der Animation. Keine Änderung der Export-Schriften.
- AJ-79–AJ-82 (0.5.2) · Fenster ab 500 × 480, Segoe UI und kompaktere Kontextmenüs. Word- und PDF-Schriften unverändert. Journale in Gruppen von 100, optionale Dialoge bei Bedarf, weniger Timer. Neue Weblink-Vorschauen nur über HTTPS.
- AJ-76–AJ-78 (0.5.1) · Kompakte Journalliste und Einstellungen, Dot direkt unter dem Schreibimpuls, Statusleiste mit Platz für üK-Zähler und Timer. Während der Schreibzeit bleiben Menüband und Einfügen verfügbar. Tests in `e2e/compact.test.mjs` und `e2e/windows.test.mjs`.
- AJ-75: Windows-Fokus pro Schreibzeit wählbar. Meldet Windows den Fokus nach einem eigenen Start als ausgeschaltet, pausiert die Schreibzeit. «Weiter» bleibt manuell. Interne Pausen der Windows-Uhr sind bei aktivem Systemfokus nicht erkennbar. Geräteprüfung siehe `docs/PLAN-WINDOWS-INTEGRATION.md`.
- AJ-73/AJ-74: Einstellungen mit Bereichsnavigation und gemeinsamen Bausteinen (`project/settings-ui.tsx`), Dot-Fehler behoben (Details in `docs/BACKLOG.md`), veraltete E2E-Tests nachgeführt. Visual Studio Build Tools 2022 und Windows SDK 10.0.26100 sind auf dem Build-PC installiert.
- Lokale HEIC/HEIF-Unterstützung (100 % offline in der Sandbox): `libheif-js` (WASM-Bundle als lazy-loaded Renderer-Chunk, CSP `'wasm-unsafe-eval'` ohne JS-`eval`), automatische Erkennung über MIME/Endung/ISO-BMFF-Signatur (`heic-decode.ts`, `image-processing.ts`, `insert-image.ts`), Umwandlung auf max. 2400 px JPEG ohne Metadaten/GPS.
- Foto-Eingang-Ordner (Zero-IT-Stress, 100 % offline): `PhotoInboxService` + `createPhotoInboxHandlers` (`src/main/media/photo-inbox*.ts`, `src/shared/photo-inbox.ts`) speichern den gerätebezogenen Ordner in `userData/photo-inbox.json`, erkennen typische OneDrive-/iCloud-/Windows-Ordner als sichere Vorschläge und liefern Dateien nur über geprüfte 24-stellige IDs (`app://lernjournal/photo-inbox/<id>` + `photoInbox:readFile`).
- Editor & Einstellungen: neuer Kachel-Dialog «Handyfotos (Foto-Eingang)» (`PhotoInboxDialog.tsx`, inkl. sequentieller HEIC-Vorschau, Mehrfachauswahl, Doppelklick-Einfügen, Direkteinrichtung), erreichbar über Menüband «Einfügen → Handyfotos» und Dokument-Einfügemenu (`Ribbon.tsx`, `JournalInsertMenu.tsx`), sowie Einstellungs-Karte «Foto-Eingang (Smartphone)» unter «Allgemein» (`PhotoInboxSettings.tsx`).
- Tests & Build: `npm run check` (74 Testdateien, 838 Tests), `npm run build` und `e2e/images.test.mjs` (7/7 inkl. Foto-Eingang und axe-Prüfung) grün.
- Zuvor abgeschlossen: Dot-Verbesserungen (CMY, Mimik, Schreib-Peek, Steinschleuder, Tab «Dot»), AJ-67 Store-Fokus-Prüfung, AJ-69–AJ-72, AJ-35–AJ-68.
## Next Steps:
- Windows-CI mit MSVC und Windows SDK, dann Geräteprüfung gemäss Windows-Plan. Fokus mit dem neu gebauten MSIX beim Starten, Pausieren, Fortsetzen und Stoppen prüfen.
- Portable 0.5.3 prüfen. Für 0.5.2 existiert bereits ein lokales Store-Paket. Text für «Neuerungen in dieser Version» steht in `docs/store/0.5.2.md`.
- Sichtprüfung in Word 365, Pilot gemäss `docs/PILOT.md`.
- AJ-21/22 (Kompetenzkatalog, Abdeckung) – kann auf den Leistungszielen aus ADR 0014 aufbauen.
## Active Plans:
- `docs/SPEC.md` (v1.40), `docs/PLAN-WINDOWS-INTEGRATION.md`, `docs/BACKLOG.md`, `docs/adr/0015-weblink-vorschauen.md`
