import { Component, Suspense, type ReactNode } from 'react';
import type { PageId } from '../pages';
import { lazyPages } from '../pages/registry';
import type { PageProps } from '../pages/types';
import { useInstantTransitions } from '../pages/useInstantTransitions';
import styles from './PageArea.module.css';

interface PageAreaProps extends PageProps {
  /** Page to show, or null for an empty area (while waiting for a Page to be Ready). */
  mounted: PageId | null;
}

/** Shows the mounted Page and passes it its phase (entering / shown / exiting). */
export function PageArea({ mounted, ...pageProps }: PageAreaProps) {
  const Page = mounted ? lazyPages[mounted] : null;
  return (
    <main className={styles.pageArea}>
      {Page && (
        // `key` makes React create a fresh Page each time (About always opens on Step 1).
        <PageErrorBoundary key={mounted} pageProps={pageProps}>
          {/* Shown only if the 3 s timeout mounted a Page whose code hasn't arrived yet. */}
          <Suspense fallback={null}>
            <Page {...pageProps} />
          </Suspense>
        </PageErrorBoundary>
      )}
    </main>
  );
}

/** If a Page crashes or its code can't download, it still reports "done" so the site never freezes. */
function FailedPage(props: PageProps) {
  useInstantTransitions(props);
  return null;
}

class PageErrorBoundary extends Component<
  { pageProps: PageProps; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <FailedPage {...this.props.pageProps} /> : this.props.children;
  }
}
