import { useEffect, useMemo, useRef, type MouseEvent } from 'react';
import { articleHtml } from './articleHtml';
import type { Project, TextFile } from './items';
import type { OpenPhoto } from './PreviewWindow';
import { SongPlayer } from './SongPlayer';
import styles from './Finder.module.css';

interface DocumentViewProps {
  item: Project | TextFile;
  /** A photo was pressed: open it in Preview. */
  onPhoto: (photo: OpenPhoto) => void;
}

/** An open project, as a page to read, or README.txt as plain text. */
export function DocumentView({ item, onPhoto }: DocumentViewProps) {
  const scroller = useRef<HTMLDivElement>(null);
  // So that the arrow keys scroll it straight away
  useEffect(() => scroller.current?.focus({ preventScroll: true }), []);

  return (
    <div ref={scroller} className={styles.document} tabIndex={-1}>
      {item.type === 'text' ? (
        <pre className={styles.plainText}>{item.text}</pre>
      ) : (
        <Article project={item} onPhoto={onPhoto} />
      )}
    </div>
  );
}

function Article({
  project,
  onPhoto,
}: {
  project: Project;
  onPhoto: DocumentViewProps['onPhoto'];
}) {
  const { title, year, role, tools, cover, songs, body } = project.file;
  // The files are the site's own, so their HTML (such as embedded players) is safe
  const html = useMemo(() => articleHtml(body), [body]);
  const details = [year, role, tools].filter(Boolean);

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const pressed = (event.target as Element).closest<HTMLElement>('[data-photo]');
    if (!pressed) return;
    const tiles = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-photo]')];
    onPhoto({ key: Date.now(), tiles, index: tiles.indexOf(pressed) });
  };

  return (
    <article className={styles.article}>
      {cover && <img className={styles.cover} src={cover} alt="" />}
      <h1>{title}</h1>
      {details.length > 0 && <p className={styles.details}>{details.join(' · ')}</p>}
      {body ? (
        <div
          className={styles.prose}
          onClick={onClick}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <p className={styles.unwritten}>I haven&apos;t written this one up yet. Come back soon.</p>
      )}
      {songs && <SongPlayer />}
    </article>
  );
}
