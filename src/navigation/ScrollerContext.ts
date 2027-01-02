import { createContext, useContext } from 'react';
import { Scroller } from './scroller';

/** Gives Pages and the Banner access to the one Scroller, created by the Shell. */
export const ScrollerContext = createContext<Scroller>(new Scroller());

export const useScroller = () => useContext(ScrollerContext);
