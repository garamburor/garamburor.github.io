import { describe, expect, it } from 'vitest';
import { buildTrack, isVisible, nextHold, stepSpan } from './timeline';

describe('About scroll track', () => {
  const track = buildTrack(4);

  it('places the four Steps back to back', () => {
    expect(track.steps).toEqual([
      { revealStart: 0, holdStart: 0, concealStart: 0, end: 0.5 },
      { revealStart: 0.5, holdStart: 1, concealStart: 1, end: 1.5 },
      { revealStart: 1.5, holdStart: 2, concealStart: 2, end: 2.5 },
      { revealStart: 2.5, holdStart: 3, concealStart: 3, end: 3 },
    ]);
    expect(track.length).toBe(3);
  });

  it('the Scroll cue goes to the next Hold, or nowhere from the Portrait', () => {
    expect(nextHold(track, 0)).toBe(1);
    expect(nextHold(track, 0.3)).toBe(1); // mid-Conceal of Step 1
    expect(nextHold(track, 1)).toBe(2); // already at Step 2's Hold
    expect(nextHold(track, 2.2)).toBe(3); // Step 3's Conceal → the bottom
    expect(nextHold(track, 3)).toBeNull();
  });

  it('a fully concealed Step is not visible', () => {
    const first = stepSpan(track, 0);
    const second = stepSpan(track, 1);
    const last = stepSpan(track, 3);
    expect(isVisible(first, 0, true, false)).toBe(true);
    expect(isVisible(first, 0.5, true, false)).toBe(false);
    expect(isVisible(second, 0.5, false, false)).toBe(false);
    expect(isVisible(second, 0.6, false, false)).toBe(true);
    expect(isVisible(last, 2.5, false, true)).toBe(false);
    expect(isVisible(last, 3, false, true)).toBe(true);
  });
});
