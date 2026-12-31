/**
 * Whether the visitor has zoomed in on the page with two fingers. Moving a finger
 * (or two on a trackpad) then moves around the zoomed page, so nothing on the site
 * may take that movement for a scroll or a swipe. The browser's own zoom (Ctrl +)
 * doesn't count: it lays the page out again instead.
 */

/** A pinch rarely ends at exactly 1. */
const ZOOMED = 1.01;

export const isZoomed = () => (window.visualViewport?.scale ?? 1) > ZOOMED;

/** Keeps `data-zoomed` on the document while it is zoomed in, for the CSS. Returns what stops it. */
export function markZoom(): () => void {
  const root = document.documentElement;
  const update = () => root.toggleAttribute('data-zoomed', isZoomed());
  update();
  window.visualViewport?.addEventListener('resize', update);
  return () => {
    window.visualViewport?.removeEventListener('resize', update);
    root.removeAttribute('data-zoomed');
  };
}
