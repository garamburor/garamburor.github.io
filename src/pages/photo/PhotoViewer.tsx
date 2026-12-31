import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '../../components/scramble/scramble';
import { photoFile, smallPhotoFile, type Photo } from '../../content';
import styles from './Photo.module.css';

const ZOOM = { duration: 450, easing: 'cubic-bezier(0.3, 0, 0.1, 1)', fill: 'forwards' } as const;
/** How much of the background colour covers the site: the rest shows at 50%. */
const FADE = '0.5';

interface PhotoViewerProps {
  photo: Photo;
  /** Where the photo was on the screen when it was clicked. */
  from: DOMRect;
  /** The colour of the photo's square. */
  squareColor: string;
  /** How far the square had turned into the photo when it was clicked, 0 to 1. */
  shown: number;
  /** The Page is Exiting: close now. */
  leaving: boolean;
  /** Where it goes back to. Asked when closing: the window may have been resized. */
  backTo: () => DOMRect;
  onClosed: () => void;
}

/**
 * One photo at 85% of the screen, zoomed out of its place on the Photo sphere,
 * which stays visible behind it at half its opacity.
 * A click, Escape, Backspace, Enter or Space zooms it back.
 *
 * The small copy zooms in at once. The full photo covers it as soon as it has
 * loaded, and is dropped on closing, so only one is ever in memory.
 */
export function PhotoViewer({
  photo,
  from,
  squareColor,
  shown,
  leaving,
  backTo,
  onClosed,
}: PhotoViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const [zoomed, setZoomed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  /** The transform that makes the open photo cover `rect`. */
  const over = (rect: DOMRect) => {
    const { offsetWidth } = frame.current!;
    const x = rect.left + rect.width / 2 - window.innerWidth / 2;
    const y = rect.top + rect.height / 2 - window.innerHeight / 2;
    const scale = rect.width / offsetWidth;
    return `translate(${x}px, ${y}px) scale(${scale})`;
  };

  const zoom = (transforms: string[], opacities: string[]) => {
    const options = { ...ZOOM, duration: reducedMotion() ? 0 : ZOOM.duration };
    backdrop.current!.animate({ opacity: opacities }, options);
    return frame.current!.animate({ transform: transforms }, options);
  };

  // Before the first paint, so the photo never flashes at full size
  useLayoutEffect(() => {
    dialog.current!.showModal();
    const animation = zoom([over(from), 'none'], ['0', FADE]);
    animation.onfinish = () => setZoomed(true);
    return () => animation.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opens once
  }, []);

  // Swap in the full photo only when it can be drawn at once
  useEffect(() => {
    const image = new Image();
    let cancelled = false;
    image.src = photoFile(photo);
    image.decode().then(
      () => !cancelled && setLoaded(true),
      () => undefined, // offline: the small copy stays
    );
    return () => {
      cancelled = true;
      image.src = '';
    };
  }, [photo]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    // Closing can interrupt the opening: start from where both are now
    const transform = getComputedStyle(frame.current!).transform;
    const { opacity } = getComputedStyle(backdrop.current!);
    zoom([transform, over(backTo())], [opacity, '0']).onfinish = onClosed;
  };

  useEffect(() => {
    if (leaving) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the Exit starts
  }, [leaving]);

  return (
    <dialog
      ref={dialog}
      className={styles.viewer}
      aria-label={photo.alt}
      onClick={close}
      onKeyDown={(event) => {
        if (!['Enter', ' ', 'Backspace'].includes(event.key)) return;
        event.preventDefault();
        close();
      }}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      // The browser can close it by itself, such as on a second Escape
      onClose={onClosed}
    >
      <div ref={backdrop} className={styles.backdrop} />
      <div
        ref={frame}
        className={`${styles.frame} ${styles.morph}`}
        style={
          {
            '--ratio': photo.width / photo.height,
            '--root': Math.sqrt(photo.width / photo.height),
            '--square-color': squareColor,
            '--shown-from': shown,
          } as CSSProperties
        }
      >
        <img
          src={smallPhotoFile(photo)}
          className={styles.picture}
          alt={photo.alt}
          draggable={false}
        />
        <div className={styles.square} />
        {zoomed && loaded && (
          <img src={photoFile(photo)} className={styles.full} alt="" draggable={false} />
        )}
      </div>
    </dialog>
  );
}
