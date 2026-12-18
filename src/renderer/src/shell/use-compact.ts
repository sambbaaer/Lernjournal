import { useLayoutEffect, useRef, useState } from 'react';

// Die verfügbare Breite hängt auch von Seitenleiste und Dokument-Zoom ab.
export function useCompact(maxWidth: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setCompact(entry.contentRect.width <= maxWidth);
    });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [maxWidth]);
  return { ref, compact };
}
