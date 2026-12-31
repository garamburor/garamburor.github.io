import { describe, expect, it } from 'vitest';
import { firstRect, keepInView, photoRect, resizeRect } from './windowRect';

const view = { width: 1512, height: 860 };
const rect = { left: 400, top: 200, width: 700, height: 500 };

describe('Finder window', () => {
  it('opens inside the browser window', () => {
    for (const size of [view, { width: 700, height: 520 }, { width: 3000, height: 1200 }]) {
      const { left, top, width, height } = firstRect(size);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(left + width).toBeLessThanOrEqual(size.width);
      expect(top + height).toBeLessThanOrEqual(size.height);
    }
  });

  it('keeps its title bar within reach', () => {
    const away = keepInView({ ...rect, left: 5000, top: -80 }, view);
    expect(away.left).toBe(1392);
    expect(away.top).toBe(0);
    expect(keepInView({ ...rect, left: -5000 }, view).left).toBe(-580);
  });

  it('resizes from any edge, with the opposite one still', () => {
    expect(resizeRect(rect, 'se', 50, 60, view)).toEqual({ ...rect, width: 750, height: 560 });
    expect(resizeRect(rect, 'nw', 50, 60, view)).toEqual({
      left: 450,
      top: 260,
      width: 650,
      height: 440,
    });
  });

  it('stops at its smallest size and at the browser window', () => {
    const small = resizeRect(rect, 'w', 2000, 0, view);
    expect(small.width).toBe(300);
    expect(small.left + small.width).toBe(1100);
    expect(resizeRect(rect, 'e', 5000, 0, view).width).toBe(1112);
  });

  it('fits a photo in 85% of the browser window, bar included', () => {
    const wide = photoRect(3, view);
    expect(wide.width).toBeCloseTo(1512 * 0.85);
    expect(wide.height - 44).toBeCloseTo(wide.width / 3);
    const tall = photoRect(0.75, view);
    expect(tall.height).toBeCloseTo(860 * 0.85);
    expect(tall.width / (tall.height - 44)).toBeCloseTo(0.75);
  });
});
