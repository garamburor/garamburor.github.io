/**
 * What the canvas sketches (Motif, Sequencer) share: sizing a canvas for
 * high-resolution screens, and a draw loop. Everything else they draw with the
 * browser's own Canvas 2D API.
 */

/**
 * Starts drawing on a canvas and returns what stops it: its loops, listeners
 * and timers. Run by `CanvasSketch`.
 */
export type Sketch = (canvas: HTMLCanvasElement) => () => void;

/**
 * Sizes a canvas in CSS pixels, with enough real pixels to be sharp on the
 * screen. This clears it and resets its drawing settings.
 */
export function resizeCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  const density = Math.ceil(window.devicePixelRatio) || 1;
  canvas.width = width * density;
  canvas.height = height * density;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(density, density);
  ctx.lineCap = 'round';
}

/** How early a frame may be drawn, in ms: screens don't refresh at exact intervals. */
const EARLY_MS = 5;

/** Calls `draw` on every screen refresh, or at most `fps` times a second, until stopped. */
export function drawLoop(draw: () => void, fps = Infinity) {
  const interval = 1000 / fps;
  let request = 0;
  let due = 0; // when the next frame should be drawn

  const tick = (now: number) => {
    // Before drawing, so that `draw` can stop the loop
    request = requestAnimationFrame(tick);
    if (now < due - EARLY_MS) return;
    due = Math.max(due, now) + interval;
    draw();
  };

  return {
    start() {
      if (!request) request = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(request);
      request = 0;
    },
  };
}
