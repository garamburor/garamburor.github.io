import { useEffect, useRef, useState } from 'react';
import { ItemIcon } from './ItemIcon';
import { KINDS, pathOf, type Item } from './items';
import { trackPointer } from './trackPointer';
import { useReturnFocus } from './useReturnFocus';
import styles from './Finder.module.css';

interface InfoPanelProps {
  item: Item;
  /** Where the menu it was chosen from was. */
  x: number;
  y: number;
  onClose: () => void;
}

/** "Get Info": what an item is, in a small window of its own. */
export function InfoPanel({ item, x, y, onClose }: InfoPanelProps) {
  const [moved, setMoved] = useState({ x: 0, y: 0 });
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useReturnFocus(panel);
  useEffect(() => close.current?.focus({ preventScroll: true }), []);

  const file = item.type === 'project' ? item.file : null;
  const rows = [
    ['Kind', KINDS[item.type]],
    ['Where', pathOf(item).join(' ▸ ')],
    ['Contains', item.type === 'folder' ? `${item.items.length} items` : ''],
    ['Year', file?.year],
    ['Tags', file?.tags.join(', ')],
  ].filter(([, value]) => value);

  return (
    <div
      ref={panel}
      className={styles.info}
      role="dialog"
      aria-label={`${item.name} info`}
      style={{
        left: `max(8px, min(${x}px, 100dvw - 19em))`,
        top: `max(8px, min(${y}px, 100dvh - 21em))`,
        translate: `${moved.x}px ${moved.y}px`,
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        className={styles.infoBar}
        onPointerDown={(event) => {
          if (event.button !== 0 || (event.target as Element).closest('button')) return;
          trackPointer(event, (dx, dy) => setMoved({ x: moved.x + dx, y: moved.y + dy }));
        }}
      >
        <span className={styles.lights}>
          <button
            ref={close}
            type="button"
            className={styles.light}
            data-light="close"
            aria-label="Close info"
            onClick={onClose}
          />
        </span>
        <span className={styles.infoTitle}>{item.name} Info</span>
      </div>
      <div className={styles.infoBody}>
        <ItemIcon type={item.type} />
        <strong>{item.name}</strong>
        {file?.description && <p>{file.description}</p>}
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
