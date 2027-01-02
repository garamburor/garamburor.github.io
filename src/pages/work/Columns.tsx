import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { isZoomed } from '../../navigation/pageZoom';
import { reducedMotion } from '../../components/scramble/scramble';
import { SHOW_ITEM } from '../../navigation/useItemKeys';
import { columnOffset } from './columnOffset';
import styles from './Work.module.css';

/** Movement, in px, that makes a press a swipe */
const SWIPE_PX = 8;
/** A release faster than this (columns per ms) goes on to the next column */
const FLICK = 0.0004;
const SETTLE_MS = 350;
/** A trackpad scroll has ended after this long without events */
const WHEEL_END_MS = 120;

const PORTRAIT = '(max-aspect-ratio: 1/1)';

interface ColumnsProps {
  /** Whether the chevrons show (not during the Enter and Exit). */
  chevrons: boolean;
  children: ReactNode;
}

/**
 * Row 2 of Work. In landscape its children simply sit in their grid blocks. In
 * portrait each fills the row as one column, and the row scrolls sideways in
 * an endless loop: by swiping an element, with a trackpad, or with the
 * chevrons. The squares around the elements stay the Sequencer's.
 *
 * Each child's place is its distance from the visible column, handed to the
 * CSS as `--column`; only the portrait styles use it.
 */
export function Columns({ chevrons, children }: ColumnsProps) {
  const row = useRef<HTMLDivElement>(null);
  const step = useRef<(by: 1 | -1) => void>(() => undefined);

  // The first column is in place before the first paint.
  useLayoutEffect(() => place(row.current, 0), []);

  useEffect(() => {
    const el = row.current;
    const page = el?.parentElement;
    if (!el || !page) return;
    const listeners = new AbortController();
    const { signal } = listeners;

    let position = 0; // the visible column; not wrapped, so it can grow either way
    let target = 0;
    let frame = 0;
    const move = (to: number) => {
      position = to;
      place(el, position, target);
    };
    const settle = (to: number) => {
      cancelAnimationFrame(frame);
      target = to;
      if (reducedMotion()) return move(to);
      const from = position;
      const startedAt = performance.now();
      const tick = () => {
        const t = Math.min(1, (performance.now() - startedAt) / SETTLE_MS);
        move(from + (to - from) * (1 - (1 - t) ** 3));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      tick();
    };
    step.current = (by) => settle(target + by);

    // ---- Keyboard: shows the column of the item that is about to have the focus ----
    el.addEventListener(
      SHOW_ITEM,
      (event) => {
        if (!matchMedia(PORTRAIT).matches) return;
        const index = [...el.children].findIndex((column) => column.contains(event.target as Node));
        const by = columnOffset(index, Math.round(target), el.children.length);
        if (by) settle(Math.round(target) + by);
      },
      { signal },
    );

    // ---- Swiping ----
    let press: { id: number; x: number; y: number; from: number } | null = null;
    let swiping = false;
    let lastX = 0;
    let lastTime = 0;
    let speed = 0; // columns per ms
    el.addEventListener(
      'pointerdown',
      (event) => {
        if (press || event.button !== 0 || !matchMedia(PORTRAIT).matches) return;
        if (event.pointerType === 'touch' && isZoomed()) return; // moves around the zoomed page
        press = { id: event.pointerId, x: event.clientX, y: event.clientY, from: position };
        swiping = false;
        speed = 0;
        lastX = event.clientX;
        lastTime = event.timeStamp;
      },
      { signal },
    );
    // On the document, so a swipe carries on beyond the element
    document.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== press?.id) return;
        if (!swiping) {
          const across = Math.abs(event.clientX - press.x);
          const down = Math.abs(event.clientY - press.y);
          // Up or down, the finger scrolls to another Page instead
          if (event.pointerType === 'touch' && down >= SWIPE_PX && down > across) press = null;
          if (!press || across < SWIPE_PX) return;
          swiping = true;
          cancelAnimationFrame(frame);
          press.x = event.clientX; // no jump by the threshold
          press.from = position;
          el.setPointerCapture(press.id);
        }
        const elapsed = event.timeStamp - lastTime;
        if (elapsed > 0) speed = (lastX - event.clientX) / el.clientWidth / elapsed;
        lastX = event.clientX;
        lastTime = event.timeStamp;
        move(press.from + (press.x - event.clientX) / el.clientWidth);
      },
      { signal },
    );
    const release = (event: PointerEvent) => {
      if (event.pointerId !== press?.id) return;
      const start = Math.round(press.from);
      press = null;
      if (!swiping) return;
      const still = event.timeStamp - lastTime > 80;
      const flick = !still && Math.abs(speed) > FLICK;
      settle(flick ? start + Math.sign(speed) : Math.round(position));
    };
    document.addEventListener('pointerup', release, { signal });
    document.addEventListener('pointercancel', release, { signal });
    // The end of a swipe is not a click on a photo or a button
    el.addEventListener(
      'click',
      (event) => {
        if (!swiping) return;
        swiping = false;
        event.preventDefault();
        event.stopPropagation();
      },
      { signal, capture: true },
    );
    el.addEventListener('dragstart', (event) => event.preventDefault(), { signal });

    // ---- Trackpad: anywhere over the row, the Sequencer included ----
    let wheelEnd = 0;
    page.addEventListener(
      'wheel',
      (event) => {
        if (isZoomed()) return;
        const box = el.getBoundingClientRect();
        if (event.clientY < box.top || event.clientY > box.bottom) return;
        if (!matchMedia(PORTRAIT).matches || Math.abs(event.deltaX) <= Math.abs(event.deltaY))
          return;
        cancelAnimationFrame(frame);
        move(position + event.deltaX / el.clientWidth);
        clearTimeout(wheelEnd);
        wheelEnd = window.setTimeout(() => settle(Math.round(position)), WHEEL_END_MS);
      },
      { signal, passive: true },
    );

    return () => {
      listeners.abort();
      cancelAnimationFrame(frame);
      clearTimeout(wheelEnd);
    };
  }, []);

  const chevron = (by: 1 | -1) => (
    <button
      type="button"
      className={`${styles.chevron} ${by === 1 ? styles.chevronNext : styles.chevronPrevious}`}
      data-shown={chevrons}
      aria-label={by === 1 ? 'Next column' : 'Previous column'}
      onClick={() => step.current(by)}
    >
      <svg viewBox="0 0 12 24" aria-hidden="true">
        <polyline points={by === 1 ? '1,1 11,12 1,23' : '11,1 1,12 11,23'} />
      </svg>
    </button>
  );

  return (
    <>
      <div ref={row} className={styles.columns}>
        {children}
      </div>
      {chevron(-1)}
      {chevron(1)}
    </>
  );
}

/**
 * Tells each column how far it is from the visible one. The one at `target` can
 * be seen, and so focused, from the start of the way there.
 */
function place(row: HTMLElement | null, position: number, target = position) {
  const columns = [...(row?.children ?? [])] as HTMLElement[];
  columns.forEach((column, i) => {
    const offset = columnOffset(i, position, columns.length);
    column.style.setProperty('--column', String(offset));
    // Out of sight is also out of reach of the Tab key
    column.style.setProperty(
      '--column-visibility',
      Math.abs(offset) < 1 || columnOffset(i, target, columns.length) === 0 ? 'visible' : 'hidden',
    );
  });
}
