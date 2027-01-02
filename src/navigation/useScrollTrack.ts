import { useEffect, useEffectEvent } from 'react';
import { isZoomed } from './pageZoom';
import { PORTRAIT_SCALE } from './scrollTrack';
import type { Scroller } from './scroller';
import { hasModifier } from './useItemKeys';
import { GESTURE_GAP_MS, wheelGestures } from './wheelGestures';

/** Movement, in px, that shows whether a gesture goes up or down, or sideways. */
const WHEEL_DIRECTION_PX = 4;
const TOUCH_DIRECTION_PX = 10;

/** Scrolling this far goes on to the next stop when let go; less goes back, in px. One notch of a mouse wheel is about 100. */
const COMMIT_PX = 40;
/** Scrolling back this far, in px, changes the direction it goes on to. */
const TURN_PX = 12;
/** A gesture that starts with this much in one event is a notch of a mouse wheel, in px. */
const NOTCH_PX = 50;
/** A mouse wheel that keeps turning rests on a stop for this long, in ms, before it goes on. */
const NOTCH_REST_MS = 700;
/** Once a swipe of at least this speed (px an event) has slowed to this share of it, the fingers have left the trackpad. */
const SWIPE_PX = 30;
const SWIPE_OVER = 0.2;

/** The finger doesn't have to cover the whole distance a trackpad does. */
const TOUCH_GAIN = 1.7;
/** Lifting the finger this far along a leg goes on to its end, */
const TOUCH_COMMIT = 0.3;
/** and so does lifting it while it moves this fast, in px per ms. */
const FLICK = 0.25;

/** Touches here turn a knob or the tape instead. */
const INSTRUMENTS = '[data-controls]';
/** What opens over a Page: the Finder window. */
const DIALOGS = '[role="dialog"], dialog[open]';

/** The keys that scroll, and which way. */
const KEYS: Record<string, 1 | -1> = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': 1 };

/** A px of scrolling, in screen heights of the track. */
const screensPerPx = () => {
  const { innerWidth: width, innerHeight: height } = window;
  return 1 / (height * (width <= height ? PORTRAIT_SCALE : 1));
};

/** A wheel or trackpad gesture. */
interface WheelGesture {
  /** Whether its movement still moves the position. Not once it was let go, or if it goes sideways. */
  state: 'undecided' | 'scrolling' | 'over' | 'ignored';
  /** From a mouse wheel, in steps. */
  notches: boolean;
  across: number;
  /** How far it has gone down (or up, below 0) since it last turned back */
  down: number;
  /** How far it has come back from there; a little is only an unsteady hand */
  back: number;
  /** The fastest it went, in px an event */
  top: number;
}

/** Adds `dy` to a gesture, which changes direction once it has come back far enough. */
function move(gesture: WheelGesture, dy: number) {
  if (dy * gesture.down >= 0 && gesture.back === 0) {
    gesture.down += dy;
    return;
  }
  gesture.back += dy;
  if (gesture.back * gesture.down >= 0) {
    gesture.down += gesture.back;
    gesture.back = 0;
  } else if (Math.abs(gesture.back) >= TURN_PX) {
    gesture.down = gesture.back;
    gesture.back = 0;
  }
}

/**
 * Moves the Scroller with the wheel, a trackpad, a finger and the keyboard,
 * anywhere on the window, while `enabled` (a Page of the track is shown, and no
 * Navigation is under way). Not while the Finder window is open or the page is
 * zoomed in.
 *
 * - A trackpad or a finger moves it directly. Let go, it goes on to the next
 *   stop, or back if it had barely moved.
 * - A notch of a mouse wheel plays the whole way to the next stop, and turning
 *   it further makes that faster. Turning it back goes back.
 */
export function useScrollTrack(scroller: Scroller, enabled: boolean) {
  const canScroll = useEffectEvent(
    () => enabled && !isZoomed() && document.querySelector(DIALOGS) === null,
  );

  // The Scroller moves on every frame until it rests
  useEffect(() => {
    if (!enabled) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // Mounting a Page can hold a frame up, which must not make the scroll jump
      scroller.step(Math.min(40, now - last));
      last = now;
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      scroller.halt(); // a Navigation takes over from here
    };
  }, [scroller, enabled]);

  useEffect(() => {
    const listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true };
    const { signal } = listeners;

    // ---- Wheel and trackpad ----
    const begins = wheelGestures();
    let gesture: WheelGesture | null = null;
    let pause = 0;
    let restedAt = 0;
    const stopWatching = scroller.subscribe(() => {
      if (scroller.mode === 'resting') restedAt = performance.now();
    });

    const letGo = () => {
      if (gesture?.state !== 'scrolling') return;
      gesture.state = 'over';
      scroller.release(Math.abs(gesture.down) < COMMIT_PX ? 0 : Math.sign(gesture.down));
    };
    window.addEventListener(
      'wheel',
      (event) => {
        // Firefox can count in lines (3 a notch) or pages instead of px
        const unit = [1, 33, 100][event.deltaMode]!;
        const dx = event.deltaX * unit;
        const dy = event.deltaY * unit;
        const size = Math.hypot(dx, dy);
        let isNew = begins(event.timeStamp, size);
        if (gesture) {
          const turnedBack =
            gesture.state === 'over' &&
            Math.abs(dy) >= WHEEL_DIRECTION_PX &&
            Math.sign(dy) === -Math.sign(gesture.down);
          const keepsTurning =
            gesture.notches &&
            scroller.mode === 'resting' &&
            performance.now() - restedAt > NOTCH_REST_MS;
          isNew ||= turnedBack || keepsTurning;
        }
        if (isNew || !gesture) {
          letGo();
          gesture = {
            state: canScroll() ? 'undecided' : 'ignored',
            notches: Math.abs(dy) >= NOTCH_PX,
            ...{ across: 0, down: 0, back: 0, top: 0 },
          };
        }
        if (event.ctrlKey || !canScroll()) {
          // Zooming, moving around the zoomed page, or something has opened
          letGo();
          gesture.state = 'ignored';
        }
        if (gesture.state === 'ignored') return;
        if (gesture.state === 'over') {
          if (gesture.notches) scroller.hurry(Math.abs(dy));
          return;
        }
        gesture.across += Math.abs(dx);
        move(gesture, dy);
        gesture.top = Math.max(gesture.top, size);
        let by = dy;
        if (gesture.state === 'undecided') {
          if (Math.max(gesture.across, Math.abs(gesture.down)) < WHEEL_DIRECTION_PX) return;
          if (gesture.across >= Math.abs(gesture.down)) {
            gesture.state = 'ignored'; // Work's row 2, in portrait
            return;
          }
          gesture.state = 'scrolling';
          scroller.grab();
          by = gesture.down;
        }
        // A notch isn't a distance: the glide plays all of it
        if (!gesture.notches) scroller.scrollBy(by * screensPerPx());
        clearTimeout(pause);
        const slowed = gesture.top >= SWIPE_PX && size < gesture.top * SWIPE_OVER;
        const committed = Math.abs(gesture.down) >= COMMIT_PX;
        if (gesture.notches || (committed && slowed) || scroller.atReach(by)) {
          if (gesture.notches) scroller.glideBy(dy > 0 ? 1 : -1);
          else scroller.release(Math.sign(gesture.down));
          gesture.state = 'over';
        } else pause = window.setTimeout(letGo, GESTURE_GAP_MS);
      },
      options,
    );

    // ---- Touch ----
    window.addEventListener(
      'touchstart',
      (event) => {
        const { target } = event;
        if (event.touches.length !== 1 || !target || !canScroll()) return;
        if (target instanceof Element && target.closest(INSTRUMENTS)) return;
        follow(event.touches[0]!, target);
      },
      options,
    );

    /** Follows one finger until it is lifted. */
    const follow = (touch: Touch, target: EventTarget) => {
      const press = new AbortController();
      const startX = touch.clientX;
      const startY = touch.clientY;
      let y = startY;
      let time = performance.now();
      let speed = 0; // px per ms, positive for a swipe up
      let from: number | null = null; // where on the track the finger took hold
      const end = (flick: boolean) => {
        press.abort();
        if (from === null) return;
        const moved = scroller.heading - from;
        if (flick && Math.abs(speed) > FLICK) scroller.release(Math.sign(speed));
        else if (!Number.isInteger(from)) scroller.release(0);
        else scroller.release(Math.abs(moved) > TOUCH_COMMIT ? moved : -moved);
      };
      const onMove = (event: TouchEvent) => {
        if (event.touches.length > 1 || !canScroll()) return end(false); // a pinch
        const { clientX, clientY } = event.touches[0]!;
        if (from === null) {
          const right = Math.abs(clientX - startX);
          const up = Math.abs(clientY - startY);
          if (Math.hypot(right, up) < TOUCH_DIRECTION_PX) return;
          // Sideways (Work's row 2), or selecting text (the Portrait)
          if (up <= right || document.getSelection()?.isCollapsed === false) return press.abort();
          scroller.grab();
          from = scroller.position;
          y = clientY; // no jump by the threshold
        }
        const now = performance.now();
        const by = y - clientY;
        speed += (by / Math.max(1, now - time) - speed) * 0.4;
        y = clientY;
        time = now;
        scroller.scrollBy(by * TOUCH_GAIN * screensPerPx());
      };
      // On what was touched, as it keeps the events to itself once its Page is gone
      const options = { signal: AbortSignal.any([press.signal, signal]), passive: true };
      const element = target as HTMLElement;
      element.addEventListener('touchmove', onMove, options);
      // Held still before letting go: not a flick
      element.addEventListener('touchend', () => end(performance.now() - time < 80), options);
      element.addEventListener('touchcancel', () => end(false), options);
    };

    // ---- Keyboard ----
    window.addEventListener(
      'keydown',
      (event) => {
        const direction = KEYS[event.key];
        if (!direction || event.defaultPrevented || hasModifier(event) || !canScroll()) return;
        // Space presses what is selected, and on Work it is too easily pressed by mistake
        if (
          event.key === ' ' &&
          (document.activeElement !== document.body || scroller.position < 1)
        )
          return;
        event.preventDefault();
        if (!event.repeat) scroller.glideBy(direction); // a key held down counts once
      },
      { signal },
    );

    return () => {
      stopWatching();
      clearTimeout(pause);
      listeners.abort();
    };
  }, [scroller]);
}
