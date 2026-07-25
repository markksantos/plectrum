// Suite in E minor — II. Fughetta
//
// Three voices, written out note by note. The subject outlines the tonic,
// leaps to the dominant, falls back through the leading tone and turns upward
// again; the answer is tonal — its head stays in E minor (C natural, D natural)
// and only its tail becomes real, tipping the music into B minor.
//
//   bars  1-2   subject, soprano
//   bars  3-4   tonal answer in the alto, countersubject above it
//   bars  5-6   link: the subject's head in falling sequence
//   bars  7-8   subject in the bass, countersubject in the soprano
//   bars  9-12  episode I — head motif in imitation over falling fifths
//   bars 13-14  middle entry in G major, soprano (the subject read in the major)
//   bars 15-16  link through E7
//   bars 17-18  entry in A minor, alto
//   bars 19-22  episode II — falling sequence back to E minor
//   bars 23-26  stretto: bass entry, soprano entry two beats later
//   bars 27-30  dominant pedal, broken by an A#°7 climax
//   bars 31-32  cadence, Picardy third
//
// Voice 0 = bass, 1 = alto, 2 = soprano — the colours in the roll view.

import { createScore, makeNote } from '../model.js';

// The subject, written at E4. [offset in beats, midi, duration]
const SUBJECT = [
  [0, 64, 0.5], [0.5, 66, 0.5], [1, 67, 0.5], [1.5, 64, 0.5],
  [2, 71, 1.0], [3, 69, 0.5], [3.5, 67, 0.5],
  [4, 66, 0.5], [4.5, 64, 0.5], [5, 63, 0.5], [5.5, 64, 0.5],
  [6, 66, 0.5], [6.5, 67, 0.5], [7, 69, 0.5], [7.5, 66, 0.5],
];

// Tonal answer: head diatonic to E minor, tail real in B minor.
const ANSWER = [
  [0, 59, 0.5], [0.5, 60, 0.5], [1, 62, 0.5], [1.5, 59, 0.5],
  [2, 66, 1.0], [3, 64, 0.5], [3.5, 62, 0.5],
  [4, 61, 0.5], [4.5, 59, 0.5], [5, 58, 0.5], [5.5, 59, 0.5],
  [6, 61, 0.5], [6.5, 62, 0.5], [7, 64, 0.5], [7.5, 61, 0.5],
];

// The same subject read through G major — the leading tone becomes F natural
// sharp rather than a transposed D sharp, which is what keeps it in the major.
const ENTRY_G = [
  [0, 67, 0.5], [0.5, 69, 0.5], [1, 71, 0.5], [1.5, 67, 0.5],
  [2, 74, 1.0], [3, 72, 0.5], [3.5, 71, 0.5],
  [4, 69, 0.5], [4.5, 67, 0.5], [5, 66, 0.5], [5.5, 67, 0.5],
  [6, 69, 0.5], [6.5, 71, 0.5], [7, 72, 0.5], [7.5, 69, 0.5],
];

// Countersubject against the answer (soprano, bars 3-4).
const CS_ANSWER = [
  [0, 67, 1.0], [1, 66, 0.5], [1.5, 67, 0.5], [2, 69, 1.0], [3, 67, 0.5], [3.5, 66, 0.5],
  [4, 64, 1.0], [5, 66, 0.5], [5.5, 67, 0.5], [6, 69, 0.5], [6.5, 71, 0.5],
  [7, 67, 0.5], [7.5, 69, 0.5],
];

// Countersubject against the bass entry (soprano, bars 7-8) — the same shape,
// dropped so it sits in tenths above the subject where the harmony allows.
const CS_BASS = [
  [0, 67, 1.0], [1, 71, 0.5], [1.5, 69, 0.5], [2, 67, 1.0], [3, 66, 0.5], [3.5, 64, 0.5],
  [4, 62, 1.0], [5, 66, 0.5], [5.5, 64, 0.5], [6, 62, 1.0], [7, 64, 0.5], [7.5, 62, 0.5],
];

function place(motif, at, transpose, voice, vel) {
  return motif.map(([o, m, d]) => makeNote(at + o, d, m + transpose, { vel, voice }));
}

function line(events, voice, vel) {
  return events.map(([b, m, d]) => makeNote(b, d, m, { vel, voice }));
}

export function buildFughetta() {
  const score = createScore({
    title: 'Suite in E minor — II. Fughetta',
    composer: 'Plectrum',
    bpm: 88,
    timeSigNum: 4,
    timeSigDen: 4,
    instrument: 'classical-guitar',
  });

  const n = [];
  const S = 0.86, A = 0.72, B = 0.82; // per-voice weight

  // bars 1-2 — subject alone
  n.push(...place(SUBJECT, 0, 0, 2, S));

  // bars 3-4 — answer in the alto under the countersubject
  n.push(...place(ANSWER, 8, 0, 1, A));
  n.push(...place(CS_ANSWER, 8, 0, 2, S));

  // bars 5-6 — the head in falling sequence, alto walking beneath
  n.push(...line([
    [16, 69, 0.5], [16.5, 71, 0.5], [17, 72, 0.5], [17.5, 69, 0.5],
    [18, 67, 0.5], [18.5, 69, 0.5], [19, 71, 0.5], [19.5, 67, 0.5],
    [20, 66, 0.5], [20.5, 67, 0.5], [21, 69, 0.5], [21.5, 66, 0.5],
    [22, 64, 0.5], [22.5, 66, 0.5], [23, 67, 0.5], [23.5, 64, 0.5],
  ], 2, S));
  n.push(...line([
    [16, 60, 1], [17, 57, 1], [18, 59, 1], [19, 55, 1],
    [20, 57, 1], [21, 54, 1], [22, 55, 1], [23, 59, 1],
  ], 1, A));

  // bars 7-8 — subject in the bass
  n.push(...place(SUBJECT, 24, -12, 0, B));
  n.push(...place(CS_BASS, 24, 0, 2, S));
  n.push(...line([
    [24, 59, 2], [26, 64, 1], [27, 60, 1], [28, 59, 1],
    [29, 57, 1], [30, 59, 1], [31, 60, 1],
  ], 1, A));

  // bars 9-12 — episode I: head motif traded between soprano and alto
  n.push(...line([
    [32, 69, 0.5], [32.5, 71, 0.5], [33, 72, 0.5], [33.5, 69, 0.5],
    [34, 72, 1], [35, 69, 1],
    [36, 66, 0.5], [36.5, 67, 0.5], [37, 69, 0.5], [37.5, 66, 0.5],
    [38, 69, 1], [39, 67, 1],
    [40, 67, 0.5], [40.5, 69, 0.5], [41, 71, 0.5], [41.5, 67, 0.5],
    [42, 71, 1], [43, 69, 1],
    [44, 69, 0.5], [44.5, 71, 0.5], [45, 69, 0.5], [45.5, 67, 0.5],
    [46, 66, 1], [47, 69, 0.5], [47.5, 66, 0.5],
  ], 2, S));
  n.push(...line([
    [32, 64, 2],
    [34, 57, 0.5], [34.5, 59, 0.5], [35, 60, 0.5], [35.5, 57, 0.5],
    [36, 57, 2],
    [38, 60, 0.5], [38.5, 62, 0.5], [39, 64, 0.5], [39.5, 60, 0.5],
    [40, 59, 2],
    [42, 62, 0.5], [42.5, 64, 0.5], [43, 66, 0.5], [43.5, 62, 0.5],
    [44, 62, 2], [46, 60, 1], [47, 62, 1],
  ], 1, A));
  n.push(...line([
    [32, 45, 2], [34, 48, 2],
    [36, 50, 2], [38, 45, 2],
    [40, 43, 2], [42, 50, 2],
    [44, 50, 2], [46, 45, 1], [47, 50, 1],
  ], 0, B));

  // bars 13-14 — middle entry, G major
  n.push(...place(ENTRY_G, 48, 0, 2, S));
  n.push(...line([
    [48, 62, 1], [49, 62, 1], [50, 66, 1], [51, 64, 1],
    [52, 66, 1], [53, 57, 1], [54, 55, 1], [55, 66, 1],
  ], 1, A));
  n.push(...line([
    [48, 43, 1], [49, 47, 1], [50, 50, 1], [51, 48, 1],
    [52, 50, 1], [53, 50, 1], [54, 52, 1], [55, 50, 1],
  ], 0, B));

  // bars 15-16 — link home through E7
  n.push(...line([
    [56, 71, 0.5], [56.5, 69, 0.5], [57, 67, 0.5], [57.5, 64, 0.5],
    [58, 66, 1], [59, 62, 1],
    [60, 64, 0.5], [60.5, 66, 0.5], [61, 67, 1], [62, 68, 1], [63, 71, 1],
  ], 2, S));
  n.push(...line([
    [56, 62, 1], [57, 64, 1], [58, 54, 1], [59, 57, 1],
    [60, 59, 1], [61, 64, 1], [62, 62, 2],
  ], 1, A));
  n.push(...line([
    [56, 43, 1], [57, 48, 1], [58, 50, 2],
    [60, 43, 1], [61, 48, 1], [62, 52, 2],
  ], 0, B));

  // bars 17-18 — entry in A minor, alto
  n.push(...place(SUBJECT, 64, -7, 1, A + 0.06));
  n.push(...line([
    [64, 72, 1], [65, 69, 0.5], [65.5, 71, 0.5], [66, 72, 1], [67, 71, 0.5], [67.5, 69, 0.5],
    [68, 67, 1], [69, 64, 0.5], [69.5, 66, 0.5], [70, 67, 1], [71, 66, 0.5], [71.5, 67, 0.5],
  ], 2, S - 0.06));
  n.push(...line([
    [64, 45, 1], [65, 41, 1], [66, 52, 2],
    [68, 50, 1], [69, 52, 1], [70, 45, 1], [71, 50, 0.5], [71.5, 52, 0.5],
  ], 0, B));

  // bars 19-22 — episode II: falling sequence, then fifths back to the dominant
  n.push(...line([
    [72, 67, 0.5], [72.5, 69, 0.5], [73, 71, 0.5], [73.5, 67, 0.5],
    [74, 66, 0.5], [74.5, 67, 0.5], [75, 69, 0.5], [75.5, 66, 0.5],
    [76, 64, 0.5], [76.5, 66, 0.5], [77, 67, 0.5], [77.5, 64, 0.5],
    [78, 63, 0.5], [78.5, 64, 0.5], [79, 66, 0.5], [79.5, 63, 0.5],
    [80, 64, 1], [81, 64, 0.5], [81.5, 62, 0.5], [82, 66, 1],
    [83, 67, 0.5], [83.5, 66, 0.5], [84, 67, 1], [85, 69, 0.5], [85.5, 67, 0.5],
    [86, 66, 1], [87, 69, 0.5], [87.5, 66, 0.5],
  ], 2, S));
  n.push(...line([
    [72, 59, 2], [74, 57, 2], [76, 55, 2], [78, 54, 2],
    [80, 59, 1], [81, 60, 1], [82, 60, 1], [83, 59, 1],
    [84, 64, 1], [85, 60, 1], [86, 63, 1], [87, 63, 1],
  ], 1, A));
  n.push(...line([
    [72, 52, 2], [74, 50, 2], [76, 48, 2], [78, 47, 2],
    [80, 52, 1], [81, 45, 1], [82, 50, 1], [83, 43, 1],
    [84, 48, 1], [85, 42, 1], [86, 47, 1], [87, 47, 1],
  ], 0, B));

  // bars 23-26 — stretto: the bass begins, the soprano follows two beats later
  n.push(...place(SUBJECT, 88, -12, 0, B + 0.05));
  n.push(...place(SUBJECT, 90, 0, 2, S));
  n.push(...line([
    [88, 59, 2], [90, 55, 1], [91, 64, 1], [92, 62, 1],
    [93, 54, 1], [94, 59, 1], [95, 59, 1], [96, 59, 1], [97, 60, 1],
  ], 1, A));
  n.push(...line([[96, 52, 1], [97, 45, 1]], 0, B));

  // bars 26-27 — link onto the pedal
  n.push(...line([
    [98, 66, 0.5], [98.5, 63, 0.5], [99, 64, 1], [100, 69, 1],
    [101, 66, 0.5], [101.5, 63, 0.5], [102, 64, 1], [103, 66, 0.5], [103.5, 69, 0.5],
  ], 2, S));
  n.push(...line([
    [98, 59, 1], [99, 59, 1], [100, 64, 1], [101, 59, 1], [102, 59, 1], [103, 63, 1],
  ], 1, A));
  n.push(...line([
    [98, 47, 1], [99, 52, 1], [100, 45, 1], [101, 47, 1], [102, 52, 1], [103, 47, 1],
  ], 0, B));

  // bars 27-30 — dominant pedal; the head falls step by step above it
  n.push(...line([
    [104, 71, 0.5], [104.5, 72, 0.5], [105, 74, 0.5], [105.5, 71, 0.5],
    [106, 69, 0.5], [106.5, 71, 0.5], [107, 72, 0.5], [107.5, 69, 0.5],
    [108, 67, 0.5], [108.5, 69, 0.5], [109, 71, 0.5], [109.5, 67, 0.5],
    [110, 66, 0.5], [110.5, 67, 0.5], [111, 69, 0.5], [111.5, 66, 0.5],
  ], 2, S));
  n.push(...line([[104, 63, 2], [106, 66, 2], [108, 64, 2], [110, 63, 2]], 1, A));
  n.push(...line([[104, 47, 2], [106, 47, 2], [108, 47, 2], [110, 47, 2]], 0, B));

  // bar 29 — the pedal breaks for a diminished seventh, then back to the dominant
  n.push(...line([[112, 67, 1], [113, 64, 1], [114, 66, 1], [115, 69, 1]], 2, S));
  n.push(...line([[112, 61, 2], [114, 63, 2]], 1, A));
  n.push(...line([[112, 46, 2], [114, 47, 2]], 0, B));

  // bar 30 — the descent into the cadence
  n.push(...line([
    [116, 71, 0.5], [116.5, 69, 0.5], [117, 67, 0.5], [117.5, 66, 0.5],
    [118, 64, 0.5], [118.5, 63, 0.5], [119, 66, 0.5], [119.5, 69, 0.5],
  ], 2, S));
  n.push(...line([[116, 63, 2], [118, 59, 2]], 1, A));
  n.push(...line([[116, 47, 4]], 0, B));

  // bars 31-32 — cadence and Picardy third
  n.push(...line([
    [120, 64, 0.5], [120.5, 67, 0.5], [121, 69, 1], [122, 69, 1], [123, 66, 1],
  ], 2, S));
  n.push(...line([[120, 55, 1], [121, 60, 1], [122, 63, 2]], 1, A));
  n.push(...line([[120, 52, 1], [121, 45, 1], [122, 47, 2]], 0, B));

  [40, 47, 56, 59, 64].forEach((midi, i) => {
    n.push(makeNote(124 + i * 0.09, 4 - i * 0.09, midi, {
      vel: 0.88, voice: i === 0 ? 0 : i === 1 ? 1 : 2,
    }));
  });

  score.notes = n;
  return score;
}
