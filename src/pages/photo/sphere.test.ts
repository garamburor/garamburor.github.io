import { describe, expect, it } from 'vitest';
import {
  angleBetween,
  isOneStep,
  multiply,
  photoPositions,
  photoRotations,
  rotate,
  turn,
} from './sphere';
import { SphereMotion } from './sphereMotion';

const COUNT = 15;
const degrees = (radians: number) => (radians * 180) / Math.PI;

/** Runs the motion at 60 frames a second until it stops. */
function run(motion: SphereMotion) {
  for (let i = 0; i < 1000; i++) if (!motion.step(16)) return;
  throw new Error('never stops');
}

describe('photoPositions', () => {
  const positions = photoPositions(COUNT);

  it('spreads the photos evenly over the sphere', () => {
    const nearest = positions.map((a) =>
      Math.min(...positions.filter((b) => b !== a).map((b) => degrees(angleBetween(a, b)))),
    );
    expect(positions).toHaveLength(COUNT);
    expect(Math.min(...nearest)).toBeGreaterThan(45);
    expect(Math.max(...nearest)).toBeLessThan(60);
  });

  it('has four to six photos one step from each, the next and previous included', () => {
    positions.forEach((position, i) => {
      const around = positions.filter((other) => other !== position && isOneStep(position, other));
      expect(around.length).toBeGreaterThanOrEqual(4);
      expect(around.length).toBeLessThanOrEqual(6);
      expect(around).toContain(positions[(i + 1) % COUNT]);
    });
  });

  it('puts each photo next to the one before, all the way around', () => {
    positions.forEach((position, i) => {
      expect(degrees(angleBetween(position, positions[(i + 1) % COUNT]!))).toBeLessThan(75);
    });
  });
});

describe('photoRotations', () => {
  it('brings each photo to the front, with the next one below it', () => {
    const positions = photoPositions(COUNT);
    photoRotations(positions).forEach((rotation, i) => {
      const [x, y, z] = rotate(rotation, positions[i]!);
      expect(Math.hypot(x, y)).toBeLessThan(1e-6);
      expect(z).toBeCloseTo(1);
      expect(rotate(rotation, positions[(i + 1) % COUNT]!)[1]).toBeLessThan(-0.3);
      expect(rotate(rotation, positions[(i + COUNT - 1) % COUNT]!)[1]).toBeGreaterThan(0.3);
    });
  });
});

describe('turn', () => {
  it('moves the front with the pointer', () => {
    expect(rotate(turn(0.1, 0), [0, 0, 1])[0]).toBeGreaterThan(0);
    expect(rotate(turn(0, 0.1), [0, 0, 1])[1]).toBeLessThan(0);
  });
});

describe('SphereMotion', () => {
  const scroll = (motion: SphereMotion, photos: number) => {
    motion.scrollBy(photos);
    motion.settle();
    run(motion);
  };
  const depth = (motion: SphereMotion, i: number) =>
    rotate(motion.rotation, motion.positions[i]!)[2];

  it('goes to the next photo on one notch of a mouse wheel, and back', () => {
    const motion = new SphereMotion(COUNT);
    scroll(motion, 0.83);
    expect(motion.focus).toBe(1);
    expect(depth(motion, 1)).toBeCloseTo(1);
    scroll(motion, -0.83);
    expect(motion.focus).toBe(0);
  });

  it('ignores a tiny scroll', () => {
    const motion = new SphereMotion(COUNT);
    scroll(motion, 0.05);
    expect(motion.focus).toBe(0);
  });

  it('goes around in both directions', () => {
    const motion = new SphereMotion(COUNT);
    scroll(motion, -1);
    expect(motion.focus).toBe(COUNT - 1);
    scroll(motion, 2);
    expect(motion.focus).toBe(1);
  });

  it('stays where a drag leaves it, and scrolls on from the photo nearest the front', () => {
    const motion = new SphereMotion(COUNT);
    motion.drag(2, 1);
    motion.release(0, 0);
    const { rotation, focus } = motion;
    run(motion);
    expect(motion.rotation).toEqual(rotation);
    scroll(motion, 1);
    expect(motion.focus).toBe((focus + 1) % COUNT);
    expect(depth(motion, motion.focus)).toBeCloseTo(1);
  });

  it('turns on its own on more than one axis, until it is held', () => {
    const motion = new SphereMotion(COUNT);
    const start = motion.rotation;
    for (let i = 0; i < 600; i++) expect(motion.step(16)).toBe(true);
    const [x, y, z, w] = start;
    const turned = multiply(motion.rotation, [-x, -y, -z, w]);
    expect(turned.slice(0, 3).filter((axis) => Math.abs(axis) > 0.05).length).toBeGreaterThan(1);
    motion.hold();
    expect(motion.step(16)).toBe(false);
  });

  it('scrolls on from the photo nearest the front after turning on its own', () => {
    const motion = new SphereMotion(COUNT);
    for (let i = 0; i < 600; i++) motion.step(16);
    const { focus } = motion;
    scroll(motion, 1);
    expect(motion.focus).toBe((focus + 1) % COUNT);
  });

  it('glides on after a drag, then stops', () => {
    const motion = new SphereMotion(COUNT);
    motion.drag(0.1, 0);
    motion.release(0.002, 0);
    const before = motion.rotation;
    run(motion);
    expect(motion.rotation).not.toEqual(before);
  });
});
