// Darstellung eines Rechtsklick-Menüs (role="menu") mit Untermenüs.
//
// Bedienung wie ein Windows-Menü: Pfeiltasten, Pos1/Ende, Pfeil rechts öffnet
// ein Untermenü, Pfeil links/Esc schliesst es, Enter/Leertaste wählt, Tab oder
// ein Klick daneben schliesst das ganze Menü. Lernjournal-Funktionen sind mit
// der Akzentfarbe hervorgehoben.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight } from 'lucide-react';
import { formatShortcut } from '../state/shortcuts';
import type { MenuEntry, MenuItem, MenuSubmenu } from './menu-model';

function shortcutText(s: string): string {
  if (s === 'Delete') return 'Entf';
  if (s.startsWith('Win+')) return s;
  try {
    return formatShortcut(s);
  } catch {
    return s;
  }
}

const ITEM_SELECTOR = '[role^="menuitem"]:not([aria-disabled="true"])';

export function ContextMenu({
  entries,
  x,
  y,
  label,
  focusFirst,
  onClose,
}: {
  entries: MenuEntry[];
  x: number;
  y: number;
  label: string;
  // Mit der Tastatur geöffnet: gleich den ersten Eintrag fokussieren
  focusFirst: boolean;
  // runAfter: Befehl, der nach dem Schliessen (Fokus zurück) laufen soll
  onClose: (runAfter?: () => void) => void;
}) {
  // Klick ausserhalb, Fenster verlässt den Fokus, Grösse/Scrollen → schliessen
  useEffect(() => {
    const close = () => onClose();
    const onPointer = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('[data-lj-context-menu]')) onClose();
    };
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Element) || !e.target.closest('[data-lj-context-menu]')) onClose();
    };
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose]);

  // Gleichbleibender Anker: sonst würde jedes Neuzeichnen der App (z. B.
  // «Gespeichert» in der Statusleiste) das Menü neu platzieren und den Fokus
  // auf den ersten Eintrag zurücksetzen.
  const anchor = useMemo<Anchor>(() => ({ kind: 'point', x, y }), [x, y]);

  return createPortal(
    <MenuPanel
      entries={entries}
      anchor={anchor}
      label={label}
      focusFirst={focusFirst}
      onRun={(it) => onClose(it.run)}
      onCloseAll={() => onClose()}
      onCloseSelf={() => onClose()}
    />,
    document.body,
  );
}

type Anchor = { kind: 'point'; x: number; y: number } | { kind: 'item'; rect: DOMRect };

function MenuPanel({
  entries,
  anchor,
  label,
  focusFirst,
  onRun,
  onCloseAll,
  onCloseSelf,
}: {
  entries: MenuEntry[];
  anchor: Anchor;
  label: string;
  focusFirst: boolean;
  onRun: (item: MenuItem) => void;
  onCloseAll: () => void;
  onCloseSelf: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [openSub, setOpenSub] = useState<{ id: string; rect: DOMRect; focusFirst: boolean } | null>(null);
  const hoverTimer = useRef<number | undefined>(undefined);

  // Position: am Mauszeiger bzw. rechts neben dem Untermenü-Eintrag, im Fenster gehalten
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left: number;
    let top: number;
    if (anchor.kind === 'point') {
      left = anchor.x + w > vw - 4 ? Math.max(4, anchor.x - w) : anchor.x;
      top = anchor.y + h > vh - 4 ? Math.max(4, vh - h - 4) : anchor.y;
    } else {
      left = anchor.rect.right - 2;
      if (left + w > vw - 4) left = Math.max(4, anchor.rect.left - w + 2);
      top = anchor.rect.top - 5;
      if (top + h > vh - 4) top = Math.max(4, vh - h - 4);
    }
    setPos({ left, top });
  }, [anchor]);

  useEffect(() => {
    if (!pos) return;
    const el = ref.current;
    if (!el) return;
    if (focusFirst) el.querySelector<HTMLElement>(ITEM_SELECTOR)?.focus();
    // Hauptmenü nimmt den Fokus (Tastatur), ein per Maus geöffnetes Untermenü nicht
    else if (anchor.kind === 'point') el.focus();
  }, [pos, focusFirst, anchor.kind]);

  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  function items(): HTMLElement[] {
    return Array.from(ref.current?.querySelectorAll<HTMLElement>(`:scope > ${ITEM_SELECTOR}`) ?? []);
  }

  function move(delta: number | 'first' | 'last') {
    const list = items();
    if (list.length === 0) return;
    const i = list.indexOf(document.activeElement as HTMLElement);
    let next: number;
    if (delta === 'first') next = 0;
    else if (delta === 'last') next = list.length - 1;
    else if (i < 0) next = delta > 0 ? 0 : list.length - 1;
    else next = (i + delta + list.length) % list.length;
    list[next]!.focus();
  }

  function openSubmenu(sub: MenuSubmenu, el: HTMLElement, focus: boolean) {
    setOpenSub({ id: sub.id, rect: el.getBoundingClientRect(), focusFirst: focus });
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    // Tasten aus einem offenen Untermenü gehören diesem
    if (e.target instanceof Element && e.target.closest('[role="menu"]') !== ref.current) return;
    const target = e.target as HTMLElement;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(-1);
        break;
      case 'Home':
        e.preventDefault();
        move('first');
        break;
      case 'End':
        e.preventDefault();
        move('last');
        break;
      case 'ArrowRight': {
        const id = target.dataset['submenu'];
        const sub = entries.find((x): x is MenuSubmenu => x.kind === 'submenu' && x.id === id);
        if (sub) {
          e.preventDefault();
          openSubmenu(sub, target, true);
        }
        break;
      }
      case 'ArrowLeft':
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape' || anchor.kind === 'item') onCloseSelf();
        break;
      case 'Tab':
        e.preventDefault();
        onCloseAll();
        break;
      default:
        // Erster Buchstabe springt zum passenden Eintrag (wie in Windows-Menüs)
        if (e.key.length === 1 && /\p{L}/u.test(e.key)) {
          const list = items();
          const start = list.indexOf(document.activeElement as HTMLElement) + 1;
          const k = e.key.toLowerCase();
          const hit = [...list.slice(start), ...list.slice(0, start)].find((el) =>
            (el.dataset['label'] ?? '').toLowerCase().startsWith(k),
          );
          if (hit) {
            e.preventDefault();
            hit.focus();
          }
        }
    }
  }

  const sub = openSub
    ? entries.find((x): x is MenuSubmenu => x.kind === 'submenu' && x.id === openSub.id)
    : undefined;
  const subRect = openSub?.rect;
  const subAnchor = useMemo<Anchor | null>(
    () => (subRect ? { kind: 'item', rect: subRect } : null),
    [subRect],
  );

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      data-lj-context-menu=""
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
      // Bei grossem Zoom (z. B. 200 %) höher als das Fenster: innerhalb scrollen
      className="fixed z-[1000] max-h-[calc(100vh_-_8px)] min-w-60 max-w-[min(24rem,100vw_-_8px)] overflow-y-auto select-none rounded-lg border border-border-strong bg-surface p-1 text-sm text-ink shadow-lg outline-none"
    >
      {entries.map((entry, i) => {
        if (entry.kind === 'separator')
          return <div key={`sep-${i}`} role="separator" className="my-1 border-t border-border-subtle" />;
        if (entry.kind === 'heading')
          return (
            <div
              key={`h-${i}`}
              role="presentation"
              className="flex items-center gap-1.5 px-2.5 pb-0.5 pt-1.5 text-xs font-semibold uppercase tracking-wide text-accent-strong"
            >
              <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-accent" />
              {entry.label}
            </div>
          );
        if (entry.kind === 'submenu') {
          const Icon = entry.icon;
          const expanded = openSub?.id === entry.id;
          return (
            <div
              key={entry.id}
              role="menuitem"
              tabIndex={-1}
              aria-haspopup="menu"
              aria-expanded={expanded}
              data-submenu={entry.id}
              data-label={entry.label}
              onMouseEnter={(e) => {
                const el = e.currentTarget;
                el.focus();
                window.clearTimeout(hoverTimer.current);
                hoverTimer.current = window.setTimeout(() => openSubmenu(entry, el, false), 120);
              }}
              onClick={(e) => openSubmenu(entry, e.currentTarget, true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openSubmenu(entry, e.currentTarget, true);
                }
              }}
              className={`flex min-h-8 cursor-default items-center gap-2 rounded-sm px-2.5 py-1 outline-none focus:bg-hover ${
                expanded ? 'bg-hover' : ''
              }`}
            >
              <span
                className={`flex w-4 justify-center ${entry.feature ? 'text-accent-strong' : 'text-ink-muted'}`}
              >
                {Icon && <Icon aria-hidden="true" size={16} strokeWidth={1.75} />}
              </span>
              <span className={`flex-1 ${entry.feature ? 'font-medium' : ''}`}>{entry.label}</span>
              <ChevronRight aria-hidden="true" size={14} className="text-ink-muted" />
            </div>
          );
        }
        return (
          <MenuItemRow
            key={`${entry.id}-${i}`}
            item={entry}
            onHover={(el) => {
              window.clearTimeout(hoverTimer.current);
              el.focus();
              hoverTimer.current = window.setTimeout(() => setOpenSub(null), 200);
            }}
            onRun={() => onRun(entry)}
          />
        );
      })}
      {sub && openSub && subAnchor && (
        <MenuPanel
          entries={sub.items}
          anchor={subAnchor}
          label={sub.label}
          focusFirst={openSub.focusFirst}
          onRun={onRun}
          onCloseAll={onCloseAll}
          onCloseSelf={() => {
            setOpenSub(null);
            ref.current?.querySelector<HTMLElement>(`[data-submenu="${sub.id}"]`)?.focus();
          }}
        />
      )}
    </div>
  );
}

function MenuItemRow({
  item,
  onHover,
  onRun,
}: {
  item: MenuItem;
  onHover: (el: HTMLElement) => void;
  onRun: () => void;
}) {
  const Icon = item.icon;
  const checkable = item.checked !== undefined;
  return (
    <div
      role={checkable ? 'menuitemcheckbox' : 'menuitem'}
      aria-checked={checkable ? item.checked : undefined}
      aria-disabled={item.disabled || undefined}
      aria-keyshortcuts={item.shortcut && !item.shortcut.startsWith('Win') ? item.shortcut : undefined}
      aria-description={item.hint}
      title={item.hint}
      tabIndex={-1}
      data-label={item.label}
      data-action={item.id}
      onMouseEnter={(e) => onHover(e.currentTarget)}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => !item.disabled && onRun()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !item.disabled) {
          e.preventDefault();
          onRun();
        }
      }}
      className={`flex min-h-8 cursor-default items-center gap-2 rounded-sm px-2.5 py-1 outline-none ${
        item.disabled ? 'text-ink-disabled' : 'focus:bg-hover'
      } ${item.danger && !item.disabled ? 'text-danger' : ''}`}
    >
      <span
        className={`flex w-4 shrink-0 justify-center ${
          item.feature && !item.disabled ? 'text-accent-strong' : 'text-ink-muted'
        }`}
      >
        {checkable && item.checked ? (
          <Check aria-hidden="true" size={16} strokeWidth={2.25} className="text-accent-strong" />
        ) : (
          Icon && <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate ${item.strong ? 'font-semibold' : item.feature ? 'font-medium' : ''}`}>
          {item.label}
        </span>
        {item.id === 'symbol' && item.hint && (
          <span className="truncate text-xs text-ink-muted">{item.hint}</span>
        )}
      </span>
      {item.shortcut && (
        <span className="ml-4 shrink-0 text-xs text-ink-muted">{shortcutText(item.shortcut)}</span>
      )}
    </div>
  );
}
