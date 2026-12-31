import { useState, type KeyboardEvent } from 'react';
import { useViewSize } from './useViewSize';
import { Window } from './Window';
import { keepInView, photoRect, type Rect } from './windowRect';
import styles from './Finder.module.css';

/** A photo that was pressed, with the others of its project. */
export interface OpenPhoto {
  /** Different for each press */
  key: number;
  tiles: HTMLElement[];
  index: number;
}

interface PreviewWindowProps {
  photo: OpenPhoto;
  /** The project's name: the title of photos without a caption. */
  name: string;
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
}

const imageOf = (tile: HTMLElement) => tile.querySelector('img')!;

/** A tile's proportions (width / height); 4:3 while its photo hasn't loaded. */
function ratioOf(tile: HTMLElement) {
  const { naturalWidth, naturalHeight } = imageOf(tile);
  return naturalWidth && naturalHeight ? naturalWidth / naturalHeight : 4 / 3;
}

/**
 * The photos of a project one at a time, in a window like Preview's. It fits
 * each photo, as large as those opened on the Photo Page.
 */
export function PreviewWindow({ photo, name, closing, onClose, onClosed }: PreviewWindowProps) {
  const { tiles } = photo;
  const { size, sheet } = useViewSize();
  const [index, setIndex] = useState(photo.index);
  const [ratio, setRatio] = useState(() => ratioOf(tiles[photo.index]!));
  /** Null until this photo's window is moved or resized */
  const [moved, setMoved] = useState<Rect | null>(null);
  const [fullScreen, setFullScreen] = useState(false);

  const tile = tiles[index]!;
  const caption = tile.querySelector('span')?.textContent;

  const go = (by: 1 | -1) => {
    const next = (index + by + tiles.length) % tiles.length;
    setIndex(next);
    setRatio(ratioOf(tiles[next]!));
    setMoved(null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : null;
    if (!by || tiles.length < 2) return;
    event.preventDefault();
    go(by);
  };

  const arrow = (by: 1 | -1) => (
    <button
      type="button"
      className={`${styles.back} ${by === 1 ? styles.next : ''}`}
      aria-label={by === 1 ? 'Next photo' : 'Previous photo'}
      onClick={() => go(by)}
    >
      <svg viewBox="0 0 10 16" aria-hidden="true">
        <polyline points="8,1.5 2,8 8,14.5" />
      </svg>
    </button>
  );

  return (
    <Window
      label={`Photo: ${caption ?? name}`}
      rect={keepInView(moved ?? photoRect(ratio, size), size)}
      onRect={setMoved}
      fullScreen={fullScreen}
      onFullScreen={setFullScreen}
      size={size}
      sheet={sheet}
      origin={() => imageOf(tile).getBoundingClientRect()}
      closing={closing}
      onClose={onClose}
      onClosed={(hadFocus) => {
        onClosed();
        if (hadFocus) tile.focus({ preventScroll: true });
      }}
      onKeyDown={onKeyDown}
      takesFocus
      bar={
        <>
          <span className={styles.title}>{caption ?? name}</span>
          {tiles.length > 1 && (
            <>
              {arrow(-1)}
              <span className={styles.count}>
                {index + 1} of {tiles.length}
              </span>
              {arrow(1)}
            </>
          )}
        </>
      }
    >
      <div className={styles.preview}>
        <img
          key={index}
          src={imageOf(tile).src}
          alt={caption ?? `${name}, photo ${index + 1}`}
          draggable={false}
          onLoad={({ currentTarget }) =>
            setRatio(currentTarget.naturalWidth / currentTarget.naturalHeight)
          }
        />
      </div>
    </Window>
  );
}
