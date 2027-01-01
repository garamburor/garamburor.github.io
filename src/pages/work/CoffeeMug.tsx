import type { Ref } from 'react';
import { content } from '../../content';
import styles from './Work.module.css';

interface CoffeeMugProps {
  ref: Ref<HTMLDivElement>;
  concealed: boolean;
  onClick: () => void;
  /** Pressed with the keyboard, which also goes into the Sequencer's grid. */
  onEnter: () => void;
}

/**
 * The Coffee mug: seen from above like everything else on Work, peeking in from
 * the window's top left corner, with a tooltip on hover. Clicking it starts the
 * Sequencer with a random sequence. While `concealed` it is back outside that
 * corner, clear of the Sequencer's stop square.
 *
 * Drawn in millimetres. The viewBox starts at the window's corner, so whatever
 * is left of or above 0 is outside the window.
 */
export function CoffeeMug({ ref, concealed, onClick, onEnter }: CoffeeMugProps) {
  return (
    <div
      ref={ref}
      className={styles.mug}
      data-concealed={concealed}
      role="button"
      aria-label="Coffee mug: play a random sequence"
      // While it is away, SequencerKeys takes its place
      tabIndex={concealed ? -1 : 0}
      data-key-item={concealed ? undefined : 1}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (!event.repeat) onEnter();
      }}
    >
      <svg className={styles.mugDrawing} viewBox="0 0 43 72" aria-hidden="true">
        <g transform="translate(2 2)">
          {/* Handle, turned so that it stays inside the window */}
          <rect
            className={styles.mugChina}
            x="-6"
            y="30"
            width="12"
            height="38"
            rx="5"
            transform="rotate(-9)"
          />
          <circle className={styles.mugChina} r="40" />
          {/* The inside wall, then the coffee with its lighter edge and bubbles */}
          <circle r="36.5" fill="#d0c9bc" />
          <circle r="35.5" fill="#8a5630" />
          <circle r="34" fill="#4b2a1a" />
          <g fill="none" stroke="#8a5630" strokeWidth="0.5">
            <circle cx="28.5" cy="13" r="1.6" />
            <circle cx="26" cy="16.6" r="1" />
            <circle cx="29.3" cy="9.6" r="0.7" />
          </g>
        </g>
      </svg>
      <div className={`${styles.tooltip} ${styles.mugTooltip}`}>{content.work.mugTooltip}</div>
    </div>
  );
}
