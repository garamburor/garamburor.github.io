import { describe, expect, it } from 'vitest';
import { LEGS } from './scrollTrack';
import { Scroller } from './scroller';

/** Runs until it rests; returns how long that took, in seconds. */
function settle(scroller: Scroller, frame = 16) {
  let ms = 0;
  while (scroller.mode !== 'resting' && ms < 10_000) {
    scroller.step(frame);
    ms += frame;
  }
  return ms / 1000;
}
const run = (scroller: Scroller, ms: number) => {
  for (let at = 0; at < ms; at += 16) scroller.step(16);
};

describe('the Scroller', () => {
  it('follows the scroll and stays where it is held', () => {
    const scroller = new Scroller(0);
    scroller.grab();
    scroller.scrollBy(LEGS[0]!.screens / 2);
    run(scroller, 2000);
    expect(scroller.position).toBeCloseTo(0.5);
    expect(scroller.mode).toBe('scrolling');
    scroller.scrollBy(-LEGS[0]!.screens / 4);
    run(scroller, 2000);
    expect(scroller.position).toBeCloseTo(0.25);
  });

  it('never goes past the next stop in one gesture', () => {
    const scroller = new Scroller(1);
    scroller.grab();
    scroller.scrollBy(50);
    expect(scroller.atReach(1)).toBe(true);
    scroller.release(1);
    settle(scroller);
    expect(scroller.position).toBe(2);
  });

  it('a second swipe right after the first goes one stop further', () => {
    const scroller = new Scroller(1);
    scroller.glideBy(1);
    run(scroller, 900); // most of the way
    scroller.grab();
    scroller.scrollBy(2);
    scroller.release(1);
    settle(scroller);
    expect(scroller.position).toBe(3);
  });

  it('goes on to the stop in the direction it is let go, or the nearest', () => {
    for (const [direction, stop] of [
      [1, 3],
      [-1, 2],
      [0, 2],
    ] as const) {
      const scroller = new Scroller(2);
      scroller.grab();
      scroller.scrollBy(LEGS[2]!.screens * 0.2);
      run(scroller, 500);
      scroller.release(direction);
      settle(scroller);
      expect(scroller.position).toBe(stop);
    }
  });

  it('plays a leg at its pace, and faster when hurried, at any frame rate', () => {
    const times = [8, 16, 33].map((frame) => {
      const scroller = new Scroller(0);
      scroller.glideBy(1);
      return settle(scroller, frame);
    });
    for (const time of times) {
      expect(time).toBeGreaterThan(LEGS[0]!.seconds);
      expect(time).toBeLessThan(LEGS[0]!.seconds + 0.8);
    }
    const hurried = new Scroller(0);
    hurried.glideBy(1);
    hurried.hurry(300);
    expect(settle(hurried)).toBeLessThan(times[1]!);
  });

  it('keys pressed during a glide add up, and stop at the ends', () => {
    const scroller = new Scroller(3);
    scroller.glideBy(1);
    scroller.glideBy(1);
    scroller.glideBy(1);
    settle(scroller);
    expect(scroller.position).toBe(5);
  });

  it('never overshoots', () => {
    const scroller = new Scroller(0);
    scroller.grab();
    scroller.scrollBy(LEGS[0]!.screens);
    let highest = 0;
    scroller.subscribe(() => (highest = Math.max(highest, scroller.position)));
    run(scroller, 400);
    scroller.release(1);
    settle(scroller, 40);
    expect(highest).toBe(1);
  });
});
