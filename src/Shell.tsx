import { useMachine } from '@xstate/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Banner } from './components/Banner';
import { Nav } from './components/Nav';
import { PageArea } from './components/PageArea';
import { markZoom } from './navigation/pageZoom';
import { siteMachine } from './navigation/machine';
import { useItemKeys } from './navigation/useItemKeys';
import { Preloader } from './navigation/preloader';
import { PreloaderContext } from './navigation/PreloaderContext';
import { pageFromPath, tabTitle, type PageId } from './pages';
import { textColorMs } from './pages/transitionTimes';
import type { PagePhase } from './pages/types';

const phases: Record<string, PagePhase> = {
  entering: 'entering',
  showing: 'shown',
  exiting: 'exiting',
};

/** Switches the active Theme's background by pointing --bg-color at the Page's colour. */
function applyBackground(page: PageId) {
  document.documentElement.style.setProperty('--bg-color', `var(--${page}-bg-color)`);
}

/** Changes the active Theme's text colour, over `ms`, by pointing --tx-color at the Page's colour. */
function applyTextColor(page: PageId, ms: number) {
  document.documentElement.style.setProperty('--tx-duration', `${ms}ms`);
  document.documentElement.style.setProperty('--tx-color', `var(--${page}-tx-color)`);
}

/**
 * Connects the URL, the state machine and the screen.
 *
 * The URL leads: every address change (link, Back/Forward) becomes a NAVIGATE
 * event. The machine follows: it decides what the Nav, Banner and Page area show.
 */
export function Shell() {
  const location = useLocation();
  const navigate = useNavigate();

  const [snapshot, send] = useMachine(siteMachine, {
    input: { initialPage: pageFromPath(location.pathname === '/' ? '/work' : location.pathname) },
  });
  const [preloader] = useState(() => new Preloader((page) => send({ type: 'READY', page })));

  const { current, mounted, previous, target, bannerText } = snapshot.context;
  const { navigation, banner } = snapshot.value;

  // URL -> machine. "/" is rewritten to "/work" without adding a history entry.
  useEffect(() => {
    if (location.pathname === '/') {
      navigate('/work', { replace: true });
      return;
    }
    send({ type: 'NAVIGATE', page: pageFromPath(location.pathname) });
  }, [location.pathname, navigate, send]);

  useEffect(() => markZoom(), []);

  // On Photo, Left and Right turn the sphere instead (PhotoSphere.tsx)
  useItemKeys(navigation === 'showing' && current !== 'photo');

  // Load the Page we're heading to (no-op if it's already loaded or loading).
  useEffect(() => {
    void preloader.request(target).catch(() => undefined);
  }, [preloader, target]);

  // Once the first Page has Entered, Preload the rest in the background.
  useEffect(() => {
    if (navigation === 'showing') preloader.preloadRest();
  }, [preloader, navigation]);

  // The Theme and tab title follow the current Page, with exceptions for Work:
  // - Going into Work, the background waits for Work's Enter to finish, so its
  //   squares play over the previous background (About's on a first visit,
  //   the default in global.css).
  // - Leaving Work, the background switches to the next Page's at the click:
  //   Work's canvas covers it until its squares vanish and reveal it.
  // - Going into or out of Work, and out of Photo, the text colour starts
  //   changing at the click, without waiting for their Enter or Exit.
  // Other Pages switch both when their Exit has finished.
  // The text colour changes over as long as the Enter or Exit it goes with;
  // on arrival by URL there is no previous colour, so it is set at once.
  const backgroundPage =
    current !== 'work' || navigation === 'showing'
      ? current
      : navigation === 'exiting'
        ? target
        : null; // Work is waiting or Entering: keep the background as it is
  // Before the paint: Photo's Exit ends covered in the next Page's background,
  // and the old one must not show for a frame once it is gone.
  useLayoutEffect(() => {
    if (backgroundPage) applyBackground(backgroundPage);
  }, [backgroundPage]);
  const textPage =
    current === 'work' || current === 'photo' || target === 'work' ? target : current;
  const lastTextPage = useRef<PageId | null>(null);
  useEffect(() => {
    const from = lastTextPage.current;
    if (from === textPage) return;
    lastTextPage.current = textPage;
    applyTextColor(textPage, from ? textColorMs(from, textPage) : 0);
  }, [textPage]);
  useEffect(() => {
    document.title = tabTitle(current);
  }, [current]);

  const onEnterDone = useCallback(() => {
    if (mounted) send({ type: 'ENTER_DONE', page: mounted });
  }, [mounted, send]);
  const onExitDone = useCallback(() => {
    if (mounted) send({ type: 'EXIT_DONE', page: mounted });
  }, [mounted, send]);

  return (
    <PreloaderContext value={preloader}>
      <PageArea
        current={current}
        mounted={mounted}
        from={previous}
        to={target}
        phase={phases[navigation] ?? 'shown'}
        onEnterDone={onEnterDone}
        onExitDone={onExitDone}
      />
      <Banner
        text={bannerText}
        concealed={banner === 'concealing' || banner === 'concealed'}
        clickThrough={current === 'photo'}
      />
      <Nav
        current={current}
        onPreview={(page) => send({ type: 'PREVIEW', page })}
        onPreviewEnd={() => send({ type: 'PREVIEW_END' })}
      />
    </PreloaderContext>
  );
}
