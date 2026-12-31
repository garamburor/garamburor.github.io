import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '../../components/scramble/scramble';
import { smallPhotoFile, type Photo } from '../../content';
import { useNavigate } from 'react-router';
import { pages } from '../../pages';
import { hasModifier } from '../../navigation/useItemKeys';
import { isZoomed } from '../../navigation/pageZoom';
import type { PageId } from '../../pages';
import type { PageProps } from '../types';
import styles from './Photo.module.css';
import { pageCover } from './pageCover';
import {
  flightProgress,
  PHOTO_COVERED_MS,
  PHOTO_ENTER_MS,
  PHOTO_EXIT_MS,
  PHOTO_FADE_MS,
  squareFade,
} from './photoFlight';
import { windowGrid } from '../../sketches/sequencerGrid';
import { cssColor, photoSquareColor, photoSquareRects, usesPhotoSquares } from './squareCells';
import { PhotoViewer } from './PhotoViewer';
import { isOneStep, rotate } from './sphere';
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
/** The same for a square, which fades less to keep its colour. */
const SQUARE_BACK_OPACITY = 0.8;
/** How long a square takes to turn into its photo, or back, and all of them back on the Exit, in ms. */
const MORPH_MS = 800;
const EXIT_MORPH_MS = 400;
/** The Photo squares flying to or from the sphere. */
interface Flight {
  direction: 'enter' | 'exit';
  /** Since it started, in ms. Below 0 the squares are fading in on the grid. */
  time: number;
  onDone: () => void;
}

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

/**
 * Whether the Exit to a Page ends with the window covered in its background. On
 * the way to Work, or back to Photo itself, the squares are left on the grid.
 */
const needsCover = (to: PageId) => to !== 'work' && to !== 'photo';

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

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
 * The photo in Focus and those one step from it are shown; the others are coloured
 * squares. On the Enter all of them start as squares on the Sequencer's grid
 * (squareCells.ts) and fly to their places: coming from Work they are the ones
 * left of its Exit, otherwise they fade in first. On the Exit they turn into
 * squares and fly back to the grid. Work's Enter takes over from there; to any
 * other Page, more squares fill the window until its background covers it all.
 * With reduced motion the Enter and Exit are instant.
 *
 * It turns on its own from the start, and again once left alone for a while, but
 * not with reduced motion. The photos are plain <img>s that the browser's
 * compositor moves.
 */
export function PhotoSphere({
  photos,
  phase,
  from,
  to,
  onEnterDone,
  onExitDone,
}: PageProps & { photos: Photo[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const coverCanvas = useRef<HTMLCanvasElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [motion] = useState(() => new SphereMotion(photos.length));
  const navigate = useNavigate();
  const [focus, setFocus] = useState(0);
  /** Whether the arrow keys are turning the sphere: the photo in Focus then has the browser's focus. */
  const byKey = useRef(false);
  /** The photo open in the viewer, where on the screen it was clicked, and how much of a photo it was (0 is a square). */
  const [open, setOpen] = useState<{ index: number; from: DOMRect; shown: number } | null>(null);
  /** The sphere's radius on screen, in px. */
  const radius = useRef(1);
  /** Draws the sphere on every frame from now until it stops moving. */
  const wake = useRef(() => {});
  /** The Photo squares' flight under way. After an Exit it stays, holding them on the grid. */
  const flight = useRef<Flight | null>(
    phase === 'entering' && !reducedMotion()
      ? {
          direction: 'enter',
          time: usesPhotoSquares(from, 'photo') ? 0 : -PHOTO_FADE_MS,
          onDone: () => {},
        }
      : null,
  );
  /** Page the visitor is heading to now: a click during the Exit can still change it. */
  const heading = useRef(to);
  useLayoutEffect(() => {
    heading.current = to;
  }, [to]);
  /** Whether the press that is ending was a drag, whose click must not open a photo. */
  const dragged = useRef(false);

  // Before the first paint, so the squares never leave the screen
  useLayoutEffect(() => {
    const element = stage.current!;
    const cover = pageCover(coverCanvas.current!);
    /** The Page whose background the cover's squares settle to */
    let coverPage: PageId = 'photo';
    let size = 1;
    let frame = 0;
    let last = 0;

    /** How far each square has turned into its photo, 0 to 1. Unknown until the first draw. */
    const shown: (number | undefined)[] = [];

    /** Draws the sphere `ms` later. Returns whether any square is still turning into its photo, or back. */
    const draw = (ms = 0): boolean => {
      const flying = flight.current;
      const side = windowGrid().squareSize;
      const rects = flying && photoSquareRects();
      const morph = ms / (flying?.direction === 'exit' ? EXIT_MORPH_MS : MORPH_MS);
      let morphing = false;
      const inFocus = motion.focus;
      motion.positions.forEach((position, i) => {
        const button = buttons.current[i];
        if (!button) return;
        const [x, y, z] = rotate(motion.rotation, position);
        const depth = (CAMERA - 1) / (CAMERA - z); // 1 at the front, smaller behind
        const photoScale = depth * (0.82 + 0.18 * smoothstep(0.75, 1, z));
        let right = x * radius.current * depth;
        let down = -y * radius.current * depth;
        let squareOpacity = mix(SQUARE_BACK_OPACITY, 1, smoothstep(-1, 0.7, z));
        let square = i !== inFocus && !isOneStep(position, motion.positions[inFocus]!);

        if (flying && rects) {
          // Between its cell of the grid and its place on the sphere
          const { left, top } = rects[i]!;
          const there = flightProgress(flying.direction, flying.time, i, photos.length);
          right = mix(left + side / 2 - element.clientWidth / 2, right, there);
          down = mix(top + side / 2 - element.clientHeight / 2, down, there);
          squareOpacity = mix(1, squareOpacity, there);
          if (flying.direction === 'enter') {
            squareOpacity *= squareFade(flying.time, i, photos.length);
          }
          square ||= flying.direction === 'exit' || there < 0.9;
        }

        // A square keeps its size on the grid, and grows only as it turns into its photo
        const goal = square ? 0 : 1;
        const before = shown[i] ?? goal;
        const now = goal ? Math.min(1, before + morph) : Math.max(0, before - morph);
        shown[i] = now;
        if (now !== goal) morphing = true;
        const photo = smoothstep(0, 1, now);
        const scale = mix(side / size, photoScale, photo);
        const photoOpacity = mix(BACK_OPACITY, 1, smoothstep(-1, 0.7, z));
        const opacity = mix(squareOpacity, photoOpacity, photo);

        button.style.transform =
          `translate(-50%, -50%) translate3d(${right.toFixed(2)}px, ${down.toFixed(2)}px, 0) ` +
          `scale(${scale.toFixed(4)})`;
        button.style.opacity = opacity.toFixed(3);
        button.style.zIndex = String(Math.round((z + 1) * 100));
        button.style.setProperty('--shown', photo.toFixed(3));
      });
      const covering = flying?.direction === 'exit' && flying.time > PHOTO_EXIT_MS;
      if (covering) {
        // Taking the squares away again, they keep the colour they had settled to
        if (needsCover(heading.current)) coverPage = heading.current;
        cover.draw(flying.time - PHOTO_EXIT_MS, coverPage);
      } else {
        cover.clear();
      }
      // The cover draws the Photo squares too; these would show around their edges
      element.style.visibility = covering ? 'hidden' : '';
      setFocus(inFocus);
      return morphing;
    };

    const tick = (now: number) => {
      // Long gaps (a hidden tab, a slow frame) don't make the sphere jump
      const ms = Math.min(50, now - last);
      last = now;
      const moving = motion.step(ms);
      const flying = flight.current;
      let landed = false;
      if (flying) {
        const exitEnd = needsCover(heading.current) ? PHOTO_COVERED_MS : PHOTO_EXIT_MS;
        const end = flying.direction === 'enter' ? PHOTO_ENTER_MS : exitEnd;
        // Back in time if the visitor changes their mind while the window is being covered
        flying.time =
          flying.time > end ? Math.max(end, flying.time - ms) : Math.min(end, flying.time + ms);
        landed = flying.time === end;
      }
      const morphing = draw(ms);
      if (flying) {
        if (landed && flying.direction === 'enter') flight.current = null;
        if (landed) {
          flying.onDone();
          flying.onDone = () => {}; // an Exit's squares may be drawn again
        }
      }
      frame = moving || morphing || (flying && !landed) ? requestAnimationFrame(tick) : 0;
    };

    wake.current = () => {
      if (reducedMotion()) {
        motion.finish();
        draw(Infinity);
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = element;
      const shape = width > height ? 'landscape' : 'portrait';
      // A tablet in portrait is wide for its height, so it gets a share of the height instead
      const side = shape === 'landscape' ? height : Math.min(width, height * 0.62);
      radius.current = side * RADIUS[shape];
      size = side * PHOTO_SIZE[shape];
      element.style.setProperty('--size', `${size}px`);
      cover.clear(); // laid out again for the new window, if in use
      draw();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    wake.current(); // it starts out turning on its own

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      wake.current = () => {};
    };
  }, [motion, photos.length]);

  // Enter and Exit. The Viewer closes before the Exit starts.
  const exiting = phase === 'exiting';
  const viewing = open !== null;
  useEffect(() => {
    if (phase === 'shown' || (exiting && viewing)) return;
    const direction = exiting ? 'exit' : 'enter';
    const onDone = exiting ? onExitDone : onEnterDone;
    if (reducedMotion()) {
      flight.current = null;
      onDone();
      return;
    }
    // An Enter right after an Exit that was called off starts from the grid, without the fade
    const time = flight.current?.direction === direction ? flight.current.time : 0;
    const flying: Flight = { direction, time, onDone };
    flight.current = flying;
    wake.current();
    // If the Page disappears or the phase changes on the way, don't report a stale "done"
    return () => {
      flying.onDone = () => {};
    };
  }, [phase, exiting, viewing, onEnterDone, onExitDone]);

  // Scrolling and dragging, anywhere on the window (the Banner floats over the sphere)
  useEffect(() => {
    if (open || phase !== 'shown') return;
    const element = stage.current!;
    let press: Press | null = null;
    let scrollEnd = 0;
    let idle = 0;

    /** Restarts the wait before the sphere turns on its own. */
    const waitForIdle = () => {
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        // Not away from a photo selected with the keyboard
        if (stage.current?.querySelector(':focus-visible')) return;
        motion.wander();
        wake.current();
      }, IDLE_MS);
    };
    // The viewer has just closed
    if (!motion.wandering) waitForIdle();

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || isZoomed()) return; // zooming, or moving around the zoomed page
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
      byKey.current = false;
      if (event.pointerType === 'touch' && isZoomed()) return; // moves around the zoomed page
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
      if (event.defaultPrevented || hasModifier(event)) return;
      if ((event.key === 'Escape' || event.key === 'Backspace') && !event.repeat) {
        event.preventDefault();
        navigate(pages.work.path!); // where the photos are
        return;
      }
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      byKey.current = true;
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
      element.classList.remove(styles.dragging!);
      window.removeEventListener('wheel', onWheel);
      element.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
    };
  }, [motion, open, phase, navigate]);

  // The photo has the focus back once it is in its place again: until then it is hidden
  const viewed = useRef<number | null>(null);
  useEffect(() => {
    if (open) viewed.current = open.index;
    else if (viewed.current !== null) {
      buttons.current[viewed.current]?.focus({ preventScroll: true });
      viewed.current = null;
    }
  }, [open]);

  useEffect(() => {
    const { activeElement } = document;
    const free = activeElement === document.body || stage.current!.contains(activeElement);
    if (byKey.current && free) buttons.current[focus]?.focus({ preventScroll: true });
  }, [focus]);

  const openPhoto = (index: number) => {
    if (phase !== 'shown') return;
    const button = buttons.current[index]!;
    setOpen({
      index,
      from: button.getBoundingClientRect(),
      shown: Number(button.style.getPropertyValue('--shown')),
    });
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
            className={`${styles.photo} ${styles.morph} ${i === open?.index ? styles.opened : ''}`}
            style={
              {
                '--root': Math.sqrt(photo.width / photo.height),
                '--square-color': cssColor(photoSquareColor(i)),
              } as CSSProperties
            }
            tabIndex={i === focus ? 0 : -1}
            onFocus={(event) => {
              // Reached with Tab: stop turning away from it
              if (motion.wandering && event.currentTarget.matches(':focus-visible')) {
                motion.focusOn(i);
                wake.current();
              }
            }}
            onClick={(event) => {
              // A click from the keyboard has detail 0 and never ends a drag
              if (event.detail === 0 || !dragged.current) openPhoto(i);
            }}
          >
            <img
              src={smallPhotoFile(photo)}
              className={styles.picture}
              alt={photo.alt}
              draggable={false}
              decoding="async"
            />
            <span className={styles.square} />
          </button>
        ))}
      </div>
      <canvas ref={coverCanvas} className={styles.cover} width={0} height={0} />
      {open && (
        <PhotoViewer
          photo={photos[open.index]!}
          from={open.from}
          squareColor={cssColor(photoSquareColor(open.index))}
          shown={open.shown}
          leaving={exiting}
          backTo={focusRect}
          onClosed={() => setOpen(null)}
        />
      )}
    </>
  );
}
