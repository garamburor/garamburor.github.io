import { useState } from 'react';
import { cssColor, photoSquareColor, photoSquareRects } from './photoSquares';

/**
 * The Photo squares standing still on their grid cells. Shown between Work and
 * Photo, from when one Page is gone until the other draws the squares itself.
 */
export function PhotoSquares() {
  const [rects] = useState(photoSquareRects);
  return rects.map(({ left, top, size }, i) => (
    <div
      key={i}
      style={{
        position: 'absolute',
        ...{ left, top, width: size, height: size },
        backgroundColor: cssColor(photoSquareColor(i)),
      }}
    />
  ));
}
