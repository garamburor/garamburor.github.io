import { describe, expect, it } from 'vitest';
import {
  LEGS,
  legAt,
  pageAt,
  pagePresence,
  stepPresence,
  stopFor,
  stopPresence,
  TRACK_END,
} from './scrollTrack';

const positions = Array.from({ length: TRACK_END * 100 + 1 }, (_, i) => i / 100);

describe('the scroll track', () => {
  it('shows each stop whole when resting on it, and no other', () => {
    for (let stop = 0; stop <= TRACK_END; stop++) {
      for (let other = 0; other <= TRACK_END; other++) {
        expect(stopPresence(stop, other)).toBe(stop === other ? 1 : 0);
      }
    }
  });

  it('never shows two stops at once', () => {
    for (const position of positions) {
      const shown = [0, 1, 2, 3, 4, 5].filter((stop) => stopPresence(position, stop) > 1e-9);
      expect(shown.length).toBeLessThanOrEqual(1);
    }
  });

  it('has the Pages in order, each from where the one before is gone', () => {
    expect([0, 0.5, 1, 2.5, 4, 4.4, 4.6, 5].map(pageAt)).toEqual([
      ...['work', 'work', 'about', 'about', 'about', 'about', 'contact', 'contact'],
    ]);
    expect(pageAt(LEGS[0]!.gone)).toBe('about');
  });

  it('keeps About whole between its Steps, while they change', () => {
    expect(pagePresence(1.4, 'about')).toBe(1);
    expect(stepPresence(1.4, 0)).toBe(0);
    expect(stepPresence(1.4, 1)).toBe(0);
    // Its first and last Step leave with the Page, not by themselves
    expect(stepPresence(0.9, 0)).toBe(1);
    expect(pagePresence(0.9, 'about')).toBeLessThan(1);
    expect(stepPresence(4.3, 3)).toBe(1);
  });

  it('measures a leg from the side it is entered', () => {
    expect([legAt(1, 1), legAt(1, -1), legAt(1.5, -1), legAt(0, -1), legAt(5, 1)]).toEqual([
      1, 0, 1, 0, 4,
    ]);
  });

  it('a Page reached without scrolling starts on its first stop', () => {
    expect(stopFor('about', 5)).toBe(1);
    expect(stopFor('about', 0)).toBe(1);
    expect(stopFor('about', 4.2)).toBe(4); // it was on its way out
    expect(stopFor('contact', 1)).toBe(5);
    expect(stopFor('photo', 1)).toBeNull();
  });
});
