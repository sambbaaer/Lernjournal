// Dialog «Weblink einfügen». Nur https/http-Adressen; «www.» wird ergänzt.
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { webUrl, WebPreviewFetchUrl, type WebPreview } from '@shared/web-preview';
import { loadWebPreview } from './web-preview';

export function normalizeUrl(input: string): string | null {
  return webUrl(input)?.href ?? null;
}

export function LinkDialog({
  initial,
  journalId,
  existingCard,
  onSubmit,
  onRemove,
  onCancel,
}: {
  initial: string;
  journalId: string;
  existingCard?: WebPreview;
  onSubmit: (url: string, preview: WebPreview | null) => void;
  onRemove: (() => void) | null;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [withPreview, setWithPreview] = useState(!initial || !!existingCard);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    inputRef.current?.select();
    return () => {
      pending.current?.abort();
      dialog.close();
    };
  }, []);

  const normalized = normalizeUrl(value);
  const cached = existingCard && normalized === existingCard.url ? existingCard : null;
  const useCached =
    cached &&
    (!WebPreviewFetchUrl.safeParse(cached.url).success ||
      cached.title ||
      cached.description ||
      cached.mediaId)
      ? cached
      : null;
  const canPreview = !!useCached || !value.trim() || WebPreviewFetchUrl.safeParse(normalized).success;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending.current) return;
    const url = normalizeUrl(value);
    if (!url) return setError('Bitte eine Webadresse eingeben, z. B. https://www.fogra.org');
    if (!withPreview || !canPreview) return onSubmit(url, null);
    if (useCached) return onSubmit(url, useCached);
    setError(null);
    setLoading(true);
    const load = new AbortController();
    pending.current = load;
    const preview = await loadWebPreview(url, journalId, load.signal);
    if (!load.signal.aborted) onSubmit(url, preview);
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="link-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-md border border-border bg-surface text-ink shadow-xl backdrop:bg-black/40"
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-3 p-6">
        <h2 id="link-title" className="text-lg font-semibold">
          Weblink
        </h2>
        <div>
          <label htmlFor="link-url" className="mb-1 block text-sm font-semibold">
            Adresse
          </label>
          <input
            ref={inputRef}
            id="link-url"
            value={value}
            readOnly={loading}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            placeholder="https://"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'link-error' : undefined}
            className="w-full rounded-sm border border-border-strong px-3 py-2 text-sm"
          />
          {error && (
            <p id="link-error" className="mt-1 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
        <label className="flex min-h-6 items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={withPreview && canPreview}
            disabled={loading || !canPreview}
            onChange={(event) => {
              setWithPreview(event.target.checked);
              setError(null);
            }}
            aria-describedby="link-preview-info"
            className="h-4 w-4 accent-accent"
          />
          Als Vorschaukarte einfügen
        </label>
        <p id="link-preview-info" className="text-xs text-ink-muted">
          {!canPreview
            ? 'Nur als Link verfügbar. Neue Vorschauen brauchen HTTPS auf dem Standardport, ohne Anmeldedaten und mit höchstens 2048 Zeichen.'
            : useCached
              ? 'Die gespeicherte Vorschau bleibt erhalten.'
              : 'Beim Übernehmen ruft Lernjournal die Webseite und ihr Vorschaubild über HTTPS ab, falls verfügbar.'}
        </p>
        {loading && (
          <p role="status" className="text-sm text-ink-muted">
            Vorschau wird geladen …
          </p>
        )}
        <div className="flex justify-between gap-2 pt-2">
          <div>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                disabled={loading}
                className="rounded-sm px-3 py-2 text-sm hover:bg-hover disabled:opacity-50"
              >
                Link entfernen
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-sm border border-border-strong px-4 py-2 text-sm hover:bg-hover"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-sm bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-50"
            >
              Übernehmen
            </button>
          </div>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
