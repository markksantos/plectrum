// Plucked-string instrument definitions.
//
// strings: MIDI pitches of the open strings, in the order they are physically
//   laid out (lowest-sounding first, except on re-entrant instruments like the
//   charango and banjo where the physical order genuinely is not monotonic).
// fretModel: 'fretted' | 'fretless' | 'open'
//   'open' means each string sounds one fixed pitch — no stopping.
// positions: number of stopped positions available (frets, or semitone
//   positions on a fretless neck).
//
// timbre feeds the Karplus-Strong renderer in synth.js:
//   decay      seconds for the string to fall to silence
//   damping    0..1 one-pole lowpass inside the feedback loop (higher = darker,
//              and high partials die faster than low ones, as on a real string)
//   brightness 0..1 spectral content of the initial pluck
//   pluckPos   0..1 plucking point along the string; sets the comb notches
//   stiffness  0..1 allpass in the loop, stretching partials sharp — the
//              metallic ring of short thick strings (pipa, banjo)
//   body       peaking biquads modelling the instrument's air/wood resonances
//   buzz       waveshaper amount — sitar jawari, shamisen sawari
//   gain       output trim

export const INSTRUMENTS = {
  'classical-guitar': {
    name: 'Classical Guitar',
    region: 'Spain / Europe',
    note: 'Nylon strings, wide cedar top. The instrument this suite is written for.',
    strings: [40, 45, 50, 55, 59, 64],
    stringLabels: ['E', 'A', 'D', 'G', 'B', 'e'],
    fretModel: 'fretted',
    positions: 19,
    gmProgram: 24,
    timbre: {
      decay: 3.2, damping: 0.42, brightness: 0.34, pluckPos: 0.22, stiffness: 0.0,
      body: [{ f: 97, q: 2.5, g: 7 }, { f: 196, q: 3, g: 4 }, { f: 420, q: 2, g: 2.5 }],
      buzz: 0, gain: 1.0,
    },
  },

  'steel-guitar': {
    name: 'Steel-String Guitar',
    region: 'Americas',
    note: 'Bronze-wound steel, plucked near the bridge. Brighter and longer-ringing than nylon.',
    strings: [40, 45, 50, 55, 59, 64],
    stringLabels: ['E', 'A', 'D', 'G', 'B', 'e'],
    fretModel: 'fretted',
    positions: 20,
    gmProgram: 25,
    timbre: {
      decay: 4.2, damping: 0.28, brightness: 0.62, pluckPos: 0.13, stiffness: 0.05,
      body: [{ f: 110, q: 2, g: 6 }, { f: 232, q: 3, g: 4 }, { f: 2600, q: 1, g: 3 }],
      buzz: 0, gain: 0.92,
    },
  },

  oud: {
    name: 'Oud',
    region: 'Arab world / Turkey',
    note: 'Fretless, deep bowl body, struck with a risha. Positions are semitones here — real maqam inflections fall between them.',
    strings: [36, 41, 45, 50, 55, 60],
    stringLabels: ['C', 'F', 'A', 'D', 'G', 'c'],
    fretModel: 'fretless',
    positions: 17,
    gmProgram: 105,
    timbre: {
      decay: 2.6, damping: 0.46, brightness: 0.44, pluckPos: 0.18, stiffness: 0.0,
      body: [{ f: 85, q: 2, g: 9 }, { f: 172, q: 3, g: 5 }, { f: 390, q: 2, g: 3 }],
      buzz: 0, gain: 1.0,
    },
  },

  baglama: {
    name: 'Bağlama (Saz)',
    region: 'Anatolia',
    note: 'Long-necked lute in bağlama düzeni. Its real frets divide the octave far finer than twelve.',
    strings: [43, 50, 57],
    stringLabels: ['G', 'D', 'A'],
    fretModel: 'fretted',
    positions: 17,
    gmProgram: 105,
    timbre: {
      decay: 3.4, damping: 0.26, brightness: 0.72, pluckPos: 0.1, stiffness: 0.02,
      body: [{ f: 190, q: 3, g: 5 }, { f: 900, q: 2, g: 4 }, { f: 2400, q: 1.5, g: 2 }],
      buzz: 0.07, gain: 0.85,
    },
  },

  sitar: {
    name: 'Sitar',
    region: 'North India',
    note: 'Curved jawari bridge gives the buzzing halo; thirteen sympathetic strings ring untouched underneath.',
    strings: [43, 48, 53, 55],
    stringLabels: ['Pa', 'Sa', 'Ma', 'Pa'],
    fretModel: 'fretted',
    positions: 20,
    gmProgram: 104,
    sympathetic: [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 72],
    timbre: {
      decay: 5.0, damping: 0.2, brightness: 0.76, pluckPos: 0.09, stiffness: 0.03,
      body: [{ f: 120, q: 2, g: 6 }, { f: 300, q: 3, g: 5 }, { f: 2000, q: 1.5, g: 4 }],
      buzz: 0.55, gain: 0.78,
    },
  },

  pipa: {
    name: 'Pipa',
    region: 'China',
    note: 'Pear-shaped, played with five taped fingernails. Short thick silk-steel strings ring metallic and sharp.',
    strings: [45, 50, 52, 57],
    stringLabels: ['A', 'D', 'E', 'a'],
    fretModel: 'fretted',
    positions: 24,
    gmProgram: 105,
    timbre: {
      decay: 2.4, damping: 0.3, brightness: 0.8, pluckPos: 0.1, stiffness: 0.08,
      body: [{ f: 250, q: 3, g: 5 }, { f: 1500, q: 2, g: 3 }],
      buzz: 0.05, gain: 0.85,
    },
  },

  guzheng: {
    name: 'Guzheng',
    region: 'China',
    note: 'Twenty-one strings over movable bridges, tuned to a D pentatonic. Nothing is stopped — every string is one pitch.',
    strings: [38, 40, 42, 45, 47, 50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86],
    fretModel: 'open',
    positions: 0,
    gmProgram: 107,
    timbre: {
      decay: 4.6, damping: 0.3, brightness: 0.56, pluckPos: 0.15, stiffness: 0.01,
      body: [{ f: 150, q: 2, g: 6 }, { f: 400, q: 3, g: 4 }, { f: 1800, q: 1.5, g: 2 }],
      buzz: 0, gain: 0.8,
    },
  },

  koto: {
    name: 'Koto',
    region: 'Japan',
    note: 'Thirteen silk strings on movable bridges in hirajōshi — the tuning behind almost every koto piece you have heard.',
    strings: [50, 51, 55, 57, 58, 62, 63, 67, 69, 70, 74, 75, 79],
    fretModel: 'open',
    positions: 0,
    gmProgram: 107,
    timbre: {
      decay: 4.0, damping: 0.36, brightness: 0.5, pluckPos: 0.12, stiffness: 0.0,
      body: [{ f: 130, q: 2, g: 6 }, { f: 350, q: 3, g: 4 }],
      buzz: 0.03, gain: 0.85,
    },
  },

  shamisen: {
    name: 'Shamisen',
    region: 'Japan',
    note: 'Fretless, skin-headed, struck with a heavy bachi. The lowest string rests on a notch that makes it buzz — sawari.',
    strings: [47, 52, 59],
    stringLabels: ['B', 'E', 'b'],
    fretModel: 'fretless',
    positions: 16,
    gmProgram: 106,
    timbre: {
      decay: 1.8, damping: 0.4, brightness: 0.72, pluckPos: 0.08, stiffness: 0.01,
      body: [{ f: 200, q: 2, g: 5 }, { f: 800, q: 2, g: 5 }, { f: 2800, q: 1.2, g: 3 }],
      buzz: 0.3, gain: 0.9,
    },
  },

  kora: {
    name: 'Kora',
    region: 'West Africa',
    note: 'Twenty-one strings on a calabash harp-lute, plucked with both thumbs and forefingers. Open strings only.',
    strings: [41, 43, 45, 46, 48, 50, 52, 53, 55, 57, 58, 60, 62, 64, 65, 67, 69, 70, 72, 74, 76],
    fretModel: 'open',
    positions: 0,
    gmProgram: 46,
    timbre: {
      decay: 3.6, damping: 0.38, brightness: 0.46, pluckPos: 0.25, stiffness: 0.0,
      body: [{ f: 110, q: 2, g: 8 }, { f: 260, q: 3, g: 4 }],
      buzz: 0, gain: 0.9,
    },
  },

  charango: {
    name: 'Charango',
    region: 'Andes',
    note: 'Tiny armadillo-shell body, five re-entrant courses — the middle course has one string an octave up, so it does not run low to high.',
    strings: [67, 72, 76, 69, 76],
    stringLabels: ['G', 'C', 'E', 'A', 'E'],
    fretModel: 'fretted',
    positions: 18,
    gmProgram: 24,
    timbre: {
      decay: 2.0, damping: 0.3, brightness: 0.78, pluckPos: 0.12, stiffness: 0.02,
      body: [{ f: 400, q: 2.5, g: 6 }, { f: 1200, q: 2, g: 4 }],
      buzz: 0, gain: 0.8,
    },
  },

  banjo: {
    name: 'Banjo',
    region: 'Appalachia',
    note: 'Open G, drum head instead of a soundbox. The short fifth string is a high drone that only starts at the fifth fret.',
    strings: [50, 55, 59, 62, 67],
    stringLabels: ['D', 'G', 'B', 'd', 'g'],
    fretModel: 'fretted',
    positions: 22,
    gmProgram: 105,
    timbre: {
      decay: 1.5, damping: 0.34, brightness: 0.86, pluckPos: 0.09, stiffness: 0.04,
      body: [{ f: 300, q: 2, g: 6 }, { f: 1400, q: 2, g: 5 }],
      buzz: 0, gain: 0.8,
    },
  },

  harpsichord: {
    name: 'Harpsichord',
    region: 'Baroque Europe',
    note: 'Also a plucked string — a quill plucks it when the key falls. Keyboard only, so this one has no tablature.',
    strings: [],
    fretModel: 'keyboard',
    positions: 0,
    range: [36, 84],
    gmProgram: 6,
    timbre: {
      decay: 2.2, damping: 0.33, brightness: 0.8, pluckPos: 0.14, stiffness: 0.02,
      body: [{ f: 180, q: 2, g: 5 }, { f: 700, q: 2.5, g: 4 }, { f: 2400, q: 1.5, g: 3 }],
      buzz: 0, gain: 0.75,
    },
  },
};

export const INSTRUMENT_IDS = Object.keys(INSTRUMENTS);

/** Lowest and highest pitch the instrument can produce. */
export function instrumentRange(inst) {
  if (inst.range) return inst.range;
  const lo = Math.min(...inst.strings);
  const hi = Math.max(...inst.strings) + (inst.fretModel === 'open' ? 0 : inst.positions);
  return [lo, hi];
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function noteName(midi) {
  return NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
