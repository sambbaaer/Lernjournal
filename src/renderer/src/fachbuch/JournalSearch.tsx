import { useEffect, useState } from 'react';
import { parseMarked, searchableWords, type SearchResult } from '@shared/search';
import { useApp } from '../state/AppContext';

export function useJournalSearch(query: string, includeArchived: boolean, enabled = true) {
  const { state } = useApp();
  const term = searchableWords(query).length > 0 ? query.trim() : '';
  const key = enabled && term ? JSON.stringify([term, includeArchived]) : '';
  const [answer, setAnswer] = useState<{ key: string; data: SearchResult | null } | null>(null);

  useEffect(() => {
    if (!key) return;
    let active = true;
    const timer = setTimeout(async () => {
      const res = await window.lernjournal.search.query({ query: term, includeArchived }).catch(() => null);
      if (active) setAnswer({ key, data: res?.ok ? res.data : null });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, term, includeArchived, state.journals, state.taxonomy]);

  const current = key && answer?.key === key ? answer : null;
  return {
    term,
    result: current?.data ?? null,
    failed: current?.data === null,
    pending: Boolean(key && !current),
  };
}

export function Marked({ text }: { text: string }) {
  return parseMarked(text).map((part, i) =>
    part.hit ? (
      <mark key={i} className="rounded-sm bg-highlight text-ink">
        {part.text}
      </mark>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}
