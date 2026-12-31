import { useEffect, type RefObject } from 'react';
import styles from './Work.module.css';

/** A finger held still this long shows the tooltip, as in the Finder window, in ms. */
const HOLD_MS = 450;
/** Moving further than this is a swipe, in px. */
const MOVE_PX = 8;
/** The tooltip stays this long, unless the screen is touched again, in ms. */
const SHOW_MS = 4000;

const BOXES = [styles.stack, styles.usbBox, styles.apcBox, styles.tp7Box, styles.mug]
  .map((name) => `.${name}`)
  .join(', ');
/** Held to play them, not to read about them */
const PLAYED = '[role="slider"], #wheel';

/**
 * Work's tooltips on touch screens: holding a finger on an element shows its
 * tooltip, and letting go then doesn't press the element. A tap works as
 * always, without the tooltip.
 */
export function useHoldTooltips(page: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = page.current;
    if (!root) return;
    const listeners = new AbortController();
    const options = { signal: listeners.signal, capture: true };
    let press: { id: number; x: number; y: number } | null = null;
    let held = false;
    let holdTimer = 0;
    let hideTimer = 0;
    let shown: HTMLElement | null = null;

    const hide = () => {
      clearTimeout(hideTimer);
      delete shown?.dataset.held;
      shown = null;
    };
    const cancel = () => {
      clearTimeout(holdTimer);
      press = null;
    };

    // Anywhere on the window hides it
    window.addEventListener('pointerdown', hide, options);
    root.addEventListener(
      'pointerdown',
      (event) => {
        cancel();
        held = false;
        const target = event.target as Element;
        const box = target.closest<HTMLElement>(BOXES);
        if (event.pointerType !== 'touch' || !event.isPrimary || !box || target.closest(PLAYED)) {
          return;
        }
        press = { id: event.pointerId, x: event.clientX, y: event.clientY };
        holdTimer = window.setTimeout(() => {
          held = true;
          shown = box;
          box.dataset.held = '';
          hideTimer = window.setTimeout(hide, SHOW_MS);
        }, HOLD_MS);
      },
      options,
    );
    window.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== press?.id) return;
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > MOVE_PX) cancel();
      },
      options,
    );
    window.addEventListener('pointerup', cancel, options);
    window.addEventListener('pointercancel', cancel, options);
    root.addEventListener(
      'click',
      (event) => {
        if (!held) return;
        held = false;
        event.preventDefault();
        event.stopPropagation();
      },
      options,
    );
    // The browser's own menu for a held image
    root.addEventListener(
      'contextmenu',
      (event) => {
        if (press || held) event.preventDefault();
      },
      options,
    );

    return () => {
      listeners.abort();
      cancel();
      hide();
    };
  }, [page]);
}
