import p5 from 'p5';
import { useEffect, useRef } from 'react';

export type Sketch = (p: p5) => void;

interface P5SketchProps {
  sketch: Sketch;
  className?: string;
}

/**
 * Runs a p5 sketch inside a <div> for as long as this component is on screen.
 *
 * When the component disappears, `remove()` stops the draw loop and deletes the
 * canvas and every listener p5 added. This replaces the hand-written
 * create/remove code each Legacy component had.
 *
 * `sketch` should be defined outside the component (or memoised): a new
 * function on every render would restart the sketch.
 */
export function P5Sketch({ sketch, className }: P5SketchProps) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;
    const instance = new p5(sketch, container.current);
    return () => instance.remove();
  }, [sketch]);

  return <div ref={container} className={className} />;
}
