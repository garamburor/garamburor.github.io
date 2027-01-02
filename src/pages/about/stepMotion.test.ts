import { describe, expect, it } from 'vitest';
import { lineConceal, lineReveal, rowConceal, rowReveal } from './stepMotion';

const ROWS = 6;
const rows = Array.from({ length: ROWS }, (_, i) => i);

describe("About's table", () => {
  it('is hidden at the start of the Reveal and in place at its end', () => {
    for (const i of rows) {
      expect(rowReveal(0, i, ROWS).opacity).toBe(0);
      expect(rowReveal(1, i, ROWS)).toEqual({ opacity: 1, y: 0 });
      expect(lineReveal(1, i, ROWS)).toEqual({ opacity: 1, y: 0, drawn: 1 });
    }
  });

  it('is in place at the start of the Conceal and hidden at its end', () => {
    for (const i of rows) {
      expect(rowConceal(0, i, ROWS).opacity).toBe(1);
      expect(rowConceal(0, i, ROWS).y).toBeCloseTo(0);
      expect(lineConceal(0, i, ROWS).drawn).toBe(1);
      expect(rowConceal(1, i, ROWS).opacity).toBe(0);
      expect(lineConceal(1, i, ROWS)).toMatchObject({ opacity: 0, drawn: 0 });
    }
  });

  it('clears every line before the first row moves', () => {
    const at = 1 / 3;
    for (const i of rows) {
      expect(lineConceal(at, i, ROWS).drawn).toBeCloseTo(0);
      expect(rowConceal(at, i, ROWS).opacity).toBe(1);
    }
  });

  it('reveals and conceals the top row first', () => {
    expect(rowReveal(0.4, 0, ROWS).opacity).toBeGreaterThan(rowReveal(0.4, 5, ROWS).opacity);
    expect(rowConceal(0.7, 0, ROWS).opacity).toBeLessThan(rowConceal(0.7, 5, ROWS).opacity);
  });
});
