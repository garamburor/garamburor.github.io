/**
 * The flight of the Photo squares between the Sequencer's grid and the Photo
 * sphere, as pure functions of the time (ms since the Enter or Exit started).
 */
import { SQUARES_END_MS } from '../../sketches/sequencerTimeline';

/** How long a square flies. */
const FLY_MS = 800;
/** The squares leave one after the other, spread over this long. */
const STAGGER_MS = 200;
/** On the Exit, the photos turn into squares for this long before the first leaves. */
const TURN_MS = 300;

export const PHOTO_ENTER_MS = FLY_MS + STAGGER_MS;
export const PHOTO_EXIT_MS = TURN_MS + PHOTO_ENTER_MS;

/** Unless they come from Work, the squares first fade in on the grid: each for this long, */
const FADE_MS = 350;
/** one after the other, spread over this long, */
const FADE_STAGGER_MS = 250;
/** and then stand still for this long before the first leaves. */
const FADE_REST_MS = 150;
export const PHOTO_FADE_MS = FADE_MS + FADE_STAGGER_MS + FADE_REST_MS;

/** To any Page but Work, the Exit goes on: squares fill the window (see pageCover.ts). */
export const PHOTO_COVERED_MS = PHOTO_EXIT_MS + SQUARES_END_MS;

/**
 * Opacity of square `index` of `count` as it fades in on the grid. The fade
 * comes before the flight, so its `time` runs from -PHOTO_FADE_MS to 0.
 */
export function squareFade(time: number, index: number, count: number): number {
  const delay = (index / Math.max(1, count - 1)) * FADE_STAGGER_MS;
  return Math.min(1, Math.max(0, (time + PHOTO_FADE_MS - delay) / FADE_MS));
}

const easeInOut = (x: number) => (x < 0.5 ? 2 * x ** 2 : 1 - (-2 * x + 2) ** 2 / 2);

/** How far square `index` of `count` is on its way to the sphere: 0 on the grid, 1 on the sphere. */
export function flightProgress(
  direction: 'enter' | 'exit',
  time: number,
  index: number,
  count: number,
): number {
  const delay = (index / Math.max(1, count - 1)) * STAGGER_MS;
  const flown = time - delay - (direction === 'exit' ? TURN_MS : 0);
  const progress = easeInOut(Math.min(1, Math.max(0, flown / FLY_MS)));
  return direction === 'enter' ? progress : 1 - progress;
}
