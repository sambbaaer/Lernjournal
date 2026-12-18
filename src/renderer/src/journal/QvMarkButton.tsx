import { useState } from 'react';
import { Star } from 'lucide-react';
import type { JournalSummary } from '@shared/journal';
import { useApp } from '../state/AppContext';
import { setQvSelected } from './actions';

export function QvMarkButton({ journal }: { journal: JournalSummary | null }) {
  const { dispatch } = useApp();
  const [saving, setSaving] = useState(false);

  async function toggle() {
    if (saving || !journal) return;
    setSaving(true);
    await setQvSelected(dispatch, journal.id, !journal.qvSelected);
    setSaving(false);
  }

  return (
    <button
      type="button"
      disabled={!journal}
      aria-pressed={journal?.qvSelected ?? false}
      aria-disabled={saving || undefined}
      onClick={() => void toggle()}
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-sm border px-2 text-sm hover:bg-hover ${
        journal?.qvSelected ? 'border-warning bg-warning-bg text-warning' : 'border-border-strong'
      }`}
    >
      <Star aria-hidden="true" size={15} fill={journal?.qvSelected ? 'currentColor' : 'none'} />
      Für QV vormerken
    </button>
  );
}
