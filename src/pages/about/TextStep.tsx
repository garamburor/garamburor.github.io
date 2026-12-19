import { useEffect, useRef } from 'react';
import styles from './About.module.css';
import { FADE, type StepProps } from './types';

/** Steps 1 and 3: a paragraph that fades in when shown and out when hidden. */
export function TextStep({ text, shown, step, onSettled }: StepProps & { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  /** The running fade. Kept across renders so the next fade can start where it left off. */
  const fade = useRef<Animation | null>(null);

  useEffect(() => {
    const el = paragraph.current;
    if (!el) return;
    // Read the opacity before stopping the previous fade: cancelling it would
    // drop its `fill` and snap the paragraph back to the CSS `opacity: 0`.
    const from = Number(getComputedStyle(el).opacity);
    const to = shown ? 1 : 0;
    fade.current?.cancel();
    fade.current = null;
    // Already where it should be (e.g. a Step that starts hidden): nothing to animate.
    if (from === to) return;

    const animation = el.animate({ opacity: [from, to] }, FADE);
    fade.current = animation;
    animation.finished.then(() => onSettled(step, shown)).catch(() => undefined);
  }, [shown, step, onSettled]);

  // Stop the fade only when the Step goes away.
  useEffect(() => () => fade.current?.cancel(), []);

  return (
    <p ref={paragraph} className={styles.text}>
      {text}
    </p>
  );
}
