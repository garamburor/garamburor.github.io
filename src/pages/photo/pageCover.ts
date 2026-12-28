/**
 * The end of Photo's Exit to any Page but Work: squares fill the window as in
 * Work's Enter, starting from the Photo squares and without the grid lines, and
 * settle to the next Page's background.
 */
import type { PageId } from '../../pages';
import { resizeCanvas } from '../../sketches/canvas';
import { drawCellSquares, planCellSquares, type SquaresPlan } from '../../sketches/cellSquares';
import { windowGrid } from '../../sketches/sequencerGrid';

export function pageCover(canvas: HTMLCanvasElement) {
  let plan: SquaresPlan | null = null;

  return {
    /** Draws the squares `t` ms after the first appeared, settling to the background of `page`. */
    draw(t: number, page: PageId) {
      if (!plan) {
        // Sized only now: a canvas this large takes memory the photos need on phones
        resizeCanvas(canvas, window.innerWidth, window.innerHeight);
        plan = planCellSquares(windowGrid(), true);
      }
      const ctx = canvas.getContext('2d')!;
      const density = canvas.width / window.innerWidth;
      const background = getComputedStyle(canvas).getPropertyValue(`--${page}-bg-color`);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      // On whole pixels, or what is under the canvas would show between the squares
      drawCellSquares(
        ctx,
        plan,
        t,
        () => background,
        (edge) => Math.round(edge * density) / density,
      );
    },
    /** Empties the canvas. The next `draw` lays the squares out again. */
    clear() {
      if (!plan) return;
      plan = null;
      canvas.width = canvas.height = 0;
    },
  };
}
