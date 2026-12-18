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
 * About: four full-screen Steps in a column that scrolls and snaps to one Step
 * at a time (native CSS scroll-snap, no scroll faking).
 *
 * The Step in view is "shown" and plays its entrance; the others are hidden.
 * The Page's Enter is Step 1's entrance; its Exit is the shown Step's exit.
 */
export default function AboutPage({ phase, onEnterDone, onExitDone }: PageProps) {
  const column = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  // Which Step is in view: the one covering at least 60% of the screen.
  useEffect(() => {
    const root = column.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      { root, threshold: 0.6 },
    );
    for (const step of root.children) observer.observe(step);
    return () => observer.disconnect();
  }, []);

  // The latest values, for callbacks that fire after an animation.
  const latest = useRef({ phase, active, onEnterDone, onExitDone });
  useEffect(() => {
    latest.current = { phase, active, onEnterDone, onExitDone };
  });

  const settled = useCallback((step: number, shown: boolean) => {
    const { phase, active, onEnterDone, onExitDone } = latest.current;
    if (step !== active) return;
    if (shown && phase === 'entering') onEnterDone();
    if (!shown && phase === 'exiting') onExitDone();
  }, []);

  // Never let a missed animation event hold up a Navigation.
  useEffect(() => {
    if (phase === 'shown') return;
    const timer = setTimeout(phase === 'entering' ? onEnterDone : onExitDone, SAFETY_MS);
    return () => clearTimeout(timer);
  }, [phase, onEnterDone, onExitDone]);

  const leaving = phase === 'exiting';
  const stepProps = (i: number) => ({
    shown: !leaving && active === i,
    step: i,
    onSettled: settled,
  });
  const { intro, interests } = content.about;

  return (
    <div ref={column} className={styles.column}>
      <section className={styles.step} data-step={0}>
        <TextStep text={intro} {...stepProps(0)} />
      </section>
      <section className={styles.step} data-step={1}>
        <ExperienceStep {...stepProps(1)} />
      </section>
      <section className={styles.step} data-step={2}>
        <TextStep text={interests} {...stepProps(2)} />
      </section>
      <section className={styles.step} data-step={3}>
        <PortraitStep {...stepProps(3)} />
      </section>
    </div>
  );
}
