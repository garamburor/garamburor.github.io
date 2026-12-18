import { useEffect, useRef } from 'react';
import styles from './About.module.css';
import { FADE, type StepProps } from './types';

/** Steps 1 and 3: a paragraph that fades in when shown and out when hidden. */
export function TextStep({ text, shown, step, onSettled }: StepProps & { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = paragraph.current;
    if (!el) return;
    // Already where it should be (e.g. a Step that starts hidden).
    const target = shown ? 1 : 0;
    if (Number(getComputedStyle(el).opacity) === target) {
      onSettled(step, shown); // nothing to animate, but still report it
      return;
    }

    const animation = el.animate({ opacity: shown ? [0, 1] : [1, 0] }, FADE);
    animation.finished.then(() => onSettled(step, shown)).catch(() => undefined);
    return () => animation.cancel();
  }, [shown, step, onSettled]);

  return (
    <p ref={paragraph} className={styles.text}>
      {text}
    </p>
  );
}
