import type { PageId } from '../pages';

/**
 * What every Page component receives from the Page area.
 *
 * `phase` tells the Page which animation to run. When it has finished, the Page
 * calls `onEnterDone` or `onExitDone`, which tells the state machine to move
 * on. A Page with no animation calls them straight away.
 *
 * While 'scrolling', the scroll plays both animations, back and forth: the Page
 * shows as much of itself as the Scroller says (see usePresence.ts).
 */
export type PagePhase = 'entering' | 'shown' | 'scrolling' | 'exiting';

export interface PageProps {
  phase: PagePhase;
  /** Page this one was reached from, or null on a first visit. */
  from: PageId | null;
  /** Page the visitor is heading to: the next one during an Exit. */
  to: PageId;
  onEnterDone: () => void;
  onExitDone: () => void;
}
