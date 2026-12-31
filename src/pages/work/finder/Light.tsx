import type { Ref } from 'react';
import styles from './Finder.module.css';

/** The symbols of macOS, in a circle 12 wide. */
const SYMBOLS = {
  close: <path d="M3.6 3.6L8.4 8.4M8.4 3.6L3.6 8.4" />,
  minimize: <path d="M2.9 6H9.1" />,
  // Two triangles pointing outwards, or inwards to leave full screen
  full: <path className={styles.solid} d="M3.2 3.2H7.3L3.2 7.3ZM8.8 8.8H4.7L8.8 4.7Z" />,
  exitFull: <path className={styles.solid} d="M5.6 5.6H1.9L5.6 1.9ZM6.4 6.4H10.1L6.4 10.1Z" />,
};

interface LightProps {
  ref?: Ref<HTMLButtonElement>;
  symbol: keyof typeof SYMBOLS;
  label: string;
  onClick: () => void;
}

/** One of the round buttons in the corner of a window. */
export function Light({ ref, symbol, label, onClick }: LightProps) {
  return (
    <button
      ref={ref}
      type="button"
      className={styles.light}
      data-light={symbol}
      aria-label={label}
      onClick={onClick}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true">
        {SYMBOLS[symbol]}
      </svg>
    </button>
  );
}
