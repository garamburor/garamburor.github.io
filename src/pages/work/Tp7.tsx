import { useEffect, useRef, useState } from 'react';
import { content } from '../../content';
import { tiltOf } from './tilt';
import { createDeck, type Tp7View } from './tp7Deck';
import { formatTime, meterHeight, type TransportEvent } from './tp7Transport';
import styles from './Work.module.css';

/** The parts of the SVG that can be pressed, by id. */
const BUTTONS: Record<string, { name: string; event: TransportEvent }> = {
  screen: { name: 'Turn the TP-7 on or off', event: { type: 'screen' } },
  play: { name: 'Play, play in reverse, or record if armed', event: { type: 'play' } },
  stop: { name: 'Stop, or back to the start', event: { type: 'stop' } },
  rec: { name: 'Arm or disarm recording', event: { type: 'record' } },
  back: { name: 'Previous track', event: { type: 'skip', by: -1 } },
  frwrd: { name: 'Next track', event: { type: 'skip', by: 1 } },
};

/** The order Left and Right go through them, as on the device. */
const KEY_ORDER = ['screen', 'back', 'frwrd', 'rec', 'play', 'stop'];

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvg(name: string, attributes: Record<string, string | number>) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

/**
 * A see-through shape over a whole button. The keys in the SVG are open
 * outlines, of which the browser would only make a part pressable.
 */
function createPressArea(part: SVGGraphicsElement) {
  const { x, y, width, height } = part.getBBox();
  const round = Math.abs(width - height) < 1; // the plus and minus buttons
  const area = createSvg('rect', { x, y, width, height, rx: round ? width / 2 : 0 });
  area.classList.add(styles.tp7Button!);
  part.after(area);
  return area;
}

/** A line of text on the screen; `baseline` and `size` are fractions of its height. */
function createScreenLine(screen: SVGGraphicsElement, baseline: number, size: number) {
  const box = screen.getBBox();
  const margin = box.height * 0.1;
  const width = box.width - 2 * margin;
  const text = createSvg('text', {
    x: box.x + margin,
    y: box.y + box.height * baseline,
    'font-size': box.height * size,
    class: styles.tp7Text!,
  }) as SVGTextElement;
  let shown = '';
  let lap = 0; // how far a title too long for the screen scrolls before it repeats
  let shownAt = 0;
  return {
    text,
    show(value: string) {
      if (value !== shown) {
        shown = value;
        shownAt = performance.now();
        text.textContent = value;
        lap = 0;
        if (text.getComputedTextLength() > width) {
          text.textContent = `${value}   `;
          lap = text.getComputedTextLength();
          text.textContent = `${value}   ${value}`;
        }
      }
      // Rests for a second at the start of each lap, then runs a third of the screen a second
      const run = lap / (width / 3);
      const t = ((performance.now() - shownAt) / 1000) % (1 + run);
      const x = lap > 0 ? Math.max(0, t - 1) * (width / 3) : 0;
      text.setAttribute('transform', `translate(${-x} 0)`);
    },
  };
}

/** Where a VU meter turns from white to orange: the top 6 dB */
const METER_HOT = 1 - 6 / 36;

/** Fills a VU meter's bar from the bottom, with a gradient of hard edges. */
function createMeter(bar: SVGGraphicsElement, id: string) {
  const inline = bar.style.cssText;
  const off = getComputedStyle(bar).fill;
  const box = bar.getBBox();
  const gradient = createSvg('linearGradient', {
    id,
    gradientUnits: 'userSpaceOnUse',
    x1: 0,
    x2: 0,
    y1: box.y + box.height,
    y2: box.y,
  });
  const colors = ['#fefaeb', '#fefaeb', 'rgb(246, 97, 0)', 'rgb(246, 97, 0)', off, off];
  const stops = colors.map((color) => createSvg('stop', { 'stop-color': color, offset: 0 }));
  gradient.append(...stops);
  bar.before(gradient);
  bar.style.fill = `url(#${id})`;
  bar.style.stroke = `url(#${id})`;
  const show = (level: number) => {
    const height = meterHeight(level);
    const white = Math.min(height, METER_HOT);
    [0, white, white, height, height, 1].forEach((offset, i) =>
      stops[i]!.setAttribute('offset', String(offset)),
    );
  };
  const remove = () => {
    gradient.remove();
    bar.style.cssText = inline;
  };
  return { show, remove };
}

/**
 * The TP-7: an SVG of the recorder. The screen turns it on and
 * off, and the play and record buttons turn it on too; it plays the songs in `content.ts` and records the Sequencer and APC
 * synth. The wheel turns with the tape and can be dragged to scrub; the line
 * across the VU meters sets the volume.
 *
 * As with the APC synth, the SVG is put in the page so its parts can be
 * listened to and moved. The sound is in tp7Deck.ts.
 */
export function Tp7({ leaving }: { leaving: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const deckRef = useRef<ReturnType<typeof createDeck> | null>(null);
  const [svg, setSvg] = useState('');
  const { image, tooltip } = content.work.tp7;

  // Load the SVG (already Preloaded with the Page, so this comes from the cache).
  useEffect(() => {
    let cancelled = false;
    fetch(image)
      .then((response) => response.text())
      .then((text) => !cancelled && setSvg(text))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [image]);

  // Go quiet as soon as the visitor leaves Work, during its Exit.
  useEffect(() => {
    if (leaving) deckRef.current?.pause();
  }, [leaving]);

  // Wire up the parts once the SVG is in the page.
  useEffect(() => {
    const root = holder.current;
    const screen = root?.querySelector<SVGGraphicsElement>('#screen');
    const wheel = root?.querySelector<SVGGraphicsElement>('#wheel');
    if (!root || !screen || !wheel) return;

    const deck = createDeck();
    deckRef.current = deck;
    const listeners = new AbortController();
    const { signal } = listeners;

    // ---- Buttons ----
    const pressAreas: SVGElement[] = [];
    for (const [id, { name, event }] of Object.entries(BUTTONS)) {
      const part = root.querySelector<SVGGraphicsElement>(`#${id}`);
      if (!part) continue;
      const button = createPressArea(part);
      pressAreas.push(button);
      button.setAttribute('role', 'button');
      button.setAttribute('aria-label', name);
      button.setAttribute('tabindex', '0');
      button.dataset.order = String(KEY_ORDER.indexOf(id));
      if (id === 'play') button.dataset.entry = '';
      button.addEventListener('click', () => deck.send(event), { signal });
      button.addEventListener(
        'keydown',
        (press) => {
          if (press.key !== 'Enter' && press.key !== ' ') return;
          press.preventDefault();
          if (!press.repeat) deck.send(event);
        },
        { signal },
      );
    }

    // ---- Wheel: follows the pointer's angle around its centre ----
    let heldBy: number | null = null;
    let lastAngle = 0;
    const pointerAngle = (event: PointerEvent) => {
      const box = wheel.getBoundingClientRect();
      const dx = event.clientX - (box.x + box.width / 2);
      const dy = event.clientY - (box.y + box.height / 2);
      return (Math.atan2(dy, dx) * 180) / Math.PI;
    };
    wheel.addEventListener(
      'pointerdown',
      (event) => {
        if (heldBy !== null || event.button !== 0 || !deck.grab()) return;
        event.preventDefault();
        event.stopPropagation(); // in portrait, not also a swipe of the row
        heldBy = event.pointerId;
        lastAngle = pointerAngle(event);
        wheel.setPointerCapture(event.pointerId);
      },
      { signal },
    );
    wheel.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== heldBy) return;
        const angle = pointerAngle(event);
        // The shortest way round, so crossing ±180° doesn't count as a full turn
        deck.turn(((angle - lastAngle + 540) % 360) - 180);
        lastAngle = angle;
      },
      { signal },
    );
    const release = (event: PointerEvent) => {
      if (event.pointerId !== heldBy) return;
      heldBy = null;
      deck.release();
    };
    wheel.addEventListener('pointerup', release, { signal });
    wheel.addEventListener('pointercancel', release, { signal });

    // ---- Volume: the line across the VU meters, dragged up and down ----
    const line = root.querySelector<SVGGraphicsElement>('#slider');
    const track = root.querySelector<SVGGraphicsElement>('#vu1');
    if (line && track) {
      const travel = track.getBBox();
      const lineBox = line.getBBox();
      const drawnAt = (travel.y + travel.height - lineBox.y) / travel.height;
      const margin = 4; // so the ends are easy to reach
      const area = createSvg('rect', {
        x: lineBox.x,
        y: travel.y - margin,
        width: lineBox.width,
        height: travel.height + 2 * margin,
        role: 'slider',
        tabindex: 0,
        'aria-label': 'Volume',
        'aria-orientation': 'vertical',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
      });
      area.classList.add(styles.tp7Volume!);
      line.after(area);
      pressAreas.push(area);

      const setVolume = (height: number) => {
        const volume = Math.max(0, Math.min(1, height));
        deck.setVolume(volume);
        line.setAttribute('transform', `translate(0 ${(drawnAt - volume) * travel.height})`);
        area.setAttribute('aria-valuenow', String(Math.round(volume * 100)));
      };
      // Starts where the graphic draws it, or where it was left
      setVolume(deck.getVolume() ?? drawnAt);

      const follow = (event: PointerEvent) => {
        // Along the tilted device, from the middle of the meters: the centre of
        // the bounding box is the same however much the device is tilted
        const box = area.getBoundingClientRect();
        const dx = event.clientX - (box.x + box.width / 2);
        const dy = event.clientY - (box.y + box.height / 2);
        const tilt = (tiltOf(root) * Math.PI) / 180;
        const down = dy * Math.cos(tilt) - dx * Math.sin(tilt);
        // px per SVG unit, on the device as seen: its box is larger while hovered
        const device = root.parentElement!;
        const width = device.getBoundingClientRect().width;
        const unit = width / area.ownerSVGElement!.viewBox.baseVal.width;
        setVolume(0.5 - down / (travel.height * unit));
      };
      area.addEventListener(
        'pointerdown',
        (event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.stopPropagation(); // in portrait, not also a swipe of the row
          area.setPointerCapture(event.pointerId);
          follow(event);
        },
        { signal },
      );
      area.addEventListener(
        'pointermove',
        (event) => {
          if (area.hasPointerCapture(event.pointerId)) follow(event);
        },
        { signal },
      );
      area.addEventListener(
        'keydown',
        (event) => {
          const by = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[
            event.key
          ];
          if (by === undefined) return;
          event.preventDefault();
          setVolume((deck.getVolume() ?? drawnAt) + by);
        },
        { signal },
      );
    }

    // Frames stop in a hidden tab, and with them the count of recorded loops
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden && deck.update().mode === 'recording') deck.pause();
      },
      { signal },
    );

    // ---- Drawing ----
    const led = root.querySelector<SVGElement>('#rec_led');
    const time = createScreenLine(screen, 0.5, 0.46);
    const label = createScreenLine(screen, 0.86, 0.3);
    const lines = createSvg('g', { 'clip-path': 'url(#tp7-screen-clip)' });
    const clip = createSvg('clipPath', { id: 'tp7-screen-clip' });
    const box = screen.getBBox();
    const margin = box.height * 0.1;
    clip.append(
      createSvg('rect', {
        x: box.x + margin,
        y: box.y,
        width: box.width - 2 * margin,
        height: box.height,
      }),
    );
    screen.after(clip, lines);
    lines.append(time.text, label.text);
    const meters = ['vu1', 'vu2'].flatMap((id) => {
      const bar = root.querySelector<SVGGraphicsElement>(`#${id}`);
      return bar ? [createMeter(bar, `tp7-${id}`)] : [];
    });

    const draw = ({ mode, time: seconds, label: line, angle, levels }: Tp7View) => {
      const on = mode !== 'off';
      screen.classList.toggle(styles.screenOn!, on);
      led?.classList.toggle(styles.ledOn!, mode === 'recording');
      led?.classList.toggle(styles.ledArmed!, mode === 'armed');
      time.show(!on ? '' : seconds === null ? '--:--' : formatTime(seconds));
      label.show(on ? line : '');
      wheel.style.transform = `rotate(${angle % 360}deg)`;
      meters.forEach((meter, channel) => meter.show(levels[channel]!));
    };
    let frame = 0;
    const loop = () => {
      draw(deck.update());
      frame = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(frame);
      listeners.abort();
      deck.close();
      deckRef.current = null;
      pressAreas.forEach((area) => area.remove());
      clip.remove();
      lines.remove();
      meters.forEach((meter) => meter.remove());
    };
  }, [svg]);

  return (
    <div className={styles.tp7Wrap}>
      <div
        className={styles.tp7Box}
        role="group"
        aria-label="TP-7 tape recorder. Enter to use it, Escape to leave"
        tabIndex={0}
        data-key-item={5}
        data-controls
      >
        <div ref={holder} className={styles.tp7} dangerouslySetInnerHTML={{ __html: svg }} />
        <div className={`${styles.tooltip} ${styles.tp7Tooltip}`}>{tooltip}</div>
      </div>
    </div>
  );
}
