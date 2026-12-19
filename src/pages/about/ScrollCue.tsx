import type { Ref } from 'react';
import styles from './About.module.css';

interface ScrollCueProps {
  /** Glides to the next Step's Hold. */
  onClick: () => void;
  ref: Ref<HTMLButtonElement>;
}

/**
 * The Scroll cue: a thin chevron at the bottom of About that tells the visitor
 * there is more to scroll. It fades out with the Portrait's Reveal.
 */
export function ScrollCue({ onClick, ref }: ScrollCueProps) {
  return (
    <button ref={ref} type="button" className={styles.cue} onClick={onClick} aria-label="Next">
      <svg className={styles.chevron} viewBox="0 0 24 12" aria-hidden="true">
        <polyline points="1,1 12,11 23,1" />
      </svg>
    </button>
  );
}
