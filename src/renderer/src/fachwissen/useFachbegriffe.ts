// Automatisch erkannte Fachbegriffe (ADR 0014) für Fachbuch und Journal.
// Fragt den Hauptprozess im Hintergrund, sobald sich Journale ändern (nach
// dem Speichern), und nie, wenn die Erkennung ausgeschaltet ist.
import { useEffect, useMemo, useState } from 'react';
import { begriffsIndex, type BegriffsIndex } from '@shared/fachwissen/erkennen';
import type { FachwissenScan } from '@shared/fachwissen/ipc';
import { useApp } from '../state/AppContext';

const DELAY_MS = 250;

export function useFachbegriffe(): BegriffsIndex | null {
  const { state } = useApp();
  const enabled = state.autoTerms && state.project !== null;
  const [scan, setScan] = useState<FachwissenScan | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void window.lernjournal.search
        .fachbegriffe()
        .then((res) => {
          if (!cancelled && res.ok) setScan(res.data);
        })
        .catch(() => {
          // Ohne Antwort einfach ohne Fachbegriffe – die Erkennung ist eine Zugabe
        });
    }, DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, state.journals]);

  return useMemo(() => (enabled && scan ? begriffsIndex(scan.journals) : null), [enabled, scan]);
}
