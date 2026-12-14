# Dot – Maskottchen von Lernjournal

Dot ist ein schwarzer Rasterpunkt mit weissem Gesicht. Er reagiert, indem Cyan, Magenta und Gelb hinter ihm hervortreten (Passerversatz).

## Dateien

| Datei | Inhalt |
|---|---|
| `dot-entwurf.svg` | Freigegebener Entwurf (Stand 2026-12-14): 14 Ausdrücke und 7 Animationsreihen als Schlüsselbilder. **Gestaltungsvorlage**, nicht direkt für die App. |
| `vorschau-ausdruecke.png` | Gerenderte Vorschau der Ausdrücke |

## Was aus dem Entwurf gilt (Gestaltung)

- Koordinatensystem pro Ausdruck: Zelle 200 × 200, Dot-Mittelpunkt (100, 95), Radius 60.
- Gesicht: «Glanzaugen» aus weissem Ring, schwarzer Pupille und weissem Lichtpunkt; Mund, Brauen und geschlossene Augen als weisse Formen bzw. Striche (Strichbreite 5, runde Enden).
- Farben: K `#000000`, C `#00A0E3`, M `#E5007E`, Y `#FFED00`, Gesicht `#FFFFFF`; CMY mit `mix-blend-mode: multiply`.

## Farbversatz pro Ausdruck (aus dem Entwurf ausgelesen)

Winkel im Uhrzeigersinn ab 12 Uhr (0° = oben, 90° = rechts, 180° = unten). Abstand = Versatz des Farbkreises gegenüber Dot.

| Ausdruck | Radius | Cyan | Magenta | Gelb |
|---|---|---|---|---|
| neutral | 60 | – | – | – |
| freudig | 60 | 6 px @ −60° | 6 px @ 60° | 6 px @ 180° |
| stolz | 64 | 9 px @ 0° | 9 px @ 120° | 9 px @ −120° |
| neugierig | 60 | 6 px @ 60° | – | – |
| überrascht | 60 | 12 px @ 0° | 12 px @ 120° | 12 px @ −120° |
| konzentriert | 57 × 63 (Ellipse) | – | – | – |
| verwirrt | 60 | 7 px @ 30° | 4 px @ −150° | 9 px @ −60° |
| mitfühlend | 54 | – | – | 5 px @ 180° |
| zwinkern | 60 | – | 6 px @ 90° | – |
| schläfrig | 60 | – | – | – |
| schlafend | 60 | – (dazu «z z z») | – | – |
| begeistert | 60 | 10 px @ −60° | 10 px @ 60° | 10 px @ 180° |
| klein | 18 | – | – | – |
| ruhig | 60 | Cyan-Ring (Kontur, kein Versatz) | – | – |

Die Animationsreihen (blink, freude, staunen, schlaf, rosette, tonwert, passer) im Entwurf zeigen Ablauf und Zwischenstände; Zeiten siehe unten.

## Umsetzung in der App: «Rig» statt Einzelbilder

Im Entwurf sind die Augen je nach Ausdruck unterschiedlich aufgebaut (Ellipsen, Pfade mit verschiedenen Befehlen, Linien). Direktes Überblenden der Formen würde springen. Darum baut der Code Dot aus **festen Bauteilen** nach, deren Werte sich ändern (Abschätzung aus dem Entwurf, Ticket AJ-52):

| Bauteil | Aufbau | Animiert über |
|---|---|---|
| Körper K | Ellipse | `rx`, `ry` (Tonwert, Stauchen/Strecken) |
| Farbkreise C, M, Y | je ein Kreis hinter K | `transform: rotate(Winkel) translateY(−Abstand)`, Deckkraft |
| Auge (je links/rechts) | weisser Ring, Pupille, Lichtpunkt | Position (Blickrichtung), Grösse |
| Oberlid (je Auge) | schwarze Fläche über dem Auge | Höhe → halb offen (schläfrig, konzentriert, stolz), zu (blinzeln) |
| Unterlid/Wange (je Auge) | schwarze Fläche unter dem Auge | Höhe → lachende Augen (freudig) |
| Geschlossenes Auge | weisser Bogen | Deckkraft, Krümmung (schlafend, ruhig, zwinkern) |
| Brauen | je ein Pfad mit gleichem Aufbau | Position, Neigung, Deckkraft |
| Mund | ein Pfad mit **festem** Befehlsaufbau für alle Formen (Lächeln, offen, «o», Welle) oder kurze Überblendung zwischen Formen | `d`, Deckkraft |
| Zusätze | «z», Funken | Deckkraft, Position |

Der Entwurf bleibt die Vorlage für das Aussehen: Die Werte der Bauteile werden so gewählt, dass jeder Ausdruck dem Entwurf entspricht (Vergleich per Screenshot-Test).

## Zeiten (Vorschlag)

| Animation | Auslöser | Dauer |
|---|---|---|
| Blinzeln | zufällig alle 4–7 s im Leerlauf | 150 ms |
| Ausdruckswechsel | jeder Wechsel | 250 ms, ease-out, Farbkreise leicht nachlaufend |
| Staunen | Überraschung | 400 ms |
| Rosette | Meilenstein | 900 ms |
| Passer-Wackler | keine Suchtreffer | 400 ms |
| Tonwert | lange Pause / Rückkehr | 600 ms |
| Atmen | Pause der Schreibzeit | 4 s, Schleife |

Reduzierte Bewegung (Windows-Einstellung): keine Animation, direkt der Endzustand.

## Offene Punkte zur Gestaltung

- «konzentriert» und «schläfrig» sehen sich sehr ähnlich (beide halb geschlossene, flache Lider). Unterscheidung schärfen, z. B. «konzentriert» mit leicht gesenkten, geraden Brauen und kleinem geraden Mund, «schläfrig» mit runderen, hängenden Lidern.
- «stolz» (halbe Lider und schiefes Lächeln) kann als «überheblich» gelesen werden. Für Meilensteine eher lachende, geschlossene Augen.
- Kleine Grössen (unter ~32 px): Lichtpunkt und Ring gehen verloren → «Mini-Dot» nur mit Pupillen.
- Dunkelmodus: schwarzer Dot auf dunklem Grund braucht einen feinen hellen Rand oder einen sichtbaren Farbversatz.
- Windows-Benachrichtigungen: PNG-Bilder per Skript aus dem Rig erzeugen (`scripts/render-dot.mjs`), mit hellem Rand, damit sie auch im Dunkelmodus sichtbar sind.
