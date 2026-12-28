/**
 * Where the icons of a folder go. Each has a place in the grid by its order,
 * until it is dragged somewhere else.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Grid {
  columns: number;
  /** Size of a cell, in px */
  width: number;
  height: number;
}

export type Arrow = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';

export const gridOf = (space: number, width: number, height: number): Grid => ({
  columns: Math.max(1, Math.floor(space / width)),
  width,
  height,
});

/** The top left corner of a cell, counting along the rows. */
export const cellAt = (index: number, { columns, width, height }: Grid): Point => ({
  x: (index % columns) * width,
  y: Math.floor(index / columns) * height,
});

/** The cell nearest to a point: its place in the order, at most `count` - 1. */
export function indexAt({ x, y }: Point, grid: Grid, count: number): number {
  const column = Math.min(grid.columns - 1, Math.max(0, Math.round(x / grid.width)));
  const row = Math.max(0, Math.round(y / grid.height));
  return Math.min(count - 1, row * grid.columns + column);
}

/** Every icon's place: where it was dragged to, or its cell. */
export const placeIcons = (order: string[], dragged: Record<string, Point>, grid: Grid) =>
  new Map(order.map((id, i) => [id, dragged[id] ?? cellAt(i, grid)]));

/**
 * "Clean Up": moves each icon to the nearest cell that is still free. Those
 * nearest to a cell choose first, so the ones already in place stay there.
 */
export function cleanUp(places: Map<string, Point>, grid: Grid): Record<string, Point> {
  const lowest = Math.max(0, ...[...places.values()].map(({ y }) => y));
  // One more row than needed for all of them, below the lowest
  const rows = Math.ceil(lowest / grid.height) + Math.ceil(places.size / grid.columns) + 1;
  const free = Array.from({ length: rows * grid.columns }, (_, i) => cellAt(i, grid));
  const tidy: Record<string, Point> = {};
  const offGrid = ({ x, y }: Point) =>
    Math.hypot(
      x - Math.round(x / grid.width) * grid.width,
      y - Math.round(y / grid.height) * grid.height,
    );
  const nearestFirst = [...places].sort(([, a], [, b]) => offGrid(a) - offGrid(b));
  for (const [id, { x, y }] of nearestFirst) {
    const distance = (cell: Point) => Math.hypot(cell.x - x, cell.y - y);
    const nearest = free.reduce((best, cell) => (distance(cell) < distance(best) ? cell : best));
    free.splice(free.indexOf(nearest), 1);
    tidy[id] = nearest;
  }
  return tidy;
}

/** Moves an icon to another place in the order; the others make room. */
export function reorder(order: string[], id: string, index: number): string[] {
  const others = order.filter((other) => other !== id);
  return [...others.slice(0, index), id, ...others.slice(index)];
}

/** The icon an arrow key goes to: the nearest in that direction, or the same one. */
export function neighbour(places: Map<string, Point>, from: string, arrow: Arrow): string {
  const start = places.get(from);
  if (!start) return from;
  const sideways = arrow === 'ArrowLeft' || arrow === 'ArrowRight';
  const sign = arrow === 'ArrowLeft' || arrow === 'ArrowUp' ? -1 : 1;
  let nearest = from;
  let shortest = Infinity;
  for (const [id, { x, y }] of places) {
    const dx = x - start.x;
    const dy = y - start.y;
    const ahead = sign * (sideways ? dx : dy);
    const aside = Math.abs(sideways ? dy : dx);
    // Only those more ahead than aside, so that right never means down
    if (id === from || ahead <= 0 || aside > ahead) continue;
    if (ahead + 2 * aside < shortest) {
      shortest = ahead + 2 * aside;
      nearest = id;
    }
  }
  return nearest;
}
