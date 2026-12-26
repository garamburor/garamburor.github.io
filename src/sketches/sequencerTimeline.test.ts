import { describe, expect, it } from 'vitest';
import {
  CANVAS_ENTER_MS,
  LINES_END_MS,
  LINES_START_MS,
  SQUARE_HOLD_MS,
  SQUARES_MS,
  lineProgress,
  planSquares,
  squareState,
} from './sequencerTimeline';

describe('Sequencer Enter timeline', () => {
  it('gives every cell its own moment, spread evenly over the squares phase', () => {
    const { appearAt, order } = planSquares(100);
    expect(new Set(order).size).toBe(100);
    const times = [...appearAt].sort((a, b) => a - b);
    expect(times[0]).toBe(0);
    expect(times[99]).toBe(SQUARES_MS);
    // Even spacing: one square every SQUARES_MS / 99 ms
    times.forEach((t, i) => expect(t).toBeCloseTo((i / 99) * SQUARES_MS));
    // The order follows the times
    expect(appearAt[order[0]!]).toBe(0);
  });

  it('shows a square only once it appears, then switches it to the background at once', () => {
    expect(squareState(99, 100)).toBeNull();
    expect(squareState(100, 100)).toBe('palette');
    expect(squareState(100 + SQUARE_HOLD_MS - 1, 100)).toBe('palette');
    expect(squareState(100 + SQUARE_HOLD_MS, 100)).toBe('settled');
  });

  it('keeps a Photo square from the start until it settles', () => {
    expect(squareState(-1, 100, true)).toBe('palette');
    expect(squareState(100 + SQUARE_HOLD_MS, 100, true)).toBe('settled');
  });

  it('draws the line at the top right corner first and every line by the end', () => {
    const t = LINES_START_MS + 100;
    expect(lineProgress(t, 0, 32)).toBeGreaterThan(0);
    expect(lineProgress(t, 32, 32)).toBe(0);
    expect(lineProgress(LINES_END_MS, 32, 32)).toBe(1);
    expect(lineProgress(LINES_END_MS, 0, 32)).toBe(1);
  });

  it('has every square settled and every line drawn by the end', () => {
    expect(squareState(CANVAS_ENTER_MS, SQUARES_MS)).toBe('settled');
    expect(lineProgress(CANVAS_ENTER_MS, 32, 32)).toBe(1);
  });
});
