import { useAnimate } from 'motion/react-mini';
import { useEffect } from 'react';
import type { PageProps } from './types';

/** Legacy fade: 300 ms, ease-in. */
const FADE = { duration: 0.3, ease: 'easeIn' } as const;

/**
 * Fades every direct child of the returned `scope` element in on Enter and out
 * on Exit, then reports "done" to the state machine.
 *
 * Children should start with `opacity: 0` in CSS so nothing flashes before the
 * Enter starts.
 */
export function useFadeTransitions(
  { phase, onEnterDone, onExitDone }: PageProps,
  /** Length of the Enter fade in seconds, if not the Legacy 300 ms. */
  enterSeconds: number = FADE.duration,
) {
  const [scope, animate] = useAnimate<HTMLElement>();

  useEffect(() => {
    if (phase === 'shown' || !scope.current) return;
    let cancelled = false;
    const children = Array.from(scope.current.children);
    const entering = phase === 'entering';

    const options = entering ? { ...FADE, duration: enterSeconds } : FADE;
    animate(children, { opacity: entering ? [0, 1] : [1, 0] }, options).then(() => {
      if (cancelled) return;
      if (entering) onEnterDone();
      else onExitDone();
    });

    // If the Page disappears or the phase changes mid-fade, don't report a stale "done".
    return () => {
      cancelled = true;
    };
  }, [phase, animate, scope, onEnterDone, onExitDone, enterSeconds]);

  return scope;
}
