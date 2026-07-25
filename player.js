// Transport: a lookahead scheduler running against the audio clock.
//
// setInterval is only accurate enough to decide *what* to schedule; every note
// is given an exact AudioContext time, so timing never drifts with the UI.

const LOOKAHEAD = 0.25; // seconds of audio scheduled ahead of the clock
const TICK = 25; // ms between scheduling passes

export class Player {
  constructor(synth) {
    this.synth = synth;
    this.score = null;
    this.getSlot = () => -1;
    this.playing = false;
    this.position = 0; // beats
    this.loop = { on: false, start: 0, end: 16 };
    this.metronome = false;
    this.onEnd = null;
    this._timer = null;
    this._segments = [];
  }

  attach(score, getSlot) {
    this.score = score;
    this.getSlot = getSlot;
  }

  get spb() {
    return 60 / this.score.bpm;
  }

  get endBeat() {
    let e = 0;
    for (const n of this.score.notes) e = Math.max(e, n.start + n.dur);
    const bar = this.score.timeSigNum;
    return Math.max(bar, Math.ceil(e / bar) * bar);
  }

  play() {
    if (this.playing) return;
    this.synth.ensureContext();
    const ctx = this.synth.ctx;
    this.playing = true;

    this._sorted = [...this.score.notes].sort((a, b) => a.start - b.start);
    const segEnd = this.loop.on ? this.loop.end : this.endBeat;
    if (this.position >= segEnd - 1e-6) {
      this.position = this.loop.on ? this.loop.start : 0;
    }

    const startCtx = ctx.currentTime + 0.08;
    this._seg = {
      startCtx,
      startBeat: this.position,
      endBeat: segEnd,
      noteIdx: this._firstIndexAt(this.position),
      clickBeat: Math.ceil(this.position - 1e-6),
    };
    this._segments = [{ startCtx, startBeat: this.position, spb: this.spb }];
    this._tick();
    this._timer = setInterval(() => this._tick(), TICK);
  }

  pause() {
    if (!this.playing) return;
    this.position = this.displayPosition();
    this._halt();
  }

  stop() {
    this._halt();
    this.position = this.loop.on ? this.loop.start : 0;
  }

  _halt() {
    this.playing = false;
    clearInterval(this._timer);
    this._timer = null;
    this.synth.allOff();
    this._segments = [];
  }

  seek(beat) {
    const was = this.playing;
    if (was) this._halt();
    this.position = Math.max(0, beat);
    if (was) this.play();
  }

  _firstIndexAt(beat) {
    let i = 0;
    while (i < this._sorted.length && this._sorted[i].start < beat - 1e-6) i++;
    return i;
  }

  _tick() {
    const ctx = this.synth.ctx;
    const horizon = ctx.currentTime + LOOKAHEAD;
    const spb = this.spb;
    let guard = 0;

    while (guard++ < 64) {
      const seg = this._seg;
      const at = (beat) => seg.startCtx + (beat - seg.startBeat) * spb;

      // notes
      let blocked = false;
      while (seg.noteIdx < this._sorted.length) {
        const n = this._sorted[seg.noteIdx];
        if (n.start >= seg.endBeat - 1e-6) break;
        const t = at(n.start);
        if (t >= horizon) { blocked = true; break; }
        this.synth.pluck(n.midi, t, n.dur * spb, n.vel, this.getSlot(n.id));
        seg.noteIdx++;
      }

      // metronome
      if (this.metronome) {
        while (seg.clickBeat < seg.endBeat) {
          const t = at(seg.clickBeat);
          if (t >= horizon) { blocked = true; break; }
          const b = Math.round(seg.clickBeat);
          this.synth.click(t, b % this.score.timeSigNum === 0);
          seg.clickBeat++;
        }
      }

      if (blocked) return;
      if (seg.noteIdx < this._sorted.length && this._sorted[seg.noteIdx].start < seg.endBeat) return;
      if (this.metronome && seg.clickBeat < seg.endBeat) return;

      // Segment fully scheduled.
      const segEndCtx = at(seg.endBeat);
      if (this.loop.on) {
        this._seg = {
          startCtx: segEndCtx,
          startBeat: this.loop.start,
          endBeat: this.loop.end,
          noteIdx: this._firstIndexAt(this.loop.start),
          clickBeat: Math.ceil(this.loop.start - 1e-6),
        };
        this._segments.push({ startCtx: segEndCtx, startBeat: this.loop.start, spb });
        if (this._segments.length > 8) this._segments.shift();
        if (segEndCtx > horizon) return;
      } else {
        if (ctx.currentTime >= segEndCtx) {
          this.position = 0;
          this._halt();
          if (this.onEnd) this.onEnd();
        }
        return;
      }
    }
  }

  /** Where the playhead actually is right now, from the audio clock. */
  displayPosition() {
    if (!this.playing || !this.synth.ctx) return this.position;
    const now = this.synth.ctx.currentTime;
    let seg = this._segments[0];
    for (const s of this._segments) if (s.startCtx <= now) seg = s;
    if (!seg) return this.position;
    const p = seg.startBeat + (now - seg.startCtx) / seg.spb;
    return Math.max(seg.startBeat, p);
  }

  /** Audition a single note immediately. */
  preview(midi, slot = -1, dur = 0.5) {
    this.synth.ensureContext();
    this.synth.pluck(midi, this.synth.ctx.currentTime + 0.005, dur, 0.85, slot);
  }
}
