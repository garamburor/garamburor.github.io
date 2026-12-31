import { describe, expect, it } from 'vitest';
import { cleanUp, gridOf, indexAt, neighbour, placeIcons, reorder } from './iconGrid';

const grid = gridOf(320, 100, 90); // 3 columns
const order = ['a', 'b', 'c', 'd', 'e'];

describe('icon grid', () => {
  it('fills the rows in order, and keeps dragged icons where they are', () => {
    const places = placeIcons(order, { b: { x: 37, y: 200 } }, grid);
    expect(places.get('c')).toEqual({ x: 200, y: 0 });
    expect(places.get('d')).toEqual({ x: 0, y: 90 });
    expect(places.get('b')).toEqual({ x: 37, y: 200 });
  });

  it('always has a column, however narrow', () => {
    expect(gridOf(20, 100, 90).columns).toBe(1);
  });

  it('cleans up to the nearest free cells, one icon in each', () => {
    const places = placeIcons(order, { b: { x: 4, y: 8 }, e: { x: 190, y: 260 } }, grid);
    const tidy = cleanUp(places, grid);
    expect(tidy.a).toEqual({ x: 0, y: 0 });
    expect(tidy.b).toEqual({ x: 100, y: 0 }); // the first cell is taken
    expect(tidy.e).toEqual({ x: 200, y: 270 });
    expect(new Set(Object.values(tidy).map(({ x, y }) => `${x},${y}`)).size).toBe(5);
  });

  it('reorders to the cell an icon is dropped on', () => {
    const index = indexAt({ x: 210, y: 12 }, grid, order.length);
    expect(reorder(order, 'a', index)).toEqual(['b', 'c', 'a', 'd', 'e']);
    expect(indexAt({ x: 290, y: 900 }, grid, order.length)).toBe(4);
  });

  it('goes to the neighbour in the direction of an arrow', () => {
    const places = placeIcons(order, {}, grid);
    expect(neighbour(places, 'a', 'ArrowRight')).toBe('b');
    expect(neighbour(places, 'b', 'ArrowDown')).toBe('e');
    expect(neighbour(places, 'c', 'ArrowRight')).toBe('c');
    expect(neighbour(places, 'd', 'ArrowUp')).toBe('a');
  });
});
