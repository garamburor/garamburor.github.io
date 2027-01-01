import { useEffect, useEffectEvent } from 'react';
import { useNavigate } from 'react-router';
import { pages, type PageId } from '../pages';
import { hasModifier } from './useItemKeys';
import { isZoomed } from './pageZoom';
import { GESTURE_GAP_MS, wheelGestures } from './wheelGestures';

/** Scrolling this far in one gesture changes Page, in px. One notch of a mouse wheel is about 100. */
const WHEEL_PX = 40;
/** The same for a finger. */
const SWIPE_PX = 60;
/**
 * After changing Page, the rest of the gesture is ignored for at least this
 * long, in ms. Mounting a Page can hold events up, which looks like a pause.
 */
const SPENT_MS = 800;
/** Movement, in px, that shows whether a finger goes up or down, or sideways. */
const DIRECTION_PX = 10;

/** Down is a wheel turned down, or a finger swiping up. */
type Direction = 'up' | 'down';
type Directions = Record<Direction, boolean>;

interface Destination {
  to: PageId;
  /** Whether scrolling this way can leave the Page now. */
  ready: () => boolean;
}

/** Tells the Page that is opened that scrolling up led to it (`location.state`). */
export interface ScrolledUp {
  scrolledUp: true;
}

/**
 * Scrolling (wheel, trackpad or finger) anywhere on the window goes to the
 * Page in that direction, like a click on its nav link. So do the Up and Down keys.
 *
 * `ready` is asked as each gesture begins, and again once it has gone far
 * enough: one that began too early, such as the end of the swipe that led
 * here, never counts. Nor does anything while the page is zoomed in. Touches that begin on an element matching `except`
 * don't either.
 */
export function useScrollNavigation(
  destinations: Partial<Record<Direction, Destination>>,
  except?: string,
) {
  const navigate = useNavigate();
  const readiness = useEffectEvent((): Directions => ({
    up: destinations.up?.ready() ?? false,
    down: destinations.down?.ready() ?? false,
  }));
  /** Changes Page if it can; returns whether it did. */
  const go = useEffectEvent((direction: Direction) => {
    const destination = destinations[direction];
    if (!destination?.ready()) return false;
    const state: ScrolledUp | null = direction === 'up' ? { scrolledUp: true } : null;
    navigate(pages[destination.to].path!, { state });
    return true;
  });

  useEffect(() => {
    const listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true };

    // ---- Wheel and trackpad ----
    const begins = wheelGestures();
    let counts: Directions | null = null; // null: this gesture is over, or a zoom
    let across = 0;
    let down = 0;
    window.addEventListener(
      'wheel',
      (event) => {
        // Firefox can count in lines (3 a notch) or pages instead of px
        const unit = [1, 33, 100][event.deltaMode]!;
        const dx = event.deltaX * unit;
        const dy = event.deltaY * unit;
        if (begins(event.timeStamp, Math.hypot(dx, dy))) {
          counts = readiness();
          across = down = 0;
        }
        if (event.ctrlKey || isZoomed()) counts = null; // zooming, or moving around the zoomed page
        if (!counts) return;
        across += Math.abs(dx);
        down += dy;
        if (Math.abs(down) < WHEEL_PX || Math.abs(down) <= across) return;
        const direction = down > 0 ? 'down' : 'up';
        if (!counts[direction] || !go(direction)) return;
        counts = null;
        spendGesture();
      },
      options,
    );

    // ---- Touch ----
    let press: { x: number; y: number; vertical: boolean; counts: Directions } | null = null;
    window.addEventListener(
      'touchstart',
      (event) => {
        const touch = event.touches[0]!;
        const excepted = except && event.target instanceof Element && event.target.closest(except);
        press =
          event.touches.length === 1 && !excepted && !isZoomed()
            ? { x: touch.clientX, y: touch.clientY, vertical: false, counts: readiness() }
            : null;
      },
      options,
    );
    window.addEventListener(
      'touchmove',
      (event) => {
        if (!press) return;
        const touch = event.touches[0]!;
        const right = Math.abs(touch.clientX - press.x);
        const up = press.y - touch.clientY;
        if (!press.vertical) {
          if (Math.hypot(right, up) < DIRECTION_PX) return;
          // Sideways (Work's row 2), or selecting text (the Portrait)
          if (Math.abs(up) <= right || document.getSelection()?.isCollapsed === false) {
            press = null;
            return;
          }
          press.vertical = true;
        }
        if (Math.abs(up) < SWIPE_PX) return;
        const direction = up > 0 ? 'down' : 'up';
        if (press.counts[direction] && go(direction)) press = null;
      },
      options,
    );

    // ---- Keyboard: Up and Down ----
    window.addEventListener(
      'keydown',
      (event) => {
        // A key held down changes Page once
        if (event.defaultPrevented || event.repeat || hasModifier(event)) return;
        if (event.key === 'ArrowDown') go('down');
        else if (event.key === 'ArrowUp') go('up');
      },
      options,
    );

    return () => listeners.abort();
  }, [except]);
}

/**
 * Marks the document until the current wheel gesture ends, so that what is left
 * of it doesn't scroll About as soon as it appears (see About.module.css).
 */
function spendGesture() {
  const listeners = new AbortController();
  const root = document.documentElement;
  const begins = wheelGestures();
  const earliest = performance.now() + SPENT_MS;
  let timer = 0;
  const end = () => {
    listeners.abort();
    clearTimeout(timer);
    delete root.dataset.scrollSpent;
  };
  const wait = () => {
    clearTimeout(timer);
    timer = window.setTimeout(end, Math.max(GESTURE_GAP_MS, earliest - performance.now()));
  };
  root.dataset.scrollSpent = '';
  wait();
  window.addEventListener(
    'wheel',
    (event) => {
      const isNew = begins(event.timeStamp, Math.hypot(event.deltaX, event.deltaY));
      if (isNew && performance.now() > earliest) end();
      else wait();
    },
    { signal: listeners.signal, passive: true },
  );
}
