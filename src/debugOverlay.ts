/**
 * TEMPORARY diagnostic for the Chrome-on-iOS rotation bug.
 * Open any page with ?debug at the end of the URL (e.g. /contact?debug) to see
 * what the browser reports about the screen size. Remove once the bug is fixed.
 */
export function showDebugOverlay() {
  if (!new URLSearchParams(location.search).has('debug')) return;

  const box = document.createElement('pre');
  Object.assign(box.style, {
    position: 'fixed',
    left: '4px',
    bottom: '4px',
    zIndex: '1000',
    margin: '0',
    padding: '6px',
    font: '11px/1.3 monospace',
    background: 'rgba(0,0,0,0.8)',
    color: '#0f0',
    pointerEvents: 'none',
  });
  document.body.appendChild(box);

  const update = () => {
    const vv = window.visualViewport;
    const css = getComputedStyle(document.documentElement);
    const lines = [
      `inner       ${innerWidth} x ${innerHeight}`,
      `client      ${document.documentElement.clientWidth} x ${document.documentElement.clientHeight}`,
      `visualVP    ${vv ? `${Math.round(vv.width)} x ${Math.round(vv.height)} scale ${vv.scale.toFixed(2)}` : 'n/a'}`,
      `screen      ${screen.width} x ${screen.height} ${screen.orientation?.type ?? ''}`,
      `--vw/--vh   ${css.getPropertyValue('--vw')} / ${css.getPropertyValue('--vh')}`,
      `portrait mq ${matchMedia('(max-aspect-ratio: 1/1)').matches}`,
      `100dvh      ${probe('100dvh')}px`,
      `scrollW     ${document.documentElement.scrollWidth}`,
    ];
    box.textContent = lines.join('\n');
  };

  // Measures a CSS length as the browser currently computes it.
  const probeEl = document.createElement('div');
  Object.assign(probeEl.style, { position: 'absolute', visibility: 'hidden', width: '0' });
  document.body.appendChild(probeEl);
  function probe(length: string) {
    probeEl.style.height = length;
    return Math.round(probeEl.getBoundingClientRect().height);
  }

  update();
  setInterval(update, 250);
}
