import { useAnimate } from 'motion/react-mini';
import { useEffect, useLayoutEffect, useState } from 'react';
import { P5Sketch } from '../components/P5Sketch';
import { createSequencer } from '../sketches/sequencer';
import type { PageProps } from './types';
import { ApcSynth } from './work/ApcSynth';
import { InstaxStack } from './work/InstaxStack';
import styles from './work/Work.module.css';

/** The Instax stack and APC synth slide in after the grid, and out before it. */
const SLIDE_IN = { duration: 0.5, ease: 'easeOut' } as const;
const SLIDE_OUT = { duration: 0.4, ease: 'easeIn' } as const;

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The Instax stack and APC synth, and how far each must move to be just outside the window. */
function measureOffstage(root: HTMLElement | null) {
  const photos = root?.querySelector<HTMLElement>(`.${styles.photos}`);
  const apc = root?.querySelector<HTMLElement>(`.${styles.apcWrap}`);
  if (!photos || !apc) return null;
  // Measured at rest (a Page about to Enter is already moved away)
  photos.style.transform = '';
  apc.style.transform = '';
  return {
    photos,
    apc,
    photosX: -photos.getBoundingClientRect().right,
    apcY: window.innerHeight - apc.getBoundingClientRect().top,
  };
}

/**
 * Work: the Sequencer fills the Page; the Instax stack and the APC synth sit
 * on top of it.
 *
 * Enter: squares fill the Sequencer's cells and settle to the background while
 * the grid draws itself from the top right corner, then the Instax stack
 * slides in from the left and the APC synth from the bottom. Exit: the same
 * in reverse. With reduced motion both are instant.
 */
export default function WorkPage({ phase, onEnterDone, onExitDone }: PageProps) {
  const [animated] = useState(() => !reducedMotion());
  const [sequencer] = useState(() => createSequencer({ startHidden: animated }));
  const [scope, animate] = useAnimate<HTMLElement>();

  // Start with the elements outside the window, before the first paint.
  useLayoutEffect(() => {
    if (!animated) return;
    const away = measureOffstage(scope.current);
    if (!away) return;
    away.photos.style.transform = `translateX(${away.photosX}px)`;
    away.apc.style.transform = `translateY(${away.apcY}px)`;
    // Only on mount: a Page always Enters right after it mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'shown') return;
    let cancelled = false;
    const entering = phase === 'entering';

    async function run() {
      const away = animated ? measureOffstage(scope.current) : null;
      if (!away) return;
      const photosAway = `translateX(${away.photosX}px)`;
      const apcAway = `translateY(${away.apcY}px)`;
      if (entering) {
        // Back outside the window until the grid is drawn
        away.photos.style.transform = photosAway;
        away.apc.style.transform = apcAway;
      }
      const slide = async (options: { duration: number; ease: 'easeIn' | 'easeOut' }) => {
        const to = (from: string) => (entering ? [from, 'none'] : ['none', from]);
        await Promise.all([
          animate(away.photos, { transform: to(photosAway) }, options),
          animate(away.apc, { transform: to(apcAway) }, options),
        ]);
        // Keep the end position once the animation lets go
        away.photos.style.transform = entering ? '' : photosAway;
        away.apc.style.transform = entering ? '' : apcAway;
      };
      if (entering) {
        await sequencer.enter();
        if (!cancelled) await slide(SLIDE_IN);
      } else {
        await slide(SLIDE_OUT);
        if (!cancelled) await sequencer.exit();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, animate, sequencer, animated, onEnterDone, onExitDone]);

  return (
    <section ref={scope} className={styles.work}>
      <P5Sketch sketch={sequencer.sketch} className={styles.sequencer} />
      <InstaxStack />
      <ApcSynth />
    </section>
  );
}
