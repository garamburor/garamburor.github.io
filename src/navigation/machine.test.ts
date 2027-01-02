/**
 * Tests for the site state machine. Run with `npm test`.
 *
 * Each test drives the machine with the same events the components send and
 * checks what would be on screen. Fake timers let us skip through the 410 ms
 * Banner waits and the 3 s Ready timeout instantly.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActor } from 'xstate';
import type { PageId } from '../pages';
import { BANNER_DELAY_MS, READY_TIMEOUT_MS, siteMachine } from './machine';

function start(initialPage: PageId = 'work') {
  const actor = createActor(siteMachine, { input: { initialPage } });
  actor.start();
  return actor;
}

type Actor = ReturnType<typeof start>;

const nav = (actor: Actor) => actor.getSnapshot().value.navigation;
const ctx = (actor: Actor) => actor.getSnapshot().context;

/** Load the first Page and finish its Enter, ending on Showing. */
function arrive(page: PageId = 'work') {
  const actor = start(page);
  actor.send({ type: 'READY', page });
  actor.send({ type: 'ENTER_DONE', page });
  return actor;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('first load', () => {
  it('waits for the first Page to be Ready, then Enters it', () => {
    const actor = start('about');
    expect(nav(actor)).toBe('waiting');
    expect(ctx(actor).mounted).toBeNull();
    expect(ctx(actor).current).toBe('about'); // Theme is already About's

    actor.send({ type: 'READY', page: 'about' });
    expect(nav(actor)).toBe('entering');
    expect(ctx(actor).mounted).toBe('about');

    actor.send({ type: 'ENTER_DONE', page: 'about' });
    expect(nav(actor)).toBe('showing');
  });

  it('Enters anyway after 3 s if the Page never becomes Ready', () => {
    const actor = start('photo');
    vi.advanceTimersByTime(READY_TIMEOUT_MS - 1);
    expect(nav(actor)).toBe('waiting');
    vi.advanceTimersByTime(1);
    expect(nav(actor)).toBe('entering');
    expect(ctx(actor).mounted).toBe('photo');
  });
});

describe('Navigation', () => {
  it('Exits, swaps and Enters when the target is already Ready', () => {
    const actor = arrive('work');
    actor.send({ type: 'READY', page: 'about' }); // Preloaded in the background

    actor.send({ type: 'NAVIGATE', page: 'about' });
    expect(nav(actor)).toBe('exiting');
    expect(ctx(actor).current).toBe('work'); // nothing swaps until the Exit is done
    expect(ctx(actor).mounted).toBe('work');

    actor.send({ type: 'EXIT_DONE', page: 'work' });
    expect(nav(actor)).toBe('entering');
    expect(ctx(actor).current).toBe('about');
    expect(ctx(actor).mounted).toBe('about');

    actor.send({ type: 'ENTER_DONE', page: 'about' });
    expect(nav(actor)).toBe('showing');
  });

  it('ignores a Navigation to the Page already shown', () => {
    const actor = arrive('work');
    actor.send({ type: 'NAVIGATE', page: 'work' });
    expect(nav(actor)).toBe('showing');
  });

  it('queues a click made during the Exit: only the latest target is used', () => {
    const actor = arrive('work');
    actor.send({ type: 'READY', page: 'contact' });

    actor.send({ type: 'NAVIGATE', page: 'about' });
    actor.send({ type: 'NAVIGATE', page: 'contact' });
    expect(nav(actor)).toBe('exiting'); // still one Exit, not two

    actor.send({ type: 'EXIT_DONE', page: 'work' });
    expect(ctx(actor).mounted).toBe('contact');
  });

  it('a click made during the Enter starts a new Exit right after it', () => {
    const actor = arrive('work');
    actor.send({ type: 'READY', page: 'about' });
    actor.send({ type: 'READY', page: 'contact' });
    actor.send({ type: 'NAVIGATE', page: 'about' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });
    expect(nav(actor)).toBe('entering');

    actor.send({ type: 'NAVIGATE', page: 'contact' });
    expect(nav(actor)).toBe('entering'); // the Enter is not interrupted

    actor.send({ type: 'ENTER_DONE', page: 'about' });
    expect(nav(actor)).toBe('exiting');
    actor.send({ type: 'EXIT_DONE', page: 'about' });
    expect(ctx(actor).mounted).toBe('contact');
  });

  it('Back during the Enter, to the Page being Entered, just finishes the Enter', () => {
    const actor = arrive('work');
    actor.send({ type: 'READY', page: 'about' });
    actor.send({ type: 'NAVIGATE', page: 'about' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });

    actor.send({ type: 'NAVIGATE', page: 'work' }); // Back
    actor.send({ type: 'NAVIGATE', page: 'about' }); // Forward again
    actor.send({ type: 'ENTER_DONE', page: 'about' });
    expect(nav(actor)).toBe('showing');
    expect(ctx(actor).current).toBe('about');
  });

  it('Back during the Enter lands on the previous Page', () => {
    const actor = arrive('work');
    actor.send({ type: 'READY', page: 'about' });
    actor.send({ type: 'NAVIGATE', page: 'about' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });

    actor.send({ type: 'NAVIGATE', page: 'work' }); // Back
    actor.send({ type: 'ENTER_DONE', page: 'about' });
    actor.send({ type: 'EXIT_DONE', page: 'about' });
    actor.send({ type: 'ENTER_DONE', page: 'work' });
    expect(nav(actor)).toBe('showing');
    expect(ctx(actor).current).toBe('work');
  });

  it('ignores Exit and Enter signals from a Page that is not mounted', () => {
    const actor = arrive('work');
    actor.send({ type: 'READY', page: 'about' });
    actor.send({ type: 'NAVIGATE', page: 'about' });

    actor.send({ type: 'EXIT_DONE', page: 'contact' }); // stale
    expect(nav(actor)).toBe('exiting');
    actor.send({ type: 'ENTER_DONE', page: 'work' }); // wrong kind of signal
    expect(nav(actor)).toBe('exiting');
  });
});

describe('Waiting for a Page that is not Ready', () => {
  it('switches the Theme with an empty Page area, then Enters when Ready', () => {
    const actor = arrive('work');
    actor.send({ type: 'NAVIGATE', page: 'photo' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });

    expect(nav(actor)).toBe('waiting');
    expect(ctx(actor).current).toBe('photo');
    expect(ctx(actor).mounted).toBeNull();
    expect(ctx(actor).previous).toBe('work');

    actor.send({ type: 'READY', page: 'photo' });
    expect(nav(actor)).toBe('entering');
    expect(ctx(actor).mounted).toBe('photo');
  });

  it('a new click while waiting switches the target and restarts the 3 s', () => {
    const actor = arrive('work');
    actor.send({ type: 'NAVIGATE', page: 'photo' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });

    vi.advanceTimersByTime(2000);
    actor.send({ type: 'NAVIGATE', page: 'contact' });
    expect(ctx(actor).current).toBe('contact');

    vi.advanceTimersByTime(2000);
    expect(nav(actor)).toBe('waiting'); // timer was restarted
    vi.advanceTimersByTime(1000);
    expect(ctx(actor).mounted).toBe('contact');
  });

  it('a click while waiting to an already Ready Page Enters it at once', () => {
    const actor = arrive('work');
    actor.send({ type: 'READY', page: 'about' });
    actor.send({ type: 'NAVIGATE', page: 'photo' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });

    actor.send({ type: 'NAVIGATE', page: 'about' });
    expect(nav(actor)).toBe('entering');
    expect(ctx(actor).mounted).toBe('about');
  });
});

describe('Banner', () => {
  const banner = (actor: Actor) => actor.getSnapshot().value.banner;
  const text = (actor: Actor) => ctx(actor).bannerText;

  it('on arrival, stays closed until the first Page has Entered', () => {
    const actor = start('about');
    expect(banner(actor)).toBe('concealing');
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(banner(actor)).toBe('concealed');
    actor.send({ type: 'READY', page: 'about' });
    expect(banner(actor)).toBe('concealed'); // Ready, but still Entering
    expect(text(actor)).toBe('');

    actor.send({ type: 'ENTER_DONE', page: 'about' });
    expect(banner(actor)).toBe('revealed');
    expect(text(actor)).toBe('ABOUT');
  });

  it('closes at the click and opens once the new Page has Entered', () => {
    const actor = arrive('work');
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(text(actor)).toBe('WORK');

    actor.send({ type: 'NAVIGATE', page: 'contact' });
    expect(banner(actor)).toBe('concealing');
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(banner(actor)).toBe('concealed');
    actor.send({ type: 'READY', page: 'contact' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });
    expect(banner(actor)).toBe('concealed');
    actor.send({ type: 'ENTER_DONE', page: 'contact' });
    expect(banner(actor)).toBe('revealed');
    expect(text(actor)).toBe('CONTACT');
  });

  it('closes at the click even if hovering had already opened it on that Page', () => {
    const actor = arrive('work');
    vi.advanceTimersByTime(BANNER_DELAY_MS);
    actor.send({ type: 'PREVIEW', page: 'about' });
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(text(actor)).toBe('ABOUT');

    actor.send({ type: 'NAVIGATE', page: 'about' });
    expect(banner(actor)).toBe('concealing');
  });

  it('finishes closing first when the Page Enters faster than that', () => {
    const actor = arrive('work');
    vi.advanceTimersByTime(BANNER_DELAY_MS);
    actor.send({ type: 'READY', page: 'photo' });
    actor.send({ type: 'NAVIGATE', page: 'photo' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });
    actor.send({ type: 'ENTER_DONE', page: 'photo' });
    expect(banner(actor)).toBe('concealing');
    vi.advanceTimersByTime(BANNER_DELAY_MS);
    expect(text(actor)).toBe('PHOTO');
  });

  it('hovering during a Navigation never opens it early', () => {
    const actor = arrive('work');
    vi.advanceTimersByTime(BANNER_DELAY_MS);
    actor.send({ type: 'NAVIGATE', page: 'about' });
    vi.advanceTimersByTime(BANNER_DELAY_MS);
    actor.send({ type: 'PREVIEW', page: 'contact' });
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(banner(actor)).toBe('concealed');
  });

  it('shows the Preview while hovering and returns afterwards', () => {
    const actor = arrive('work');
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);

    actor.send({ type: 'PREVIEW', page: 'about' });
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(text(actor)).toBe('ABOUT');

    actor.send({ type: 'PREVIEW_END' });
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(text(actor)).toBe('WORK');
  });

  it('a hover shorter than 410 ms never Conceals the Banner', () => {
    const actor = arrive('work');
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);

    actor.send({ type: 'PREVIEW', page: 'about' });
    vi.advanceTimersByTime(200);
    actor.send({ type: 'PREVIEW_END' });
    expect(banner(actor)).toBe('revealed');
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(banner(actor)).toBe('revealed');
    expect(text(actor)).toBe('WORK');
  });

  it('sweeping across several links only shows the last one', () => {
    const actor = arrive('work');
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);

    actor.send({ type: 'PREVIEW', page: 'about' });
    vi.advanceTimersByTime(300);
    actor.send({ type: 'PREVIEW', page: 'contact' });
    vi.advanceTimersByTime(300);
    expect(banner(actor)).toBe('waiting'); // wait restarted, not Concealed yet
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(text(actor)).toBe('CONTACT');
  });

  it('a Navigation ends the Preview, so Back never shows a stale hover', () => {
    const actor = arrive('work');
    actor.send({ type: 'PREVIEW', page: 'about' });
    actor.send({ type: 'NAVIGATE', page: 'about' }); // click while hovering
    actor.send({ type: 'NAVIGATE', page: 'work' }); // Back, no pointer-leave ever came
    actor.send({ type: 'READY', page: 'work' });
    actor.send({ type: 'EXIT_DONE', page: 'work' });
    actor.send({ type: 'ENTER_DONE', page: 'work' });
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(text(actor)).toBe('WORK');
  });

  it('Not Found shows 4O4', () => {
    const actor = arrive('404');
    vi.advanceTimersByTime(2 * BANNER_DELAY_MS);
    expect(text(actor)).toBe('4O4');
  });
});

describe('scrolling between two Pages', () => {
  const scroll = (actor: Actor, page: PageId, whole = false) =>
    actor.send({ type: 'SCROLL', page, whole });

  it('swaps the Pages and the closed Banner where they meet, and shows the one it ends on', () => {
    const actor = arrive('work');
    vi.advanceTimersByTime(BANNER_DELAY_MS);
    expect(ctx(actor).bannerText).toBe('WORK');

    scroll(actor, 'work');
    expect(nav(actor)).toBe('scrolling');
    expect(actor.getSnapshot().value.banner).toBe('scrolled');
    expect(ctx(actor).mounted).toBe('work');

    scroll(actor, 'about');
    expect(ctx(actor)).toMatchObject({ mounted: 'about', previous: 'work', bannerText: 'ABOUT' });

    scroll(actor, 'about', true);
    expect(nav(actor)).toBe('showing');
    expect(actor.getSnapshot().value.banner).toBe('revealed');
  });

  it('can go back before or after the swap', () => {
    const actor = arrive('work');
    scroll(actor, 'work');
    scroll(actor, 'about');
    scroll(actor, 'work');
    scroll(actor, 'work', true);
    expect(nav(actor)).toBe('showing');
    expect(ctx(actor)).toMatchObject({ current: 'work', mounted: 'work', target: 'work' });
  });

  it('gives way to a click, from where the scroll is', () => {
    const actor = arrive('work');
    scroll(actor, 'work');
    actor.send({ type: 'NAVIGATE', page: 'contact' });
    expect(nav(actor)).toBe('exiting');
    expect(actor.getSnapshot().value.banner).toBe('concealing');
    scroll(actor, 'about'); // too late
    expect(ctx(actor).mounted).toBe('work');
  });

  it('a click on the Page that is part of the way in finishes its Enter', () => {
    const actor = arrive('work');
    scroll(actor, 'about');
    actor.send({ type: 'NAVIGATE', page: 'about' });
    expect(nav(actor)).toBe('entering');
  });
});
