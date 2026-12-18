import { useCallback, useEffect, useRef, useState } from 'react';
import { content } from '../content';
import styles from './about/About.module.css';
import { ExperienceStep } from './about/ExperienceStep';
import { PortraitStep } from './about/PortraitStep';
import { TextStep } from './about/TextStep';
import type { PageProps } from './types';

/** Longest Step animation (table: 300 ms + 7 rows × 100 ms) plus margin. */
const SAFETY_MS = 1500;

/**
 * About: four full-screen Steps. The column scrolls and snaps one screen at a
 * time (native CSS scroll-snap), but the Steps themselves sit in a layer pinned
 * to the screen, so scrolling only chooses which Step is wanted.
 *
 * When the wanted Step changes, the current Step plays its exit, and only then
 * does the wanted Step play its entrance. The Page's Enter is Step 1's
 * entrance; its Exit is the current Step's exit.
 */
export default function AboutPage({ phase, onEnterDone, onExitDone }: PageProps) {
  const column = useRef<HTMLDivElement>(null);
  // The Step scrolled to.
  const [wanted, setWanted] = useState(0);
  // The Step on screen, or null between one Step's exit and the next's entrance.
  const [current, setCurrent] = useState<number | null>(0);

  if (current === null) setCurrent(wanted);

  // Which Step is scrolled to: the snap point covering at least 60% of the screen.
  useEffect(() => {
    const root = column.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setWanted(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      { root, threshold: 0.6 },
    );
    for (const point of root.querySelectorAll('[data-step]')) observer.observe(point);
    return () => observer.disconnect();
  }, []);

  // The latest values, for callbacks that fire after an animation.
  const latest = useRef({ phase, current, onEnterDone, onExitDone });
  useEffect(() => {
    latest.current = { phase, current, onEnterDone, onExitDone };
  });

  const settled = useCallback((step: number, shown: boolean) => {
    const { phase, current, onEnterDone, onExitDone } = latest.current;
    if (step !== current) return;
    if (shown) {
      if (phase === 'entering') onEnterDone();
    } else if (phase === 'exiting') {
      onExitDone();
    } else {
      setCurrent(null); // exit finished: let the wanted Step enter
    }
  }, []);

  // Never let a missed animation event hold up a Navigation.
  useEffect(() => {
    if (phase === 'shown') return;
    const timer = setTimeout(phase === 'entering' ? onEnterDone : onExitDone, SAFETY_MS);
    return () => clearTimeout(timer);
  }, [phase, onEnterDone, onExitDone]);

  const leaving = phase === 'exiting';
  const layer = (i: number) => (i === current ? styles.layer : `${styles.layer} ${styles.idle}`);
  const stepProps = (i: number) => ({
    shown: !leaving && current === i && wanted === i,
    step: i,
    onSettled: settled,
  });
  const { intro, interests } = content.about;

  return (
    <div ref={column} className={styles.column}>
      <div className={styles.stage}>
        <div className={layer(0)}>
          <TextStep text={intro} {...stepProps(0)} />
        </div>
        <div className={layer(1)}>
          <ExperienceStep {...stepProps(1)} />
        </div>
        <div className={layer(2)}>
          <TextStep text={interests} {...stepProps(2)} />
        </div>
        <div className={layer(3)}>
          <PortraitStep {...stepProps(3)} />
        </div>
      </div>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={styles.step} data-step={i} />
      ))}
    </div>
  );
}
