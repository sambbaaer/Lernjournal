# ADR 0019 – Eine Übergabedatei im Explorer öffnen

Angenommen am 14.12.2026, AJ-68. Ersetzt den Verzicht auf eine Dateizuordnung aus ADR 0007 und ADR 0008.

Beim Gerätewechsel führt der Doppelklick auf eine lokale `.ajournal`-Datei direkt in die bestehende Importvorschau. Auch bei bereits geöffneter App bleibt das aktuelle Projekt bis zum bestätigten und geprüften Import erhalten. Abbrechen legt keinen Zielordner an.

Der Hauptprozess unterscheidet Dateinamen von Aktionslinks. Nur ein absoluter Pfad mit passender Endung, regulärer Datei und zulässiger Grösse kommt infrage. Eine gesonderte Pfadfreigabe gibt der Oberfläche keine zusätzlichen Projektrechte. Die Oberfläche ruft die vorhandene Archivprüfung einmalig mit `{ launch: true }` auf. Den Pfad darf sie nie selbst angeben. Die Prüfungen des Archivs und des leeren Zielordners aus ADR 0005 bleiben obligatorisch.

Das MSIX registriert `windows.fileTypeAssociation` mit dem Verb «In Lernjournal importieren». NSIS richtet die Zuordnung gemeinsam mit dem Protokoll über `build/installer.nsh` pro Benutzer ein. Die globale Option `fileAssociations` würde zusätzlich eine zweite Zuordnung im MSIX erzeugen. Bei der Deinstallation werden fremde Zuordnungen respektiert. Die portable EXE erhält keine Registrierung.
