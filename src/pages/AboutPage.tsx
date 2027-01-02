import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { content } from '../content';
import styles from './about/About.module.css';
import { ExperienceStep } from './about/ExperienceStep';
import { PortraitStep } from './about/PortraitStep';
import { ScrollCue } from './about/ScrollCue';
import {
  applyState,
  lineConceal,
  lineReveal,
  rowConceal,
  rowReveal,
  type PartState,
} from './about/stepMotion';
import { reducedMotion, scrambleAt, SCRAMBLE_SECONDS } from '../components/scramble/scramble';
import { useScroller } from '../navigation/ScrollerContext';
import { aboutPosition, stepPresence } from '../navigation/scrollTrack';
import { TextStep } from './about/TextStep';
import type { PagePhase, PageProps } from './types';
import { usePresence } from './usePresence';

const LAST = 3;

/** The Enter's fade lasts exactly as long as the scramble, with linear opacity. */
const ENTER = { duration: SCRAMBLE_SECONDS, ease: 'linear' } as const;

/** The Portrait is thousands of letters: it is made ready this far ahead, in Steps, while the one before clears. */
const PORTRAIT_FROM = 1.6;

/**
 * About: four Steps on top of each other. Nothing here scrolls: the Scroller's
 * position says how far along the track the visitor is, and each Step is drawn
 * as it is at that point, its Reveal or Conceal part of the way through. They
 * rest on one Step at a time (see docs/structure.md, section 5).
 *
 * The Page's Enter and Exit fade the whole stage, with the Step that shows: by
 * URL or a click that is Step 1, and scrolling up from Contact, Step 4.
 */
export default function AboutPage(props: PageProps) {
  const scroller = useScroller();
  const stage = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLParagraphElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const interests = useRef<HTMLParagraphElement>(null);
  const portrait = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLButtonElement>(null);
  const [portraitReady, setPortraitReady] = useState(false);
  const [portraitMoving, setPortraitMoving] = useState(false);

  /** How much of the Page shows, apart from its Steps. */
  const presence = useRef(0);
  /** The round of the scramble each text is at. */
  const rounds = useRef(new Map<Element, number>());

  const draw = (phase: PagePhase) => {
    const position = aboutPosition(scroller.position);
    const shown = [0, 1, 2, 3].map((step) => stepPresence(scroller.position, step));

    const scrambles = (element: Element, share: number) => {
      // A timed Exit is only a fade
      if (phase === 'exiting') return;
      const round = scrambleAt(element, share, rounds.current.get(element) ?? -1);
      rounds.current.set(element, round);
    };
    const fade = (element: HTMLElement, step: number) => {
      applyState(element, { opacity: shown[step]! });
      if (shown[step]! > 0) scrambles(element, shown[step]! * presence.current);
    };

    stage.current!.style.opacity = String(presence.current);
    fade(intro.current!, 0);
    fade(interests.current!, 2);
    fade(portrait.current!, LAST);

    // Step 2, row by row; each job's line is in the row just before it
    const rows = [...table.current!.rows].filter((row) => !row.querySelector(`.${styles.rule}`));
    const whole = reducedMotion();
    rows.forEach((row, i) => {
      const line = row.previousElementSibling?.querySelector<HTMLElement>(`.${styles.rule}`);
      let state: PartState;
      let lineState: PartState;
      if (whole) {
        state = lineState = { opacity: shown[1]! };
      } else if (position <= 1) {
        state = rowReveal(shown[1]!, i, rows.length);
        lineState = lineReveal(shown[1]!, i, rows.length);
      } else {
        state = rowConceal(1 - shown[1]!, i, rows.length);
        lineState = lineConceal(1 - shown[1]!, i, rows.length);
      }
      applyState(row, state);
      if (line) applyState(line, lineState);
      if (state.opacity > 0) scrambles(row, state.opacity * presence.current);
    });

    // The Scroll cue makes way for the Portrait
    cue.current!.style.opacity = (1 - shown[LAST]!).toFixed(3);
    cue.current!.inert = position > LAST - 0.5;

    // A Step ignores clicks, hovers and Tab until it mostly shows
    for (const [i, step] of [...stage.current!.querySelectorAll(`.${styles.step}`)].entries()) {
      (step as HTMLElement).inert = shown[i]! < 0.5;
    }

    setPortraitReady(position > PORTRAIT_FROM);
    setPortraitMoving(shown[LAST]! > 0);
  };

  usePresence(props, 'about', ENTER, (share, phase) => {
    presence.current = share;
    draw(phase);
  });

  // From one Step to another. Between two Pages, usePresence draws already.
  const { phase } = props;
  const drawStep = useEffectEvent(() => draw(phase));
  useLayoutEffect(() => {
    if (phase !== 'scrolling') return scroller.subscribe(drawStep);
  }, [scroller, phase]);

  return (
    <section ref={stage} className={styles.stage}>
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
        <PortraitStep ref={portrait} ready={portraitReady} moving={portraitMoving} />
      </section>
      <ScrollCue ref={cue} onClick={() => scroller.glideBy(1)} />
    </section>
  );
}
