/**
 * Moves the visitor along the scroll track (scrollTrack.ts). Scrolling moves
 * the position directly, smoothed a little so that the notches of a mouse wheel
 * don't show; once let go, it carries on by itself to a stop, at the pace of the
 * track, and rests there. One gesture never goes past the next stop.
 *
 * Nothing here knows about events (see useScrollTrack.ts) or the screen: what
 * is shown subscribes to it and reads `position`.
 */
import type { PageId } from '../pages';
import { clamp, LEGS, legAt, stopFor, TRACK_END } from './scrollTrack';

/** How long the position takes to catch up with the scroll, in seconds. */
const SCROLL_SMOOTHING = 0.07;
/** The same when it goes to a stop by itself: a softer start and landing. */
const GLIDE_SMOOTHING = 0.2;
/** The hardest swipe plays a leg this many times faster than its own pace. */
const TOP_SPEED = 3;
/** Turning a mouse wheel further speeds a glide up, by 1 for this many px, */
const HURRY_PX = 150;
/** up to this much, */
const HURRY_MAX = 2;
/** and it is back to its pace in about this long, in seconds. */
const HURRY_SECONDS = 0.4;
/** A glide with less than this left, in legs, counts as there for the next gesture. */
const NEARLY = 0.5;
/** This close to a stop, in legs, is there. */
const THERE = 0.002;

type Mode =
  | 'resting'
  /** Under the visitor's fingers */
  | 'scrolling'
  /** On its own way to a stop */
  | 'gliding';

export class Scroller {
  position: number;
  mode: Mode = 'resting';
  /** Where the position is heading. */
  private goal: number;
  /** In legs a second. */
  private velocity = 0;
  /** How far the gesture under way can go. */
  private reach: readonly [number, number] = [0, 0];
  private hurried = 0;
  private listeners = new Set<() => void>();

  constructor(position = 0) {
    this.position = this.goal = position;
  }

  /** Calls `listener` whenever the position or the mode has changed. Returns what stops it. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    for (const listener of [...this.listeners]) listener();
  }

  /** Puts the position on the stop where `page` is shown, as it was reached without scrolling. */
  place(page: PageId) {
    const stop = stopFor(page, this.position);
    if (stop === null || (stop === this.position && this.mode === 'resting')) return;
    this.position = stop;
    this.halt();
    this.emit();
  }

  /** Stops where it is. */
  halt() {
    this.goal = this.position;
    this.velocity = 0;
    this.mode = 'resting';
  }

  /**
   * A gesture takes over. From a stop it can go to the one before or after;
   * between two, to either, or one further if a glide had nearly reached it: a
   * second swipe right after the first counts too.
   */
  grab() {
    const { position, goal } = this;
    const nearly = this.mode === 'gliding' && Math.abs(goal - position) < NEARLY;
    const from = nearly ? goal : position;
    const stop = Number.isInteger(from);
    this.reach = [
      Math.max(0, stop ? from - 1 : Math.floor(from)),
      Math.min(TRACK_END, stop ? from + 1 : Math.ceil(from)),
    ];
    this.goal = this.position;
    this.mode = 'scrolling';
  }

  /** Scrolls by `screens` screen heights. */
  scrollBy(screens: number) {
    if (this.mode !== 'scrolling') return;
    const leg = LEGS[legAt(this.goal, Math.sign(screens))]!;
    this.goal = clamp(this.goal + screens / leg.screens, ...this.reach);
  }

  /** Where the position is heading: under a finger, where the finger has brought it. */
  get heading() {
    return this.goal;
  }

  /** Whether the gesture under way has gone as far as it can in `direction`. */
  atReach(direction: number) {
    return this.goal === this.reach[direction < 0 ? 0 : 1];
  }

  /** The gesture ends: goes on to the stop in `direction`, or to the nearest one for 0. */
  release(direction: number) {
    if (this.mode !== 'scrolling') return;
    const round = direction > 0 ? Math.ceil : direction < 0 ? Math.floor : Math.round;
    this.goal = round(this.goal);
    this.glide();
  }

  /** Goes to the next stop, or the previous one; during a glide, one further than it was heading. */
  glideBy(direction: 1 | -1) {
    const from = this.mode === 'gliding' ? this.goal : this.position;
    const next = direction > 0 ? Math.floor(from) + 1 : Math.ceil(from) - 1;
    this.goal = clamp(next, 0, TRACK_END);
    this.glide();
  }

  private glide() {
    this.mode = 'gliding';
    this.hurried = 0;
  }

  /** Scrolling on during a glide makes it faster. */
  hurry(px: number) {
    this.hurried = Math.min(HURRY_MAX, this.hurried + px / HURRY_PX);
  }

  /** Moves on by `ms`. */
  step(ms: number) {
    if (this.mode === 'resting' || ms <= 0) return;
    const seconds = ms / 1000;
    const gliding = this.mode === 'gliding';
    const pace = 1 / LEGS[legAt(this.position, this.goal - this.position)]!.seconds;
    this.hurried *= Math.exp(-seconds / HURRY_SECONDS);
    const before = this.position;
    [this.position, this.velocity] = approach(
      this.position,
      this.goal,
      this.velocity,
      gliding ? GLIDE_SMOOTHING : SCROLL_SMOOTHING,
      pace * (gliding ? 1 + this.hurried : TOP_SPEED),
      seconds,
    );
    if (Math.abs(this.goal - this.position) < THERE) {
      this.position = this.goal;
      this.velocity = 0;
      if (gliding) this.mode = 'resting';
    }
    if (this.position !== before || this.mode === 'resting') this.emit();
  }
}

/**
 * One step of a critically damped spring from `from` to `to`, no faster than
 * `topSpeed`: it starts from the current `velocity`, slows down on arrival and
 * never goes past. Returns the new position and velocity.
 */
function approach(
  from: number,
  to: number,
  velocity: number,
  smoothing: number,
  topSpeed: number,
  seconds: number,
): [position: number, velocity: number] {
  const omega = 2 / smoothing;
  const decay = Math.exp(-omega * seconds);
  const limit = topSpeed * smoothing;
  const offset = clamp(from - to, -limit, limit);
  const pull = (velocity + omega * offset) * seconds;
  const position = from - offset + (offset + pull) * decay;
  // Past the goal
  if (to > from === position > to && from !== to) return [to, 0];
  return [position, (velocity - omega * pull) * decay];
}
