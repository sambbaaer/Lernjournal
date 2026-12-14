# Dot – wann welche Animation

Diese Übersicht beschreibt das Verhalten, das im Code umgesetzt ist (`src/renderer/src/dot/dot-triggers.ts`). Ausprobieren: `assets/dot/vorschau.html` im Browser öffnen.

## Grundsätze

1. **Dot erscheint unten rechts.** Im Standard darf er auf der Startansicht sitzen bleiben. Bei «Lebendig» ist er zusätzlich in den Übersichten für Journale, üK-Arbeiten und Fachbuch sichtbar.
2. **Schreib-Peek statt hartem Verschwinden.** Beim Schreiben in einem Journal zieht sich Dot standardmässig an den unteren Rand zurück und schaut als leicht angeschnittener Kreis ins Bild (abschaltbar unter «Einstellungen → Dot»). Ein Klick holt ihn hervor und zeigt Zeichenanzahl und/oder Tipp. Eine offene Sprechblase schliesst beim ersten Tastenanschlag.
3. **Weiche Übergänge.** Bei Tab- und Ansichtswechseln blendet Dot sanft aus statt abrupt zu verschwinden (bei «Animationen reduzieren» stark verkürzt).
4. **Nie bei Fehlern.** Ist eine Fehlermeldung sichtbar, zeigt sich Dot gar nicht, auch nicht auf Klick.
5. **Nie in Exporten.** Word, PDF und `.ajournal` enthalten Dot nie.
6. **Frei konfigurierbar in jedem Modus.** Grösse, CMY-Intensität (`Aus` · `Dezent` · `Deutlich`), Blinzeln, lebendige Gesichtszüge, Einschlafzeit, Schreib-Peek, Klick-Aktion, Übersichtstipps und einzelne Auslöser lassen sich im eigenen Einstellungstab «Dot» unabhängig vom Grundmodus anpassen.
7. **Einstellung:** `Lebendig` · `Standard` · `Nur Meilensteine` · `Aus`. Dot fragt auf der Startseite einmal nach der gewünschten Häufigkeit.
8. **Bewegung reduzieren** (Windows): keine Animation, Dot wechselt direkt in den Endzustand.

## CMY und Gesichtszüge bei «Lebendig»

Im Modus «Lebendig» bewegt sich der CMY-Farbsaum nur noch dezent (wenige Pixel Passerhauch alle 6,4 Sekunden, frei anpassbar auf «Aus» oder «Deutlich»). Die eigentliche Lebendigkeit kommt aus den Gesichtszügen: Blinzeln, Doppelblinzeln, Umschauen nach links/rechts, kurzes Zwinkern, gelegentliches Gähnen und Einschlafen bei Leerlauf (Standard 3 Minuten bei «Lebendig», konfigurierbar). Bei reduzierter Bewegung entfallen Schleifen und Leerlauf-Bewegungen.

Nach 3,5 Sekunden in einer Übersicht kann Dot einen passenden Tipp geben. Der Wechsel in eine andere Ansicht bricht die Wartezeit ab. Die Regeln für Ruhephasen und die tägliche Sperre pro Übersicht bleiben wirksam.

## Arten von Reaktionen

| Art | Wann erlaubt | Beispiel |
|---|---|---|
| **Antwort** | bei direktem Klick sofort, bei leerem Suchergebnis erst in ruhiger Ansicht. «Aus» und Fehler haben Vorrang | Klick auf Dot, Suche ohne Treffer |
| **Schreibzeit** | immer (ausser «Aus» oder Fehler) | Start, Pause, Ende des Timers |
| **Meilenstein** | in allen Modi ausser «Aus», wartet, bis nicht mehr getippt wird oder kein Dialog offen ist | 1., 6., 12. abgeschlossenes Journal |
| **Hinweis** | im Standard und bei «Lebendig», nicht beim Tippen/Lesen/Vollbild/Dialog | «Magst du weiterschreiben?» |
| **Stimmung** | im Standard und bei «Lebendig», nicht beim Tippen/Lesen/Vollbild/Dialog; ohne Sprechblase | Dot freut sich nach dem Export |

## Ereignisse und Reaktionen

| Ereignis (`emit`) | Wann melden | Art | Animation → Ausdruck | Sprechblase |
|---|---|---|---|---|
| `erster-start` | Nach dem Einrichten des ersten Lernjournals, einmalig | Meilenstein | erscheinen → freudig | «Hallo, ich bin Dot! …» (12 s) |
| `startansicht` | Startansicht wird angezeigt (Projekt offen) | – | siehe nächste drei Zeilen | – |
| ↳ letztes Journal ≥ 14 Tage her | | Hinweis (max. alle 7 Tage) | tonwert-auf → freudig | «Schön, dass du wieder da bist! …» |
| ↳ Entwurf vorhanden | | Hinweis (max. alle 12 h) | erscheinen → neugierig | «Magst du an «…» weiterschreiben?» |
| ↳ sonst | | Stimmung | erscheinen → neutral, sitzt und blinzelt | – |
| `keine-journale` | Projekt hat noch kein Journal (Startansicht) | Hinweis (max. täglich) | erscheinen → neugierig | «Noch kein Journal. Was hast du diese Woche zum ersten Mal gemacht?» |
| `keine-treffer` | Suche (Titelleiste, Fachbuch) liefert nichts | Antwort | passer → verwirrt | – (die Suche sagt es selbst) |
| `journal-angelegt` | Neues Journal angelegt, Anzahl 1–3 | Hinweis | staunen → freudig | «Los geht’s! Beginn mit dem Auftrag …» (6 s) |
| | ab dem 4. Journal | Stimmung | freude → freudig | – |
| `journal-abgeschlossen` | Journal als abgeschlossen markiert, Anzahl = Meilenstein | Meilenstein | **rosette** → stolz | Meilensteintext (9 s) |
| | Reflexion leer | Hinweis (max. täglich) | erscheinen → mitfühlend | «Die Reflexion ist noch leer …» |
| | sonst | Stimmung | freude → freudig | – |
| `erinnerung-faellig` | Journal-Erinnerung (Infoleiste) erscheint | Stimmung | erscheinen → mitfühlend | – (die Infoleiste spricht) |
| `schreibzeit-start` | Timer gestartet | Schreibzeit | erscheinen → konzentriert, dann weg | «Schreibzeit läuft. Ich halte mich zurück.» (3 s) |
| `schreibzeit-pause` | Pause beginnt | Schreibzeit | **atmen** oder bei «Lebendig» CMY-Versatz → ruhig | «Pause! Kurz aufstehen …» (bleibt bis «Weiter») |
| `schreibzeit-weiter` | Pause vorbei | Schreibzeit | aufwachen → konzentriert, dann weg | – |
| `schreibzeit-ende` | Timer abgelaufen | Schreibzeit | freude → freudig | «Geschafft: 25 Minuten Schreibzeit …» (8 s) |
| `leerlauf` | **automatisch**: 10 Min. keine Eingabe, Dot sitzt auf der Startansicht | Stimmung | einschlafen → schlafend (z z z) | – |
| `wieder-aktiv` | **automatisch**: erste Eingabe nach dem Einschlafen | Stimmung | aufwachen → neutral | – |
| `dot-angeklickt` | **automatisch**: Klick auf Dot | Antwort | freude → zwinkern | Tipps reihum (Auftrag, Durchführung, Reflexion, Bilder, Strg+F, Ausblenden) |
| `fachbegriff-des-tages` | Startansicht, Begriff aus den Fachbegriff-Karten | Hinweis (max. alle 20 h) | erscheinen → neugierig | «Fachbegriff des Tages: «…». Weisst du, was er bedeutet?» |
| `update` | Erster Start nach einem Update | Meilenstein | staunen → begeistert | «Neu in Version …: …» (10 s) |
| `export-fertig`, `import-fertig` | Word/PDF/.ajournal erstellt bzw. Import fertig | Stimmung | freude → freudig | – |

**Meilensteine:** Standard 1, 6 und 12 abgeschlossene Journale. Die Zahlen und die QV-Mindestzahl kommen über `config` aus der App und sind nicht im Code festgelegt.

## Was Dot von selbst erkennt

`DotProvider` beobachtet selbst:
- **Tippen** in Editor, Eingabefeldern und `contenteditable` (Tastatur)
- **Leerlauf** (10 Minuten ohne Maus/Tastatur/Mausrad)
- **Offene Dialoge** (`<dialog open>`)

Die App übergibt als Props: Einstellung, Startansicht ja/nein, Lesemodus, Vollbild, sichtbarer Fehler, Schreibzeit aktiv.

## Wann Dot wieder geht

- Sprechblase ausgeblendet (Zeit abgelaufen oder geschlossen) → nach 1,2 s weg, ausser er darf sitzen bleiben (Startansicht).
- Reaktion ohne Sprechblase → nach Animation + 4 s weg (gleiche Ausnahme).
- Sofort weg bei: Tippen (ausser Antwort/Schreibzeit), Lesemodus, Vollbild, Fehler, Schreibzeit startet, Startansicht verlassen (ohne Sprechblase), Einstellung «Aus».

## Animationen im Überblick

| Animation | Dauer | Ablauf |
|---|---|---|
| blinzeln | 160 ms | automatisch alle 4–7 s, nur mit offenen Augen und wenn nichts anderes läuft |
| doppelblinzeln | 380 ms | zwei schnelle Blinzler hintereinander (Leerlauf-Mimik) |
| umschauen-links / -rechts | 1,17 s | Blick schweift neugierig zur Seite und kehrt zurück (Leerlauf-Mimik) |
| zwinkern-kurz | 810 ms | kurzes freundliches Zwinkern mit Lächeln (Leerlauf-Mimik) |
| gaehnen | 1,21 s | schläfriges Gähnen, dann blinzelnd zurück (Leerlauf-Mimik) |
| erscheinen | 420 ms | wächst aus dem Nichts, leichtes Überschwingen |
| verschwinden | 310 ms | kurz anschwellen, wegschrumpfen |
| freude | 470 ms | Mund kommt, Wangen heben sich, Farben treten hervor, kurz breit, dann rund |
| staunen | 460 ms | stauchen (Augen zu), strecken (Farben springen raus), überrascht |
| einschlafen | 1,9 s | Lider schwer, Augen zu, «z z z» |
| aufwachen | 740 ms | schläfrig, kurz blinzeln, wach |
| rosette | 2,9 s | Farben treten heraus, Rosette um den kleinen Dot, Drehung, zurück, stolz mit Funken |
| tonwert-ab | 750 ms | schrumpft (heller Tonwert) |
| tonwert-auf | 790 ms | wächst zurück und freut sich |
| passer | 0,9 s | Farbkreise ruckeln wie ein Passerfehler und rasten ein |
| atmen | 500 ms + Schleife | ruhig, atmet alle 4 s, Cyan-Ring pulsiert |
