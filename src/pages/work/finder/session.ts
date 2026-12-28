import { useState } from 'react';
import type { Point } from './iconGrid';
import type { SortKey } from './items';
import type { Rect } from './windowRect';

/** How the visitor arranged the icons of a folder. */
export interface Layout {
  /** The ids of its items, in order */
  order: string[];
  /** Where icons were dragged to, by id */
  dragged: Record<string, Point>;
  /** The last "Sort by", until something is moved */
  sort: SortKey | null;
}

/**
 * What the Finder window remembers between openings, until the site is
 * reloaded or closed.
 */
interface Session {
  /** Null until it is first moved or resized */
  rect: Rect | null;
  fullScreen: boolean;
  view: 'icons' | 'list';
  /** By folder id; missing while a folder is as it came */
  layouts: Record<string, Layout>;
}

const session: Session = { rect: null, fullScreen: false, view: 'icons', layouts: {} };

function remember<K extends keyof Session>(key: K, value: Session[K]) {
  session[key] = value;
}

/** Like `useState`, but the value is still there when the window opens again. */
export function useSession<K extends keyof Session>(key: K) {
  const [value, setValue] = useState(session[key]);
  const set = (next: Session[K]) => {
    remember(key, next);
    setValue(next);
  };
  return [value, set] as const;
}
