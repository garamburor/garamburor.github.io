/**
 * The Photo squares: one square of the Sequencer's grid for each photo of the
 * Photo sphere. Going from Work to Photo they are the last squares left of
 * Work's Exit, and fly to the photos' places on the sphere; going back they fly
 * to the grid and are the first squares of Work's Enter. From and to any other
 * Page they fly the same way, but Photo draws the rest of the Enter or Exit.
 *
 * Both Pages, and PhotoSquares.tsx in between, get the cells and colours from
 * here, so the squares are in the same place whichever of them draws them.
 */
import { content } from '../../content';
import type { PageId } from '../../pages';
import { PALETTE, windowGrid, type Rgb } from '../../sketches/sequencerGrid';

export interface Cell {
  row: number;
  col: number;
}

/** The Sequencer's colours, without the one that is also Photo's background. */
const COLORS = PALETTE.slice(1);

export const photoSquareColor = (photo: number): Rgb => COLORS[photo % COLORS.length]!;
export const cssColor = (rgb: Rgb) => `rgb(${rgb.join(' ')})`;

/** Whether a Navigation is one where Work and Photo hand the Photo squares over to each other. */
export const usesPhotoSquares = (from: PageId | null, to: PageId) =>
  (from === 'work' && to === 'photo') || (from === 'photo' && to === 'work');

/** Picks `count` random cells of a grid, spread out so that they don't clump together. */
export function pickCells(
  rows: number,
  cols: number,
  count: number,
  random: () => number = Math.random,
): Cell[] {
  const all = Array.from({ length: rows * cols }, (_, i) => ({
    cell: { row: Math.floor(i / cols), col: i % cols },
    rank: random(),
  }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ cell }) => cell);
  // Take every cell that is far enough from those taken; if too few are, ask for less
  for (let apart = Math.sqrt((rows * cols) / count); apart > 1; apart *= 0.9) {
    const picked: Cell[] = [];
    for (const cell of all) {
      if (picked.every((p) => Math.hypot(p.row - cell.row, p.col - cell.col) >= apart)) {
        picked.push(cell);
        if (picked.length === count) return picked;
      }
    }
  }
  return all.slice(0, count);
}

let picked: { rows: number; cols: number; cells: Cell[] } | null = null;

/** The cell of each photo's square. They stay the same for as long as the grid does. */
export function photoCells({ rows, cols }: { rows: number; cols: number }): Cell[] {
  if (picked?.rows !== rows || picked.cols !== cols) {
    picked = { rows, cols, cells: pickCells(rows, cols, content.photo.photos.length) };
  }
  return picked.cells;
}

/** Where each photo's square is in the window now, in px. */
export function photoSquareRects() {
  const grid = windowGrid();
  const { squareSize: size, xOffset, yOffset } = grid;
  return photoCells(grid).map(({ row, col }) => ({
    left: xOffset + col * size,
    top: yOffset + row * size,
    size,
  }));
}
