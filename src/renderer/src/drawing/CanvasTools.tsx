import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

// Ein Dialog besitzt den Vollbildwechsel bis zum Verlassen. Auch Übernehmen,
// Abbrechen und das Entfernen durch React laufen über dieselbe Freigabe.
export function useCanvasFullscreen() {
  const [full, set] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'F11' && !(full && e.key === 'Escape')) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) set(!full);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [full]);
  useEffect(() => {
    if (!full) return;
    void window.lernjournal.app.setFullScreen({ enabled: true });
    return () => {
      void window.lernjournal.app.setFullScreen({ enabled: false });
    };
  }, [full]);
  const Icon = full ? Minimize2 : Maximize2;
  const button = (
    <button
      type="button"
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm hover:bg-hover"
      aria-pressed={full}
      title="Vollbild (F11)"
      onClick={() => set(!full)}
    >
      <Icon size={16} aria-hidden="true" />
      {full ? 'Zurück' : 'Vollbild'}
    </button>
  );
  return { full, button };
}

// Bereits vor den Griffen und Formen filtern. Nicht nur pointerdown, auch
// ein zweites pointerup könnte sonst den laufenden Strich abschliessen.
export function usePenGuard(cancel: () => void) {
  const owner = useRef<number | null>(null);
  const touch = useRef(false);
  const cancelActive = useEffectEvent(cancel);
  const pen = useRef(false);
  useEffect(() => {
    const reset = () => {
      if (owner.current !== null) cancelActive();
      pen.current = false;
      owner.current = null;
    };
    window.addEventListener('blur', reset);
    return () => window.removeEventListener('blur', reset);
  }, []);
  function penInRange() {
    pen.current = true;
    // Auch bei zuerst aufgelegter Hand übernimmt der Stift sofort.
    if (touch.current && owner.current !== null) {
      owner.current = null;
      cancel();
    }
  }
  const ignore = (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const blocked = (e: PointerEvent) =>
    (pen.current && e.pointerType === 'touch') || (owner.current !== null && owner.current !== e.pointerId);
  function release(e: PointerEvent) {
    if (blocked(e)) ignore(e);
    if (owner.current === e.pointerId) owner.current = null;
  }
  return {
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType === 'pen') penInRange();
    },
    onPointerLeave: (e: PointerEvent) => {
      if (e.pointerType === 'pen') pen.current = false;
    },
    onPointerDownCapture: (e: PointerEvent) => {
      if (e.pointerType === 'pen') penInRange();
      if (blocked(e)) return ignore(e);
      e.currentTarget.setPointerCapture(e.pointerId);
      touch.current = e.pointerType === 'touch';
      owner.current = e.pointerId;
    },
    onPointerMoveCapture: (e: PointerEvent) => {
      if (blocked(e)) ignore(e);
    },
    onPointerUpCapture: release,
    onPointerCancelCapture: release,
    onLostPointerCapture: (e: PointerEvent) => {
      if (owner.current === e.pointerId) {
        owner.current = null;
        cancel();
      }
    },
  };
}
