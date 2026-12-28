import { useLayoutEffect, type RefObject } from 'react';

/**
 * For what opens over something else: when it closes with the keyboard focus in
 * it, the focus goes back to where it was. Call it before moving the focus.
 */
export function useReturnFocus(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current;
    const before = document.activeElement;
    return () => {
      const inside = element?.contains(document.activeElement);
      if (inside && before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, [ref]);
}
