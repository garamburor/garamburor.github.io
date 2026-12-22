/**
 * How many columns to the right (or left, if negative) of the visible place
 * column `index` is, when the endless row of `count` columns is scrolled to
 * `position`. Each column takes the nearest of its repeated places.
 */
export function columnOffset(index: number, position: number, count: number): number {
  const behind = position - index + count / 2;
  return count / 2 - (((behind % count) + count) % count);
}
