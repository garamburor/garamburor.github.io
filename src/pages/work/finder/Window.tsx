import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { reducedMotion } from '../../../components/scramble/scramble';
import { trackPointer } from './trackPointer';
import { SHEET } from './useViewSize';
import { EDGES, keepInView, resizeRect, type Rect, type Size } from './windowRect';
import styles from './Finder.module.css';

const REVEAL = { duration: 320, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' } as const;
const CONCEAL = { duration: 220, easing: 'ease-in', fill: 'forwards' } as const;

interface WindowProps {
  label: string;
  rect: Rect;
  onRect: (rect: Rect) => void;
  fullScreen: boolean;
  onFullScreen: (fullScreen: boolean) => void;
  /** The browser window, and whether this is a sheet over all of it. */
  size: Size;
  sheet: boolean;
  /** What it comes out of and goes back into. */
  origin: () => DOMRect | null;
  /** Play the Conceal, then call `onClosed`. */
  closing: boolean;
  onClose: () => void;
  onClosed: (hadFocus: boolean) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  /** Takes the keyboard focus when it opens. */
  takesFocus?: boolean;
  /** The rest of the bar, after the three lights. */
  bar: ReactNode;
  children: ReactNode;
}

/** A window in the style of macOS: its bar, its edges, and how it opens and closes. */
export function Window({
  label,
  rect,
  onRect,
  fullScreen,
  onFullScreen,
  size,
  sheet,
  origin,
  closing,
  onClose,
  onClosed,
  onKeyDown,
  takesFocus = false,
  bar,
  children,
}: WindowProps) {
  const frame = useRef<HTMLDivElement>(null);
  const filled = sheet || fullScreen;

  useLayoutEffect(() => {
    if (takesFocus) frame.current!.focus({ preventScroll: true });
  }, [takesFocus]);

  // Reveal and Conceal: out of its origin and back in (on phones, from the bottom)
  useLayoutEffect(() => {
    const element = frame.current!;
    const away = () => {
      const from = origin();
      const box = element.getBoundingClientRect();
      if (matchMedia(SHEET).matches || !from) return { transform: 'translateY(100%)' };
      const x = from.left + from.width / 2 - (box.left + box.width / 2);
      const y = from.top + from.height / 2 - (box.top + box.height / 2);
      return {
        transform: `translate(${x}px, ${y}px) scale(${from.width / box.width})`,
        opacity: 0,
      };
    };
    const here = { transform: 'none', opacity: 1 };
    const instant = reducedMotion() ? { duration: 0 } : {};
    const animation = closing
      ? element.animate([here, away()], { ...CONCEAL, ...instant })
      : element.animate([away(), here], { ...REVEAL, ...instant });
    if (closing) {
      animation.onfinish = () => {
        const { activeElement } = document;
        onClosed(activeElement === document.body || element.contains(activeElement));
      };
    }
    return () => animation.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens or closes
  }, [closing]);

  const toggleFullScreen = () => {
    const from = frame.current!.getBoundingClientRect();
    onFullScreen(!fullScreen);
    if (reducedMotion()) return;
    const to = fullScreen ? rect : { left: 0, top: 0, ...size };
    const px = ({ left, top, width, height }: typeof to) => ({
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    frame.current!.animate([px(from), px(to)], REVEAL);
  };

  return (
    <div
      ref={frame}
      className={styles.frame}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      data-filled={filled}
      inert={closing}
      style={filled ? undefined : rect}
      onKeyDown={onKeyDown}
    >
      <div className={styles.window}>
        <div
          className={styles.bar}
          onPointerDown={(event) => {
            if (filled || event.button !== 0) return;
            if ((event.target as Element).closest('button')) return;
            trackPointer(event, (dx, dy) =>
              onRect(keepInView({ ...rect, left: rect.left + dx, top: rect.top + dy }, size)),
            );
          }}
          onDoubleClick={(event) => {
            if (!sheet && !(event.target as Element).closest('button')) toggleFullScreen();
          }}
          onContextMenu={(event) => event.preventDefault()}
        >
          <span className={styles.lights}>
            <button
              type="button"
              className={styles.light}
              data-light="close"
              aria-label="Close"
              onClick={onClose}
            />
            {/* A sheet has no other size, so these would do nothing */}
            {!sheet && (
              <>
                <button
                  type="button"
                  className={styles.light}
                  data-light="minimize"
                  aria-label="Minimize"
                  onClick={onClose}
                />
                <button
                  type="button"
                  className={styles.light}
                  data-light="full"
                  aria-label={fullScreen ? 'Exit full screen' : 'Full screen'}
                  onClick={toggleFullScreen}
                />
              </>
            )}
          </span>
          {bar}
        </div>
        {children}
      </div>
      {!filled &&
        EDGES.map((edge) => (
          <div
            key={edge}
            className={styles.edge}
            data-edge={edge}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              trackPointer(event, (dx, dy) => onRect(resizeRect(rect, edge, dx, dy, size)));
            }}
          />
        ))}
    </div>
  );
}
