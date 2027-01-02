import { useMachine } from '@xstate/react';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Banner } from './components/Banner';
import { Nav } from './components/Nav';
import { PageArea } from './components/PageArea';
import { markZoom } from './navigation/pageZoom';
import { siteMachine } from './navigation/machine';
import { useItemKeys } from './navigation/useItemKeys';
import { Preloader } from './navigation/preloader';
import { PreloaderContext } from './navigation/PreloaderContext';
import { Scroller } from './navigation/scroller';
import { ScrollerContext } from './navigation/ScrollerContext';
import { clamp, isOnTrack, LEGS, pageAt, pagePresence } from './navigation/scrollTrack';
import { useScrollTrack } from './navigation/useScrollTrack';
import { pageFromPath, pages, tabTitle, type PageId } from './pages';
import { textColorMs } from './pages/transitionTimes';
import type { PagePhase } from './pages/types';

const phases: Record<string, PagePhase> = {
  entering: 'entering',
  showing: 'shown',
  scrolling: 'scrolling',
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

/** Colours part of the way between two Pages, `share` from 0 (`from`) to 1 (`to`). */
const mixed = (kind: 'bg' | 'tx', from: PageId, to: PageId, share: number) =>
  `color-mix(in srgb, var(--${to}-${kind}-color) ${(share * 100).toFixed(1)}%, var(--${from}-${kind}-color))`;

/** Sets the Theme at a place on the scroll track between two Pages. */
function applyScrolledTheme(position: number) {
  const { style } = document.documentElement;
  style.setProperty('--tx-duration', '0ms');
  if (position < 1) {
    // About's background is there all along, under Work's canvas: its squares
    // uncover it. The text changes while they do.
    const { gone } = LEGS[0]!;
    const share = clamp((position - gone * 0.3) / (gone * 0.7));
    style.setProperty('--bg-color', 'var(--about-bg-color)');
    style.setProperty('--tx-color', mixed('tx', 'work', 'about', share));
  } else {
    const share = clamp(position - 4);
    style.setProperty('--bg-color', mixed('bg', 'about', 'contact', share));
    style.setProperty('--tx-color', mixed('tx', 'about', 'contact', share));
  }
}

/**
 * Connects the URL, the state machine and the screen.
 *
 * The URL leads: every address change (link, Back/Forward) becomes a NAVIGATE
 * event. The machine follows: it decides what the Nav, Banner and Page area show.
 * Scrolling goes the other way round: the machine follows the Scroller, and the
 * URL changes once it rests on another Page.
 */
export function Shell() {
  const location = useLocation();
  const navigate = useNavigate();

  const [snapshot, send, actor] = useMachine(siteMachine, {
    input: { initialPage: pageFromPath(location.pathname === '/' ? '/work' : location.pathname) },
  });
  const [preloader] = useState(() => new Preloader((page) => send({ type: 'READY', page })));

  const [scroller] = useState(() => new Scroller());

  const { current, mounted, previous, target, bannerText } = snapshot.context;
  const { navigation, banner } = snapshot.value;

  // URL -> machine. "/" is rewritten to "/work" without adding a history entry.
  useEffect(() => {
    if (location.pathname === '/') {
      navigate('/work', { replace: true });
      return;
    }
    send({ type: 'NAVIGATE', page: pageFromPath(location.pathname) });
    // `key` too: a click on the link of the address shown, halfway to another Page, goes back to it
  }, [location.pathname, location.key, navigate, send]);

  const scrolling = navigation === 'scrolling';
  useScrollTrack(scroller, (navigation === 'showing' || scrolling) && isOnTrack(current));
  // A Page reached without scrolling takes the scroll along
  useLayoutEffect(() => {
    if (navigation === 'entering' || navigation === 'waiting') scroller.place(current);
  }, [scroller, navigation, current]);

  // Scroller -> machine -> URL
  const onScroll = useEffectEvent(() => {
    const state = actor.getSnapshot();
    if (!state.matches({ navigation: 'showing' }) && !state.matches({ navigation: 'scrolling' }))
      return;
    const { current, ready } = state.context;
    if (!isOnTrack(current)) return;
    const { position, mode } = scroller;
    const page = pageAt(position);
    if (page !== current && !ready.includes(page)) {
      // It hasn't loaded yet: it Enters by itself once it has, as after a click
      scroller.halt();
      navigate(pages[page].path!);
      return;
    }
    const whole = pagePresence(position, page) === 1;
    if (page !== current || whole !== state.matches({ navigation: 'showing' }))
      send({ type: 'SCROLL', page, whole });
    if (!whole) applyScrolledTheme(position);
    if (mode === 'resting' && pageFromPath(window.location.pathname) !== page)
      navigate(pages[page].path!);
  });
  useEffect(() => scroller.subscribe(onScroll), [scroller]);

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
  // Scrolling sets both itself (applyScrolledTheme) until a Page is shown.
  const backgroundPage =
    current !== 'work' || navigation === 'showing'
      ? current
      : navigation === 'exiting'
        ? target
        : null; // Work is scrolled, waiting or Entering: keep the background as it is
  // Before the paint: Photo's Exit ends covered in the next Page's background,
  // and the old one must not show for a frame once it is gone.
  useLayoutEffect(() => {
    if (backgroundPage && !scrolling) applyBackground(backgroundPage);
  }, [backgroundPage, scrolling]);
  const textPage =
    current === 'work' || current === 'photo' || target === 'work' ? target : current;
  const lastText = useRef<{ page: PageId | null; scrolled: boolean }>({
    page: null,
    scrolled: false,
  });
  const shown = navigation === 'showing';
  useLayoutEffect(() => {
    const { page: from, scrolled } = lastText.current;
    lastText.current = { page: textPage, scrolled: scrolling };
    if (scrolling || (from === textPage && !scrolled)) return;
    // Scrolled all the way, the colour is there already
    const instant = !from || (scrolled && shown);
    applyTextColor(textPage, instant ? 0 : textColorMs(from, textPage));
  }, [textPage, scrolling, shown]);
  // Halfway through a scroll the address, and so the title, is still the last Page's
  useEffect(() => {
    if (!scrolling) document.title = tabTitle(current);
  }, [current, scrolling]);

  const onEnterDone = useCallback(() => {
    if (mounted) send({ type: 'ENTER_DONE', page: mounted });
  }, [mounted, send]);
  const onExitDone = useCallback(() => {
    if (mounted) send({ type: 'EXIT_DONE', page: mounted });
  }, [mounted, send]);

  return (
    <PreloaderContext value={preloader}>
      <ScrollerContext value={scroller}>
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
          scrolled={banner === 'scrolled'}
          clickThrough={current === 'photo'}
        />
        <Nav
          current={current}
          onPreview={(page) => send({ type: 'PREVIEW', page })}
          onPreviewEnd={() => send({ type: 'PREVIEW_END' })}
        />
      </ScrollerContext>
    </PreloaderContext>
  );
}
