import styles from './Placeholder.module.css';
import type { PageProps } from './types';
import { useInstantTransitions } from './useInstantTransitions';

/** Placeholder: the Photo Page is ported in Stage 6. */
export default function PhotoPage(props: PageProps) {
  useInstantTransitions(props);
  return <section className={styles.placeholder}>Photo Page (ported in Stage 6)</section>;
}
