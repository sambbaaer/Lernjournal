// Dialog «Handyfotos (Foto-Eingang)»: zeigt die neuesten Fotos aus dem
// verknüpften lokalen Ordner als Kacheln und fügt gewählte Fotos direkt an der
// Schreibmarke ins Journal ein (inkl. lokaler HEIC-Umwandlung).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  ImageOff,
  LoaderCircle,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import type { PhotoInboxItem, PhotoInboxList } from '@shared/photo-inbox';
import { useApp } from '../state/AppContext';
import { insertImages } from './insert-image';
import {
  cachedHeicPreview,
  formatPhotoSize,
  formatPhotoTime,
  loadHeicPreview,
  photoInboxUrl,
} from './photo-inbox-ui';

function PhotoTilePreview({ item }: { item: PhotoInboxItem }) {
  const holderRef = useRef<HTMLDivElement>(null);
  const [broken, setBroken] = useState(false);
  const [heicState, setHeicState] = useState<'idle' | 'loading' | 'ready' | 'error'>(() =>
    item.ext === 'heic' && cachedHeicPreview(item.id) ? 'ready' : 'idle',
  );
  const [heicUrl, setHeicUrl] = useState<string | null>(() =>
    item.ext === 'heic' ? cachedHeicPreview(item.id) : null,
  );

  useEffect(() => {
    if (item.ext !== 'heic' || heicUrl) return;
    const node = holderRef.current;
    if (!node) return;
    const abort = new AbortController();

    const startDecode = () => {
      setHeicState('loading');
      void loadHeicPreview(item.id, abort.signal).then((url) => {
        if (abort.signal.aborted) return;
        if (url) {
          setHeicUrl(url);
          setHeicState('ready');
        } else {
          setHeicState('error');
        }
      });
    };

    if (typeof IntersectionObserver === 'undefined') {
      startDecode();
      return () => abort.abort();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          startDecode();
        }
      },
      { rootMargin: '120px' },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      abort.abort();
    };
  }, [item.ext, item.id, heicUrl]);

  if (item.ext === 'heic') {
    return (
      <div
        ref={holderRef}
        className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-surface-muted"
      >
        {heicUrl ? (
          <img src={heicUrl} alt="" className="h-full w-full object-cover" />
        ) : heicState === 'error' ? (
          <div className="flex flex-col items-center gap-1 text-xs text-ink-muted">
            <ImageOff aria-hidden="true" size={20} />
            <span>HEIC-Vorschau nicht lesbar</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1 text-xs text-ink-muted">
            <LoaderCircle aria-hidden="true" size={18} className="animate-spin" />
            <span>HEIC wird geladen …</span>
          </div>
        )}
        <span className="absolute bottom-1.5 left-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
          HEIC
        </span>
      </div>
    );
  }

  return (
    <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-surface-muted">
      {broken ? (
        <div className="flex flex-col items-center gap-1 text-xs text-ink-muted">
          <ImageOff aria-hidden="true" size={20} />
          <span>Vorschau nicht lesbar</span>
        </div>
      ) : (
        <img
          src={photoInboxUrl(item.id)}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

export function PhotoInboxDialog({
  editor,
  journalId,
  onClose,
}: {
  editor: Editor;
  journalId: string;
  onClose: () => void;
}) {
  const { dispatch } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<PhotoInboxList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inserting, setInserting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await window.lernjournal.photoInbox.list();
    setLoading(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setData(res.data);
    setSelectedIds((prev) => prev.filter((id) => res.data.items.some((item) => item.id === id)));
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    let active = true;
    void window.lernjournal.photoInbox.list().then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setData(res.data);
    });
    return () => {
      active = false;
    };
  }, []);

  async function chooseFolder() {
    setError(null);
    const res = await window.lernjournal.photoInbox.chooseFolder();
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    await load();
  }

  async function applySuggestion(id: string) {
    setError(null);
    const res = await window.lernjournal.photoInbox.useSuggestion({ id });
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    await load();
  }

  function toggleSelect(id: string) {
    if (inserting) return;
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function insertByIds(ids: string[]) {
    if (inserting || ids.length === 0) return;
    setInserting(true);
    setError(null);
    try {
      const files: File[] = [];
      for (const id of ids) {
        const res = await window.lernjournal.photoInbox.readFile({ id });
        if (!res.ok) {
          dispatch({ type: 'notice', text: res.error.message });
          continue;
        }
        const bytes = new Uint8Array(res.data.data);
        files.push(new File([bytes], res.data.name, { type: res.data.mime }));
      }
      if (files.length === 0) {
        setError('Die gewählten Fotos konnten nicht gelesen werden.');
        return;
      }
      onClose();
      if (!editor.isDestroyed) {
        await insertImages(editor, files, journalId, dispatch);
      }
    } finally {
      setInserting(false);
    }
  }

  const items = data?.items ?? [];
  const hasFolder = Boolean(data?.folderPath);
  const folderExists = Boolean(data?.folderExists);
  const selectedCount = selectedIds.length;

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="photo-inbox-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!inserting) onClose();
      }}
      className="m-auto flex max-h-[85vh] w-[calc(100%_-_2rem)] max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-surface text-ink shadow-xl backdrop:bg-black/45"
    >
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 id="photo-inbox-title" className="flex items-center gap-2 text-base font-semibold">
            <Smartphone aria-hidden="true" size={18} className="text-accent-strong" />
            Handyfotos (Foto-Eingang)
          </h2>
          {data?.folderPath && (
            <p className="mt-0.5 truncate text-xs text-ink-muted" title={data.folderPath}>
              Ordner: <span className="font-medium text-ink">{data.folderName}</span> · {data.folderPath}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {hasFolder && (
            <>
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading || inserting}
                title="Ordner neu einlesen"
                className="inline-flex min-h-8 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium hover:bg-hover disabled:opacity-50"
              >
                <RefreshCw aria-hidden="true" size={14} className={loading ? 'animate-spin' : ''} />
                Aktualisieren
              </button>
              {folderExists && (
                <button
                  type="button"
                  onClick={() => void window.lernjournal.photoInbox.showFolder()}
                  disabled={inserting}
                  title="Ordner im Explorer öffnen"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-border-strong bg-surface text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-50"
                >
                  <ExternalLink aria-hidden="true" size={14} />
                  <span className="sr-only">Ordner im Explorer öffnen</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void chooseFolder()}
                disabled={inserting}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium hover:bg-hover disabled:opacity-50"
              >
                <FolderOpen aria-hidden="true" size={14} />
                Ordner ändern
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => !inserting && onClose()}
            disabled={inserting}
            title="Schliessen"
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-50"
          >
            <X aria-hidden="true" size={16} />
            <span className="sr-only">Schliessen</span>
          </button>
        </div>
      </div>

      {/* Inhalt */}
      <div className="min-h-60 flex-1 overflow-y-auto p-5">
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-sm border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        )}

        {loading && !data ? (
          <div className="flex h-52 flex-col items-center justify-center gap-2 text-sm text-ink-muted">
            <LoaderCircle aria-hidden="true" size={22} className="animate-spin" />
            <span>Foto-Eingang wird geladen …</span>
          </div>
        ) : !hasFolder ? (
          /* Ersteinrichtung direkt aus dem Dialog */
          <div className="mx-auto max-w-lg space-y-5 py-4 text-sm">
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold">Ordner für Handyfotos verknüpfen</h3>
              <p className="text-ink-muted">
                Wähle einmalig den Ordner, in dem deine Fotos vom Smartphone landen (z. B.
                OneDrive-Kamera-Upload, iCloud Fotos oder ein eigener Ordner nach USB-Übertragung). Danach
                fügst du die neuesten Bilder direkt mit einem Klick ins Journal ein.
              </p>
            </div>

            {data && data.suggestions.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Auf diesem Computer gefunden
                </p>
                <div className="space-y-2">
                  {data.suggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => void applySuggestion(s.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-left hover:border-accent hover:bg-hover"
                    >
                      <span className="min-w-0">
                        <span className="block font-medium text-ink">{s.label}</span>
                        <span className="block truncate text-xs text-ink-muted">{s.path}</span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-accent-strong">Übernehmen</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void chooseFolder()}
                className="inline-flex items-center gap-2 rounded-sm bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover"
              >
                <FolderOpen aria-hidden="true" size={16} />
                Ordner wählen …
              </button>
              <span className="text-xs text-ink-muted">
                Unterstützt JPEG, PNG, WebP und iPhone-HEIC – 100 % lokal.
              </span>
            </div>
          </div>
        ) : !folderExists ? (
          /* Ordner momentan nicht erreichbar */
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-10 text-center text-sm">
            <AlertTriangle aria-hidden="true" size={28} className="text-accent-strong" />
            <p className="font-semibold">Der gewählte Ordner ist gerade nicht erreichbar</p>
            <p className="text-ink-muted">
              Prüfe, ob OneDrive verbunden oder das USB-Gerät angesteckt ist, oder wähle einen anderen Ordner.
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center gap-1.5 rounded-sm border border-border-strong px-3 py-1.5 font-medium hover:bg-hover"
              >
                <RefreshCw aria-hidden="true" size={14} /> Erneut prüfen
              </button>
              <button
                type="button"
                onClick={() => void chooseFolder()}
                className="inline-flex items-center gap-1.5 rounded-sm bg-action px-3 py-1.5 font-semibold text-white hover:bg-action-hover"
              >
                <FolderOpen aria-hidden="true" size={14} /> Anderen Ordner wählen …
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          /* Ordner leer */
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-10 text-center text-sm">
            <ImageIcon aria-hidden="true" size={28} className="text-ink-muted" />
            <p className="font-semibold">Keine Bilder in diesem Ordner gefunden</p>
            <p className="text-ink-muted">
              Lege Fotos im Format JPEG, PNG, WebP oder HEIC direkt in «{data?.folderName}» ab und klicke auf
              «Aktualisieren».
            </p>
          </div>
        ) : (
          /* Kachelraster der neuesten Handyfotos */
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {items.map((item) => {
              const idx = selectedIds.indexOf(item.id);
              const isSelected = idx >= 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={inserting}
                  onClick={() => toggleSelect(item.id)}
                  onDoubleClick={() => void insertByIds([item.id])}
                  title={`${item.name} (${formatPhotoSize(item.size)}) – Doppelklick fügt direkt ein`}
                  className={`group relative flex flex-col overflow-hidden rounded-md border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    isSelected
                      ? 'border-accent ring-2 ring-accent/40'
                      : 'border-border hover:border-border-strong'
                  }`}
                >
                  <PhotoTilePreview item={item} />
                  <span
                    aria-hidden="true"
                    className={`absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold shadow-xs transition-colors ${
                      isSelected
                        ? 'border-accent bg-accent text-white'
                        : 'border-white/80 bg-black/35 text-transparent group-hover:bg-black/50'
                    }`}
                  >
                    {selectedCount > 1 && isSelected ? idx + 1 : <Check size={14} />}
                  </span>
                  <div className="bg-surface px-2.5 py-2">
                    <p className="truncate text-xs font-medium text-ink">{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">{formatPhotoTime(item.modifiedAt)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Fusszeile */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/40 px-5 py-3 text-sm">
        <p className="text-xs text-ink-muted">
          {!hasFolder || !folderExists
            ? 'Tipp: Ein Doppelklick auf ein Foto fügt es direkt ein.'
            : selectedCount > 0
              ? `${selectedCount} ${selectedCount === 1 ? 'Foto' : 'Fotos'} ausgewählt · Doppelklick fügt direkt ein`
              : data?.truncated
                ? `Neueste ${items.length} von ${data.totalFound} Fotos im Ordner`
                : `${items.length} ${items.length === 1 ? 'Foto' : 'Fotos'} im Ordner`}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => !inserting && onClose()}
            disabled={inserting}
            className="rounded-sm border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium hover:bg-hover disabled:opacity-50"
          >
            Abbrechen
          </button>
          {hasFolder && folderExists && items.length > 0 && (
            <button
              type="button"
              disabled={selectedCount === 0 || inserting}
              onClick={() => void insertByIds(selectedIds)}
              className="inline-flex items-center gap-1.5 rounded-sm bg-action px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-50"
            >
              {inserting ? (
                <>
                  <LoaderCircle aria-hidden="true" size={15} className="animate-spin" />
                  Wird eingefügt …
                </>
              ) : selectedCount > 1 ? (
                `${selectedCount} Fotos einfügen`
              ) : (
                'Foto einfügen'
              )}
            </button>
          )}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
