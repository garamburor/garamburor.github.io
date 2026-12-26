import { Component, Suspense, type ReactNode } from 'react';
import type { PageId } from '../pages';
import { lazyPages } from '../pages/registry';
import { PhotoSquares } from '../pages/photo/PhotoSquares';
import { usesPhotoSquares } from '../pages/photo/photoSquares';
import type { PageProps } from '../pages/types';
import { useInstantTransitions } from '../pages/useInstantTransitions';
import { reducedMotion } from './scramble/scramble';
import styles from './PageArea.module.css';

interface PageAreaProps extends PageProps {
  /** Page whose Theme is shown: the mounted one, or the one being waited for. */
  current: PageId;
  /** Page to show, or null for an empty area (while waiting for a Page to be Ready). */
  mounted: PageId | null;
}

/** Shows the mounted Page and passes it its phase (entering / shown / exiting). */
export function PageArea({ current, mounted, ...pageProps }: PageAreaProps) {
  const Page = mounted ? lazyPages[mounted] : null;
  // Between Work and Photo, the Photo squares stay on screen while there is no Page
  const empty =
    usesPhotoSquares(pageProps.from, current) && !reducedMotion() ? <PhotoSquares /> : null;
  return (
    <main className={styles.pageArea}>
      {!Page && empty}
      {Page && (
        // `key` makes React create a fresh Page each time (About always opens on Step 1).
        <PageErrorBoundary key={mounted} pageProps={pageProps}>
          {/* Shown while React picks up the Page's code, for longer only if the 3 s
              timeout mounted a Page whose code hasn't arrived yet. */}
          <Suspense fallback={empty}>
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
