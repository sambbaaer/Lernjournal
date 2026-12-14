// Eigener Einstellungstab für Dot: Modus-Schnellauswahl, Animations-Testbuttons
// (wirken direkt auf den echten Dot unten rechts) und alle Feineinstellungen
// unabhängig vom gewählten Modus.
import { useId } from 'react';
import { Check, Eye, RotateCcw, Sparkles } from 'lucide-react';
import type { DotAnimation } from '../dot/dot-animations';
import {
  DOT_BUBBLE_SPEEDS,
  DOT_CLICK_ACTIONS,
  DOT_CMY_LEVELS,
  DOT_HINT_LIMITS,
  DOT_SIZE_RANGE,
  DOT_SLEEP_OPTIONS,
  type DotBubbleSpeed,
  type DotClickAction,
  type DotCmyIntensity,
} from '../dot/dot-preferences';
import type { DotExpression } from '../dot/dot-rig';
import { DOT_MODES, type DotMode } from '../dot/dot-triggers';
import { useDot } from '../dot/DotProvider';
import { useWriting } from '../shell/Writing';
import { useApp } from '../state/AppContext';

const card = 'rounded-lg border border-border bg-surface p-5 space-y-4';
const pillBase =
  'rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

type PreviewDemo = {
  label: string;
  animation: DotAnimation;
  target: DotExpression;
};

const PREVIEW_DEMOS: readonly PreviewDemo[] = [
  { label: 'Blinzeln', animation: 'blinzeln', target: 'neutral' },
  { label: 'Doppelblinzeln', animation: 'doppelblinzeln', target: 'neutral' },
  { label: 'Umschauen', animation: 'umschauen-rechts', target: 'neutral' },
  { label: 'Zwinkern', animation: 'zwinkern-kurz', target: 'neutral' },
  { label: 'Kichern', animation: 'kichern', target: 'begeistert' },
  { label: 'Schwindlig', animation: 'passer', target: 'verwirrt' },
  { label: 'Gähnen', animation: 'gaehnen', target: 'neutral' },
  { label: 'Schlafen', animation: 'einschlafen', target: 'schlafend' },
  { label: 'Freude', animation: 'freude', target: 'freudig' },
  { label: 'Rosette', animation: 'rosette', target: 'stolz' },
];

function SettingToggle({
  id,
  checked,
  onChange,
  title,
  detail,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent"
      />
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-sm">
        <span className="block font-medium text-ink">{title}</span>
        <span className="block text-ink-muted">{detail}</span>
      </label>
    </div>
  );
}

export function DotSettingsPanel() {
  const { state, dispatch } = useApp();
  const writing = useWriting();
  const dot = useDot();
  const baseId = useId();
  const prefs = state.dotPrefs;
  const isOff = state.dot === 'aus';
  const liveReady = !isOff && writing.mode === 'idle';

  function selectMode(mode: DotMode) {
    dispatch({ type: 'windowsSettings', change: { dot: mode } });
  }

  function updatePrefs(change: Partial<typeof prefs>) {
    dispatch({ type: 'setDotPrefs', change });
  }

  return (
    <div className="mt-6 max-w-4xl space-y-6 pb-16">
      {/* Grundmodus */}
      <section aria-labelledby={`${baseId}-mode-heading`} className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id={`${baseId}-mode-heading`} className="text-lg font-semibold">
              Grundmodus
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Wähle ein Grundverhalten als Startpunkt. Jede Einstellung darunter lässt sich unabhängig vom
              Modus anpassen – Änderungen siehst du live an Dot unten rechts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'resetDotPrefs' })}
            className={`${pillBase} inline-flex items-center gap-1.5 border-border-strong bg-surface hover:bg-hover`}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Vorgaben zurücksetzen
          </button>
        </div>

        <fieldset className="space-y-3">
          <legend className="sr-only">Grundmodus für Dot</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DOT_MODES.map(({ id, label, detail }) => {
              const selected = state.dot === id;
              return (
                <label
                  key={id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-left transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                    selected
                      ? 'border-accent bg-selected'
                      : 'border-border bg-canvas/50 hover:border-border-strong hover:bg-hover'
                  }`}
                >
                  <input
                    type="radio"
                    name={`${baseId}-dot-mode`}
                    value={id}
                    checked={selected}
                    onChange={() => selectMode(id)}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      {label}
                      {id === 'lebendig' && (
                        <span className="inline-flex items-center gap-1 rounded bg-action px-1.5 py-0.5 text-[11px] font-medium text-white">
                          <Sparkles size={11} aria-hidden="true" /> Empfohlen
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-muted">{detail}</span>
                  </span>
                  {selected && (
                    <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-strong" />
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
      </section>

      {/* Animationen direkt am echten Dot unten rechts testen */}
      <section aria-labelledby={`${baseId}-demos-heading`} className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id={`${baseId}-demos-heading`} className="text-lg font-semibold">
              Animationen ausprobieren
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Spielt Ausdrücke und den Schreib-Peek direkt am echten Dot unten rechts ab.
            </p>
          </div>
          <button
            type="button"
            disabled={!liveReady}
            aria-pressed={dot.previewPeek}
            onClick={() => dot.setPreviewPeek(!dot.previewPeek)}
            className={`${pillBase} inline-flex items-center gap-1.5 ${
              !liveReady
                ? 'cursor-not-allowed border-border bg-canvas text-ink-disabled'
                : dot.previewPeek
                  ? 'border-accent bg-selected font-semibold text-accent-strong'
                  : 'border-border-strong bg-surface hover:bg-hover'
            }`}
          >
            <Eye size={15} aria-hidden="true" />
            {dot.previewPeek ? 'Vollansicht zeigen' : 'Schreib-Peek testen'}
          </button>
        </div>

        {isOff ? (
          <p className="rounded-md border border-border bg-canvas px-3 py-2 text-xs text-ink-muted">
            Dot ist momentan ausgeschaltet. Wähle oben einen aktiven Modus, um Dot unten rechts zu sehen und
            Animationen zu testen. Deine Feineinstellungen bleiben gespeichert.
          </p>
        ) : writing.mode !== 'idle' ? (
          <p className="rounded-md border border-border bg-canvas px-3 py-2 text-xs text-ink-muted">
            Während einer laufenden Schreibzeit bleibt Dot ruhig im Hintergrund.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {PREVIEW_DEMOS.map((demo) => (
              <button
                key={demo.label}
                type="button"
                onClick={() => dot.previewAnimation(demo.animation, demo.target)}
                className="rounded-md border border-border-strong bg-canvas px-3 py-1.5 text-sm hover:bg-hover"
              >
                {demo.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Zweispaltiges Raster für die Feineinstellungen */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Aussehen & Bewegung */}
        <section aria-labelledby={`${baseId}-appearance-heading`} className={card}>
          <h2 id={`${baseId}-appearance-heading`} className="text-lg font-semibold">
            Aussehen &amp; Bewegung
          </h2>

          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={`${baseId}-size`} className="font-medium">
                Grösse von Dot
              </label>
              <span className="tabular-nums text-ink-muted">{prefs.size} px</span>
            </div>
            <input
              id={`${baseId}-size`}
              type="range"
              min={DOT_SIZE_RANGE.min}
              max={DOT_SIZE_RANGE.max}
              step={DOT_SIZE_RANGE.step}
              value={prefs.size}
              onChange={(e) => updatePrefs({ size: Number(e.target.value) })}
              className="w-full cursor-pointer accent-accent"
            />
            <div className="flex justify-between text-xs text-ink-muted">
              <span>Kompakt ({DOT_SIZE_RANGE.min} px)</span>
              <span>Gross ({DOT_SIZE_RANGE.max} px)</span>
            </div>
          </div>

          <fieldset className="space-y-2 border-t border-border-subtle pt-4">
            <legend className="text-sm font-medium">CMY-Farbspiel im Hintergrund</legend>
            <div className="grid grid-cols-3 gap-2">
              {DOT_CMY_LEVELS.map(({ id, label }) => {
                const active = prefs.cmyIntensity === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updatePrefs({ cmyIntensity: id as DotCmyIntensity })}
                    className={`${pillBase} text-center ${
                      active
                        ? 'border-accent bg-selected font-semibold text-accent-strong'
                        : 'border-border-strong bg-canvas/50 hover:bg-hover'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-ink-muted">
              {DOT_CMY_LEVELS.find((l) => l.id === prefs.cmyIntensity)?.detail}
            </p>
          </fieldset>

          <div className="border-t border-border-subtle pt-4">
            <SettingToggle
              id={`${baseId}-smooth`}
              checked={prefs.smoothTransitions}
              onChange={(smoothTransitions) => updatePrefs({ smoothTransitions })}
              title="Sanftes Ein- und Ausblenden"
              detail="Blendet Dot bei Tab- und Ansichtswechseln weich aus statt ihn sofort verschwinden zu lassen."
            />
          </div>
        </section>

        {/* Lebendigkeit & Gesichtszüge */}
        <section aria-labelledby={`${baseId}-mimic-heading`} className={card}>
          <h2 id={`${baseId}-mimic-heading`} className="text-lg font-semibold">
            Lebendigkeit &amp; Gesichtszüge
          </h2>

          <SettingToggle
            id={`${baseId}-blink`}
            checked={prefs.idleBlink}
            onChange={(idleBlink) => updatePrefs({ idleBlink })}
            title="Im Leerlauf blinzeln"
            detail="Dot blinzelt ab und zu ganz natürlich, solange seine Augen offen sind."
          />

          <div className="border-t border-border-subtle pt-4">
            <SettingToggle
              id={`${baseId}-mimic`}
              checked={prefs.idleMimic}
              onChange={(idleMimic) => updatePrefs({ idleMimic })}
              title="Lebendige Gesichtszüge"
              detail="Dot schaut sich um, doppelblinzelt, zwinkert kurz oder gähnt gelegentlich im Leerlauf."
            />
          </div>

          <div className="border-t border-border-subtle pt-4">
            <SettingToggle
              id={`${baseId}-follow-cursor`}
              checked={prefs.followCursor}
              onChange={(followCursor) => updatePrefs({ followCursor })}
              title="Augen folgen Cursor & Schreibstelle"
              detail="Dots Augen folgen dem Mauszeiger und schauen beim Schreiben gezielt dorthin, wo du gerade tippst."
            />
          </div>

          <div className="border-t border-border-subtle pt-4">
            <SettingToggle
              id={`${baseId}-playful`}
              checked={prefs.playfulEmotes}
              onChange={(playfulEmotes) => updatePrefs({ playfulEmotes })}
              title="Spielerische Reaktionen (Kitzeln, Schwindlig, Steinschleuder)"
              detail="Dot kichert beim schnellen Drüberfahren, wird beim Kreisen schwindlig, lässt sich per Ziehen & Loslassen wie eine Steinschleuder durchs Fenster schiessen und erschrickt kurz beim Wecken."
            />
          </div>

          <div className="space-y-1.5 border-t border-border-subtle pt-4 text-sm">
            <label htmlFor={`${baseId}-sleep`} className="block font-medium">
              Einschlafen bei Leerlauf
            </label>
            <p id={`${baseId}-sleep-hint`} className="text-xs text-ink-muted">
              Erfolgt so lange keine Maus-, Tastatur- oder Scroll-Eingabe, schläft Dot ein (auch im
              Journal-Peek) und wacht bei der nächsten Aktivität wieder auf.
            </p>
            <select
              id={`${baseId}-sleep`}
              aria-describedby={`${baseId}-sleep-hint`}
              value={prefs.sleepAfterMinutes}
              onChange={(e) => updatePrefs({ sleepAfterMinutes: Number(e.target.value) })}
              className="mt-1 rounded-sm border border-border-strong bg-surface px-3 py-2 text-sm"
            >
              {DOT_SLEEP_OPTIONS.map(({ minutes, label }) => (
                <option key={minutes} value={minutes}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Schreiben & Klicken */}
        <section aria-labelledby={`${baseId}-writing-heading`} className={card}>
          <h2 id={`${baseId}-writing-heading`} className="text-lg font-semibold">
            Schreiben &amp; Klicken
          </h2>

          <SettingToggle
            id={`${baseId}-peek`}
            checked={prefs.peekWhileWriting}
            onChange={(peekWhileWriting) => updatePrefs({ peekWhileWriting })}
            title="Beim Schreiben von unten hervorlugen"
            detail="Statt ganz zu verschwinden, schaut Dot beim Schreiben als angeschnittener Kreis am unteren Rand hervor. Ein Klick holt ihn hoch."
          />

          <div className="space-y-1.5 border-t border-border-subtle pt-4 text-sm">
            <label htmlFor={`${baseId}-click`} className="block font-medium">
              Was zeigt Dot beim Klick?
            </label>
            <select
              id={`${baseId}-click`}
              value={prefs.clickAction}
              onChange={(e) => updatePrefs({ clickAction: e.target.value as DotClickAction })}
              className="w-full rounded-sm border border-border-strong bg-surface px-3 py-2 text-sm"
            >
              {DOT_CLICK_ACTIONS.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <p className="text-xs text-ink-muted">
              {DOT_CLICK_ACTIONS.find((a) => a.id === prefs.clickAction)?.detail}
            </p>
          </div>

          <div className="border-t border-border-subtle pt-4">
            <SettingToggle
              id={`${baseId}-overviews`}
              checked={prefs.stayInOverviews}
              onChange={(stayInOverviews) => updatePrefs({ stayInOverviews })}
              title="In Übersichten ruhig sitzen bleiben"
              detail="Zeigt Dot nicht nur auf der Startseite, sondern auch in Journale, Fachbuch und üK-Arbeiten."
            />
          </div>
        </section>

        {/* Hinweise & Auslöser */}
        <section aria-labelledby={`${baseId}-triggers-heading`} className={card}>
          <h2 id={`${baseId}-triggers-heading`} className="text-lg font-semibold">
            Hinweise &amp; Auslöser
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1 text-sm">
              <label htmlFor={`${baseId}-hints`} className="block font-medium">
                Hinweise pro Sitzung
              </label>
              <select
                id={`${baseId}-hints`}
                value={prefs.maxHintsPerSession}
                onChange={(e) => updatePrefs({ maxHintsPerSession: Number(e.target.value) })}
                className="w-full rounded-sm border border-border-strong bg-surface px-3 py-2 text-sm"
              >
                {DOT_HINT_LIMITS.map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? 'Keine (0)' : n === 1 ? 'Höchstens 1' : `Bis zu ${n}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 text-sm">
              <label htmlFor={`${baseId}-bubble`} className="block font-medium">
                Sprechblasen-Dauer
              </label>
              <select
                id={`${baseId}-bubble`}
                value={prefs.bubbleSpeed}
                onChange={(e) => updatePrefs({ bubbleSpeed: e.target.value as DotBubbleSpeed })}
                className="w-full rounded-sm border border-border-strong bg-surface px-3 py-2 text-sm"
              >
                {DOT_BUBBLE_SPEEDS.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 border-t border-border-subtle pt-4">
            <SettingToggle
              id={`${baseId}-milestones`}
              checked={prefs.showMilestones}
              onChange={(showMilestones) => updatePrefs({ showMilestones })}
              title="Meilensteine feiern"
              detail="Feiert abgeschlossene Journale (z. B. das 1., 6. und das QV-Ziel) mit der Farbrosette."
            />
            <SettingToggle
              id={`${baseId}-overview-tips`}
              checked={prefs.showOverviewTips}
              onChange={(showOverviewTips) => updatePrefs({ showOverviewTips })}
              title="Tipps in Übersichten"
              detail="Gibt beim Stöbern in Journale, Fachbuch oder üK-Arbeiten gelegentlich einen kurzen Tipp."
            />
            <SettingToggle
              id={`${baseId}-term`}
              checked={prefs.showTermOfDay}
              onChange={(showTermOfDay) => updatePrefs({ showTermOfDay })}
              title="Fachbegriff des Tages"
              detail="Fragt höchstens einmal täglich nach einem Fachbegriff aus deinen bisherigen Journalen."
            />
            <SettingToggle
              id={`${baseId}-timer`}
              checked={prefs.showWritingTimer}
              onChange={(showWritingTimer) => updatePrefs({ showWritingTimer })}
              title="Schreibzeit anbieten & begleiten"
              detail="Bietet im Journal direkt eine Schreibzeit an und begleitet Start, Pause (Atmen) und Abschluss."
            />
            <SettingToggle
              id={`${baseId}-reflection`}
              checked={prefs.showReflectionHint}
              onChange={(showReflectionHint) => updatePrefs({ showReflectionHint })}
              title="Hinweis bei leerer Reflexion"
              detail="Erinnert sanft daran, die Reflexion auszufüllen, wenn ein Journal ohne Reflexion abgeschlossen wird."
            />
            <SettingToggle
              id={`${baseId}-suggest-links`}
              checked={prefs.suggestLinks}
              onChange={(suggestLinks) => updatePrefs({ suggestLinks })}
              title="Journale & Themen zum Verknüpfen vorschlagen"
              detail="Erkennt passende Journale, Kategorien und Schlagwörter und übernimmt sie auf einen Klick auf Dot."
            />
            <SettingToggle
              id={`${baseId}-quiet`}
              checked={prefs.quietAfterQuickDismiss}
              onChange={(quietAfterQuickDismiss) => updatePrefs({ quietAfterQuickDismiss })}
              title="Nach schnellem Wegklicken ruhiger werden"
              detail="Schaltet nach 3× schnellem Schliessen einer Sprechblase für den Rest der Sitzung auf ruhig."
            />
          </div>
        </section>
      </div>
    </div>
  );
}
