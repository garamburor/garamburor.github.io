/**
 * The site's state machine (see docs/structure.md, section 4).
 *
 * Two regions run side by side:
 * - `navigation` decides which Page is on screen and when it Exits and Enters.
 * - `banner` decides what the Banner shows and when it Conceals and Reveals again.
 *   During a Navigation it stays Concealed until the Page has Entered.
 *
 * A Navigation is either timed (a click, Back, an address: the URL changes first
 * and NAVIGATE starts it) or scrolled: the scroll then moves the Exit and the
 * Enter itself, back and forth, and only tells the machine where it is.
 *
 * To see it as a diagram, paste this file into https://stately.ai/viz.
 *
 * Nothing in here touches the page directly: components read the context and
 * send events. That keeps every rule in one place and makes it testable.
 */
import { and, assign, not, setup, stateIn } from 'xstate';
import { pages, type PageId } from '../pages';

/**
 * Legacy Banner timing: on hover, wait 410 ms, Conceal, wait 410 ms, Reveal the
 * new text. A Navigation Conceals at once, and Reveals when the Page has Entered.
 */
export const BANNER_DELAY_MS = 410;
/** Longest time the Page area stays empty waiting for the next Page to be Ready. */
export const READY_TIMEOUT_MS = 3000;

export interface SiteContext {
  /** Page whose Theme, nav link and tab title are shown. */
  current: PageId;
  /** Page mounted in the Page area, or null while it's empty. */
  mounted: PageId | null;
  /** Page that was left for the current one, or null on a first visit. */
  previous: PageId | null;
  /** Latest Page requested (by URL). The navigation region always heads here. */
  target: PageId;
  /** Pages that are Ready (code and arrival media loaded). */
  ready: PageId[];
  /** Page whose nav link is hovered (devices with a real pointer only). */
  preview: PageId | null;

  /** Text the Banner shows now. Empty before the first open. */
  bannerText: string;
  /** Text the Banner is about to switch to. */
  bannerPending: string;
}

export type SiteEvent =
  | { type: 'NAVIGATE'; page: PageId }
  | { type: 'EXIT_DONE'; page: PageId }
  | { type: 'ENTER_DONE'; page: PageId }
  /** Scrolling has `page` on screen, whole or part of the way through its Enter or Exit. */
  | { type: 'SCROLL'; page: PageId; whole: boolean }
  | { type: 'READY'; page: PageId }
  | { type: 'PREVIEW'; page: PageId }
  | { type: 'PREVIEW_END' };

export interface SiteInput {
  /** Page from the URL the visitor arrived on. */
  initialPage: PageId;
}

/** Text the Banner should be showing: the Preview if any, otherwise the target. */
export function wantedBannerText(context: SiteContext): string {
  return pages[context.preview ?? context.target].banner;
}

export const siteMachine = setup({
  types: {
    context: {} as SiteContext,
    events: {} as SiteEvent,
    input: {} as SiteInput,
  },
  guards: {
    isNewTarget: ({ context, event }) =>
      event.type === 'NAVIGATE' && event.page !== context.current,
    /** Ignore late or duplicate signals from a Page that is no longer mounted. */
    fromMountedPage: ({ context, event }) =>
      'page' in event && event.type !== 'NAVIGATE' && event.page === context.mounted,
    targetIsReady: ({ context }) => context.ready.includes(context.target),
    targetIsShown: ({ context }) => context.target === context.current,

    isWhole: ({ event }) => event.type === 'SCROLL' && event.whole,
    isScrolled: stateIn({ navigation: 'scrolling' }),
    /** No Navigation under way: the Page has finished its Enter. */
    pageIsShown: stateIn({ navigation: 'showing' }),
    bannerNeedsChange: ({ context }) => wantedBannerText(context) !== context.bannerText,
    bannerWantChanged: ({ context }) => wantedBannerText(context) !== context.bannerPending,
    bannerBackToShown: ({ context }) => wantedBannerText(context) === context.bannerText,
  },
  actions: {
    /**
     * Also ends any Preview: the click answers it, and a link that becomes
     * disabled under the pointer may never report that the pointer left.
     */
    rememberTarget: assign({
      target: ({ context, event }) => (event.type === 'NAVIGATE' ? event.page : context.target),
      preview: null,
    }),
    markReady: assign({
      ready: ({ context, event }) =>
        event.type === 'READY' && !context.ready.includes(event.page)
          ? [...context.ready, event.page]
          : context.ready,
    }),
    setPreview: assign({
      preview: ({ context, event }) => (event.type === 'PREVIEW' ? event.page : context.preview),
    }),
    clearPreview: assign({ preview: null }),

    /** Exit finished and the target is Ready: switch everything and mount it. */
    swapAndMount: assign({
      previous: ({ context }) => context.current,
      current: ({ context }) => context.target,
      mounted: ({ context }) => context.target,
    }),
    /** Exit finished but the target isn't Ready: switch Theme, leave the Page area empty. */
    swapThemeOnly: assign({
      previous: ({ context }) => context.current,
      current: ({ context }) => context.target,
      mounted: null,
    }),
    /**
     * Scrolling went from one Page to another (always a Ready one). The Banner is
     * closed at that point, so its word changes there too.
     */
    scrollTo: assign(({ context, event }) => {
      if (event.type !== 'SCROLL' || event.page === context.current) return {};
      const { page } = event;
      const { banner } = pages[page];
      return {
        previous: context.current,
        ...{ current: page, mounted: page, target: page },
        ...{ preview: null, bannerText: banner, bannerPending: banner },
      };
    }),
    mountCurrent: assign({ mounted: ({ context }) => context.current }),
    /** While waiting, a new click switches the Theme straight away (nothing is on screen). */
    followTarget: assign({ current: ({ context }) => context.target }),

    bannerQueue: assign({ bannerPending: ({ context }) => wantedBannerText(context) }),
    bannerShowWanted: assign({
      bannerText: ({ context }) => wantedBannerText(context),
      bannerPending: ({ context }) => wantedBannerText(context),
    }),
  },
}).createMachine({
  id: 'site',
  type: 'parallel',
  context: ({ input }) => ({
    current: input.initialPage,
    mounted: null,
    previous: null,
    target: input.initialPage,
    ready: [],
    preview: null,
    bannerText: '',
    bannerPending: '',
  }),
  // Events every state accepts.
  on: {
    READY: { actions: 'markReady' },
    PREVIEW: { actions: 'setPreview' },
    PREVIEW_END: { actions: 'clearPreview' },
  },
  states: {
    navigation: {
      // First load: the Page area is empty until the first Page is Ready.
      initial: 'waiting',
      states: {
        showing: {
          on: {
            NAVIGATE: [
              { guard: 'isNewTarget', target: 'exiting', actions: 'rememberTarget' },
              { actions: 'rememberTarget' },
            ],
            SCROLL: [
              { guard: 'isWhole', actions: 'scrollTo' },
              { target: 'scrolling', actions: 'scrollTo' },
            ],
          },
        },
        // Part of the way between two Pages. Both timed animations can take over from here.
        scrolling: {
          on: {
            SCROLL: [
              { guard: 'isWhole', target: 'showing', actions: 'scrollTo' },
              { actions: 'scrollTo' },
            ],
            NAVIGATE: [
              { guard: 'isNewTarget', target: 'exiting', actions: 'rememberTarget' },
              { target: 'entering', actions: 'rememberTarget' },
            ],
          },
        },
        exiting: {
          on: {
            NAVIGATE: { actions: 'rememberTarget' },
            EXIT_DONE: [
              {
                guard: and(['fromMountedPage', 'targetIsReady']),
                target: 'entering',
                actions: 'swapAndMount',
              },
              { guard: 'fromMountedPage', target: 'waiting', actions: 'swapThemeOnly' },
            ],
          },
        },
        waiting: {
          after: {
            [READY_TIMEOUT_MS]: { target: 'entering', actions: 'mountCurrent' },
          },
          // READY is recorded at the top level; this fires as soon as the target is Ready.
          always: { guard: 'targetIsReady', target: 'entering', actions: 'mountCurrent' },
          on: {
            NAVIGATE: {
              target: 'waiting',
              reenter: true, // restart the 3 s timer
              actions: ['rememberTarget', 'followTarget'],
            },
          },
        },
        entering: {
          on: {
            NAVIGATE: { actions: 'rememberTarget' },
            ENTER_DONE: [
              { guard: and(['fromMountedPage', 'targetIsShown']), target: 'showing' },
              { guard: 'fromMountedPage', target: 'exiting' },
            ],
          },
        },
      },
    },

    banner: {
      // First load: closed until the first Page has Entered.
      initial: 'concealing',
      states: {
        revealed: {
          always: [
            { guard: 'isScrolled', target: 'scrolled' },
            { guard: not('pageIsShown'), target: 'concealing', actions: 'bannerQueue' },
            { guard: 'bannerNeedsChange', target: 'waiting', actions: 'bannerQueue' },
          ],
        },
        // Hovering only: a short hover never Conceals the Banner.
        waiting: {
          always: [
            { guard: 'isScrolled', target: 'scrolled' },
            { guard: not('pageIsShown'), target: 'concealing', actions: 'bannerQueue' },
            { guard: 'bannerBackToShown', target: 'revealed' },
            {
              guard: 'bannerWantChanged',
              target: 'waiting',
              reenter: true, // restart the 410 ms wait
              actions: 'bannerQueue',
            },
          ],
          after: { [BANNER_DELAY_MS]: 'concealing' },
        },
        // Opened and closed by the scroll itself (see Banner.tsx).
        scrolled: {
          always: [
            { guard: 'pageIsShown', target: 'revealed' },
            { guard: not('isScrolled'), target: 'concealing', actions: 'bannerQueue' },
          ],
        },
        concealing: {
          always: {
            guard: 'bannerWantChanged',
            target: 'concealing',
            reenter: true, // restart the 410 ms wait
            actions: 'bannerQueue',
          },
          after: { [BANNER_DELAY_MS]: 'concealed' },
        },
        // Fully closed. Passes straight through unless a Navigation is under way.
        concealed: {
          always: { guard: 'pageIsShown', target: 'revealed', actions: 'bannerShowWanted' },
        },
      },
    },
  },
});
