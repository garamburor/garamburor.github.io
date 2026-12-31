import { useEffect, useEffectEvent } from 'react';
import { useNavigate } from 'react-router';
import { pages, type PageId } from '../pages';
import { GESTURE_GAP_MS, wheelGestures } from './wheelGestures';

/** Scrolling down this far in one gesture moves on, in px. One notch of a mouse wheel is about 100. */
const WHEEL_PX = 40;
/** The same for a finger. */
const SWIPE_PX = 60;
/** Movement, in px, that shows whether a finger goes up or sideways. */
const DIRECTION_PX = 10;

/**
 * Scrolling down (wheel, trackpad or a finger swiping up) anywhere on the
 * window goes to the Page `to`, like a click on its nav link.
 *
 * `ready` is asked as each gesture begins: one that began too early, such as
 * the end of the swipe that led here, never counts. Touches that begin on
 * an element matching `except` don't either.
 */
export function useScrollOn(to: PageId, ready: () => boolean, except?: string) {
  const navigate = useNavigate();
  const isReady = useEffectEvent(ready);
  const go = useEffectEvent(() => navigate(pages[to].path!));

  useEffect(() => {
    const listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true };

    // ---- Wheel and trackpad ----
    const begins = wheelGestures();
    let counts = false;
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
          counts = isReady();
          across = down = 0;
        }
        if (event.ctrlKey) counts = false; // zooming the page
        if (!counts) return;
        across += Math.abs(dx);
        down += dy;
        if (down < WHEEL_PX || down <= across) return;
        counts = false;
        spendGesture();
        go();
      },
      options,
    );

    // ---- Touch ----
    let press: { x: number; y: number; vertical: boolean } | null = null;
    window.addEventListener(
      'touchstart',
      (event) => {
        const touch = event.touches[0]!;
        const excepted = except && event.target instanceof Element && event.target.closest(except);
        press =
          event.touches.length === 1 && !excepted && isReady()
            ? { x: touch.clientX, y: touch.clientY, vertical: false }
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
          if (up <= right || document.getSelection()?.isCollapsed === false) {
            press = null;
            return;
          }
          press.vertical = true;
        }
        if (up < SWIPE_PX) return;
        press = null;
        go();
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
  const end = () => {
    listeners.abort();
    clearTimeout(timer);
    delete root.dataset.scrollSpent;
  };
  let timer = window.setTimeout(end, GESTURE_GAP_MS);
  let first = true;
  root.dataset.scrollSpent = '';
  window.addEventListener(
    'wheel',
    (event) => {
      if (begins(event.timeStamp, Math.hypot(event.deltaX, event.deltaY)) && !first) return end();
      first = false;
      clearTimeout(timer);
      timer = window.setTimeout(end, GESTURE_GAP_MS);
    },
    { signal: listeners.signal, passive: true },
  );
}
