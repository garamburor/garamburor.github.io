/**
 * How the Photo sphere moves. Knows nothing about the screen: the PhotoSphere
 * component reports scrolls and drags, calls `step` on every frame and draws
 * the resulting `rotation`.
 */
import {
  IDENTITY,
  multiply,
  photoPositions,
  photoRotations,
  rotate,
  slerp,
  turn,
  turnBetween,
  type Quat,
  type Vec,
} from './sphere';

/** How quickly the sphere follows the scroll, in ms. Higher is smoother and slower. */
const FOLLOW_MS = 110;
/** How long the sphere keeps turning after a drag is let go, in ms. */
const GLIDE_MS = 325;
/** Slowest glide, in radians per ms, before the sphere stops. */
const GLIDE_END = 0.00003;
/** A scroll shorter than this share of the way to the next photo falls back. */
const SCROLL_SLACK = 0.1;

export class SphereMotion {
  readonly positions: Vec[];
  rotation: Quat;

  private readonly rotations: Quat[];
  /** Scrolling follows the loop through the photos; dragging leaves it. */
  private mode: 'scroll' | 'free' = 'scroll';
  /** Place on the loop: 2.5 is halfway between photos 2 and 3. Keeps counting past the last photo. */
  private place = 0;
  /** Where on the loop the visitor has scrolled to; `place` follows it. */
  private wanted = 0;
  private direction = 0;
  private dragging = false;
  /** Speed of the glide after a drag, in radians per ms. */
  private speed = { right: 0, down: 0 };

  constructor(count: number) {
    this.positions = photoPositions(count);
    this.rotations = photoRotations(this.positions);
    this.rotation = this.rotations[0] ?? IDENTITY;
  }

  /** The photo in Focus: the scrolled-to one, or the one nearest the front after a drag. */
  get focus(): number {
    if (this.mode === 'scroll') return this.wrap(Math.round(this.place));
    const depths = this.positions.map((position) => rotate(this.rotation, position)[2]);
    return depths.indexOf(Math.max(...depths));
  }

  /** Scrolls by a number of photos, which can be a fraction. */
  scrollBy(photos: number) {
    if (this.mode === 'free') this.focusOn(this.focus);
    this.wanted += photos;
    if (photos) this.direction = Math.sign(photos);
  }

  /** The scroll has ended: carry on to the next whole photo in its direction. */
  settle() {
    this.wanted =
      this.direction > 0
        ? Math.ceil(this.wanted - SCROLL_SLACK)
        : Math.floor(this.wanted + SCROLL_SLACK);
  }

  /** Turns straight to a photo, without passing the ones in between. */
  focusOn(index: number) {
    this.mode = 'scroll';
    this.place = this.wanted = index;
  }

  /** Moves to a photo a number of places further along the loop. */
  focusBy(photos: number) {
    this.scrollBy(photos);
    this.wanted = Math.round(this.wanted);
  }

  /** Turns the sphere under the pointer, by an angle in radians. */
  drag(right: number, down: number) {
    this.mode = 'free';
    this.dragging = true;
    this.rotation = multiply(turn(right, down), this.rotation);
  }

  /** Lets go of a dragged sphere, which glides on from this speed (radians per ms). */
  release(right: number, down: number) {
    this.dragging = false;
    this.speed = { right, down };
  }

  /** Stops a glide, as a finger on a turning globe does. */
  hold() {
    this.speed = { right: 0, down: 0 };
  }

  /** Moves on by `ms`. Returns false once nothing is moving any more. */
  step(ms: number): boolean {
    if (this.mode === 'free') {
      const { right, down } = this.speed;
      if (this.dragging || Math.hypot(right, down) < GLIDE_END) return false;
      this.rotation = multiply(turn(right * ms, down * ms), this.rotation);
      const slowdown = Math.exp(-ms / GLIDE_MS);
      this.speed = { right: right * slowdown, down: down * slowdown };
      return true;
    }

    const share = 1 - Math.exp(-ms / FOLLOW_MS);
    this.place += (this.wanted - this.place) * share;
    this.rotation = slerp(this.rotation, this.rotationAt(this.place), share);
    const goal = this.rotationAt(this.wanted);
    if (Math.abs(this.wanted - this.place) > 0.001 || turnBetween(this.rotation, goal) > 0.001) {
      return true;
    }
    this.finish();
    return false;
  }

  /** Jumps to where the sphere is heading. */
  finish() {
    if (this.mode === 'free') return this.hold();
    this.place = this.wanted;
    this.rotation = this.rotationAt(this.wanted);
  }

  private wrap(index: number) {
    const n = this.positions.length;
    return ((index % n) + n) % n;
  }

  private rotationAt(place: number): Quat {
    const from = Math.floor(place);
    return slerp(
      this.rotations[this.wrap(from)]!,
      this.rotations[this.wrap(from + 1)]!,
      place - from,
    );
  }
}
