import { createContext, useContext } from 'react';
import type { Preloader } from './preloader';

/** Lets any component (Nav, Work's Instax stack) bump a Page to the front of the queue. */
export const PreloaderContext = createContext<Preloader | null>(null);

export function usePreloader(): Preloader {
  const preloader = useContext(PreloaderContext);
  if (!preloader) throw new Error('usePreloader must be used inside the Shell');
  return preloader;
}
