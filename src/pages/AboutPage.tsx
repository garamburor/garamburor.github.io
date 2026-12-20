import { animate, scroll, type AnimationPlaybackControls } from 'motion';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { content } from '../content';
import styles from './about/About.module.css';
import { ExperienceStep } from './about/ExperienceStep';
import { PortraitStep } from './about/PortraitStep';
import { ScrollCue } from './about/ScrollCue';
import { SCRAMBLE_SECONDS } from './about/scramble';
import {
  FADE_FRAMES,
  ROW_FRAMES,
  RULE_FRAMES,
  scrollLink,
  trackKeyframes,
} from './about/scrollAnimations';
import { timedGroup } from './about/timedReveals';
import { TextStep } from './about/TextStep';
import {
  buildTrack,
  CONCEAL,
  isVisible,
  nextHold,
  REVEAL,
  stepSpan,
  type StepSpan,
} from './about/timeline';
import type { PageProps } from './types';
import { useFadeTransitions } from './useFadeTransitions';

const TRACK = buildTrack(4);
const STEP_1 = stepSpan(TRACK, 0);
const STEP_2 = stepSpan(TRACK, 1);
const STEP_3 = stepSpan(TRACK, 2);
const PORTRAIT = stepSpan(TRACK, 3);

/** Step 1's fade in on Enter lasts exactly as long as its scramble, with linear opacity. */
const ENTER = { duration: SCRAMBLE_SECONDS, ease: 'linear' } as const;

/** How long the Scroll cue's glide to the next Hold takes, in seconds. */
const GLIDE_SECONDS = 1.2;

/**
 * About: four Steps pinned on screen, over an invisible scroll track. Scrolling
 * doesn't move the Steps; it plays their Reveals and Conceals, and the scroll
 * snaps to each Step once it is fully revealed (see docs/structure.md, section 5).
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

  useEffect(() => {
    const container = column.current;
    const sections = Array.from(container?.querySelectorAll<HTMLElement>(`.${styles.step}`) ?? []);
    // Text rows only; each job's line (the row just before it) follows its row.
    const rows = Array.from(table.current?.rows ?? []).filter(
      (row) => !row.querySelector(`.${styles.rule}`),
    );
    if (!container || !intro.current || !interests.current || !portrait.current || !cue.current)
      return;

    const length = TRACK.length;
    const reveal = (step: StepSpan) => [step.revealStart, step.holdStart] as [number, number];

    // Text (Steps 1 to 3) plays timed Reveals and Conceals (see timedReveals.ts).
    // Each is shown while the scroll is within half a transition of its Hold,
    // so one Conceals as the next Reveals.
    const near = (step: StepSpan, position: number) =>
      position > step.holdStart - REVEAL / 2 && position < step.holdStart + CONCEAL / 2;
    const texts = [
      {
        group: timedGroup({
          slots: [[{ element: intro.current, frames: FADE_FRAMES, scrambles: true }]],
        }),
        // Step 1 starts revealed by the Page Enter.
        isShown: (position: number) => position < STEP_1.holdStart + CONCEAL / 2,
        shown: false,
      },
      {
        group: timedGroup({
          slots: rows.map((row) => {
            const rule = row.previousElementSibling?.querySelector(`.${styles.rule}`);
            return [
              { element: row, frames: ROW_FRAMES, scrambles: true },
              ...(rule ? [{ element: rule, frames: RULE_FRAMES, scrambles: false }] : []),
            ];
          }),
        }),
        isShown: (position: number) => near(STEP_2, position),
        shown: false,
      },
      {
        group: timedGroup({
          slots: [[{ element: interests.current, frames: FADE_FRAMES, scrambles: true }]],
        }),
        isShown: (position: number) => near(STEP_3, position),
        shown: false,
      },
    ];

    const stops = [
      scrollLink(
        portrait.current,
        container,
        trackKeyframes(FADE_FRAMES, length, reveal(PORTRAIT), null),
      ),
      // The Scroll cue fades out in step with the Portrait's Reveal.
      scrollLink(
        cue.current,
        container,
        trackKeyframes(FADE_FRAMES, length, null, reveal(PORTRAIT)),
      ),
      ...texts.map(({ group }) => group.stop),
    ];

    // Fully concealed Steps (and the faded-out cue) ignore clicks, hovers and Tab.
    const button = cue.current;
    const follow = (progress: number) => {
      const position = progress * length;
      TRACK.steps.forEach((step, i) => {
        const section = sections[i];
        if (section)
          section.inert = !isVisible(step, position, i === 0, i === TRACK.steps.length - 1);
      });
      button.inert = nextHold(TRACK, position) === null;
      setPortraitRunning(position > PORTRAIT.revealStart);
      texts.forEach((text) => {
        const shown = text.isShown(position);
        if (shown !== text.shown) {
          if (!shown) text.group.hide();
          else if (initial) text.group.set();
          else text.group.show();
        }
        text.shown = shown;
      });
    };
    // On arrival, the Page Enter fades in whatever is shown; no Reveal of its own.
    let initial = true;
    follow(progressOf(container));
    initial = false;
    stops.push(scroll(follow, { container }));

    return () => stops.forEach((stop) => stop());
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
