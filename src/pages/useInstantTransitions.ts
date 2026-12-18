import { useEffect } from 'react';
import type { PageProps } from './types';

/** For Pages with no Exit or Enter animation: report "done" immediately. */
export function useInstantTransitions({ phase, onEnterDone, onExitDone }: PageProps) {
  useEffect(() => {
    if (phase === 'entering') onEnterDone();
    if (phase === 'exiting') onExitDone();
  }, [phase, onEnterDone, onExitDone]);
}
