/**
 * Keeps the --vw and --vh CSS variables equal to 1% of the window's width and
 * height.
 *
 * Also sets data-shape="portrait" | "landscape" | "ultrawide" on <html>.
 *
 * Why: after rotating, Chrome on iPad/iPhone keeps the old screen size for all
 * of CSS (dvh/dvw units, % of the page, aspect-ratio media queries), while
 * JavaScript's window.innerWidth/innerHeight are correct. So CSS uses
 * calc(N * var(--vh)) and [data-shape] selectors fed from here instead.
 * See https://bugs.webkit.org/show_bug.cgi?id=244264
 */
export function trackViewport() {
  const root = document.documentElement.style;

  const measure = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    root.setProperty('--vw', `${width / 100}px`);
    root.setProperty('--vh', `${height / 100}px`);
    // Screen shape for CSS, replacing aspect-ratio media queries (also stale on iPad Chrome).
    const ratio = width / height;
    document.documentElement.dataset.shape =
      ratio <= 1 ? 'portrait' : ratio >= 2 ? 'ultrawide' : 'landscape';
    // The document never scrolls: undo any offset left over from a rotation.
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  };

  measure();
  window.addEventListener('resize', measure);
  window.visualViewport?.addEventListener('resize', measure);
  // During a rotation some browsers report the old size at first:
  // measure again once the rotation has settled.
  screen.orientation?.addEventListener('change', () => {
    measure();
    setTimeout(measure, 100);
    setTimeout(measure, 500);
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(measure, 100);
    setTimeout(measure, 500);
  });
}
