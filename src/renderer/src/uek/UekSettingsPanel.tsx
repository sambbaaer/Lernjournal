import { useState, type FormEvent } from 'react';
import { DEFAULT_UEK_SETTINGS, UEK_FONTS, UekSettingsSchema } from '@shared/uek';
import { SettingsCard } from '../project/settings-ui';
import { useApp } from '../state/AppContext';

const field = 'min-w-0 rounded-sm border border-border-strong bg-surface px-2 py-1.5';
const numbers = [
  { key: 'slots', label: 'Anzahl üK-Arbeiten', min: 1, max: 50 },
  { key: 'minimum', label: 'Mindestumfang in Zeichen', min: 0, max: 1_000_000 },
  { key: 'maximum', label: 'Höchstumfang in Zeichen', min: 1, max: 1_000_000 },
  { key: 'fontSize', label: 'Schriftgrösse in Punkt', min: 10, max: 24 },
] as const;

export function UekSettingsPanel() {
  const { state, dispatch } = useApp();
  const initial = state.project?.uekSettings ?? DEFAULT_UEK_SETTINGS;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const settings = UekSettingsSchema.safeParse({
      ...Object.fromEntries(numbers.map(({ key }) => [key, Number(form.get(key))])),
      withSpaces: form.get('count') === 'with',
      font: form.get('font'),
      independence: form.get('independence'),
      confirmation: form.get('confirmation'),
    });
    if (!settings.success)
      return setError(
        'Prüfe die Einstellungen. Der Mindestumfang darf den Höchstumfang nicht überschreiten.',
      );
    setError('');
    setSaving(true);
    try {
      const result = await window.lernjournal.project.updateUekSettings(settings.data);
      if (!result.ok) return setError('Die Einstellungen konnten nicht gespeichert werden.');
      dispatch({ type: 'uekSettingsUpdated', settings: result.data });
      dispatch({ type: 'notice', text: 'Einstellungen für üK-Arbeiten gespeichert.' });
    } catch {
      setError('Die Einstellungen konnten nicht gespeichert werden.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsCard
      title="üK-Arbeiten"
      description="Umfang, Schrift und Erklärungen. Massgebend ist immer der Auftrag deines üK."
    >
      <form onSubmit={(event) => void save(event)} className="space-y-4 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          {numbers.map(({ key, label, min, max }) => (
            <label key={key} className="flex flex-col gap-1">
              {label}{' '}
              <input
                className={field}
                type="number"
                name={key}
                min={min}
                max={max}
                defaultValue={initial[key]}
                required
              />
            </label>
          ))}
          <label className="flex flex-col gap-1">
            Massgebliche Zeichenzählung
            <select className={field} name="count" defaultValue={initial.withSpaces ? 'with' : 'without'}>
              <option value="with">Mit Leerzeichen</option>
              <option value="without">Ohne Leerzeichen</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            Schrift für PDF und Word
            <select className={field} name="font" defaultValue={initial.font}>
              {UEK_FONTS.map((font) => (
                <option key={font}>{font}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1">
          Eigenständigkeitserklärung
          <textarea
            className={field}
            name="independence"
            defaultValue={initial.independence}
            rows={3}
            maxLength={2000}
          />
        </label>
        <label className="flex flex-col gap-1">
          Bestätigung Betrieb
          <textarea
            className={field}
            name="confirmation"
            defaultValue={initial.confirmation}
            rows={3}
            maxLength={2000}
          />
        </label>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-sm bg-action px-4 py-2 font-semibold text-white hover:bg-action-hover disabled:opacity-50"
        >
          Einstellungen speichern
        </button>
      </form>
    </SettingsCard>
  );
}
