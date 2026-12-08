// Auswahl der Akzentfarbe als Farbfächer: Farbfeld oben, darunter Nummer und
// Name wie auf einem Pantone-Fächer. Assistent und Einstellungen zeigen
// dieselbe Auswahl.
import { useId } from 'react';
import { Check } from 'lucide-react';
import { ACCENT_COLORS, type AccentColor } from '../state/accent-color';

type Props = {
  label: string;
  value: AccentColor;
  onChange: (value: AccentColor) => void;
};

export function AccentColorField({ label, value, onChange }: Props) {
  const group = useId();
  const noteId = `${group}-note`;

  return (
    <fieldset className="min-w-0" aria-describedby={noteId}>
      <legend className="text-sm font-semibold">{label}</legend>
      <p id={noteId} className="mt-1 text-xs text-ink-muted">
        Farbfächer nach PMS-Nummern · färbt Akzente und Titelleiste · Bildschirmannäherung, Nummern und Namen
        mit Augenzwinkern
      </p>
      <div className="accent-options mt-3 grid gap-2.5">
        {ACCENT_COLORS.map(({ id, pms, name, hex }) => (
          <label key={id} className="accent-chip" data-accent={id}>
            <input
              className="accent-chip-input"
              type="radio"
              name={group}
              value={id}
              checked={id === value}
              aria-label={`PMS ${pms} – ${name}`}
              onChange={() => onChange(id)}
            />
            <span className="accent-chip-swatch" style={{ background: hex }} aria-hidden="true">
              {id === value && <Check className="accent-chip-check" size={18} strokeWidth={3} />}
            </span>
            <span className="accent-chip-label" aria-hidden="true">
              <span className="accent-chip-brand">PMS</span>
              <span className="accent-chip-number">{pms}</span>
              <span className="accent-chip-name">{name}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
