import { useEffect, useRef, useState } from 'react';
import { P5Sketch } from '../../components/P5Sketch';
import { content } from '../../content';
import { portrait } from '../../sketches/portrait';
import styles from './About.module.css';
import { FADE, type StepProps } from './types';

/**
 * Step 4: the ASCII Portrait. The sketch only exists while the Step is shown,
 * so it costs nothing while you read the other Steps. Hovering it reveals the
 * real photo.
 */
export function PortraitStep({ shown, step, onSettled }: StepProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [running, setRunning] = useState(false);

  // Start the sketch as soon as the Step is shown.
  if (shown && !running) setRunning(true);

  useEffect(() => {
    const el = wrapper.current;
    if (!el || !running) return;
    const animation = el.animate({ opacity: shown ? [0, 1] : [1, 0] }, FADE);
    animation.finished
      .then(() => {
        if (!shown) setRunning(false); // remove the sketch once faded out
        onSettled(step, shown);
      })
      .catch(() => undefined);
    return () => animation.cancel();
  }, [shown, running, step, onSettled]);

  const { image, alt } = content.about.portrait;

  return (
    <div ref={wrapper} className={styles.portrait}>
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
