import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileText } from 'lucide-react';
import type { JSONContent } from '@tiptap/react';
import { LEARNING_PLACE_LABELS, type JournalDetail } from '@shared/journal';
import { SectionEditor } from '../editor/SectionEditor';
import { displayTitle, formatDate, openJournal } from '../journal/actions';
import { StatusBadge } from '../journal/StatusBadge';
import { useApp } from '../state/AppContext';

export function FachbuchReader({
  id,
  revealMark,
  onBack,
  onReadJournal,
}: {
  id: string;
  revealMark?: string;
  onBack: () => void;
  onReadJournal: (id: string) => void;
}) {
  const { dispatch } = useApp();
  const heading = useRef<HTMLHeadingElement>(null);
  const [journal, setJournal] = useState<JournalDetail | null | false>(null);

  useEffect(() => {
    let mounted = true;
    void window.lernjournal.journal.get({ id }).then(
      (result) => {
        if (mounted) setJournal(result.ok ? result.data : false);
      },
      () => {
        if (mounted) setJournal(false);
      },
    );
    return () => {
      mounted = false;
    };
  }, [id]);

  useEffect(() => {
    if (!revealMark) heading.current?.focus();
  }, [journal, revealMark]);

  const sections = journal
    ? journal.sections.filter(({ doc }) =>
        (doc as JSONContent).content?.some(
          (node) => node.type !== 'paragraph' || node.content?.some((child) => child.text?.trim()),
        ),
      )
    : [];
  const namedSections = sections.filter(({ heading }) => heading);
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-8 items-center gap-2 rounded-md px-2 text-sm font-medium text-accent-strong hover:bg-hover"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Zur Übersicht
        </button>
        {journal && (
          <button
            type="button"
            onClick={() => void openJournal(dispatch, journal.id)}
            className="inline-flex min-h-8 items-center gap-2 rounded-md px-2 text-sm text-accent-strong hover:bg-hover"
          >
            <FileText size={15} aria-hidden="true" /> Zur Journalansicht
          </button>
        )}
      </div>
      {journal ? (
        <article
          aria-labelledby="fachbuch-lesetitel"
          className="document-paper min-w-0 space-y-5 rounded-md border border-border bg-surface px-5 py-6 sm:px-7 lg:px-9"
        >
          <header className="border-b border-border pb-4">
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
              <StatusBadge status={journal.status} />
              <span>
                {formatDate(journal.workDate)} · {LEARNING_PLACE_LABELS[journal.learningPlace]}
              </span>
            </div>
            <h2 id="fachbuch-lesetitel" ref={heading} tabIndex={-1} className="workspace-heading text-2xl">
              {displayTitle(journal.title)}
            </h2>
          </header>
          {namedSections.length > 1 && (
            <nav aria-label="Abschnitte in diesem Journal">
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {namedSections.map(({ id, heading }) => (
                  <li key={id}>
                    <button
                      type="button"
                      className="min-h-6 text-accent-strong underline underline-offset-2"
                      onClick={() => document.getElementById(`leseabschnitt-${id}`)?.focus()}
                    >
                      {heading}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {sections.length === 0 && (
            <p className="text-sm text-ink-muted">Dieses Journal hat noch keinen Inhalt.</p>
          )}
          {sections.map(({ id, heading, doc }) => (
            <section key={id} aria-labelledby={heading ? `leseabschnitt-${id}` : undefined}>
              {heading && (
                <h3 id={`leseabschnitt-${id}`} tabIndex={-1} className="workspace-heading mb-2 text-lg">
                  {heading}
                </h3>
              )}
              <SectionEditor
                journalId={journal.id}
                label={heading ?? 'Inhalt'}
                hint=""
                content={doc as JSONContent}
                readOnly
                onReadJournal={onReadJournal}
              />
            </section>
          ))}
        </article>
      ) : (
        <p role="status" className="p-4 text-sm text-ink-muted">
          {journal === false ? 'Dieses Journal konnte nicht geladen werden.' : 'Journal wird geladen …'}
        </p>
      )}
    </div>
  );
}
