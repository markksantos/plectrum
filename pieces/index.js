import { buildPrelude } from './prelude-e-minor.js';
import { buildFughetta } from './fughetta-e-minor.js';
import { createScore } from '../model.js';

export const PIECES = [
  {
    id: 'prelude',
    title: 'Suite in E minor — I. Prelude',
    note: 'Original, after Bach. 48 bars over a composed harmonic frame.',
    build: buildPrelude,
  },
  {
    id: 'fughetta',
    title: 'Suite in E minor — II. Fughetta',
    note: 'Original, after Bach. Three voices, subject and tonal answer.',
    build: buildFughetta,
  },
  {
    id: 'blank',
    title: 'Empty score',
    note: 'Start from nothing.',
    build: () => createScore({ title: 'Untitled', bpm: 96 }),
  },
];
