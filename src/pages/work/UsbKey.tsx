import type { Ref } from 'react';
import { content } from '../../content';
import styles from './Work.module.css';

interface UsbKeyProps {
  ref: Ref<HTMLButtonElement>;
  /** Whether the Finder window is open: lights the LED. */
  open: boolean;
  onOpen: () => void;
}

/**
 * The USB key, in the middle of Work, with a tooltip on hover. Clicking it
 * opens the Finder window. Drawn in millimetres.
 */
export function UsbKey({ ref, open, onOpen }: UsbKeyProps) {
  return (
    <div className={styles.usbWrap}>
      <div className={styles.usbBox}>
        <button
          ref={ref}
          type="button"
          className={styles.usb}
          aria-label="USB key: open my projects"
          aria-haspopup="dialog"
          data-key-item={3}
          onClick={onOpen}
        >
          <svg viewBox="0 0 45 18" aria-hidden="true">
            {/* The plug, with its two holes */}
            <rect
              x="35.8"
              y="3"
              width="9"
              height="12"
              fill="rgb(197 197 197)"
              stroke="rgb(77 77 77)"
              strokeWidth="0.3"
            />
            <path d="M36 9H44.8" stroke="rgb(77 77 77)" strokeWidth="0.25" />
            <rect x="40.5" y="5.2" width="2.3" height="2.3" fill="#0f0e12" />
            <rect x="40.5" y="10.5" width="2.3" height="2.3" fill="#0f0e12" />
            {/* The body, round at the end, where the hole for a keyring is */}
            <path
              fillRule="evenodd"
              d="M9 0H35a1 1 0 0 1 1 1V17a1 1 0 0 1-1 1H9A9 9 0 0 1 9 0ZM5.2 6.9a2.1 2.1 0 1 0 0 4.2a2.1 2.1 0 1 0 0-4.2Z"
              className={styles.usbBody}
            />
            <path d="M33.6 0V18" stroke="#3a393f" strokeWidth="0.3" />
            <circle className={styles.usbLed} data-on={open} cx="30.9" cy="9" r="0.8" />
            {/* The sticker */}
            <rect x="10.5" y="4" width="17" height="10" rx="0.6" className={styles.usbSticker} />
            <path
              d="M12.2 6.9H22M12.2 9H25.6M12.2 11.1H19.4"
              stroke="#062976"
              strokeWidth="0.55"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <div className={`${styles.tooltip} ${styles.usbTooltip}`}>{content.work.usbTooltip}</div>
      </div>
    </div>
  );
}
