import { useAnimate } from 'motion/react-mini';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { closeAudio } from '../audio/siteAudio';
import { CanvasSketch } from '../components/CanvasSketch';
import { reducedMotion } from '../components/scramble/scramble';
import { useScrollNavigation } from '../navigation/useScrollNavigation';
import { createSequencer } from '../sketches/sequencer';
import { PhotoSquares } from './photo/PhotoSquares';
import { usesPhotoSquares } from './photo/squareCells';
import { WORK_SLIDE_IN_MS, WORK_SLIDE_OUT_MS } from './transitionTimes';
import type { PageProps } from './types';
import { ApcSynth } from './work/ApcSynth';
import { CoffeeMug } from './work/CoffeeMug';
import { Columns } from './work/Columns';
import { Finder } from './work/finder/Finder';
import { SequencerKeys } from './work/SequencerKeys';
import { useHoldTooltips } from './work/useHoldTooltips';
import type { Note } from '../sketches/randomSequence';
import { itemFromHash, linkTo, root } from './work/finder/items';
import { InstaxStack } from './work/InstaxStack';
import { Tp7 } from './work/Tp7';
import { UsbKey } from './work/UsbKey';
import styles from './work/Work.module.css';

/**
 * The Instax stack, USB key, APC synth, TP-7 and Coffee mug slide in after the grid, and
 * out before it. They come in fast and slow down all the way to their place, as
 * if pushed across a desk.
 */
const SLIDE_IN = { duration: WORK_SLIDE_IN_MS / 1000, ease: [0.25, 1, 0.5, 1] } as const;
const SLIDE_OUT = { duration: WORK_SLIDE_OUT_MS / 1000, ease: 'easeIn' } as const;

/**
 * How far each element is turned when it is just outside the window, in degrees
 * clockwise. It turns back as it slides in. The directions keep the elements
 * clear of each other all the way, in landscape and portrait. The USB key is
 * small, with nothing on its way down: it turns the most.
 */
const TURN = { photos: -25, usb: -150, apc: 25, tp7: 25, mug: 25 };

/** The elements over the grid, and the transform that puts each just outside the window, turned. */
function measureOffstage(root: HTMLElement | null) {
  const find = (name: string | undefined) => root?.querySelector<HTMLElement>(`.${name}`);
  const photos = find(styles.photos);
  const stack = find(styles.stack);
  const usbWrap = find(styles.usbWrap);
  const usb = find(styles.usb);
  const apcWrap = find(styles.apcWrap);
  const apc = find(styles.apc);
  const tp7Wrap = find(styles.tp7Wrap);
  const tp7 = find(styles.tp7);
  const mug = find(styles.mug);
  if (!photos || !stack || !usbWrap || !usb) return null;
  if (!apcWrap || !apc || !tp7Wrap || !tp7 || !mug) return null;
  // Measured in place (a Page about to Enter is already moved away), but
  // turned, as the corners of a turned element reach further
  const turned = (block: HTMLElement, drawing: HTMLElement, turn: number) => {
    block.style.transform = `rotate(${turn}deg)`;
    return drawing.getBoundingClientRect();
  };
  const photosBox = turned(photos, stack, TURN.photos);
  const usbBox = turned(usbWrap, usb, TURN.usb);
  const apcBox = turned(apcWrap, apc, TURN.apc);
  const tp7Box = turned(tp7Wrap, tp7, TURN.tp7);
  // The mug turns about the window's corner, which its own box already allows for
  mug.style.transform = '';
  const mugBox = mug.getBoundingClientRect();
  // In portrait, the columns of row 2 that aren't showing are outside already: they stay put
  const row2 = (box: DOMRect, x: number, y: number, turn: number) =>
    box.right <= 0 || box.left >= window.innerWidth
      ? 'none'
      : `translate(${x}px, ${y}px) rotate(${turn}deg)`;
  return [
    { element: photos, away: row2(photosBox, -photosBox.right, 0, TURN.photos) },
    { element: usbWrap, away: row2(usbBox, 0, -usbBox.bottom, TURN.usb) },
    {
      element: apcWrap,
      away: `translate(0px, ${window.innerHeight - apcBox.top}px) rotate(${TURN.apc}deg)`,
    },
    { element: tp7Wrap, away: row2(tp7Box, window.innerWidth - tp7Box.left, 0, TURN.tp7) },
    {
      element: mug,
      away: `translate(${-mugBox.right}px, ${-mugBox.bottom}px) rotate(${TURN.mug}deg)`,
    },
  ];
}

/**
 * Work: the Sequencer fills the Page; the Instax stack, the USB key, the APC
 * synth, the TP-7 and the Coffee mug sit on top of it. The URL's hash says what
 * the USB key's Finder window shows (/work#sol), or that it is closed.
 *
 * Enter: squares fill the Sequencer's cells and settle to the background while
 * the grid draws itself from the top right corner, then the Instax stack
 * slides in from the left, the USB key from the top, the APC synth from the bottom, the TP-7 from the
 * right and the Coffee mug from the top left corner, each turning into its
 * place as it slows down. Exit: the same in reverse, speeding up.
 * With reduced motion both are instant. Going to Photo, the Exit leaves the
 * Photo squares behind; coming from Photo, the Enter starts with them.
 *
 * Scrolling down goes to About, unless the Finder window is open.
 */
export default function WorkPage({ phase, from, to, onEnterDone, onExitDone }: PageProps) {
  const [animated] = useState(() => !reducedMotion());
  const [scope, animate] = useAnimate<HTMLElement>();
  const [sequencerRunning, setSequencerRunning] = useState(false);
  const [sequencer] = useState(() =>
    createSequencer({ startHidden: animated, onRunning: setSequencerRunning }),
  );
  // The Coffee mug is away while the Sequencer runs. It stays as it is once the Exit starts.
  const [mugConcealed, setMugConcealed] = useState(false);
  if (phase !== 'exiting' && mugConcealed !== sequencerRunning) setMugConcealed(sequencerRunning);

  // Playing the Sequencer with the keyboard. When it stops, the Coffee mug has the focus back.
  const mug = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState<Note | null>(null);
  const enterGrid = () => {
    const first = sequencer.playRandom();
    if (first) setCursor(first);
  };
  useHoldTooltips(scope);

  const { hash } = useLocation();
  const navigate = useNavigate();
  const usb = useRef<HTMLButtonElement>(null);
  // Opens once everything is in place, and closes as soon as the Exit starts
  const openItem = phase === 'shown' ? itemFromHash(hash) : null;
  // A finger on the devices turns a knob or the tape instead
  useScrollNavigation(
    { down: { to: 'about', ready: () => phase === 'shown' && openItem === null } },
    `.${styles.apcBox}, .${styles.tp7Box}`,
  );
  const usbRect = useCallback(() => usb.current?.getBoundingClientRect() ?? null, []);

  /** Whether the canvas was left with the Photo squares, by an Exit to Photo that was called off. */
  const squaresLeft = useRef(false);

  // Leaving Work releases the audio everything here shares.
  useEffect(() => closeAudio, []);

  // Start with the elements outside the window, before the first paint.
  useLayoutEffect(() => {
    if (!animated) return;
    for (const { element, away } of measureOffstage(scope.current) ?? []) {
      element.style.transform = away;
    }
    // Only on mount: a Page always Enters right after it mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'shown') return;
    let cancelled = false;
    const entering = phase === 'entering';

    async function run() {
      const parts = animated ? measureOffstage(scope.current) : null;
      if (!parts) return;
      if (entering) {
        // Back outside the window until the grid is drawn
        for (const { element, away } of parts) element.style.transform = away;
      }
      const slide = async (options: typeof SLIDE_IN | typeof SLIDE_OUT) => {
        await Promise.all(
          parts.map(({ element, away }) =>
            animate(element, { transform: entering ? [away, 'none'] : ['none', away] }, options),
          ),
        );
        // Keep the end position once the animation lets go
        for (const { element, away } of parts) element.style.transform = entering ? '' : away;
      };
      if (entering) {
        await sequencer.enter(squaresLeft.current || usesPhotoSquares(from, 'work'));
        squaresLeft.current = false;
        if (!cancelled) await slide(SLIDE_IN);
      } else {
        await slide(SLIDE_OUT);
        if (cancelled) return;
        squaresLeft.current = usesPhotoSquares('work', to);
        await sequencer.exit(squaresLeft.current);
      }
    }

    void run().then(() => {
      if (cancelled) return;
      if (entering) onEnterDone();
      else onExitDone();
    });

    // If the Page disappears or the phase changes mid-animation, don't report a stale "done".
    return () => {
      cancelled = true;
    };
    // `from` and `to` are read when the phase starts: a later click doesn't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, animate, sequencer, animated, onEnterDone, onExitDone]);

  return (
    <section ref={scope} className={styles.work}>
      {/* Under the canvas, until it draws them itself and then covers them */}
      {animated && phase === 'entering' && usesPhotoSquares(from, 'work') && <PhotoSquares />}
      <CanvasSketch sketch={sequencer.sketch} className={styles.sequencer} />
      {mugConcealed && (
        <SequencerKeys
          sequencer={sequencer}
          cursor={cursor}
          onCursor={setCursor}
          onStopped={() => mug.current?.focus({ preventScroll: true })}
        />
      )}
      <CoffeeMug
        ref={mug}
        concealed={mugConcealed}
        onClick={sequencer.playRandom}
        onEnter={enterGrid}
      />
      <Columns chevrons={phase === 'shown'}>
        <UsbKey ref={usb} open={openItem !== null} onOpen={() => navigate(linkTo(root))} />
        <InstaxStack />
        <Tp7 leaving={phase === 'exiting'} />
      </Columns>
      <ApcSynth />
      <Finder
        item={openItem}
        usbRect={usbRect}
        onOpen={(item) => navigate(linkTo(item))}
        onClose={() => navigate('/work')}
        onClosed={() => usb.current?.focus({ preventScroll: true })}
      />
    </section>
  );
}
