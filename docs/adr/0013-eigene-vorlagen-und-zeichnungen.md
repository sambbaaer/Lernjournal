# ADR 0013 – Eigene Vorlagen, Zeichnungen und berechnete Akzentfarben

**Status** angenommen am 07.12.2026.

## Eigene Vorlagen

Schema v8 (ursprünglich als v7 geplant; v7 ist die mit 0.2.0 ausgelieferte Version «Neue Editor-Bausteine») ergänzt die Tabelle `journal_template` (Name, Beschreibung, Basisvorlage, Abschnitte als JSON) und in `project` die Spalten `default_template` und `dismissed_template_suggestions`. Vorlagen gehören damit zum Projekt: Sie reisen mit `.ajournal` und Sicherungen und gelten auf jedem Computer. Der Archivimport prüft Vorlagenabschnitte mit denselben Inhaltsregeln wie Journale.

Ein Journal aus einer eigenen Vorlage speichert als `template` weiterhin die mitgelieferte Basisvorlage. So bleiben Schema-v4-Constraint, Listenanzeige und Hilfetexte unverändert; die eigenen Abschnitte stehen wie bei jedem Journal in `sections_json`.

Der Vorschlag «als Vorlage speichern» vergleicht nur die Abschnittsfolge (Überschriften, normalisiert), nie den Inhalt. Haben mindestens drei der letzten zwanzig nicht archivierten Journale dieselbe Folge, die zu keiner mitgelieferten oder eigenen Vorlage passt, erscheint ein Hinweis. «Nicht mehr vorschlagen» merkt sich die Folge im Projekt.

## Zeichnungen

Zeichnungen sind ein eigener Editor-Knoten `drawing` mit einer kleinen Vektorbeschreibung (Formen, Zahlen, Farben `#rrggbb`) als Attribut – keine Datei im Ordner `media`. Gründe: jederzeit bearbeitbar, keine verwaisten Dateien, kein Bildimport-Pfad mit Bytes-Prüfung nötig, und Duplizieren, Vorlagen und Übergabe funktionieren ohne Sonderfälle.

Die Beschreibung ist eine Whitelist (zod, `src/shared/drawing.ts`) und wird im Hauptprozess vor dem Speichern geprüft. SVG entsteht immer aus diesen Daten, nie aus gespeichertem Markup; Text wird maskiert. Bildschirm und Export verwenden dieselbe Elementliste. PDF bettet das SVG als Vektor ein. Für Word rastert ein verborgenes, abgeschottetes Fenster (wie bei WebP) das SVG in doppelter Auflösung als PNG; schlägt das fehl, erscheint «[Zeichnung fehlt]» mit Hinweis statt eines Abbruchs.

Grenzen: 400 Formen je Zeichnung, 3000 Koordinaten je Freihandlinie, Zeichenfläche bis 1600 × 1200.

Die überarbeiteten Druck-Bausteine zeigen das Prinzip eines Bogenoffset-Druckwerks. Feucht- und Farbauftragswalze berühren den Plattenzylinder. Gegenläufige Zylinder übertragen die Farbe über das Gummituch, und die eingezeichnete Bogenbahn verläuft tangential zwischen Gummituch- und Druckzylinder. Walzen im Farbwerk bilden eine zusammenhängende Kette. Die Drehrichtung jeder Walze und jedes Zylinders ist einzeln einstellbar. [Heidelberg zum Bogenoffset](https://www.heidelberg.com/global/media/global_media/investor_relations/news/2013_8/1307_heidelberg_listing_prospectus.pdf#page=118) · [Heidelberg zum Feuchtwerk](https://www.heidelberg.com/us/media/local_media/services___training_and_consulting/pdf/PMCA_Quality_Print_Chemistry.pdf)

## Akzentfarben

Die Akzentfarben sind als Farbfächer mit PMS-Nummer und Name hinterlegt (Assistent und Einstellungen zeigen dieselbe Liste). Die Oberflächenfarben (Text, Knöpfe, Auswahl, hell/dunkel) werden beim Start aus dem Referenzton in OKLCH berechnet und als `<style>` eingefügt. Ein Unit-Test prüft für jede Farbe die WCAG-Kontraste. Neue Farben brauchen so nur einen Eintrag in `accent-color.ts`. Nummern und Namen sind ein Augenzwinkern und keine verbindliche Farbreferenz.
