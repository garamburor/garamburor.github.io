/**
 * Tells where one wheel or trackpad gesture ends and the next begins. A trackpad
 * keeps sending events for a second or more after the fingers have left it, so
 * one swipe must not count twice.
 */

/** Silence that ends a gesture, in ms. */
export const GESTURE_GAP_MS = 150;
/** Once a swipe has slowed to this share of its top speed, it is gliding to a stop. */
const GLIDING = 1 / 4;
/** While gliding, speeding up this many times, to at least this many px, is a new swipe. */
const RISE = 4;
const RISE_PX = 15;

export function wheelGestures() {
  let last = -Infinity;
  let top = 0;
  let lowest = 0;

  /** Whether the event at `time` (ms), scrolling by `delta` px, begins a new gesture. */
  return (time: number, delta: number): boolean => {
    const speed = Math.abs(delta);
    const begins =
      time - last > GESTURE_GAP_MS ||
      (lowest < top * GLIDING && speed >= RISE_PX && speed > lowest * RISE);
    last = time;
    if (begins || speed > top) top = lowest = speed;
    else lowest = Math.min(lowest, speed);
    return begins;
  };
}
