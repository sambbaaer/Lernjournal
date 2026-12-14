# ADR 0016 – üK-Arbeiten und Exportbereiche

**Stand:** 09.12.2026 · **Entscheid:** angenommen · **Tickets:** AJ-46 bis AJ-52

## Datenmodell

Migration 10 ergänzt `journal.kind`. Bestehende Daten erhalten `lernbericht`. Der SQL-CHECK bindet `uek_arbeit` an den Lernort `uek` und verhindert gesetzte QV-Vormerkungen bei INSERT und UPDATE. Die Art ist unveränderlich. `uek_work` enthält pro Arbeit genau ein Titelblatt und einen projektweit eindeutigen Platz. Der Journaldienst schreibt beide Zeilen in derselben Transaktion. `completed_at` hält den Abgabezeitpunkt fest. Die bestehenden Regeln für `completed` schützen die Arbeit vor Bearbeitung. Explizit belegte Plätze bleiben erhalten, bis Lernende sie löschen.

Die Projektdatenbank speichert die üK-Einstellungen. Der ZIP-Container von `.ajournal` und Sicherungen behält sein Format. Die darin deklarierte SQLite-Version steigt auf 10. Übergabe und Wiederherstellung prüfen die exakte Struktur, CHECK-Regeln, Fremdschlüssel, Titelblatt-Zuordnung und Einstellungen. Migrationen verwenden den bestehenden Ablauf mit Sicherung vor dem Umbau.

## Redaktion und Export

Die Vorlage erhält sechs stabile, je Journal geltende Abschnitts-IDs. So bleiben Hilfetext, Umfangsvorgabe und Rolle beim Umbenennen eindeutig. `countForUek` überschreibt die Vorgabe pro Abschnitt. Die Zählfunktion verwendet Unicode-Zeichen in NFC, ignoriert Layout-Umbrüche und Tabulatoren und liefert beide Zählweisen. Die Standardzählung enthält Leerzeichen. Dieselbe Funktion liefert Hinweise und Umfang für Oberfläche und Export.

PDF und DOCX verwenden den vorhandenen Rich-Text-Konverter. Bei üK-Arbeiten erzeugen sie die Titel- und Unterschriftsblöcke. Word ergänzt Seitenzahlen im Inhaltsverzeichnis beim Aktualisieren der Felder. Beim PDF ermittelt ein erster Chromium-Druckdurchlauf die Zielseiten, ein zweiter trägt die Seitenzahlen ein. Die digitale Variante übernimmt den Profilnamen weder in automatisch erzeugte Angaben noch in Dokumenteigenschaften. Lernende prüfen weitere Namen, Dateinamen und sichtbare Bildinhalte selbst.

Der QV-Modus filtert übergebene IDs beim Export nochmals im Hauptprozess. Die Kategorie-Reihenfolge des Fachbuchs beginnt bei den Bereichen a–g. Jeder Lernbericht erscheint in seiner ersten Kategorie, Arbeiten erscheinen nach Platz. Registerverweise führen zum Eintrag oder direkt zur markierten Stelle.
