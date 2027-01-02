import { useLayoutEffect, useRef } from 'react';
import { useScroller } from '../navigation/ScrollerContext';
import { clamp, pageAt, pagePresence } from '../navigation/scrollTrack';
import { motif } from '../sketches/motif';
import styles from './Banner.module.css';
import { CanvasSketch } from './CanvasSketch';
import { reducedMotion } from './scramble/scramble';

interface BannerProps {
  /** Text to show, e.g. "WORK". The first "O" is replaced by the Motif. */
  text: string;
  /** True during the Banner's Conceal (both halves shrink to nothing). */
  concealed: boolean;
  /** True while the scroll opens and closes it, along with the Page. */
  scrolled: boolean;
  /** True where the Page under the Banner is dragged and clicked through its letters. */
  clickThrough: boolean;
}

/** The Banner is closed while less than this much of its Page shows. */
const CLOSED_UNTIL = 0.4;

/** The large split word at the top, with the Motif in place of its "O". */
export function Banner({ text, concealed, scrolled, clickThrough }: BannerProps) {
  // "WORK" -> ["W", "RK"]; "4O4" -> ["4", "4"]
  const [before = '', after = ''] = text.split(/O(.*)/s);

  const banner = useRef<HTMLDivElement>(null);
  const scroller = useScroller();
  useLayoutEffect(() => {
    const element = banner.current;
    if (!scrolled || !element) return;
    const sides = [...element.querySelectorAll<HTMLElement>(`.${styles.side}`)];
    const fades = reducedMotion();
    const follow = () => {
      const { position } = scroller;
      const shown = pagePresence(position, pageAt(position));
      const x = clamp((shown - CLOSED_UNTIL) / (1 - CLOSED_UNTIL));
      const open = x * x * (3 - 2 * x);
      if (fades) element.style.opacity = String(open);
      // Of their own width, which their `max-width` is far beyond when open
      else for (const side of sides) side.style.maxWidth = `${open * side.scrollWidth}px`;
    };
    for (const part of [element, ...sides]) part.style.transition = 'none';
    follow();
    const stop = scroller.subscribe(follow);
    return () => {
      stop();
      for (const part of [element, ...sides]) {
        part.style.transition = part.style.maxWidth = part.style.opacity = '';
      }
    };
  }, [scrolled, scroller]);

  return (
    <div
      ref={banner}
      className={`${styles.banner} ${concealed ? styles.concealed : ''} ${clickThrough ? styles.clickThrough : ''}`}
      role="presentation"
    >
      <span className={styles.side}>{before}</span>
      <CanvasSketch sketch={motif} className={styles.motif} />
      <span className={styles.side}>{after}</span>
    </div>
  );
}
