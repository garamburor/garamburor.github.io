import { animate, scroll, type AnimationPlaybackControls } from 'motion';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { content } from '../content';
import styles from './about/About.module.css';
import { ExperienceStep } from './about/ExperienceStep';
import { PortraitStep } from './about/PortraitStep';
import { ScrollCue } from './about/ScrollCue';
import { SCRAMBLE_SECONDS } from '../components/scramble/scramble';
import { useScrollOn } from '../navigation/useScrollOn';
import { sequencer } from './about/sequencer';
import {
  FADE_FRAMES,
  ROW_FRAMES,
  RULE_FRAMES,
  TEXT_SECONDS,
  timedGroup,
} from './about/timedReveals';
import { TextStep } from './about/TextStep';
import { buildTrack, nearestStep, nextHold } from './about/timeline';
import type { PageProps } from './types';
import { useFadeTransitions } from './useFadeTransitions';

const TRACK = buildTrack(4);

/** Step 1's fade in on Enter lasts exactly as long as its scramble, with linear opacity. */
const ENTER = { duration: SCRAMBLE_SECONDS, ease: 'linear' } as const;

/** How long the Scroll cue's glide to the next Hold takes, in seconds. */
const GLIDE_SECONDS = 1.2;

/** How long Step 4 is there, from the start of its Reveal, before scrolling can leave it, in ms. */
const LAST_STEP_MS = 1000;

/**
 * About: four Steps pinned on screen, over an invisible scroll track. Scrolling
 * doesn't move the Steps; it picks which one should show (the one whose Hold is
 * nearest), and the shown Step Conceals on a timer before that one Reveals.
 * The scroll snaps to each Hold (see docs/structure.md, section 5). On the last
 * Step, scrolling further goes to Contact.
 *
 * The Page's Enter and Exit are timed fades of the whole stage: Step 1 and the
 * Scroll cue fade in on Enter (as long as the scramble), and whatever is
 * visible fades out on Exit (300 ms).
 */
export default function AboutPage(props: PageProps) {
  const stage = useFadeTransitions(props, ENTER);
  const column = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLParagraphElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const interests = useRef<HTMLParagraphElement>(null);
  const portrait = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);
  const [portraitRunning, setPortraitRunning] = useState(false);
  /** When the last Step started its Reveal, or null while it isn't the one shown. */
  const lastRevealedAt = useRef<number | null>(null);

  useScrollOn('contact', () => {
    const container = column.current;
    return (
      props.phase === 'shown' &&
      container !== null &&
      progressOf(container) > 0.99 &&
      lastRevealedAt.current !== null &&
      performance.now() - lastRevealedAt.current > LAST_STEP_MS
    );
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

    const last = TRACK.steps.length - 1;
    // Every Step's timed Reveal and Conceal (see timedReveals.ts).
    const groups = [
      timedGroup({ slots: [[{ element: intro.current, frames: FADE_FRAMES, scrambles: true }]] }),
      // On Conceal the lines shrink away first, then the rows rise, top row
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

    // On arrival Step 1 is shown at once; the Page Enter fades it in.
    groups[0]?.set();
    setInert(0);
    const steps = sequencer(groups, 0, {
      onReveal: (i) => {
        setInert(i);
        if (i === last) {
          lastRevealedAt.current = performance.now();
          setPortraitRunning(true);
          fadeCue(0);
        }
      },
      onConceal: (i) => {
        setInert(null);
        if (i === last) {
          lastRevealedAt.current = null;
          fadeCue(1);
        }
      },
      onConcealed: (i) => {
        if (i === last) setPortraitRunning(false);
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
  }, []);

  // The Scroll cue's glide: slower than the browser's own smooth scroll, and
  // the visitor's own scrolling stops it.
  const glide = useRef<{ animation: AnimationPlaybackControls; target: number } | null>(null);

  const goToNextHold = useCallback(() => {
    const container = column.current;
    if (!container) return;
    // A click during a glide goes one Hold further than the glide was heading.
    const from = Math.max(progressOf(container) * TRACK.length, glide.current?.target ?? 0);
    const next = nextHold(TRACK, from);
    if (next === null) return;
    glide.current?.animation.stop();
    // Mandatory snapping would pull every scripted step back to a snap point.
    container.style.scrollSnapType = 'none';
    const range = container.scrollHeight - container.clientHeight;
    const animation = animate(container.scrollTop, (next / TRACK.length) * range, {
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

  useEffect(() => {
    const container = column.current;
    if (!container) return;
    // Snapping comes back on, so the scroll settles on the nearest Step.
    const stopGlide = () => {
      if (!glide.current) return;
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
          <ScrollCue ref={cue} onClick={goToNextHold} />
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
