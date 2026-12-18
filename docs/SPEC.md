# Lernjournal – Spezifikation v1.40

**v1.40** (Testversion 0.5.3, AJ-83 und AJ-84) ergänzt die persönliche Anrede in Georgia kursiv. Die Frage darunter und die Bedienelemente bleiben in Segoe UI Variable. Bei «Standard» und «Lebendig» begrüsst Dot die Lernenden neben dem Vornamen. Vor der Moduswahl ist die Figur dekorativ. Danach ist sie für Tipps und die aktivierten Gesten bedienbar. Auf der Startseite ersetzt Dots Sprechblase die sichtbare Einstiegsfrage. Nach dem Schliessen oder Ablauf des Hinweises wird die Frage wieder sichtbar. «Nur Meilensteine» und «Aus» behalten die Anrede ohne Begrüssungsfigur. Das Datenformat bleibt bei 10. Word- und PDF-Schriften bleiben unverändert.

Bei der Rosette pausiert das CMY-Farbspiel. Die drei gleich grossen Farbkreise berühren sich, drehen sich gemeinsam um 30 Grad um den schwarzen Punkt und kehren zurück. Dot funkelt kurz und endet im stolzen Ausdruck. Bei reduzierter Bewegung erscheint der Endzustand direkt.

**v1.39** (0.5.2, AJ-79 bis AJ-82) richtet die Oberfläche an den [Windows-Gestaltungsrichtlinien](https://learn.microsoft.com/en-us/windows/apps/design/guidelines-overview) und den [Empfehlungen für Windows-Apps](https://github.com/MicrosoftDocs/windows-dev-docs/blob/docs/hub/apps/get-started/best-practices.md) aus. Das Datenformat bleibt bei 10.

- Segoe UI Variable mit Rückfall auf Segoe UI und die Systemschrift. Titelleiste und Standardbefehle 14/20 px, Editor 16 px, kleine Hinweise ab 12 px. Übliche Radien 4 px für Bedienelemente und 8 px für Karten, Dialoge und Menüs. Word- und PDF-Schriften bleiben unverändert.
- Das Editor-Kontextmenü bündelt «Verknüpfen» und «Einfügen». Ausgewählter Text erhält direkte Aktionen für Fachbuch und Schlagwort. Bei wenig Platz behalten Symbolknöpfe ihre zugänglichen Namen.
- Die Journalliste zeigt jeweils 100 weitere Treffer. Filter berücksichtigen immer alle Journale. Die Pfeiltaste nach unten lädt bei Bedarf die nächste Gruppe. Die Zeitmessung läuft nur während aktiver Schreibzeit oder Erholung. Dot prüft zurückgestellte Meilensteine nur bei Bedarf.

**v1.38** bringt die kompakte Bedienung und die Schreibzeit mit vollständigem Menüband (AJ-76–AJ-78, Version 0.5.1). Das Datenformat bleibt bei 10.

**v1.37** ergänzt die Rückmeldung von Windows-Fokus an die Schreibzeit (AJ-75). Datenformat 10 bleibt unverändert.

**v1.36** ordnet die Einstellungen neu und behebt Fehler bei Dot (AJ-73, AJ-74). Keine Änderung am Datenformat 10.

**v1.35** ergänzt den lokalen Store-Build für die erteilte Windows-Fokus-Freigabe (AJ-67). Keine Änderung am Datenformat 10.

**v1.34** sichert ausstehende Änderungen nach einem Ansichtswechsel und verbessert Schreibzeit, Erinnerungen und Dot (AJ-70 bis AJ-72). Das Projektformat bleibt bei 10.

**v1.33** ergänzt «Lebendig» und die einmalige Dot-Auswahl für neue und bestehende Profile (AJ-69). Das Projektformat bleibt bei 10.

**v1.32** ergänzt Windows-Integration, Dot und Schreibzeit (AJ-56 bis AJ-68). Das Projektformat bleibt bei 10.

## Windows-Integration, Dot und Schreibzeit

- Bei verfügbarer Freigabe lässt sich «Windows-Fokus mitstarten» im Startdialog für eine Schreibzeit wählen. Die Voreinstellung unter «Allgemein» bleibt erhalten. Windows kann seinen eigenen Timer anzeigen. Die Anzeige lässt sich unter «Einstellungen → System → Fokus» ausschalten.
- Nur bei einer selbst gestarteten Fokussitzung pausiert die Schreibzeit, wenn Windows den Fokus vorzeitig als ausgeschaltet meldet. «Pause» in Lernjournal beendet die eigene Sitzung. «Weiter» versucht, für die Restzeit eine neue Sitzung zu starten. Eine andere Windows-Sitzung bleibt unberührt und setzt die Schreibzeit nie fort. Die Statusleiste kennzeichnet eine separate Schreibzeit bei fehlgeschlagenem Fokusstart. Interne Pausen der Uhr-App sind keine verlässlich erkennbaren Fokuswechsel.

- Zeichenfläche und Bildbeschriftung bieten Vollbild per Knopf und F11. Esc kehrt zum Dialog zurück. Schliessen stellt den Fensterzustand wieder her. Freihand nutzt Zwischenpunkte, unterdrückt Berührungen bei erkanntem Stift und löscht mit dem Radiererende getroffene Striche als einen rückgängig machbaren Schritt. Die gespeicherten Koordinaten bleiben gleich.
- Installierte Varianten bieten «Neues Journal» und «Im Fachbuch suchen» in der Sprungliste. Die Journal-Erinnerung hat Vorrang vor der Übergabemarkierung. «Später» in der Windows-Benachrichtigung verschiebt um 1 Stunde, 4 Stunden oder 1 Tag. «Nicht jetzt» in der App gilt für sieben Tage. Die optionale Store-Erinnerung bei geschlossener App verwendet den nächsten passenden Zeitpunkt Montag bis Freitag, voreingestellt 17:00 Uhr Ortszeit. Sie gilt für das zuletzt geöffnete Projekt. Die Uhrzeit erscheint nur mit verfügbarer Windows-Erweiterung. In anderen Varianten weist Lernjournal auf die Erinnerung bei geöffneter App hin.
- Dot begleitet die Startansicht und reagiert auf Ereignisse, etwa abgeschlossene Lernberichte. Auf der Startseite fragt Dot einmalig unter dem Schreibimpuls nach der gewünschten Häufigkeit. Bei wenig Platz lässt sich die Auswahl über den aktuellen Modus aufklappen. Die Auswahl ist auch bei bestehenden Profilen unabhängig von der Versionsnummer sichtbar. Der bisherige Modus ist vorausgewählt. Schliessen bestätigt diesen Wert, auch «Aus». Unter «Einstellungen → Dot» lässt sich die Wahl samt Live-Vorschau, Test-Aktionen und allen Feineinstellungen jederzeit und unabhängig vom Grundmodus anpassen (Grösse, CMY-Farbspiel `Aus`/`Dezent`/`Deutlich`, sanftes Ein-/Ausblenden bei Ansichtswechseln, Blinzeln, lebendige Gesichtszüge, Einschlafzeit bei Leerlauf, Schreib-Peek, Klick-Aktion, Übersichtsbegleitung, Hinweislimit, Sprechblasen-Dauer und einzelne Auslöser). Es gibt die Grundmodi «Lebendig», «Standard» (bisher «Immer»), «Nur Meilensteine» und «Aus». Meilensteine sind 1, 6 und die persönliche QV-Mindestzahl. Bei «Lebendig» zeigt Dot dezente Druckfarben und spielt im Leerlauf mit Gesichtszügen (Blinzeln, Doppelblinzeln, Umschauen, Zwinkern, Gähnen, Einschlafen). Bei reduzierter Bewegung ruht die Figur. Beim Schreiben im Journal zieht sich Dot standardmässig als leicht angeschnittener Kreis an den unteren Rand zurück (Schreib-Peek); ein Klick holt ihn hervor und nennt die aktuelle Zeichen- und Wortanzahl und/oder einen Tipp. Bei Lesen, Fehlern, modalen Dialogen und im Export bleibt Dot verborgen; bei Ansichtswechseln blendet er sanft aus. Die Schreibzeit hat eigene Rückmeldungen. Leere Suchergebnisse respektieren die Ruhephasen. Ein Tagesbegriff zählt erst nach der Anzeige, alte Hinweise entfallen beim Projektwechsel. Ausserhalb des Journals werden keine Inhalte gespeichert.
- «Start → Schreibzeit» im Entwurf bietet 25 oder 45 Minuten sowie eine eigene Dauer von 1 bis 240 Minuten. Statusleiste und Windows-Vorschau bieten Pause, Fortsetzen, fünf Minuten zusätzlich und Stopp. Die Gesamtdauer bleibt auch beim Verlängern auf acht Stunden begrenzt. Im Journal blendet die Schreibzeit nur die Seitennavigation aus. Alle Werkzeuge im Menüband bleiben verfügbar. Der Startdialog erklärt «Einfügen». Erinnerungen pausieren und ein zweiter Startknopf entfällt während der Sitzung. F6 und Umschalt+F6 wechseln zwischen den sichtbaren Bereichen. Der Hauptprozess hält den Timer im Speicher. Nach Ablauf sind fünf Minuten Pause, weitere zehn Minuten oder «Fertig» möglich. Für Windows-Fokus prüft das installierte Store-Paket die Microsoft-Freigabe und die Geräteunterstützung. Die Freigabe wird nur dem nativen Store-Build übergeben. Ohne Zugriff führt ein Knopf zu den Systemeinstellungen.
- Die installierte App öffnet lokale Übergabedateien auch aus dem Explorer. Die Vorschau bleibt vor jedem Import obligatorisch. Details in [ADR 0017](adr/0017-startaktionen.md), [ADR 0018](adr/0018-windows-modul.md) und [ADR 0019](adr/0019-archiv-zuordnung.md).


**v1.31** nutzt die verfügbare Arbeitsfläche für Start, Übersichten und Editor besser. Das Fachbuch erhält ein Inhaltsverzeichnis, ein A–Z-Register und eine Lesefolge innerhalb des gewählten Kapitels. Vier Karten öffnen die Exportdialoge für QV-Abgabe, Fachbuch, eigene Auswahl und üK-Arbeiten.

**v1.30** ergänzt üK-Arbeiten für die Fachrichtung Print und die Exportbereiche «QV-Abgabe», «Fachbuch» und «Eigene Auswahl». Projekte wechseln auf Datenformat 10. [ADR 0016](adr/0016-uek-arbeiten.md)

**v1.29 (0.4.1)** macht abgeschlossene Journale schreibgeschützt. «Wieder als Entwurf» gibt die Bearbeitung frei. QV-Vormerkung und Export bleiben verfügbar. Das Fachbuch führt abgeschlossene Journale zuerst und öffnet Journale im eigenen Lesebereich. «Strg+F» fokussiert die projektweite Suche. Der Speichern-Knopf bestätigt den gespeicherten Stand kurz mit einem Haken, und das Einfüge-Menü am Journalende klappt nach oben auf.

**v1.28 (0.4.1)** ergänzt abwählbare Weblink-Vorschauen für Journal, Word und PDF (Datenformat 9), entfernt externe Verweise aus den Fachbegriff-Karten und erneuert die Druck-Schemas für Bogenoffset, Farbwerk und Bogenlauf. Die Drehrichtung lässt sich für jeden Zylinder per Auswahl oder Umkehr-Knopf ändern. [ADR 0015](adr/0015-weblink-vorschauen.md)

**v1.27 (0.4.0)** räumt die Startseite auf (kein Such- und Filterbalken im Menüband, die Suche liegt in der Titelleiste), speichert ein neues Journal erst als Entwurf, wenn etwas daran geändert wurde, ordnet die Aktionen im Journalkopf in einer linksbündigen Zeile, ergänzt ein Speichern-Symbol oben links in der Titelleiste und erkennt Fachbegriffe automatisch: Das Fachbuch erhält das Verzeichnis «Fachbegriffe» mit Erklärung, verwandten Begriffen, Leistungszielen des Bildungsplans und passenden Journalen ([ADR 0014](adr/0014-fachbegriffe-automatisch.md)).

**v1.26** führt die veröffentlichte Version 0.2.0 (Update 1, siehe unten) mit den Neuerungen von 0.3.0 zusammen: Alle Bausteine aus 0.2.0 (Hinweisbox, Checkliste, Rechenblock, Querverweise, Merkstellen, Bildbeschriftung) und aus 0.3.0 (Zeichnungen, eigene Vorlagen) stehen im selben Editor; Projekte aus 0.1.x, 0.2.0 und den 0.3.0-Testversionen öffnen sich und werden auf Datenformat 8 gebracht. Strg+K setzt den Fokus in die Journalsuche der Titelleiste; die Schnellsuche (Befehlspalette) liegt neu auf Strg+Umschalt+K.

**v1.25** leitet die Grundtöne der Oberfläche (Flächen, Rahmen, Schrift) aus dem Farbton der Akzentfarbe ab statt aus festem Beige/Braun; die Titelleiste zeigt im hellen Modus die Akzentfarbe selbst (bei hellen Tönen wie Gelb oder Orange mit dunkler Schrift). Datenformat 7 bleibt die mit 0.2.0 ausgelieferte Version («Neue Editor-Bausteine»), eigene Vorlagen sind Datenformat 8 und ergänzen nur Fehlendes; Projekte mit Inhalten, die das Programm nicht kennt, werden vor jedem Umbau abgewiesen statt beim Bearbeiten Inhalte zu verlieren.

**v1.24** färbt die Titelleiste samt Windows-Fensterknöpfen in einer aus der Akzentfarbe berechneten dunklen Fläche (hell und dunkel, WCAG AA; im Kontrastdesign Systemfarben).

**v1.23** ersetzt das generische Rechtsklick-Menü durch ein kontextabhängiges Menü mit den Lernjournal-Funktionen (Rechtschreibvorschläge, Journal-Links, Fachbuch-Suche und Schlagwort aus der Markierung, Druck-Schemas, Print-Fachsymbole, Tabelle, Journal-Befehle, Journal-Menü in Listen).

**v1.22** ergänzt eigene Journalvorlagen mit Standardvorlage und Vorschlag, Zeichnungen und Druck-Schemas im Editor sowie einen gemeinsamen Farbfächer mit 22 Akzentfarben für Assistent und Einstellungen ([ADR 0013](adr/0013-eigene-vorlagen-und-zeichnungen.md)).

**v1.21** beschriftet die Akzentfarben in den Einstellungen mit Pantone-C-Referenzen im Format «PMS 286 C» und ergänzt vier weitere Akzente.

**v1.20** ergänzt Salbeigrün, Petrol, Lavendel und Himbeerrot als Akzentfarben.

**v1.19** macht «Als abgeschlossen markieren» zur beschrifteten Hauptaktion im Kopf eines Entwurfs. Der Status ist über «Wieder als Entwurf» umkehrbar.

**v1.18** verdichtet den Startbereich, wechselt zum Monatsüberblick und ergänzt die freiwillige Wahl einer Akzentfarbe im Setup.

**v1.17** gestaltet die Startansicht für regelmässiges Journalschreiben und zeigt erkannte synchronisierte Ordner als Hinweis am Speicherort.

**v1.16 (0.3.0-Linie)** überarbeitet die Arbeitsoberfläche mit warmen Papierfarben und graphitfarbenem Dunkelmodus. Die projektweite Journalsuche liegt in der Windows-Titelleiste.

**0.2.0 (dort v1.16)** ergänzt das erste Update nach der Store-Veröffentlichung: Startseite ohne Doppelungen mit Fortschritt, Menüband mit Suche und Filtern ausserhalb des Editors, Schnellsuche (heute Strg+Umschalt+K), fachspezifische Bausteine (Hinweisbox, Checkliste, Rechenblock, Störungstabelle), Querverweise «[[…]]», Bild-Schnellbeschriftung und Merkstellen im Fachbuch (Datenformat v7). [ADR 0012](adr/0012-bausteine-merkstellen-bildbeschriftung.md)

**v1.15** ergänzt den optionalen lokalen MCP-Zugang mit Überarbeitungs- und Verknüpfungsvorschlägen. [ADR 0011](adr/0011-lokaler-mcp-zugang.md)

**v1.14** ergänzt Einzel- und Sammel-PDF, QV-Vormerkungen (Schema v6) und ein einstellbares Farbschema. [ADR 0010](adr/0010-pdf-qv-und-farbschema.md)

**v1.13** ergänzt frei gestaltbare Journalabschnitte (Schema v5), einen kompakten Journalkopf und den Zwischenablage-Befehl im Menüband. [ADR 0009](adr/0009-freie-abschnitte-und-journalkopf.md)

**v1.12** ergänzt vier Journalvorlagen (Schema v4) und die Windows-Titelleiste mit eigenen Symbolen. [ADR 0008](adr/0008-journalvorlagen-und-titelleiste.md)

Stand: 2026-11-24 (v1.0 → v1.1: Abgleich mit offiziellen Vorgaben, siehe [QUELLEN.md](QUELLEN.md); v1.2: geklärte Fragen eingearbeitet – Fokus Print, PDF für PkOrg, inoffizielles Hilfsmittel; v1.3: Semesterbesprechung nach P2, Katalog nur Bildungsplan 2018; v1.4: Phase 0 abgeschlossen – Original-Quellen gegengelesen, ADR 0001/0002; v1.5: Suche mit Trigramm-Tokenizer für Wortteile, ADR 0004; v1.6: Einzel-DOCX umgesetzt – WebP wird beim Export zu PNG, Journal-Link im Einzel-DOCX mit Hinweis auf den Titel; v1.7: Sammel-DOCX umgesetzt – Titelseite festgelegt, Inhaltsverzeichnis nur über die Journaltitel; v1.8: `.ajournal` umgesetzt – Aufbau, Grenzen und Prüfungen festgelegt, ADR 0005; v1.9: Sicherungen umgesetzt – ZIP je Stand mit gemeinsamem Bildvorrat, Zeitpunkte, Wiederherstellung als neues Lernjournal oder durch Ersetzen mit Sicherheitskopie, Erinnerung mit «Später erinnern», Schema v3, ADR 0006; v1.10: Paketierung umgesetzt – Installer pro Benutzer mit einem Klick, portable EXE, nur x64, keine Dateizuordnung, Signing über Umgebungsvariablen, Selbsttest der gepackten App mit Netzwerkprotokoll, Wörterbuch-Download der Rechtschreibprüfung und Proxy-Suche unterbunden, IT-Merkblatt, ADR 0007; v1.11: P0-Abnahme automatisiert – Nachweise in ABNAHME.md, Pilot in PILOT.md; Strg+N zeigt bis zum Anlegen einen Platzhalter mit Titelfeld; «Gespeichert» nur, wenn nichts mehr aussteht; v1.12: Verteilung über den Microsoft Store (MSIX) und als portable EXE, NSIS-Installer als Testinstaller, ADR 0008). **MUSS=P0, SOLL=P1, SPÄTER=P2.** Verweise `R-xx` zeigen auf abgeleitete Anforderungen in QUELLEN.md.

## Ziel und Scope
Einzelplatz-Windows-App für Lerndokumentation über die vier Lehrjahre. Ein Lernbericht entspricht einem Eintrag der **Lerndokumentation nach BiVo Art. 12** (R-01). üK-Arbeiten sind ein eigener Dokumenttyp für Print (R-17). Das Fachbuch zeigt beide Typen mit Kategorien, Tags, Links und Suche. Die Inhalte werden einmal erfasst und offline gespeichert. Statusangaben sind Selbstauskünfte. Lernjournal ist ein **inoffizielles Hilfsmittel** (R-14). **Fachlicher Fokus: Fachrichtung Print**; Printmediatechnik und Siebdruck werden unterstützt, aber nicht priorisiert.

### Leitprinzip: Einfachheit vor Vollständigkeit
Die App soll Lernenden das Führen des Journals **erleichtern**, nicht zusätzliche Pflichten schaffen. Darum: sinnvolle Standardwerte (Fachrichtung Print, Lernort Betrieb, Arbeitsdatum heute), alle Zuordnungen (Kategorien, Tags, Kompetenzen) freiwillig, kein Feld blockiert das Speichern, ein neues Journal ist mit einem Klick und einem Titel angelegt. Jede neue Funktion muss diesen Grundsatz bestehen.

### Warum die App (offizieller Nutzen)
1. **Pflicht erfüllen:** Lerndokumentation laufend führen, mind. einmal pro Semester mit der Berufsbildnerin/dem Berufsbildner besprechen und unterzeichnen lassen.
2. **QV vorbereiten:** Für die IPA werden **mindestens 12 Lernberichte** zusammen mit der Aufgabenstellung, also **vor** der IPA, als **PDF in PkOrg** eingereicht. Sie sollen einen Bezug zur IPA haben und sind Grundlage für das Fachgespräch. Während der IPA darf die Lerndokumentation als Hilfsmittel verwendet werden (BiVo Art. 18; QUELLEN 2.3).
3. **Fachbuch:** Über vier Jahre entsteht ein persönliches, durchsuchbares Nachschlagewerk.

### Zielgruppen
- **Lernende** (primär, 15–20 J.): schreiben, ordnen, exportieren. Oft wenig Erfahrung mit Dateiablage → einfache, verzeihende Bedienung.
- **Berufsbildende** (sekundär, ohne eigenen Zugang): erhalten DOCX/PDF zur Besprechung.
- **Lehrpersonen/üK-Leitende** (tertiär): sehen Exporte; keine Klassenverwaltung.

### Prioritäten
**P0:** Journal erstellen/bearbeiten/duplizieren/archivieren/löschen; strukturierter Editor mit Bildern; Entwurf/Abgeschlossen; Lernort (R-03); Fachrichtung im Profil (R-04); Vorschlag-Kategorien a–g (R-05); Themen, Tags, Links, Volltextsuche; Word-Einzel-/Sammelexport mit Exporthinweis (R-10); Autosave, Projektimport/-export, Backup/Restore; Verteilung über den Microsoft Store (MSIX) + portable EXE (NSIS-Installer als Testinstaller).
**P1:** PDF-Export (erstes P1-Ticket, Voraussetzung für die QV-Mappe); QV-Mappe als PDF für PkOrg (R-08); Kompetenzkatalog und Abdeckungsübersicht (R-09); weitere Vorlagen; Qualitätshinweise; konfigurierbare Word-Layouts.
**P2:** Semesterbesprechung mit Visumsblatt und Snapshot (R-06, R-07), Berufsbildner-Feedback in der App, KI-Reflexion, Cloud-Sync, eigenständige Wissensseiten, frei importierbare DOCX-Templates, weitere Berufe (z. B. Polygraf EFZ) über Katalog, macOS-Build.

### Nicht-Ziele
Bildungsbericht (R-12), Notenberechnung, Prüfungsbewertung, Klassen- und Benutzerverwaltung, Mehrbenutzerbetrieb, Synchronisation mit Word-Dateien, digitale Signaturen mit Rechtswirkung.

## Begriffe
| App-Begriff | Bedeutung | Offizieller Bezug |
|---|---|---|
| Lernbericht | ein Journal mit Auftrag/Durchführung/Reflexion als Standard | «Lernbericht» als Teil der «Lerndokumentation» (BiVo Art. 12, Leitfaden dpsuisse) |
| üK-Arbeit | ein Journal eigener Art mit Titelblatt, Platz und Abgabestatus | Leitfaden für die üK-Notengebung, Fachrichtung Print (Q11) |
| – | nicht Teil der App | «Arbeitsjournal» der IPA (tägliches Vorgehen während der Prüfung) |
| Fachbuch | Sicht über alle Journale | Nachschlagewerk (SDBB) |
| Kategorie | Ordnungsbegriff, Vorschlag = Handlungskompetenzbereich a–g | Bildungsplan |
| QV-Mappe | Auswahl für die IPA-Einreichung | Ausführungsbestimmungen QV |

## Navigation
1. **Start:** «Zuletzt bearbeitet» (5) und «Weitere offene Entwürfe» – jedes Journal nur einmal. Rechts «Fortschritt»: Anzahl Journale, Entwürfe, Abgeschlossene, QV-Vormerkungen gegenüber der konfigurierbaren Mindestzahl und Journale pro Lehrjahr und Semester (aus Lehrbeginn und Arbeitsdatum; manuell gesetztes Lehrjahr ohne Semester). Abgedeckte Kompetenzen folgen mit dem Kompetenzkatalog (AJ-21/22).
2. **Journale:** Liste, Sortierung, Filter (Status, Lehrjahr, Lernort, Kategorie, Tag), Bearbeiten und Organisation. Der Filter ist derselbe wie im Menüband (zentraler Zustand).
3. **üK-Arbeiten:** Plätze, Abgabestatus, Zeichenzählung, Lesen und Einzelexport.
4. **Fachbuch:** Das Inhaltsverzeichnis öffnet Themenkapitel, «üK-Arbeiten» und «Alle Journale». Das Register A–Z führt zu Fachbegriffen, Schlagwörtern und Merkstellen. Die Volltextsuche kann auf ein Kapitel eingegrenzt werden. Abgeschlossene Journale stehen vor Entwürfen. Archivierte Journale lassen sich einbeziehen. Die Leseansicht zeigt das Original mit Abschnitten, Bildern und Zeichnungen. Sie bietet Sprünge zu Abschnitten sowie den vorherigen und nächsten Eintrag des gewählten Kapitels oder der Trefferliste. Merkstellen führen direkt zur Markierung. «Zur Übersicht» kehrt zum gewählten Kapitel, Register oder Suchergebnis zurück.
5. **Export:** Die Karten «QV-Abgabe», «Fachbuch», «Eigene Auswahl» und «üK-Arbeit» starten jeweils einen Dialog für den Inhalt und das Dateiformat. Die eigene Auswahl bietet einen Einzel- und einen Sammelexport. Der üK-Dialog bietet «Druck» und «Digital (anonym)». Nach der Wahl von PDF oder Word folgen der gemeinsame Hinweis vor dem Weitergeben und der Speichern-Dialog.
6. **Einstellungen:** Gegliedert in die Bereiche «Allgemein» (Darstellung, Lernen & Schreiben, Erinnerungen, Foto-Eingang), «Projekt & Daten» (Profil, Kategorien/Schlagwörter, Sicherungen, Suchindex, Speicherort), «üK-Arbeiten», «Vorlagen», «Dot» (Modus, Ausprobieren und eingeklappte Feineinstellungen) und «MCP». Auf breiten Fenstern stehen die Bereiche links und bleiben beim Scrollen sichtbar, bei mittlerer Breite als Reihe oben und bei wenig Platz als Auswahlliste. Eigene Feineinstellungen von Dot bleiben bei «Aus» erhalten; ein anderer Modus lädt seine Vorgaben.

## Journal
Minimale Metadaten: UUID, Titel, Arbeitsdatum, Status, Lernort (`betrieb|uek|schule`, Standard `betrieb`), Erstell-/Änderungszeit. Profil: Name, Fachrichtung (`print|printmediatechnik|siebdruck`, Standard `print`), optional Lehrbetrieb, Lehrbeginn.

**Lehrjahr/Semester:** aus Lehrbeginn und Arbeitsdatum abgeleitet: Lehrjahr = volle Jahre seit Lehrbeginn + 1 (begrenzt auf 1–4), Semester = 1 in den ersten 6 Monaten des Lehrjahres, sonst 2. Pro Journal manuell überschreibbar (`school_year_override`). Ohne Lehrbeginn: keine Ableitung, Feld leer.

Mehrere Kategorien und Tags sowie Journal-Links möglich. **Journal-Links (AJ-10)** gibt es in zwei Formen, beide ohne Kopien: die *Verknüpfung* («Verknüpft mit», in beiden Journalen sichtbar und lösbar) und den *Link im Text* (Menüband «Einfügen → Link zu Journal», Strg+Klick öffnet; das Ziel zeigt «Erwähnt in»). Wird ein Journal gelöscht, verschwinden Verknüpfungen und Links darauf; der Text der anderen Journale bleibt. Geführte, aber frei editierbare Abschnitte:
- **Auftrag/Ausgangslage:** Was war die Aufgabe, was das Ziel? Für wen (intern/Kunde, ohne vertrauliche Details)?
- **Durchführung:** Wie und weshalb wurde gearbeitet? Text, nummerierte Schritte, Tabellen, Bilder mit Legenden; Material, Maschinen, Einstellungen, Sicherheit/Umwelt.
- **Reflexion:** Was lief gut, was war schwierig, was mache ich nächstes Mal anders? (Selbstkompetenz «eigenes Denken und Handeln reflektieren», Bildungsplan.)

Hilfetexte statt Pflichtformularen; Hilfetexte als Platzhalter, die beim Export nicht erscheinen. Status `draft|completed|archived`; `completed` ist Selbstauskunft, keine amtliche Freigabe. Automatisch speichern, sichtbarer Status und Fehlermeldung.

**Journalvorlagen:** «Neues Journal» und Strg+N legen direkt einen Lernbericht mit den drei genannten Abschnitten an. «Vorlagen» im Menüband öffnet die Auswahl für ein neues Journal. «Freier Eintrag» hat einen leeren Rich-Text-Bereich. «Maschinenwerte» bietet eine editierbare Kennwerttabelle und Abschnitte für Einsatz und Praxishinweise. «Arbeitsablauf» enthält Vorbereitung, eine nummerierte Liste und eine Ergebniskontrolle. «Abschnitt hinzufügen» hängt einen einzelnen leeren Abschnitt oder eine ganze Vorlage mit allen Abschnitten und Startinhalten unter dem bestehenden Inhalt an. Lernende können Abschnitte umbenennen, verschieben und nach Bestätigung entfernen. Eine Überschrift ist freiwillig. **Eigene Vorlagen** (Schema v8, gehören zum Projekt): In Einstellungen › Vorlagen lassen sich Vorlagen auf Basis einer mitgelieferten zusammenstellen (Abschnitte umbenennen, verschieben, entfernen, hinzufügen), bearbeiten und löschen; «Als Vorlage speichern» im Journalkopf übernimmt den Aufbau eines Journals, auf Wunsch mit Startinhalt (ohne Bilder). Eine mitgelieferte oder eigene Vorlage ist die Standardvorlage für «Neues Journal» und Strg+N. Haben mindestens drei der letzten zwanzig Journale dieselbe Abschnittsfolge, die zu keiner Vorlage passt, schlägt Lernjournal vor, sie als Vorlage zu speichern (abschaltbar je Folge). **Zeichnungen:** «Einfügen › Zeichnung / Druck-Schema» öffnet einen Zeichen-Editor mit Freihand, Linie, Pfeil, Rechteck, Kreis, Text, Zylinder/Walze mit Drehrichtung, Passkreuz und Bausteinen (Offset-Druckwerk, Farbwerk, Passkreuze, CMYK-Farbbalken, Beschnitt und Schneidmarken, Bogenlauf); Rückgängig, Raster, Duplizieren, Ebenen. Zeichnungen bleiben bearbeitbar, haben eine Legende wie Bilder, zählen als Abbildung und werden in PDF als Vektor, in Word als PNG ausgegeben. Abschnitte werden in Schema v5 in ihrer aktuellen Reihenfolge gespeichert, durchsucht und in Einzel- und Sammel-DOCX ausgegeben.

**Qualitätshinweise (P1, nicht blockierend):** z. B. «Reflexion ist leer», «Bild ohne Legende», «kein Arbeitsdatum». Nie als Bewertung formuliert.

## üK-Arbeiten (AJ-46 bis AJ-52)

«üK-Arbeiten» steht zwischen «Journale» und «Fachbuch». Auf der Startseite erscheinen belegte Plätze mit Thema und Abgabetermin. Die Platzübersicht zeigt Umfang, Hinweise und Status. Eine als abgegeben markierte Arbeit ist schreibgeschützt und lässt sich als Entwurf wieder öffnen. Beim Verkleinern der Platzzahl bleiben belegte höhere Plätze sichtbar.

Titelblattdaten werden gemeinsam mit den Journalangaben gespeichert. Der Lernort ist üK. Die Vorlage enthält Vorwort, Zielformulierungen, Hauptteil, Schlussfolgerung, Quellenverzeichnis und Anhang. Alle Abschnitte sind frei bearbeitbar, alle Angaben freiwillig. Das Fachbuch zeigt und durchsucht üK-Arbeiten zusammen mit Lernberichten. Journalliste, Lernbericht-Fortschritt, QV-Vormerkung und Vorlagenvorschlag beziehen sich auf Lernberichte.

Die Statusleiste zählt sichtbaren Text inklusive Überschriften, Tabellen, Listen und Abbildungslegenden. Abschnittsweise lässt sich die Teilnahme an der Zählung umstellen. Der Detaildialog zeigt beide Zählweisen. Platzhalter, Umbrüche, Tabulatoren und automatisch erzeugte Exportteile zählen nicht. Standard ist «mit Leerzeichen». Alle Hinweise bleiben unverbindlich.

Die Einzelexporte «Druck» (standardmässig PDF) und «Digital (anonym)» (standardmässig DOCX) bieten jeweils beide Formate. Titelblatt, Inhaltsverzeichnis, Seitenzahlen und beide Erklärungen mit Unterschriftslinien werden erzeugt. Die Druckfassung ergänzt den Profilnamen, die digitale Fassung lässt ihn in den erzeugten Angaben weg und entfernt erkennbare Wiederholungen des vollständigen Profilnamens im Text. Namen anderer Personen sowie Inhalte in Bildern prüfen Lernende vor der digitalen Abgabe. Ein leerer Anhang entfällt. Standardeinstellungen nach Leitfaden und Bedienentscheide stehen in [QUELLEN.md](QUELLEN.md#26-ük-arbeit-fachrichtung-print--q11).

Der Fachbuch-Export ordnet abgeschlossene Lernberichte nach der ersten zugewiesenen Kategorie ein. Darauf folgen «Weitere», «üK-Arbeiten» nach Platz und das verlinkte Register. Entwürfe von Lernberichten und archivierte Einträge lassen sich einbeziehen. Jeder Eintrag steht einmal im Hauptteil. Die QV-Abgabe akzeptiert im Hauptprozess nur aktuell vorgemerkte Lernberichte.

## UI/UX – vertraut wie Microsoft Office

**Wenig Platz und Zoom (0.5.1).** Die Journalliste hält die Befehlszeile beim Auswählen stabil. Auf schmalen Flächen bleiben Titel, Status, Öffnen und QV-Vormerkung sichtbar. Datum, Lernort, Lehrjahr und Kategorien stehen unter dem Titel. «Filter» zeigt die Anzahl aktiver Einschränkungen neben der Titelsuche. Weitere Befehle sind über «Weitere Aktionen» erreichbar. Im Kontrastdesign zeigt die Zeile zusätzlich Haken und Rand, unabhängig vom Tastaturfokus.

Die Statusleiste darf umbrechen. Bei Platzmangel entfallen zuerst die Version und während der Schreibzeit der Projektname. Der üK-Zähler öffnet weiterhin die vollständige Auswertung. Fehler beim Speichern erhalten eine eigene Zeile. Monatsnamen und PMS-Beschriftungen verwenden mindestens 12 logische Pixel bei 100 % Zoom.

Die Übersichten nutzen die Breite des Arbeitsbereichs mit mitwachsenden Seitenrändern. Karten ordnen sich je nach verfügbarem Platz in Spalten an. Auf grossen Fenstern stehen das Inhaltsverzeichnis und das Register des Fachbuchs nebeneinander. Der Editor wächst bis zu einer begrenzten Dokumentbreite. In der Leseansicht bleiben Textzeilen kompakt, während Bilder, Tabellen und Zeichnungen den breiteren Inhaltsbereich nutzen können.
Office als **Interaktionsvorbild**, nicht als Markenkopie. Desktop-Titelleiste, Datei-Menü (Backstage-ähnlich), Ribbon-/Register-ähnliche **kompakte** Werkzeugleiste, linke Navigation, zentrale helle Dokumentfläche, untere Statusleiste. Editor-Register: **Start** (Text/Absatz), **Einfügen** (Bilder/Tabellen/Links), **Journal** (Metadaten/Beziehungen), **Exportieren**. Eigene, frei lizenzierte Symbole (z. B. Lucide/Fluent-UI-Icons nach Lizenzprüfung), keine Microsoft-Logos oder -Assets. Kontextuelle Befehle; keine riesige leere Ribbon-Fläche. Ruhige Typografie, sichtbare Seitenstruktur, klare visuelle Hierarchie. Native Windows-Dateidialoge.

**Menüband ausserhalb des Editors (AJ-25, ab v1.27):** Steht kein Journal offen, zeigt «Start» nur die Registerreihe, ohne zweite Zeile: Die Journalsuche liegt in der Titelleiste, die Filter Status, Lernort und Lehrjahr stehen über der Journalliste. «Kompetenz» folgt mit AJ-21. Das Register «Einfügen» bietet zusätzlich das Aufklapp-Menü «Bausteine» (Merke, Achtung, Tipp, Checkliste, Rechenblock, Störungstabelle – wie «Schnellbausteine» in Word), «Querverweis» und «Merkstelle».

**Menüband immer einzeilig (wie das vereinfachte Menüband in Word/Excel):** Die Befehlszeile bricht nie um. Wird sie zu schmal (Fenster, Skalierung, Schriftgrösse), verlieren die Gruppen von rechts nach links ihre Beschriftungen (Symbol mit Tooltip, Name bleibt für Bildschirmleser); reicht das nicht, wandern ganze Gruppen von rechts in «Weitere Befehle» (…). Aufklapp-Menüs nach WAI-ARIA «Menu Button» (Enter/Pfeil runter öffnet, Pfeiltasten, Esc gibt den Fokus zurück).

**Schnellsuche (AJ-26):** Strg+Umschalt+K öffnet eine Befehlspalette: Journale (Titel, Datum, Kategorien, Schlagwörter), Themen (Kategorien, Schlagwörter → Fachbuch), Volltext über den bestehenden FTS5-Index (ab 3 Zeichen, inkl. Archiv) und Befehle. Ohne Eingabe: zuletzt bearbeitete Journale und alle Befehle.

**Ausstehende Änderungen (v1.34)** bleiben nach dem Verlassen des Editors bis zur Bestätigung durch den Hauptprozess für automatische Wiederholungen, «Erneut versuchen» und Strg+S erreichbar. Öffnen, Anlegen, Duplizieren und Löschen von Journalen sowie der Projektwechsel warten auf erfolgreiches Speichern. Beim Schliessen des Fensters zählt auch ein Fehler aus einer bereits verlassenen Ansicht.

Tastatur: Alt+D (Datei-Menü, Esc schliesst), Ctrl+S (sofort speichern), Ctrl+Klick (Journal-Link im Text öffnen, Schlagwort-Querverweis öffnet das Fachbuch), Ctrl+F oder Ctrl+Shift+F (globale Journalsuche), Ctrl+Shift+K (Schnellsuche), «[[» im Text (Querverweis), Ctrl+N, Ctrl+B/I/U, Ctrl+Z/Y, F6 (zwischen sichtbarem Menüband, Navigation, Dokument und Statusleiste wechseln), Alt (Ribbon-Tastentipps, P1). Sichtbarer Tastaturfokus, Tooltips mit Tastenkürzel, kontrastreiche Zustände (WCAG 2.2 AA, R-13), Windows-Kontrastdesigns respektieren, Klickziele ≥ 24 px, brauchbare Skalierung 100–200 %, Fenster ab 500 × 480 logischen Pixeln. Texte in Schweizer Hochdeutsch («…», ss). Status «Speichert…», «Gespeichert», «Speichern fehlgeschlagen» nur bei zutreffendem Zustand («Gespeichert» verschwindet bei der ersten neuen Änderung). **Speichern-Symbol (v1.27):** Links in der Titelleiste neben dem Programmnamen steht wie in Office ein Speichern-Symbol (Tooltip mit Strg+S). Es speichert sofort (Statusleiste «Gespeichert»); war nichts offen, erscheint «Keine offenen Änderungen – Lernjournal speichert automatisch.». Bei einem neuen, unveränderten Journal: «Noch nichts zu speichern …». **Neues Journal erst nach einer Änderung (v1.27):** Ein mit «Neues Journal», Strg+N oder einer Vorlage angelegtes Journal trägt im Kopf das Kennzeichen «Neu» und erscheint nicht in Listen, Start und Fortschritt. Erst eine Änderung (Titel, Inhalt, Angaben, Kategorien, Schlagwörter, Bild, Verknüpfung) macht es zum Entwurf. Verlässt man es unverändert, wird es verworfen; beim Öffnen und Schliessen des Projekts entfernt der Hauptprozess zusätzlich unveränderte leere Journale (Absturz). Ein Journal gilt nur dann als unverändert, wenn es seit dem Anlegen nie gespeichert wurde und keine Beziehungen hat – Inhalt geht so nie verloren. Strg+N blendet das bisherige Journal sofort aus und zeigt bis zur Antwort des Hauptprozesses einen Platzhalter mit Titelfeld; was dort getippt wird, übernimmt das neue Journal – nie landet eine Eingabe im vorherigen Journal.

**Erster Start (Onboarding):** Hinweis «inoffizielles Hilfsmittel» (R-14), dann 3 Schritte – Projektordner wählen, Profil (Name, Fachrichtung, Lehrbeginn, freiwillige Lieblingsfarbe), Vorschlag-Kategorien übernehmen. Danach Beispieljournal anbieten (abwählbar).

Der Startbildschirm vor dem Öffnen eines Projekts verwendet den warmen Papierton und eigene Motive für Projektanlage, Öffnen und `.ajournal`-Import. Startbildschirm und Titelleiste verwenden dasselbe App-Symbol. Die Navigation verwendet bei schmalen Fenstern Symbole mit zugänglichen Namen und Tooltips.

**Journalkopf (v1.27):** Unter dem Titel stehen zwei Zeilen: zuerst Datum, Lernort und Lehrjahr (bei neuen Journalen mit «Neu»), darunter linksbündig und bei Bedarf umbrechend die Hauptaktion (Abgeschlossen bzw. Wieder als Entwurf), QV-Vormerkung, «Journaldetails» und die bei Platzmangel unter «Weitere Aktionen» zusammengefasste Symbolgruppe «Journal-Aktionen» (Als Vorlage speichern, Duplizieren, Archivieren, Löschen).

**Fachbegriffe automatisch erkennen (v1.27, [ADR 0014](adr/0014-fachbegriffe-automatisch.md)):** Lernjournal kennt ein mitgeliefertes, offline gespeichertes Verzeichnis von Print-Fachbegriffen (Glossar und Dossierbegriffe) mit Kurzerklärung, verwandten Begriffen und zugeordneten Leistungszielen des Bildungsplans. Im Hintergrund werden Titel, Abschnitte und Bildlegenden aller Journale darauf durchsucht (Wortformen, Gross-/Kleinschreibung wie im Deutschen). Gezeigt werden nur Begriffe, die in eigenen Journalen vorkommen – nie das ganze Verzeichnis. Das Fachbuch hat dafür den Bereich «Fachbegriffe» im Register A–Z; ein Begriff zeigt Erklärung, «Siehe auch», Leistungsziele (Kennung, Lernort, K-Stufe, Wortlaut) und die Journale, in denen er vorkommt. Am Ende eines Journals stehen «Fachbegriffe in diesem Journal» und «Passt dazu» (Journale mit gemeinsamen Begriffen). Die Zuordnungen sind Hinweise, keine amtliche Zuordnung, und werden nicht gespeichert. Einstellungen › «Fachbegriffe automatisch erkennen» schaltet die Funktion aus.

**Startansicht bei geöffnetem Projekt:** Auf «Hallo, Lea!» mit dem Vornamen aus dem Profil folgt «Was hast du heute gelernt?». Ohne Vornamen lautet die Anrede «Hallo!». «Neues Journal» legt sofort ein Journal mit der Standardvorlage an und öffnet es mit dem Cursor im leeren Titel; die verwendete Vorlage wird darunter genannt, «Mit Vorlage …» öffnet die Vorlagenauswahl. Während des Anlegens sind beide Knöpfe gesperrt (kein Doppel-Journal); schlägt das Anlegen fehl, bleibt die Startseite offen und eine Meldung nennt den Grund. Der zuletzt bearbeitete Entwurf lässt sich mit «Weiterschreiben» öffnen. Wenn es keinen Entwurf gibt, helfen drei Einstiegsfragen zu Auftrag, Vorgehen und Erkenntnis. Der Monatsüberblick zeigt aktive Journale anhand ihrer Arbeitsdaten in den letzten zwölf Monaten und hebt den laufenden Monat hervor. Die freiwillige Windows-Erinnerung ist von dort erreichbar. Weitere zuletzt bearbeitete Journale erscheinen in einer kompakten Liste.

**Windows-Titelleiste und Fenster:** Die Titelleiste zeigt das Lernjournal-Symbol, bei ausreichend Platz den aktuellen Ansichts- oder Journaltitel und die projektweite Volltextsuche. Electron reserviert den Platz für die nativen Fensterknöpfe (inkl. Windows-11-Snap-Layouts) und konfiguriert unter Windows 11 das Mica-Hintergrundmaterial. Im Windows-Kontrastdesign verwenden Titelleiste und Knöpfe Systemfarben. Fenstergrösse, Position und Maximiert-Zustand werden lokal gemerkt (mit Prüfung auf aktive Bildschirme). Längere Vorgänge (Übergabe, Import, Wiederherstellung) zeigen ihren Fortschritt auch im Windows-Taskleisten-Symbol.

**Globale Journalsuche:** Bei geöffnetem Projekt sucht die Titelleiste aus jeder Hauptansicht inklusive Datei-Menü über den bestehenden Volltextindex (Titel, Text, Bildlegenden, Kategorien und Schlagwörter inklusive archivierter Journale). Das Feld zeigt bis zu sechs Direkttreffer. Pfeiltasten und Enter öffnen einen Treffer, Enter ohne Auswahl oder «Alle Treffer im Fachbuch» zeigt die vollständige Trefferliste mit Themen-, Schlagwort- und Archivfilter. Esc schliesst die Vorschau und gibt den Fokus zurück. Vor einem Wechsel aus dem Editor wird ausstehender Inhalt gespeichert.

**Journalkopf und Einfügen:** Titel, Status, Datum, Lernort und berechnetes Lehrjahr stehen oberhalb des Inhalts. «Journaldetails» klappt die editierbaren Felder, Kategorien, Schlagwörter und Verknüpfungen auf. Die Befehle des Registers «Journal» klappen bei Bedarf die passende Gruppe auf. «Start → Einfügen» (Strg+V) und «Nur Text» (Strg+Umschalt+V) sowie das Rechtsklick-Kontextmenü und der «Einfügen»-Knopf neben «Abschnitt hinzufügen» fügen über den sicheren Editorpfad aus der Zwischenablage (Text, bereinigter Rich Text oder Bilder/Screenshots), per Dateidialog, als Tabelle oder als Print-Fachsymbol (`ΔE`, `µm`, `°C`, `±`, `×`, `g/m²` sowie Windows-Symbolpanel `Win+.`) ein. Das Register «Einfügen» bündelt Abschnitte, Bilder, Tabellen und Links. Der geöffnete Projektordner lässt sich aus der Statusleiste und den Einstellungen direkt im Windows-Explorer öffnen.

**Rechtsklick-Kontextmenü (0.5.2).** Der Hauptprozess meldet die Rechtschreibvorschläge und Bearbeitungsmöglichkeiten von Chromium. Die Oberfläche zeichnet daraus ein eigenes Menü (`role="menu"`). Die Kontextmenütaste oder Umschalt+F10 öffnet es. Pfeiltasten und Anfangsbuchstaben navigieren, Pfeil rechts und links öffnen und schliessen Untermenüs. Esc schliesst die aktuelle Ebene. Kurzhinweise sind als Tooltip und zugängliche Beschreibung verfügbar.
- **Abschnitts-Editor** bietet zuerst Rechtschreibkorrekturen, Zwischenablage, Rückgängig und Wiederholen an. Mit markiertem Text erscheinen Ausschneiden, Kopieren und direkte Aktionen für Fachbuch, Schlagwort und Merkstelle. «Verknüpfen» enthält Weblink, Journal-Link und Querverweis. «Einfügen» bündelt Bilder, Tabellen, Bausteine, Zeichnungen, Fachsymbole und Abschnitte. Weitere Gruppen sind «Dieses Journal» und «Format». Je nach Klickstelle erscheinen Befehle für Links, Tabellen, Zeichnungen und Legenden. Weblinks lassen sich bearbeiten, kopieren oder entfernen. Ein Rechtsklick ausserhalb der Markierung setzt die Einfügemarke an die Klickstelle.
- *Journal in Listen* (Journale, Fachbuch-Treffer, Start): Öffnen, Duplizieren, QV-Vormerkung, Abgeschlossen, Zur Sammlung, PDF/Word, Archivieren/Wiederherstellen; Löschen nur in der Journalliste mit derselben Rückfrage.
- *Eingabefelder und markierter Text:* Rechtschreibung, Bearbeiten-Befehle, Emoji und Symbole (`Win+.`), bei markiertem Text «im Fachbuch suchen».
- Rechtschreibkorrekturen nimmt der Hauptprozess nur an, wenn sie zu den zuletzt gemeldeten Vorschlägen gehören (`app:spelling`); Bearbeiten-Befehle laufen über die feste Liste `app:editCommand`.

**Kontextuelles Register:** Sobald die Einfügemarke in einer Tabelle steht, erscheint «Tabelle» mit farbigem Hintergrund. Das aktive Register ist weiterhin an der unteren Linie erkennbar. Im Windows-Kontrastdesign hebt ein Rahmen das kontextuelle Register hervor.

**Statusleiste und Erinnerung:** Rechts steht «Gespeichert», wenn das Journal geladen oder alle Änderungen bestätigt sind, gefolgt vom Dokument-Zoom (`80–150 %`, `Strg+Mausrad`, `Strg++`/`Strg+-`/`Strg+0`). Die Anzeige wechselt bei ausstehenden Änderungen, laufendem Speichern und Fehlern. «Gespeichert» führt direkt zur Liste der Projektsicherungen in den Einstellungen. Aus dieser Liste lässt sich ein Stand mit Vorschau wiederherstellen. Vor dem Öffnen eines Journals führt «Sicherungen» zur gleichen Liste. Optional (Opt-in beim Einrichten oder in den Einstellungen, Standard 30 Tage, frei konfigurierbar) erinnert Lernjournal mit einer dezenten Infoleiste und einer nativen Windows-Benachrichtigung («Neues Journal» / «Nicht jetzt») daran, regelmässig einen Auftrag festzuhalten.

**Farbschema:** «Hell», «Dunkel» oder «Wie Windows» in den Einstellungen. Einrichtungsassistent und Einstellungen zeigen denselben Farbfächer mit 22 Akzenten als Farbfelder im Stil eines Pantone-Fächers (Feld, «PMS»-Nummer, Name), u. a. 032 C, 021 C, 072 C, Green C, Rhodamine Red C, Reflex Blue C und Process Cyan C. Nummern und Namen sind Bildschirmannäherungen mit Augenzwinkern. Die Oberflächenfarben werden aus dem Referenzton berechnet und erfüllen WCAG AA in hell und dunkel. Auch die Titelleiste nimmt die Akzentfarbe an: eine kräftige, dunkle Fläche im Farbton (im Dunkelmodus gedämpfter), berechnet in OKLCH; Schrift mindestens 7:1, gedämpfte Schrift mindestens 4.5:1, Rahmen und Fokus mindestens 3:1. Die nativen Windows-Fensterknöpfe (Minimieren, Maximieren, Schliessen) erhalten dieselbe Farbe; beim Start gilt die zuletzt verwendete, damit nichts aufblitzt. Im Windows-Kontrastdesign behalten Titelleiste und Knöpfe die Systemfarben. Farbschema und Akzentfarbe gelten lokal für die App auf diesem Computer. Das PDF verwendet ein helles Drucklayout. [Pantone Color Finder](https://www.pantone.com/color-finder)

**MCP:** Lernende können den lokalen Zugang für das geöffnete Projekt freigeben, auf Wunsch automatisch beim Öffnen eines Projekts. Der Zugangsschlüssel bleibt bis zur Erneuerung gleich. Für Claude Desktop erzeugt die App eine Erweiterung (`.mcpb`), für Claude Code und HTTP-Clients fertige Einrichtungen. Ein MCP-Client mit Zugangsschlüssel darf Journale suchen und lesen und Textkorrekturen oder Verknüpfungen vorschlagen. Alle Vorschläge bleiben bis zur Bestätigung in Lernjournal unverbindlich. Neue Entwürfe brauchen zusätzlich eine eigene Freigabe. Projektwechsel, Schliessen oder Deaktivieren widerrufen den Zugang. [Einrichtung und Werkzeuge](MCP.md)

## Architektur
- **Electron Main:** Fenster, Dateioperationen, SQLite, Export, Backups. Einziger Ort mit FS-/DB-Rechten.
- **Preload:** minimale, typisierte und validierte IPC-Schnittstelle (Schema-Validierung je Kanal, z. B. mit zod).
- **Renderer:** React, TypeScript, Tailwind, Tiptap; kein direkter Zugriff auf Node/DB/Dateisystem.
- **Shared:** Typen, IPC-Verträge und Validierungsschemas in einem gemeinsamen Paket.
- **Persistenz:** SQLite über das eingebaute `node:sqlite` ([ADR 0001](adr/0001-sqlite-adapter-node-sqlite.md)), gekapselt in einer schmalen Repository-Schicht; WAL, `synchronous=FULL`, Migrationen, Foreign Keys und Transaktionen; Rich-Text-Abschnitte als Tiptap-JSON, Bilder separat im Projektordner über UUID/relative Pfade referenziert.
- **Suche:** SQLite FTS5 mit extrahierter Klartextprojektion (Titel + Textabschnitte + Bildlegenden + Tags + Kategorien, je eigene Spalte); Tokenizer `trigram remove_diacritics 1`, damit «Farbmessung» und «farbmessung», Umlaut-Varianten und Wortteile («messung» in «Farbmessung») treffen; Umschreibungen ae/oe/ue und ss/ß als Abfragevarianten; Suchbegriffe ab 3 Zeichen. Index in jeder Änderung nachgeführt, beim Öffnen geprüft und rekonstruierbar (Befehl «Suchindex neu aufbauen» in den Einstellungen). Details: [ADR 0004](adr/0004-volltextsuche-fachbuch.md).
- **Zeit:** Arbeitsdatum als lokales ISO-Datum; Zeitstempel UTC.
- **Pfadfreigabe:** Der Hauptprozess akzeptiert vom Renderer nur Ordnerpfade, die aus dem nativen Dialog, der Zuletzt-Liste oder dem eigenen Vorschlag stammen (`PathGuard`).
- **Start:** Das zuletzt verwendete Projekt wird beim Programmstart automatisch geöffnet; gelingt das nicht (gesperrt, verschoben), erscheint der Startbildschirm.
- **Protokoll:** lokale Logdatei mit Rotation (ohne Inhalte der Journale), exportierbar für Support.

### Erlaubte Editor-Knoten (Whitelist)
Absatz, Überschrift H2–H3, Fett, Kursiv, Unterstrichen, Aufzählung, Nummerierung, Tabelle (ohne verbundene Zellen im MVP), Bild mit Legende, Zeichnung mit Legende (geprüfte Vektorbeschreibung), interner Journal-Link, externer Link (nur als Text, wird nie automatisch geöffnet ohne Bestätigung), harter Umbruch. Seit Datenformat v7 (AJ-27–AJ-33, [ADR 0012](adr/0012-bausteine-merkstellen-bildbeschriftung.md)): **Hinweisbox** «Merke/Achtung/Tipp» (Absätze und Listen), **Checkliste** (abhakbar, nicht verschachtelt), **Rechenblock** mit genau vier Zeilen Gegeben/Formel/Rechnung/Ergebnis (ohne LaTeX), **Schlagwort-Querverweis** (`lernjournal://tag/<uuid>`), **Merkstelle** (Markierung mit ID und Fachbegriff) und **Bildbeschriftung** (höchstens 40 Formen Pfeil/Kreis/Nummer/Text relativ zur Bildgrösse im Bild-Knoten; Foto bleibt unverändert). Die Störungstabelle ist eine gewöhnliche Tabelle mit Kopfzeile «Symptom/Ursache/Massnahme». Alles andere wird beim Einfügen (Paste aus Word/Web) bereinigt. Jeder Knoten hat eine definierte DOCX-Abbildung (siehe Word-Export).

Weblink-Vorschaukarten ab Datenformat 9 speichern die eingegebene Adresse und, soweit verfügbar, Seitentitel, Beschreibung und Vorschaubild. Für geeignete HTTPS-Adressen ist die Vorschaukarte im Dialog vorausgewählt und lässt sich abwählen. Seite, Weiterleitungen und Bild benötigen HTTPS auf dem Standardport. HTTP-Textlinks und gespeicherte Karten bleiben nutzbar. Lernjournal lädt die öffentlichen Seitendaten erst beim Übernehmen. Die Karte bleibt offline nutzbar, ist durchsuchbar und erscheint im Einzel- und Sammelexport für Word und PDF mit ausgeschriebener Adresse. Ohne Seitendaten bleiben Hostname und Adresse sichtbar. [ADR 0015](adr/0015-weblink-vorschauen.md)

### Logisches Schema
```
project(id,schema_version,title,created_at,
        last_export_at?,export_reminder_snoozed_until?,uek_settings?)
profile(id,display_name,company,apprenticeship_start,specialization)
journal(id,kind,title,template,work_date,status,qv_selected,learning_place,school_year_override,
        sections_json,created_at,updated_at,completed_at?)
uek_work(journal_id,slot,main_topic,course,class_name,due_date?,school)  -- Schema v10
category(id,name,source,sort_order)          -- source: 'bipla'|'user'
journal_category(journal_id,category_id)
tag(id,name), journal_tag(journal_id,tag_id)
journal_link(source_journal_id,target_journal_id)
media(id,journal_id,relative_path,original_name,mime_type,caption,
      width,height,sha256,created_at)
journal_fts(journal_id,title,body,captions,tags,categories)  -- abgeleitet, Schema v2
-- P1
competency_catalog(id,profession_code,version,source_ref)
competency(catalog_id,code,parent_code,title,level)   -- a, a1, a1.1
journal_competency(journal_id,catalog_id,code)
qv_selection(id,title,created_at), qv_selection_item(selection_id,journal_id,position)
```
Integrität: keine doppelten Beziehungen oder Selbstlinks, referenzielle Integrität, Links in beide Richtungen anzeigen, Bilder nicht verwaisen lassen (Aufräumen beim Löschen und Prüfung «verwaiste Medien»). Fachbuch speichert keine Kopien.

Kompetenzkatalog: als versionierte JSON-Datei mit der App ausgeliefert (Bildungsplan 34200, Stand 12.10.2018, inkl. Wortlaut der Leistungsziele – Mitlieferung zulässig), beim Projektstart importiert; Format versioniert (`catalog_id`), aber nur eine Version wird ausgeliefert – nächste Revision frühestens in ca. 6 Jahren. Standardfilter Fachrichtung Print und Lernort Betrieb. Zuordnung immer freiwillig.

### Projektordner
```
Lernjournal-Projekt/
  journal.sqlite
  project.lock
  media/<uuid>.<ext>
  backups/
    sicherung-<UTC-Zeit>.zip   je Stand: journal.sqlite + manifest.json
    media/<uuid>.<ext>         Bildvorrat aller Stände (jedes Bild einmal)
  exports/
```
Portable `.ajournal` (AJ-14, [ADR 0005](adr/0005-ajournal-paketformat.md)): versioniertes ZIP mit genau `journal.sqlite` (konsistente DB-Sicherung per Backup-API, verdichtet, ohne WAL-Dateien), `media/<uuid>.<ext>` (alle Bilder) und `manifest.json` (Formatversion, App-Version, Schema-Version, Exportdatum, Projekttitel, Anzahl Journale/Bilder, Grösse und SHA-256 je Datei); nach dem Schreiben vollständig zurückgelesen und geprüft, dann atomar umbenannt. Datei-Menü «Exportieren → Projekt übergeben» (Speichervorschlag «Dokumente», Hinweis: auf USB-Stick/NAS ablegen) und «Importieren» bzw. Startbildschirm (Vorschau mit Titel, Inhalt, Herkunft und Zielordner). ZIP-Slip, Pfad-Traversal (auch Laufwerksbuchstaben, Backslashes, Symlinks), Zip-Bomben (Gesamtgrösse, Kompressionsrate, Dateianzahl – beim Entpacken nachgezählt), Grössenlimiten je Dateiart, nur die Einträge des Formats, Bilder nach ihren Bytes, Datenbank mit exakt dem erwarteten Schema, Integrität und gültigen Inhalten beim Import prüfen; nie unbemerkt überschreiben; Import nur in neuen oder leeren Ordner als neues Zielprojekt, bei Fehler wird aufgeräumt und das bisherige Projekt bleibt offen. Ältere Formatversionen werden migriert (Schema über die Migrationen, Suchindex immer neu), neuere mit verständlicher Meldung abgelehnt. Mehrfaches gleichzeitiges Öffnen eines Projekts durch Lock verhindern (verwaiste Locks nach Absturz erkennen); bei Cloud-synchronisierten Ordnern (OneDrive, Dropbox, Synology Drive) Konfliktrisiko anzeigen.

## Autosave, Backup und Sicherheit
Autosave nach kurzer Ruhephase (z. B. 800 ms) und spätestens alle 10 s bei Dauertippen; ausstehende Änderungen bei Navigation/Schliessen flushen; nur bestätigte DB-Transaktionen als gespeichert darstellen. Mindestens täglich nach Änderungen und bei Programmende konsistentes DB-Backup via SQLite-Backup-API, Rotation (letzte 10 + je ein Monatsstand). Medien konsistent berücksichtigen (Medien sind unveränderlich und per Hash prüfbar). Restore mit Vorschau/Bestätigung, vorzugsweise neues Zielprojekt. Externe Kopien empfehlen und Erinnerung anzeigen, wenn seit 30 Tagen kein `.ajournal`-Export erfolgt ist: lokale Backups schützen nicht vor Hardwareverlust oder Lehrabbruch-/Gerätewechsel.

**Umsetzung (AJ-15, [ADR 0006](adr/0006-sicherungen.md)):** Eine Sicherung ist ein ZIP im Ordner `backups/` mit der Datenbank (Backup-API aus eigener Leseverbindung in einem Schritt – auch während gespeichert wird –, Suchindex geleert, verdichtet) und einem Manifest (Zeitpunkt, Anlass, Versionen, Anzahl, neueste Journaltitel, Prüfsummen, Inhalts-Fingerabdruck); Bilder liegen einmal im Vorrat `backups/media/`. Gesichert wird beim Öffnen (wenn der Inhalt von der neuesten Sicherung abweicht, z. B. nach einem Absturz), beim Schliessen und Beenden und täglich (wenn in der Sitzung geändert wurde) sowie von Hand («Jetzt sichern»); unveränderter Inhalt erzeugt keine neue Sicherung. Vor Migrationen eine gewöhnliche Sicherung «Vor dem Umwandeln …». Rotation: neueste 10 + je Monat die neueste (48 Monate), Bilder ohne Verweis werden aus dem Vorrat entfernt. Einstellungen → «Sicherungen»: Liste, «Jetzt sichern», «Wiederherstellen …» mit vollständiger Prüfung und Vorschau (Zeitpunkt, Anlass, Inhalt im Vergleich zu jetzt, zuletzt bearbeitete Journale), dann **als neues Lernjournal** (empfohlen, Ordner `Dokumente\<Titel> (Stand JJJJ-MM-TT)` oder frei wählbar) oder **aktuelles ersetzen** (vorher Sicherheitskopie des aktuellen Stands; Datei atomar getauscht, bei Fehler bleibt das Projekt unverändert); Prüfungen wie beim Import, Suchindex neu. Beschädigte Sicherungen werden in der Liste markiert und nie wiederhergestellt. **Erinnerung:** Infoleiste unter dem Menüband «Projekt übergeben …» / «Später erinnern» (7 Tage), fällig ab genau 30 × 24 h seit der letzten Übergabe bzw. – nie übergeben – seit Erstellung des Projekts, nicht ohne Journale; Zeitpunkte in der Zukunft (Uhr verstellt) gelten nicht. Letzte Übergabe in der Projektdatenbank (Schema v3), gesetzt nach jeder geprüften Übergabe und beim Import. Zahlen in `BACKUP_POLICY` und `EXPORT_REMINDER` (eigene Produktentscheide).

Electron: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strenge CSP, kein Remote-Content, Navigation und `window.open` blockiert, `webSecurity` an, minimale `contextBridge`, validierte IPC-Nachrichten/Dateipfade (nur innerhalb Projektordner), keine beliebigen Shell-Aufrufe (`shell.openExternal` für bestätigte HTTPS-Adressen und den festen Windows-Einstellungslink aus ADR 0017). Electron-Fuses: `RunAsNode` aus, `EnableNodeCliInspectArguments` aus, ASAR-Integrität an. Bildformate JPEG/PNG/WebP, Grössenlimiten, Bilder beim Import optional auf max. 2400 px verkleinern, EXIF-Ortsdaten entfernen, sichere Dateinamen. Keine Telemetrie oder Uploads (R-11). Exporthinweis zu Geschäftsgeheimnissen, Kundendaten und Personen auf Bildern (R-10).

## Word-Export
`docx` erzeugt echte Word-Absätze, Überschriften, Listen, Tabellen, Bilder und Bildlegenden statt HTML-Pseudoexport. Abbildung: Abschnittstitel → Formatvorlage «Überschrift 1/2», Absatz → «Standard», Listen → Word-Nummerierung, Bild + Legende → Bild + Formatvorlage «Beschriftung» (mit `SEQ Abbildung`-Feld inkl. vorberechneter Nummer), Überschriften und Bilder «mit nächstem Absatz zusammenhalten», Tabelle → Word-Tabelle mit Kopfzeile, interner Link → Text, ergänzt um «(siehe Journal «Titel»)», wenn der Linktext den Titel nicht schon nennt (bzw. Sprung zur Textmarke im Sammel-DOCX). Bilder als PNG/JPEG (WebP wird beim Export in PNG umgewandelt, Word zeigt WebP nicht zuverlässig an), auf den Satzspiegel verkleinert, höchstens 12 cm hoch. Metadaten-Kopfblock (Titel, Name, Lehrbetrieb, Datum, Lehrjahr/Semester, Lernort, Kategorien, Schlagwörter; leere Angaben entfallen), Fusszeile «Lerndokumentation – Name» mit «Seite X von Y». Sammel-DOCX mit ausgewählter Reihenfolge (Standard chronologisch nach Arbeitsdatum, frei änderbar; Auswahl mit Filter nach Text und Zeitraum), Titelseite (frei wählbarer Titel, Standard «Lerndokumentation»; Name, Lehrbetrieb, Beruf/Fachrichtung, Zeitraum der Journale, Anzahl, Erstelldatum mit Vermerk «inoffizielles Hilfsmittel»; ohne Fusszeile), klaren Journal-Grenzen (jedes Journal beginnt auf einer neuen Seite), durchlaufenden Abbildungsnummern und aktualisierbarem Inhaltsverzeichnis-Feld über die Journaltitel (Überschrift 1; die in jedem Journal gleich benannten Abschnitte würden es nur verlängern). Hinweis im Exportdialog: Word fragt beim Öffnen nach dem Aktualisieren der Felder, sonst «Felder aktualisieren». Einfache konfigurierbare Standardgestaltung (Schrift, Grösse, Rand); beliebiger Word-Template-Import nicht P0. Export mit sicherem Dateidialog (Vorschlag: Projektordner `exports/`, Dateiname «JJJJ-MM-TT Titel.docx», beim Sammel-DOCX mit dem Exportdatum), ohne stilles Überschreiben; Datei wird atomar geschrieben. Vor jedem Export erscheint der Hinweis R-10 im Exportdialog (einmal bestätigen, kein «nicht mehr anzeigen»). Änderungen in Word gehen **nicht** zurück in die App. Kein Word als Laufzeitvoraussetzung; Ergebnis zusätzlich mit LibreOffice prüfen. Details und Knoten-Abbildung: [ADR 0002](adr/0002-docx-export.md), Referenzcode `spikes/aj-00b-docx/`.

**Neue Bausteine im Export (AJ-27–AJ-33):** Hinweisbox → einzellige Tabelle mit farbigem Rand links und fetter Beschriftung (PDF: Kasten); Checkliste → Absätze mit ☐/☑; Rechenblock → zweispaltige Tabelle, Ergebnis fett; Schlagwort-Querverweis und Merkstelle → normaler Text; beschriftetes Bild → im Word ein zusammengerechnetes Bild (verborgenes, abgeschottetes Fenster, JPEG bleibt JPEG), im PDF SVG deckungsgleich über dem Foto. Misslingt das Zusammenrechnen, kommt das Originalfoto ohne Abbruch.

**PDF (AJ-18):** Einzel-PDF direkt im Register «Exportieren», in der Journalliste, unter «Datei» oder in der Exportansicht. Sammel-PDF mit Titelseite, verlinktem Inhaltsverzeichnis und neuem Seitenanfang je Journal. Aus derselben Dokumentstruktur entsteht ein helles HTML-Druckbild. Electron `printToPDF` erzeugt das PDF offline mit eingebetteten Schriften, durchsuchbarem Text, Seitenzahlen und Lesezeichen. Bilder werden für den Druck auf ungefähr 180 ppi begrenzt. Nach dem Speichern erscheint die Dateigrösse.

**Besprechung mit Berufsbildner/in:** im MVP über den normalen Sammel-Export (Filter nach Zeitraum); eigenes Besprechungs-Feature erst P2.

**QV-Mappe (AJ-20, R-08, R-15):** «Für QV vormerken» in der Journalansicht und -liste speichert eine freiwillige Vorauswahl im Projekt (Schema v6). Im Sammelexport lässt sich die Auswahl filtern, komplett übernehmen und vor dem Export anpassen und sortieren. Der Zähler verwendet die in den Einstellungen konfigurierbare Mindestanzahl (Standard 12), ohne den Export zu sperren. Die App erinnert an die Abgabe zusammen mit der Aufgabenstellung vor der IPA. PDF ist das Abgabeformat, DOCX bleibt als bearbeitbarer Export verfügbar. Die Filter für Text, Kategorie und Tag wirken in der bestehenden Suche der Exportansicht.

## Betrieb unter Windows
- **Microsoft Store (MSIX)** als Hauptweg: Installation ohne Adminrechte, vom Store signiert, nur Fähigkeit `runFullTrust`. Dazu eine **portable EXE** (Store auf Schulgeräten oft gesperrt). Der NSIS-Installer pro Benutzer **ohne Adminrechte** (`perMachine: false`) bleibt als Testinstaller und Alternative für die Schul-IT.
- **Code-Signing** einplanen (z. B. Azure Trusted Signing oder OV-Zertifikat), sonst SmartScreen-Warnungen; auf Schul- und Firmengeräten sind unsignierte oder portable EXE oft per AppLocker/Intune blockiert – Hinweis an Schul-IT als Dokument mitliefern.
- Keine Auto-Update-Pflicht (offline); die App sucht nie selbst nach Updates. Store-Version: Updates verteilt der Microsoft Store; sonst Update = neue Version installieren bzw. neue Datei. Daten bleiben im Projektordner. Optional später: manuelle Prüfung auf neue Version nur nach Klick.
- Getestet auf Windows 10 22H2 und Windows 11 (x64); ARM64 nach Möglichkeit.

**Umsetzung (AJ-16, [ADR 0007](adr/0007-paketierung-und-signing.md)):** `electron-builder.ts`: NSIS mit einem Klick pro Benutzer nach `%LOCALAPPDATA%\Programs\Lernjournal` (Registry nur HKCU, kein Elevate-Hilfsprogramm, Deutsch, Verknüpfungen Startmenü/Desktop, Deinstallation lässt Projektordner und App-Daten unberührt), portable EXE (entpackt nach `%TEMP%\Lernjournal-Portable`), nur x64; kein Auto-Update (`publish: null`), Dateizuordnung für die installierten Varianten ab v1.32 (ADR 0019); `app.asar` nur mit gebautem Code und Laufzeitabhängigkeiten. Code-Signing über Umgebungsvariablen (`CSC_LINK`/`CSC_KEY_PASSWORD` oder Azure Trusted Signing, `LERNJOURNAL_REQUIRE_SIGNING=1` für Releases); ohne sie unsigniert. Offline-Nachweis: Selbsttest des gepackten Programms über die echte Brücke (Projekt, Journal mit Bild, Suche, Word, `.ajournal`, Neustart, Import) mit Chromium-Netzwerkprotokoll, das keine Verbindung enthalten darf; der Wörterbuch-Download der Rechtschreibprüfung zeigt auf das eigene Protokoll (ohne Wörterbuch vorerst keine Rechtschreibprüfung im Editor), kein Proxy (keine WPAD-Suche). Merkblatt für die Schul-IT: [IT-MERKBLATT.md](IT-MERKBLATT.md).

**Umsetzung (AJ-16b, [ADR 0008](adr/0008-microsoft-store-und-portable.md)):** zusätzliches Ziel MSIX (`appx` von electron-builder, `.msix`, x64) aus demselben Build; Identität aus Partner Center nur über Umgebungsvariablen (`LERNJOURNAL_STORE_*`), ohne sie erkennbare Platzhalter für Testpakete, Store-Release bricht mit Platzhaltern ab; Version `x.y.z.0`; Sprachen `de-CH`, `de`; Anzeigename «Lernjournal»; nur `runFullTrust`; Befehlszeilen-Aufruf `lernjournal`, Protokoll und Archivzuordnung; Logos aus dem eigenen Symbol. Unter MSIX leitet Windows `%APPDATA%` (Zuletzt-Liste) in den Paketordner um und löscht ihn beim Deinstallieren; Projektordner und Sicherungen liegen ausserhalb und bleiben. Store-Paket unsigniert (der Store signiert), CI signiert ein Testpaket mit einem pro Lauf erzeugten Zertifikat, installiert es und führt den Selbsttest gegen die installierte App aus. Einreichung: [STORE.md](STORE.md), Datenschutzerklärung (Entwurf): [DATENSCHUTZ.md](DATENSCHUTZ.md).

## Teststrategie
- **Unit:** Migrationen, Integritätsregeln, Lehrjahr-/Semesterberechnung, Tiptap→Klartext, Tiptap→DOCX-Mapping, ZIP-Validierung (Vitest).
- **Integration:** Main-Prozess mit echter SQLite-Datei; Absturztest (Prozess während Schreibvorgang killen, danach Integritätsprüfung `PRAGMA integrity_check`).
- **E2E:** Playwright für Electron (Projekt anlegen → Journal → Export → Re-Import).
- **Golden Files:** DOCX-Exporte gegen Referenzdokumente (XML-Vergleich der relevanten Teile).
- **Manuell:** Word 365 und LibreOffice öffnen Exporte; Bildschirmleser-Stichprobe (NVDA); 200 % Skalierung.
- **CI:** GitHub Actions auf `windows-latest` (Build, Tests, Packaging).

## P0-Abnahme
Nachweis je Punkt (Tests, CI-Läufe, manuelle Checkliste): [ABNAHME.md](ABNAHME.md). Pilot mit 3–5 Lernenden der Fachrichtung Print (Fokus «Wird das Journalführen einfacher?»): [PILOT.md](PILOT.md). Stand 2026-11-24: alle 11 Punkte automatisiert bestanden; manuelle Prüfungen und Pilot offen.

1. Projekt offline anlegen (inkl. Profil mit Fachrichtung, Standard Print, und Lehrbeginn) und nach Neustart öffnen; neues Journal mit einem Klick und Titel anlegbar.
2. Journal mit drei Abschnitten, mehreren Bildern/Legenden, Lernort und Metadaten dauerhaft speichern; Lehrjahr korrekt abgeleitet.
3. Status, Duplizieren, Archivieren, Löschen funktionieren sicher (Löschen mit Bestätigung, Medien werden mit aufgeräumt).
4. Mehrfachkategorien/Tags/Links ohne Inhaltsduplikation; Vorschlag-Kategorien a–g vorhanden und änderbar.
5. Volltextsuche findet Titel, Rich-Text-Begriffe und Bildlegenden, unabhängig von Gross-/Kleinschreibung.
6. Einzel-DOCX in Word bearbeitbar: echte Formate, Bilder/Legenden; Exporthinweis erscheint.
7. Drei Journale in einer DOCX zusammenfassen, Reihenfolge und TOC vorhanden.
8. Projekt-ZIP auf zweitem Windows-PC vollständig importierbar; manipuliertes ZIP (Pfad-Traversal, falsche Prüfsumme) wird abgelehnt.
9. Bestätigte Speicherung übersteht erzwungenen Abbruch; Backup wiederherstellbar.
10. Komplett offline; Store-Paket (MSIX), Installer (ohne Adminrechte) und portable Build auf sauberem Windows getestet.
11. UI Office-vertraut, Tastaturbedienung, Kontrast und hohe DPI getestet.

## Risiken
| Risiko | Wirkung | Massnahme |
|---|---|---|
| Native SQLite-Module vs. Electron-ABI | Build bricht | **erledigt:** `node:sqlite` ohne natives Modul, Windows-CI grün (ADR 0001) |
| `node:sqlite` noch experimentell | API-Änderung bei Electron-Update | Repository-Schicht kapseln, Spike-Checks als Regressionstest, Rückfall better-sqlite3 |
| Schul-/Firmengeräte blockieren EXE | App nicht nutzbar | Microsoft Store (vom Store signiert), Code-Signing, Installer ohne Admin, IT-Merkblatt |
| Projekt im OneDrive-Ordner | Synchronisationskonflikte bei Gerätewechsel | Neutraler Hinweis am Speicherort, Lock, Backups |
| Lernende verlieren Gerät/wechseln Betrieb | Datenverlust über 4 Jahre | Export-Erinnerung, `.ajournal` auf USB/NAS |
| QV-Vorgaben ändern sich | falsche Hinweise | Zahlen konfigurierbar, Quellen mit Stand, keine harten Regeln |
| App wird für offiziell gehalten | falsche Erwartungen | Hinweis «inoffizielles Hilfsmittel» (R-14), keine Verbandslogos |
| Zu viele Felder/Funktionen | Lernende brechen ab | Leitprinzip Einfachheit, Pilot-Feedback vor P1 |
| DOCX-TOC/Felder | Inhaltsverzeichnis leer | Hinweis in Word aktualisieren; Spike AJ-00b |
| Nur Windows | Lernende mit Mac ausgeschlossen | Electron erlaubt später macOS-Build (P2) |

## Implementierungshinweise
Versionen und Lizenzbedingungen aktueller Bibliotheken bei Start prüfen. Phase 0 ist abgeschlossen: SQLite (ADR 0001) und DOCX (ADR 0002) sind geklärt, Referenzcode liegt unter `spikes/`. Spike-Code darf übernommen, muss aber in die App-Struktur (TypeScript, Tests, Lint) überführt werden. Keine Features aus P1/P2 in den MVP ziehen; das Datenmodell der P1-Tabellen wird erst mit dem jeweiligen Ticket migriert. Architekturentscheide als kurze ADR unter `docs/adr/` festhalten.
