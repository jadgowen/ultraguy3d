// The champions' own music, written down: a tune each (key, speed, eight bars of chords, a melody, what the drums do, and
// a sound of its own that's what it's made of: the WRECKER's clank, SNIPS's blades, the RINGER's bell). Bars are sixteen
// steps. It's played live, by the band in src/band.ts, so it can speed up and pile on when a champion's half beaten, and
// WINDUP's can wind down. Pure: which notes fall on which step.
import type { ChampKind } from './champion';

export type TuneId = ChampKind | 'bulwark' | 'lure';
/** What's playing: melody, chords broken up, bass, drums, and its own sound. */
export type Part = 'lead' | 'arp' | 'bass' | 'kick' | 'snare' | 'hat' | 'own';
export interface Note {
  part: Part;
  /** MIDI (drums and its own sound: 0), how long (steps), and how hard (0..1). */
  midi: number;
  len: number;
  vel: number;
}
export type Voice = 'brass' | 'pluck' | 'bell' | 'pulse' | 'box' | 'glass' | 'reed';
export interface Tune {
  bpm: number;
  /** Its bottom note (MIDI) and its scale (semitones). */
  root: number;
  scale: readonly number[];
  /** A bar each: which step of the scale the chord's on. */
  chords: readonly number[];
  /** A bar each, a step a character: steps of the scale above the root (0-9, a-e), - holds, . rests. */
  lead: readonly string[];
  /** A bar, over and over, from the chord's own note (4 the fifth, 7 the octave). */
  arp: string;
  bass: string;
  /** x: hit; o: softly. */
  kick: string;
  snare: string;
  hat: string;
  own: string;
  sound: 'clank' | 'snip' | 'page' | 'toll' | 'glitch' | 'key' | 'tile' | 'whirr' | 'thump' | 'click' | 'shield' | 'bubble';
  voice: Voice;
  arpVoice: Voice;
  /** Its tempo sags over every eight bars, and is wound up again (WINDUP). */
  sag?: number;
  /** Louder or quieter, to sit level with the rest. */
  loud?: number;
  /** The melody jumps from ear to ear: two of it, in one place (Z-FIGHT). */
  flicker?: boolean;
}

const MINOR = [0, 2, 3, 5, 7, 8, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11], MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const FOUR = 'x...x...x...x...', BACK = '....x.......x...', EIGHTS = 'x.o.x.o.x.o.x.o.';

export const TUNES: Record<TuneId, Tune> = {
  // Half as fast as it feels, and twice as heavy
  wrecker: {
    bpm: 116, root: 40, scale: MINOR, chords: [0, 0, 5, 6, 0, 0, 3, 4], voice: 'brass', arpVoice: 'pulse', sound: 'clank',
    lead: ['0---..2-3---2---', '0---4---3-2-0---', '5---..7-9---7---', '6---8---a---8---', '7---..6-4---3---', '2-3-4---7-------', '7---5---3---5---', '4---6---8---6---'],
    arp: '0.7.4.7.0.7.4.7.', bass: '0..00.0.0..00.7.', kick: 'x.....x.x..x....', snare: BACK, hat: 'x.x.x.x.x.x.x.x.', own: '..............x.',
  },
  // A tango, with blades
  snips: {
    bpm: 160, root: 38, scale: HARMONIC, chords: [0, 0, 4, 4, 3, 3, 4, 0], voice: 'reed', arpVoice: 'pluck', sound: 'snip',
    lead: ['0.2.4.2.0.2.4...', '4.3.2.1.0...0...', '4.6.8.6.4.6.8...', '8.7.6.5.4...4...', '3.5.7.5.3.5.7...', '7.6.5.4.3...3...', '4.5.6.8.6.5.4...', '7...4...0.......'],
    arp: '0.4.7.4.2.4.7.4.', bass: '0..4..0.4...7...', kick: 'x.....x...x.....', snare: '..o.x.....o.x.o.', hat: EIGHTS, own: 'x.x.......x.x.x.',
  },
  // Something for a harpsichord, round the circle of fifths and home, by candlelight
  index: {
    loud: 0.8, bpm: 108, root: 38, scale: HARMONIC, chords: [0, 3, 6, 2, 5, 1, 4, 0], voice: 'pluck', arpVoice: 'pluck', sound: 'page',
    lead: ['4-3-2-1-0-2-4-7-', '7-6-5-4-3-5-7---', '6-5-4-3-6-8-a---', '9-8-7-6-4-6-9---', '9-8-7-5-7-9-c---', '8-7-5-3-5-8-a---', '8-7-6-4-6-8-b---', 'b-9-7-9-7-------'],
    arp: '0247420247420247', bass: '0-------4---7---', kick: 'x.......x.......', snare: '............o...', hat: '..o...o...o...o.', own: 'x...............',
  },
  // It tolls once a bar, and everything else keeps out of its way
  ringer: {
    loud: 0.8, bpm: 92, root: 36, scale: PHRYGIAN, chords: [0, 0, 1, 0, 0, 3, 1, 0], voice: 'bell', arpVoice: 'reed', sound: 'toll',
    lead: ['0-------4-------', '7-----5-4-------', '8-------5-------', '4-------0-------', '7-------4---7---', 'a-----7-5-------', '8-------5---3---', '0---------------'],
    arp: '0...4...7...4...', bass: '0-------0---4---', kick: 'x..x....x..x....', snare: '........x.....oo', hat: 'o...o...o...o...', own: 'x...............',
  },
  // One tune, twice, in the same place: neither of them can keep still
  zfight: {
    bpm: 144, root: 39, scale: PHRYGIAN, chords: [0, 0, 1, 0, 5, 5, 4, 4], voice: 'pulse', arpVoice: 'glass', sound: 'glitch', flicker: true,
    lead: ['0.0.3.0.0.3.4.3.', '0.0.3.0.4.3.1.0.', '1.1.3.1.1.3.5.3.', '0.0.4.0.3.2.1.0.', '5.5.7.5.5.7.9.7.', '5.5.7.5.9.7.5.4.', '4.4.6.4.4.6.8.6.', '8.7.6.5.4.3.2.1.'],
    arp: '0.40.40.0.40.47.', bass: '0.0.0.0.0.0.7.0.', kick: 'x..x..x...x.x...', snare: BACK, hat: 'xoxoxoxoxoxoxoxo', own: '......x......x..',
  },
  // A toy's march. It runs down
  windup: {
    loud: 1.15, bpm: 132, root: 36, scale: MAJOR, chords: [0, 4, 4, 0, 3, 0, 4, 0], voice: 'box', arpVoice: 'reed', sound: 'key', sag: 0.2,
    lead: ['4.4.5.4.2.4.7...', '6.6.7.6.4.6.8...', '8.8.9.8.6.4.3...', '2.4.2.1.0...0...', '5.5.7.5.3.5.a...', '9.9.7.4.2.4.7...', '6.7.8.9.8.6.4...', '7...4...0...7...'],
    arp: '..2.4.2...2.4.2.', bass: '0...4...0...4...', kick: 'x.......x.......', snare: 'x.oxx.x.x.oxx.xx', hat: '....x.......x...', own: 'x.x.x.x.........',
  },
  // It fits together. Every bit of it fits
  tessellate: {
    loud: 1.3, bpm: 124, root: 41, scale: LYDIAN, chords: [0, 1, 0, 1, 5, 1, 4, 0], voice: 'glass', arpVoice: 'box', sound: 'tile',
    lead: ['0---2---4-------', '5---4---3-1-----', '7---4---2-------', '3---5---8-------', '9---7---5-------', '8---5---3-------', '8---6---4-------', '7-----------4---'],
    arp: '0.24.20.24.20.24', bass: '0.....0...0.....', kick: 'x.....x...x.....', snare: '........o.......', hat: 'x..x..x..x..x..x', own: 'x....x....x....x',
  },
  // Round, and round
  bobbin: {
    bpm: 136, root: 40, scale: DORIAN, chords: [0, 3, 0, 6, 0, 3, 6, 0], voice: 'reed', arpVoice: 'pluck', sound: 'whirr',
    lead: ['0---3-2-0---4---', '5---3---7-5-3---', '4---7-6-4---2---', '6---8---a-8-6---', '7---9-8-7---4---', 'a---7---5-3-5---', '8---6---4-3-1---', '0-------7-------'],
    arp: '0247420247420247', bass: '0..0..0.0..0..4.', kick: 'x..x..x.x..x..x.', snare: BACK, hat: EIGHTS, own: 'x.......x.......',
  },
  // Up it goes. And DOWN
  stamp: {
    bpm: 104, root: 33, scale: MINOR, chords: [0, 0, 0, 0, 3, 3, 4, 0], voice: 'brass', arpVoice: 'pulse', sound: 'thump',
    lead: ['....0.3.4.3.0...', '........5.4.3.0.', '....0.3.4.3.0...', '7...6...4...3...', '....3.5.7.5.3...', '........8.7.5.3.', '4...6...8...6...', '0...............'],
    arp: '..0.0.7...0.0.7.', bass: '0-..0.0.0-..0.3.', kick: 'x.......x.....x.', snare: '....x.......x...', hat: 'xoxxxoxoxoxxxoxo', own: 'x.......x.......',
  },
  // Busy. Very busy. Please wait
  cursor: {
    bpm: 150, root: 38, scale: MINOR, chords: [0, 5, 2, 6, 0, 5, 3, 4], voice: 'pulse', arpVoice: 'glass', sound: 'click',
    lead: ['7.7.b.9.7...4...', '9.9.c.b.9...7...', '9.b.9.6.4...6...', '8.a.8.6.5.6.8...', 'b.b.e.b.9...7...', 'c.b.9.7.5...9...', 'a.9.7.5.3.5.7...', '8.9.a.b.8.6.4...'],
    arp: '0.7.4.2.0.7.4.2.', bass: '0.0.7.0.0.0.7.0.', kick: FOUR, snare: BACK, hat: '..x...x...x...x.', own: 'x.x.......x.....',
  },
  // Shields up, and forward
  bulwark: {
    bpm: 112, root: 36, scale: MINOR, chords: [0, 5, 6, 0, 0, 5, 3, 4], voice: 'brass', arpVoice: 'reed', sound: 'shield',
    lead: ['0--00-2-4---2---', '5--55-7-9---7---', '6--66-8-a---8---', '7-------4---2-4-', '7--77-9-b---9---', 'c---b---9---7---', 'a---7---5---3---', '4---6---8-------'],
    arp: '0.0.4.0.7.0.4.0.', bass: '0...0.0.0...0.0.', kick: 'x...x...x...x.x.', snare: '..xx..x...xxxxxx', hat: '....x.......x...', own: '........x.......',
  },
  // A pretty little light, a long way down
  lure: {
    bpm: 88, root: 33, scale: HARMONIC, chords: [0, 5, 3, 4, 0, 5, 1, 4], voice: 'box', arpVoice: 'glass', sound: 'bubble',
    lead: ['0-----2-4-------', '9-----7-5-------', 'a-----7-5-------', '8-----6-4-------', 'b-----9-7-------', '9---7---5---4---', '8-----5-3-------', '4---6---8---b---'],
    arp: '0...4...7...4...', bass: '0---0---........', kick: 'x.x.............', snare: '................', hat: '................', own: 'x.....x...x.....',
  },
};
/** The speed it's down to its last half at, and what it speeds up by. */
export const HEAT = { from: 0.5, faster: 1.1 };

const digit = (c: string) => (c >= '0' && c <= '9' ? c.charCodeAt(0) - 48 : c >= 'a' && c <= 'e' ? c.charCodeAt(0) - 87 : -1);
/** A step of the scale (it goes on up past the top), as a note. */
export const pitch = (t: Tune, step: number): number => t.root + 12 * Math.floor(step / t.scale.length) + t.scale[((step % t.scale.length) + t.scale.length) % t.scale.length];
const held = (row: string, i: number): number => { let n = 1; while (row[i + n] === '-') n++; return n; };

/** What's played on step `n` (counted from the start, for ever), `hot` once it's half beaten. */
export function notesAt(t: Tune, n: number, hot = false): Note[] {
  const bar = Math.floor(n / 16) % t.chords.length, i = n % 16, chord = t.chords[bar], out: Note[] = [], beat = i % 4 === 0;
  // (The first time through starts with only what it's stood on; the melody comes in at the third bar)
  const opening = n < 32;
  const lead = digit(t.lead[bar][i]);
  if (lead >= 0 && !opening) {
    const len = held(t.lead[bar], i);
    out.push({ part: 'lead', midi: pitch(t, lead) + 24, len, vel: beat ? 1 : 0.82 });
    if (hot) out.push({ part: 'lead', midi: pitch(t, lead) + 36, len, vel: 0.4 });
  }
  const arp = digit(t.arp[i]);
  if (arp >= 0) out.push({ part: 'arp', midi: pitch(t, chord + arp) + 24, len: 1, vel: beat ? 0.8 : 0.6 });
  const bass = digit(t.bass[i]);
  if (bass >= 0) out.push({ part: 'bass', midi: pitch(t, chord + bass), len: held(t.bass, i), vel: beat ? 1 : 0.8 });
  const drum = (part: Part, row: string) => { if (row[i] === 'x' || row[i] === 'o') out.push({ part, midi: 0, len: 1, vel: row[i] === 'x' ? 1 : 0.45 }); };
  drum('kick', t.kick);
  if (!opening) drum('snare', t.snare);
  drum('hat', hot ? [...t.hat].map((c) => (c === '.' ? 'o' : c)).join('') : t.hat);
  drum('own', t.own);
  // The last bar of the eight: a fill
  if (bar === t.chords.length - 1 && i >= 12 && t.snare !== '................') out.push({ part: 'snare', midi: 0, len: 1, vel: 0.5 + (i - 12) * 0.15 });
  return out;
}
/** Seconds step `n` lasts. */
export function stepTime(t: Tune, n: number, hot = false): number {
  const sag = t.sag ? 1 - t.sag * (((n / 16) % t.chords.length) / t.chords.length) ** 2 : 1;
  return 15 / (t.bpm * sag * (hot ? HEAT.faster : 1));
}
