# ADR 0015 – Weblink-Vorschauen im Journal

**Status** angenommen am 08.12.2026.

Eine Weblink-Vorschau hält fest, worauf ein Link beim Schreiben verwiesen hat. Im Ausdruck bleiben die vollständige eingegebene Adresse und die verfügbaren Seitendaten sichtbar.

- Beim Anlegen eines geeigneten HTTPS-Weblinks ist «Als Vorschaukarte einfügen» angewählt. Beim Bearbeiten zeigt der Dialog den gespeicherten Typ an. Ein Klick auf «Übernehmen» mit aktiver Vorschau erlaubt den Abruf der Seite und ihres deklarierten Vorschaubilds. Die Karte lässt sich bearbeiten und in einen Textlink umwandeln. Automatisch erkannte Textlinks bleiben Textlinks.
- Der Hauptprozess führt ab 0.5.2 nur HTTPS-Abrufe auf Port 443 für Seiten und Bilder ohne Cookies oder Anmeldung aus. Er prüft Protokoll, öffentliche Zieladressen und Port auch bei Weiterleitungen und gibt die geprüften DNS-Adressen direkt an den Verbindungsaufbau weiter. Die Oberfläche liest Titel, Beschreibung und Bildadresse aus einem inerten HTML-Fragment. Sie übernimmt ausschliesslich Text und ein neu kodiertes lokales Rasterbild. Bereits gespeicherte Karten werden beim Öffnen, Suchen, Sichern und Exportieren lokal gelesen.
- Das Leseformat bleibt mit bisherigen HTTP-Karten kompatibel. Neue HTTP-Adressen können als Textlink eingefügt werden. Ein Wechsel zu HTTP bei einer Weiterleitung beendet den Abruf.
- Die SQLite-Version steigt auf 9. `webPreview` liegt im Journal-JSON. Das optionale Bild verwendet die bestehende Medienablage mit Eigentumsprüfung, Kopie beim Duplizieren, Bereinigung, Sicherung und `.ajournal`-Übergabe. Beim Kopieren einer Karte über die Zwischenablage oder in eine eigene Vorlage bleiben Text und Adresse erhalten.
- Word und PDF zeigen die vollständige Adresse als sichtbaren Hyperlink, den Seitentitel, die Beschreibung und das lokale Bild, soweit vorhanden. Bei einem Offline-Abruf oder fehlenden Metadaten besteht die Karte aus Hostname und Adresse.
