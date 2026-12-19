/**
 * Turns a Step's place on the scroll track into Motion keyframes, so its Reveal
 * and Conceal play exactly as far as the visitor has scrolled.
 *
 * Every animation spans the whole track (0 = top, 1 = bottom); `times` places
 * each keyframe at its scroll position.
 */
import { animate, scroll } from 'motion';

type State = Record<string, string | number>;
/** At least the start and end state. */
type States = [State, State, ...State[]];

export interface ScrollKeyframes {
  /** From concealed to revealed. Each state lists every animated property. */
  reveal: States;
  /** From revealed to concealed. */
  conceal: States;
}

/** A stretch of the track, in screens: [start, end]. */
export type Range = [number, number];

/** Legacy easing of every Step animation. */
const EASE = 'easeIn' as const;

/**
 * Keyframes for an element that Reveals over `revealRange` and Conceals over
 * `concealRange`. Without a `revealRange` it starts revealed; without a
 * `concealRange` it stays revealed to the end.
 */
export function trackKeyframes(
  frames: ScrollKeyframes,
  length: number,
  revealRange: Range | null,
  concealRange: Range | null,
) {
  const revealed = frames.conceal[0];
  const points: [number, State][] = [[0, revealRange ? frames.reveal[0] : revealed]];
  const spread = (states: States, [start, end]: Range) =>
    states.forEach((state, i) =>
      points.push([(start + ((end - start) * i) / (states.length - 1)) / length, state]),
    );

  if (revealRange) spread(frames.reveal, revealRange);
  if (concealRange) spread(frames.conceal, concealRange);
  // Keep the final state to the bottom of the track.
  const finalState = concealRange ? frames.conceal[frames.conceal.length - 1] : revealed;
  points.push([1, finalState ?? revealed]);

  const keyframes: Record<string, (string | number)[]> = {};
  for (const property of Object.keys(frames.reveal[0])) {
    keyframes[property] = points.map(([, state]) => state[property] ?? 0);
  }
  return { keyframes, times: points.map(([time]) => time) };
}

/**
 * Ties `element`'s keyframes to the scroll position of `container`. Motion uses
 * the browser's native scroll-driven animations where they exist, and follows
 * the scroll in JavaScript where they don't. Returns a function that undoes it.
 */
export function scrollLink(
  element: Element,
  container: Element,
  { keyframes, times }: ReturnType<typeof trackKeyframes>,
) {
  // One easing per segment: a single easing would warp the whole track instead.
  const ease = times.slice(1).map(() => EASE);
  const animation = animate(element, keyframes, { duration: 1, times, ease });
  const stop = scroll(animation, { container });
  return () => {
    stop();
    animation.cancel();
  };
}

/** Steps 1 and 3, the Portrait and the Scroll cue: a plain fade. */
export const FADE_FRAMES: ScrollKeyframes = {
  reveal: [{ opacity: 0 }, { opacity: 1 }],
  conceal: [{ opacity: 1 }, { opacity: 0 }],
};

/**
 * Step 2's table rows, unchanged from the Legacy site: each row rises, fades in
 * and draws its top line. `line` is the line colour when drawn.
 */
export function rowFrames(line: string): ScrollKeyframes {
  const clear = 'rgba(255,255,255,0)';
  return {
    reveal: [
      { transform: 'translateY(10dvh)', opacity: 0, width: '0%', borderTopColor: clear },
      { transform: 'translateY(0dvh)', opacity: 0.5, width: '0%', borderTopColor: clear },
      { transform: 'translateY(0dvh)', opacity: 0.6, width: '1%', borderTopColor: clear },
      { transform: 'translateY(0dvh)', opacity: 1, width: '100%', borderTopColor: line },
    ],
    conceal: [
      { transform: 'translateY(0dvh)', opacity: 1, width: '100%', borderTopColor: line },
      { transform: 'translateY(0dvh)', opacity: 0.6, width: '50%', borderTopColor: clear },
      { transform: 'translateY(-5dvh)', opacity: 0.5, width: '1%', borderTopColor: clear },
      { transform: 'translateY(-10dvh)', opacity: 0, width: '0%', borderTopColor: clear },
    ],
  };
}

/**
 * The rows' stagger as stretches of scroll: each row starts a third of a row's
 * length after the one before (Legacy: 300 ms rows, 100 ms apart), and the last
 * one finishes at the end of `range`. `reverse` starts from the last row.
 */
export function staggered(range: Range, count: number, index: number, reverse = false): Range {
  const [start, end] = range;
  const length = (end - start) / (1 + (count - 1) / 3);
  const offset = (reverse ? count - 1 - index : index) * (length / 3);
  return [start + offset, start + offset + length];
}
