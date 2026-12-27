import { useEffect, useRef } from 'react';
import type { Sketch } from '../sketches/canvas';

interface CanvasSketchProps {
  sketch: Sketch;
  className?: string;
}

/**
 * Runs a sketch on a <canvas> for as long as this component is on screen.
 *
 * `sketch` should be defined outside the component (or memoised): a new
 * function on every render would restart the sketch.
 */
export function CanvasSketch({ sketch, className }: CanvasSketchProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current) return;
    return sketch(canvas.current);
  }, [sketch]);

  return (
    <div className={className}>
      {/* Takes no space until the sketch sizes it */}
      <canvas ref={canvas} width={0} height={0} />
    </div>
  );
}
