/**
 * The Sequencer's grid and colours, for everything that has to line up with
 * them: the Sequencer itself and the Photo squares (pages/photo/photoSquares.ts).
 */

export type Rgb = readonly [number, number, number];

/** The colours of the squares, in the order they take turns. */
export const PALETTE: readonly Rgb[] = [
  [254, 250, 235], // stroke colour
  [246, 192, 106], // warm gold
  [6, 41, 118], // rich blue
  [244, 122, 96], // soft coral
  [92, 64, 107], // deep purple
];

export interface SequencerGrid {
  cols: number;
  rows: number;
  /** Side of a square, in px */
  squareSize: number;
  /** Where the grid starts in the window, in px */
  xOffset: number;
  yOffset: number;
}

/** The grid that fills a window: 32 steps in landscape, 16 in portrait. */
export function gridFor(width: number, height: number, portrait: boolean): SequencerGrid {
  const cols = portrait ? 16 : 32;
  const squareSize = (width * 0.98) / cols;
  const rows = Math.floor((height * 0.98) / squareSize);
  return {
    cols,
    rows,
    squareSize,
    xOffset: (width - cols * squareSize) * 0.5,
    yOffset: (height - rows * squareSize) * 0.5,
  };
}

/** The grid for the window as it is now. */
export const windowGrid = () =>
  gridFor(
    window.innerWidth,
    window.innerHeight,
    window.matchMedia('(orientation: portrait)').matches,
  );
