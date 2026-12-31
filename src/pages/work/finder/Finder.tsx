import { useState } from 'react';
import { createPortal } from 'react-dom';
import { FinderWindow } from './FinderWindow';
import type { Item } from './items';

interface FinderProps {
  /** What it shows, or null when it is closed. */
  item: Item | null;
  /** Where the USB key is: the window comes out of it and goes back in. */
  usbRect: () => DOMRect | null;
  onOpen: (item: Item) => void;
  onClose: () => void;
  /** It has gone, and the keyboard focus was in it. */
  onClosed: () => void;
}

/**
 * The Finder window of the USB key. It is mounted from its Reveal to the end
 * of its Conceal, over everything else on the site (outside the Page, so that
 * nothing done in it reaches the Sequencer or the swiping under it).
 */
export function Finder({ item, onClosed, ...props }: FinderProps) {
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);
  if (!shown) return null;
  return createPortal(
    <FinderWindow
      {...props}
      item={shown}
      closing={!item}
      onClosed={(hadFocus) => {
        setShown(null);
        if (hadFocus) onClosed();
      }}
    />,
    document.body,
  );
}
