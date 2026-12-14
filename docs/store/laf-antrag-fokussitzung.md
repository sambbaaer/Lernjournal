# Antrag bei Microsoft: Limited Access Feature «Fokussitzung»

Zweck: Lernjournal soll während der «Schreibzeit» den Windows-Fokus («Nicht stören») selbst starten und beenden dürfen. Die nötige Schnittstelle `Windows.UI.Shell.FocusSessionManager` (`TryStartFocusSession`, `DeactivateFocus`) ist ein «Limited Access Feature» (LAF). Microsoft hat dafür einen paketgebundenen Token ausgestellt.

Stand 14.12.2026 – Antrag und Zusage liegen vor. Windows meldet unter der installierten Paketidentität `Available` und `IsSupported = true`. Die [Abnahme](../ABNAHME.md) unterscheidet die API-Prüfung vom noch ausstehenden Test des neuen MSIX. Der folgende Text dokumentiert die Anfrage. Die Umsetzung beendet ausschliesslich die eigene Sitzung über `FocusSession.End()`. Ohne Freigabe bleibt der manuelle Weg über die Windows-Einstellungen.

## 1. Vor dem Ausfüllen bereitlegen

| Angabe | Wo zu finden | Wert |
|---|---|---|
| Publisher-Name (Anzeigename) | Partner Center → App → Produktidentität → `Package/Properties/PublisherDisplayName` | `[eintragen]` |
| Package Family Name (PFN) | Partner Center → App → Produktidentität | `[eintragen, Form: Name_xxxxxxxxxxxxx]` |
| Publisher-ID | Die 13 Zeichen nach dem `_` im PFN | `[eintragen]` |
| Store-ID der App | Partner Center → App → Produktidentität (12 Zeichen, beginnt mit `9`) | `[eintragen]` |
| Kontakt-E-Mail | Die E-Mail des Partner-Center-Kontos | `[eintragen]` |
| Website / Support | z. B. Support-URL aus dem Store-Eintrag | `[eintragen]` |

Hinweis: Die Werte gehören wie die Store-Identität **nicht ins Repo**. Den erhaltenen Token später nur als Umgebungsvariable beim Store-Build übergeben (analog `LERNJOURNAL_STORE_*`).

## 2. Wo einreichen

1. Auf der Microsoft-Learn-Seite zur Klasse `LimitedAccessFeatures` den Link **«LAF Access Token Request Form»** öffnen (die Doku von `FocusSessionManager.TryStartFocusSession` verweist auf dasselbe Formular).
2. Falls das Formular nicht erreichbar ist: Über das Partner Center ein kostenloses Support-Ticket eröffnen (Kategorie Windows-App-Entwicklung) und den untenstehenden Text verwenden.
3. Die genaue **Feature-ID** und den **Attestierungstext** schickt Microsoft mit dem Token. Nicht selbst erfinden.

## 3. Antragstext (Englisch, zum Kopieren)

**Subject:** Limited Access Feature request – FocusSessionManager (TryStartFocusSession / DeactivateFocus) for "Lernjournal"

> Hello,
>
> We would like to request access to the Limited Access Feature for **Windows.UI.Shell.FocusSessionManager**, specifically `TryStartFocusSession(DateTimeOffset)`, `DeactivateFocus()` and reading `IsFocusActive` / `IsFocusActiveChanged`.
>
> **App:** Lernjournal
> **Publisher:** [Publisher display name]
> **Package Family Name:** [PFN]
> **Publisher ID:** [Publisher ID]
> **Store ID:** [Store ID]
> **Distribution:** Microsoft Store (MSIX, full trust desktop app built with Electron)
> **Contact:** [E-Mail]
>
> **About the app**
> Lernjournal is a free, offline-first learning journal for apprentices in vocational education in Switzerland (media technologists, EFZ). Apprentices use it to write the learning reports required for their final apprenticeship exam. The app has no accounts, no cloud services and no telemetry. Its package declares no internet capability.
>
> **Intended use**
> The app offers an optional "writing time" timer (e.g. 25 or 45 minutes) to help young learners focus while writing a report. When the user explicitly starts the timer, the app would start a Windows focus session so that notifications from other apps do not interrupt the writing. When the timer ends or the user stops it, the app ends the focus session again.
>
> **Safeguards**
> - A focus session is only started by an explicit user action (clicking "Start writing time"), never automatically, at startup or in the background.
> - Every session is started with a fixed end time (`TryStartFocusSession(DateTimeOffset)`), matching the timer. If the app is closed or crashes, Windows still ends the session on time.
> - The app only ends a focus session that it started itself. If a focus session is already active when the timer starts, the app leaves it untouched.
> - The feature can be switched off in the app settings. If the feature is unavailable, the app falls back to opening the Windows focus settings page.
> - The app does not record, store or transmit any information about focus sessions or usage times.
>
> **Expected usage**
> A small user base (apprentices and their teachers, mainly in Switzerland), sessions of 15–60 minutes, a few times per week.
>
> Please let us know the feature ID, the use token and the attestation text to use with `LimitedAccessFeatures.TryUnlockFeature`, as well as any terms we need to accept.
>
> Thank you and kind regards,
> [Name]
> [Publisher display name]

## 4. Nach der Zusage (für die Umsetzung)

- Microsoft liefert: **Feature-ID**, **Token**, **Attestierungstext** (üblicherweise «`<Publisher-ID>` has registered their use of `<Feature-ID>` with Microsoft and agrees to the terms of use.»).
- Im nativen Modul vor dem ersten Aufruf `LimitedAccessFeatures.TryUnlockFeature(featureId, token, attestation)` aufrufen; nur bei Status `Available` oder `AvailableWithoutToken` weiter.
- Laufzeitprüfung über `ApiInformation.IsTypePresent("Windows.UI.Shell.FocusSessionManager")` und `FocusSessionManager.IsSupported`: Das Manifest erlaubt Windows 10 (`MinVersion` 10.0.19041.0), die Schnittstelle gibt es erst unter Windows 11.
- Funktioniert nur mit Paketidentität (MSIX). NSIS-Testinstaller und Entwicklung: Rückfall auf Plan B (Einstellungsseite öffnen).
- Token, Feature-ID und Attestierung nur über Umgebungsvariablen in den Store-Build geben, nie ins Repo.
