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
  /** What search engines and link previews say about it. Up to about 155 characters. Not Found has none. */
  description: string | null;
  /** The picture of a link preview, in public/media/preview/, 1200 x 630 px, and what it shows. */
  preview: LinkPreview | null;
}

export interface LinkPreview {
  file: string;
  alt: string;
}

const deskPreview: LinkPreview = {
  file: 'work.jpg',
  alt: 'A green desk with photos, a USB key, a synth, a tape recorder and a mug of coffee',
};

export const pages: Record<PageId, PageInfo> = {
  work: {
    id: 'work',
    path: '/work',
    banner: 'WORK',
    description:
      "Hi, I'm Guillermo, a DSP engineer in Paris. Play the synth, sequencer and tape recorder on my desk, or plug in the USB key to see my projects.",
    preview: deskPreview,
  },
  about: {
    id: 'about',
    path: '/about',
    banner: 'ABOUT',
    description:
      "Hey! I'm Guillermo, and I write the maths behind sound. DSP engineer in Paris, always learning something new.",
    preview: deskPreview,
  },
  contact: {
    id: 'contact',
    path: '/contact',
    banner: 'CONTACT',
    description:
      "Get in touch! I'm always happy to talk about audio, music, photos or a project you have in mind.",
    preview: deskPreview,
  },
  photo: {
    id: 'photo',
    path: '/photo',
    banner: 'PHOTO',
    description:
      'A glimpse of how I spend my free time and see the world, usually with a camera in hand. Give the sphere a spin.',
    preview: {
      file: 'photo.jpg',
      alt: 'Photos of sunsets, birds and buildings floating among coloured squares',
    },
  },
  '404': { id: '404', path: null, banner: '4O4', description: null, preview: null },
};

/** Pages linked from the Nav, in display order. */
export const navPages: PageId[] = ['work', 'about', 'contact'];

export const SITE_NAME = 'Guillermo A. R.';
/** Link previews only accept full addresses. */
export const SITE_URL = 'https://www.guillermo.works';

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
