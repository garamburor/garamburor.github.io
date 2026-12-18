import { content } from '../content';
import styles from './ContactPage.module.css';
import type { PageProps } from './types';
import { useFadeTransitions } from './useFadeTransitions';

/** Opens web links in a new tab; "mailto:" links open the mail app directly. */
const opensNewTab = (url: string) => url.startsWith('http');

export default function ContactPage(props: PageProps) {
  const scope = useFadeTransitions(props);

  return (
    <section ref={scope} className={styles.contact}>
      <div className={styles.blank} />
      <div className={styles.info}>
        {content.contact.links.map(({ label, url }) => (
          <div key={label} className={styles.link}>
            <a
              href={url}
              {...(opensNewTab(url) && { target: '_blank', rel: 'noopener noreferrer' })}
            >
              {label}
            </a>
          </div>
        ))}
      </div>
      <footer className={styles.footer}>
        <span>{content.site.footer}</span>
      </footer>
    </section>
  );
}
