import { describe, expect, it } from 'vitest';
import {
  flightProgress,
  PHOTO_ENTER_MS,
  PHOTO_EXIT_MS,
  PHOTO_FADE_MS,
  squareFade,
} from './photoFlight';
import { pickCells, usesPhotoSquares } from './squareCells';

describe('pickCells', () => {
  // The grids of the two reference screens, and a very low window
  it.each([
    [18, 32],
    [32, 16],
    [2, 32],
  ])('picks 15 different cells of a %i x %i grid', (rows, cols) => {
    for (let round = 0; round < 20; round++) {
      const cells = pickCells(rows, cols, 15);
      expect(new Set(cells.map(({ row, col }) => row * cols + col)).size).toBe(15);
      for (const { row, col } of cells) {
        expect(row).toBeLessThan(rows);
        expect(col).toBeLessThan(cols);
      }
    }
  });
});

describe('flightProgress', () => {
  it('takes every square from the grid to the sphere on the Enter, and back on the Exit', () => {
    for (let i = 0; i < 15; i++) {
      expect(flightProgress('enter', 0, i, 15)).toBe(0);
      expect(flightProgress('enter', PHOTO_ENTER_MS, i, 15)).toBe(1);
      expect(flightProgress('exit', 0, i, 15)).toBe(1);
      expect(flightProgress('exit', PHOTO_EXIT_MS, i, 15)).toBe(0);
    }
  });
});

describe('squareFade', () => {
  it('fades every square in before the flight starts', () => {
    for (let i = 0; i < 15; i++) {
      expect(squareFade(-PHOTO_FADE_MS, i, 15)).toBe(0);
      expect(flightProgress('enter', -PHOTO_FADE_MS, i, 15)).toBe(0);
      expect(squareFade(0, i, 15)).toBe(1);
    }
  });
});

it('only hands the Photo squares over between Work and Photo', () => {
  expect(usesPhotoSquares('work', 'photo')).toBe(true);
  expect(usesPhotoSquares('photo', 'work')).toBe(true);
  expect(usesPhotoSquares('about', 'photo')).toBe(false);
  expect(usesPhotoSquares(null, 'photo')).toBe(false);
});
