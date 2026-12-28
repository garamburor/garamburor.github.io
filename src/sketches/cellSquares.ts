/**
 * The squares that fill the window cell by cell and settle to a Page's
 * background: part of Work's Enter and Exit, drawn by the Sequencer, and of
 * Photo's Exit to the other Pages, drawn by pages/photo/pageCover.ts.
 */
import { cssColor, photoCells, photoSquareColor } from '../pages/photo/squareCells';
import { PALETTE, type SequencerGrid } from './sequencerGrid';
import { planSquares, squareState } from './sequencerTimeline';

const COLORS = PALETTE.map(cssColor);

/** The squares' order and colours, for one layout of the grid. */
export interface SquaresPlan {
  grid: SequencerGrid;
  /**
   * The squares' lattice: the grid's cells, plus the partial cells beyond the
   * grid's edges that cover the margin up to the window's edges.
   */
  firstRow: number;
  firstCol: number;
  rowCount: number;
  colCount: number;
  /** When each square appears, by its place in the lattice, row by row */
  appearAt: number[];
  /** The palette colour each square shows */
  color: string[];
  /** The squares that are Photo squares */
  photoSquares: Set<number>;
}

/** Picks the squares' order and colours. */
export function planCellSquares(grid: SequencerGrid, withPhotoSquares: boolean): SquaresPlan {
  const { rows, cols, squareSize, xOffset, yOffset } = grid;
  const extraCols = Math.ceil(xOffset / squareSize);
  const extraRows = Math.ceil(yOffset / squareSize);
  const rowCount = rows + 2 * extraRows;
  const colCount = cols + 2 * extraCols;

  const { appearAt, order } = planSquares(rowCount * colCount);
  const color = new Array<string>(rowCount * colCount);
  // Colours in turn, in the order the squares appear (as when pressing notes)
  order.forEach((cell, rank) => {
    color[cell] = COLORS[rank % COLORS.length]!;
  });
  const photoSquares = new Set<number>();
  if (withPhotoSquares) {
    photoCells(grid).forEach(({ row, col }, photo) => {
      const cell = (row + extraRows) * colCount + (col + extraCols);
      photoSquares.add(cell);
      color[cell] = cssColor(photoSquareColor(photo));
    });
  }
  return {
    ...{ grid, firstRow: -extraRows, firstCol: -extraCols, rowCount, colCount },
    ...{ appearAt, color, photoSquares },
  };
}

/**
 * Draws the squares as they are at time `t` (see sequencerTimeline.ts).
 * `settled` is the colour a cell of the grid ends in. `snap` moves an edge, in
 * px, to where it should be drawn.
 */
export function drawCellSquares(
  ctx: CanvasRenderingContext2D,
  plan: SquaresPlan,
  t: number,
  settled: (row: number, col: number) => string,
  snap: (edge: number) => number = (edge) => edge,
) {
  const { squareSize, xOffset, yOffset } = plan.grid;
  for (let r = 0; r < plan.rowCount; r++) {
    for (let c = 0; c < plan.colCount; c++) {
      const cell = r * plan.colCount + c;
      const state = squareState(t, plan.appearAt[cell] ?? 0, plan.photoSquares.has(cell));
      if (state === null) continue;
      const row = r + plan.firstRow;
      const col = c + plan.firstCol;
      const left = snap(xOffset + col * squareSize);
      const top = snap(yOffset + row * squareSize);
      const right = snap(xOffset + (col + 1) * squareSize);
      const bottom = snap(yOffset + (row + 1) * squareSize);
      ctx.fillStyle = state === 'palette' ? plan.color[cell]! : settled(row, col);
      ctx.fillRect(left, top, right - left, bottom - top);
    }
  }
}
