// Score model and the mapping between MIDI pitch and a physical string/fret.
//
// Pitch is the truth. String and fret are a rendering of that pitch onto a
// particular instrument, recomputed whenever the instrument changes, so
// switching from guitar to koto never alters a single note.

import { INSTRUMENTS, instrumentRange } from './instruments.js';

let nextId = 1;

export function createScore(patch = {}) {
  return {
    title: 'Untitled',
    composer: '',
    bpm: 96,
    timeSigNum: 4,
    timeSigDen: 4,
    instrument: 'classical-guitar',
    notes: [],
    ...patch,
  };
}

export function makeNote(start, dur, midi, opts = {}) {
  return {
    id: nextId++,
    start,
    dur,
    midi,
    vel: opts.vel ?? 0.8,
    voice: opts.voice ?? 0,
    string: opts.string ?? null, // pinned string index, or null to auto-pick
  };
}

export function scoreLengthBeats(score) {
  let end = 0;
  for (const n of score.notes) end = Math.max(end, n.start + n.dur);
  return end;
}

export function sortNotes(score) {
  score.notes.sort((a, b) => a.start - b.start || a.midi - b.midi);
}

// --- string / fret assignment ------------------------------------------------

function candidates(inst, midi) {
  const out = [];
  if (inst.fretModel === 'keyboard') {
    // No strings to choose between — only a compass to stay inside.
    const [lo, hi] = instrumentRange(inst);
    if (midi >= lo && midi <= hi) out.push({ string: -1, fret: -1 });
    return out;
  }
  if (inst.fretModel === 'open') {
    inst.strings.forEach((s, i) => {
      if (s === midi) out.push({ string: i, fret: 0 });
    });
    return out;
  }
  inst.strings.forEach((s, i) => {
    const fret = midi - s;
    if (fret < 0 || fret > inst.positions) return;
    const min = inst.stringMinFret ? inst.stringMinFret[i] : 0;
    if (fret !== 0 && fret < min) return;
    out.push({ string: i, fret });
  });
  return out;
}

/**
 * Walk the score in time order and give every note a string, avoiding two
 * notes sounding on the same string at once — the constraint a real player
 * works under. Returns Map<noteId, {string, fret, playable}>.
 */
export function assignStrings(score, inst) {
  const map = new Map();
  const notes = [...score.notes].sort((a, b) => a.start - b.start || b.midi - a.midi);
  const busyUntil = new Array(Math.max(1, inst.strings.length)).fill(-Infinity);
  let anchor = 2; // running hand position, in frets

  for (const n of notes) {
    const cands = candidates(inst, n.midi);
    if (!cands.length) {
      map.set(n.id, { string: -1, fret: -1, playable: false });
      continue;
    }
    if (cands.length === 1 && cands[0].string === -1) {
      map.set(n.id, { string: -1, fret: -1, playable: true });
      continue;
    }
    if (n.string != null) {
      const pinned = cands.find((c) => c.string === n.string);
      if (pinned) {
        map.set(n.id, { ...pinned, playable: true });
        busyUntil[pinned.string] = n.start + n.dur;
        anchor = anchor * 0.7 + pinned.fret * 0.3;
        continue;
      }
    }
    const eps = 1e-6;
    let best = null, bestScore = Infinity;
    for (const c of cands) {
      const occupied = busyUntil[c.string] > n.start + eps;
      // Reaching far from the current hand position costs; so does a high
      // fret; so does stealing a string that is still ringing.
      const s = Math.abs(c.fret - anchor) + c.fret * 0.14 + (occupied ? 8 : 0);
      if (s < bestScore) { bestScore = s; best = c; }
    }
    map.set(n.id, { ...best, playable: true });
    busyUntil[best.string] = n.start + n.dur;
    anchor = anchor * 0.7 + best.fret * 0.3;
  }
  return map;
}

export function unplayableCount(score, inst) {
  const m = assignStrings(score, inst);
  let c = 0;
  for (const v of m.values()) if (!v.playable) c++;
  return c;
}

// --- undo/redo ---------------------------------------------------------------

export class History {
  constructor(limit = 120) {
    this.limit = limit;
    this.past = [];
    this.future = [];
  }

  snapshot(score) {
    this.past.push(JSON.stringify(score.notes));
    if (this.past.length > this.limit) this.past.shift();
    this.future.length = 0;
  }

  undo(score) {
    if (!this.past.length) return false;
    this.future.push(JSON.stringify(score.notes));
    score.notes = JSON.parse(this.past.pop());
    return true;
  }

  redo(score) {
    if (!this.future.length) return false;
    this.past.push(JSON.stringify(score.notes));
    score.notes = JSON.parse(this.future.pop());
    return true;
  }
}

// --- serialisation -----------------------------------------------------------

export function toJSON(score) {
  return JSON.stringify(score, null, 2);
}

export function fromJSON(text) {
  const s = JSON.parse(text);
  if (!s.notes || !Array.isArray(s.notes)) throw new Error('Not a Plectrum score');
  if (!INSTRUMENTS[s.instrument]) s.instrument = 'classical-guitar';
  for (const n of s.notes) n.id = nextId++;
  return createScore(s);
}
