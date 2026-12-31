import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { useReturnFocus } from './useReturnFocus';
import styles from './Finder.module.css';

export interface MenuAction {
  label: string;
  /** For options: whether it is the current one */
  checked?: boolean;
  onSelect: () => void;
}

interface ContextMenuProps {
  x: number;
  y: number;
  /** In groups, with a line between them */
  groups: MenuAction[][];
  onClose: () => void;
}

const MARGIN = 8; // between it and the edges of the browser window, in px

/** The menu of a right click or a long press. */
export function ContextMenu({ x, y, groups, onClose }: ContextMenuProps) {
  const menu = useRef<HTMLDivElement>(null);

  useReturnFocus(menu);

  // Beside the pointer, but never cut off
  useLayoutEffect(() => {
    const { style, offsetWidth, offsetHeight } = menu.current!;
    style.left = `${Math.max(MARGIN, Math.min(x, window.innerWidth - offsetWidth - MARGIN))}px`;
    style.top = `${Math.max(MARGIN, Math.min(y, window.innerHeight - offsetHeight - MARGIN))}px`;
    menu.current!.focus({ preventScroll: true });
  }, [x, y]);

  // Any press outside closes it, and so does leaving the window
  useEffect(() => {
    const onPress = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', onPress, true);
    window.addEventListener('blur', onClose);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('blur', onClose);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      onClose();
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const buttons = [...menu.current!.querySelectorAll('button')];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = at < 0 ? (step > 0 ? 0 : -1) : at + step;
    buttons.at(next % buttons.length)!.focus();
  };

  return (
    <div
      ref={menu}
      className={styles.menu}
      role="menu"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      {groups.map((actions) => (
        <div key={actions[0]!.label} className={styles.menuGroup} role="group">
          {actions.map(({ label, checked, onSelect }) => (
            <button
              key={label}
              type="button"
              role={checked === undefined ? 'menuitem' : 'menuitemradio'}
              aria-checked={checked}
              // The highlight follows the pointer, as with the arrow keys
              onPointerEnter={(event) => event.currentTarget.focus({ preventScroll: true })}
              onClick={() => {
                onClose();
                onSelect();
              }}
            >
              <span className={styles.menuCheck}>{checked ? '✓' : ''}</span>
              {label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
