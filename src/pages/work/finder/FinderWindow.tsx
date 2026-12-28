import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { reducedMotion } from '../../../components/scramble/scramble';
import { ContextMenu, type MenuAction } from './ContextMenu';
import { DocumentView } from './DocumentView';
import { FolderView } from './FolderView';
import { InfoPanel } from './InfoPanel';
import { linkTo, type Item } from './items';
import { useSession } from './session';
import { trackPointer } from './trackPointer';
import { useMediaQuery } from './useMediaQuery';
import { EDGES, firstRect, keepInView, resizeRect } from './windowRect';
import styles from './Finder.module.css';

/** Phones: the window is a sheet over the whole screen. As in Finder.module.css. */
const SHEET = '(max-width: 600px), (max-height: 480px)';
const REVEAL = { duration: 320, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' } as const;
const CONCEAL = { duration: 220, easing: 'ease-in', fill: 'forwards' } as const;
const NOTICE_MS = 2000;

const viewSize = () => ({ width: window.innerWidth, height: window.innerHeight });

interface FinderWindowProps {
  item: Item;
  /** Play the Conceal, then call `onClosed`. */
  closing: boolean;
  usbRect: () => DOMRect | null;
  onOpen: (item: Item) => void;
  onClose: () => void;
  onClosed: (hadFocus: boolean) => void;
}

/** The window itself: its frame, and what is open in it. */
export function FinderWindow({
  item,
  closing,
  usbRect,
  onOpen,
  onClose,
  onClosed,
}: FinderWindowProps) {
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useMediaQuery(SHEET);
  const [savedRect, setRect] = useSession('rect');
  const [fullScreen, setFullScreen] = useSession('fullScreen');
  const [view, setView] = useSession('view');
  const [layouts, setLayouts] = useSession('layouts');
  const [size, setSize] = useState(viewSize);
  const [menu, setMenu] = useState<{ x: number; y: number; groups: MenuAction[][] } | null>(null);
  const [info, setInfo] = useState<{ item: Item; x: number; y: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // What was open before, so that going back selects it. The menu belongs to what was open.
  const [visit, setVisit] = useState<{ item: Item; from: Item | null }>({ item, from: null });
  if (visit.item !== item) {
    setVisit({ item, from: visit.item });
    setMenu(null);
  }
  const cameFrom = visit.from?.parent === item ? visit.from.id : null;

  const rect = keepInView(savedRect ?? firstRect(size), size);

  useEffect(() => {
    const onResize = () => setSize(viewSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Reveal and Conceal: out of the USB key and back in (on phones, from the bottom)
  useLayoutEffect(() => {
    const element = frame.current!;
    const away = () => {
      const usb = usbRect();
      const box = element.getBoundingClientRect();
      if (matchMedia(SHEET).matches || !usb) return { transform: 'translateY(100%)' };
      const x = usb.left + usb.width / 2 - (box.left + box.width / 2);
      const y = usb.top + usb.height / 2 - (box.top + box.height / 2);
      return { transform: `translate(${x}px, ${y}px) scale(0.08)`, opacity: 0 };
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

  // Escape closes what is on top, wherever the focus is
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || closing) return;
      if (menu) setMenu(null);
      else if (info) setInfo(null);
      else onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [closing, menu, info, onClose]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const closeMenu = useCallback(() => setMenu(null), []);

  const toggleFullScreen = () => {
    const from = frame.current!.getBoundingClientRect();
    setFullScreen(!fullScreen);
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

  const copyLink = (item: Item) => {
    // Missing on plain http, as when trying the site on a phone
    const copied = navigator.clipboard?.writeText(window.location.origin + linkTo(item));
    (copied ?? Promise.reject(new Error('No clipboard'))).then(
      () => setNotice('Link copied'),
      () => setNotice("Couldn't copy the link"),
    );
  };

  const filled = sheet || fullScreen;

  return (
    <div className={styles.finder}>
      <div
        ref={frame}
        className={styles.frame}
        role="dialog"
        aria-label={item.name}
        data-filled={filled}
        inert={closing}
        style={filled ? undefined : rect}
      >
        <div className={styles.window}>
          <div
            className={styles.bar}
            onPointerDown={(event) => {
              if (filled || event.button !== 0) return;
              if ((event.target as Element).closest('button')) return;
              trackPointer(event, (dx, dy) =>
                setRect(keepInView({ ...rect, left: rect.left + dx, top: rect.top + dy }, size)),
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
            {item.parent && (
              <button
                type="button"
                className={styles.back}
                aria-label={`Back to ${item.parent.name}`}
                onClick={() => onOpen(item.parent!)}
              >
                <svg viewBox="0 0 10 16" aria-hidden="true">
                  <polyline points="8,1.5 2,8 8,14.5" />
                </svg>
              </button>
            )}
            <span className={styles.title}>{item.name}</span>
            {item.type === 'folder' && (
              <span className={styles.views} role="group" aria-label="View as">
                {(['icons', 'list'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-label={option === 'icons' ? 'Icons' : 'List'}
                    aria-pressed={view === option}
                    onClick={() => setView(option)}
                  >
                    <svg viewBox="0 0 14 14" aria-hidden="true">
                      <path
                        d={
                          option === 'icons'
                            ? 'M1 1H6V6H1ZM8 1H13V6H8ZM1 8H6V13H1ZM8 8H13V13H8Z'
                            : 'M1 2H13V3.6H1ZM1 6.2H13V7.8H1ZM1 10.4H13V12H1Z'
                        }
                      />
                    </svg>
                  </button>
                ))}
              </span>
            )}
          </div>

          {item.type === 'folder' ? (
            <FolderView
              key={item.id}
              folder={item}
              view={view}
              layout={layouts[item.id]}
              sheet={sheet}
              cameFrom={cameFrom}
              notice={notice}
              onOpen={onOpen}
              onMenu={setMenu}
              onInfo={(item, x, y) => setInfo({ item, x, y })}
              onCopyLink={copyLink}
              onView={setView}
              onLayout={(layout) => setLayouts({ ...layouts, [item.id]: layout })}
            />
          ) : (
            <DocumentView key={item.id} item={item} />
          )}
        </div>

        {!filled &&
          EDGES.map((edge) => (
            <div
              key={edge}
              className={styles.edge}
              data-edge={edge}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                trackPointer(event, (dx, dy) => setRect(resizeRect(rect, edge, dx, dy, size)));
              }}
            />
          ))}
      </div>
      {info && !closing && <InfoPanel key={info.item.id} {...info} onClose={() => setInfo(null)} />}
      {menu && !closing && <ContextMenu {...menu} onClose={closeMenu} />}
    </div>
  );
}
