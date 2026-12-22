import { describe, expect, it } from 'vitest';
import { columnOffset } from './columnOffset';

describe('columnOffset', () => {
  it('shows the column the row is scrolled to, in both directions and every lap', () => {
    for (const position of [0, 2, 4, -2]) expect(columnOffset(0, position, 2)).toBeCloseTo(0);
    for (const position of [1, 3, -1]) expect(columnOffset(1, position, 2)).toBeCloseTo(0);
  });

  it('brings the other column in from the side being scrolled to', () => {
    expect(columnOffset(1, 0.1, 2)).toBeCloseTo(0.9);
    expect(columnOffset(1, -0.1, 2)).toBeCloseTo(-0.9);
  });

  it('loops with three columns', () => {
    expect(columnOffset(2, 0, 3)).toBeCloseTo(-1);
    expect(columnOffset(1, 0, 3)).toBeCloseTo(1);
    expect(columnOffset(0, 2, 3)).toBeCloseTo(1);
  });
});
