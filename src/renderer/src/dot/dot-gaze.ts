// Berechnet die Blickrichtung von Dot zum Mauszeiger oder zur aktuellen
// Schreibmarke (Caret im Tiptap-Editor bzw. in Eingabefeldern).
// Arbeitet direkt mit requestAnimationFrame, ohne React-Re-Renders.

export type ClientPoint = { x: number; y: number };

/** Normalisierte Blickrichtung (-1…1 je Achse) vom Mittelpunkt `origin` zum Ziel `target`. */
export function gazeVector(target: ClientPoint, origin: ClientPoint): { nx: number; ny: number } {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return { nx: 0, ny: 0 };
  // Hyperbolische Sättigung: weich in der Nähe, deutlich auf grössere Distanz
  const strength = dist / (dist + 110);
  return {
    nx: Math.max(-1, Math.min(1, (dx / dist) * strength)),
    ny: Math.max(-1, Math.min(1, (dy / dist) * strength)),
  };
}

function isTextEditable(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !el.type || ['text', 'search', 'url', 'email', 'tel'].includes(el.type);
  }
  return false;
}

/** Ermittelt die Bildschirmposition der aktuellen Text-Schreibmarke (Caret), falls vorhanden. */
export function caretClientPoint(): ClientPoint | null {
  const active = document.activeElement;
  if (!isTextEditable(active)) return null;

  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
    const rect = active.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    const style = getComputedStyle(active);
    const padLeft = parseFloat(style.paddingLeft) || 8;
    const fontSize = parseFloat(style.fontSize) || 14;
    const pos = active.selectionStart ?? active.value.length;
    if (active instanceof HTMLTextAreaElement) {
      const before = active.value.slice(0, pos);
      const lines = before.split('\n');
      const col = lines[lines.length - 1]?.length ?? 0;
      const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.4;
      const x = Math.min(rect.right - 8, rect.left + padLeft + col * (fontSize * 0.55));
      const y = Math.min(
        rect.bottom - 8,
        rect.top + 8 + (lines.length - 0.5) * lineHeight - active.scrollTop,
      );
      return { x, y };
    }
    const x = Math.min(rect.right - 8, rect.left + padLeft + pos * (fontSize * 0.55));
    return { x, y: rect.top + rect.height / 2 };
  }

  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0).cloneRange();
  range.collapse(true);
  const rects = range.getClientRects();
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (r && (r.left !== 0 || r.top !== 0 || r.height !== 0)) {
      return { x: r.left, y: r.top + r.height / 2 };
    }
  }
  const bounding = range.getBoundingClientRect();
  if (bounding.left !== 0 || bounding.top !== 0 || bounding.height !== 0) {
    return { x: bounding.left, y: bounding.top + bounding.height / 2 };
  }
  // Leerer Absatz im Editor: Position des umgebenden Block-Elements als Rückfall
  const focusEl = sel.focusNode instanceof Element ? sel.focusNode : (sel.focusNode?.parentElement ?? active);
  const fallback = focusEl.getBoundingClientRect();
  if (fallback.width === 0 && fallback.height === 0) return null;
  return { x: fallback.left + 8, y: fallback.top + Math.min(fallback.height / 2, 16) };
}

/**
 * Beobachtet Mauszeiger und Schreibmarke und meldet normalisierte Blickrichtungen
 * über `onGaze(nx, ny)`. Beim Schreiben hat die Schreibmarke Vorrang.
 */
export function observeDotGaze(svg: SVGSVGElement, onGaze: (nx: number, ny: number) => void): () => void {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    onGaze(0, 0);
    return () => undefined;
  }

  let frame = 0;
  let pending: ClientPoint | null = null;
  let lastCaretAt = 0;
  let lastPointer: ClientPoint | null = null;

  function flush() {
    frame = 0;
    const target = pending;
    if (!target) {
      onGaze(0, 0);
      return;
    }
    const box = svg.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) return;
    // Augen liegen leicht oberhalb der Mitte (-5 in viewBox -100…100)
    const origin = { x: box.left + box.width / 2, y: box.top + box.height * 0.475 };
    const { nx, ny } = gazeVector(target, origin);
    onGaze(nx, ny);
  }

  function schedule(point: ClientPoint | null) {
    pending = point;
    if (!frame) frame = requestAnimationFrame(flush);
  }

  function trackCaret() {
    const pt = caretClientPoint();
    if (!pt) return;
    lastCaretAt = Date.now();
    schedule(pt);
  }

  function onPointerMove(e: PointerEvent) {
    const next = { x: e.clientX, y: e.clientY };
    // Kurz nach dem Tippen ignorieren wir kleine zufällige Mauszuckungen
    if (Date.now() - lastCaretAt < 1500 && lastPointer) {
      if (Math.hypot(next.x - lastPointer.x, next.y - lastPointer.y) < 20) return;
    }
    lastPointer = next;
    schedule(next);
  }

  function onMouseLeave() {
    if (Date.now() - lastCaretAt < 1500) return;
    schedule(null);
  }

  function onSelectionOrKey() {
    if (isTextEditable(document.activeElement)) trackCaret();
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.documentElement.addEventListener('mouseleave', onMouseLeave, { passive: true });
  document.addEventListener('selectionchange', onSelectionOrKey, { passive: true });
  document.addEventListener('input', onSelectionOrKey, { passive: true });
  document.addEventListener('keyup', onSelectionOrKey, { passive: true });
  document.addEventListener('scroll', onSelectionOrKey, { capture: true, passive: true });

  // Direkt beim Start prüfen, ob bereits eine Schreibmarke aktiv ist
  trackCaret();

  return () => {
    if (frame) cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', onPointerMove);
    document.documentElement.removeEventListener('mouseleave', onMouseLeave);
    document.removeEventListener('selectionchange', onSelectionOrKey);
    document.removeEventListener('input', onSelectionOrKey);
    document.removeEventListener('keyup', onSelectionOrKey);
    document.removeEventListener('scroll', onSelectionOrKey, { capture: true });
    onGaze(0, 0);
  };
}
