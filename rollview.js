// Piano-roll view: one row per semitone, notes as bars coloured by voice.
// This is the view that shows counterpoint — where the lines actually go.

import {
  RULER_H, GUTTER_W, COLORS, beatToX, xToBeat, snap, fitCanvas,
  drawGridLines, drawRuler, drawLoopShade, drawPlayhead, roundRect,
} from './grid.js';
import { instrumentRange, noteName } from './instruments.js';
import { makeNote } from './model.js';

const BLACK = new Set([1, 3, 6, 8, 10]);

export class RollView {
  constructor(canvas, host) {
    this.canvas = canvas;
    this.host = host;
    this.drag = null;
  }

  get inst() { return this.host.inst(); }

  range() {
    const [lo, hi] = instrumentRange(this.inst);
    let a = lo, b = hi;
    for (const n of this.host.score.notes) {
      a = Math.min(a, n.midi);
      b = Math.max(b, n.midi);
    }
    return [a - 1, b + 1];
  }

  /** Recomputed once per render and once per pointer event, then cached. */
  layout() {
    const h = this.canvas.clientHeight;
    const [lo, hi] = this.range();
    const span = hi - lo + 1;
    const usable = h - RULER_H;
    const rowH = Math.max(6, Math.min(17, usable / span));
    const maxScroll = Math.max(0, rowH * span - usable);
    const scrollY = Math.max(0, Math.min(maxScroll, this.host.state.scrollY || 0));
    this.host.state.scrollY = scrollY;
    this.L = { lo, hi, span, rowH, top: RULER_H, maxScroll, scrollY };
    return this.L;
  }

  midiY(midi) {
    const { hi, rowH, top, scrollY } = this.L || this.layout();
    return top + (hi - midi) * rowH - scrollY;
  }

  yToMidi(y) {
    const { hi, lo, rowH, top, scrollY } = this.L || this.layout();
    const m = hi - Math.floor((y - top + scrollY) / rowH);
    return Math.max(lo, Math.min(hi, m));
  }

  render() {
    const { g, w, h } = fitCanvas(this.canvas);
    const st = this.host.state;
    const score = this.host.score;
    const { lo, hi, rowH } = this.layout();
    const beatsPerBar = score.timeSigNum;
    const [instLo, instHi] = instrumentRange(this.inst);

    g.fillStyle = COLORS.bg;
    g.fillRect(0, 0, w, h);

    // pitch rows
    g.save();
    g.beginPath();
    g.rect(0, RULER_H, w, h - RULER_H);
    g.clip();
    for (let m = lo; m <= hi; m++) {
      const y = this.midiY(m);
      if (y + rowH < RULER_H || y > h) continue;
      const inRange = m >= instLo && m <= instHi;
      if (BLACK.has(((m % 12) + 12) % 12)) g.fillStyle = inRange ? '#191410' : '#141110';
      else g.fillStyle = inRange ? '#211a15' : '#181412';
      g.fillRect(GUTTER_W, y, w - GUTTER_W, rowH);
      if (m % 12 === 0) {
        g.strokeStyle = COLORS.lineStrong;
        g.beginPath();
        g.moveTo(GUTTER_W, Math.round(y) + 0.5); g.lineTo(w, Math.round(y) + 0.5);
        g.stroke();
      }
    }

    const opts = { w, h, zoom: st.zoom, scrollX: st.scrollX, beatsPerBar, quantize: st.quantize, top: RULER_H, loop: this.host.player.loop, position: st.position };
    drawLoopShade(g, opts);
    drawGridLines(g, opts);

    // notes
    for (const n of score.notes) {
      const x = beatToX(n.start, st.zoom, st.scrollX);
      const x2 = beatToX(n.start + n.dur, st.zoom, st.scrollX);
      if (x2 < GUTTER_W || x > w) continue;
      const y = this.midiY(n.midi);
      if (y + rowH < RULER_H || y > h) continue;
      const sel = st.selection.has(n.id);
      const col = COLORS.voices[n.voice % COLORS.voices.length];
      const hgt = Math.max(3, rowH - 1.5);
      roundRect(g, x, y + 0.75, Math.max(3, x2 - x - 1), hgt, Math.min(3, hgt / 2));
      g.fillStyle = sel ? '#ffd694' : col;
      g.globalAlpha = 0.45 + 0.55 * n.vel;
      g.fill();
      g.globalAlpha = 1;
      if (sel) {
        g.strokeStyle = '#fff2dc';
        g.lineWidth = 1;
        g.stroke();
      }
    }
    g.restore();

    // pitch gutter
    g.fillStyle = COLORS.panel;
    g.fillRect(0, RULER_H, GUTTER_W, h - RULER_H);
    g.strokeStyle = COLORS.lineStrong;
    g.beginPath();
    g.moveTo(GUTTER_W + 0.5, RULER_H); g.lineTo(GUTTER_W + 0.5, h);
    g.stroke();
    g.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    for (let m = lo; m <= hi; m++) {
      if (m % 12 !== 0 && rowH < 12) continue;
      const y = this.midiY(m) + rowH / 2;
      if (y < RULER_H + 4 || y > h - 2) continue;
      g.fillStyle = m % 12 === 0 ? COLORS.text : COLORS.dim;
      g.fillText(noteName(m), GUTTER_W - 6, y);
    }

    drawRuler(g, opts);
    drawPlayhead(g, opts);
  }

  // --- interaction ------------------------------------------------------------

  noteAt(px, py) {
    const st = this.host.state;
    const { rowH } = this.layout();
    for (let i = this.host.score.notes.length - 1; i >= 0; i--) {
      const n = this.host.score.notes[i];
      const y = this.midiY(n.midi);
      if (py < y || py > y + rowH) continue;
      const x = beatToX(n.start, st.zoom, st.scrollX);
      const x2 = beatToX(n.start + n.dur, st.zoom, st.scrollX);
      if (px >= x - 2 && px <= x2 + 2) return { note: n, x, x2 };
    }
    return null;
  }

  pointerDown(px, py, ev) {
    const st = this.host.state;
    const hit = this.noteAt(px, py);

    if (hit) {
      if (ev.altKey) {
        this.host.commit(() => {
          this.host.score.notes = this.host.score.notes.filter((n) => n !== hit.note);
        });
        return;
      }
      const edge = px > hit.x2 - 6 && hit.x2 - hit.x > 10;
      if (!ev.shiftKey && !st.selection.has(hit.note.id)) st.selection.clear();
      st.selection.add(hit.note.id);
      this.drag = {
        mode: edge ? 'resize' : 'move',
        px, py, moved: false,
        baseMidi: hit.note.midi,
        baseStart: hit.note.start,
        origin: [...st.selection].map((id) => {
          const n = this.host.score.notes.find((x) => x.id === id);
          return { n, start: n.start, dur: n.dur, midi: n.midi };
        }),
      };
      this.host.preview(hit.note.midi);
      this.host.refresh();
      return;
    }

    if (ev.altKey) { st.selection.clear(); this.host.refresh(); return; }

    const beat = snap(xToBeat(px, st.zoom, st.scrollX), st.quantize);
    const midi = this.yToMidi(py);
    let created;
    this.host.commit(() => {
      created = makeNote(beat, st.noteLen, midi, { voice: st.voice });
      this.host.score.notes.push(created);
    });
    st.selection.clear();
    st.selection.add(created.id);
    this.host.preview(midi);
    this.drag = {
      mode: 'resize', px, py, moved: false, baseMidi: midi, baseStart: beat,
      origin: [{ n: created, start: beat, dur: st.noteLen, midi }],
    };
    this.host.refresh();
  }

  pointerMove(px, py) {
    const d = this.drag;
    if (!d) return;
    const st = this.host.state;
    const dxBeats = (px - d.px) / st.zoom;
    if (Math.abs(px - d.px) > 2 || Math.abs(py - d.py) > 2) d.moved = true;

    if (d.mode === 'resize') {
      const q = st.quantize || 0.125;
      for (const o of d.origin) o.n.dur = Math.max(q, snap(o.dur + dxBeats, q));
    } else {
      const shift = snap(d.baseStart + dxBeats, st.quantize) - d.baseStart;
      const dm = this.yToMidi(py) - d.baseMidi;
      for (const o of d.origin) {
        o.n.start = Math.max(0, o.start + shift);
        o.n.midi = Math.max(0, Math.min(127, o.midi + dm));
        o.n.string = null;
      }
      if (dm !== 0 && d.lastDm !== dm) {
        this.host.preview(d.baseMidi + dm);
        d.lastDm = dm;
      }
    }
    this.host.refresh();
  }

  pointerUp() {
    if (this.drag && this.drag.moved) this.host.commitDragged();
    this.drag = null;
  }

  key(e) {
    const st = this.host.state;
    if (!st.selection.size) return false;
    const sel = () => this.host.score.notes.filter((n) => st.selection.has(n.id));

    if (e.key === 'Backspace' || e.key === 'Delete') {
      this.host.commit(() => {
        this.host.score.notes = this.host.score.notes.filter((n) => !st.selection.has(n.id));
      });
      st.selection.clear();
      return true;
    }
    const oct = e.shiftKey ? 12 : 1;
    if (e.key === 'ArrowUp') {
      this.host.commit(() => sel().forEach((n) => { n.midi = Math.min(127, n.midi + oct); n.string = null; }));
      return true;
    }
    if (e.key === 'ArrowDown') {
      this.host.commit(() => sel().forEach((n) => { n.midi = Math.max(0, n.midi - oct); n.string = null; }));
      return true;
    }
    const step = st.quantize || 0.25;
    if (e.key === 'ArrowRight') {
      this.host.commit(() => sel().forEach((n) => { n.start += step; }));
      return true;
    }
    if (e.key === 'ArrowLeft') {
      this.host.commit(() => sel().forEach((n) => { n.start = Math.max(0, n.start - step); }));
      return true;
    }
    return false;
  }
}
