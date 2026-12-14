// Zeichen-Editor: einfache Formen, Freihand, Text und Bausteine für Druck-Schemas
// (Zylinder mit Drehrichtung, Passkreuze, Farbbalken, Schneidmarken …).
//
// Bedienung wie in Office-Zeichenwerkzeugen: Werkzeug wählen und ziehen,
// mit «Auswählen» verschieben und an den Griffen ändern. Tastatur:
// V/P/L/A/R/E/T/Z/K wählen Werkzeuge, Entf löscht, Pfeiltasten verschieben
// (mit Umschalt um 10), Strg+Z/Strg+Y, Strg+D dupliziert.
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BringToFront,
  Circle,
  Copy,
  Crosshair,
  Grid3x3,
  Minus,
  MousePointer2,
  Pencil,
  Redo2,
  RotateCcw,
  SendToBack,
  Square,
  Trash2,
  Type,
  Undo2,
  CircleDot,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  DRAWING_COLORS,
  DRAWING_HEIGHTS,
  DRAWING_MAX_SHAPES,
  PRINT_PRESETS,
  emptyScene,
  moveShape,
  printPreset,
  shapeBounds,
  tidyScene,
  type DrawingScene,
  type PrintPresetId,
  type Shape,
} from '@shared/drawing';
import { useCanvasFullscreen, usePenGuard } from './CanvasTools';
import { hitStroke, mergePoints } from './pen';
import { ShapeSvg } from './DrawingSvg';

type Tool = 'select' | 'pen' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'text' | 'cylinder' | 'register';
type Pt = { x: number; y: number };
type Handle = 'p1' | 'p2' | 'nw' | 'ne' | 'sw' | 'se' | 'r';
type Style = {
  stroke: string;
  fill: string;
  width: number;
  dash: boolean;
  fontSize: number;
  bold: boolean;
  turn: 'none' | 'cw' | 'ccw';
};

const TOOLS: { id: Tool; label: string; key: string; icon: LucideIcon }[] = [
  { id: 'select', label: 'Auswählen und verschieben', key: 'v', icon: MousePointer2 },
  { id: 'pen', label: 'Freihand', key: 'p', icon: Pencil },
  { id: 'line', label: 'Linie', key: 'l', icon: Minus },
  { id: 'arrow', label: 'Pfeil', key: 'a', icon: ArrowRight },
  { id: 'rect', label: 'Rechteck', key: 'r', icon: Square },
  { id: 'ellipse', label: 'Kreis / Ellipse', key: 'e', icon: Circle },
  { id: 'text', label: 'Text', key: 't', icon: Type },
  { id: 'cylinder', label: 'Zylinder / Walze', key: 'z', icon: CircleDot },
  { id: 'register', label: 'Passkreuz', key: 'k', icon: Crosshair },
];

const SNAP = 10;
const snap = (n: number, on: boolean) => (on ? Math.round(n / SNAP) * SNAP : Math.round(n * 10) / 10);

function withStyle(shape: Shape, style: Partial<Style>): Shape {
  switch (shape.kind) {
    case 'line':
      return {
        ...shape,
        stroke: style.stroke ?? shape.stroke,
        width: style.width ?? shape.width,
        dash: style.dash ?? shape.dash,
      };
    case 'rect':
    case 'ellipse':
      return {
        ...shape,
        stroke: style.stroke ?? shape.stroke,
        fill: style.fill ?? shape.fill,
        width: style.width ?? shape.width,
        dash: style.dash ?? shape.dash,
      };
    case 'pen':
      return { ...shape, stroke: style.stroke ?? shape.stroke, width: style.width ?? shape.width };
    case 'text':
      return {
        ...shape,
        color: style.stroke ?? shape.color,
        size: style.fontSize ?? shape.size,
        bold: style.bold ?? shape.bold,
      };
    case 'cylinder':
      return {
        ...shape,
        stroke: style.stroke ?? shape.stroke,
        fill: style.fill ?? shape.fill,
        width: style.width ?? shape.width,
        turn: style.turn ?? shape.turn,
      };
    case 'register':
      return { ...shape, stroke: style.stroke ?? shape.stroke, width: style.width ?? shape.width };
  }
}

function handlesOf(shape: Shape): { id: Handle; x: number; y: number }[] {
  switch (shape.kind) {
    case 'line':
      return [
        { id: 'p1', x: shape.x1, y: shape.y1 },
        { id: 'p2', x: shape.x2, y: shape.y2 },
      ];
    case 'rect':
      return [
        { id: 'nw', x: shape.x, y: shape.y },
        { id: 'ne', x: shape.x + shape.w, y: shape.y },
        { id: 'sw', x: shape.x, y: shape.y + shape.h },
        { id: 'se', x: shape.x + shape.w, y: shape.y + shape.h },
      ];
    case 'ellipse':
      return [{ id: 'se', x: shape.cx + shape.rx, y: shape.cy + shape.ry }];
    case 'cylinder':
    case 'register':
      return [{ id: 'r', x: shape.cx + shape.r, y: shape.cy }];
    default:
      return [];
  }
}

function applyHandle(shape: Shape, handle: Handle, p: Pt): Shape {
  switch (shape.kind) {
    case 'line':
      return handle === 'p1' ? { ...shape, x1: p.x, y1: p.y } : { ...shape, x2: p.x, y2: p.y };
    case 'rect': {
      const fixed = {
        nw: { x: shape.x + shape.w, y: shape.y + shape.h },
        ne: { x: shape.x, y: shape.y + shape.h },
        sw: { x: shape.x + shape.w, y: shape.y },
        se: { x: shape.x, y: shape.y },
      }[handle as 'nw' | 'ne' | 'sw' | 'se'];
      return {
        ...shape,
        x: Math.min(fixed.x, p.x),
        y: Math.min(fixed.y, p.y),
        w: Math.abs(p.x - fixed.x),
        h: Math.abs(p.y - fixed.y),
      };
    }
    case 'ellipse':
      return {
        ...shape,
        rx: Math.max(2, Math.abs(p.x - shape.cx)),
        ry: Math.max(2, Math.abs(p.y - shape.cy)),
      };
    case 'cylinder':
    case 'register':
      return { ...shape, r: Math.max(4, Math.round(Math.hypot(p.x - shape.cx, p.y - shape.cy))) };
    default:
      return shape;
  }
}

function createShape(tool: Tool, s: Pt, p: Pt, style: Style, click: boolean): Shape | null {
  const stroke = { stroke: style.stroke, width: style.width };
  switch (tool) {
    case 'line':
    case 'arrow': {
      const end = click ? { x: s.x + 120, y: s.y } : p;
      return {
        kind: 'line',
        x1: s.x,
        y1: s.y,
        x2: end.x,
        y2: end.y,
        ...stroke,
        dash: style.dash,
        start: 'none',
        end: tool === 'arrow' ? 'arrow' : 'none',
      };
    }
    case 'rect': {
      const q = click ? { x: s.x + 120, y: s.y + 80 } : p;
      return {
        kind: 'rect',
        x: Math.min(s.x, q.x),
        y: Math.min(s.y, q.y),
        w: Math.abs(q.x - s.x),
        h: Math.abs(q.y - s.y),
        ...stroke,
        fill: style.fill,
        dash: style.dash,
        rounded: false,
      };
    }
    case 'ellipse':
      if (click)
        return {
          kind: 'ellipse',
          cx: s.x,
          cy: s.y,
          rx: 50,
          ry: 50,
          ...stroke,
          fill: style.fill,
          dash: style.dash,
        };
      return {
        kind: 'ellipse',
        cx: (s.x + p.x) / 2,
        cy: (s.y + p.y) / 2,
        rx: Math.abs(p.x - s.x) / 2,
        ry: Math.abs(p.y - s.y) / 2,
        ...stroke,
        fill: style.fill,
        dash: style.dash,
      };
    case 'cylinder':
      return {
        kind: 'cylinder',
        cx: s.x,
        cy: s.y,
        r: click ? 45 : Math.max(4, Math.round(Math.hypot(p.x - s.x, p.y - s.y))),
        ...stroke,
        fill: style.fill === 'none' ? '#ffffff' : style.fill,
        turn: style.turn,
      };
    case 'register':
      return {
        kind: 'register',
        cx: s.x,
        cy: s.y,
        r: click ? 20 : Math.max(4, Math.round(Math.hypot(p.x - s.x, p.y - s.y))),
        stroke: style.stroke,
        width: Math.min(style.width, 3),
      };
    default:
      return null;
  }
}

const toolButton = (active: boolean) =>
  `inline-flex h-9 w-9 items-center justify-center rounded-md border ${
    active ? 'border-accent bg-selected text-accent-strong' : 'border-transparent hover:bg-hover'
  }`;
const smallSelect = 'rounded-md border border-border-strong bg-surface px-1.5 py-1 text-sm';

type Drag =
  | { mode: 'create'; start: Pt; base: DrawingScene }
  | { mode: 'pen'; base: DrawingScene; points: number[] }
  | { mode: 'erase'; base: DrawingScene; next: DrawingScene }
  | { mode: 'move'; start: Pt; base: DrawingScene; index: number; moved: boolean }
  | { mode: 'handle'; base: DrawingScene; index: number; handle: Handle };

type TextEdit = { index: number | null; x: number; y: number; value: string };

export function DrawingEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: DrawingScene | null;
  onSave: (scene: DrawingScene) => void;
  onCancel: () => void;
}) {
  const { full, button } = useCanvasFullscreen();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [scene, setScene] = useState<DrawingScene>(() => initial ?? emptyScene());
  const [past, setPast] = useState<DrawingScene[]>([]);
  const [future, setFuture] = useState<DrawingScene[]>([]);
  const [tool, setTool] = useState<Tool>(initial ? 'select' : 'pen');
  const [selected, setSelected] = useState<number | null>(null);
  const [grid, setGrid] = useState(true);
  const [style, setStyle] = useState<Style>({
    stroke: DRAWING_COLORS[0].hex,
    fill: 'none',
    width: 2,
    dash: false,
    fontSize: 18,
    bold: false,
    turn: 'cw',
  });
  const [textEdit, setTextEdit] = useState<TextEdit | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const drag = useRef<Drag | null>(null);
  function cancelDrag() {
    if (drag.current) setScene(drag.current.base);
    drag.current = null;
  }
  const guard = usePenGuard(cancelDrag);
  // Laufende Texteingabe (Enter und anschliessendes Blur dürfen nur einmal übernehmen)
  const textEditRef = useRef<TextEdit | null>(null);
  const dirty = past.length > 0;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    textEditRef.current = textEdit;
  }, [textEdit]);
  const editing = textEdit !== null;
  useEffect(() => {
    if (editing) textRef.current?.focus();
  }, [editing]);

  function commit(next: DrawingScene, base: DrawingScene = scene) {
    if (next === base) return;
    setPast((p) => [...p.slice(-99), base]);
    setFuture([]);
    setScene(next);
  }

  function undo() {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [scene, ...f]);
    setScene(prev);
    setSelected(null);
  }

  function redo() {
    const next = future[0];
    if (!next) return;
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, scene]);
    setScene(next);
    setSelected(null);
  }

  const replaceShape = (base: DrawingScene, index: number, shape: Shape): DrawingScene => ({
    ...base,
    shapes: base.shapes.map((s, i) => (i === index ? shape : s)),
  });

  function addShapes(shapes: Shape[]) {
    if (scene.shapes.length + shapes.length > DRAWING_MAX_SHAPES) return;
    commit({ ...scene, shapes: [...scene.shapes, ...shapes] });
  }

  function point(e: { clientX: number; clientY: number }, snapping = grid): Pt {
    const transform = svgRef.current!.getScreenCTM()?.inverse();
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(transform);
    return { x: snap(x, snapping), y: snap(y, snapping) };
  }

  function updateStyle(change: Partial<Style>) {
    setStyle((s) => ({ ...s, ...change }));
    if (selected !== null && scene.shapes[selected])
      commit(replaceShape(scene, selected, withStyle(scene.shapes[selected]!, change)));
  }

  // Ein Strich kann auch erst während der Bewegung getroffen werden.
  // Die unveränderte Ausgangsszene bleibt ein einziger Undo-Schritt.
  function erase(d: Extract<Drag, { mode: 'erase' }>, p: Pt) {
    const index = hitStroke(d.next.shapes, p);
    if (index < 0) return;
    d.next = { ...d.next, shapes: d.next.shapes.filter((_, i) => i !== index) };
    setSelected(null);
    setScene(d.next);
  }

  // --- Zeiger --------------------------------------------------------------
  function onCanvasDown(e: ReactPointerEvent<SVGSVGElement>) {
    if (textEdit || drag.current) return;
    if (e.pointerType === 'pen' && e.buttons & 32) {
      drag.current = { mode: 'erase', base: scene, next: scene };
      erase(drag.current, point(e, false));
      return;
    }
    if (e.button !== 0 || (tool !== 'select' && scene.shapes.length >= DRAWING_MAX_SHAPES)) return;
    const p = point(e, tool !== 'pen' && grid);
    if (tool === 'select') {
      setSelected(null);
      return;
    }
    if (tool === 'text') {
      setTextEdit({ index: null, x: p.x, y: p.y, value: '' });
      return;
    }
    if (tool === 'pen') {
      drag.current = { mode: 'pen', base: scene, points: [p.x, p.y] };
      return;
    }
    drag.current = { mode: 'create', start: p, base: scene };
  }

  function onShapeDown(e: ReactPointerEvent, index: number) {
    if (tool !== 'select' || e.button !== 0 || e.buttons & 32) return;
    e.stopPropagation();
    setSelected(index);
    drag.current = { mode: 'move', start: point(e, false), base: scene, index, moved: false };
  }

  function onHandleDown(e: ReactPointerEvent, index: number, handle: Handle) {
    if (e.button !== 0 || e.buttons & 32) return;
    e.stopPropagation();
    drag.current = { mode: 'handle', base: scene, index, handle };
  }

  function onCanvasMove(e: ReactPointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d) return;
    if (d.mode === 'erase') {
      erase(d, point(e, false));
      return;
    }
    if (d.mode === 'pen') {
      const samples = e.nativeEvent.getCoalescedEvents?.();
      const next = mergePoints(
        d.points,
        (samples?.length ? samples : [e]).map((sample) => point(sample, false)),
      );
      if (next.length === d.points.length) return;
      d.points = next;
      setScene({
        ...d.base,
        shapes: [
          ...d.base.shapes,
          { kind: 'pen', points: [...d.points], stroke: style.stroke, width: style.width },
        ],
      });
      return;
    }
    if (d.mode === 'create') {
      const p = point(e);
      const shape = createShape(tool, d.start, p, style, false);
      if (shape) setScene({ ...d.base, shapes: [...d.base.shapes, shape] });
      return;
    }
    if (d.mode === 'move') {
      const p = point(e, false);
      const start = d.start;
      let dx = p.x - start.x;
      let dy = p.y - start.y;
      if (grid) {
        dx = Math.round(dx / SNAP) * SNAP;
        dy = Math.round(dy / SNAP) * SNAP;
      }
      if (dx === 0 && dy === 0 && !d.moved) return;
      d.moved = true;
      setScene(replaceShape(d.base, d.index, moveShape(d.base.shapes[d.index]!, dx, dy)));
      return;
    }
    const p = point(e);
    setScene(replaceShape(d.base, d.index, applyHandle(d.base.shapes[d.index]!, d.handle, p)));
  }

  function onCanvasUp(e: ReactPointerEvent<SVGSVGElement>) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.mode === 'erase') {
      commit(d.next, d.base);
      return;
    }
    if (d.mode === 'pen') {
      d.points = mergePoints(d.points, [point(e, false)]);
      if (d.points.length < 4) {
        setScene(d.base);
        return;
      }
      commit(
        {
          ...d.base,
          shapes: [
            ...d.base.shapes,
            { kind: 'pen', points: d.points, stroke: style.stroke, width: style.width },
          ],
        },
        d.base,
      );
      return;
    }
    if (d.mode === 'create') {
      const p = point(e);
      const click = Math.hypot(p.x - d.start.x, p.y - d.start.y) < 4;
      const shape = createShape(tool, d.start, p, style, click);
      if (!shape || d.base.shapes.length >= DRAWING_MAX_SHAPES) {
        setScene(d.base);
        return;
      }
      commit({ ...d.base, shapes: [...d.base.shapes, shape] }, d.base);
      setSelected(d.base.shapes.length);
      return;
    }
    if (d.mode === 'move' && !d.moved) {
      setScene(d.base);
      return;
    }
    commit(scene, d.base);
  }

  // --- Text ------------------------------------------------------------------
  function finishText(save: boolean) {
    const t = textEditRef.current;
    textEditRef.current = null;
    setTextEdit(null);
    if (!t || !save) return;
    const value = t.value.trim().slice(0, 300);
    if (t.index === null) {
      if (!value) return;
      addShapes([
        {
          kind: 'text',
          x: t.x,
          y: t.y + style.fontSize * 0.35,
          text: value,
          size: style.fontSize,
          color: style.stroke,
          bold: style.bold,
        },
      ]);
      setSelected(scene.shapes.length);
      return;
    }
    const shape = scene.shapes[t.index];
    if (!shape || shape.kind !== 'text') return;
    if (!value) {
      commit({ ...scene, shapes: scene.shapes.filter((_, i) => i !== t.index) });
      setSelected(null);
    } else commit(replaceShape(scene, t.index, { ...shape, text: value }));
  }

  // --- Auswahl-Befehle -------------------------------------------------------
  function removeSelected() {
    if (selected === null) return;
    commit({ ...scene, shapes: scene.shapes.filter((_, i) => i !== selected) });
    setSelected(null);
  }

  function duplicateSelected() {
    if (selected === null || scene.shapes.length >= DRAWING_MAX_SHAPES) return;
    commit({ ...scene, shapes: [...scene.shapes, moveShape(scene.shapes[selected]!, 20, 20)] });
    setSelected(scene.shapes.length);
  }

  function reorder(toFront: boolean) {
    if (selected === null) return;
    const shape = scene.shapes[selected]!;
    const rest = scene.shapes.filter((_, i) => i !== selected);
    commit({ ...scene, shapes: toFront ? [...rest, shape] : [shape, ...rest] });
    setSelected(toFront ? rest.length : 0);
  }

  function nudge(dx: number, dy: number) {
    if (selected === null) return;
    commit(replaceShape(scene, selected, moveShape(scene.shapes[selected]!, dx, dy)));
  }

  function insertPreset(id: PrintPresetId) {
    const shapes = printPreset(id, 20, 20);
    const bottom = Math.max(
      ...shapes.map((s) => {
        const b = shapeBounds(s);
        return b.y + b.h;
      }),
    );
    const h = DRAWING_HEIGHTS.find((x) => x >= bottom + 20) ?? scene.h;
    if (scene.shapes.length + shapes.length > DRAWING_MAX_SHAPES) return;
    commit({ ...scene, h: Math.max(scene.h, h), shapes: [...scene.shapes, ...shapes] });
    setTool('select');
    const cylinder = shapes.findIndex((shape) => shape.kind === 'cylinder');
    setSelected(cylinder < 0 ? null : scene.shapes.length + cylinder);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (target.closest('input, select, textarea')) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) {
      e.preventDefault();
      redo();
    } else if (mod && key === 'd') {
      e.preventDefault();
      duplicateSelected();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected !== null) {
      e.preventDefault();
      removeSelected();
    } else if (e.key.startsWith('Arrow') && selected !== null) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
      const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      nudge(dx, dy);
    } else if (!mod && !e.altKey) {
      const t = TOOLS.find((x) => x.key === key);
      if (t) {
        setTool(t.id);
        if (t.id !== 'select') setSelected(null);
      }
    }
  }

  function requestClose() {
    if (textEdit) return finishText(false);
    if (selected !== null) return setSelected(null);
    if (dirty) return setConfirmDiscard(true);
    onCancel();
  }

  const sel = selected !== null ? scene.shapes[selected] : undefined;
  const showFill = sel
    ? ['rect', 'ellipse', 'cylinder'].includes(sel.kind)
    : ['rect', 'ellipse', 'cylinder'].includes(tool);
  const showTurn = sel ? sel.kind === 'cylinder' : tool === 'cylinder';
  const showText = sel ? sel.kind === 'text' : tool === 'text';
  const showArrow = sel?.kind === 'line';
  const cylinders = scene.shapes.flatMap((shape, index) => (shape.kind === 'cylinder' ? [index] : []));
  const strokeNow = sel ? ('stroke' in sel ? sel.stroke : sel.color) : style.stroke;
  const fillNow = sel && 'fill' in sel ? sel.fill : style.fill;

  return createPortal(
    <dialog
      ref={dialogRef}
      data-canvas-full={full}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onKeyDown={onKeyDown}
      className="m-auto max-h-[calc(100%_-_1rem)] w-[calc(100%_-_1rem)] max-w-6xl overflow-auto rounded-xl border border-border-strong bg-surface text-ink shadow-xl backdrop:bg-black/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-paper px-4 py-2.5">
        <h2 id={titleId} className="text-lg font-semibold text-accent-strong">
          {initial ? 'Zeichnung bearbeiten' : 'Zeichnung erstellen'}
        </h2>
        <div className="flex items-center gap-1">
          {button}
          <button
            type="button"
            className={toolButton(false)}
            onClick={undo}
            disabled={!past.length}
            title="Rückgängig (Strg+Z)"
            aria-label="Rückgängig"
          >
            <Undo2 aria-hidden="true" size={17} />
          </button>
          <button
            type="button"
            className={toolButton(false)}
            onClick={redo}
            disabled={!future.length}
            title="Wiederholen (Strg+Y)"
            aria-label="Wiederholen"
          >
            <Redo2 aria-hidden="true" size={17} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2">
        <div role="toolbar" aria-label="Werkzeuge" className="flex flex-wrap gap-0.5">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tool === t.id}
              aria-label={t.label}
              title={`${t.label} (${t.key.toUpperCase()})`}
              className={toolButton(tool === t.id)}
              onClick={() => {
                setTool(t.id);
                if (t.id !== 'select') setSelected(null);
              }}
            >
              <t.icon aria-hidden="true" size={18} />
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-sm">
          <span className="sr-only">Druck-Baustein einfügen</span>
          <select
            className={smallSelect}
            value=""
            onChange={(e) => {
              if (e.target.value) insertPreset(e.target.value as PrintPresetId);
            }}
          >
            <option value="">Druck-Baustein einfügen …</option>
            {PRINT_PRESETS.map((p) => (
              <option key={p.id} value={p.id} title={p.description}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-sm">
          Fläche
          <select
            className={smallSelect}
            value={scene.h}
            onChange={(e) => commit({ ...scene, h: Number(e.target.value) })}
          >
            {DRAWING_HEIGHTS.map((h) => (
              <option key={h} value={h}>
                {h === 300 ? 'Flach' : h === 500 ? 'Mittel' : 'Hoch'} ({scene.w} × {h})
              </option>
            ))}
            {!DRAWING_HEIGHTS.includes(scene.h as 300) && <option value={scene.h}>{scene.h}</option>}
          </select>
        </label>
        <button
          type="button"
          aria-pressed={grid}
          className={toolButton(grid)}
          title="Am Raster ausrichten"
          aria-label="Am Raster ausrichten"
          onClick={() => setGrid((g) => !g)}
        >
          <Grid3x3 aria-hidden="true" size={17} />
        </button>
      </div>

      <details key={String(full)} open={!full} className="canvas-options">
        <summary className={full ? 'cursor-pointer rounded-md px-2 py-2 text-sm hover:bg-hover' : 'hidden'}>
          Stil und Formen
        </summary>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2 text-sm">
          {tool === 'select' && cylinders.length > 0 && (
            <label className="flex items-center gap-1.5">
              Zylinder / Walze auswählen
              <select
                aria-label="Zylinder / Walze auswählen"
                className={smallSelect}
                value={sel?.kind === 'cylinder' ? String(selected) : ''}
                onChange={(e) => setSelected(e.target.value === '' ? null : Number(e.target.value))}
              >
                <option value="">Keine Auswahl</option>
                {cylinders.map((index, number) => (
                  <option key={index} value={index}>
                    Zylinder / Walze {number + 1}
                  </option>
                ))}
              </select>
            </label>
          )}
          <ColorRow
            label={showText ? 'Textfarbe' : 'Linie'}
            value={strokeNow}
            onChange={(hex) => updateStyle({ stroke: hex })}
          />
          {showFill && (
            <ColorRow
              label="Füllung"
              value={fillNow}
              allowNone
              onChange={(hex) => updateStyle({ fill: hex })}
            />
          )}
          {!showText && (
            <label className="flex items-center gap-1.5">
              Stärke
              <select
                className={smallSelect}
                value={sel && 'width' in sel ? sel.width : style.width}
                onChange={(e) => updateStyle({ width: Number(e.target.value) })}
              >
                {[1, 1.5, 2, 3, 5, 8].map((w) => (
                  <option key={w} value={w}>
                    {String(w).replace('.', ',')} px
                  </option>
                ))}
              </select>
            </label>
          )}
          {!showText && !showTurn && (
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="h-4 w-4 accent-accent"
                checked={sel && 'dash' in sel ? sel.dash : style.dash}
                onChange={(e) => updateStyle({ dash: e.target.checked })}
              />
              gestrichelt
            </label>
          )}
          {showArrow && sel?.kind === 'line' && (
            <label className="flex items-center gap-1.5">
              Pfeilspitzen
              <select
                className={smallSelect}
                value={`${sel.start}-${sel.end}`}
                onChange={(e) => {
                  const [start, end] = e.target.value.split('-') as ['none' | 'arrow', 'none' | 'arrow'];
                  commit(replaceShape(scene, selected!, { ...sel, start, end }));
                }}
              >
                <option value="none-none">keine</option>
                <option value="none-arrow">am Ende</option>
                <option value="arrow-none">am Anfang</option>
                <option value="arrow-arrow">beidseitig</option>
              </select>
            </label>
          )}
          {showTurn && (
            <label className="flex items-center gap-1.5">
              Drehrichtung
              <select
                aria-label="Drehrichtung"
                className={smallSelect}
                value={sel?.kind === 'cylinder' ? sel.turn : style.turn}
                onChange={(e) => updateStyle({ turn: e.target.value as Style['turn'] })}
              >
                <option value="cw">im Uhrzeigersinn</option>
                <option value="ccw">gegen den Uhrzeigersinn</option>
                <option value="none">ohne</option>
              </select>
            </label>
          )}
          {sel?.kind === 'cylinder' && sel.turn !== 'none' && (
            <button
              type="button"
              className={toolButton(false)}
              title="Drehrichtung umkehren"
              aria-label="Drehrichtung umkehren"
              onClick={() => updateStyle({ turn: sel.turn === 'cw' ? 'ccw' : 'cw' })}
            >
              <RotateCcw aria-hidden="true" size={17} />
            </button>
          )}
          {showText && (
            <>
              <label className="flex items-center gap-1.5">
                Grösse
                <select
                  className={smallSelect}
                  value={sel?.kind === 'text' ? sel.size : style.fontSize}
                  onChange={(e) => updateStyle({ fontSize: Number(e.target.value) })}
                >
                  {[12, 14, 18, 24, 32, 48].map((s) => (
                    <option key={s} value={s}>
                      {s} px
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={sel?.kind === 'text' ? sel.bold : style.bold}
                  onChange={(e) => updateStyle({ bold: e.target.checked })}
                />
                fett
              </label>
            </>
          )}
          {sel && (
            <div role="toolbar" aria-label="Ausgewählte Form" className="ml-auto flex items-center gap-0.5">
              <button
                type="button"
                className={toolButton(false)}
                onClick={duplicateSelected}
                title="Duplizieren (Strg+D)"
                aria-label="Duplizieren"
              >
                <Copy aria-hidden="true" size={16} />
              </button>
              <button
                type="button"
                className={toolButton(false)}
                onClick={() => reorder(true)}
                title="In den Vordergrund"
                aria-label="In den Vordergrund"
              >
                <BringToFront aria-hidden="true" size={16} />
              </button>
              <button
                type="button"
                className={toolButton(false)}
                onClick={() => reorder(false)}
                title="In den Hintergrund"
                aria-label="In den Hintergrund"
              >
                <SendToBack aria-hidden="true" size={16} />
              </button>
              <button
                type="button"
                className={toolButton(false)}
                onClick={removeSelected}
                title="Löschen (Entf)"
                aria-label="Form löschen"
              >
                <Trash2 aria-hidden="true" size={16} />
              </button>
            </div>
          )}
        </div>
      </details>
      <div className="canvas-sheet bg-canvas p-3 sm:p-4">
        <div
          className="relative mx-auto"
          // Ganze Fläche sichtbar: Breite folgt der verfügbaren Fensterhöhe
          style={
            full
              ? { width: 'min(100vw, calc(100vh * ' + scene.w / scene.h + '))' }
              : { maxWidth: `min(1000px, max(360px, calc((100vh - 21rem) * ${scene.w / scene.h})))` }
          }
        >
          <svg
            ref={svgRef}
            {...guard}
            viewBox={`0 0 ${scene.w} ${scene.h}`}
            className="drawing-canvas block w-full touch-none select-none rounded-sm border border-border-strong"
            data-tool={tool}
            role="application"
            aria-label="Zeichenfläche"
            aria-roledescription="Zeichenfläche"
            onPointerDown={onCanvasDown}
            onPointerMove={onCanvasMove}
            onPointerUp={onCanvasUp}
            onPointerCancel={cancelDrag}
            onDoubleClick={(e) => {
              if (tool !== 'select' || selected === null) return;
              const shape = scene.shapes[selected];
              if (shape?.kind === 'text') {
                e.preventDefault();
                setTextEdit({
                  index: selected,
                  x: shape.x,
                  y: shape.y - shape.size * 0.35,
                  value: shape.text,
                });
              }
            }}
          >
            <defs>
              <pattern
                id={`${titleId}-grid`}
                width={SNAP * 2}
                height={SNAP * 2}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${SNAP * 2} 0 L 0 0 0 ${SNAP * 2}`}
                  fill="none"
                  stroke="#e6e6e6"
                  strokeWidth={1}
                />
              </pattern>
            </defs>
            <rect x={0} y={0} width={scene.w} height={scene.h} fill="#ffffff" />
            {grid && <rect x={0} y={0} width={scene.w} height={scene.h} fill={`url(#${titleId}-grid)`} />}
            {scene.shapes.map((shape, i) => (
              <ShapeSvg key={i} shape={shape} />
            ))}
            {/* Trefferflächen für «Auswählen»: grosszügig, damit auch dünne Linien greifbar sind */}
            {tool === 'select' &&
              scene.shapes.map((shape, i) => {
                const common = {
                  onPointerDown: (e: ReactPointerEvent) => onShapeDown(e, i),
                  style: { cursor: 'move' },
                };
                if (shape.kind === 'line')
                  return (
                    <line
                      key={i}
                      {...common}
                      x1={shape.x1}
                      y1={shape.y1}
                      x2={shape.x2}
                      y2={shape.y2}
                      stroke="transparent"
                      strokeWidth={16}
                    />
                  );
                if (shape.kind === 'pen') {
                  const pts: string[] = [];
                  for (let k = 0; k < shape.points.length; k += 2)
                    pts.push(`${shape.points[k]},${shape.points[k + 1]}`);
                  return (
                    <polyline
                      key={i}
                      {...common}
                      points={pts.join(' ')}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={16}
                    />
                  );
                }
                if (shape.kind === 'cylinder')
                  return (
                    <circle key={i} {...common} cx={shape.cx} cy={shape.cy} r={shape.r} fill="transparent" />
                  );
                const b = shapeBounds(shape);
                return (
                  <rect
                    key={i}
                    {...common}
                    x={b.x - 4}
                    y={b.y - 4}
                    width={b.w + 8}
                    height={b.h + 8}
                    fill="transparent"
                  />
                );
              })}
            {sel && (
              <g aria-hidden="true">
                {(() => {
                  const b = shapeBounds(sel);
                  return (
                    <rect
                      x={b.x - 6}
                      y={b.y - 6}
                      width={b.w + 12}
                      height={b.h + 12}
                      fill="none"
                      stroke="#2f6fde"
                      strokeWidth={1.5}
                      strokeDasharray="5 4"
                      pointerEvents="none"
                    />
                  );
                })()}
                {handlesOf(sel).map((h) => (
                  <rect
                    key={h.id}
                    x={h.x - 6}
                    y={h.y - 6}
                    width={12}
                    height={12}
                    rx={2}
                    fill="#ffffff"
                    stroke="#2f6fde"
                    strokeWidth={2}
                    style={{ cursor: 'crosshair' }}
                    onPointerDown={(e) => onHandleDown(e, selected!, h.id)}
                  />
                ))}
              </g>
            )}
          </svg>
          {textEdit && (
            <input
              ref={textRef}
              aria-label="Text der Zeichnung"
              value={textEdit.value}
              maxLength={300}
              onChange={(e) => setTextEdit({ ...textEdit, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  finishText(true);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  finishText(false);
                }
              }}
              onBlur={() => finishText(true)}
              placeholder="Text eingeben, Enter"
              className="absolute min-w-40 rounded-sm border border-accent bg-white px-1.5 py-0.5 text-black shadow-md"
              style={{
                left: `${(textEdit.x / scene.w) * 100}%`,
                top: `calc(${(textEdit.y / scene.h) * 100}% - 0.9rem)`,
                fontSize: '0.95rem',
              }}
            />
          )}
        </div>
        <p className="mx-auto mt-2 max-w-[1000px] text-xs text-ink-muted">
          Tipp: Klicken setzt eine Form in Standardgrösse, Ziehen bestimmt die Grösse. Doppelklick auf einen
          Text ändert ihn. {scene.shapes.length}/{DRAWING_MAX_SHAPES} Formen.
        </p>
      </div>

      {confirmDiscard ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-warning-bg px-4 py-3 text-sm"
        >
          <span className="mr-auto font-medium">Änderungen an der Zeichnung verwerfen?</span>
          <button
            type="button"
            onClick={() => setConfirmDiscard(false)}
            className="rounded-md px-3 py-1.5 font-medium hover:bg-hover"
          >
            Weiter zeichnen
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md bg-action-danger px-3 py-1.5 font-semibold text-white"
          >
            Verwerfen
          </button>
        </div>
      ) : (
        <div className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button
            type="button"
            onClick={requestClose}
            className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-hover"
          >
            Abbrechen
          </button>
          <button
            type="button"
            disabled={scene.shapes.length === 0}
            onClick={() => onSave(tidyScene(scene))}
            className="rounded-md bg-action px-4 py-1.5 text-sm font-semibold text-white hover:bg-action-hover disabled:opacity-60"
          >
            {initial ? 'Übernehmen' : 'Einfügen'}
          </button>
        </div>
      )}
    </dialog>,
    document.body,
  );
}

function ColorRow({
  label,
  value,
  allowNone,
  onChange,
}: {
  label: string;
  value: string;
  allowNone?: boolean;
  onChange: (hex: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      <span>{label}</span>
      <div className="flex flex-wrap gap-0.5">
        {allowNone && (
          <button
            type="button"
            aria-pressed={value === 'none'}
            aria-label="Keine Füllung"
            title="Keine Füllung"
            onClick={() => onChange('none')}
            className={`drawing-swatch drawing-swatch-none ${value === 'none' ? 'is-active' : ''}`}
          />
        )}
        {DRAWING_COLORS.map((c) => (
          <button
            key={c.hex}
            type="button"
            aria-pressed={value.toLowerCase() === c.hex}
            aria-label={c.name}
            title={c.name}
            onClick={() => onChange(c.hex)}
            className={`drawing-swatch ${value.toLowerCase() === c.hex ? 'is-active' : ''}`}
            style={{ background: c.hex }}
          />
        ))}
      </div>
    </div>
  );
}
