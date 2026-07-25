// Suite in E minor — I. Prelude
//
// An original prelude in the manner of Bach's lute works (BWV 999, and the
// first prelude of the Well-Tempered Clavier): a single figuration held for
// the whole movement while the harmony does all the arguing.
//
// The harmony is composed bar by bar in VOICINGS below; the figuration
// patterns break each voicing into sixteenths. Every voicing is a real guitar
// shape, so the piece is playable, not merely legal MIDI.
//
// Plan of the movement
//   1-8    tonic ground over a chromatic descending bass, E - D# - D - C# - C - B
//   9-16   descending fifths: Em Am D7 G C F#ø B7 Em
//   17-20  turn to the relative major
//   21-32  G major, then E7 pulls the music back toward E minor
//   33-36  approach to the dominant
//   37-42  dominant pedal on B, broken by an A#°7 climax
//   43-48  final cadence, a scalar flourish, and a Picardy third

import { createScore, makeNote } from '../model.js';

// Slots index the voicing [bass, tenor, alto, upper1, upper2].
// Each pattern fills one half bar: eight sixteenths.
const PATTERNS = {
  // The Well-Tempered figure: bass and tenor sustain, three voices arpeggiate.
  A: { idx: [0, 1, 2, 3, 4, 2, 3, 4], dur: [2, 1.75, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25] },
  // Down and back up — used through the G major section for contrast.
  B: { idx: [0, 4, 3, 2, 1, 2, 3, 4], dur: [2, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25] },
  // The bass restruck mid-bar: what the pedal point needs to keep hammering.
  C: { idx: [0, 1, 2, 3, 0, 2, 3, 4], dur: [1, 0.75, 0.25, 0.25, 1, 0.25, 0.25, 0.25] },
};

const VOICE_OF_SLOT = [0, 1, 2, 2, 2];

// bar: [voicing (or [firstHalf, secondHalf]), pattern, label]
const VOICINGS = [
  [[52, 55, 59, 64, 67], 'A', 'i'],
  [[51, 57, 59, 63, 66], 'A', 'V7/D#'],
  [[50, 55, 59, 64, 67], 'A', 'i7/D'],
  [[49, 55, 57, 64, 67], 'A', 'V7/iv over C#'],
  [[48, 57, 60, 64, 69], 'A', 'iv6'],
  [[47, 54, 57, 63, 66], 'A', 'V7'],
  [[52, 55, 59, 64, 67], 'A', 'i'],
  [[47, 54, 57, 63, 66], 'A', 'V7 — half cadence'],

  [[40, 47, 55, 59, 64], 'A', 'i'],
  [[45, 52, 55, 60, 64], 'A', 'iv7'],
  [[50, 54, 57, 60, 66], 'A', 'V7/III'],
  [[43, 50, 55, 59, 62], 'A', 'III'],
  [[48, 52, 55, 60, 64], 'A', 'VI'],
  [[42, 52, 57, 60, 66], 'A', 'iiø7'],
  [[47, 54, 57, 63, 66], 'A', 'V7'],
  [[40, 47, 55, 59, 64], 'A', 'i'],

  [[45, 52, 55, 60, 64], 'A', 'ii7 of III'],
  [[50, 54, 57, 60, 66], 'A', 'V7 of III'],
  [[43, 50, 55, 59, 62], 'A', 'III'],
  [[43, 50, 55, 62, 67], 'A', 'III'],

  [[43, 50, 55, 59, 62], 'B', 'I in G'],
  [[48, 52, 55, 60, 64], 'B', 'IV'],
  [[45, 52, 57, 60, 64], 'B', 'ii'],
  [[50, 54, 57, 60, 66], 'B', 'V7'],
  [[43, 50, 55, 59, 67], 'B', 'I'],
  [[40, 50, 56, 59, 64], 'B', 'V7/vi — the turn home'],
  [[45, 52, 57, 60, 64], 'B', 'vi = iv of E minor'],
  [[42, 52, 57, 60, 66], 'B', 'iiø7'],
  [[47, 54, 57, 63, 66], 'B', 'V7'],
  [[40, 47, 55, 59, 64], 'B', 'i'],
  [[45, 52, 57, 60, 64], 'B', 'iv'],
  [[47, 54, 57, 63, 66], 'B', 'V7'],

  [[40, 47, 55, 59, 64], 'A', 'i'],
  [[48, 52, 55, 60, 64], 'A', 'VI'],
  [[42, 52, 57, 60, 66], 'A', 'iiø7'],
  [[47, 54, 57, 63, 66], 'A', 'V7'],

  [[47, 55, 59, 64, 67], 'C', 'i 6/4 over the pedal'],
  [[47, 54, 57, 63, 66], 'C', 'V7 pedal'],
  [[47, 55, 59, 64, 67], 'C', 'i 6/4 pedal'],
  [[46, 52, 55, 61, 67], 'C', 'vii°7/V — the climax'],
  [[47, 54, 57, 63, 66], 'C', 'V7'],
  [[47, 54, 59, 63, 69], 'C', 'V7, seventh on top'],

  [[40, 47, 55, 59, 64], 'A', 'i'],
  [[48, 52, 57, 60, 64], 'A', 'iv6'],
  [[[47, 54, 57, 64, 66], [47, 54, 57, 63, 66]], 'A', 'V7 with 4-3 suspension'],
  [[40, 47, 55, 59, 64], 'A', 'i'],
];

// Bar 47: a scalar flourish over the held dominant, E harmonic minor.
const FLOURISH = [59, 60, 62, 64, 66, 67, 69, 71, 72, 71, 69, 67, 66, 64, 63, 66];

// Bar 48: E major. The Picardy third, rolled the way a guitarist would.
const FINAL = [40, 47, 56, 59, 64];

export function buildPrelude() {
  const score = createScore({
    title: 'Suite in E minor — I. Prelude',
    composer: 'Plectrum',
    bpm: 80,
    timeSigNum: 4,
    timeSigDen: 4,
    instrument: 'classical-guitar',
  });
  const notes = [];

  VOICINGS.forEach(([voicing, patKey], bar) => {
    const pat = PATTERNS[patKey];
    const halves = Array.isArray(voicing[0]) ? voicing : [voicing, voicing];
    for (let half = 0; half < 2; half++) {
      const v = halves[half];
      const base = bar * 4 + half * 2;
      pat.idx.forEach((slot, i) => {
        const start = base + i * 0.25;
        const midi = v[slot];
        const vel = slot === 0 ? 0.92 : slot === 1 ? 0.8 : i === 2 ? 0.72 : 0.62;
        notes.push(makeNote(start, pat.dur[i], midi, { vel, voice: VOICE_OF_SLOT[slot] }));
      });
    }
  });

  const b47 = 46 * 4;
  notes.push(makeNote(b47, 4, 47, { vel: 0.9, voice: 0 }));
  notes.push(makeNote(b47, 4, 54, { vel: 0.62, voice: 1 }));
  notes.push(makeNote(b47, 4, 57, { vel: 0.62, voice: 1 }));
  FLOURISH.forEach((midi, i) => {
    notes.push(makeNote(b47 + i * 0.25, 0.25, midi, { vel: i < 8 ? 0.66 + i * 0.02 : 0.82, voice: 2 }));
  });

  const b48 = 47 * 4;
  FINAL.forEach((midi, i) => {
    notes.push(makeNote(b48 + i * 0.09, 4 - i * 0.09, midi, { vel: 0.85, voice: i === 0 ? 0 : i === 1 ? 1 : 2 }));
  });

  score.notes = notes;
  return score;
}

export const PRELUDE_ANALYSIS = VOICINGS.map(([, , label], i) => `bar ${i + 1}: ${label}`);
