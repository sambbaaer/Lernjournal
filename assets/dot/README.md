# Dot – Maskottchen von Lernjournal

Dot ist ein schwarzer Rasterpunkt mit weissem Gesicht. Er reagiert, indem Cyan, Magenta und Gelb hinter ihm hervortreten (Passerversatz).

**Stand 2026-12-14:** Figur, Animationen und Regeln sind umgesetzt und getestet (`src/renderer/src/dot/`). Lokal fehlt nur noch das Einbinden in die App: siehe [EINBINDEN.md](EINBINDEN.md). Wann Dot was tut: [ANIMATIONEN.md](ANIMATIONEN.md).

## Dateien

| Datei | Inhalt |
|---|---|
| `dot-entwurf.svg` | Freigegebener Entwurf: 14 Ausdrücke, 7 Animationsreihen. **Gestaltungsvorlage**, nicht in der App verwendet. |
| `vorschau-ausdruecke.png` | Entwurf gerendert |
| `vorschau.html` | **Zum Ausprobieren:** alle Ausdrücke, Animationen und Ereignisse mit demselben Code wie die App (Doppelklick, kein Server nötig). Erzeugt. |
| `vorschau-rig.png` | Alle Ausdrücke aus dem Rig (zum Vergleich mit dem Entwurf). Erzeugt. |
| `toast/dot-<ausdruck>-<grösse>.png` | Bilder für Windows-Benachrichtigungen, 48/96/192 px, transparent, heller Rand. Erzeugt. |
| `ANIMATIONEN.md` | Wann welche Animation (Verhalten in Worten) |
| `EINBINDEN.md` | Anleitung und Prompt für das Einbinden in die App |

Erzeugte Dateien neu erstellen (nach Änderungen am Rig): `node scripts/render-dot.mjs` (braucht `npx playwright install chromium` oder einen Chromium-Pfad in `LJ_CHROMIUM`).

## Aufbau: Rig statt Einzelbilder

Im Entwurf sind die Augen je nach Ausdruck unterschiedlich gezeichnet. Direktes Überblenden würde springen. Darum baut der Code Dot aus **festen Bauteilen** nach; ein Ausdruck ist nur ein Satz Zahlen (`DOT_POSES` in `dot-rig.ts`):

| Bauteil | Aufbau | Bewegt über |
|---|---|---|
| Figur | ganze Gruppe | Grösse (Tonwert, erscheinen/verschwinden) |
| Körper K | Kreis, Radius 60 | Stauchen/Strecken (Gesicht folgt) |
| Farbkreise C, M, Y | je ein Kreis hinter K, untereinander «multiplizieren» | Richtung, Abstand, Grösse, Deckkraft |
| Auge (links/rechts) | weisser Augapfel, Pupille mit Lichtpunkt | Lage, Grösse, Blickrichtung |
| Oberlid | schwarze Fläche, auf den Augapfel zugeschnitten | Höhe und Neigung → halb offen, zu, Blinzeln |
| Unterlid | schwarze Ellipse von unten | lachende Augen |
| geschlossenes Auge | weisser Bogen | Form ⌒ / ‿ / Strich, Deckkraft |
| Brauen | weisser Bogen | Lage, Neigung, Krümmung, Deckkraft |
| Münder | 7 Formen übereinander | Überblendung (nur einer sichtbar) |
| Zusätze | «z z z», Funken, Cyan-Ring | Deckkraft, eigene Schleifen |

Alle Bewegungen laufen über CSS `transform` und `opacity` (flüssig, GPU-freundlich). Ein Test stellt sicher, dass jedes Bauteil in jedem Ausdruck gleich aufgebaut ist.

## Farbversatz pro Ausdruck (aus dem Entwurf)

Winkel im Uhrzeigersinn ab 12 Uhr (0° = oben, 90° = rechts, 180° = unten).

| Ausdruck | Grösse | Cyan | Magenta | Gelb |
|---|---|---|---|---|
| neutral | 60 | – | – | – |
| freudig | 60 | 6 px @ −60° | 6 px @ 60° | 6 px @ 180° |
| stolz | 64 | 9 px @ 0° | 9 px @ 120° | 9 px @ −120° |
| neugierig | 60 | 6 px @ 60° | – | – |
| überrascht | 60 | 12 px @ 0° | 12 px @ 120° | 12 px @ −120° |
| konzentriert | 57 × 63 | – | – | – |
| verwirrt | 60 | 7 px @ 30° | 4 px @ −150° | 9 px @ −60° |
| mitfühlend | 54 | – | – | 5 px @ 180° |
| zwinkern | 60 | – | 6 px @ 90° | – |
| schläfrig | 60 | – | – | – |
| schlafend | 60 | – (dazu «z z z») | – | – |
| begeistert | 60 | 10 px @ −60° | 10 px @ 60° | 10 px @ 180° |
| klein | 18 | – | – | – |
| ruhig | 60 | Cyan-Ring | – | – |

## Abweichungen vom Entwurf (bewusst)

- **konzentriert** hat einen kleinen geraden Mund und flachere Lider, damit er sich von «schläfrig» unterscheidet und nicht grimmig wirkt.
- **zwinkern** hat ein kleines Lächeln (wirkt sonst ausdruckslos).
- **Dunkelmodus:** feiner heller Rand um Dot; die Farbkreise mischen sich nur untereinander, nicht mit dem dunklen Hintergrund.

## Offen

- **«stolz»** (halbe Lider, schiefes Lächeln) kann überheblich wirken. Falls das im Pilot auffällt, in `DOT_POSES.stolz` die Lider öffnen (`lid: 0`) und `mouth: 'grin'` setzen.
- **Sehr kleine Grössen** (unter ~32 px): Lichtpunkt und Ring gehen verloren. Dot wird in der App mit 72 px gezeigt; für kleinere Einsätze (z. B. Taskleisten-Markierung) kein Gesicht verwenden.
