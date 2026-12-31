import { useEffect, useState } from 'react';
import { useMediaQuery } from './useMediaQuery';

/** Phones: windows are sheets over the whole screen. As in Finder.module.css. */
export const SHEET = '(max-width: 600px), (max-height: 480px)';

const viewSize = () => ({ width: window.innerWidth, height: window.innerHeight });

/** The size of the browser window, and whether windows are sheets in it. */
export function useViewSize() {
  const sheet = useMediaQuery(SHEET);
  const [size, setSize] = useState(viewSize);
  useEffect(() => {
    const onResize = () => setSize(viewSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return { size, sheet };
}
