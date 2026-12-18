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
    maxWidth: '95vw',
    whiteSpace: 'pre-wrap',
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
      `doc scroll  ${document.documentElement.scrollWidth} x ${document.documentElement.scrollHeight}`,
      `body        ${size(document.body)}`,
      `#root       ${size(document.getElementById('root'))}`,
      `window.scroll ${Math.round(scrollX)}, ${Math.round(scrollY)}`,
      `vv offset   ${vv ? `${Math.round(vv.offsetLeft)}, ${Math.round(vv.offsetTop)} page ${Math.round(vv.pageLeft)}, ${Math.round(vv.pageTop)}` : 'n/a'}`,
      `too big:`,
      ...tooBig(),
    ];
    box.textContent = lines.join('\n');
  };

  function size(el: Element | null) {
    if (!el) return 'n/a';
    const r = el.getBoundingClientRect();
    return `${Math.round(r.width)} x ${Math.round(r.height)}`;
  }

  /** Up to 4 elements that stick out past the window, largest first. */
  function tooBig() {
    const found: [number, string][] = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (el === box) continue;
      const r = el.getBoundingClientRect();
      const over = Math.max(r.right - innerWidth, r.bottom - innerHeight);
      if (over > 1 && r.width > 0 && r.height > 0) {
        const name = `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''}`;
        found.push([
          over,
          `  ${name} ${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)}`,
        ]);
      }
    }
    found.sort((a, b) => b[0] - a[0]);
    return found.length ? found.slice(0, 4).map(([, line]) => line) : ['  none'];
  }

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
