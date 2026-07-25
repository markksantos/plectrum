// Tablature view: one row per string, fret numbers on the string.
//
// Rows run in tab order — the highest-sounding string on top — which is why
// the string array is walked backwards.

import {
  RULER_H, GUTTER_W, COLORS, beatToX, xToBeat, snap, fitCanvas,
  drawGridLines, drawRuler, drawLoopShade, drawPlayhead,
} from './grid.js';
import { makeNote } from './model.js';

const PAD = 18;

export class TabView {
  constructor(canvas, host) {
    this.canvas = canvas;
    this.host = host;
    this.drag = null;
    this.typeBuf = '';
    this.typeAt = 0;
  }

  get inst() { return this.host.inst(); }

  get rows() {
    const n = this.inst.strings.length;
    // top row is the last string in physical order
    return Array.from({ length: n }, (_, i) => n - 1 - i);
  }

  layout() {
    const h = this.canvas.clientHeight;
    const n = Math.max(1, this.inst.strings.length);
    const usable = h - RULER_H - PAD * 2;
    const rowH = Math.max(13, Math.min(58, usable / Math.max(1, n - 1 || 1)));
    const total = rowH * (n - 1);
    const top = RULER_H + PAD + Math.max(0, (usable - total) / 2);
    return { rowH, top, n };
  }

  rowY(row) {
    const { rowH, top } = this.layout();
    return top + row * rowH;
  }

  /** The string whose open pitch is closest to a note we cannot actually play. */
  nearestString(midi) {
    const s = this.inst.strings;
    let best = 0;
    for (let i = 1; i < s.length; i++) {
      if (Math.abs(s[i] - midi) < Math.abs(s[best] - midi)) best = i;
    }
    return best;
  }

  yToRow(y) {
    const { rowH, top, n } = this.layout();
    return Math.max(0, Math.min(n - 1, Math.round((y - top) / rowH)));
  }

  render() {
    const { g, w, h } = fitCanvas(this.canvas);
    const st = this.host.state;
    const score = this.host.score;
    const inst = this.inst;
    const assign = this.host.assign();
    const beatsPerBar = score.timeSigNum;

    g.fillStyle = COLORS.bg;
    g.fillRect(0, 0, w, h);

    if (inst.fretModel === 'keyboard') {
      g.fillStyle = COLORS.dim;
      g.font = '14px ui-sans-serif, system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('The harpsichord has no tablature — switch to the roll view.', w / 2, h / 2);
      return;
    }

    const opts = { w, h, zoom: st.zoom, scrollX: st.scrollX, beatsPerBar, quantize: st.quantize, top: RULER_H, loop: this.host.player.loop, position: st.position };
    drawLoopShade(g, opts);
    drawGridLines(g, opts);

    const { rowH } = this.layout();
    const rows = this.rows;

    // strings
    g.save();
    g.beginPath();
    g.rect(0, RULER_H, w, h - RULER_H);
    g.clip();
    rows.forEach((si, row) => {
      const y = Math.round(this.rowY(row)) + 0.5;
      const thickness = 0.7 + (rows.length > 1 ? (row / (rows.length - 1)) * 1.5 : 0);
      g.strokeStyle = '#4c4038';
      g.lineWidth = thickness;
      g.beginPath();
      g.moveTo(GUTTER_W, y); g.lineTo(w, y);
      g.stroke();

      g.fillStyle = COLORS.dim;
      g.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      const label = inst.stringLabels ? inst.stringLabels[si] : String(si + 1);
      g.fillText(label, GUTTER_W - 8, y);
    });
    g.restore();

    // cursor
    if (st.cursor && st.cursor.view === 'tab') {
      const x = beatToX(st.cursor.beat, st.zoom, st.scrollX);
      const y = this.rowY(st.cursor.row);
      if (x >= GUTTER_W - 8) {
        g.strokeStyle = COLORS.playhead;
        g.lineWidth = 1;
        g.setLineDash([3, 3]);
        g.strokeRect(x - 9, y - rowH * 0.42, 18, rowH * 0.84);
        g.setLineDash([]);
      }
    }

    // notes
    g.save();
    g.beginPath();
    g.rect(GUTTER_W, RULER_H, w - GUTTER_W, h - RULER_H);
    g.clip();
    const fontPx = Math.round(Math.max(11, Math.min(16, rowH * 0.44)));
    const boxH = Math.round(Math.max(14, Math.min(24, rowH * 0.58)));
    g.font = `bold ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    for (const n of score.notes) {
      const a = assign.get(n.id);
      if (!a) continue;
      const x = beatToX(n.start, st.zoom, st.scrollX);
      const x2 = beatToX(n.start + n.dur, st.zoom, st.scrollX);
      if (x2 < GUTTER_W - 30 || x > w + 30) continue;

      // A note this instrument cannot reach is drawn on the string that comes
      // closest to it, so you can see roughly where it wanted to sit.
      const si = a.playable ? a.string : this.nearestString(n.midi);
      const row = Math.max(0, rows.indexOf(si));
      const y = this.rowY(row);
      const sel = st.selection.has(n.id);
      const label = a.playable
        ? (inst.fretModel === 'open' ? '●' : String(a.fret))
        : '✕';
      const tw = g.measureText(label).width;
      const boxW = Math.max(14, tw + 8);

      // duration tail
      if (a.playable && x2 - x > boxW / 2 + 2) {
        g.strokeStyle = sel ? COLORS.playhead : 'rgba(224,178,90,0.35)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + boxW / 2, y); g.lineTo(x2 - 1, y);
        g.stroke();
      }

      g.fillStyle = sel ? 'rgba(232,163,61,0.22)' : COLORS.bg;
      g.fillRect(x - boxW / 2, y - boxH / 2, boxW, boxH);
      if (sel) {
        g.strokeStyle = COLORS.playhead;
        g.lineWidth = 1;
        g.strokeRect(x - boxW / 2 + 0.5, y - boxH / 2 + 0.5, boxW - 1, boxH - 1);
      }
      g.fillStyle = a.playable ? (sel ? '#ffd694' : COLORS.text) : COLORS.bad;
      g.fillText(label, x, y + 0.5);
    }
    g.restore();

    drawRuler(g, opts);
    drawPlayhead(g, opts);
  }

  // --- interaction ------------------------------------------------------------

  noteAt(px, py) {
    const st = this.host.state;
    const assign = this.host.assign();
    const rows = this.rows;
    let hit = null;
    for (const n of this.host.score.notes) {
      const a = assign.get(n.id);
      if (!a || !a.playable) continue;
      const row = rows.indexOf(a.string);
      const y = this.rowY(row);
      if (Math.abs(py - y) > 10) continue;
      const x = beatToX(n.start, st.zoom, st.scrollX);
      const x2 = beatToX(n.start + n.dur, st.zoom, st.scrollX);
      if (px >= x - 10 && px <= Math.max(x + 10, x2)) hit = { note: n, x, x2, assign: a };
    }
    return hit;
  }

  pointerDown(px, py, ev) {
    if (this.inst.fretModel === 'keyboard') return;
    const st = this.host.state;
    const hit = this.noteAt(px, py);

    if (hit) {
      const edge = Math.abs(px - hit.x2) < 6 && hit.x2 - hit.x > 12;
      if (ev.altKey) {
        this.host.commit(() => {
          this.host.score.notes = this.host.score.notes.filter((n) => n !== hit.note);
        });
        return;
      }
      if (!ev.shiftKey && !st.selection.has(hit.note.id)) st.selection.clear();
      st.selection.add(hit.note.id);
      this.drag = {
        mode: edge ? 'resize' : 'move',
        px, py,
        startBeat: hit.note.start,
        startDur: hit.note.dur,
        note: hit.note,
        moved: false,
        origin: [...st.selection].map((id) => {
          const n = this.host.score.notes.find((x) => x.id === id);
          return { n, start: n.start, dur: n.dur };
        }),
      };
      this.host.preview(hit.note.midi, hit.assign.string);
      this.host.refresh();
      return;
    }

    st.selection.clear();
    const beat = snap(xToBeat(px, st.zoom, st.scrollX), st.quantize);
    const row = this.yToRow(py);
    st.cursor = { view: 'tab', beat, row };
    this.typeBuf = '';

    if (this.inst.fretModel === 'open') {
      const si = this.rows[row];
      const midi = this.inst.strings[si];
      this.host.commit(() => {
        this.host.score.notes.push(makeNote(beat, st.noteLen, midi, { string: si, voice: st.voice }));
      });
      this.host.preview(midi, si);
      st.cursor.beat = beat + st.noteLen;
    }
    this.host.refresh();
  }

  pointerMove(px, py) {
    const d = this.drag;
    if (!d) return;
    const st = this.host.state;
    const dxBeats = (px - d.px) / st.zoom;
    if (Math.abs(px - d.px) > 2 || Math.abs(py - d.py) > 2) d.moved = true;

    if (d.mode === 'resize') {
      for (const o of d.origin) {
        o.n.dur = Math.max(st.quantize || 0.125, snap(o.dur + dxBeats, st.quantize));
      }
    } else {
      const shift = snap(d.startBeat + dxBeats, st.quantize) - d.startBeat;
      for (const o of d.origin) o.n.start = Math.max(0, o.start + shift);

      const row = this.yToRow(py);
      const si = this.rows[row];
      const inst = this.inst;
      if (inst.fretModel !== 'open') {
        const fret = d.note.midi - inst.strings[si];
        if (fret >= 0 && fret <= inst.positions) d.note.string = si;
      } else if (inst.strings[si] !== d.note.midi) {
        d.note.midi = inst.strings[si];
        d.note.string = si;
      }
    }
    this.host.refresh();
  }

  pointerUp() {
    if (this.drag && this.drag.moved) this.host.commitDragged();
    this.drag = null;
  }

  key(e) {
    if (this.inst.fretModel === 'keyboard') return false;
    const st = this.host.state;
    const cur = st.cursor;

    if (/^[0-9]$/.test(e.key)) {
      if (!cur || cur.view !== 'tab') return false;
      const now = performance.now();
      this.typeBuf = now - this.typeAt < 800 ? this.typeBuf + e.key : e.key;
      this.typeAt = now;
      let fret = parseInt(this.typeBuf, 10);
      const inst = this.inst;
      if (fret > inst.positions) { this.typeBuf = e.key; fret = parseInt(e.key, 10); }
      if (fret > inst.positions) return true;

      const si = this.rows[cur.row];
      const midi = inst.strings[si] + fret;
      const existing = this.host.score.notes.find(
        (n) => Math.abs(n.start - cur.beat) < 1e-6 && (n.string === si || this.host.assign().get(n.id)?.string === si),
      );
      this.host.commit(() => {
        if (existing) { existing.midi = midi; existing.string = si; }
        else this.host.score.notes.push(makeNote(cur.beat, st.noteLen, midi, { string: si, voice: st.voice }));
      });
      this.host.preview(midi, si);
      return true;
    }

    if (e.key === 'Backspace' || e.key === 'Delete') {
      if (st.selection.size) {
        this.host.commit(() => {
          this.host.score.notes = this.host.score.notes.filter((n) => !st.selection.has(n.id));
        });
        st.selection.clear();
        return true;
      }
      if (cur && cur.view === 'tab') {
        const si = this.rows[cur.row];
        const assign = this.host.assign();
        const victim = this.host.score.notes.find(
          (n) => Math.abs(n.start - cur.beat) < 1e-6 && assign.get(n.id)?.string === si,
        );
        if (victim) {
          this.host.commit(() => {
            this.host.score.notes = this.host.score.notes.filter((n) => n !== victim);
          });
          return true;
        }
      }
      return false;
    }

    if (!cur || cur.view !== 'tab') return false;
    const step = st.quantize || 0.25;
    if (e.key === 'ArrowRight') { cur.beat += step; this.typeBuf = ''; this.host.refresh(); return true; }
    if (e.key === 'ArrowLeft') { cur.beat = Math.max(0, cur.beat - step); this.typeBuf = ''; this.host.refresh(); return true; }
    if (e.key === 'ArrowUp') { cur.row = Math.max(0, cur.row - 1); this.typeBuf = ''; this.host.refresh(); return true; }
    if (e.key === 'ArrowDown') { cur.row = Math.min(this.inst.strings.length - 1, cur.row + 1); this.typeBuf = ''; this.host.refresh(); return true; }
    return false;
  }
}
