// Einstellungen → «Dot»: Modus wählen, am echten Dot unten rechts ausprobieren
// und bei Bedarf einzelne Feineinstellungen unabhängig vom Modus ändern.
import { useId } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import type { DotAnimation } from '../dot/dot-animations';
import {
  DOT_BUBBLE_SPEEDS,
  DOT_CLICK_ACTIONS,
  DOT_CMY_LEVELS,
  DOT_HINT_LIMITS,
  DOT_SIZE_RANGE,
  DOT_SLEEP_OPTIONS,
  dotPrefsCustomized,
  type DotBubbleSpeed,
  type DotClickAction,
} from '../dot/dot-preferences';
import type { DotExpression } from '../dot/dot-rig';
import { DOT_MODES, type DotMode } from '../dot/dot-triggers';
import { useDot } from '../dot/DotProvider';
import { useWriting } from '../shell/Writing';
import { useApp } from '../state/AppContext';
import {
  SettingRow,
  SettingsCard,
  SettingsGroup,
  SettingSwitch,
  settingsButton,
  settingsField,
} from './settings-ui';

type PreviewDemo = {
  label: string;
  animation: DotAnimation;
  target: DotExpression;
};

const PREVIEW_DEMOS: readonly PreviewDemo[] = [
  { label: 'Blinzeln', animation: 'blinzeln', target: 'neutral' },
  { label: 'Umschauen', animation: 'umschauen-rechts', target: 'neutral' },
  { label: 'Zwinkern', animation: 'zwinkern-kurz', target: 'neutral' },
  { label: 'Kichern', animation: 'kichern', target: 'begeistert' },
  { label: 'Schwindlig', animation: 'passer', target: 'verwirrt' },
  { label: 'Gähnen', animation: 'gaehnen', target: 'neutral' },
  { label: 'Schlafen', animation: 'einschlafen', target: 'schlafend' },
  { label: 'Freude', animation: 'freude', target: 'freudig' },
  { label: 'Rosette', animation: 'rosette', target: 'stolz' },
];

const NEEDS_HINTS = 'Dafür braucht Dot mindestens einen Hinweis pro Sitzung.';

export function DotSettingsPanel() {
  const { state, dispatch } = useApp();
  const writing = useWriting();
  const dot = useDot();
  const baseId = useId();
  const prefs = state.dotPrefs;
  const isOff = state.dot === 'aus';
  const customized = dotPrefsCustomized(prefs, state.dotPrefsMode);
  const noHints = prefs.maxHintsPerSession === 0;

  function selectMode(mode: DotMode) {
    dispatch({ type: 'windowsSettings', change: { dot: mode } });
  }

  function updatePrefs(change: Partial<typeof prefs>) {
    dispatch({ type: 'setDotPrefs', change });
  }

  return (
    <div className="space-y-5 pb-20">
      <SettingsCard title="Wie oft soll Dot auftauchen?">
        <fieldset>
          <legend className="sr-only">Modus für Dot</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DOT_MODES.map(({ id, label, detail }) => {
              const selected = state.dot === id;
              return (
                <label
                  key={id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                    selected
                      ? 'border-accent bg-selected'
                      : 'border-border hover:border-border-strong hover:bg-hover'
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
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-ink-muted">{detail}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        {isOff && (
          <p className="mt-4 text-sm text-ink-muted">
            Dot ist ausgeschaltet. Deine Feineinstellungen bleiben gespeichert, falls du ihn später wieder
            einschaltest.
          </p>
        )}
      </SettingsCard>

      {!isOff && (
        <>
          <SettingsCard
            title="Ausprobieren"
            description={
              writing.mode === 'idle'
                ? 'Dot macht es dir unten rechts vor.'
                : 'Während der Schreibzeit bleibt Dot ruhig. Probier es danach aus.'
            }
          >
            {writing.mode === 'idle' && (
              <div className="flex flex-wrap gap-2">
                {PREVIEW_DEMOS.map((demo) => (
                  <button
                    key={demo.label}
                    type="button"
                    onClick={() => dot.previewAnimation(demo.animation, demo.target)}
                    className={settingsButton}
                  >
                    {demo.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => dot.setPreviewPeek(!dot.previewPeek)}
                  className={settingsButton}
                >
                  <Eye size={15} aria-hidden="true" />
                  {dot.previewPeek ? 'Ganz zeigen' : 'Hervorlugen'}
                </button>
              </div>
            )}
          </SettingsCard>

          <div className="flex min-h-9 flex-wrap items-center justify-between gap-3 pt-2">
            <h2 className="text-lg font-semibold">Feineinstellungen</h2>
            {customized && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'resetDotPrefs' })}
                className={settingsButton}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Auf Vorgaben zurücksetzen
              </button>
            )}
          </div>

          <SettingsGroup title="Aussehen" description="Grösse, Druckfarben und Übergänge" defaultOpen>
            <SettingRow title="Grösse" htmlFor={`${baseId}-size`}>
              <input
                id={`${baseId}-size`}
                type="range"
                min={DOT_SIZE_RANGE.min}
                max={DOT_SIZE_RANGE.max}
                step={DOT_SIZE_RANGE.step}
                value={prefs.size}
                aria-valuetext={`${prefs.size} Pixel`}
                onChange={(e) => updatePrefs({ size: Number(e.target.value) })}
                className="w-48 cursor-pointer accent-accent"
              />
              <span aria-hidden="true" className="w-14 text-right tabular-nums text-ink-muted">
                {prefs.size} px
              </span>
            </SettingRow>
            <SettingRow
              title="Druckfarben im Hintergrund"
              detail="Cyan, Magenta und Gelb treten hinter Dot hervor."
            >
              <div
                role="group"
                aria-label="Druckfarben im Hintergrund"
                className="flex overflow-hidden rounded-sm border border-border-strong"
              >
                {DOT_CMY_LEVELS.map(({ id, label }) => {
                  const active = prefs.cmyIntensity === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updatePrefs({ cmyIntensity: id })}
                      className={`border-l border-border-strong px-3 py-1.5 first:border-l-0 focus-visible:-outline-offset-2 ${
                        active ? 'bg-selected font-semibold text-accent-strong' : 'bg-surface hover:bg-hover'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </SettingRow>
            <SettingSwitch
              checked={prefs.smoothTransitions}
              onChange={(smoothTransitions) => updatePrefs({ smoothTransitions })}
              title="Sanft ein- und ausblenden"
            />
          </SettingsGroup>

          <SettingsGroup title="Verhalten" description="Blinzeln, Blick, Spielereien und Schlaf">
            <SettingSwitch
              checked={prefs.idleBlink}
              onChange={(idleBlink) => updatePrefs({ idleBlink })}
              title="Blinzeln"
            />
            <SettingSwitch
              checked={prefs.idleMimic}
              onChange={(idleMimic) => updatePrefs({ idleMimic })}
              title="Lebendige Gesichtszüge"
              detail="Dot schaut sich ab und zu um, zwinkert oder gähnt."
            />
            <SettingSwitch
              checked={prefs.followCursor}
              onChange={(followCursor) => updatePrefs({ followCursor })}
              title="Augen folgen dir"
              detail="Dot schaut zum Mauszeiger und beim Schreiben zur Textstelle."
            />
            <SettingSwitch
              checked={prefs.playfulEmotes}
              onChange={(playfulEmotes) => updatePrefs({ playfulEmotes })}
              title="Spielereien"
              detail="Kitzle Dot mit der Maus, umkreise ihn oder zieh ihn auf wie eine Steinschleuder."
            />
            <SettingRow
              title="Einschlafen"
              htmlFor={`${baseId}-sleep`}
              detail="Wenn du so lange weder klickst, tippst noch scrollst."
            >
              <select
                id={`${baseId}-sleep`}
                value={prefs.sleepAfterMinutes}
                onChange={(e) => updatePrefs({ sleepAfterMinutes: Number(e.target.value) })}
                className={settingsField}
              >
                {DOT_SLEEP_OPTIONS.map(({ minutes, label }) => (
                  <option key={minutes} value={minutes}>
                    {label}
                  </option>
                ))}
              </select>
            </SettingRow>
          </SettingsGroup>

          <SettingsGroup title="Platz und Klick" description="Wo Dot sitzt und was ein Klick auf ihn zeigt">
            <SettingSwitch
              checked={prefs.peekWhileWriting}
              onChange={(peekWhileWriting) => updatePrefs({ peekWhileWriting })}
              title="Beim Schreiben hervorlugen"
              detail="Dot schaut im Journal am unteren Rand hervor. Ein Klick holt ihn hoch."
            />
            <SettingSwitch
              checked={prefs.stayInOverviews}
              onChange={(stayInOverviews) => updatePrefs({ stayInOverviews })}
              title="In Übersichten bleiben"
              detail="Zeigt Dot auch unter Journale, Fachbuch und üK-Arbeiten."
            />
            <SettingRow
              title="Ein Klick zeigt"
              htmlFor={`${baseId}-click`}
              detail={DOT_CLICK_ACTIONS.find((a) => a.id === prefs.clickAction)?.detail}
            >
              <select
                id={`${baseId}-click`}
                value={prefs.clickAction}
                onChange={(e) => updatePrefs({ clickAction: e.target.value as DotClickAction })}
                className={settingsField}
              >
                {DOT_CLICK_ACTIONS.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </SettingRow>
          </SettingsGroup>

          <SettingsGroup title="Hinweise" description="Was Dot von sich aus sagt">
            <SettingRow
              title="Hinweise pro Sitzung"
              htmlFor={`${baseId}-hints`}
              detail="Verknüpfungsvorschläge und Meilensteine zählen nicht dazu."
            >
              <select
                id={`${baseId}-hints`}
                value={prefs.maxHintsPerSession}
                onChange={(e) => updatePrefs({ maxHintsPerSession: Number(e.target.value) })}
                className={settingsField}
              >
                {DOT_HINT_LIMITS.map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? 'Keine' : n === 1 ? 'Höchstens 1' : `Bis zu ${n}`}
                  </option>
                ))}
              </select>
            </SettingRow>
            <SettingRow title="Anzeigedauer der Sprechblasen" htmlFor={`${baseId}-bubble`}>
              <select
                id={`${baseId}-bubble`}
                value={prefs.bubbleSpeed}
                onChange={(e) => updatePrefs({ bubbleSpeed: e.target.value as DotBubbleSpeed })}
                className={settingsField}
              >
                {DOT_BUBBLE_SPEEDS.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </SettingRow>
            <SettingSwitch
              checked={prefs.showMilestones}
              onChange={(showMilestones) => updatePrefs({ showMilestones })}
              title="Meilensteine feiern"
              detail="Zum Beispiel dein erstes abgeschlossenes Journal."
            />
            <SettingSwitch
              checked={prefs.suggestLinks}
              onChange={(suggestLinks) => updatePrefs({ suggestLinks })}
              title="Verknüpfungen vorschlagen"
              detail="Dot findet passende Journale, Kategorien und Schlagwörter. Du entscheidest, ob er sie übernimmt."
            />
            <SettingSwitch
              checked={prefs.showWritingTimer}
              onChange={(showWritingTimer) => updatePrefs({ showWritingTimer })}
              title="Schreibzeit anbieten und begleiten"
            />
            <SettingSwitch
              disabled={noHints}
              checked={prefs.showTermOfDay}
              onChange={(showTermOfDay) => updatePrefs({ showTermOfDay })}
              title="Fachbegriff des Tages"
              detail={noHints ? NEEDS_HINTS : 'Höchstens einmal täglich, aus deinen eigenen Journalen.'}
            />
            <SettingSwitch
              disabled={noHints}
              checked={prefs.showOverviewTips}
              onChange={(showOverviewTips) => updatePrefs({ showOverviewTips })}
              title="Tipps in Übersichten"
              detail={noHints ? NEEDS_HINTS : 'Kurze Tipps unter Journale, Fachbuch und üK-Arbeiten.'}
            />
            <SettingSwitch
              disabled={noHints}
              checked={prefs.showReflectionHint}
              onChange={(showReflectionHint) => updatePrefs({ showReflectionHint })}
              title="An leere Reflexion erinnern"
              detail={noHints ? NEEDS_HINTS : 'Wenn du ein Journal ohne Reflexion abschliesst.'}
            />
            <SettingSwitch
              checked={prefs.quietAfterQuickDismiss}
              onChange={(quietAfterQuickDismiss) => updatePrefs({ quietAfterQuickDismiss })}
              title="Ruhiger werden, wenn Dot stört"
              detail="Schliesst du drei Hinweise sofort wieder, bleibt Dot bis zum nächsten Start zurückhaltend."
            />
          </SettingsGroup>
        </>
      )}
    </div>
  );
}
