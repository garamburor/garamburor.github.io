import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import {
  cleanUp,
  gridOf,
  indexAt,
  neighbour,
  placeIcons,
  reorder,
  type Arrow,
  type Point,
} from './iconGrid';
import { ItemIcon } from './ItemIcon';
import { KINDS, sortItems, type Folder, type Item, type SortKey } from './items';
import type { MenuAction } from './ContextMenu';
import type { Layout } from './session';
import styles from './Finder.module.css';

/** Size of an icon's cell, in em */
const CELL = { width: 8.2, height: 7 };
/** Movement, in px, that makes a press a drag (or, for a finger, a scroll) */
const DRAG_PX = 5;
const SCROLL_PX = 10;
/** A finger held still this long opens the menu */
const HOLD_MS = 450;

export interface FolderActions {
  onOpen: (item: Item) => void;
  /** Opens a menu at a point of the browser window; null closes it. */
  onMenu: (menu: { x: number; y: number; groups: MenuAction[][] } | null) => void;
  onInfo: (item: Item, x: number, y: number) => void;
  onCopyLink: (item: Item) => void;
  onView: (view: 'icons' | 'list') => void;
  onLayout: (layout: Layout) => void;
}

interface FolderViewProps extends FolderActions {
  folder: Folder;
  view: 'icons' | 'list';
  layout: Layout | undefined;
  /** On a phone: icons keep to the grid, and dragging changes their order. */
  sheet: boolean;
  /** The item selected at first: the one the visitor came back from. */
  cameFrom: string | null;
  /** Shown instead of the number of items for a moment. */
  notice: string | null;
}

/** What the pointer that is down is doing. */
interface Press {
  id: number;
  item: Item | null;
  touch: boolean;
  start: Point;
  /** Held long enough for the menu */
  held: boolean;
  dragging: boolean;
  timer: number;
}

/** The contents of a folder, as icons to arrange freely or as a list. */
export function FolderView({
  folder,
  view,
  layout = { order: folder.items.map(({ id }) => id), dragged: {}, sort: null },
  sheet,
  cameFrom,
  notice,
  onOpen,
  onMenu,
  onInfo,
  onCopyLink,
  onView,
  onLayout,
}: FolderViewProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  /** The last press was a finger's short tap: its click opens the item. */
  const tapped = useRef(false);
  const [selected, setSelected] = useState(cameFrom);
  const [size, setSize] = useState({ width: 0, em: 0 });
  const [drag, setDrag] = useState<{ id: string; at: Point } | null>(null);

  const items = layout.order.map((id) => folder.items.find((item) => item.id === id)!);
  const natural = gridOf(size.width, CELL.width * size.em || 1, CELL.height * size.em || 1);
  // On a phone the columns share the whole width
  const grid = sheet ? { ...natural, width: size.width / natural.columns } : natural;
  const places = placeIcons(layout.order, sheet ? {} : layout.dragged, grid);
  if (drag) places.set(drag.id, drag.at);
  const bottom = Math.max(0, ...[...places.values()].map(({ y }) => y)) + grid.height;

  useEffect(() => scroller.current?.focus({ preventScroll: true }), [view]);

  // Before the first paint, and whenever the window is resized
  useLayoutEffect(() => {
    const element = scroller.current!;
    const measure = () => {
      const { fontSize, paddingLeft, paddingRight } = getComputedStyle(element);
      const width = element.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      setSize({ width, em: parseFloat(fontSize) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [view]);

  // Once a finger has held an icon, moving it drags the icon instead of scrolling
  useEffect(() => {
    const element = scroller.current!;
    const onTouchMove = (event: TouchEvent) => {
      if (press.current?.held && event.cancelable) event.preventDefault();
    };
    element.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      element.removeEventListener('touchmove', onTouchMove);
      clearTimeout(press.current?.timer);
    };
  }, [view]);

  const sort = (key: SortKey) =>
    onLayout({ order: sortItems(folder.items, key).map(({ id }) => id), dragged: {}, sort: key });

  const openMenu = (item: Item | null, x: number, y: number) => {
    if (item) {
      const groups = [
        [{ label: 'Open', onSelect: () => onOpen(item) }],
        [
          { label: 'Get Info', onSelect: () => onInfo(item, x, y) },
          { label: 'Copy Link', onSelect: () => onCopyLink(item) },
        ],
      ];
      onMenu({ x, y, groups });
      return;
    }
    // Icons on a phone, and rows, are always tidy
    const tidy = () => onLayout({ ...layout, dragged: cleanUp(places, grid) });
    onMenu({
      x,
      y,
      groups: [
        ...(view === 'icons' && !sheet ? [[{ label: 'Clean Up', onSelect: tidy }]] : []),
        [
          { label: 'Sort by Name', checked: layout.sort === 'name', onSelect: () => sort('name') },
          { label: 'Sort by Kind', checked: layout.sort === 'kind', onSelect: () => sort('kind') },
        ],
        [
          { label: 'View as Icons', checked: view === 'icons', onSelect: () => onView('icons') },
          { label: 'View as List', checked: view === 'list', onSelect: () => onView('list') },
        ],
      ],
    });
  };

  const itemAt = (target: EventTarget) => {
    const id = (target as Element).closest<HTMLElement>('[data-item]')?.dataset.item;
    return items.find((item) => item.id === id) ?? null;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (press.current) return;
    tapped.current = false;
    const item = itemAt(event.target);
    const touch = event.pointerType === 'touch';
    if (!touch) setSelected(item?.id ?? null);
    if (event.button !== 0) return;
    const { clientX: x, clientY: y } = event;
    const started: Press = {
      id: event.pointerId,
      item,
      touch,
      start: { x, y },
      held: false,
      dragging: false,
      timer: 0,
    };
    if (touch) {
      started.timer = window.setTimeout(() => {
        started.held = true;
        setSelected(item?.id ?? null);
        openMenu(item, x, y);
      }, HOLD_MS);
    }
    press.current = started;
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const now = press.current;
    if (now?.id !== event.pointerId) return;
    const dx = event.clientX - now.start.x;
    const dy = event.clientY - now.start.y;
    const distance = Math.hypot(dx, dy);
    if (now.touch && !now.held) {
      if (distance > SCROLL_PX) {
        clearTimeout(now.timer);
        press.current = null; // the browser scrolls
      }
      return;
    }
    if (!now.item || view === 'list') return;
    if (!now.dragging) {
      if (distance < DRAG_PX) return;
      now.dragging = true;
      onMenu(null);
      event.currentTarget.setPointerCapture(now.id);
    }
    const home = placeIcons(layout.order, sheet ? {} : layout.dragged, grid).get(now.item.id)!;
    const { scrollTop, clientHeight } = scroller.current!;
    setDrag({
      id: now.item.id,
      at: {
        x: Math.max(0, Math.min(home.x + dx, Math.max(0, size.width - grid.width))),
        y: Math.max(0, Math.min(home.y + dy, scrollTop + clientHeight - grid.height)),
      },
    });
  };

  const endPress = (event: PointerEvent<HTMLDivElement>, dropped: boolean) => {
    const now = press.current;
    if (now?.id !== event.pointerId) return;
    press.current = null;
    clearTimeout(now.timer);
    tapped.current = dropped && now.touch && !now.held;
    if (drag && dropped) {
      const { id, at } = drag;
      onLayout(
        sheet
          ? {
              order: reorder(layout.order, id, indexAt(at, grid, layout.order.length)),
              dragged: {},
              sort: null,
            }
          : { ...layout, dragged: { ...layout.dragged, [id]: at }, sort: null },
      );
    }
    setDrag(null);
  };

  const onContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    if (press.current?.touch) return; // a finger's long press opens it itself
    const pressed = itemAt(event.target);
    // From the keyboard, the event is on the list itself: use the selected item
    const fromKeyboard = event.button !== 2 && event.target === scroller.current;
    const item = fromKeyboard ? (items.find(({ id }) => id === selected) ?? null) : pressed;
    openMenu(item, event.clientX, event.clientY);
  };

  const select = (id: string) => {
    setSelected(id);
    document.getElementById(`item-${id}`)?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const item = items.find(({ id }) => id === selected);
    if ((key === 'Enter' || key === ' ') && item) onOpen(item);
    else if (key === 'Home') select(items[0]!.id);
    else if (key === 'End') select(items.at(-1)!.id);
    else if (key.startsWith('Arrow')) {
      if (!item) select(items[0]!.id);
      else if (view === 'icons') select(neighbour(places, item.id, key as Arrow));
      else {
        const by = { ArrowUp: -1, ArrowDown: 1 }[key] ?? 0;
        select((items[items.indexOf(item) + by] ?? item).id);
      }
    } else return;
    event.preventDefault();
  };

  const selectedItem = items.find(({ id }) => id === selected);
  const count = selectedItem
    ? `${selectedItem.name} selected`
    : `${items.length} ${items.length === 1 ? 'item' : 'items'}`;

  return (
    <>
      {view === 'list' && (
        <div className={styles.listHead}>
          {(['name', 'kind'] as const).map((key) => (
            <button
              key={key}
              type="button"
              data-sorted={layout.sort === key}
              onClick={() => sort(key)}
            >
              {key === 'name' ? 'Name' : 'Kind'}
            </button>
          ))}
          <span>Year</span>
        </div>
      )}
      <div
        ref={scroller}
        className={view === 'icons' ? styles.icons : styles.list}
        role="listbox"
        aria-label={folder.name}
        aria-activedescendant={selected ? `item-${selected}` : undefined}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => endPress(event, true)}
        onPointerCancel={(event) => endPress(event, false)}
        onClick={(event) => {
          const item = itemAt(event.target);
          // A click without a pointer comes from a screen reader
          if (item && (tapped.current || event.detail === 0)) onOpen(item);
          tapped.current = false;
        }}
        onDoubleClick={(event) => {
          const item = itemAt(event.target);
          if (item) onOpen(item);
        }}
        onContextMenu={onContextMenu}
        onKeyDown={onKeyDown}
      >
        <div className={styles.items} style={view === 'icons' ? { height: bottom } : undefined}>
          {items.map((item) => {
            const place = places.get(item.id)!;
            return (
              <div
                key={item.id}
                id={`item-${item.id}`}
                data-item={item.id}
                className={view === 'icons' ? styles.item : styles.row}
                role="option"
                aria-selected={item.id === selected}
                data-dragging={drag?.id === item.id}
                style={
                  view === 'icons'
                    ? {
                        translate: `${place.x}px ${place.y}px`,
                        width: grid.width,
                        height: grid.height,
                      }
                    : undefined
                }
              >
                <ItemIcon type={item.type} />
                <span className={styles.name}>{item.name}</span>
                {view === 'list' && (
                  <>
                    <span>{KINDS[item.type]}</span>
                    <span>{item.type === 'project' ? item.file.year : ''}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className={styles.status} role="status">
        {notice ?? count}
      </div>
    </>
  );
}
