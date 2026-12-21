/**
 * Timing of the Sequencer's part of Work's Enter, as pure functions of the
 * time `t` (ms since the Enter started). The Exit plays the same timeline
 * backwards, from `CANVAS_ENTER_MS` down to 0.
 *
 * 1. Squares pop into the cells one at a time, in a random order, spread
 *    evenly over `SQUARES_MS`, each in the next colour of the palette.
 * 2. Each square holds its colour for `SQUARE_HOLD_MS`, then fades to its
 *    settled colour (the Work background) over `SQUARE_FADE_MS`.
 * 3. Meanwhile the white grid lines draw themselves from the top right
 *    corner: horizontal lines grow right to left, vertical lines top to
 *    bottom, each starting later the further it is from that corner.
 * 4. When the grid is drawn, the margin around it fades to the Work
 *    background.
 */

export const SQUARES_MS = 650;
export const SQUARE_HOLD_MS = 120;
export const SQUARE_FADE_MS = 220;
export const LINES_START_MS = 150;
export const LINES_MS = 900;
/** How long one line takes to draw; the rest of `LINES_MS` staggers them. */
export const LINE_MS = 450;
export const MARGIN_MS = 250;

export const LINES_END_MS = LINES_START_MS + LINES_MS;
export const CANVAS_ENTER_MS = Math.max(
  LINES_END_MS + MARGIN_MS,
  SQUARES_MS + SQUARE_HOLD_MS + SQUARE_FADE_MS,
);

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

/**
 * When each cell's square appears, indexed by `row * cols + col`, plus the
 * order they appear in (used to hand out the palette colours in turn).
 */
export function planSquares(count: number, random: () => number = Math.random) {
  const order = Array.from({ length: count }, (_, i) => i);
  // Fisher-Yates shuffle
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const appearAt = new Array<number>(count);
  order.forEach((cell, rank) => {
    appearAt[cell] = count > 1 ? (rank / (count - 1)) * SQUARES_MS : 0;
  });
  return { appearAt, order };
}

/**
 * A square's state at time `t`: null before it appears, otherwise how far it
 * has faded from its palette colour (0) to its settled colour (1).
 */
export function squareFade(t: number, appearAt: number): number | null {
  if (t < appearAt) return null;
  return clamp01((t - appearAt - SQUARE_HOLD_MS) / SQUARE_FADE_MS);
}

/**
 * How much of a grid line is drawn at time `t` (0 to 1). `distance` is how
 * many lines away from the top right corner it is (the top line and the
 * right line are 0); `maxDistance` is the largest of these.
 */
export function lineProgress(t: number, distance: number, maxDistance: number): number {
  const delay = maxDistance > 0 ? (distance / maxDistance) * (LINES_MS - LINE_MS) : 0;
  return easeInOut(clamp01((t - LINES_START_MS - delay) / LINE_MS));
}

/** Opacity of the Work background in the margin around the grid at time `t`. */
export function marginOpacity(t: number): number {
  return clamp01((t - LINES_END_MS) / MARGIN_MS);
}
