import styles from './Scramble.module.css';
import { CHAR_ATTRIBUTE } from './scramble';

/**
 * Text split into one span per letter, so `scramble()` can swap each letter
 * for a random one during the Reveal. One wrapping span keeps it a single box
 * (About's Steps 1 and 3 lay their text out with flexbox).
 */
export function ScrambleText({ text }: { text: string }) {
  return (
    <span>
      {Array.from(text).map((char, i) =>
        char === ' ' ? (
          ' '
        ) : (
          <span key={i} className={styles.char} {...{ [CHAR_ATTRIBUTE]: '' }}>
            {char}
          </span>
        ),
      )}
    </span>
  );
}
