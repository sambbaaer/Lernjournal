# Lernjournal

Offlinefähige Windows-Desktop-App für Lernende Medientechnolog*innen EFZ zum Führen der obligatorischen Lerndokumentation (BiVo Art. 12) und zur Vorbereitung auf das Qualifikationsverfahren. **Ein Arbeitsjournal ist ein eigenständiges Dokument; alle Journale bilden über Kategorien, Tags, Links und Volltextsuche ein persönliches Fachbuch.**

**Status:** Phase 0, Grundgerüst (AJ-01) und Office-ähnliche Oberfläche (AJ-02), Datenbank (AJ-04) und Projekte mit Einrichtungsassistent (AJ-03) Journalverwaltung (AJ-05), Texteditor (AJ-06), Bilder mit Legenden (AJ-07) und absturzsicheres Speichern (AJ-08) sowie Kategorien und Schlagwörter (AJ-09), Journal-Verknüpfungen (AJ-10), das Fachbuch mit Volltextsuche (AJ-11) der Word-Export einzelner Journale (AJ-12) und mehrerer Journale in einem Dokument mit Titelseite und Inhaltsverzeichnis (AJ-13) sowie die geprüfte Projektübergabe als `.ajournal`-Datei für den Umzug auf einen anderen Computer (AJ-14) automatische Sicherungen mit Wiederherstellung und Erinnerung an eine Kopie ausserhalb des Computers (AJ-15) sowie die Paketierung für Windows mit Offline-Selbsttest (AJ-16) und die Verteilung über den Microsoft Store als MSIX plus portable EXE (AJ-16b) fertig. Die P0-Abnahme (AJ-17) ist im automatisierten Teil bestanden ([docs/ABNAHME.md](docs/ABNAHME.md)); offen sind manuelle Prüfungen und der Pilot mit Lernenden ([docs/PILOT.md](docs/PILOT.md)). Start: siehe [docs/ENTWICKLUNG.md](docs/ENTWICKLUNG.md). **Produktname:** Lernjournal, neutrale Marke.

**Testversion 0.5.3** bringt die persönliche Begrüssung in Georgia zurück. Bei «Standard» und «Lebendig» sitzt Dot direkt neben der Anrede. Solange Dot spricht, ersetzt die Sprechblase die Einstiegsfrage. «Einstellungen → Dot → Ausprobieren → Rosette» zeigt die überarbeitete Bewegung. Word- und PDF-Schriften bleiben unverändert.

**Version 0.5.2** unterstützt Fenster ab 500 × 480 logischen Pixeln. Im Editor findest du beim Rechtsklick «Verknüpfen» und «Einfügen». Die Journalliste zeigt zuerst 100 Treffer und durchsucht beim Filtern alle Einträge. Word und PDF behalten ihre bisherigen Schriften. [Neuerungen und Prüfschritte](docs/store/0.5.2.md)

## Installation und Build
- **Für Lernende:** Lernjournal lässt sich ohne Adminrechte aus dem **Microsoft Store** installieren. Ist der Store gesperrt: `Lernjournal-Portable-<Version>.exe` ohne Installation. Der NSIS-Installer `Lernjournal-Setup-<Version>.exe` bleibt als Testinstaller bzw. für die Schul-IT. Daten liegen im selbst gewählten Projektordner; Deinstallieren löscht ihn nie. Windows 10/11, x64.
- **Für Schul-IT und Lehrbetriebe:** [docs/IT-MERKBLATT.md](docs/IT-MERKBLATT.md) (Speicherorte, optionale Weblink-Vorschauen, Signaturstatus, Freigabe auf verwalteten Geräten).
- **Build:** `npm ci`, dann unter Windows `npm run dist:win` (alle drei Ziele zum Testen) bzw. `npm run dist:store` (Store-Paket) und `npm run dist:exe` (portable + Testinstaller) → `dist/`. Store-Identität, Code-Signing, Prüfung und Selbsttest: [docs/ENTWICKLUNG.md](docs/ENTWICKLUNG.md#paketierung-release-und-code-signing-aj-16-aj-16b). Die Windows-CI baut alle drei bei jedem Push, installiert das MSIX mit Testzertifikat und legt die Pakete als Artefakte ab.

## Fixe Entscheidungen

- Die Startseite spricht Lernende mit Vornamen an und zeigt einen Schreibimpuls, den letzten Entwurf und die Einträge der letzten zwölf Monate anhand der Arbeitsdaten. Die freiwillige Erinnerung lässt sich dort direkt einstellen.
- Die Lieblingsfarbe aus dem Einrichtungsassistenten lässt sich unter «Einstellungen → Allgemein» als Akzentfarbe ändern. Dort stehen 22 Bildschirmannäherungen mit Pantone-C-Referenzen zur Wahl. Standard ist der vom Logo abgeleitete Akzent «PMS 7609 C».
- Electron, React, TypeScript, Tiptap, SQLite (`node:sqlite`), Tailwind CSS, `docx`, electron-builder.
- Verteilung über den Microsoft Store (MSIX) und als portable EXE, NSIS-Installer als Testinstaller; offline-first, ohne Konto, Server oder KI.
- Vier Journalvorlagen mit frei editierbarem Rich Text. «Neues Journal» und Strg+N legen einen Lernbericht an. Im Menüband «Vorlagen» stehen zusätzlich ein freier Eintrag, Maschinenwerte und ein Arbeitsablauf bereit.
- Über «Abschnitt hinzufügen» lassen sich leere Abschnitte oder ganze Vorlagen an einen bestehenden Eintrag anhängen. Direkt daneben bietet der «Einfügen»-Knopf (sowie das Menüband und das Rechtsklick-Kontextmenü) schnelles Einfügen aus der Zwischenablage, «Nur Text übernehmen», Bilder, Tabellen und Print-Fachsymbole (`ΔE`, `µm`, `°C`, `±`, `×`, `g/m²` sowie `Win+.`). Überschriften und Reihenfolge sind frei änderbar. Datum, Lernort und Status stehen kompakt am Titel. Weitere Felder lassen sich unter «Journaldetails» öffnen.
- **Rechtsklick** zeigt neben den vertrauten Word-Befehlen (Rechtschreibvorschläge, Zwischenablage, Format, Tabelle) die Lernjournal-Funktionen in der Akzentfarbe: markierten Begriff im Fachbuch suchen oder als Schlagwort übernehmen, mit einem Journal verlinken, Zeichnung/Druck-Schema und Print-Fachsymbole einfügen sowie «Dieses Journal» (QV-Vormerkung, Abgeschlossen, Sammlung, PDF/Word, Vorlage). In Journal- und Trefferlisten öffnet der Rechtsklick ein Journal-Menü. Bedienbar auch mit Umschalt+F10.
- «Gespeichert» in der Statusleiste zeigt den bestätigten Speicherstand an und öffnet die Liste der Projektsicherungen zur Wiederherstellung. Daneben steht ein Word-typischer Dokument-Zoom (`80–150 %`, `Strg+Mausrad`, `Strg++`/`Strg+-`/`Strg+0`).
- Optionale, konfigurierbare Windows-11-Erinnerung (Opt-in im Einrichtungsassistenten und in den Einstellungen, Standard 30 Tage) mit «Neues Journal» und «Später» in der installierten App.
- Freihandzeichnen mit Stift und Radierer, Vollbild für Zeichnungen und Fotobeschriftungen (`F11`).
- In der Schreibzeit bleibt das Menüband für Text, Fotos, Zeichnungen und Tabellen verfügbar. Die Seitennavigation im Journal und Erinnerungen pausieren. Die Statusleiste zeigt Restzeit und Pausensteuerung. Lokale Hinweise von Dot («Lebendig», «Standard», «Nur Meilensteine» oder «Aus»). Unter «Einstellungen → Dot» zeigt «Lebendig» eine Vorschau der drei Druckfarben.
- Installierte Windows-App mit Sprungliste, Taskleistensteuerung und Importvorschau per Doppelklick auf `.ajournal`. Stand und Geräteprüfung im [Windows-Plan](docs/PLAN-WINDOWS-INTEGRATION.md).
- Lokaler Projektordner; vollständiger portabler `.ajournal`-ZIP-Export.
- Vier Exportkarten führen zu PDF und bearbeitbarem Word für «QV-Abgabe», «Fachbuch», «Eigene Auswahl» und «üK-Arbeit». Die QV-Abgabe übernimmt die vorgemerkten Lernberichte.
- «üK-Arbeiten» für Print mit Titelblatt, Vorlage, Zeichenzähler und freiwilligen Hinweisen. Einzelne Arbeiten lassen sich für den Druck oder die digitale Abgabe exportieren. Sie sind auch im Fachbuch und in der Suche auffindbar.
- Weblinks lassen sich als Vorschaukarte einfügen. Die verfügbare Seitenvorschau wird beim Einfügen abgerufen und mit der ausgeschriebenen Adresse in Journal, Word und PDF gezeigt.
- Zeichen-Bausteine für Bogenoffset, Farbwerk und Bogenlauf. Die Drehrichtung lässt sich je Zylinder und Walze umstellen oder ausblenden.
- Fachspezifische Bausteine unter «Einfügen»: Hinweisboxen «Merke», «Achtung», «Tipp», abhakbare Checklisten, Rechenblock (Gegeben → Formel → Rechnung → Ergebnis) und Störungstabelle (Symptom → Ursache → Massnahme).
- Querverweise mit `[[`: Link auf ein anderes Journal, ein Schlagwort (öffnet das Fachbuch) oder eine Merkstelle.
- Fotos direkt beschriften: Pfeile, Kreise, Nummern und kurze Texte – das Foto bleibt unverändert, im Word- und PDF-Export erscheint die Beschriftung mit.
- Fachbegriffe automatisch (0.4.0): Lernjournal erkennt Print-Fachbegriffe in den eigenen Journalen. Das Fachbuch zeigt dazu Erklärung, verwandte Begriffe, Leistungsziele aus dem Bildungsplan und die Journale; unter jedem Journal stehen «Fachbegriffe in diesem Journal» und «Passt dazu». Offline, abschaltbar in den Einstellungen ([ADR 0014](docs/adr/0014-fachbegriffe-automatisch.md)).
- Neue Journale werden erst zum Entwurf, wenn man etwas ändert; das Speichern-Symbol oben links speichert sofort (`Strg+S`).
- Merkstellen: Wichtige Sätze, Regeln oder Messwerte im Journal markieren und mit einem Fachbegriff versehen. Das Fachbuch zeigt sie als Register A–Z mit Sprung zurück zur Stelle.
- Schnellsuche mit Strg+Umschalt+K über Journale, Schlagwörter, Text und Befehle. Startseite mit Fortschritt (Journale pro Semester, QV-Vormerkungen) ohne doppelte Listen.
- Einstellbares Farbschema mit Hell, Dunkel und Systemeinstellung.
- Optionaler lokaler MCP-Zugang unter «Einstellungen → MCP». Vorhandene Journale suchen, lesen, überarbeiten und verknüpfen. Neue Entwürfe lassen sich separat freigeben. Für Claude Desktop per Erweiterung mit einem Klick eingerichtet. [Was ist MCP und wie richte ich es ein?](docs/MCP.md).
- Eigenständige Windows-Titelleiste mit App-Symbol, nativen Fensterknöpfen und globaler Journalsuche (`Strg+F` oder `Strg+Umschalt+F`). Im Fachbuch führen das Inhaltsverzeichnis zu den Themenkapiteln und das Register A–Z zu Fachbegriffen, Schlagwörtern und Merkstellen. In der Leseansicht lässt sich zwischen den Einträgen blättern.
- Schweizer Hochdeutsch: «…», ss statt ß.

## Für Coding-Agents
1. [AGENTS.md](AGENTS.md) – kurze verbindliche Regeln
2. [docs/SPEC.md](docs/SPEC.md) – Architektur, UX, Daten, Abnahme
3. [docs/BACKLOG.md](docs/BACKLOG.md) – priorisierte Tickets
4. [docs/QUELLEN.md](docs/QUELLEN.md) – offizielle Grundlagen (BiVo, Bildungsplan, QV) und abgeleitete Anforderungen
5. [docs/ENTWICKLUNG.md](docs/ENTWICKLUNG.md) – Entwicklungsumgebung, Befehle, IPC-Muster
6. [docs/ABNAHME.md](docs/ABNAHME.md) – P0-Abnahme mit Nachweisen und manueller Checkliste, [docs/PILOT.md](docs/PILOT.md) – Pilot mit Lernenden
7. [docs/adr/](docs/adr/) – Architekturentscheide, [spikes/](spikes/) – Phase-0-Prototypen

MVP vollständig, wenn ein Lernender offline ein Projekt erstellen, Journale schreiben, Bilder einfügen, automatisch speichern, verknüpfen, durchsuchen, als Einzel-/Sammel-DOCX ausgeben und komplett sichern/wiederherstellen kann.
