import { describe, expect, it } from 'vitest';
import { createScope, findPeriod } from './scope';

const RATE = 48000;
const LENGTH = 16384;

/** What `readOutput` gives `frame` frames (30 a second) into a sound. */
const listen = (sound: (seconds: number) => number, frame: number) =>
  Float32Array.from({ length: LENGTH }, (_, i) => sound((frame * 1600 + i) / RATE));
const tone = (hz: number, height: number) => (seconds: number) =>
  height * Math.sin(2 * Math.PI * hz * seconds);

const trace = (scope: ReturnType<typeof createScope>) =>
  Array.from({ length: 61 }, (_, i) => scope.at(i / 60, 0));
/** How often the trace goes through its middle. */
const crossings = (points: number[]) =>
  points.filter((y, i) => i > 0 && y >= 0 !== points[i - 1]! >= 0).length;

function play(sound: (seconds: number) => number, frames = 20) {
  const scope = createScope();
  for (let frame = 0; frame < frames; frame++) scope.update(listen(sound, frame), RATE);
  return scope;
}

describe('findPeriod', () => {
  it('finds the period of a tone, not a multiple of it', () => {
    const samples = listen(tone(1000, 0.5), 0).subarray(0, 1024);
    expect(findPeriod(samples, 2, 300)?.period).toBeCloseTo(48, 0);
  });

  it('finds none in silence', () => {
    expect(findPeriod(new Float32Array(1024), 2, 100)).toBeNull();
  });
});

describe('createScope', () => {
  it('shows a few waves of any pitch, more of high ones', () => {
    const waves = [18, 65, 262, 1047, 5000].map((hz) => crossings(trace(play(tone(hz, 0.3)))));
    for (const count of waves) {
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(8);
    }
    expect(waves[3]).toBeGreaterThan(waves[1]!);
  });

  it('fills the circle whether the sound is loud or quiet, without leaving it', () => {
    for (const height of [0.01, 0.9]) {
      const highest = Math.max(...trace(play(tone(220, height))).map(Math.abs));
      expect(highest).toBeGreaterThan(0.85);
      expect(highest).toBeLessThanOrEqual(1);
    }
  });

  it('keeps a steady sound still', () => {
    const scope = play(tone(233, 0.3), 30);
    const before = trace(scope);
    scope.update(listen(tone(233, 0.3), 30), RATE);
    trace(scope).forEach((y, i) => expect(Math.abs(y - before[i]!)).toBeLessThan(0.1));
  });

  it('goes back to the sines when the sound stops', () => {
    const scope = play(tone(220, 0.3));
    expect(scope.mix).toBe(1);
    for (let frame = 0; frame < 20; frame++) scope.update(new Float32Array(LENGTH), RATE);
    expect(scope.mix).toBe(0);
    scope.update(null, 0);
    expect(scope.mix).toBe(0);
  });
});
