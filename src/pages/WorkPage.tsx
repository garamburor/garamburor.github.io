import { Link } from 'react-router';
import { usePreloader } from '../navigation/PreloaderContext';
import styles from './Placeholder.module.css';
import type { PageProps } from './types';
import { useInstantTransitions } from './useInstantTransitions';

/** Placeholder: the Work Page is ported in Stage 5. The link stands in for the Instax stack. */
export default function WorkPage(props: PageProps) {
  useInstantTransitions(props);
  const preloader = usePreloader();
  return (
    <section className={styles.placeholder}>
      <span>Work Page (ported in Stage 5)</span>
      <Link to="/photo" onPointerEnter={() => preloader.request('photo')}>
        Instax stack stand-in: go to Photo
      </Link>
    </section>
  );
}
