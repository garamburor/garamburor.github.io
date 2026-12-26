/**
 * How long each Page's Enter and Exit last, in milliseconds. The Banner and
 * Nav text colour changes over the same time (see `textColorMs`).
 */
import { reducedMotion, SCRAMBLE_SECONDS } from '../components/scramble/scramble';
import type { PageId } from '../pages';
import { PHOTO_EXIT_MS } from './photo/photoFlight';
import { CANVAS_ENTER_MS } from '../sketches/sequencerTimeline';

/** Work's elements slide in after its grid is drawn, and out before it goes. */
export const WORK_SLIDE_IN_MS = 500;
export const WORK_SLIDE_OUT_MS = 400;

const ENTER_MS: Record<PageId, number> = {
  work: CANVAS_ENTER_MS + WORK_SLIDE_IN_MS,
  about: SCRAMBLE_SECONDS * 1000,
  contact: SCRAMBLE_SECONDS * 1000,
  photo: 0,
  '404': 0,
};
const WORK_EXIT_MS = WORK_SLIDE_OUT_MS + CANVAS_ENTER_MS;

/**
 * How long the text colour takes to change from one Page's to another's.
 * Leaving Work it changes during Work's Exit; otherwise it goes with the new
 * Page's Enter, and from Photo to Work with Photo's Exit too. Work's Enter and Exit are instant with reduced motion.
 */
export function textColorMs(from: PageId, to: PageId, instantWork = reducedMotion()): number {
  if (instantWork && (from === 'work' || to === 'work')) return 0;
  if (from === 'work') return WORK_EXIT_MS;
  return from === 'photo' && to === 'work' ? PHOTO_EXIT_MS + ENTER_MS.work : ENTER_MS[to];
}
