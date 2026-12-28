import { describe, expect, it } from 'vitest';
import { randomSequence } from './randomSequence';

const LANDSCAPE = { cols: 32, rows: 20 };
const PORTRAIT = { cols: 16, rows: 34 };

describe('Random sequence', () => {
  it('is sparse: 5 notes in landscape, 3 in portrait', () => {
    expect(randomSequence(LANDSCAPE, () => true)).toHaveLength(5);
    expect(randomSequence(PORTRAIT, () => true)).toHaveLength(3);
  });

  it('plays one note at a time, on half beats, near the middle row', () => {
    for (let i = 0; i < 200; i++) {
      const notes = randomSequence(PORTRAIT, () => true);
      expect(new Set(notes.map(({ col }) => col)).size).toBe(notes.length);
      for (const { row, col } of notes) {
        expect(col % 4).toBe(0);
        expect(row).toBeGreaterThanOrEqual(9);
        expect(row).toBeLessThan(25);
      }
    }
  });

  it('only uses free cells, and leaves out steps without any', () => {
    const free = (row: number, col: number) => row === 11 && col >= 24;
    expect(randomSequence(LANDSCAPE, free)).toEqual([
      { row: 11, col: 24 },
      { row: 11, col: 28 },
    ]);
    expect(randomSequence(LANDSCAPE, () => false)).toEqual([]);
  });
});
