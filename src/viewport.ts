/**
 * Keeps the --vw and --vh CSS variables equal to 1% of the window's width and
 * height.
 *
 * Why: Chrome on iOS does not recalculate CSS viewport units (dvh, dvw) after
 * the screen rotates, so text and layouts sized with them keep the old size
 * and overflow. All our CSS uses calc(N * var(--vh)) instead, and this keeps
 * the variables right on every browser.
 * See https://bugs.webkit.org/show_bug.cgi?id=244264
 */
export function trackViewport() {
  const root = document.documentElement.style;

  const measure = () => {
    root.setProperty('--vw', `${window.innerWidth / 100}px`);
    root.setProperty('--vh', `${window.innerHeight / 100}px`);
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
