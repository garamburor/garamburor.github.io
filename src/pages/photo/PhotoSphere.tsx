import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '../../components/scramble/scramble';
import { smallPhotoFile, type Photo } from '../../content';
import styles from './Photo.module.css';
import { PhotoViewer } from './PhotoViewer';
import { rotate } from './sphere';
import { SphereMotion } from './sphereMotion';

/** Scroll distance from one photo to the next, in px. One notch of a mouse wheel is about 100. */
const SCROLL_PX = 120;
/** A scroll has ended after this long without a wheel event, in ms. */
const SCROLL_END_MS = 120;
/** How far ahead a swipe is carried by its speed when the finger lifts, in ms, and in photos. */
const FLING_MS = 160;
const MAX_FLING = 3;
/** A press that moves less than this is a click, in px. */
const CLICK_PX = 6;
/** A finger held still this long turns the sphere, whichever way it then moves, in ms. */
const TOUCH_HOLD_MS = 200;

/** The sphere turns on its own again after this long without input, in ms (as the Legacy site). */
const IDLE_MS = 2000;

/** The sphere's radius and the photos' size, as shares of the window's shorter side. */
const RADIUS = { landscape: 0.54, portrait: 0.6 };
const PHOTO_SIZE = { landscape: 0.27, portrait: 0.36 };
/** Distance from the visitor to the sphere's centre, in radii. Closer exaggerates the depth. */
const CAMERA = 2.9;
/** Opacity of a photo at the very back. */
const BACK_OPACITY = 0.3;
interface Press {
  id: number;
  kind: 'undecided' | 'turn' | 'scroll';
  startX: number;
  startY: number;
  startTime: number;
  x: number;
  y: number;
  time: number;
  /** Recent speed, in px per ms */
  speedX: number;
  speedY: number;
}

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * The Photo sphere: small copies of the photos spread over a sphere.
 *
 * - Scrolling (or swiping up and down) brings the next or previous photo to the front.
 * - Dragging (or swiping sideways) turns the sphere freely.
 * - Clicking a photo opens it in the PhotoViewer.
 *
 * It turns on its own from the start, and again once left alone for a while, but
 * not with reduced motion. The photos are plain <img>s that the browser's
 * compositor moves.
 */
export function PhotoSphere({ photos }: { photos: Photo[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [motion] = useState(() => new SphereMotion(photos.length));
  const [focus, setFocus] = useState(0);
  /** The photo open in the viewer, and where on the screen it was clicked. */
  const [open, setOpen] = useState<{ index: number; from: DOMRect } | null>(null);
  /** The sphere's radius on screen, in px. */
  const radius = useRef(1);
  /** Draws the sphere on every frame from now until it stops moving. */
  const wake = useRef(() => {});
  /** Whether the press that is ending was a drag, whose click must not open a photo. */
  const dragged = useRef(false);

  useEffect(() => {
    const element = stage.current!;
    let size = 0;
    let frame = 0;
    let last = 0;

    const draw = () => {
      motion.positions.forEach((position, i) => {
        const button = buttons.current[i];
        if (!button) return;
        const [x, y, z] = rotate(motion.rotation, position);
        const depth = (CAMERA - 1) / (CAMERA - z); // 1 at the front, smaller behind
        const scale = depth * (0.82 + 0.18 * smoothstep(0.75, 1, z));
        button.style.transform =
          `translate(-50%, -50%) translate3d(${(x * radius.current * depth).toFixed(2)}px, ${(-y * radius.current * depth).toFixed(2)}px, 0) ` +
          `scale(${scale.toFixed(4)})`;
        button.style.opacity = (BACK_OPACITY + (1 - BACK_OPACITY) * smoothstep(-1, 0.7, z)).toFixed(
          3,
        );
        button.style.zIndex = String(Math.round((z + 1) * 100));
      });
      setFocus(motion.focus);
    };

    const tick = (now: number) => {
      // Long gaps (a hidden tab, a slow frame) don't make the sphere jump
      const moving = motion.step(Math.min(50, now - last));
      last = now;
      draw();
      frame = moving ? requestAnimationFrame(tick) : 0;
    };

    wake.current = () => {
      if (reducedMotion()) {
        motion.finish();
        draw();
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    // Also runs once when it starts observing
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = element;
      const shape = width > height ? 'landscape' : 'portrait';
      // A tablet in portrait is wide for its height, so it gets a share of the height instead
      const side = shape === 'landscape' ? height : Math.min(width, height * 0.62);
      radius.current = side * RADIUS[shape];
      size = side * PHOTO_SIZE[shape];
      element.style.setProperty('--size', `${size}px`);
      draw();
    });
    observer.observe(element);
    wake.current(); // it starts out turning on its own

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      wake.current = () => {};
    };
  }, [motion]);

  // Scrolling and dragging, anywhere on the window (the Banner floats over the sphere)
  useEffect(() => {
    if (open) return;
    const element = stage.current!;
    let press: Press | null = null;
    let scrollEnd = 0;
    let idle = 0;

    /** Restarts the wait before the sphere turns on its own. */
    const waitForIdle = () => {
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        motion.wander();
        wake.current();
      }, IDLE_MS);
    };
    // The viewer has just closed
    if (!motion.wandering) waitForIdle();

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return; // zooming the page
      event.preventDefault();
      const { deltaX, deltaY, deltaMode } = event;
      const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
      // Firefox can count in lines (3 a notch) or pages instead of px
      const px = delta * [1, 33, 100][deltaMode]!;
      motion.scrollBy(px / SCROLL_PX);
      clearTimeout(scrollEnd);
      scrollEnd = window.setTimeout(() => {
        motion.settle();
        wake.current();
      }, SCROLL_END_MS);
      waitForIdle();
      wake.current();
    };

    const onDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      dragged.current = false;
      clearTimeout(idle); // until the press ends
      motion.hold();
      const { pointerId, clientX: x, clientY: y, timeStamp: time } = event;
      press = {
        id: pointerId,
        kind: 'undecided',
        ...{ startX: x, startY: y, startTime: time },
        ...{ x, y, time, speedX: 0, speedY: 0 },
      };
    };

    const onMove = (event: PointerEvent) => {
      if (!press || event.pointerId !== press.id) return;
      const { clientX, clientY, timeStamp } = event;

      if (press.kind === 'undecided') {
        const right = Math.abs(clientX - press.startX);
        const down = Math.abs(clientY - press.startY);
        if (Math.hypot(right, down) < CLICK_PX) return;
        const held = timeStamp - press.startTime > TOUCH_HOLD_MS;
        press.kind = event.pointerType === 'touch' && !held && down > right ? 'scroll' : 'turn';
        dragged.current = true;
        element.setPointerCapture(press.id);
        element.classList.add(styles.dragging!);
      }

      const dx = clientX - press.x;
      const dy = clientY - press.y;
      const ms = Math.max(1, timeStamp - press.time);
      press.speedX += (dx / ms - press.speedX) * 0.4;
      press.speedY += (dy / ms - press.speedY) * 0.4;
      Object.assign(press, { x: clientX, y: clientY, time: timeStamp });

      // The front of the sphere stays under the pointer
      if (press.kind === 'turn') motion.drag(dx / radius.current, dy / radius.current);
      else motion.scrollBy(-dy / SCROLL_PX);
      wake.current();
    };

    const onUp = (event: PointerEvent) => {
      if (!press || event.pointerId !== press.id) return;
      const { kind, speedX, speedY, time } = press;
      press = null;
      waitForIdle();
      element.classList.remove(styles.dragging!);
      // Held still before letting go: no glide
      const still = event.timeStamp - time > 80 || event.type === 'pointercancel';
      if (kind === 'turn') {
        const k = still ? 0 : 1 / radius.current;
        motion.release(speedX * k, speedY * k);
      } else if (kind === 'scroll') {
        const fling = still ? 0 : (-speedY * FLING_MS) / SCROLL_PX;
        motion.scrollBy(Math.min(MAX_FLING, Math.max(-MAX_FLING, fling)));
        motion.settle();
      }
      wake.current();
    };

    const onKey = (event: KeyboardEvent) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      motion.focusBy(step);
      waitForIdle();
      wake.current();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(scrollEnd);
      clearTimeout(idle);
      window.removeEventListener('wheel', onWheel);
      element.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
    };
  }, [motion, open]);

  const openPhoto = (index: number) => {
    setOpen({ index, from: buttons.current[index]!.getBoundingClientRect() });
    // Bring it to the front behind the viewer, so scrolling carries on from it
    motion.focusOn(index);
    wake.current();
  };

  /** The place in Focus, which the open photo shrinks back to. The sphere may still be turning to it. */
  const focusRect = () => {
    const { left, top, width, height } = stage.current!.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = buttons.current[open!.index]!;
    return new DOMRect(
      left + (width - offsetWidth) / 2,
      top + (height - offsetHeight) / 2,
      offsetWidth,
      offsetHeight,
    );
  };

  return (
    <>
      <div ref={stage} className={styles.sphere}>
        {photos.map((photo, i) => (
          <button
            key={photo.name}
            ref={(element) => {
              buttons.current[i] = element;
            }}
            type="button"
            className={`${styles.photo} ${i === open?.index ? styles.opened : ''}`}
            style={{ '--root': Math.sqrt(photo.width / photo.height) } as CSSProperties}
            tabIndex={i === focus ? 0 : -1}
            onClick={(event) => {
              // A click from the keyboard has detail 0 and never ends a drag
              if (event.detail === 0 || !dragged.current) openPhoto(i);
            }}
          >
            <img src={smallPhotoFile(photo)} alt={photo.alt} draggable={false} decoding="async" />
          </button>
        ))}
      </div>
      {open && (
        <PhotoViewer
          photo={photos[open.index]!}
          from={open.from}
          backTo={focusRect}
          onClosed={() => {
            setOpen(null);
            buttons.current[open.index]?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
