import { describe, expect, it } from 'vitest';
import { buildTrack, isVisible, nextHold, stepSpan } from './timeline';

describe('About scroll track', () => {
  const track = buildTrack(4);

  it('places the four Steps back to back', () => {
    expect(track.steps).toEqual([
      { revealStart: 0, holdStart: 0, concealStart: 0.25, end: 0.75 },
      { revealStart: 0.75, holdStart: 1.25, concealStart: 1.5, end: 2 },
      { revealStart: 2, holdStart: 2.5, concealStart: 2.75, end: 3.25 },
      { revealStart: 3.25, holdStart: 3.75, concealStart: 3.75, end: 3.75 },
    ]);
    expect(track.length).toBe(3.75);
  });

  it('the Scroll cue goes to the next Hold, or nowhere from the Portrait', () => {
    expect(nextHold(track, 0)).toBe(1.25);
    expect(nextHold(track, 0.5)).toBe(1.25); // mid-Conceal of Step 1
    expect(nextHold(track, 1.25)).toBe(2.5); // already at Step 2's Hold
    expect(nextHold(track, 3)).toBe(3.75); // Step 3 → the bottom
    expect(nextHold(track, 3.75)).toBeNull();
  });

  it('a fully concealed Step is not visible', () => {
    const first = stepSpan(track, 0);
    const second = stepSpan(track, 1);
    const last = stepSpan(track, 3);
    expect(isVisible(first, 0, true, false)).toBe(true);
    expect(isVisible(first, 0.75, true, false)).toBe(false);
    expect(isVisible(second, 0.75, false, false)).toBe(false);
    expect(isVisible(second, 0.8, false, false)).toBe(true);
    expect(isVisible(last, 3.25, false, true)).toBe(false);
    expect(isVisible(last, 3.75, false, true)).toBe(true);
  });
});
