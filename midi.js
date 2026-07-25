// Standard MIDI File writer (format 1, one tempo track + one instrument track).

import { INSTRUMENTS } from './instruments.js';

const PPQ = 480;

function vlq(n) {
  const out = [n & 0x7f];
  n >>= 7;
  while (n > 0) {
    out.unshift((n & 0x7f) | 0x80);
    n >>= 7;
  }
  return out;
}

function str(s) {
  return [...s].map((c) => c.charCodeAt(0) & 0x7f);
}

function u32(n) {
  return [(n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function chunk(id, data) {
  return [...str(id), ...u32(data.length), ...data];
}

function meta(type, payload) {
  return [0xff, type, ...vlq(payload.length), ...payload];
}

export function toMidiBytes(score) {
  const inst = INSTRUMENTS[score.instrument];
  const uspq = Math.round(60000000 / score.bpm);

  const head = [];
  head.push(...vlq(0), ...meta(0x03, str(score.title || 'Plectrum')));
  head.push(...vlq(0), ...meta(0x51, [(uspq >> 16) & 255, (uspq >> 8) & 255, uspq & 255]));
  const den = Math.round(Math.log2(score.timeSigDen));
  head.push(...vlq(0), ...meta(0x58, [score.timeSigNum, den, 24, 8]));
  head.push(...vlq(0), ...meta(0x2f, []));

  const events = [];
  for (const n of score.notes) {
    const on = Math.round(n.start * PPQ);
    const off = Math.max(on + 1, Math.round((n.start + n.dur) * PPQ));
    const vel = Math.max(1, Math.min(127, Math.round(n.vel * 127)));
    events.push({ tick: on, order: 1, bytes: [0x90, n.midi & 127, vel] });
    events.push({ tick: off, order: 0, bytes: [0x80, n.midi & 127, 64] });
  }
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);

  const body = [];
  body.push(...vlq(0), ...meta(0x03, str(inst ? inst.name : 'Track')));
  body.push(...vlq(0), 0xc0, (inst ? inst.gmProgram : 24) & 127);
  let last = 0;
  for (const e of events) {
    body.push(...vlq(e.tick - last), ...e.bytes);
    last = e.tick;
  }
  body.push(...vlq(0), ...meta(0x2f, []));

  const header = chunk('MThd', [0, 1, 0, 2, (PPQ >> 8) & 255, PPQ & 255]);
  return new Uint8Array([...header, ...chunk('MTrk', head), ...chunk('MTrk', body)]);
}

export function downloadMidi(score) {
  const bytes = toMidiBytes(score);
  const blob = new Blob([bytes], { type: 'audio/midi' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(score.title || 'plectrum').replace(/[^\w\-]+/g, '-').toLowerCase()}.mid`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
