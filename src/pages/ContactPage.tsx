import styles from './Placeholder.module.css';
import type { PageProps } from './types';
import { useInstantTransitions } from './useInstantTransitions';

/** Placeholder: the Contact Page is ported in Stage 3. */
export default function ContactPage(props: PageProps) {
  useInstantTransitions(props);
  return <section className={styles.placeholder}>Contact Page (ported in Stage 3)</section>;
}
