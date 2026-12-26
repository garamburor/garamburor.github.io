/**
 * The geometry of the Photo sphere: where each photo sits, in which order they
 * are visited, and how the sphere is turned to bring one to the front.
 *
 * Seen by the visitor: x points right, y up and z out of the screen. The sphere
 * has a radius of 1. A rotation is a unit quaternion [x, y, z, w].
 */
export type Vec = readonly [number, number, number];
export type Quat = readonly [number, number, number, number];

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec): Vec => times(a, 1 / (Math.hypot(...a) || 1));
/** Angle between two points of the sphere, seen from its centre. */
export const angleBetween = (a: Vec, b: Vec) => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));

/**
 * Whether two photos are next to each other on the sphere. Each has four to six
 * around it, within 65 degrees, and the next ones start at 75.
 */
export const isOneStep = (a: Vec, b: Vec) => angleBetween(a, b) < (70 * Math.PI) / 180;

/** The direction to leave `from` in to reach `to` along the surface. */
const heading = (from: Vec, to: Vec) => unit(minus(to, times(from, dot(from, to))));

export const IDENTITY: Quat = [0, 0, 0, 1];

/** The rotation that does `b` first, then `a`. */
export function multiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  const q = [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ] as const;
  // Keep its length at 1, or thousands of small turns would add up to an error
  const k = 1 / Math.hypot(...q);
  return [q[0] * k, q[1] * k, q[2] * k, q[3] * k];
}

/** A turn around the axes of the screen, in radians. `roll` turns it like a wheel, anticlockwise. */
export function turn(right: number, down: number, roll = 0): Quat {
  const angle = Math.hypot(right, down, roll);
  if (angle === 0) return IDENTITY;
  const k = Math.sin(angle / 2) / angle;
  return [down * k, right * k, roll * k, Math.cos(angle / 2)];
}

export function rotate(q: Quat, v: Vec): Vec {
  const axis: Vec = [q[0], q[1], q[2]];
  const t = times(cross(axis, v), 2);
  const u = cross(axis, t);
  return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]];
}

const quatDot = (a: Quat, b: Quat) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

/** How far apart two rotations are, in radians. */
export const turnBetween = (a: Quat, b: Quat) =>
  2 * Math.acos(Math.min(1, Math.abs(quatDot(a, b))));

/** The rotation a share `t` (0 to 1) of the way from `a` to `b`, the short way around. */
export function slerp(a: Quat, b: Quat, t: number): Quat {
  const d = quatDot(a, b);
  const sign = d < 0 ? -1 : 1;
  const angle = Math.acos(Math.min(1, Math.abs(d)));
  const small = angle < 1e-4;
  const ka = small ? 1 - t : Math.sin((1 - t) * angle) / Math.sin(angle);
  const kb = (small ? t : Math.sin(t * angle) / Math.sin(angle)) * sign;
  const q = a.map((value, i) => value * ka + b[i]! * kb) as unknown as Quat;
  return multiply(q, IDENTITY);
}

/** `count` points spread evenly over the sphere: a spiral, then each pushed away from the others. */
function spread(count: number): Vec[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  let points = Array.from({ length: count }, (_, i): Vec => {
    const y = 1 - (2 * i + 1) / count;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r];
  });
  const step = 0.4 / count;
  for (let round = 0; round < 200; round++) {
    points = points.map((point) => {
      let moved = point;
      for (const other of points) {
        if (other === point) continue;
        const away = minus(point, other);
        const push = times(away, -step / Math.hypot(...away) ** 3);
        moved = minus(moved, push);
      }
      return unit(moved);
    });
  }
  return points;
}

/** How sharply a path bends at `b`: 0 is straight on, π is straight back. */
const bend = (a: Vec, b: Vec, c: Vec) => Math.PI - angleBetween(heading(b, a), heading(b, c));

/** Length of a closed path through all the points. Long steps and sharp bends count for more. */
function pathLength(path: Vec[]): number {
  const n = path.length;
  return path.reduce((sum, point, i) => {
    const next = path[(i + 1) % n]!;
    return sum + angleBetween(point, next) ** 2 + 0.4 * bend(point, next, path[(i + 2) % n]!);
  }, 0);
}

/**
 * Orders the points into a short, smooth loop, by reversing stretches of it for
 * as long as that makes it shorter. Going from one photo to the next is then
 * always a small turn, and the last photo is next to the first.
 */
function shorten(points: Vec[]): Vec[] {
  let path = points;
  let length = pathLength(path);
  for (let improved = true; improved;) {
    improved = false;
    for (let i = 1; i < path.length - 1; i++) {
      for (let j = i + 1; j < path.length; j++) {
        const other = [
          ...path.slice(0, i),
          ...path.slice(i, j + 1).reverse(),
          ...path.slice(j + 1),
        ];
        const otherLength = pathLength(other);
        if (otherLength < length - 1e-9) {
          path = other;
          length = otherLength;
          improved = true;
        }
      }
    }
  }
  return path;
}

/** The best loop out of a few different starting orders, as one alone can get stuck on a poor one. */
function loop(points: Vec[]): Vec[] {
  const starts = Array.from({ length: 8 }, (_, seed) =>
    points
      .map((point, i) => ({ point, key: (i * (seed + 1) * 0.618034) % 1 }))
      .sort((a, b) => a.key - b.key)
      .map(({ point }) => point),
  );
  return starts.map(shorten).reduce((a, b) => (pathLength(b) < pathLength(a) ? b : a));
}

/** Where each photo sits on the sphere, in the order they are scrolled through. */
export const photoPositions = (count: number): Vec[] => loop(spread(count));

/**
 * For each photo, the rotation that brings it to the front. The sphere is also
 * tilted so that the path through the photos runs upwards there: scrolling down
 * always brings the next photo up from below.
 */
export function photoRotations(positions: Vec[]): Quat[] {
  const n = positions.length;
  return positions.map((front, i) => {
    const toNext = heading(front, positions[(i + 1) % n]!);
    const toPrevious = heading(front, positions[(i + n - 1) % n]!);
    const y = unit(minus(toPrevious, toNext));
    const x = cross(y, front);
    return fromAxes(x, y, front);
  });
}

/** The rotation that turns `x`, `y` and `z` into right, up and towards the visitor. */
function fromAxes(x: Vec, y: Vec, z: Vec): Quat {
  const trace = x[0] + y[1] + z[2];
  // Four equivalent formulas; the one with the largest divisor is the most exact
  const options: [number, Quat][] = [
    [trace, [y[2] * -1 + z[1], x[2] - z[0], y[0] - x[1], 1 + trace]],
    [x[0], [1 + x[0] - y[1] - z[2], x[1] + y[0], x[2] + z[0], z[1] - y[2]]],
    [y[1], [x[1] + y[0], 1 - x[0] + y[1] - z[2], y[2] + z[1], x[2] - z[0]]],
    [z[2], [x[2] + z[0], y[2] + z[1], 1 - x[0] - y[1] + z[2], y[0] - x[1]]],
  ];
  const [, best] = options.reduce((a, b) => (b[0] > a[0] ? b : a));
  return multiply(best, IDENTITY);
}
