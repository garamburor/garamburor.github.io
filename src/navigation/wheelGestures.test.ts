import { describe, expect, it } from 'vitest';
import { wheelGestures } from './wheelGestures';

/** Feeds one event every `every` ms and returns the indexes that begin a gesture. */
const beginnings = (deltas: number[], every = 16) => {
  const begins = wheelGestures();
  return deltas.flatMap((delta, i) => (begins(i * every, delta) ? [i] : []));
};

const swipe = [1, 4, 12, 30, 48, 60, 55, 44, 35, 27, 20, 15, 11, 8, 6, 4, 3, 2, 1, 1];

describe('wheel gestures', () => {
  it('counts a swipe and its glide as one', () => {
    expect(beginnings(swipe)).toEqual([0]);
  });

  it('counts a second swipe during the glide of the first', () => {
    expect(beginnings([...swipe, ...swipe])).toEqual([0, swipe.length + 3]);
  });

  it('does not take events merged by a busy browser for a new swipe', () => {
    const begins = wheelGestures();
    swipe.slice(0, 14).forEach((delta, i) => begins(i * 16, delta));
    // Six events of 6 px in one, after 96 ms
    expect(begins(13 * 16 + 96, 36)).toBe(false);
  });

  it('counts mouse wheel notches apart when slow, together when fast', () => {
    expect(beginnings([100, 100, 100], 300)).toEqual([0, 1, 2]);
    expect(beginnings([100, 100, 100], 60)).toEqual([0]);
  });
});
