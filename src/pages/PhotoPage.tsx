import { P5Sketch } from '../components/P5Sketch';
import { carousel } from '../sketches/carousel';
import styles from './photo/Photo.module.css';
import type { PageProps } from './types';
import { useInstantTransitions } from './useInstantTransitions';

/**
 * Photo: the Carousel fills the Page. Reached from the Instax stack on Work.
 * Exit and Enter are instant, as on the Legacy site.
 */
export default function PhotoPage(props: PageProps) {
  useInstantTransitions(props);
  return <P5Sketch sketch={carousel} className={styles.carousel} />;
}
