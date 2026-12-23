import { describe, expect, it } from 'vitest';
import { charFor, colorFor, noise } from './portraitText';

/** Noise of 0.5 leaves the brightness as it is. */
const STILL = 0.5;

describe('charFor', () => {
  it('goes from the lightest character to the densest as the photo darkens', () => {
    const greys = [250, 220, 190, 160, 130, 100, 70, 40, 10];
    expect(greys.map((grey) => charFor(grey, STILL)).join('')).toBe('.:-=+*#%@');
  });

  it('is a space beyond either end', () => {
    expect(charFor(0, STILL)).toBe(' ');
    expect(charFor(10, 0)).toBe(' ');
    expect(charFor(255, 1)).toBe(' ');
  });

  it('moves with the noise', () => {
    expect(charFor(130, 0)).toBe('*');
    expect(charFor(130, 1)).toBe('=');
  });
});

describe('colorFor', () => {
  it('mixes from dark to light, reaching light before white', () => {
    expect(colorFor(0)).toBe('rgb(6 41 118)');
    expect(colorFor(160)).toBe('rgb(204 211 226)');
    expect(colorFor(255)).toBe('rgb(204 211 226)');
  });
});

describe('noise', () => {
  it('stays between 0 and 1 and changes gradually', () => {
    for (let x = 0; x < 200; x += 0.1) {
      expect(noise(x)).toBeGreaterThanOrEqual(0);
      expect(noise(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(noise(x + 0.001) - noise(x))).toBeLessThan(0.01);
    }
  });
});
