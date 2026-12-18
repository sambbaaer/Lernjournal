# ADR 0018 – Windows-Modul für Store-Pakete

Angenommen am 14.12.2026, AJ-65 bis AJ-67. Die SQLite-Entscheidung aus ADR 0001 bleibt bestehen.

## Vergleich

| Kriterium | WinApp CLI mit C++-Vorlage | Eigenes Node-API-Modul |
|---|---|---|
| Build | [create-addon](https://github.com/microsoft/WinAppCli/blob/main/docs/usage.md#node-create-addon) generiert binding.gyp und C++-Beispiele mit zusätzlichen npm-Abhängigkeiten | Ein C++-Übersetzungsmodul, direktes Node-API, vorhandenes node-gyp und Electron-Header |
| Windows-CI | Zusätzliche CLI und SDK-Konfiguration für das Erzeugen der Vorlage | MSVC, Python und Windows SDK auf windows-latest |
| Laufzeit | Abhängig von den verwendeten APIs und der Vorlage | Betriebssystem-APIs über C++/WinRT, statische C++-Laufzeit |
| Grösse und Wartung | Breitere Vorlage, nützlich für weitere Windows-App-SDK-Funktionen | Sieben Funktionen, keine zusätzliche JavaScript-Laufzeitbibliothek |

Gewählt ist das eigene Modul. Es benötigt weder eine zweite Projektinitialisierung noch einen separaten Rebuild aller Abhängigkeiten. Die Ziel-Header stammen direkt von der festgelegten Electron-Version. Der Vergleich basiert auf Quelltext und Werkzeuganforderungen. Lokale Messwerte für Grösse und Kompilierdauer fehlen, da auf dem Testrechner keine Visual-Studio-C++-Buildtools installiert sind.

## Grenzen

Ergänzung vom 17.12.2026 (AJ-75). Der [FocusSessionManager](https://learn.microsoft.com/en-us/uwp/api/windows.ui.shell.focussessionmanager) meldet über `IsFocusActive` den Gerätezustand. [GetSession](https://learn.microsoft.com/en-us/uwp/api/windows.ui.shell.focussessionmanager.getsession) prüft die Aktivität einer bestimmten Sitzung ausdrücklich nicht. Deshalb wertet die Schreibzeit nur das Ausschalten nach einem eigenen Start aus. Bleibt der globale Fokus aktiv, kann die App weder eine interne Pause der Windows-Uhr noch einen Wechsel zwischen Sitzungen erkennen. Eine fremde Aktivierung darf die Schreibzeit nie automatisch fortsetzen.

Nur der Hauptprozess einer Store-Installation lädt die Datei aus dem festen Pfad in `app.asar.unpacked`. Das Modul prüft die Paketidentität zusätzlich. Ohne Unterstützung antwortet die gleiche Schnittstelle mit `false`. Beim Selbsttest der installierten MSIX ist eine echte Paketidentität Pflicht. Die CI prüft die enthaltene Binärdatei. Der normale Entwicklungslauf und die portable EXE brauchen keinen Compiler.

Windows plant nur die nächste freiwillige Journal-Erinnerung. Neuberechnung nach Änderungen, bei Projektwechsel, beim Beenden und nach der Schreibzeit. Der Toast enthält weder Titel noch Inhalt des Journals. Bei ausgeschaltetem Gerät oder gesperrtem Bildschirm entscheidet Windows über die Zustellung. Eine verpasste Zustellung wird von der App nicht garantiert. Die Infoleiste wird beim Öffnen unabhängig geprüft. Siehe [geplante Windows-Benachrichtigungen](https://learn.microsoft.com/en-us/windows/uwp/design/shell/tiles-and-notifications/scheduled-toast).

Die Schreibzeit lebt ausschliesslich im Hauptprozess. Eine eigene Fokussitzung erhält eine feste Endzeit und wird über das zurückgegebene [FocusSession-Objekt](https://learn.microsoft.com/en-us/uwp/api/windows.ui.shell.focussession) beendet. Globales Deaktivieren würde auch fremde Sitzungen beenden. Die Freigabe stammt nur aus den drei Build-Variablen. Der Schlüssel ist Bestandteil des freigeschalteten Binärpakets, nie des Repositorys oder der Renderer-API. Ohne Freigabe bleibt der manuelle Weg in die Windows-Einstellungen.
