# ADR 0014 – Fachbegriffe automatisch erkennen

**Status** angenommen am 08.12.2026.

## Kontext

Das Fachbuch soll mehr sein als Kategorien, Schlagwörter und Volltext. Lernende vergeben selten Schlagwörter; trotzdem schreiben sie laufend über dieselben Fachbegriffe (Gummituch, Passer, Makulatur …). Gewünscht ist eine automatische Erkennung, die im Hintergrund Verweise erzeugt, abschaltbar ist und den Lernenden **keine Liste aller gesuchten Begriffe** zeigt. Die App bleibt offline und ohne KI (SPEC, AGENTS.md).

## Entscheid

- **Mitgeliefertes Verzeichnis statt Online-Abfrage.** Die Begriffe stammen aus dem Glossar «Ben-Wiki» der BiPla-Datenbank und aus Dossierbegriffen des Lexikons von Lern mit Ben (QUELLEN Q10). Sie wurden beim Entwickeln über deren MCP-Zugänge gelesen, kuratiert und als Textdateien unter `scripts/fachwissen/` abgelegt. `node scripts/fachwissen/generate.mjs src/shared/fachwissen/begriffe.ts` erzeugt daraus TypeScript. Die App ruft nie einen Dienst auf.
- **Leistungsziele wörtlich.** `src/shared/fachwissen/bildungsplan.ts` enthält nur die Leistungsziele, auf die ein Begriff verweist, mit Kennung, Lernort, K-Stufe und Wortlaut aus BiPla. Die Zuordnung Begriff → Ziel ist ein Hinweis («keine amtliche Zuordnung»).
- **Erkennung ohne Statistik.** `erkenneBegriffe()` sucht Wortformen mit Unicode-Wortgrenzen und deutschen Endungen. Abkürzungen und gemischte Schreibweise müssen exakt passen, sonst nur der Anfangsbuchstabe («Nutzen» ja, «nutzen» nein), ß gilt als ss. Mehrdeutige Formen (z. B. «Register», «Dichte») werden nicht aufgenommen – lieber ein Treffer weniger als ein falscher.
- **Im Hauptprozess, nicht gespeichert.** `FachwissenService.scan()` liest Titel, Abschnitte und Bildlegenden und hält das Ergebnis je Journal und `updated_at` im Speicher. Kanal `fachwissen:scan` liefert nur `{id, terms[]}`. Nichts davon landet in der Datenbank, in `.ajournal` oder in Sicherungen; ein neues Verzeichnis wirkt ohne Migration.
- **Nur Gefundenes sichtbar.** Fachbuch (Bereich «Fachbegriffe») und Journal («Fachbegriffe in diesem Journal», «Passt dazu») zeigen ausschliesslich Begriffe, die in eigenen Journalen vorkommen. «Siehe auch» ist nur anklickbar, wenn der Begriff ebenfalls vorkommt.
- Die Fachbegriff-Karte zeigt Kurzerklärung, verwandte Begriffe und Bildungsplan-Hinweise innerhalb von Lernjournal. Die Herkunft des mitgelieferten Begriffsbestands ist in QUELLEN.md dokumentiert.
- **Abschaltbar.** Einstellung «Fachbegriffe automatisch erkennen» (Gerätevorliebe, Standard an). Ausgeschaltet wird nicht gesucht und nichts angezeigt.

## Folgen

- Das Verzeichnis veraltet nicht von selbst; Erweiterungen sind ein Release (Textdatei ergänzen, Skript laufen lassen, Tests).
- Fachrichtung Print steht im Vordergrund (SPEC); Siebdruck und Printmediatechnik bleiben vorerst dünn.
- Falsche Treffer sind möglich. Die Hinweise sind als solche beschriftet und wirken sich auf nichts aus (keine Schlagwörter, keine Links in der Datenbank).
