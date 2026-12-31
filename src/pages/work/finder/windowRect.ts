/** The Finder window's place and size, in px. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Edges being dragged: "n", "se", … */
export type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export const EDGES: Edge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

const MIN: Size = { width: 300, height: 220 };
/** How much of its title bar always stays inside the browser window */
const GRIP = { width: 120, height: 44 };
/** Height of the bar, as in Finder.module.css */
const BAR = 44;
/** How much of the browser window a photo takes at most, as on the Photo Page */
const PHOTO_SHARE = 0.85;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** Where it opens first: in the middle, just under the Banner's centre. */
export function firstRect(view: Size): Rect {
  const width = clamp(view.width * 0.5, Math.min(560, view.width * 0.9), 1100);
  const height = clamp(view.height * 0.6, Math.min(380, view.height * 0.9), 800);
  return {
    left: (view.width - width) / 2,
    top: (view.height - height) * 0.55,
    width,
    height,
  };
}

/** Where Preview opens: in the middle, fitting a photo of these proportions (width / height). */
export function photoRect(ratio: number, view: Size): Rect {
  const room = { width: view.width * PHOTO_SHARE, height: view.height * PHOTO_SHARE - BAR };
  const photoWidth = Math.min(room.width, room.height * ratio);
  const width = Math.max(MIN.width, photoWidth);
  const height = photoWidth / ratio + BAR;
  return { left: (view.width - width) / 2, top: (view.height - height) / 2, width, height };
}

/** Moves (and shrinks) it so that it can always be reached. */
export function keepInView(rect: Rect, view: Size): Rect {
  const width = Math.min(rect.width, view.width);
  const height = Math.min(rect.height, view.height);
  return {
    width,
    height,
    left: clamp(rect.left, GRIP.width - width, view.width - GRIP.width),
    top: clamp(rect.top, 0, Math.max(0, view.height - GRIP.height)),
  };
}

/** Drags its edges by (dx, dy). The opposite edges stay where they are. */
export function resizeRect(rect: Rect, edge: Edge, dx: number, dy: number, view: Size): Rect {
  let { left, top, width, height } = rect;
  const right = left + width;
  const bottom = top + height;
  if (edge.includes('e')) width = clamp(width + dx, MIN.width, view.width - left);
  if (edge.includes('s')) height = clamp(height + dy, MIN.height, view.height - top);
  if (edge.includes('w')) {
    left = clamp(left + dx, Math.min(0, left), right - MIN.width);
    width = right - left;
  }
  if (edge.includes('n')) {
    top = clamp(top + dy, 0, bottom - MIN.height);
    height = bottom - top;
  }
  return { left, top, width, height };
}
