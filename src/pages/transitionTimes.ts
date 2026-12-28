/**
 * How long each Page's Enter and Exit last, in milliseconds. The Banner and
 * Nav text colour changes over the same time (see `textColorMs`).
 */
import { reducedMotion, SCRAMBLE_SECONDS } from '../components/scramble/scramble';
import type { PageId } from '../pages';
import {
  PHOTO_COVERED_MS,
  PHOTO_ENTER_MS,
  PHOTO_EXIT_MS,
  PHOTO_FADE_MS,
} from './photo/photoFlight';
import { CANVAS_ENTER_MS } from '../sketches/sequencerTimeline';

/** Work's elements slide in after its grid is drawn, and out before it goes. */
export const WORK_SLIDE_IN_MS = 500;
export const WORK_SLIDE_OUT_MS = 400;

const ENTER_MS: Record<PageId, number> = {
  work: CANVAS_ENTER_MS + WORK_SLIDE_IN_MS,
  about: SCRAMBLE_SECONDS * 1000,
  contact: SCRAMBLE_SECONDS * 1000,
  photo: PHOTO_FADE_MS + PHOTO_ENTER_MS,
  '404': 0,
};
const WORK_EXIT_MS = WORK_SLIDE_OUT_MS + CANVAS_ENTER_MS;

/**
 * How long the text colour takes to change from one Page's to another's.
 * Leaving Work or Photo it changes during their Exit; otherwise it goes with the
 * new Page's Enter, and from Photo to Work with both. Work's and Photo's Enter
 * and Exit are instant with reduced motion.
 */
export function textColorMs(from: PageId, to: PageId, instant = reducedMotion()): number {
  if (instant && (from === 'work' || to === 'work' || to === 'photo')) return 0;
  if (from === 'work') return WORK_EXIT_MS;
  if (from !== 'photo' || instant) return ENTER_MS[to];
  return to === 'work' ? PHOTO_EXIT_MS + ENTER_MS.work : PHOTO_COVERED_MS;
}
