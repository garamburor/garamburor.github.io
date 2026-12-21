import { useMachine } from '@xstate/react';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Banner } from './components/Banner';
import { Nav } from './components/Nav';
import { PageArea } from './components/PageArea';
import { siteMachine } from './navigation/machine';
import { Preloader } from './navigation/preloader';
import { PreloaderContext } from './navigation/PreloaderContext';
import { pageFromPath, tabTitle, type PageId } from './pages';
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

/** Switches the active Theme's text colour by pointing --tx-color at the Page's colour. */
function applyTextColor(page: PageId) {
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

  const { current, mounted, target, bannerText } = snapshot.context;
  const navigation = snapshot.value.navigation;

  // URL -> machine. "/" is rewritten to "/work" without adding a history entry.
  useEffect(() => {
    if (location.pathname === '/') {
      navigate('/work', { replace: true });
      return;
    }
    send({ type: 'NAVIGATE', page: pageFromPath(location.pathname) });
  }, [location.pathname, navigate, send]);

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
  // - Going into or out of Work, the text colour switches at the click, without
  //   waiting for Work's Enter or Exit.
  // Other Pages switch the background when their Exit has finished.
  const backgroundPage =
    current !== 'work' || navigation === 'showing'
      ? current
      : navigation === 'exiting'
        ? target
        : null; // Work is waiting or Entering: keep the background as it is
  useEffect(() => {
    if (backgroundPage) applyBackground(backgroundPage);
  }, [backgroundPage]);
  const textPage = current === 'work' || target === 'work' ? target : current;
  useEffect(() => {
    applyTextColor(textPage);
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
        mounted={mounted}
        phase={phases[navigation] ?? 'shown'}
        onEnterDone={onEnterDone}
        onExitDone={onExitDone}
      />
      <Banner text={bannerText} concealed={snapshot.value.banner === 'concealing'} />
      <Nav
        current={current}
        onPreview={(page) => send({ type: 'PREVIEW', page })}
        onPreviewEnd={() => send({ type: 'PREVIEW_END' })}
      />
    </PreloaderContext>
  );
}
