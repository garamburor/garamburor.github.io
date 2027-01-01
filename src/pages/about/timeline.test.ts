import { describe, expect, it } from 'vitest';
import { buildTrack, nearestStep, nextHold, previousHold } from './timeline';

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

  it('the Up key goes to the previous Hold, or nowhere from Step 1', () => {
    expect(previousHold(track, 3)).toBe(2);
    expect(previousHold(track, 2.2)).toBe(2);
    expect(previousHold(track, 1)).toBe(0);
    expect(previousHold(track, 0)).toBeNull();
  });

  it('the Step to show is the one whose Hold is nearest', () => {
    expect(nearestStep(track, 0)).toBe(0);
    expect(nearestStep(track, 0.49)).toBe(0);
    expect(nearestStep(track, 0.51)).toBe(1);
    expect(nearestStep(track, 2.6)).toBe(3);
    expect(nearestStep(track, 3)).toBe(3);
  });
});
