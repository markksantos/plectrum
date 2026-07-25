// Drawing helpers shared by the tablature and piano-roll views.

export const RULER_H = 28;
export const GUTTER_W = 46;

export const COLORS = {
  bg: '#14100d',
  panel: '#1b1611',
  line: '#2e2620',
  lineStrong: '#3d332a',
  bar: '#4a3d31',
  text: '#e8ddd0',
  dim: '#8a7c6c',
  loop: 'rgba(214, 158, 74, 0.10)',
  playhead: '#e8a33d',
  bad: '#c8503c',
  voices: ['#e0b25a', '#7fb2c4', '#b58ec4', '#8fbe86'],
};

export function beatToX(beat, zoom, scrollX) {
  return GUTTER_W + beat * zoom - scrollX;
}

export function xToBeat(x, zoom, scrollX) {
  return (x - GUTTER_W + scrollX) / zoom;
}

export function snap(beat, quantize) {
  if (!quantize) return Math.max(0, beat);
  return Math.max(0, Math.round(beat / quantize) * quantize);
}

/** Size the backing store to the element, honouring device pixel ratio. */
export function fitCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w, h };
}

export function drawGridLines(g, opts) {
  const { w, h, zoom, scrollX, beatsPerBar, quantize, top } = opts;
  const first = Math.floor(xToBeat(GUTTER_W, zoom, scrollX));
  const last = Math.ceil(xToBeat(w, zoom, scrollX));
  const sub = quantize && zoom * quantize > 11 ? quantize : 0;

  g.save();
  g.beginPath();
  g.rect(GUTTER_W, top, w - GUTTER_W, h - top);
  g.clip();

  if (sub) {
    g.strokeStyle = COLORS.line;
    g.lineWidth = 1;
    g.beginPath();
    for (let b = Math.floor(first / sub) * sub; b <= last; b += sub) {
      if (Math.abs(b - Math.round(b)) < 1e-9) continue;
      const x = Math.round(beatToX(b, zoom, scrollX)) + 0.5;
      g.moveTo(x, top); g.lineTo(x, h);
    }
    g.stroke();
  }

  g.strokeStyle = COLORS.lineStrong;
  g.beginPath();
  for (let b = Math.max(0, Math.floor(first)); b <= last; b++) {
    if (b % beatsPerBar === 0) continue;
    const x = Math.round(beatToX(b, zoom, scrollX)) + 0.5;
    g.moveTo(x, top); g.lineTo(x, h);
  }
  g.stroke();

  g.strokeStyle = COLORS.bar;
  g.lineWidth = 1.5;
  g.beginPath();
  for (let b = Math.max(0, Math.floor(first / beatsPerBar) * beatsPerBar); b <= last; b += beatsPerBar) {
    const x = Math.round(beatToX(b, zoom, scrollX)) + 0.5;
    g.moveTo(x, top); g.lineTo(x, h);
  }
  g.stroke();
  g.restore();
}

export function drawRuler(g, opts) {
  const { w, zoom, scrollX, beatsPerBar, loop } = opts;
  g.fillStyle = COLORS.panel;
  g.fillRect(0, 0, w, RULER_H);
  g.strokeStyle = COLORS.lineStrong;
  g.beginPath();
  g.moveTo(0, RULER_H + 0.5); g.lineTo(w, RULER_H + 0.5);
  g.stroke();

  if (loop.on) {
    const x1 = beatToX(loop.start, zoom, scrollX);
    const x2 = beatToX(loop.end, zoom, scrollX);
    g.fillStyle = 'rgba(232, 163, 61, 0.30)';
    g.fillRect(x1, 0, x2 - x1, 5);
  }

  const first = Math.max(0, Math.floor(xToBeat(GUTTER_W, zoom, scrollX) / beatsPerBar) * beatsPerBar);
  const last = xToBeat(w, zoom, scrollX);
  g.fillStyle = COLORS.dim;
  g.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const stride = zoom * beatsPerBar < 34 ? beatsPerBar * 4 : beatsPerBar;
  for (let b = first; b <= last; b += beatsPerBar) {
    const x = beatToX(b, zoom, scrollX);
    if (x < GUTTER_W - 2) continue;
    g.strokeStyle = COLORS.bar;
    g.beginPath();
    g.moveTo(Math.round(x) + 0.5, RULER_H - 8); g.lineTo(Math.round(x) + 0.5, RULER_H);
    g.stroke();
    if (b % stride === 0) g.fillText(String(b / beatsPerBar + 1), x + 4, RULER_H / 2);
  }
  g.fillStyle = COLORS.panel;
  g.fillRect(0, 0, GUTTER_W, RULER_H);
}

export function drawLoopShade(g, opts) {
  const { h, zoom, scrollX, loop, top } = opts;
  if (!loop.on) return;
  const x1 = beatToX(loop.start, zoom, scrollX);
  const x2 = beatToX(loop.end, zoom, scrollX);
  g.fillStyle = COLORS.loop;
  g.fillRect(Math.max(GUTTER_W, x1), top, x2 - Math.max(GUTTER_W, x1), h - top);
}

export function drawPlayhead(g, opts) {
  const { h, zoom, scrollX, position } = opts;
  const x = beatToX(position, zoom, scrollX);
  if (x < GUTTER_W) return;
  g.strokeStyle = COLORS.playhead;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x, 0); g.lineTo(x, h);
  g.stroke();
  g.fillStyle = COLORS.playhead;
  g.beginPath();
  g.moveTo(x - 5, 0); g.lineTo(x + 5, 0); g.lineTo(x, 7);
  g.closePath();
  g.fill();
}

export function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, h / 2, w / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}
