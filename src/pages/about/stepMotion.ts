/**
 * What About's Steps look like part of the way through their Reveals and
 * Conceals. The scroll plays both, back and forth, so each is a plain function
 * of how far along it is, from 0 to 1 (see AboutPage.tsx).
 */
import { clamp } from '../../navigation/scrollTrack';

export interface PartState {
  opacity: number;
  /** How far below its place it is, in dvh */
  y?: number;
  /** How much of a line is drawn, from its left end */
  drawn?: number;
}

/** Each of Step 2's rows takes this share of the Step's Reveal; they start one after the other. */
const ROW_SHARE = 0.5;
/** On the Conceal the lines shrink away first, for this share of it, each for half of that. */
const LINES_SHARE = 1 / 3;

/** How far row `index` of `count` is, when the group is at `at` and each row takes `share` of it. */
const staggered = (at: number, index: number, count: number, share: number) =>
  clamp((at - (count > 1 ? index / (count - 1) : 0) * (1 - share)) / share);

/** A row: rises 10 dvh to its place in the first third, and fades in all along. */
export function rowReveal(at: number, index: number, count: number): PartState {
  const t = staggered(at, index, count, ROW_SHARE);
  return { opacity: t, y: 10 * clamp(1 - 3 * t) };
}

/** The line above a row moves with it, and is drawn from left to right in the last third. */
export function lineReveal(at: number, index: number, count: number): PartState {
  const t = staggered(at, index, count, ROW_SHARE);
  return { ...rowReveal(at, index, count), drawn: clamp(3 * t - 2) };
}

/** Once the lines are gone, the rows rise away and fade, top row first, so none rises into one still showing. */
export function rowConceal(at: number, index: number, count: number): PartState {
  const rows = clamp((at - LINES_SHARE) / (1 - LINES_SHARE));
  const t = staggered(rows, index, count, ROW_SHARE);
  return { opacity: 1 - t, y: -10 * clamp((3 * t - 1) / 2) };
}

/** The lines stay in place and shrink back from right to left, top line first. */
export function lineConceal(at: number, index: number, count: number): PartState {
  const t = staggered(clamp(at / LINES_SHARE), index, count, 0.5);
  return { opacity: t < 1 ? 1 : 0, y: 0, drawn: 1 - t };
}

export function applyState(element: HTMLElement, { opacity, y = 0, drawn = 1 }: PartState) {
  element.style.opacity = opacity.toFixed(3);
  element.style.transform =
    y || drawn < 1 ? `translateY(${y.toFixed(3)}dvh) scaleX(${drawn.toFixed(4)})` : '';
}
