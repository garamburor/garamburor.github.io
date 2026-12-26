/**
 * How to load each Page's code and which media it shows on arrival.
 *
 * Each Page is its own JavaScript file (a "chunk") that the browser downloads
 * only when needed, or when the Preloader fetches it in the background.
 * A Page is Ready when its chunk and every file in `arrivalMedia` are loaded
 * (see docs/structure.md, section 4c).
 */
import { lazy, type ComponentType } from 'react';
import { content, smallPhotoFile } from '../content';
import type { PageId } from '../pages';
import type { PageProps } from './types';

type PageModule = { default: ComponentType<PageProps> };

export const pageLoaders: Record<PageId, () => Promise<PageModule>> = {
  work: () => import('./WorkPage'),
  about: () => import('./AboutPage'),
  contact: () => import('./ContactPage'),
  photo: () => import('./PhotoPage'),
  '404': () => import('./NotFoundPage'),
};

/** Files under public/ that must be loaded before the Page Enters. Filled in as Pages are ported. */
export const arrivalMedia: Record<PageId, string[]> = {
  work: [...content.work.instax, content.work.apc.image, content.work.tp7.image],
  about: [],
  contact: [],
  photo: content.photo.photos.map(smallPhotoFile),
  '404': [],
};

/** Media Preloaded in the background but not needed for the Page to be Ready. */
export const laterMedia: Record<PageId, string[]> = {
  work: [],
  about: [content.about.portrait.image],
  contact: [],
  photo: [],
  '404': [],
};

/** React components that load their chunk on first render (same download as the Preloader's). */
export const lazyPages: Record<PageId, ComponentType<PageProps>> = {
  work: lazy(pageLoaders.work),
  about: lazy(pageLoaders.about),
  contact: lazy(pageLoaders.contact),
  photo: lazy(pageLoaders.photo),
  '404': lazy(pageLoaders['404']),
};
