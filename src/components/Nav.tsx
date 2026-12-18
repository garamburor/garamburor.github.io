import type { PointerEvent } from 'react';
import { Link } from 'react-router';
import { navPages, pages, type PageId } from '../pages';
import { usePreloader } from '../navigation/PreloaderContext';
import styles from './Nav.module.css';

interface NavProps {
  /** Page whose link is blurred and disabled (none on Photo and Not Found). */
  current: PageId;
  onPreview: (page: PageId) => void;
  onPreviewEnd: () => void;
}

/** A touch "hover" is really the start of a tap: it must not trigger a Preview. */
const isRealHover = (event: PointerEvent) => event.pointerType !== 'touch';

export function Nav({ current, onPreview, onPreviewEnd }: NavProps) {
  const preloader = usePreloader();

  return (
    <nav className={styles.nav}>
      <ul className={styles.links}>
        {navPages.map((id) => {
          const active = id === current;
          return (
            <li key={id}>
              <Link
                to={pages[id].path!}
                className={`${styles.link} ${active ? styles.active : ''}`}
                aria-current={active ? 'page' : undefined}
                tabIndex={active ? -1 : undefined}
                onPointerEnter={(event) => {
                  void preloader.request(id).catch(() => undefined);
                  if (isRealHover(event)) onPreview(id);
                }}
                onPointerLeave={(event) => {
                  if (isRealHover(event)) onPreviewEnd();
                }}
              >
                {pages[id].banner}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
