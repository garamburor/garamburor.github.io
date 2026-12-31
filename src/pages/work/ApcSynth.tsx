import { useEffect, useRef, useState } from 'react';
import workletUrl from '../../audio/dpw-pulse.js?url&no-inline';
import { loadWorklet, openAudio } from '../../audio/siteAudio';
import { content } from '../../content';
import { tiltOf } from './tilt';
import styles from './Work.module.css';

// Constants of the circuit (two 555 timers in series)
const TAU_OFF = 6.931471805599453e-6;
const R1C1_LOG2 = 5e5 * 6.931471805599453e-9;
const R2C2_LOG3 = 5e5 * 1.0986122886681097e-7;

/** How far each key turns a knob, as a share of the whole turn. */
const KEY_TURN: Record<string, number> = {
  ArrowUp: 0.02,
  ArrowRight: 0.02,
  ArrowDown: -0.02,
  ArrowLeft: -0.02,
};

const map = (value: number, x1: number, y1: number, x2: number, y2: number) =>
  ((value - x1) * (y2 - x2)) / (y1 - x1) + x2;
const clamp01 = (value: number) => Math.max(0, Math.min(value, 1));

/**
 * The APC synth: an SVG of the circuit whose LED turns the sound on and off
 * and whose two knobs set the pitch and the pulse width.
 *
 * Ported from Legacy js/apc.js. The SVG is loaded as text and put in the page
 * so its parts (LED, knobs) can be styled and listened to. It plays into the
 * shared audio bus, so the TP-7 can record it.
 */
export function ApcSynth() {
  const holder = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState('');
  const { image, tooltip } = content.work.apc;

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

  // Wire up the LED and knobs once the SVG is in the page.
  useEffect(() => {
    const root = holder.current;
    const led = root?.querySelector<SVGElement>('#LED');
    const knob1 = root?.querySelector<SVGElement>('#knob1');
    const knob2 = root?.querySelector<SVGElement>('#knob2');
    if (!led || !knob1 || !knob2) return;

    let on = false;
    let held: SVGElement | null = null; // the knob being turned
    let tilt = 0; // of the whole circuit, in degrees
    let lastParam: number | null = null; // where the held knob is, once turned
    let pot1 = 0.5;
    let pot2 = 0.5;
    let pulse: AudioWorkletNode | null = null;
    /** Where each knob is, 0 to 1 */
    const params = new Map([
      [knob1, 0.5],
      [knob2, 0.5],
    ]);
    const turned = new Set<SVGElement>();

    async function startPulse() {
      const { ctx, bus } = openAudio();
      await loadWorklet(workletUrl);
      // Switched off, or left Work, while loading
      if (!on || pulse || ctx.state === 'closed') return;
      pulse = new AudioWorkletNode(ctx, 'dpw-pulse');
      pulse.connect(bus);
      // Knobs already turned, such as with a key while it was loading, set its sound
      for (const knob of turned) setParam(knob, params.get(knob)!);
    }

    function stopPulse() {
      pulse?.port.postMessage('stop');
      pulse?.disconnect();
      pulse = null;
    }

    function ledOn() {
      on = true;
      led!.setAttribute('aria-pressed', 'true');
      startPulse().catch(() => undefined);
      led!.style.fill = 'red';
      led!.style.filter = 'blur(1px) drop-shadow(0px 0px 4px red)';
    }

    function ledOff() {
      on = false;
      led!.setAttribute('aria-pressed', 'false');
      stopPulse();
      led!.style.fill = 'var(--photo-tx-color)';
      led!.style.filter = 'none';
    }

    const toggle = (event: Event) => {
      event.preventDefault();
      if (on) ledOff();
      else ledOn();
    };

    const grab = (knob: SVGElement) => (event: PointerEvent) => {
      event.preventDefault();
      held = knob;
      tilt = tiltOf(root!);
      lastParam = null;
      if (!on) ledOn(); // turning a knob switches the circuit on
    };
    const grab1 = grab(knob1);
    const grab2 = grab(knob2);

    const release = () => {
      held = null;
    };

    // The knob follows the pointer's angle around its centre, as seen on the tilted circuit.
    const track = (event: PointerEvent) => {
      if (!held) return;
      const box = held.getBoundingClientRect();
      const dx = event.clientX - (box.x + box.width * 0.5);
      const dy = event.clientY - (box.y + box.height * 0.5);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI - tilt;
      const offset = event.pointerType === 'touch' ? 262 : 258;
      let param = clamp01(((angle + offset) % 360) / 360);
      param += map(dx, 0, window.innerWidth, 0, 1);
      param += map(dy, window.innerHeight, 0, 0, 0.1);
      param = clamp01(param);
      // Past the gap at the bottom the angle wraps around: stay at that end instead
      if (lastParam !== null && Math.abs(param - lastParam) > 0.5) return;
      lastParam = param;
      setParam(held, param);
    };

    function setParam(knob: SVGElement, param: number) {
      params.set(knob, param);
      turned.add(knob);
      knob.setAttribute('aria-valuenow', String(Math.round(param * 100)));
      if (knob === knob1) pot1 = 1 - param;
      else pot2 = param;
      // Rotation, minus the SVG's 180° offset and 8° tilt
      knob.style.transform = `rotate(${map(param, 0, 1, 35, 325) - 172}deg)`;
      if (!pulse) return;

      // Two 555 timers in series give the period and duty cycle
      const tauOn1 = pot2 * R1C1_LOG2;
      const tau1 = tauOn1 + TAU_OFF;
      const tau2 = pot1 * R2C2_LOG3;
      const period = tau2 < tau1 ? tau1 : Math.floor(tau2 / tau1) * tau1 + tauOn1;
      const f = 1 / period;
      const d = Math.min(0.999, Math.max(1e-3, tau2 * f)); // avoid pure DC
      const now = pulse.context.currentTime;
      if (knob === knob1) pulse.parameters.get('f')?.setTargetAtTime(f, now, 0.01);
      else pulse.parameters.get('d')?.setTargetAtTime(d, now, 0.01);
    }

    // ---- Keyboard: Enter on the LED, arrows on the knobs ----
    const describe = (element: SVGElement, attributes: Record<string, string>) => {
      element.setAttribute('tabindex', '0');
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    };
    describe(led, { role: 'button', 'aria-label': 'Sound', 'aria-pressed': 'false' });
    for (const [knob, name] of [
      [knob1, 'Pitch'],
      [knob2, 'Pulse width'],
    ] as const) {
      describe(knob, { role: 'slider', 'aria-label': name });
      knob.dataset.order = knob === knob1 ? '0' : '1'; // from left to right
      describe(knob, { 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '50' });
    }
    const onLedKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.repeat) event.preventDefault();
      else toggle(event);
    };
    const onKnobKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const by = KEY_TURN[event.key];
      if (!by) return;
      event.preventDefault();
      const knob = event.currentTarget as SVGElement;
      if (!on) ledOn(); // as when turned with the mouse
      setParam(knob, clamp01(params.get(knob)! + by));
    };
    led.addEventListener('keydown', onLedKey);
    knob1.addEventListener('keydown', onKnobKey);
    knob2.addEventListener('keydown', onKnobKey);

    led.addEventListener('click', toggle);
    knob1.addEventListener('pointerdown', grab1);
    knob2.addEventListener('pointerdown', grab2);
    document.addEventListener('pointermove', track);
    document.addEventListener('pointerup', release);
    document.addEventListener('pointercancel', release);

    return () => {
      led.removeEventListener('keydown', onLedKey);
      knob1.removeEventListener('keydown', onKnobKey);
      knob2.removeEventListener('keydown', onKnobKey);
      led.removeEventListener('click', toggle);
      knob1.removeEventListener('pointerdown', grab1);
      knob2.removeEventListener('pointerdown', grab2);
      document.removeEventListener('pointermove', track);
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', release);
      on = false;
      stopPulse();
    };
  }, [svg]);

  return (
    <div className={styles.apcWrap}>
      <div
        className={styles.apcBox}
        role="group"
        aria-label="Synthesizer. Enter to play it, Escape to leave"
        tabIndex={0}
        data-key-item={4}
        data-controls
      >
        <div ref={holder} className={styles.apc} dangerouslySetInnerHTML={{ __html: svg }} />
        <div className={`${styles.tooltip} ${styles.apcTooltip}`}>{tooltip}</div>
      </div>
    </div>
  );
}
