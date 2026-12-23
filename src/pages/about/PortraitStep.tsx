import type { Ref } from 'react';
import { P5Sketch } from '../../components/P5Sketch';
import { content } from '../../content';
import { portrait } from '../../sketches/portrait';
import styles from './About.module.css';

interface PortraitStepProps {
  /** True from the start of the Portrait's Reveal; the sketch only exists while it is. */
  running: boolean;
  ref: Ref<HTMLDivElement>;
}

/**
 * Step 4: the ASCII Portrait. Its Reveal follows the scroll (see AboutPage).
 * Hovering it reveals the real photo.
 */
export function PortraitStep({ running, ref }: PortraitStepProps) {
  const { image, alt } = content.about.portrait;

  return (
    <div ref={ref} className={styles.portrait}>
      {running && (
        <>
          <P5Sketch sketch={portrait} className={styles.sketch} />
          <div className={styles.frame}>
            <img className={styles.photo} src={image} alt={alt} />
          </div>
        </>
      )}
    </div>
  );
}
