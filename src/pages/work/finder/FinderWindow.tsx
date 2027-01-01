import { useCallback, useEffect, useState } from 'react';
import { hasModifier } from '../../../navigation/useItemKeys';
import { ContextMenu, type MenuAction } from './ContextMenu';
import { DocumentView } from './DocumentView';
import { FolderView } from './FolderView';
import { InfoPanel } from './InfoPanel';
import { linkTo, type Item } from './items';
import { useSession } from './session';
import { PreviewWindow, type OpenPhoto } from './PreviewWindow';
import { useViewSize } from './useViewSize';
import { Window } from './Window';
import { firstRect, keepInView } from './windowRect';
import styles from './Finder.module.css';

const NOTICE_MS = 2000;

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
  const { size, sheet } = useViewSize();
  const [savedRect, setRect] = useSession('rect');
  const [fullScreen, setFullScreen] = useSession('fullScreen');
  const [view, setView] = useSession('view');
  const [layouts, setLayouts] = useSession('layouts');
  const [menu, setMenu] = useState<{ x: number; y: number; groups: MenuAction[][] } | null>(null);
  const [info, setInfo] = useState<{ item: Item; x: number; y: number } | null>(null);
  const [photo, setPhoto] = useState<OpenPhoto | null>(null);
  const [photoClosing, setPhotoClosing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // What was open before, so that going back selects it. The menu and photo belong to what was open.
  const [visit, setVisit] = useState<{ item: Item; from: Item | null }>({ item, from: null });
  if (visit.item !== item) {
    setVisit({ item, from: visit.item });
    setMenu(null);
    setPhoto(null);
    setPhotoClosing(false);
  }
  const cameFrom = visit.from?.parent === item ? visit.from.id : null;

  const rect = keepInView(savedRect ?? firstRect(size), size);

  // Escape closes what is on top, wherever the focus is. So does Backspace, but
  // in the window itself it goes up one folder.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const back = event.key === 'Backspace' && !hasModifier(event) && !event.repeat;
      if ((event.key !== 'Escape' && !back) || closing) return;
      if (menu) setMenu(null);
      else if (info) setInfo(null);
      else if (photo) setPhotoClosing(true);
      else if (back && item.parent) onOpen(item.parent);
      else onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [closing, menu, info, photo, item, onOpen, onClose]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const closeMenu = useCallback(() => setMenu(null), []);

  const copyLink = (item: Item) => {
    // Missing on plain http, as when trying the site on a phone
    const copied = navigator.clipboard?.writeText(window.location.origin + linkTo(item));
    (copied ?? Promise.reject(new Error('No clipboard'))).then(
      () => setNotice('Link copied'),
      () => setNotice("Couldn't copy the link"),
    );
  };

  return (
    <div className={styles.finder}>
      <Window
        label={item.name}
        rect={rect}
        onRect={setRect}
        fullScreen={fullScreen}
        onFullScreen={setFullScreen}
        size={size}
        sheet={sheet}
        origin={usbRect}
        closing={closing}
        onClose={onClose}
        onClosed={onClosed}
        bar={
          <>
            {' '}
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
          </>
        }
      >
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
          <DocumentView key={item.id} item={item} onPhoto={setPhoto} />
        )}
      </Window>
      {photo && !closing && (
        <PreviewWindow
          key={photo.key}
          photo={photo}
          name={item.name}
          closing={photoClosing}
          onClose={() => setPhotoClosing(true)}
          onClosed={() => {
            setPhoto(null);
            setPhotoClosing(false);
          }}
        />
      )}
      {info && !closing && <InfoPanel key={info.item.id} {...info} onClose={() => setInfo(null)} />}
      {menu && !closing && <ContextMenu {...menu} onClose={closeMenu} />}
    </div>
  );
}
