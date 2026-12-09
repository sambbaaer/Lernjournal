# Anforderungsprofil: üK-Arbeiten, QV-Abgabe und Fachbuch-Export

Stand: 2026-12-09 · Status: zur Umsetzung freigegeben, offene Punkte siehe Kapitel 10
Grundlage: «Leitfaden für die üK-Notengebung, Fachrichtung Print» (viscom, genehmigt von der Kommission B&Q am 25.03.2019) und Abstimmung mit dem Produktverantwortlichen.

> **Hinweis für die umsetzende KI:** Dieses Profil wurde gegen den Repo-Stand `6f3579c` (Version 0.4.0) erstellt. Der lokale Stand ist neuer. Prüfe vor der Umsetzung:
> - die Ticketnummern (AJ-46 ff. hier sind Platzhalter, die nächste freie Nummer verwenden),
> - die aktuelle Schema-Version und Datenformat-Version,
> - die genannten Dateien und Funktionen (Pfade sind Orientierung, keine Garantie).
>
> Es gelten unverändert AGENTS.md, docs/SPEC.md und docs/ENTWICKLUNG.md (Sicherheit, IPC-Validierung, Migrationen, Tests, Schweizer Hochdeutsch mit «…» und ss, `npm run check` vor jedem Commit).

---

## 1. Ziel

Lernende sollen ihre üK-Arbeiten (aktuell drei während der Lehre) vollständig in Lernjournal schreiben und abgabefertig exportieren können. Gleichzeitig wird die Exportansicht in drei klar getrennte Exporte aufgeteilt:

1. **QV-Abgabe**: nur vorgemerkte Lernberichte (mind. 12), niemals üK-Arbeiten.
2. **Fachbuch**: alles, inklusive üK-Arbeiten, als Nachschlagewerk.
3. **üK-Arbeit**: eine einzelne Arbeit nach den Vorgaben des Leitfadens.

Leitprinzip bleibt «Einfachheit vor Vollständigkeit»: kein Feld blockiert das Speichern oder den Export, alle Prüfungen sind Hinweise.

## 2. Abgrenzung (Nicht-Ziele)

- **Keine Bewertung:** Das Bewertungsraster des Leitfadens (Kap. 8, 44 Punkte, Notenformel) wird **nicht** umgesetzt. Keine Punkte, keine Noten, keine Notenprognose. Die App bietet nur unverbindliche Hinweise zu den verlangten Elementen.
- Keine Bewertung «während dem üK» (Kriterien 1–5 des Rasters).
- Keine digitale Signatur. Unterschriften erfolgen auf Papier, die App liefert Unterschriftslinien.
- Kein Mailversand, keine Abgabe über die App.
- Keine Arbeitsplanung und kein Arbeitsjournal zur üK-Arbeit (der Leitfaden erwähnt sie nur als nicht zählend).
- Die üK-Arbeit ist **kein Lernbericht** nach BiVo Art. 12 und **nicht** Teil der QV-Abgabe.

## 3. Offizielle Vorgaben aus dem Leitfaden

Diese Punkte sind Vorgaben (in docs/QUELLEN.md als offizielle Quelle eintragen, getrennt von Produktentscheiden). Zahlen daraus sind konfigurierbar zu halten, nicht hart zu codieren.

| ID | Vorgabe | Leitfaden |
|---|---|---|
| V-01 | Einzelarbeit, verfasst im Anschluss an einen üK. Hauptarbeit im Betrieb. Thema wird vom üK-Instruktor am ersten üK-Tag vorgegeben. | Kap. 3–5 |
| V-02 | Die Arbeit zeigt, wie das Wissen aus dem üK im Lehrbetrieb umgesetzt wird (idealerweise an der eigenen Maschine). Persönlicher Bezug und eigene Meinung müssen erkennbar sein. | Kap. 2, 9.2 |
| V-03 | Zum vorgegebenen Hauptthema: Thema der Arbeit und Unterthemen festlegen, Bearbeitungsziele formulieren, Texte selbstständig verfassen, Schlussfolgerungen ziehen. | Kap. 2 |
| V-04 | Pflichtbestandteile: Titelblatt, Inhaltsverzeichnis, Vorwort, Zielformulierungen, Hauptteil mit Angabe des Bearbeiters/der Bearbeiterin, Schlussfolgerung, Eigenständigkeitserklärung, Bestätigung des Betriebs, Quellenverzeichnis. Optional Anhang. Laut Bewertungsraster zusätzlich mindestens eine **selbst erstellte Grafik**. | Kap. 8 (Krit. 7), 9, 9.4 |
| V-05 | Umfang **6800 bis 7200 Zeichen**. Nicht gezählt werden Inhaltsangabe, Quellenverzeichnis, Anhang sowie Arbeitsplanung und Arbeitsjournal. | Kap. 9 |
| V-06 | Schriftgrösse **12 pt**. | Kap. 8 (Krit. 8), 9 |
| V-07 | Titelblatt enthält: «üK-Arbeit», Thema, Name, Vorname, Klasse, Abgabetermin, Schule. | Kap. 9.1 |
| V-08 | Inhaltsverzeichnis mit Haupttitel, Untertiteln und Seitenzahlen (Seiten nummeriert). | Kap. 9.1 |
| V-09 | Zielformulierung klar und überprüfbar, beantwortet: Was will ich erreichen? Mit welchen Mitteln? Wie wird die Überprüfbarkeit sichergestellt? Geeignete Verben: vergleichen, interviewen, beurteilen, berichten, kommentieren, analysieren, begründen, Stellung nehmen, planen, zuordnen, interpretieren. | Kap. 9.2, 9.3 |
| V-10 | Hauptteil in Kapitel gegliedert, mit eigenständigem Anteil (eigene Texte, Grafiken, Bilder, Interviews, Beobachtungen, Stellungnahmen) und Fremdinformationen mit korrekter Quellenangabe. | Kap. 9.1 |
| V-11 | Eigenständigkeitserklärung, Wortlaut gemäss Beispiel: «Ich bestätige, dass ich die vorliegende Arbeit selbstständig verfasst habe, sowie alle beanspruchten Hilfsmittel und Quellen angegeben wurden.» Eigenhändige Unterschrift der/des Lernenden. | Kap. 9.4 |
| V-12 | Bestätigung Betrieb, Wortlaut gemäss Beispiel: «Ich bestätige, dass die/der Lernende ausreichend Zeit und eine angemessene Unterstützung im Betrieb erhalten hat.» Eigenhändige Unterschrift der Berufsbildnerin/des Berufsbildners. | Kap. 9.5 |
| V-13 | Quellenverzeichnis nach Quellentyp: Bücher (Autor, Titel, Verlag, Erscheinungsort, Jahr), Zeitschriften/Zeitungen (Autor, Zeitschrift, Titel, Ausgabedatum, Seite), Web-Adressen (Pfad und Datum), Personen (Name, Adresse, Interviewdatum), Bilder/Fotos (Fotograf oder Adresse mit Pfad und Datum). | Kap. 9.1 |
| V-14 | Abgabe schriftlich im Doppel (gebunden) **und** digital im **Word-Format** per Mail. | Kap. 6, 9 |
| V-15 | Im digitalen Dokument dürfen gemäss copy-stop.ch **keine Namen** der Bearbeitenden und Lehrpersonen stehen. | Kap. 6 |
| V-16 | Abgabetermin wird mit dem üK-Instruktor vereinbart, in der Regel vier Wochen nach dem letzten üK-Tag. | Kap. 6 |

**Auslegung (Produktentscheid, in QUELLEN.md als solcher markieren):** V-04 («Hauptteil mit Angabe des Bearbeiters») und V-15 («keine Namen im digitalen Dokument») widersprechen sich. Lösung: zwei Exportvarianten, «Druck» mit Namen und «Digital (anonym)» ohne Namen (siehe Kapitel 6.3).

## 4. Produktentscheide

| ID | Entscheid |
|---|---|
| P-01 | Eigener Eintrag **«üK-Arbeiten»** in der linken Navigation: Start · Journale · üK-Arbeiten · Fachbuch · Export. |
| P-02 | Anzahl üK-Arbeiten: Standard **3**, in den Einstellungen konfigurierbar (wie die QV-Mindestanzahl). |
| P-03 | Eine üK-Arbeit ist technisch ein Journal mit eigener Art (`kind = 'uek_arbeit'`). Editor, Autosave, Bilder, Zeichnungen, Sicherungen, `.ajournal` und Suche funktionieren dadurch ohne Doppelentwicklung. |
| P-04 | üK-Arbeiten erscheinen **nicht** in der Ansicht «Journale», zählen **nicht** als Lernberichte und sind **technisch** von der QV-Vormerkung und der QV-Abgabe ausgeschlossen. |
| P-05 | üK-Arbeiten erscheinen **im Fachbuch** (Themen, Schlagwörter, Fachbegriffe, Merkstellen, Volltextsuche, Leseansicht), gekennzeichnet mit «üK-Arbeit». Begründung: Unterlagen der üK sind während der IPA als Hilfsmittel zugelassen (BiVo Art. 18). |
| P-06 | Die Exportansicht wird in drei Exporte aufgeteilt: **QV-Abgabe**, **Fachbuch**, **Eigene Auswahl**. Der Einzelexport der üK-Arbeit liegt im Tab «üK-Arbeiten» (und im Register «Exportieren», wenn eine üK-Arbeit offen ist). |
| P-07 | Zahlen aus dem Leitfaden (3 Arbeiten, 6800–7200 Zeichen, 12 pt) sind Standardwerte pro Projekt und in den Einstellungen änderbar. |

## 5. Datenmodell

### 5.1 Journal-Art

- Neue Spalte `journal.kind TEXT NOT NULL DEFAULT 'lernbericht' CHECK (kind IN ('lernbericht','uek_arbeit'))`. Migration setzt alle bestehenden Journale auf `lernbericht`.
- **DB-Sperre gegen QV-Vormerkung:** Trigger (oder CHECK), der `qv_selected = 1` bei `kind = 'uek_arbeit'` verhindert, sowohl bei INSERT als auch bei UPDATE. Damit greift die Sperre auch bei MCP, Import und Wiederherstellung.
- Die Art eines Journals ist nach dem Anlegen nicht änderbar (keine Umwandlung Lernbericht ↔ üK-Arbeit im MVP).

### 5.2 Angaben zur üK-Arbeit

Eigene Tabelle (Vorschlag) `uek_work`:

| Spalte | Typ | Bedeutung |
|---|---|---|
| `journal_id` | TEXT PK, FK → journal(id) ON DELETE CASCADE | zugehöriges Journal |
| `slot` | INTEGER ≥ 1, UNIQUE | Platz 1…n («üK-Arbeit 1/3») |
| `main_topic` | TEXT | vom Instruktor vorgegebenes Hauptthema (z. B. «Walzenstellen») |
| `course` | TEXT | Bezeichnung des üK |
| `class_name` | TEXT | Klasse |
| `due_date` | TEXT (ISO-Datum) | Abgabetermin |
| `school` | TEXT | Schule |
| `submitted_at` | TEXT? (UTC) | Zeitpunkt «als abgegeben markiert» (Selbstauskunft) |

- Thema der Arbeit = Journaltitel.
- Name und Vorname kommen aus dem Profil (`profile.display_name`).
- Alle Felder freiwillig, nichts blockiert Speichern oder Export.
- Wird die konfigurierte Anzahl verkleinert, bleiben bestehende Arbeiten mit höherem Platz erhalten und sichtbar (keine Datenverluste).

### 5.3 Zeichenzählung pro Abschnitt

- Jeder Abschnitt einer üK-Arbeit hat ein Merkmal «zählt zum Umfang» (Standard je nach Vorlage, siehe 6.2). Ablage im `sections_json` des Abschnitts oder als eigene Liste, je nachdem, was zum lokalen Stand passt.
- Datenformat- und Schema-Version erhöhen, Migration und `.ajournal`-Import älterer Versionen testen. Ältere App-Versionen lehnen neuere Daten wie bisher sauber ab.

### 5.4 Einstellungen pro Projekt

| Einstellung | Standard |
|---|---|
| Anzahl üK-Arbeiten | 3 |
| Zeichenrahmen min./max. | 6800 / 7200 |
| Zählweise | siehe offener Punkt O-02 |
| Schriftgrösse üK-Export | 12 pt |
| Schrift üK-Export | Calibri (Auswahl: Calibri, Arial, Times New Roman o. ä. gängige Systemschriften) |
| Text Eigenständigkeitserklärung | Wortlaut V-11, änderbar |
| Text Bestätigung Betrieb | Wortlaut V-12, änderbar |

## 6. Funktionale Anforderungen

### 6.1 Tab «üK-Arbeiten» (AJ-47)

- Übersicht mit so vielen Karten wie konfiguriert: «üK-Arbeit 1 von 3» usw.
- Leere Karte: Knopf «Anlegen» erstellt die Arbeit mit der Vorlage (6.2) und öffnet sie.
- Belegte Karte zeigt: Thema, Hauptthema/üK, Abgabetermin (mit «noch x Tage» bzw. «überfällig», rein informativ), Status (Entwurf / Abgegeben), Zeichenzahl mit Zustand (zu kurz / im Rahmen / zu lang), Hinweis-Anzahl zu fehlenden Elementen (6.5).
- Aktionen: Öffnen, Lesen (Leseansicht), Exportieren (6.3), «Als abgegeben markieren» bzw. zurücknehmen, Löschen (mit Bestätigung, wie bei Journalen).
- Tastaturbedienbar, Fokusführung und Screenreader-Beschriftungen wie in den übrigen Ansichten.
- Eine geöffnete üK-Arbeit markiert in der Navigation «üK-Arbeiten» als aktiv (nicht «Journale»).

### 6.2 Vorlage und Editor (AJ-47)

Beim Anlegen entstehen diese Abschnitte, alle frei editierbar, mit Hilfetexten als Platzhalter (erscheinen nicht im Export):

| Abschnitt | Zählt zum Umfang | Platzhalter / Startinhalt |
|---|---|---|
| Vorwort | ja | Einleitung: Warum dieses Thema? Bezug zum Betrieb und zur eigenen Maschine, persönliche Motivation. |
| Zielformulierungen | ja | Pro Unterthema ein Ziel mit drei Sätzen nach V-09: «Ich zeige …» / «Ich erreiche das, indem …» / «Das Ziel ist erreicht, wenn …». Hinweis auf geeignete Verben. |
| Hauptteil | ja | Gliederung in Kapitel mit Überschriften (H2/H3), eigene Texte, Bilder, mindestens eine selbst erstellte Grafik, Quellen bei Fremdinformationen angeben. |
| Schlussfolgerung | ja | Ziele erreicht? Was nehme ich für die Arbeit im Betrieb mit? Persönliche Stellungnahme. |
| Quellenverzeichnis | nein | Gruppiert nach Bücher, Zeitschriften, Web-Adressen, Personen, Bilder, mit den Mustern aus V-13. |
| Anhang | nein | optional, z. B. Interviewfragen. Leerer Anhang wird im Export weggelassen. |

- Titelblatt, Inhaltsverzeichnis, Eigenständigkeitserklärung und Bestätigung Betrieb sind **keine** Editor-Abschnitte. Sie werden beim Export erzeugt (6.3).
- Oberhalb des Editors: Felder fürs Titelblatt (Hauptthema, üK, Klasse, Abgabetermin, Schule). Name aus dem Profil, mit Hinweis, wenn leer.
- Lernort fest auf «üK».
- Das Merkmal «zählt zum Umfang» ist pro Abschnitt umschaltbar (z. B. im Abschnittsmenü).
- Alle bestehenden Bausteine (Bilder mit Legende, Zeichnungen, Tabellen, Hinweisboxen, Weblink-Karten usw.) sind verfügbar.
- Abschliessen/Sperren abgeschlossener Journale (AJ-43) gilt sinngemäss für «Abgegeben».

### 6.3 Zeichenzähler (AJ-48)

- Anzeige in der Statusleiste, solange eine üK-Arbeit offen ist: z. B. «6 940 Zeichen · Rahmen 6 800–7 200».
- Zustand farblich **und** als Text (nicht nur Farbe, Kontrast beachten): «zu kurz (–x)», «im Rahmen», «zu lang (+x)».
- Detailansicht (Klick): Zeichen pro Abschnitt, gezählt/nicht gezählt, mit und ohne Leerzeichen.
- Gezählt wird der sichtbare Text der zählenden Abschnitte inklusive Überschriften, Tabelleninhalten, Listen und Bildlegenden. Nicht gezählt: Platzhalter, Bilder selbst, Inhalte von Zeichnungen, nicht zählende Abschnitte, alles automatisch Erzeugte (Titelblatt, Inhaltsverzeichnis, Erklärungen). Die exakte Regel als reine, getestete Funktion in `src/shared/` umsetzen, damit Editor und Export dieselbe Zahl liefern.
- Aktualisierung entprellt beim Tippen, keine spürbare Verzögerung im Editor.
- Nie blockierend.

### 6.4 Export einer üK-Arbeit (AJ-49)

Zwei Varianten, beide als DOCX und PDF:

| | **Druck** | **Digital (anonym)** |
|---|---|---|
| Zweck | Ausdruck im Doppel, gebunden (V-14) | Mail an den Instruktor im Word-Format (V-14, V-15) |
| Standardformat | PDF | DOCX |
| Name auf Titelblatt | ja | nein |
| «Verfasst von …» unter dem Hauptteil-Titel (V-04) | ja | nein |
| Unterschriftslinien | ja, mit Name der/des Lernenden | ja, ohne Namen |
| Dokumenteigenschaften (Autor, zuletzt geändert von) | Name oder leer | **leer** bzw. «Lernjournal» |
| Dateiname-Vorschlag | `uek-arbeit-1-<thema>.pdf` | `uek-arbeit-1-<thema>.docx` (ohne Personennamen) |
| Namen von Lehrpersonen | – | keine (Hinweis vor dem Export: Namen im Text selbst prüfen) |

Aufbau beider Varianten:

1. **Titelblatt** (V-07): «üK-Arbeit», Thema, Hauptthema/üK, Name Vorname (nur Druck), Klasse, Abgabetermin, Schule. Ohne Seitenzahl in der Fusszeile.
2. **Inhaltsverzeichnis** (V-08) über die Abschnittstitel und die Überschriften H2/H3 im Hauptteil, mit Seitenzahlen. Im PDF verlinkt und mit Lesezeichen. Im DOCX als Word-Inhaltsverzeichnis-Feld (wie Sammel-DOCX, Hinweis «beim ersten Öffnen mit F9 aktualisieren» ist zulässig, besser: Feld mit vorberechnetem Inhalt, falls machbar).
3. Vorwort, Zielformulierungen, Hauptteil, Schlussfolgerung.
4. **Eigenständigkeitserklärung** (V-11) mit Ort, Datum und Unterschriftslinie der/des Lernenden.
5. **Bestätigung Betrieb** (V-12) mit Ort, Datum und Unterschriftslinie der Berufsbildnerin/des Berufsbildners.
6. Quellenverzeichnis.
7. Anhang (nur wenn nicht leer).

Layout:

- Grundschrift in der eingestellten Grösse (Standard 12 pt) für Fliesstext, Listen und Tabellen. Überschriften grösser, Legenden dürfen kleiner sein, aber nicht unter 10 pt.
- Seitenzahlen ab der zweiten Seite.
- Bestehende Export-Logik (Bilder, Legenden mit Nummerierung, Bausteine, WebP → PNG) wiederverwenden. Dafür die heute feste Schriftgrösse (`DEFAULT_DESIGN`, 11 pt) für alle Exporte parametrisierbar machen, ohne das bestehende Ergebnis der anderen Exporte zu verändern (Golden-Tests).
- Exporthinweis zu Geschäftsgeheimnissen und Personendaten wie bei den übrigen Exporten.
- Nach dem Export: Zeichenzahl und gefundene Hinweise (6.5) als Zusammenfassung anzeigen, nicht blockierend.

### 6.5 Hinweise «verlangte Elemente» (AJ-52)

Unverbindliche Hinweise im Tab und im Editor, nie als Bewertung formuliert:

- Thema, Klasse, Abgabetermin oder Schule fehlt.
- Name im Profil fehlt (nur relevant für die Druckvariante).
- Vorwort, Zielformulierungen, Hauptteil, Schlussfolgerung oder Quellenverzeichnis ist leer.
- Keine Zeichnung und kein Bild im Hauptteil (Hinweis auf die selbst erstellte Grafik).
- Zeichenzahl ausserhalb des Rahmens.
- Bild ohne Legende (bestehender Qualitätshinweis).

### 6.6 Fachbuch (Ansicht)

- üK-Arbeiten erscheinen in Themen, Schlagwörtern, Fachbegriffen, Merkstellen, Volltextsuche und globaler Suche (Strg+F).
- Kennzeichnung «üK-Arbeit» in Trefferlisten und Leseansicht.
- Kategorien und Tags sind bei üK-Arbeiten wie bei Lernberichten freiwillig zuordenbar.
- Journal-Verknüpfungen und Links im Text zwischen Lernberichten und üK-Arbeiten sind erlaubt.

### 6.7 Ausschluss aus Lernbericht-Funktionen (AJ-46)

üK-Arbeiten erscheinen **nicht** in:

- der Ansicht «Journale» (Liste, Filter, Menüband-Filter),
- den Zählern der Startseite für Lernberichte (Anzahl, Entwürfe, Abgeschlossene, pro Lehrjahr/Semester) und «QV x von 12»,
- «Zuletzt bearbeitet» und «Weitere offene Entwürfe» der Startseite (Vorschlag: eigener kleiner Block «üK-Arbeiten» mit Platz, Thema und Abgabetermin),
- der QV-Vormerkung (Knopf, Kontextmenü, MCP-Werkzeuge) und der QV-Abgabe,
- den Vorschlägen «als Vorlage speichern»,
- dem Aufräumen unberührter neuer Journale nur dann, wenn das Verhalten für üK-Arbeiten nicht passt (prüfen: eine angelegte, aber nie bearbeitete üK-Arbeit darf verschwinden und den Platz wieder freigeben).

Die Ausschlüsse zentral umsetzen (eine Stelle im Service, die Lernbericht-Abfragen auf `kind = 'lernbericht'` einschränkt), statt an jeder der rund 60 Abfragen einzeln. Jede Abfrage auf `journal` beim Umsetzen durchgehen und bewusst entscheiden.

### 6.8 Exportansicht neu (AJ-50)

Drei klar getrennte Bereiche (z. B. Register oder Auswahl oben):

**A. QV-Abgabe**
- Inhalt: nur Lernberichte mit QV-Vormerkung. üK-Arbeiten sind nicht wählbar und nicht sichtbar.
- Zähler «x von mindestens 12» (Mindestzahl aus den Einstellungen), Warnung bei weniger, kein Sperren.
- Reihenfolge anpassbar (wie heute), Standard chronologisch.
- PDF als Abgabeformat für PkOrg, DOCX als bearbeitbare Variante.
- Hinweis: Abgabe zusammen mit der Aufgabenstellung **vor** der IPA.
- Sicherheitsnetz: Der Main-Prozess verwirft beim QV-Export jede übergebene ID, die keine vorgemerkte Lernbericht-ID ist (nicht nur der Renderer filtert).

**B. Fachbuch** (AJ-51, siehe 6.9)

**C. Eigene Auswahl**
- Der bisherige freie Sammelexport (z. B. für die Semesterbesprechung), mit Filtern und Reihenfolge wie heute.
- Lernberichte und üK-Arbeiten wählbar. Keine QV-Funktionen in diesem Bereich.

### 6.9 Fachbuch-Export (AJ-51)

- Inhalt: alle abgeschlossenen Lernberichte und alle üK-Arbeiten. Optional einbeziehbar: Entwürfe (gekennzeichnet), Archivierte.
- Jedes Journal genau einmal (keine Duplikate), auch bei mehreren Kategorien.
- Aufbau (Standard, siehe O-01):
  1. Titelseite («Fachbuch», Name, Lehrbetrieb, Beruf/Fachrichtung, Zeitraum, Exportdatum)
  2. Inhaltsverzeichnis über Kapitel und Journaltitel
  3. Kapitel je Kategorie (Handlungskompetenzbereiche a–g, danach eigene Kategorien in ihrer Sortierung). Ein Journal steht unter seiner ersten Kategorie, Journale ohne Kategorie unter «Weitere».
  4. Kapitel «üK-Arbeiten» (nach Platz 1…n), in der Druckvariante mit Namen
  5. Register: Schlagwörter, Fachbegriffe und Merkstellen mit Seitenzahlen (im PDF verlinkt). Kann als eigener Schritt nach Kapitel 1–4 folgen.
- Neuer Seitenanfang je Journal, Seitenzahlen, PDF mit Lesezeichen.
- PDF und DOCX.

## 7. Nicht-funktionale Anforderungen

- **Sicherheit:** Neue IPC-Kanäle mit Schema-Validierung (zod), keine Dateisystem- oder DB-Rechte im Renderer, Pfade nur über den bestehenden PathGuard bzw. native Dialoge.
- **Datenintegrität:** Migration in einer Transaktion, Test der Migration auf einem Projekt im Vorgängerformat, Sicherung vor der Migration wie bisher, `.ajournal`-Export/-Import und Wiederherstellung inklusive `uek_work` testen.
- **Barrierefreiheit:** vollständige Tastaturbedienung, sichtbarer Fokus, 200 % Zoom, Kontrastmodus, Zustände nie nur über Farbe.
- **Leistung:** Zeichenzähler und Tab-Übersicht ohne spürbare Verzögerung bei Projekten mit mehreren hundert Journalen.
- **Offline:** keine Netzwerkzugriffe durch die neuen Funktionen.
- **Texte:** Schweizer Hochdeutsch, «…», ss, keine Bewertungssprache.

## 8. Tickets (Vorschlag, Nummern anpassen)

| Ticket | Titel | Inhalt | Abhängig von |
|---|---|---|---|
| AJ-46 | Journal-Art und QV-Sperre | `journal.kind`, Migration, Trigger gegen QV-Vormerkung, zentrale Einschränkung der Lernbericht-Abfragen, Ausschlüsse nach 6.7, ADR | – |
| AJ-47 | Tab «üK-Arbeiten» | `uek_work`, Navigationseintrag, Kartenübersicht, Vorlage, Titelblatt-Felder, Einstellung «Anzahl», Startseiten-Block, Fachbuch-Kennzeichnung | AJ-46 |
| AJ-48 | Zeichenzähler | Zählfunktion in `src/shared/`, Merkmal je Abschnitt, Statusleiste und Detailansicht, Einstellungen Rahmen/Zählweise | AJ-47 |
| AJ-49 | Export üK-Arbeit | Schriftgrösse parametrisierbar, Titelblatt, Inhaltsverzeichnis H2/H3, Erklärungen mit Unterschriftslinien, Varianten Druck/anonym, DOCX und PDF | AJ-47, AJ-48 |
| AJ-50 | Exportansicht dreiteilig | Bereiche QV-Abgabe, Fachbuch, Eigene Auswahl, Main-seitige Prüfung beim QV-Export | AJ-46 |
| AJ-51 | Fachbuch-Export | Kapitel nach Kategorie, Kapitel üK-Arbeiten, Register (ggf. zweiter Schritt) | AJ-50 |
| AJ-52 | Hinweise verlangte Elemente | Hinweise nach 6.5 im Tab, Editor und nach dem Export | AJ-47, AJ-48 |

Pro Ticket: Funktion, Tests, Dokumentation (SPEC, BACKLOG, ggf. ENTWICKLUNG, QUELLEN, ABNAHME), `npm run check` grün.

## 9. Abnahmekriterien und Tests

**Datenbank / Service (Unit)**
- Eine üK-Arbeit lässt sich nicht für die QV vormerken: weder über den Service noch über ein direktes UPDATE (Trigger), noch über MCP, noch über `.ajournal`-Import mit manipuliertem Wert.
- Migration: bestehende Journale sind nach der Migration `lernbericht`, nichts geht verloren, Wiederherstellung einer alten Sicherung funktioniert.
- Lernbericht-Zähler und Journalliste enthalten keine üK-Arbeit. Fachbuch-Suche findet üK-Arbeiten.
- Zeichenzählung: Testfälle für Überschriften, Listen, Tabellen, Legenden, Platzhalter, nicht zählende Abschnitte, Leerzeichen und Umbrüche, Umlaute. Editor und Export liefern dieselbe Zahl.

**Export (Unit / Golden)**
- üK-DOCX: Grundschrift 12 pt, Titelblatt ohne Seitenzahl, Inhaltsverzeichnis vorhanden, Erklärungen mit Wortlaut aus den Einstellungen, Unterschriftslinien.
- Anonym-Variante: Profilname kommt **nirgends** vor, weder im Text noch in Kopf-/Fusszeilen noch in den Dokumenteigenschaften (`docProps/core.xml`, `app.xml`). Test durchsucht das entpackte DOCX und das PDF nach dem Namen.
- QV-Export mit einer untergeschobenen üK-Arbeits-ID: die ID wird verworfen.
- Fachbuch-Export: jedes Journal genau einmal, üK-Arbeiten im eigenen Kapitel.
- Bestehende Golden-Tests der übrigen Exporte bleiben unverändert (Standardschrift 11 pt).

**Ende-zu-Ende (Playwright/Electron)**
- Tab öffnen, üK-Arbeit 1 anlegen, Titelblatt ausfüllen, Text schreiben, Zeichenzähler wechselt von «zu kurz» zu «im Rahmen», Bild einfügen, Neustart übersteht alles.
- Die üK-Arbeit ist in «Journale» nicht sichtbar, im Fachbuch sichtbar, in der QV-Abgabe nicht wählbar.
- Export Druck-PDF und anonymes DOCX.

**Manuell**
- DOCX in Word 365 öffnen: Inhaltsverzeichnis, Seitenzahlen, 12 pt, Bilder, Unterschriftslinien.
- Ausdruck des PDF auf A4 prüfen (Ränder, Bindung).

## 10. Offene Punkte

| ID | Frage | Vorgeschlagener Standard bis zur Klärung |
|---|---|---|
| O-01 | Gliederung des Fachbuch-Exports: nach Kategorien a–g oder chronologisch nach Lehrjahr? | Nach Kategorien a–g (folgt dem Bildungsplan). Chronologisch als spätere Option. |
| O-02 | Zeichen mit oder ohne Leerzeichen? Der Leitfaden legt es nicht fest. | Beide Werte anzeigen. Massgeblich für den Rahmen standardmässig «mit Leerzeichen» (entspricht der üblichen Word-Angabe «Zeichen (mit Leerzeichen)»), in den Einstellungen umschaltbar. Bei den üK-Instruktor\*innen klären. |
| O-03 | Ist der Leitfaden von 2019 noch aktuell, gibt es kantonale Ergänzungen? | Mit Leitfaden 2019 umsetzen, Zahlen und Erklärungstexte sind ohnehin konfigurierbar. |
| O-04 | Bindungsrand im Druck-PDF? | Kein zusätzlicher Bindungsrand (2,5 cm Rand reicht für Spiral- oder Klemmbindung). Bei Rückmeldung aus dem Pilot nachrüsten. |
