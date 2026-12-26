import type { PointerEvent } from 'react';

const PULSE = 'pulse';

/**
 * Makes an element of Work grow slightly and settle back, once, when the mouse
 * comes over it: its `onPointerEnter`. Not for touch, nor for a drag passing by.
 *
 * Animated from here rather than with CSS `:hover`, so that it always finishes
 * smoothly, even if the mouse leaves halfway. It uses `scale`, as the Enter and
 * Exit use `transform`.
 */
export function pulse({ currentTarget, pointerType, buttons }: PointerEvent<HTMLElement>) {
  if (pointerType === 'touch' || buttons !== 0) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (currentTarget.getAnimations().some(({ id }) => id === PULSE)) return;
  currentTarget.animate(
    { scale: ['1', '1.05', '1'] },
    { id: PULSE, duration: 500, easing: 'ease-in-out' },
  );
}
