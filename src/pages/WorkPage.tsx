import { useAnimate } from 'motion/react-mini';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { closeAudio } from '../audio/siteAudio';
import { CanvasSketch } from '../components/CanvasSketch';
import { reducedMotion } from '../components/scramble/scramble';
import { createSequencer } from '../sketches/sequencer';
import { PhotoSquares } from './photo/PhotoSquares';
import { usesPhotoSquares } from './photo/squareCells';
import { WORK_SLIDE_IN_MS, WORK_SLIDE_OUT_MS } from './transitionTimes';
import type { PageProps } from './types';
import { ApcSynth } from './work/ApcSynth';
import { CoffeeMug } from './work/CoffeeMug';
import { Columns } from './work/Columns';
import { InstaxStack } from './work/InstaxStack';
import { Tp7 } from './work/Tp7';
import styles from './work/Work.module.css';

/** The Instax stack, APC synth, TP-7 and Coffee mug slide in after the grid, and out before it. */
const SLIDE_IN = { duration: WORK_SLIDE_IN_MS / 1000, ease: 'easeOut' } as const;
const SLIDE_OUT = { duration: WORK_SLIDE_OUT_MS / 1000, ease: 'easeIn' } as const;

/** The elements over the grid, and how far each must move to be just outside the window. */
function measureOffstage(root: HTMLElement | null) {
  const photos = root?.querySelector<HTMLElement>(`.${styles.photos}`);
  const apc = root?.querySelector<HTMLElement>(`.${styles.apcWrap}`);
  const tp7 = root?.querySelector<HTMLElement>(`.${styles.tp7Wrap}`);
  const mug = root?.querySelector<HTMLElement>(`.${styles.mug}`);
  if (!photos || !apc || !tp7 || !mug) return null;
  // Measured at rest (a Page about to Enter is already moved away)
  photos.style.transform = '';
  apc.style.transform = '';
  tp7.style.transform = '';
  mug.style.transform = '';
  const photosBox = photos.getBoundingClientRect();
  const apcBox = apc.getBoundingClientRect();
  const tp7Box = tp7.getBoundingClientRect();
  const mugBox = mug.getBoundingClientRect();
  // In portrait, the column of row 2 that isn't showing is outside already: it stays put
  const x = (box: DOMRect, distance: number) =>
    `translateX(${box.right <= 0 || box.left >= window.innerWidth ? 0 : distance}px)`;
  return [
    { element: photos, away: x(photosBox, -photosBox.right) },
    { element: apc, away: `translateY(${window.innerHeight - apcBox.top}px)` },
    { element: tp7, away: x(tp7Box, window.innerWidth - tp7Box.left) },
    { element: mug, away: `translate(${-mugBox.right}px, ${-mugBox.bottom}px)` },
  ];
}

/**
 * Work: the Sequencer fills the Page; the Instax stack, the APC synth, the
 * TP-7 and the Coffee mug sit on top of it.
 *
 * Enter: squares fill the Sequencer's cells and settle to the background while
 * the grid draws itself from the top right corner, then the Instax stack
 * slides in from the left, the APC synth from the bottom, the TP-7 from the
 * right and the Coffee mug from the top left corner. Exit: the same in reverse.
 * With reduced motion both are instant. Going to Photo, the Exit leaves the
 * Photo squares behind; coming from Photo, the Enter starts with them.
 */
export default function WorkPage({ phase, from, to, onEnterDone, onExitDone }: PageProps) {
  const [animated] = useState(() => !reducedMotion());
  const [scope, animate] = useAnimate<HTMLElement>();
  const [sequencerRunning, setSequencerRunning] = useState(false);
  const [sequencer] = useState(() =>
    createSequencer({ startHidden: animated, onRunning: setSequencerRunning }),
  );
  // The Coffee mug is away while the Sequencer runs. It stays as it is once the Exit starts.
  const [mugConcealed, setMugConcealed] = useState(false);
  if (phase !== 'exiting' && mugConcealed !== sequencerRunning) setMugConcealed(sequencerRunning);

  /** Whether the canvas was left with the Photo squares, by an Exit to Photo that was called off. */
  const squaresLeft = useRef(false);

  // Leaving Work releases the audio everything here shares.
  useEffect(() => closeAudio, []);

  // Start with the elements outside the window, before the first paint.
  useLayoutEffect(() => {
    if (!animated) return;
    for (const { element, away } of measureOffstage(scope.current) ?? []) {
      element.style.transform = away;
    }
    // Only on mount: a Page always Enters right after it mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'shown') return;
    let cancelled = false;
    const entering = phase === 'entering';

    async function run() {
      const parts = animated ? measureOffstage(scope.current) : null;
      if (!parts) return;
      if (entering) {
        // Back outside the window until the grid is drawn
        for (const { element, away } of parts) element.style.transform = away;
      }
      const slide = async (options: { duration: number; ease: 'easeIn' | 'easeOut' }) => {
        await Promise.all(
          parts.map(({ element, away }) =>
            animate(element, { transform: entering ? [away, 'none'] : ['none', away] }, options),
          ),
        );
        // Keep the end position once the animation lets go
        for (const { element, away } of parts) element.style.transform = entering ? '' : away;
      };
      if (entering) {
        await sequencer.enter(squaresLeft.current || usesPhotoSquares(from, 'work'));
        squaresLeft.current = false;
        if (!cancelled) await slide(SLIDE_IN);
      } else {
        await slide(SLIDE_OUT);
        if (cancelled) return;
        squaresLeft.current = usesPhotoSquares('work', to);
        await sequencer.exit(squaresLeft.current);
      }
    }

    void run().then(() => {
      if (cancelled) return;
      if (entering) onEnterDone();
      else onExitDone();
    });

    // If the Page disappears or the phase changes mid-animation, don't report a stale "done".
    return () => {
      cancelled = true;
    };
    // `from` and `to` are read when the phase starts: a later click doesn't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, animate, sequencer, animated, onEnterDone, onExitDone]);

  return (
    <section ref={scope} className={styles.work}>
      {/* Under the canvas, until it draws them itself and then covers them */}
      {animated && phase === 'entering' && usesPhotoSquares(from, 'work') && <PhotoSquares />}
      <CanvasSketch sketch={sequencer.sketch} className={styles.sequencer} />
      <Columns chevrons={phase === 'shown'}>
        <InstaxStack />
        <Tp7 leaving={phase === 'exiting'} />
      </Columns>
      <ApcSynth />
      <CoffeeMug concealed={mugConcealed} />
    </section>
  );
}
