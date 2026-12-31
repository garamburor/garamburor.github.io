import { animate, scroll, type AnimationPlaybackControls } from 'motion';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocation } from 'react-router';
import { content } from '../content';
import styles from './about/About.module.css';
import { ExperienceStep } from './about/ExperienceStep';
import { PortraitStep } from './about/PortraitStep';
import { ScrollCue } from './about/ScrollCue';
import { reducedMotion, SCRAMBLE_SECONDS } from '../components/scramble/scramble';
import { hasModifier } from '../navigation/useItemKeys';
import { useScrollNavigation, type ScrolledUp } from '../navigation/useScrollNavigation';
import { sequencer } from './about/sequencer';
import {
  FADE_FRAMES,
  ROW_FRAMES,
  RULE_FRAMES,
  TEXT_SECONDS,
  timedGroup,
} from './about/timedReveals';
import { TextStep } from './about/TextStep';
import { buildTrack, nearestStep, nextHold, previousHold } from './about/timeline';
import type { PageProps } from './types';
import { useFadeTransitions } from './useFadeTransitions';

const TRACK = buildTrack(4);
const LAST = TRACK.steps.length - 1;

/** Step 1's fade in on Enter lasts exactly as long as its scramble, with linear opacity. */
const ENTER = { duration: SCRAMBLE_SECONDS, ease: 'linear' } as const;

/** How long the Scroll cue's glide to the next Hold takes, in seconds. */
const GLIDE_SECONDS = 1.2;

/** How long a Step is there, from the start of its Reveal, before scrolling can leave the Page, in ms. */
const STEP_MS = 1000;

/**
 * About: four Steps pinned on screen, over an invisible scroll track. Scrolling
 * doesn't move the Steps; it picks which one should show (the one whose Hold is
 * nearest), and the shown Step Conceals on a timer before that one Reveals.
 * The scroll snaps to each Hold (see docs/structure.md, section 5). On the last
 * Step, scrolling further goes to Contact; on the first, scrolling up goes to
 * Work. It opens on Step 1, or on the last one when scrolling up from Contact.
 *
 * The Page's Enter and Exit are timed fades of the whole stage: the Step it
 * opens on and the Scroll cue fade in on Enter (as long as the scramble), and whatever is
 * visible fades out on Exit (300 ms).
 */
export default function AboutPage(props: PageProps) {
  const { state } = useLocation() as { state: ScrolledUp | null };
  // `from`, as a reload keeps the state
  const [first] = useState(() => (props.from === 'contact' && state?.scrolledUp ? LAST : 0));
  const stage = useFadeTransitions(props, ENTER);
  const column = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLParagraphElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const interests = useRef<HTMLParagraphElement>(null);
  const portrait = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);
  const [portraitRunning, setPortraitRunning] = useState(first === LAST);
  /** The Step shown and when it started its Reveal, or null between two Steps. */
  const shown = useRef<{ step: number; since: number } | null>(null);

  /** Whether the column is still on Step `step`, and it has been there for long enough. */
  const restsOn = (step: number) => {
    const container = column.current;
    return (
      props.phase === 'shown' &&
      container !== null &&
      Math.abs(progressOf(container) - TRACK.steps[step]!.holdStart / TRACK.length) < 0.01 &&
      shown.current?.step === step &&
      performance.now() - shown.current.since > STEP_MS
    );
  };
  useScrollNavigation({
    up: { to: 'work', ready: () => restsOn(0) },
    down: { to: 'contact', ready: () => restsOn(LAST) },
  });

  useEffect(() => {
    const container = column.current;
    const sections = Array.from(container?.querySelectorAll<HTMLElement>(`.${styles.step}`) ?? []);
    // Text rows only; each job's line (the row just before it) follows its row.
    const rows = Array.from(table.current?.rows ?? []).filter(
      (row) => !row.querySelector(`.${styles.rule}`),
    );
    if (!container || !intro.current || !interests.current || !portrait.current || !cue.current)
      return;

    // Every Step's timed Reveal and Conceal (see timedReveals.ts).
    const groups = [
      timedGroup({ slots: [[{ element: intro.current, frames: FADE_FRAMES, scrambles: true }]] }),
      reducedMotion()
        ? // The whole table fades at once, in place.
          timedGroup({
            slots: [
              [...rows, ...(table.current?.querySelectorAll(`.${styles.rule}`) ?? [])].map(
                (element) => ({ element, frames: FADE_FRAMES, scrambles: false }),
              ),
            ],
          })
        : // On Conceal the lines shrink away first, then the rows rise, top row
          // first, so no row ever rises into one still showing.
          timedGroup({
            slots: rows.map((row) => {
              const rule = row.previousElementSibling?.querySelector(`.${styles.rule}`);
              return [
                { element: row, frames: ROW_FRAMES, scrambles: true, concealPhase: 1 },
                ...(rule
                  ? [{ element: rule, frames: RULE_FRAMES, scrambles: false, concealPhase: 0 }]
                  : []),
              ];
            }),
            concealOrder: 'first-first',
          }),
      timedGroup({
        slots: [[{ element: interests.current, frames: FADE_FRAMES, scrambles: true }]],
      }),
      timedGroup({
        slots: [[{ element: portrait.current, frames: FADE_FRAMES, scrambles: true }]],
      }),
    ];

    // The Scroll cue fades out as the Portrait Reveals, and back in as it Conceals.
    const button = cue.current;
    let cueFade: AnimationPlaybackControls | undefined;
    const fadeCue = (opacity: number) => {
      cueFade?.stop();
      cueFade = animate(button, { opacity }, { duration: TEXT_SECONDS, ease: 'linear' });
    };

    // A concealed Step ignores clicks, hovers and Tab.
    const setInert = (shown: number | null) =>
      sections.forEach((section, i) => {
        section.inert = i !== shown;
      });

    // On arrival the first Step is shown at once; the Page Enter fades it in.
    container.scrollTop =
      (TRACK.steps[first]!.holdStart / TRACK.length) *
      (container.scrollHeight - container.clientHeight);
    groups[first]?.set();
    setInert(first);
    button.style.opacity = first === LAST ? '0' : '1';
    shown.current = { step: first, since: -Infinity }; // the Enter is long enough
    const steps = sequencer(groups, first, {
      onReveal: (i) => {
        shown.current = { step: i, since: performance.now() };
        setInert(i);
        if (i === LAST) {
          setPortraitRunning(true);
          fadeCue(0);
        }
      },
      onConceal: (i) => {
        shown.current = null;
        setInert(null);
        if (i === LAST) {
          fadeCue(1);
        }
      },
      onConcealed: (i) => {
        if (i === LAST) setPortraitRunning(false);
      },
    });

    // The scroll only decides which Step should show.
    const follow = (progress: number) => {
      const position = progress * TRACK.length;
      button.inert = nextHold(TRACK, position) === null;
      steps.goTo(nearestStep(TRACK, position));
    };
    follow(progressOf(container));
    const stopScroll = scroll(follow, { container });

    return () => {
      stopScroll();
      steps.stop();
      cueFade?.stop();
      groups.forEach((group) => group.stop());
    };
  }, [first]);

  // The Scroll cue's glide: slower than the browser's own smooth scroll, and
  // the visitor's own scrolling stops it.
  const glide = useRef<{ animation: AnimationPlaybackControls; target: number } | null>(null);

  const goToHold = useCallback((direction: 'next' | 'previous') => {
    const container = column.current;
    if (!container) return;
    // During a glide, it goes one Hold further than the glide was heading.
    const from = glide.current?.target ?? progressOf(container) * TRACK.length;
    const next = direction === 'next' ? nextHold(TRACK, from) : previousHold(TRACK, from);
    if (next === null) return;
    glide.current?.animation.stop();
    const range = container.scrollHeight - container.clientHeight;
    const top = (next / TRACK.length) * range;
    if (reducedMotion()) {
      container.scrollTop = top; // straight there
      return;
    }
    // Mandatory snapping would pull every scripted step back to a snap point.
    container.style.scrollSnapType = 'none';
    const animation = animate(container.scrollTop, top, {
      duration: GLIDE_SECONDS,
      ease: 'easeInOut',
      onUpdate: (top) => {
        container.scrollTop = top;
      },
      onComplete: () => {
        glide.current = null;
        container.style.scrollSnapType = '';
      },
    });
    glide.current = { animation, target: next };
  }, []);

  // Up and Down go one Step, as a scroll does. At either end they leave the Page
  // instead (useScrollNavigation, above).
  const { phase } = props;
  useEffect(() => {
    if (phase !== 'shown') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      if (event.defaultPrevented || hasModifier(event)) return;
      event.preventDefault(); // not also the browser's own scroll
      if (!event.repeat) goToHold(event.key === 'ArrowDown' ? 'next' : 'previous');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, goToHold]);

  useEffect(() => {
    const container = column.current;
    if (!container) return;
    // Snapping comes back on, so the scroll settles on the nearest Step.
    const stopGlide = (event?: Event) => {
      if (!glide.current) return;
      // Up and Down carry on from where the glide was heading
      if (event instanceof KeyboardEvent && /^Arrow(Up|Down)$/.test(event.key)) return;
      glide.current.animation.stop();
      glide.current = null;
      container.style.scrollSnapType = '';
    };
    const events = ['wheel', 'touchstart', 'keydown'] as const;
    events.forEach((type) => container.addEventListener(type, stopGlide, { passive: true }));
    return () => {
      events.forEach((type) => container.removeEventListener(type, stopGlide));
      stopGlide();
    };
  }, []);

  return (
    <div
      ref={column}
      className={styles.column}
      style={{ '--about-length': TRACK.length } as CSSProperties}
    >
      <section ref={stage} className={styles.stage}>
        <div className={styles.content}>
          <section className={styles.step}>
            <TextStep ref={intro} text={content.about.intro} />
          </section>
          <section className={styles.step}>
            <ExperienceStep ref={table} />
          </section>
          <section className={styles.step}>
            <TextStep ref={interests} text={content.about.interests} />
          </section>
          <section className={styles.step}>
            <PortraitStep ref={portrait} running={portraitRunning} />
          </section>
          <ScrollCue ref={cue} onClick={() => goToHold('next')} />
        </div>
      </section>
      <div className={styles.track} aria-hidden="true">
        {/* One snap point per Step, where it is fully revealed */}
        {TRACK.steps.map((step, i) => (
          <div
            key={i}
            className={styles.snap}
            style={{ '--about-at': step.holdStart } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

/** How far down the track the column is scrolled, from 0 (top) to 1 (bottom). */
function progressOf(container: HTMLElement) {
  const range = container.scrollHeight - container.clientHeight;
  return range > 0 ? container.scrollTop / range : 0;
}
