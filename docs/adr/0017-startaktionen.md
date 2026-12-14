# ADR 0017 – Startaktionen unter Windows

Angenommen am 14.12.2026, AJ-57 bis AJ-61. Ergänzt ADR 0008 zur Store-Verteilung.

Die installierten Varianten registrieren `lernjournal` beim Installieren. Das MSIX verwendet `windows.protocol`, NSIS schreibt unter HKCU und entfernt beim Deinstallieren den eigenen Eintrag. Die portable Variante registriert nichts. Die globale Builder-Option `protocols` erzeugt in Version 26.18.0 einen weiteren MSIX-Eintrag und wird deshalb weggelassen.

Kaltstart und weitere Aufrufe nutzen denselben Vergleich mit fest definierten Zeichenketten. Die einzigen Nutzdaten sind die Aktionsnamen. Insbesondere sind interne Journal- und Schlagwortlinks, Parameter, Pfade im Protokoll und frei wählbare Befehle ausgeschlossen. Eine begrenzte Warteschlange überbrückt den Start und offene Dialoge. Die Oberfläche bekommt über `lj:launch-action` ein Signal und holt die Aktion über den validierten Aufruf `app:takeLaunch` ab.

Der Hauptprozess behandelt die drei Schreibzeitaktionen ausschliesslich nach einer beendeten Schreibphase. Die Windows-Benachrichtigung überlässt «Später» dem System. Die Sprungliste enthält genau zwei Aufgaben ohne Verlauf. Für die Benachrichtigung im Hauptfenster bleibt der Klick auf den Text erhalten.

Die einzige neue externe Adresse öffnet auf ausdrücklichen Klick die Windows-Fokuseinstellungen. Der Hauptprozess wählt eine feste Systemadresse. Die Oberfläche kann keine Adresse übermitteln.
