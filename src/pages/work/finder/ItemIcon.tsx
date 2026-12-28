import type { Item } from './items';
import styles from './Finder.module.css';

/** An item's icon: a folder, or a sheet of paper. */
export function ItemIcon({ type }: { type: Item['type'] }) {
  return (
    <svg className={styles.icon} viewBox="0 0 64 56" aria-hidden="true">
      {type === 'folder' ? (
        <>
          <path
            className={styles.folderBack}
            d="M4 10a4 4 0 0 1 4-4H23a4 4 0 0 1 3 1.4L30 12H56a4 4 0 0 1 4 4V46a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z"
          />
          <rect className={styles.folderFront} x="4" y="17" width="56" height="34" rx="4" />
        </>
      ) : (
        <>
          <path
            className={styles.paper}
            d="M14 5a2 2 0 0 1 2-2H38L50 15V51a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2Z"
          />
          <path className={styles.paperFold} d="M38 3V13a2 2 0 0 0 2 2H50Z" />
          {type === 'project' ? (
            <>
              <rect className={styles.paperPicture} x="19" y="20" width="26" height="14" rx="1" />
              <path className={styles.paperLines} d="M20 40H44M20 45H36" />
            </>
          ) : (
            <path className={styles.paperLines} d="M20 22H44M20 28H41M20 34H44M20 40H38M20 46H30" />
          )}
        </>
      )}
    </svg>
  );
}
