import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Files,
  GraduationCap,
} from 'lucide-react';
import type { BookOptions, ExportFormat } from '@shared/export';
import type { JournalSummary } from '@shared/journal';
import { filterLinkCandidates } from '@shared/links';
import type { UekVariant } from '@shared/uek';
import { displayTitle, formatDate } from '../journal/actions';
import { useApp } from '../state/AppContext';
import type { ExportDialogState } from '../state/app-state';
import { ViewFrame } from '../views/Views';
import { CollectionPanel } from './CollectionPanel';

type Route = 'qv' | 'book' | 'selection' | 'uek';
type Setup = Route | 'single' | 'collection';

const choices = [
  {
    id: 'qv',
    title: 'QV-Abgabe',
    description: 'Vorgemerkte Lernberichte für die Einreichung in PkOrg.',
    Icon: ClipboardCheck,
  },
  {
    id: 'book',
    title: 'Fachbuch',
    description: 'Dein Nachschlagewerk mit Themenkapiteln und Register.',
    Icon: BookOpen,
  },
  {
    id: 'selection',
    title: 'Eigene Auswahl',
    description: 'Ein Journal oder mehrere zusammen in einem Dokument.',
    Icon: Files,
  },
  {
    id: 'uek',
    title: 'üK-Arbeit',
    description: 'Eine Arbeit für den Druck oder die anonyme digitale Abgabe.',
    Icon: GraduationCap,
  },
] as const;

const setupTitles: Record<Setup, string> = {
  qv: 'QV-Abgabe vorbereiten',
  book: 'Fachbuch zusammenstellen',
  selection: 'Eigene Auswahl',
  single: 'Ein Journal exportieren',
  collection: 'Sammlung zusammenstellen',
  uek: 'üK-Arbeit vorbereiten',
};

const secondary =
  'rounded-md border border-border-strong px-4 py-2 text-sm font-medium hover:bg-hover disabled:opacity-50';

function ChoiceCard({
  Icon,
  title,
  description,
  onClick,
  opensDialog = false,
}: {
  Icon: typeof BookOpen;
  title: string;
  description: string;
  onClick: () => void;
  opensDialog?: boolean;
}) {
  const descriptionId = useId();
  return (
    <button
      type="button"
      aria-haspopup={opensDialog ? 'dialog' : undefined}
      aria-describedby={descriptionId}
      onClick={onClick}
      className="flex min-w-0 items-start gap-4 rounded-lg border border-border-strong bg-surface p-5 text-left hover:border-accent hover:bg-selected focus-visible:outline-offset-2"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-selected text-accent-strong">
        <Icon aria-hidden="true" size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span id={descriptionId} aria-hidden="true" className="mt-1 block text-sm text-ink-muted">
          {description}
        </span>
      </span>
      <ChevronRight aria-hidden="true" size={17} className="mt-1 shrink-0 text-accent-strong" />
    </button>
  );
}

export function ExportView() {
  const { dispatch } = useApp();
  const [route, setRoute] = useState<Route | null>(null);

  return (
    <ViewFrame title="Export">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-4">
        {choices.map(({ id, ...choice }) => (
          <ChoiceCard key={id} {...choice} opensDialog onClick={() => setRoute(id)} />
        ))}
      </div>
      {route && (
        <ExportSetup
          route={route}
          onClose={() => setRoute(null)}
          onContinue={(options) => {
            setRoute(null);
            dispatch({ type: 'openExport', ...options });
          }}
        />
      )}
    </ViewFrame>
  );
}

function ExportSetup({
  route,
  onClose,
  onContinue,
}: {
  route: Route;
  onClose: () => void;
  onContinue: (options: ExportDialogState) => void;
}) {
  const [step, setStep] = useState<Setup>(route);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useLayoutEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  function close() {
    dialogRef.current?.close();
    onClose();
  }

  function next(options: ExportDialogState) {
    dialogRef.current?.close();
    onContinue(options);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className={`m-auto max-h-[calc(100%_-_2rem)] w-[calc(100%_-_2rem)] overflow-auto rounded-xl border border-border-strong bg-surface text-ink shadow-xl backdrop:bg-black/35 ${
        step === 'qv' || step === 'collection' ? 'max-w-5xl' : 'max-w-2xl'
      }`}
    >
      <header className="border-b border-border bg-paper px-5 py-4 sm:px-6">
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className="workspace-heading text-xl">
          {setupTitles[step]}
        </h2>
      </header>
      <div className="@container p-5 sm:p-6">
        {step === 'selection' && (
          <div className="grid gap-3">
            <ChoiceCard
              Icon={FileText}
              title="Ein Journal"
              description="Den Lernbericht als einzelne Datei ausgeben."
              onClick={() => setStep('single')}
            />
            <ChoiceCard
              Icon={Files}
              title="Mehrere Journale"
              description="Eine Sammlung mit Titelseite und Inhaltsverzeichnis zusammenstellen."
              onClick={() => setStep('collection')}
            />
          </div>
        )}
        {step === 'qv' && <CollectionPanel mode="qv" onContinue={next} />}
        {step === 'collection' && <CollectionPanel onContinue={next} />}
        {step === 'book' && <BookSetup onContinue={next} />}
        {(step === 'single' || step === 'uek') && <SingleSetup uek={step === 'uek'} onContinue={next} />}
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-paper px-5 py-3 sm:px-6">
        {(step === 'collection' || step === 'single') && (
          <button
            type="button"
            className="mr-auto inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-hover"
            onClick={() => setStep('selection')}
          >
            <ArrowLeft aria-hidden="true" size={16} /> Zurück
          </button>
        )}
        <button type="button" className={secondary} onClick={close}>
          Abbrechen
        </button>
      </footer>
    </dialog>
  );
}

function FormatButtons({
  disabled,
  preferred = 'pdf',
  onChoose,
}: {
  disabled: boolean;
  preferred?: ExportFormat;
  onChoose: (format: ExportFormat) => void;
}) {
  const labels = { pdf: 'PDF', docx: 'Word' } as const;
  const alternative: ExportFormat = preferred === 'pdf' ? 'docx' : 'pdf';
  return (
    <div className="flex flex-wrap gap-2">
      {[preferred, alternative].map((format) => (
        <button
          key={format}
          type="button"
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={() => onChoose(format)}
          className={
            format === preferred
              ? 'rounded-md bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-50'
              : secondary
          }
        >
          Als {labels[format]} exportieren …
        </button>
      ))}
    </div>
  );
}

function BookSetup({ onContinue }: { onContinue: (options: ExportDialogState) => void }) {
  const { state } = useApp();
  const [book, setBook] = useState<BookOptions>({ includeDrafts: false, includeArchived: false });
  const count = state.journals.filter((j) =>
    j.status === 'archived'
      ? book.includeArchived
      : Boolean(j.uek) || j.status === 'completed' || book.includeDrafts,
  ).length;
  return (
    <div className="space-y-4 text-sm">
      <p>
        Abgeschlossene Lernberichte bilden die Themenkapitel. Deine üK-Arbeiten stehen in einem eigenen
        Kapitel. Das Register führt zu Schlagwörtern, Fachbegriffen und Merkstellen.
      </p>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="size-4 accent-accent"
          checked={book.includeDrafts}
          onChange={(event) => setBook({ ...book, includeDrafts: event.target.checked })}
        />
        Entwürfe von Lernberichten einbeziehen
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="size-4 accent-accent"
          checked={book.includeArchived}
          onChange={(event) => setBook({ ...book, includeArchived: event.target.checked })}
        />
        Archivierte einbeziehen
      </label>
      <p role="status" className="text-ink-muted">
        {count === 1 ? '1 Eintrag' : `${count} Einträge`}
      </p>
      <FormatButtons
        disabled={count === 0}
        onChoose={(format) => onContinue({ journalIds: [], book, format })}
      />
    </div>
  );
}

function DocumentOption({ journal }: { journal: JournalSummary }) {
  return (
    <option value={journal.id}>
      {journal.uek ? `üK-Arbeit ${journal.uek.slot} · ` : ''}
      {displayTitle(journal.title)} · {formatDate(journal.workDate)}
    </option>
  );
}

function SingleSetup({
  uek,
  onContinue,
}: {
  uek: boolean;
  onContinue: (options: ExportDialogState) => void;
}) {
  const { state } = useApp();
  const [selectedId, setSelectedId] = useState('');
  const [variant, setVariant] = useState<UekVariant>('print');
  const [query, setQuery] = useState('');
  const journals = state.journals.filter((journal) => Boolean(journal.uek) === uek);
  const candidates = query.trim()
    ? filterLinkCandidates(
        journals.map((journal) => ({
          ...journal,
          title: displayTitle(journal.title),
          extra: [
            ...state.taxonomy.categories
              .filter(({ id }) => journal.categoryIds.includes(id))
              .map(({ name }) => name),
            ...state.taxonomy.tags.filter(({ id }) => journal.tagIds.includes(id)).map(({ name }) => name),
          ],
        })),
        query,
      )
    : journals;
  const journalId = selectedId || (candidates.length === 1 ? candidates[0]!.id : '');
  const selectable = candidates.some(({ id }) => id === journalId);
  if (journals.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        {uek
          ? 'Lege zuerst unter «üK-Arbeiten» eine Arbeit an.'
          : 'Es gibt noch keine Lernberichte zum Exportieren.'}
      </p>
    );
  }
  return (
    <div className="space-y-4 text-sm">
      {!uek && journals.length > 1 && (
        <label className="flex flex-col gap-1 font-semibold">
          Journale filtern
          <input
            type="search"
            className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 font-normal placeholder:text-ink-muted"
            placeholder="Titel, Datum, Kategorie oder Schlagwort"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedId('');
            }}
          />
        </label>
      )}
      <label className="flex flex-col gap-1 font-semibold">
        {uek ? 'üK-Arbeit wählen' : 'Journal wählen'}
        <select
          className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 font-normal"
          value={journalId}
          onChange={(event) => setSelectedId(event.target.value)}
        >
          <option value="" disabled>
            {candidates.length ? 'Bitte wählen' : 'Keine passenden Journale'}
          </option>
          {candidates.map((journal) => (
            <DocumentOption key={journal.id} journal={journal} />
          ))}
        </select>
      </label>
      {uek && (
        <fieldset>
          <legend className="mb-2 font-semibold">Abgabevariante</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ['print', 'Druck', 'Mit Namen und Unterschriftslinien.'],
                ['anonymous', 'Digital (anonym)', 'Ohne Profilnamen in den erzeugten Angaben.'],
              ] as const
            ).map(([id, label, description]) => (
              <VariantOption
                key={id}
                checked={variant === id}
                onChange={() => setVariant(id)}
                description={description}
              >
                {label}
              </VariantOption>
            ))}
          </div>
        </fieldset>
      )}
      <FormatButtons
        disabled={!selectable}
        preferred={uek ? (variant === 'print' ? 'pdf' : 'docx') : 'pdf'}
        onChoose={(format) => onContinue({ journalIds: [journalId], format, ...(uek && { uek: variant }) })}
      />
    </div>
  );
}

function VariantOption({
  checked,
  onChange,
  description,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  description: string;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 hover:bg-hover has-checked:border-accent has-checked:bg-selected">
      <input
        type="radio"
        name="uek-export-variant"
        className="mt-0.5 size-4 shrink-0 accent-accent"
        checked={checked}
        onChange={onChange}
      />
      <span>
        <span className="block font-semibold">{children}</span>
        <span className="mt-1 block text-ink-muted">{description}</span>
      </span>
    </label>
  );
}
