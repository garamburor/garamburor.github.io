/**
 * The single list of Pages (see docs/structure.md, section 1).
 *
 * The router, Nav, Banner, Preloader and state machine all read from here, so
 * adding or renaming a Page happens in one place.
 */

export type PageId = 'work' | 'about' | 'contact' | 'photo' | '404';

export interface PageInfo {
  id: PageId;
  /** Address in the browser bar. Not Found has none: it shows for any unknown URL. */
  path: string | null;
  /** Text shown in the Banner and in the tab title. Split at its first "O" for the Motif. */
  banner: string;
}

export const pages: Record<PageId, PageInfo> = {
  work: { id: 'work', path: '/work', banner: 'WORK' },
  about: { id: 'about', path: '/about', banner: 'ABOUT' },
  contact: { id: 'contact', path: '/contact', banner: 'CONTACT' },
  photo: { id: 'photo', path: '/photo', banner: 'PHOTO' },
  '404': { id: '404', path: null, banner: '4O4' },
};

/** Pages linked from the Nav, in display order. */
export const navPages: PageId[] = ['work', 'about', 'contact'];

export const SITE_NAME = 'Guillermo A. R.';

/** Which Page a URL shows. "/" is rewritten to "/work" by the Shell before this is used. */
export function pageFromPath(pathname: string): PageId {
  // Ignore a trailing slash: "/about/" is About.
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const match = Object.values(pages).find((page) => page.path === clean);
  return match ? match.id : '404';
}

/** Tab title, e.g. "ABOUT - Guillermo A. R." (Not Found: "404 - …"). */
export function tabTitle(id: PageId): string {
  return `${id === '404' ? '404' : pages[id].banner} - ${SITE_NAME}`;
}
