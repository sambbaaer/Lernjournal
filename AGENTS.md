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

## Current Focus: Windows-Fokus im Store-Paket (AJ-67)
## Status: Entwicklungsstand SPEC v1.35, Datenformat 10. LAF-Freigabe erhalten und unter der installierten Paketidentität geprüft. Native CI und Geräteabnahme des neuen MSIX offen.
## Last Actions:
- AJ-67 am 14.12.2026 unter der Store-Identität geprüft. `npm run store:focus` prüft die Build-Konfiguration. Lokale Freigabe über Windows-DPAPI ausserhalb des Repositorys. Keine Zugangsdaten in Quellcode, Logs oder Screenshots übernehmen.
- AJ-70–AJ-72 behalten ausstehende Speicherversuche nach dem Ansichtswechsel, verbessern die Tastaturführung während der Schreibzeit und berücksichtigen die verfügbaren Windows-Funktionen und Dots Ruhephasen.
- AJ-69 ergänzt «Lebendig» mit CMY-Bewegung und der lokalen Erstabfrage auch bei Bestandsprofilen. Das bisherige «Immer» heisst «Standard» und behält den Schlüssel `immer`.
- AJ-56–AJ-68 mit ADR 0017–0019, Windows-Modul nur für Store-Installationen. Keine LAF-Daten im Repository.
- AJ-35–AJ-39 (BACKLOG «Update 0.4.0»), SPEC v1.27, ADR 0014 (Fachbegriffe: `src/shared/fachwissen/`, `src/main/fachwissen/`, `src/renderer/src/fachwissen/`, Daten `scripts/fachwissen/*.txt` → `generate.mjs`).
- Neues Journal: `pristineJournalId` im Zustand, `journal:discardUntouched`, `purgeUntouched()` beim Öffnen/Schliessen; untouched = nie gespeichert, keine Beziehungen.
- Store-Texte und Screenshots für 0.4.0: `docs/store/`.
- AJ-40–AJ-42 (SPEC v1.28) ergänzen Weblink-Karten (Datenformat 9, ADR 0015), entfernen externe Verweise aus den Fachbegriff-Karten und überarbeiten die Druck-Bausteine samt Drehrichtungen.
- AJ-43–AJ-45 (SPEC v1.29) sperren abgeschlossene Journale für Bearbeitungen, stellen die globale Suche auf Strg+F um und öffnen Journale direkt zum Lesen im Fachbuch.
- 0.4.1 mit Store-Paketversion 0.4.1.0 und unveränderter Store-Identität. `npm run check`, `npm run verify:store` und der portable Selbsttest (Anlegen und Wiederöffnen) bestanden. Pakete und SHA-256-Prüfsummen liegen unter `dist/`.
## Next Steps:
- Windows-CI mit MSVC und Windows SDK, dann Geräteprüfung gemäss Windows-Plan. Fokus mit dem neu gebauten MSIX beim Starten, Pausieren, Fortsetzen und Stoppen prüfen.
- Store-Paket 0.4.1 in Partner Center einreichen. Text für «Neuerungen in dieser Version» steht in `docs/STORE.md`.
- Sichtprüfung in Word 365, Pilot gemäss `docs/PILOT.md`.
- AJ-21/22 (Kompetenzkatalog, Abdeckung) – kann auf den Leistungszielen aus ADR 0014 aufbauen.
## Active Plans:
- `docs/SPEC.md` (v1.35), `docs/PLAN-WINDOWS-INTEGRATION.md`, `docs/BACKLOG.md`, `docs/adr/0015-weblink-vorschauen.md`
