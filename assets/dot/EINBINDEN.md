# Dot einbinden (Anleitung für die lokale Umsetzung)

Alles für Dot ist fertig und getestet. Die Einbindung ist erfolgt. Die ursprüngliche Anleitung beschreibt die Schritte. Provider um die Oberfläche legen, Einstellung ergänzen und Ereignisse an den passenden Stellen melden.

## Was schon da ist

| Datei | Inhalt |
|---|---|
| `src/renderer/src/dot/dot-rig.ts` | Rig: 14 Ausdrücke als Zahlen, SVG-Markup (ohne Imports, auch für Skripte) |
| `src/renderer/src/dot/dot-animations.ts` | 12 Animationen als Schlüsselbilder |
| `src/renderer/src/dot/dot-player.ts` | Spielt Posen/Animationen ab (DOM, ohne React), Blinzeln, reduzierte Bewegung |
| `src/renderer/src/dot/dot-triggers.ts` | Regeln: Ereignis → Reaktion, darf Dot jetzt? |
| `src/renderer/src/dot/DotChoice.tsx` | Einmalige Moduswahl auf der Startseite, auch bei bestehenden Profilen (AJ-69) |
| `src/renderer/src/dot/Dot.tsx` | React-Komponente für die Figur |
| `src/renderer/src/dot/DotProvider.tsx` | Ablage unten rechts, Sprechblase, Tipp-/Leerlauf-Erkennung, `useDot()` |
| `src/renderer/src/dot/dot.css` | Übergänge, Schleifen, Ablage, Dunkelmodus, Druck |
| `src/renderer/src/dot/*.test.ts` | Tests für Rig, Animationen, Player und Regeln |
| `scripts/render-dot.mjs` | Erzeugt `vorschau.html`, `vorschau-rig.png` und `toast/*.png` |
| `assets/dot/ANIMATIONEN.md` | Wann welche Animation (Verhalten in Worten) |
| `assets/dot/toast/` | Bilder für Windows-Benachrichtigungen (48/96/192 px) |

Keine neue Abhängigkeit, keine Änderung an bestehenden Dateien ausser `.prettierignore`.

## Schritte

### 1. Einstellung «Dot»

- Neue Einstellung `dot: 'lebendig' | 'immer' | 'meilensteine' | 'aus'`, Standard `'immer'`. Speicherort wie die Journal-Erinnerung (siehe `src/renderer/src/project/SettingsPanel.tsx`).
- In den Einstellungen: Auswahl «Dot (Maskottchen)» mit den Werten «Lebendig», «Standard», «Nur Meilensteine» und «Aus» mit kurzer Erklärung.
- Optional: Wenn `onQuickDismissLimit` auslöst, einmal anbieten: «Dot seltener zeigen?» → Einstellung auf `meilensteine`.

### 2. Provider einbauen

In `src/renderer/src/shell/AppShell.tsx` den Inhalt umschliessen:

```tsx
import { DotProvider } from '../dot/DotProvider';

<DotProvider
  mode={settings.dot}
  view={isStartView ? 'start' : 'other'}
  readMode={isReadMode}
  fullscreen={isFullscreen}          // z. B. Vollbild-Zeichnen (AJ-56)
  errorVisible={hasVisibleError}
  writingActive={writingTimerRunning} // Schreibzeit (AJ-64), sonst false
  config={{ milestones: [1, 6, qvMinimum], qvMinimum }} // QV-Zahl aus der bestehenden Konfiguration
>
  …bisheriger Inhalt…
</DotProvider>
```

**Platzierung unten rechts:** fest über `.lj-dot-dock` in `dot.css`. Den Abstand zur Statusleiste über CSS-Variablen anpassen, falls Dot sie überdeckt:

```css
:root { --lj-dot-bottom: 2.25rem; --lj-dot-right: 0.75rem; }
```

### 3. Ereignisse melden

Überall unterhalb des Providers:

```tsx
import { useDot } from '../dot/DotProvider';
const dot = useDot();
dot.emit({ type: 'keine-treffer' });
```

| Ereignis | Wo melden (Vorschlag) |
|---|---|
| `startansicht` mit `daysSinceLastJournal`, `draftTitle` | `views/StartView.tsx`, beim Anzeigen |
| `keine-journale` | `StartView.tsx`, wenn das Projekt leer ist (statt `startansicht`) |
| `fachbegriff-des-tages` | `StartView.tsx`, Begriff aus den Fachbegriff-Daten (ADR 0014), höchstens einmal täglich |
| `keine-treffer` | Titelleisten-Suche (`search/`), Fachbuch-Suche |
| `journal-angelegt` mit `count` | nach erfolgreichem Anlegen (nicht beim Platzhalter «Neu», AJ-36) |
| `journal-abgeschlossen` mit `count`, `reflectionEmpty` | nach dem Abschliessen (AJ-43); `count` = abgeschlossene Journale |
| `erinnerung-faellig` | `journal/JournalReminderBar.tsx`, wenn die Leiste erscheint |
| `export-fertig`, `import-fertig` | nach erfolgreichem Export/Import |
| `erster-start` | nach dem Einrichten des ersten Lernjournals (`NewProjectWizard.tsx`), einmalig |
| `update` | erster Start nach Versionswechsel (Version in `userData` merken) |
| `schreibzeit-*` | Schreibzeit-Timer (AJ-64) |

`leerlauf`, `wieder-aktiv` und `dot-angeklickt` meldet der Provider selbst.

### 4. Windows-Benachrichtigungen (später, AJ-59/AJ-66)

Die Bilder aus `assets/dot/toast/` mit ins Paket nehmen (z. B. `extraResources` in `electron-builder.ts`) und im Toast-XML als App-Logo verwenden:

```xml
<image placement="appLogoOverride" src="file:///…/dot-neugierig-96.png"/>
```

Zuordnung: Erinnerung → `neugierig` oder `mitfuehlend`, Pause → `ruhig`, Schreibzeit-Ende → `freudig`, Meilenstein → `stolz`, Update → `begeistert`.

### 5. Prüfen

- `npm run check`
- `node scripts/render-dot.mjs` (nach Änderungen am Rig; braucht `npx playwright install chromium`)
- E2E-Test: Dot erscheint auf der Startansicht (`data-testid="dot-dock"`), verschwindet beim Tippen im Editor, Einstellung «Aus» blendet ihn aus.
- Manuell: Windows «Animationseffekte» aus → keine Bewegung; Dunkelmodus; Kontrastdesign; NVDA liest Sprechblasen vor (`role="status"`), Dot selbst nicht.

## Prompt für die lokale KI

```text
Ticket AJ-62/63: Dot einbinden. Lies AGENTS.md, assets/dot/EINBINDEN.md und
assets/dot/ANIMATIONEN.md. Der Ordner src/renderer/src/dot/ ist fertig und getestet –
ändere ihn nur, wenn es für die Einbindung zwingend nötig ist, und sag mir warum.
Aufgaben: 1) Einstellung «Dot: Immer · Nur Meilensteine · Aus» (Standard Immer) wie die
Journal-Erinnerung speichern und in den Einstellungen anbieten. 2) DotProvider in
AppShell einbauen und die Props aus dem App-Zustand speisen; Dot sitzt unten rechts
über der Statusleiste (Abstand über --lj-dot-bottom). 3) Ereignisse an den Stellen aus
der Tabelle in EINBINDEN.md melden. Meilensteine und QV-Mindestzahl aus der bestehenden
Konfiguration, nicht hart codieren. 4) E2E-Test ergänzen, SPEC/BACKLOG/ENTWICKLUNG
nachführen. Nenne mir zuerst deinen Plan und warte auf mein OK. Vor dem Commit npm run check.
```
