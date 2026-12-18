# Datenschutzerklärung – Lernjournal

Stand: 17.12.2026 (Version 0.5.2)

## Verantwortlich
Samuel Baer, Luzern, Schweiz, <git@samuelbaer.ch>

## Kurz gesagt
Lernjournal speichert deine Journale lokal. Wenn du einen Weblink als Vorschaukarte einfügst, fragt die App die eingegebene Webseite direkt ab und speichert die verfügbaren Vorschauinformationen in deinem Projekt.

## Welche Daten verarbeitet das Programm?
- **Deine Inhalte** (Journale, Bilder, Kategorien, Schlagwörter, Profilangaben wie Name, Lehrbetrieb und Lehrbeginn) speichert Lernjournal ausschliesslich in dem Projektordner, den du selbst wählst (Vorschlag: `Dokumente\Lernjournal`). Dort liegen auch die automatischen Sicherungen.
- **Liste der zuletzt geöffneten Projekte** und technische Zwischenspeicher liegen im App-Datenordner von Windows auf deinem Computer.
- **Foto-Eingang** ist freiwillig. Lernjournal merkt sich den gewählten Ordner auf diesem Gerät in `photo-inbox.json`. Es liest Dateiinformationen und zeigt lokale Vorschaubilder. Erst beim Einfügen übernimmt es die gewählten Bilder ins Projekt. Bei synchronisierten Ordnern kann etwa OneDrive oder iCloud die Dateien für die Vorschau herunterladen.
- **Exporte** (Word- und PDF-Dokumente, `.ajournal`-Dateien) entstehen nur, wenn du sie auslöst, und nur an dem Ort, den du wählst.
- Beim Einfügen von Bildern entfernt das Programm Metadaten (z. B. Kamera- und GPS-Angaben).

Weder die Entwicklerin bzw. der Entwickler noch dein Lehrbetrieb oder deine Schule haben über das Programm Zugriff auf diese Daten.

## Netzwerk und optionale Weblink-Vorschau
- Lernjournal hat **keine Konten**, **keine Cloud-Funktion**, **keine Werbung**, **keine Nutzungsstatistik (Telemetrie)** und sendet **keine Absturzberichte**.
- Beim Übernehmen einer Weblink-Vorschau fragt Lernjournal die eingegebene Webadresse und gegebenenfalls die Adresse ihres Vorschaubilds ab. Seit Version 0.5.2 erfolgen diese Abrufe einschliesslich Weiterleitungen nur über HTTPS. Diese Server können die angefragte Adresse einschliesslich URL-Parametern und die IP deines Anschlusses sehen. Der Abruf verwendet keine Cookies, Anmeldung oder Journalinhalte.
- Im Dialog kannst du die Vorschau abwählen und die Adresse direkt als Textlink einfügen. Beim späteren Anzeigen, Sichern oder Exportieren der Karte liest das Programm die gespeicherte Vorschau aus deinem Projekt.

## Optionaler lokaler MCP-Zugang
Wenn du in den Einstellungen den lokalen MCP-Zugang (`127.0.0.1`) ausdrücklich freischaltest (von Hand oder, falls du es einschaltest, automatisch beim Öffnen eines Projekts), kann ein auf deinem Computer verbundener MCP-Client die Journale des geöffneten Projekts lesen und Änderungsvorschläge einreichen. Ob und wie dieser verbundene Client Daten weiterverarbeitet, richtet sich nach dem von dir eingesetzten Client. Standardmässig ist der MCP-Zugang ausgeschaltet.

## Microsoft Store und Windows
Wenn du Lernjournal über den Microsoft Store beziehst, verarbeitet Microsoft für Kauf/Download, Installation und Updates Daten nach den eigenen Bestimmungen (Datenschutzerklärung von Microsoft). Ebenso richten sich Funktionen von Windows (z. B. Fehlerberichterstattung, Synchronisation von Ordnern wie «Dokumente» mit OneDrive) nach den Windows-Einstellungen deines Geräts. Liegt dein Projektordner in einem synchronisierten Ordner, werden die Daten vom jeweiligen Dienst übertragen – nicht von Lernjournal. Das Programm warnt, wenn es einen solchen Ordner erkennt.

## Deine Kontrolle
Du kannst deine Daten jederzeit einsehen, kopieren oder löschen, indem du den Projektordner verwaltest. Beim Deinstallieren bleibt der Projektordner erhalten; löschen kannst du ihn selbst.

## Weitergabe von Exporten
Wenn du Exporte weitergibst (z. B. an Berufsbildner oder für das Qualifikationsverfahren), bestimmst du selbst, was weitergeht. Das Programm erinnert vor jedem Export daran, keine Kundendaten, Geschäftsgeheimnisse oder erkennbaren Personen ohne Erlaubnis weiterzugeben.

## Kontakt
Fragen zum Datenschutz: <git@samuelbaer.ch>

## Hinweis
Lernjournal ist ein inoffizielles Hilfsmittel und wird nicht von SBFI, dpsuisse oder Prüfungsorganen herausgegeben.
