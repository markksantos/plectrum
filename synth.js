// Plucked-string synthesis.
//
// Every note is an extended Karplus-Strong string rendered offline in JS into
// an AudioBuffer, cached per (instrument, pitch), then played back through a
// gain envelope into the instrument's body-resonance chain. No samples, no
// network, no AudioWorklet.
//
// The loop is:  delay line -> one-pole lowpass (damping) -> allpass
//               (stiffness) -> feedback gain -> back into the delay line.
// A real string loses high partials faster than low ones; the lowpass in the
// loop is what produces that, and it is the single biggest reason this sounds
// like a string rather than a filtered noise burst.

import { INSTRUMENTS, midiToFreq } from './instruments.js';

const MAX_TAIL = 6.0; // seconds — cap on a single rendered string

export function renderString(sr, freq, t) {
  // Short strings ring for less time than long ones.
  const decay = Math.min(MAX_TAIL, Math.max(0.35, t.decay * Math.pow(330 / freq, 0.32)));
  const total = sr / freq;

  const damp = Math.min(0.92, Math.max(0, t.damping));
  const lpDelay = damp / (1 - damp); // phase delay of the one-pole, at DC
  const a = t.stiffness > 0 ? -Math.min(0.5, t.stiffness * 2.2) : 0;
  const apDelay = a !== 0 ? (1 - a) / (1 + a) : 0;

  const L = Math.max(2.2, total - lpDelay - apDelay);
  const size = Math.ceil(L) + 2;
  const dl = new Float32Array(size);

  // --- excitation -----------------------------------------------------------
  const burst = Math.ceil(L);
  const k = 0.94 * (1 - t.brightness); // lowpass on the noise burst
  let prev = 0;
  for (let i = 0; i < burst; i++) {
    const n = Math.random() * 2 - 1;
    prev = (1 - k) * n + k * prev;
    dl[i] = prev;
  }
  // Plucking point: the string cannot vibrate in modes with a node where it was
  // plucked, so subtract a delayed copy of itself. Classic comb notch.
  const p = Math.max(1, Math.round(t.pluckPos * L));
  for (let i = burst - 1; i >= p; i--) dl[i] -= dl[i - p] * 0.85;

  let peak = 0;
  for (let i = 0; i < burst; i++) peak = Math.max(peak, Math.abs(dl[i]));
  if (peak > 0) for (let i = 0; i < burst; i++) dl[i] /= peak;

  // --- loop -----------------------------------------------------------------
  const n = Math.floor(decay * sr);
  const out = new Float32Array(n);
  // Feedback gain so the string falls 60 dB in `decay` seconds.
  const R = Math.pow(0.001, total / (decay * sr));

  // Jawari / sawari buzz. The normaliser must be `drive`, not tanh(drive), so
  // the curve is unity-gain for small signals: anything above 1 makes the
  // feedback loop self-oscillate and the string never decays.
  const buzz = t.buzz || 0;
  const drive = 1 + buzz * 7;

  let w = 0, lp = 0, apX = 0, apY = 0;
  for (let i = 0; i < n; i++) {
    let r = w - L;
    while (r < 0) r += size;
    const i0 = Math.floor(r);
    const frac = r - i0;
    const s = dl[i0] * (1 - frac) + dl[(i0 + 1) % size] * frac;

    lp = (1 - damp) * s + damp * lp;

    let v = lp;
    if (a !== 0) {
      apY = a * v + apX - a * apY;
      apX = v;
      v = apY;
    }

    v *= R;
    if (buzz > 0) v = Math.tanh(v * drive) / drive;

    dl[w] = v;
    w = (w + 1) % size;
    out[i] = v;
  }

  // Pluck transient: the nail or plectrum leaving the string.
  const click = Math.floor(sr * 0.004);
  const clickAmp = 0.12 * t.brightness;
  let cPrev = 0;
  for (let i = 0; i < click && i < n; i++) {
    const raw = Math.random() * 2 - 1;
    const hp = raw - cPrev;
    cPrev = raw;
    out[i] += hp * clickAmp * (1 - i / click);
  }

  // Fade the tail so the buffer never ends on a discontinuity.
  const fade = Math.min(n, Math.floor(sr * 0.03));
  for (let i = 0; i < fade; i++) out[n - fade + i] *= 1 - i / fade;

  let m = 0;
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(out[i]));
  if (m > 0) for (let i = 0; i < n; i++) out[i] *= 0.9 / m;

  return out;
}

export class Synth {
  constructor() {
    this.ctx = null;
    this.cache = new Map(); // midi -> AudioBuffer, for the current instrument
    this.instrumentId = null;
    this.inst = null;
    this.bus = null;
    this.master = null;
    this.active = new Map(); // stringIndex -> {src, gain, endsAt}
  }

  ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.18;
      this.master.connect(limiter).connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setInstrument(id) {
    if (this.instrumentId === id) return;
    this.ensureContext();
    this.allOff();
    this.cache.clear();
    this.instrumentId = id;
    this.inst = INSTRUMENTS[id];

    if (this.bus) this.bus.disconnect();
    const t = this.inst.timbre;
    this.bus = this.ctx.createGain();
    this.bus.gain.value = t.gain;

    let node = this.bus;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 55;
    node = node.connect(hp);

    for (const b of t.body) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = b.f;
      f.Q.value = b.q;
      f.gain.value = b.g;
      node = node.connect(f);
    }
    node.connect(this.master);
  }

  get masterVolume() {
    return this.master ? this.master.gain.value : 0.55;
  }

  set masterVolume(v) {
    this.ensureContext();
    this.master.gain.value = v;
  }

  buffer(midi) {
    let buf = this.cache.get(midi);
    if (buf) return buf;
    const sr = this.ctx.sampleRate;
    const data = renderString(sr, midiToFreq(midi), this.inst.timbre);
    buf = this.ctx.createBuffer(1, data.length, sr);
    buf.copyToChannel(data, 0);
    this.cache.set(midi, buf);
    return buf;
  }

  /**
   * Render the buffers a score needs, a few per tick, so the first playback
   * does not stutter while the main thread is busy synthesising.
   */
  prewarm(midis, onDone) {
    this.ensureContext();
    const todo = [...new Set(midis)].filter((m) => !this.cache.has(m));
    const step = () => {
      const t0 = performance.now();
      while (todo.length && performance.now() - t0 < 12) this.buffer(todo.shift());
      if (todo.length) setTimeout(step, 0);
      else if (onDone) onDone();
    };
    step();
  }

  /**
   * Pluck a string.
   * `stringIndex` models a real instrument: a second note on the same string
   * damps the first one.
   */
  pluck(midi, when, dur, vel = 0.8, stringIndex = -1) {
    this.ensureContext();
    const ctx = this.ctx;
    const t0 = Math.max(when, ctx.currentTime);

    if (stringIndex >= 0) {
      const prev = this.active.get(stringIndex);
      if (prev && prev.endsAt > t0) {
        prev.gain.gain.cancelScheduledValues(t0);
        prev.gain.gain.setTargetAtTime(0, t0, 0.012);
        prev.src.stop(t0 + 0.1);
        prev.endsAt = t0;
      }
    }

    const buf = this.buffer(midi);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    const v = 0.25 + 0.75 * vel;
    g.gain.setValueAtTime(v, t0);

    // The string keeps ringing past the written duration, as it does in life,
    // then is damped.
    const ring = Math.min(buf.duration, dur + 0.65);
    const rel = t0 + ring;
    g.gain.setTargetAtTime(0, rel, 0.09);

    src.connect(g).connect(this.bus);
    src.start(t0);
    const endsAt = Math.min(t0 + buf.duration, rel + 0.6);
    src.stop(endsAt + 0.05);

    if (stringIndex >= 0) this.active.set(stringIndex, { src, gain: g, endsAt });

    const symp = this.inst.sympathetic;
    if (symp && vel > 0.3) {
      const pc = midi % 12;
      for (const s of symp) {
        if (s % 12 !== pc) continue;
        const sb = this.buffer(s);
        const ss = ctx.createBufferSource();
        ss.buffer = sb;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0, t0);
        sg.gain.linearRampToValueAtTime(0.09 * vel, t0 + 0.08);
        sg.gain.setTargetAtTime(0, t0 + ring + 0.4, 0.5);
        ss.connect(sg).connect(this.bus);
        ss.start(t0 + 0.01);
        ss.stop(t0 + sb.duration);
      }
    }
    return src;
  }

  allOff() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const { src, gain } of this.active.values()) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, 0.02);
        src.stop(now + 0.15);
      } catch (e) { /* already stopped */ }
    }
    this.active.clear();
  }

  click(when, accent) {
    this.ensureContext();
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = accent ? 1600 : 1050;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(accent ? 0.3 : 0.16, when + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    o.connect(g).connect(this.master);
    o.start(when);
    o.stop(when + 0.08);
  }
}
