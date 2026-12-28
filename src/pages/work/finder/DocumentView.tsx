import { Marked } from 'marked';
import { useEffect, useMemo, useRef } from 'react';
import type { Project, TextFile } from './items';
import { SongPlayer } from './SongPlayer';
import styles from './Finder.module.css';

/** Turns a project's Markdown into HTML. Links to other sites open in a new tab. */
const markdown = new Marked({
  renderer: {
    link({ href, tokens }) {
      const elsewhere = /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${href}"${elsewhere}>${this.parser.parseInline(tokens)}</a>`;
    },
  },
});

/** An open project, as a page to read, or README.txt as plain text. */
export function DocumentView({ item }: { item: Project | TextFile }) {
  const scroller = useRef<HTMLDivElement>(null);
  // So that the arrow keys scroll it straight away
  useEffect(() => scroller.current?.focus({ preventScroll: true }), []);

  return (
    <div ref={scroller} className={styles.document} tabIndex={-1}>
      {item.type === 'text' ? (
        <pre className={styles.plainText}>{item.text}</pre>
      ) : (
        <Article project={item} />
      )}
    </div>
  );
}

function Article({ project }: { project: Project }) {
  const { title, year, role, tools, cover, songs, body } = project.file;
  // The files are the site's own, so their HTML (such as embedded players) is safe
  const html = useMemo(() => markdown.parse(body, { async: false }), [body]);
  const details = [year, role, tools].filter(Boolean);

  return (
    <article className={styles.article}>
      {cover && <img className={styles.cover} src={cover} alt="" />}
      <h1>{title}</h1>
      {details.length > 0 && <p className={styles.details}>{details.join(' · ')}</p>}
      {body ? (
        <div className={styles.prose} dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className={styles.unwritten}>I haven&apos;t written this one up yet. Come back soon.</p>
      )}
      {songs && <SongPlayer />}
    </article>
  );
}
