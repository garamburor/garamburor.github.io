import type { Ref } from 'react';
import styles from './About.module.css';
import { ScrambleText } from '../../components/scramble/ScrambleText';

/** Steps 1 and 3: a paragraph. Its Reveal and Conceal follow the scroll (see AboutPage). */
export function TextStep({ text, ref }: { text: string; ref: Ref<HTMLParagraphElement> }) {
  return (
    <p ref={ref} className={styles.text}>
      <ScrambleText text={text} />
    </p>
  );
}
