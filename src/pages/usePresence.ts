import { animate } from 'motion';
import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { useScroller } from '../navigation/ScrollerContext';
import { pagePresence } from '../navigation/scrollTrack';
import type { PageId } from '../pages';
import type { PagePhase, PageProps } from './types';

/** How a Page plays its Enter or Exit when no scroll does. */
interface Timing {
  /** In seconds, from nothing to all of it */
  duration: number;
  ease: 'easeIn' | 'linear';
}

/** Legacy fade: 300 ms, ease-in. */
const EXIT: Timing = { duration: 0.3, ease: 'easeIn' };

/**
 * For Pages whose Enter and Exit are one movement, back and forth: calls
 * `show` with how much of the Page to show, from 0 to 1. The scroll decides
 * while it takes the visitor from one Page to another; a click plays it on a
 * timer, from wherever the scroll had left it, and then reports "done" to the
 * state machine.
 *
 * The Page should be invisible in CSS until the first call.
 */
export function usePresence(
  { phase, onEnterDone, onExitDone }: PageProps,
  page: PageId,
  enter: Timing,
  show: (presence: number, phase: PagePhase) => void,
) {
  const scroller = useScroller();
  const shown = useRef(0);
  const set = useEffectEvent((presence: number) => {
    shown.current = presence;
    show(presence, phase);
  });

  // Before the paint, so that the Page never shows for a frame as it isn't
  useLayoutEffect(() => {
    if (phase === 'shown') return set(1);
    if (phase === 'scrolling') {
      const follow = () => set(pagePresence(scroller.position, page));
      follow();
      return scroller.subscribe(follow);
    }
    const entering = phase === 'entering';
    const goal = entering ? 1 : 0;
    const { duration, ease } = entering ? enter : EXIT;
    set(shown.current);
    const animation = animate(shown.current, goal, {
      duration: duration * Math.abs(goal - shown.current),
      ease,
      onUpdate: set,
      onComplete: () => {
        set(goal);
        if (entering) onEnterDone();
        else onExitDone();
      },
    });
    // If the Page disappears or the phase changes midway, don't report a stale "done"
    return () => animation.stop();
  }, [phase, page, scroller, enter, onEnterDone, onExitDone]);
}
