import { useEffect } from 'react';

/**
 * Moving between the things on a Page with the keyboard (docs/structure.md, "Keyboard").
 *
 * Left and Right move the browser's own focus, as Tab does, so Enter and the
 * focus outline need nothing special, and Space only for links. The items are the Page's links and
 * buttons; Work numbers its own instead, with `data-key-item`, from left to right.
 *
 * An item marked `data-controls` (the APC synth, the TP-7) has controls of its
 * own inside: Enter goes in, to the one marked `data-entry`, and Escape comes
 * back out. Sliders among them use the arrows themselves.
 *
 * A key that something else has already used (`defaultPrevented`) is left alone.
 */
export function useItemKeys(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || hasModifier(event)) return;
      // The Finder window and the Viewer have their own keys
      if (document.querySelector('[role="dialog"], dialog[open]')) return;
      const { key } = event;
      const active = document.activeElement;
      const group = active?.closest<HTMLElement>('[data-controls]') ?? null;
      const inside = group !== null && active !== group;

      if (key === 'ArrowRight' || key === 'ArrowLeft') {
        const items = inside ? controlsOf(group) : itemsOf(document.querySelector('main'));
        if (items.length === 0) return;
        const by = key === 'ArrowRight' ? 1 : -1;
        const at = items.indexOf(active as Focusable);
        const next = at < 0 ? (by > 0 ? 0 : items.length - 1) : at + by;
        focusItem(items[(next + items.length) % items.length]!);
      } else if ((key === 'Enter' || key === ' ') && group && !inside) {
        const controls = controlsOf(group);
        focusItem(controls.find((control) => 'entry' in control.dataset) ?? controls[0] ?? group);
      } else if (key === ' ' && active instanceof HTMLAnchorElement) {
        // Browsers only open links with Enter
        if (!event.repeat) active.click();
      } else if ((key === 'Escape' || key === 'Backspace') && inside) {
        focusItem(group);
      } else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}

type Focusable = HTMLElement | SVGElement;

export const hasModifier = (event: KeyboardEvent) =>
  event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

/** Asks what holds an item to show it first: in portrait, Work's row 2 may have it off screen. */
export const SHOW_ITEM = 'showitem';

function focusItem(item: Focusable) {
  item.dispatchEvent(new CustomEvent(SHOW_ITEM, { bubbles: true }));
  item.focus({ preventScroll: true });
}

function itemsOf(page: Element | null): Focusable[] {
  if (!page) return [];
  const numbered = [...page.querySelectorAll<HTMLElement>('[data-key-item]')];
  if (numbered.length > 0) {
    return numbered.sort((a, b) => Number(a.dataset.keyItem) - Number(b.dataset.keyItem));
  }
  return [...page.querySelectorAll<HTMLElement>('a[href], button')].filter(
    (item) => !item.closest('[inert]'),
  );
}

/** Buttons first, in their own order; then the sliders, which keep the arrows to themselves. */
function controlsOf(group: Element): Focusable[] {
  const order = (control: Focusable) =>
    Number(control.dataset.order ?? 0) + (control.getAttribute('role') === 'slider' ? 100 : 0);
  return [...group.querySelectorAll<Focusable>('[tabindex="0"]')].sort(
    (a, b) => order(a) - order(b),
  );
}
