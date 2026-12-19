import { describe, expect, it } from 'vitest';
import { buildTrack, isVisible, nextHold, stepSpan } from './timeline';

describe('About scroll track', () => {
  const track = buildTrack(4);

  it('places the four Steps back to back', () => {
    expect(track.steps).toEqual([
      { revealStart: 0, holdStart: 0, concealStart: 1, end: 1.5 },
      { revealStart: 1.5, holdStart: 2, concealStart: 3, end: 3.5 },
      { revealStart: 3.5, holdStart: 4, concealStart: 5, end: 5.5 },
      { revealStart: 5.5, holdStart: 6, concealStart: 6, end: 6 },
    ]);
    expect(track.length).toBe(6);
  });

  it('the Scroll cue goes to the next Hold, or nowhere from the Portrait', () => {
    expect(nextHold(track, 0)).toBe(2);
    expect(nextHold(track, 1.2)).toBe(2); // mid-Conceal of Step 1
    expect(nextHold(track, 2)).toBe(4); // already at Step 2's Hold
    expect(nextHold(track, 4.5)).toBe(6); // Step 3 → the bottom
    expect(nextHold(track, 6)).toBeNull();
  });

  it('a fully concealed Step is not visible', () => {
    const first = stepSpan(track, 0);
    const second = stepSpan(track, 1);
    const last = stepSpan(track, 3);
    expect(isVisible(first, 0, true, false)).toBe(true);
    expect(isVisible(first, 1.5, true, false)).toBe(false);
    expect(isVisible(second, 1.5, false, false)).toBe(false);
    expect(isVisible(second, 1.6, false, false)).toBe(true);
    expect(isVisible(last, 5.5, false, true)).toBe(false);
    expect(isVisible(last, 6, false, true)).toBe(true);
  });
});
