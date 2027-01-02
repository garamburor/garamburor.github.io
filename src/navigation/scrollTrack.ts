/**
 * The way through the site that scrolling follows: Work, About's four Steps and
 * Contact, one after the other (docs/structure.md, "The scroll track").
 *
 * A position on it counts the stops: 0 is Work, 1 to 4 are About's Steps and 5
 * is Contact. Between two whole numbers the visitor is part of the way from one
 * stop to the next, and everything on screen follows from that number alone.
 */
import type { PageId } from '../pages';

/** The Pages on the track, and the first and last stop of each. */
const SPANS: Partial<Record<PageId, readonly [first: number, last: number]>> = {
  work: [0, 0],
  about: [1, 4],
  contact: [5, 5],
};
const TRACK_PAGES = Object.keys(SPANS) as PageId[];
const ABOUT_FIRST = SPANS.about![0];

/** The last stop. */
export const TRACK_END = 5;

/** The way from one stop to the next. */
export interface Leg {
  /** Scrolling it takes, in screen heights. Portrait takes less (`PORTRAIT_SCALE`). */
  screens: number;
  /** How long it takes when it plays by itself, in seconds. */
  seconds: number;
  /** Share of the way by which the stop it leaves is gone, */
  gone: number;
  /** and from which the next one appears. */
  appears: number;
}

/**
 * The pace. A leg is as long as there is to see on it: Work clears a whole desk,
 * and Step 2 draws and clears its table row by row. Two Steps never show at
 * once, so there is a short empty stretch between them. Two Pages meet at one
 * point, where one is swapped for the other.
 */
export const LEGS: readonly Leg[] = [
  { screens: 1.5, seconds: 1.7, gone: 0.72, appears: 0.72 }, // Work, Step 1
  { screens: 0.9, seconds: 1.1, gone: 0.36, appears: 0.42 }, // Step 1, Step 2
  { screens: 0.9, seconds: 1.1, gone: 0.58, appears: 0.64 }, // Step 2, Step 3
  { screens: 0.8, seconds: 0.9, gone: 0.46, appears: 0.54 }, // Step 3, Step 4
  { screens: 0.9, seconds: 1, gone: 0.5, appears: 0.5 }, // Step 4, Contact
];
/** A tall phone screen is a long thumb swipe: scroll less per screen. */
export const PORTRAIT_SCALE = 0.7;

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export const isOnTrack = (page: PageId) => page in SPANS;

/** The leg that `position` is on. On a stop, the one towards `direction`. */
export const legAt = (position: number, direction = 1): number =>
  clamp(direction < 0 ? Math.ceil(position) - 1 : Math.floor(position), 0, LEGS.length - 1);

/**
 * How much of stop `stop` shows at `position`: 1 when on it, and 0 once it is
 * gone, whichever way the visitor left it.
 */
export function stopPresence(position: number, stop: number): number {
  const away = position - stop;
  if (away === 0) return 1;
  if (Math.abs(away) >= 1) return 0;
  if (away > 0) return clamp(1 - away / LEGS[stop]!.gone);
  const { appears } = LEGS[stop - 1]!;
  return clamp((1 + away - appears) / (1 - appears));
}

/** How much of a Page shows at `position`. About is all there from its first Step to its last. */
export function pagePresence(position: number, page: PageId): number {
  const span = SPANS[page];
  if (!span) return 0;
  return stopPresence(position, clamp(position, ...span));
}

/** The Page to have on screen at `position`. */
export function pageAt(position: number): PageId {
  const near = TRACK_PAGES.find((page) => pagePresence(position, page) > 0);
  if (near) return near;
  // Exactly where two Pages meet: the one ahead
  return TRACK_PAGES.find((page) => SPANS[page]![0] >= position)!;
}

/** Where `position` is among About's Steps: 0 is Step 1, 3 is Step 4. */
export const aboutPosition = (position: number) => clamp(position, ...SPANS.about!) - ABOUT_FIRST;

/** How much of About's Step `step` (0 is Step 1) shows at `position`, apart from its Page's own Enter and Exit. */
export const stepPresence = (position: number, step: number) =>
  stopPresence(clamp(position, ...SPANS.about!), ABOUT_FIRST + step);

/** The stop to be on once `page` is shown without scrolling to it, coming from `position`. */
export function stopFor(page: PageId, position: number): number | null {
  const span = SPANS[page];
  if (!span) return null;
  // Scrolling had already reached it: the nearest stop it has. Otherwise its first.
  return pagePresence(position, page) > 0 ? Math.round(clamp(position, ...span)) : span[0];
}
