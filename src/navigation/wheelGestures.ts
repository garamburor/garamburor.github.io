/**
 * Tells where one wheel or trackpad gesture ends and the next begins. A trackpad
 * keeps sending events for a second or more after the fingers have left it, so
 * one swipe must not count twice.
 */

/** Silence that ends a gesture, in ms. */
export const GESTURE_GAP_MS = 150;
/** Once a swipe has slowed to this share of its top speed, it is gliding to a stop. */
const GLIDING = 1 / 4;
/** While gliding, speeding up this many times, to at least this many px an event, is a new swipe. */
const RISE = 4;
const RISE_PX = 15;
/** The usual time between a trackpad's events, in ms. */
const EVENT_MS = 16;

/** Follows a value that falls during a glide, and tells when it rises again. */
function meter() {
  let top = 0;
  let lowest = 0;
  return {
    rises: (value: number) => lowest < top * GLIDING && value > lowest * RISE,
    add(value: number, restart: boolean) {
      if (restart || value > top) top = lowest = value;
      else lowest = Math.min(lowest, value);
    },
  };
}

export function wheelGestures() {
  let last = -Infinity;
  // A busy browser merges several events into a larger one, which is no faster;
  // events that arrive close together are faster, but no larger. A new swipe is both.
  const size = meter();
  const speed = meter();

  /** Whether the event at `time` (ms), scrolling by `delta` px, begins a new gesture. */
  return (time: number, delta: number): boolean => {
    const px = Math.abs(delta);
    const elapsed = time - last;
    const pace = px / (elapsed > GESTURE_GAP_MS ? EVENT_MS : Math.max(EVENT_MS / 2, elapsed));
    const begins =
      elapsed > GESTURE_GAP_MS || (px >= RISE_PX && size.rises(px) && speed.rises(pace));
    last = time;
    size.add(px, begins);
    speed.add(pace, begins);
    return begins;
  };
}
