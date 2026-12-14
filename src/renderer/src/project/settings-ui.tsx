// Gemeinsame Bausteine der Einstellungen: Karte, Zeile (Text links, Bedienelement
// rechts) und Schalter. So sehen alle Bereiche gleich aus und lesen sich gleich.
import { useId, type ReactNode, type Ref } from 'react';
import { ChevronDown } from 'lucide-react';

export const settingsCard = 'rounded-lg border border-border bg-surface p-5';
export const settingsField =
  'rounded-sm border border-border-strong bg-surface px-3 py-1.5 text-sm disabled:opacity-60';
export const settingsButton =
  'inline-flex items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium hover:bg-hover disabled:opacity-50';

export function SettingsCard({
  id,
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  const ownId = useId();
  const headingId = id ?? ownId;
  return (
    <section aria-labelledby={headingId} className={settingsCard}>
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}

// Aufklappbare Karte für Einstellungen, die man selten braucht
export function SettingsGroup({
  title,
  description,
  defaultOpen = false,
  children,
}: {
  title: string;
  description: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="settings-group rounded-lg border border-border bg-surface">
      <summary className="flex cursor-pointer items-center gap-4 rounded-lg px-5 py-3.5 hover:bg-hover">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-ink-muted">{description}</span>
        </span>
        <ChevronDown aria-hidden="true" size={18} className="settings-group-icon shrink-0 text-ink-muted" />
      </summary>
      <div className="border-t border-border-subtle px-5 py-4">
        <SettingRows>{children}</SettingRows>
      </div>
    </details>
  );
}

export function SettingRows({ children }: { children: ReactNode }) {
  return <div className="settings-rows text-sm">{children}</div>;
}

// Zeile mit eigenem Bedienelement (Auswahl, Zahl, Knopf)
export function SettingRow({
  title,
  detail,
  htmlFor,
  children,
}: {
  title: string;
  detail?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <div className="min-w-56 flex-1">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="font-medium">
            {title}
          </label>
        ) : (
          <p className="font-medium">{title}</p>
        )}
        {detail && <p className="text-ink-muted">{detail}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

// Ein-/Aus-Schalter. Bleibt eine echte Checkbox (Tastatur, Screenreader, Kontrastdesign).
export function SettingSwitch({
  title,
  detail,
  checked,
  onChange,
  disabled = false,
  inputRef,
}: {
  title: string;
  detail?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={`flex items-center justify-between gap-6 ${disabled ? 'cursor-default' : 'cursor-pointer'}`}
    >
      <span className="min-w-0 flex-1">
        <span id={`${id}-title`} className={`block font-medium ${disabled ? 'text-ink-muted' : ''}`}>
          {title}
        </span>
        {detail && (
          <span id={`${id}-detail`} className="block text-ink-muted">
            {detail}
          </span>
        )}
      </span>
      <input
        ref={inputRef}
        id={id}
        type="checkbox"
        className="settings-switch"
        aria-labelledby={`${id}-title`}
        aria-describedby={detail ? `${id}-detail` : undefined}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
