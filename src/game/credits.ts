// THE BACKS OF THINGS: the credits, played (docs/story.md, "The ending"). You're stood on the Hauler's open back door with
// Rivet, Pip, and CULL sat on the edge of it, and the whole world goes by behind you, blank as paper: everywhere you've
// been, from the back. Look at a thing and it's finished. (So are the credits: they're out there with everything else.)
// What you miss, to begin with, goes by. Then CULL starts looking at things too.
// Pure logic: what's out there, where it's got to, and who's looked at it. Drawn by src/render/credits.ts.
import type { Vec3 } from './collision';

export const RIDE = {
  /** How fast it all goes by (m/s), how long each place is (m), and how low the ground is. */
  speed: 14, each: 108, ground: -9,
  /** Out of the back (m): where a thing's first in sight, and where it's gone. */
  from: 12, gone: 225,
  /** Looked at: this much wider than it is (radians), for this long (s). */
  slack: 0.035, hold: 0.07,
  /** CULL looks at what you've missed, once it's this far off (m), one every so often (s); from this place on. */
  cullFar: 105, cullEvery: 0.5, cullFrom: 8,
};

export type PieceKind =
  | 'land' | 'words' | 'folk' | 'house' | 'mart' | 'lamp' | 'tower' | 'spring' | 'stack' | 'topiary' | 'coral' | 'kelp' | 'jelly' | 'dome' | 'fish'
  | 'ring' | 'crates' | 'lighthouse' | 'rock' | 'cloud' | 'train' | 'pylon' | 'tree' | 'lantern' | 'reeds' | 'room' | 'arrow' | 'town' | 'checker' | 'shards'
  | 'triangle' | 'stairs' | 'spool' | 'knit' | 'glider' | 'balloon' | 'sun' | 'palm';

export interface Piece {
  kind: PieceKind;
  /** Which place it's in, how far along (m), and where across and up. */
  place: number;
  s: number;
  x: number;
  y: number;
  /** How big round (m), for looking at; and its own turn, size, colour, words or who. */
  r: number;
  yaw: number;
  size: number;
  hue: string;
  words?: string;
  who?: string | number;
}

type Bit = [kind: PieceKind, x: number, ds: number, o?: { y?: number; r?: number; yaw?: number; size?: number; hue?: string; who?: string | number }];
/** Each place: the words over it, what the land's like, and what's stood on it. */
const PLACES: { words: [string, string?]; land: string; bits: Bit[] }[] = [
  { words: ['ULTRAGUY 3D', 'THE BACKS OF THINGS'], land: '#7ab860', bits: [['tree', -17, 30], ['tree', 22, 44, { size: 1.3 }], ['cloud', -34, 40, { y: 16 }], ['cloud', 30, 66, { y: 20 }], ['tree', -26, 72, { size: 1.5 }], ['house', 24, 86, { hue: '#d8a050' }]] },
  { words: ['DOWNTOWN', 'AS ITSELF'], land: '#5a6070', bits: [['mart', -16, 18], ['folk', -9, 24, { who: 'dot' }], ['lamp', 9, 20], ['house', 21, 26, { hue: '#b8503a' }], ['house', -27, 48, { hue: '#4a7ab0', size: 1.25 }], ['lamp', -9, 54], ['house', 19, 58, { hue: '#d8a050', size: 1.15 }], ['folk', 10, 64, { who: 3 }], ['house', -19, 82, { hue: '#8a5ab0' }], ['house', 26, 90, { hue: '#5a9a70', size: 1.35 }]] },
  { words: ['VERTEX', 'A POINT'], land: '#8a8e98', bits: [['tower', -18, 22], ['spring', 11, 20], ['tower', 24, 40, { size: 1.3 }], ['spring', -10, 50, { size: 1.4 }], ['tower', -27, 68, { size: 1.5 }], ['spring', 14, 76], ['folk', 9, 82, { who: 5 }], ['tower', 18, 94]] },
  { words: ['EDGE', 'A STRAIGHT LINE'], land: '#6a9a50', bits: [['stack', 24, 18], ['topiary', -10, 24, { who: 0 }], ['topiary', 10, 38, { who: 1 }], ['stack', -26, 44, { size: 1.3 }], ['topiary', -11, 58, { who: 2 }], ['house', 22, 66, { hue: '#a8584a' }], ['topiary', 11, 78, { who: 3 }], ['folk', -8, 84, { who: 8 }]] },
  { words: ['FACE', 'A SIDE'], land: '#2a90b8', bits: [['coral', -11, 18, { hue: '#ff7a8a' }], ['fish', 9, 24, { y: -2, hue: '#ffb040' }], ['kelp', 17, 30], ['jelly', -15, 36, { y: 2 }], ['dome', 26, 46], ['folk', -9, 48, { who: 'coral' }], ['fish', -13, 58, { y: 3, hue: '#5fe0ff' }], ['coral', 13, 64, { hue: '#ffd23f', size: 1.4 }], ['jelly', 12, 78, { y: 4 }], ['kelp', -19, 82, { size: 1.3 }], ['fish', 5, 90, { y: 5, hue: '#ff5a6a' }]] },
  { words: ['DEPTH', 'HOW FAR'], land: '#a8adb8', bits: [['ring', -12, 20, { y: -3, hue: '#5cff9a' }], ['crates', 11, 24], ['ring', 15, 42, { y: -1, hue: '#ff5cc8' }], ['crates', -18, 48, { size: 1.4 }], ['ring', -11, 66, { y: 1, hue: '#5cff9a', size: 1.4 }], ['folk', 9, 70, { who: 10 }], ['crates', 22, 82, { size: 1.7 }], ['ring', 12, 92, { y: 2, hue: '#ff5cc8', size: 1.5 }]] },
  { words: ['RAY', 'A LIGHT'], land: '#4a7a9a', bits: [['rock', -12, 18], ['cloud', 20, 24, { y: 6 }], ['lighthouse', -23, 46], ['folk', -11, 50, { who: 'wick' }], ['rock', 15, 54, { size: 1.6 }], ['cloud', -14, 70, { y: 10 }], ['cloud', 24, 82, { y: 12, size: 1.3 }], ['rock', -20, 88, { size: 1.3 }]] },
  { words: ['SPLINE', 'THE LONG WAY ROUND'], land: '#3a4468', bits: [['pylon', -20, 16], ['train', 15, 42, { yaw: 0.2 }], ['pylon', 24, 24, { size: 1.2 }], ['folk', 9, 52, { who: 'miles' }], ['house', -26, 54, { hue: '#3a4a78', size: 1.6 }], ['train', -15, 78, { yaw: -0.25, hue: '#ff5a8a' }], ['pylon', 20, 88]] },
  { words: ['FOG', 'NOT YET'], land: '#7a9a78', bits: [['tree', -12, 16, { size: 1.1 }], ['reeds', 9, 20], ['lantern', -8, 32], ['tree', 20, 40, { size: 1.4 }], ['folk', 8, 46, { who: 'reed' }], ['lantern', 12, 56], ['reeds', -15, 60, { size: 1.4 }], ['tree', -22, 74, { size: 1.6 }], ['lantern', -9, 84], ['reeds', 14, 90, { size: 1.2 }]] },
  { words: ['NORMAL', 'WHICHEVER WAY IS UP'], land: '#c8b898', bits: [['room', -15, 22, { y: -2, hue: '#8ab8ff' }], ['arrow', 9, 26, { y: 1 }], ['room', 19, 44, { y: 3, hue: '#b080ff', size: 1.3 }], ['folk', -8, 50, { who: 'plum' }], ['arrow', -12, 62, { y: 4, yaw: 1 }], ['room', -20, 80, { y: 6, hue: '#ffcf6a', size: 1.2 }], ['arrow', 13, 88, { y: 0, yaw: 2 }]] },
  { words: ['SCALE', 'A MATTER OF OPINION'], land: '#6aa84a', bits: [['town', -13, 24], ['folk', 7.5, 28, { who: 'mayor' }], ['town', 15, 46, { size: 1.3 }], ['tree', -24, 52, { size: 1.8 }], ['town', -15, 74, { size: 1.8 }], ['folk', 9, 80, { who: 12 }], ['tree', 24, 86, { size: 0.7 }]] },
  { words: ['CLIP', 'THE EDGE OF IT'], land: '#38384a', bits: [['checker', -14, 20], ['shards', 10, 26, { y: -1 }], ['checker', 19, 44, { size: 1.4 }], ['shards', -11, 54, { y: 3 }], ['folk', 8, 62, { who: 7 }], ['checker', -21, 74, { size: 1.6 }], ['shards', 14, 86, { y: 2 }]] },
  { words: ['VANTAGE', 'FROM OVER THERE'], land: '#e8a8c0', bits: [['triangle', -14, 24, { y: 0 }], ['stairs', 13, 30], ['folk', -8, 44, { who: 'percy' }], ['triangle', 20, 56, { y: 5, size: 1.4 }], ['stairs', -18, 66, { size: 1.4 }], ['triangle', -9, 88, { y: 6 }]] },
  { words: ['MESH', 'EVERYBODY ELSE'], land: '#8088b8', bits: [['spool', -11, 20, { hue: '#ff9a40' }], ['knit', 20, 34, { hue: '#5fe0ff' }], ['spool', 12, 48, { hue: '#5cff9a', size: 1.3 }], ['folk', -8, 56, { who: 11 }], ['knit', -22, 66, { hue: '#ff7aa8', size: 1.3 }], ['spool', 10, 84, { hue: '#ffd23f' }]] },
  { words: ['SKYBOX', 'THE WEATHER'], land: '#78b8e8', bits: [['cloud', -14, 18, { y: 2 }], ['glider', 10, 30, { y: 3 }], ['balloon', -17, 44, { y: 2, hue: '#ff6a5a' }], ['cloud', 18, 52, { y: 8, size: 1.5 }], ['balloon', 14, 70, { y: 5, hue: '#5fa0ff' }], ['sun', -28, 84, { y: 20 }], ['cloud', -10, 92, { y: -1 }]] },
  { words: ['CULL', 'LOOKING'], land: '#e0c890', bits: [['palm', -13, 20], ['palm', 16, 28, { size: 1.2 }], ['folk', -8, 34, { who: 2 }], ['folk', 8, 40, { who: 6 }], ['palm', -22, 50, { size: 1.3 }], ['folk', -9, 58, { who: 9 }], ['folk', 9.5, 62, { who: 13 }], ['palm', 14, 76], ['palm', -11, 90]] },
];
/** The last words, on their own. */
const LAST = ['MADE WITH CARE,', 'FRONT AND BACK', 'THANK YOU', 'FOR LOOKING'];

const HUES = ['#ffd23f', '#d8402e', '#a8d820', '#ff5a6a', '#2ab8d8', '#38c878', '#f0a820', '#38b8d8', '#5aa088', '#9a6ae8', '#ff8a3a', '#20c8a0', '#e87aa8', '#ff9a40', '#4aa0f0', '#3a4060'];
const ROUND: Partial<Record<PieceKind, number>> = { house: 6, mart: 5, lamp: 3, tower: 6, spring: 3, stack: 8, topiary: 2.6, coral: 2.6, kelp: 4, jelly: 2.2, dome: 7, fish: 1.8, ring: 3, crates: 2.6, lighthouse: 8, rock: 3, cloud: 4, train: 6, pylon: 6, tree: 4, lantern: 2.2, reeds: 2, room: 4, arrow: 2.2, town: 3, checker: 4, shards: 2.6, triangle: 3, stairs: 3.4, spool: 2.4, knit: 5, glider: 3, balloon: 4, sun: 5, palm: 4, folk: 1.3 };
/** How far up its middle is from where it stands. */
const MIDDLE: Partial<Record<PieceKind, number>> = { house: 5, mart: 2.6, lamp: 3, tower: 6, spring: 2.4, stack: 8, topiary: 1.9, coral: 1.6, kelp: 4, dome: 3, crates: 1.8, lighthouse: 9, rock: 1.4, train: 4.5, pylon: 6, tree: 4, lantern: 1.8, reeds: 1.6, town: 1.2, checker: 4, stairs: 2.6, spool: 1.7, knit: 2.6, palm: 4.6, folk: 1 };
export const middleOf = (p: Piece): number => (MIDDLE[p.kind] ?? 0) * (p.kind === 'folk' ? 1.4 : p.size);

export const PIECES: readonly Piece[] = PLACES.flatMap(({ words, land, bits }, place) => {
  const at = place * RIDE.each, out: Piece[] = [{ kind: 'land', place, s: at + 54, x: 0, y: RIDE.ground, r: 0, yaw: 0, size: 1, hue: land }];
  const say = (t: string, ds: number, y: number, size: number, hue: string) => out.push({ kind: 'words', place, s: at + ds, x: 0, y, r: t.length * size * 0.42, yaw: 0, size, hue, words: t });
  say(words[0], 12, 2.6, place ? 1.5 : 1.7, HUES[place]);
  if (words[1]) say(words[1], 12.6, 0.5, 0.72, '#4a5270');
  for (const [kind, x, ds, o = {}] of bits) out.push({ kind, place, s: at + ds, x, y: o.y ?? RIDE.ground, r: (ROUND[kind] ?? 3) * (o.size ?? 1), yaw: o.yaw ?? (((place * 7 + ds) % 9) - 4) * 0.06, size: o.size ?? 1, hue: o.hue ?? '#ffd23f', who: o.who });
  return out;
}).concat(LAST.map((words, i) => ({ kind: 'words' as const, place: PLACES.length, s: PLACES.length * RIDE.each + (i < 2 ? 6 : 52) + (i % 2) * 0.6, x: 0, y: i % 2 ? 0.7 : 2.9, r: words.length * 1.3 * 0.42, yaw: 0, size: 1.3, hue: i < 2 ? '#ff8a3a' : '#ffd23f', words })));

export const PLACE_COUNT = PLACES.length;
export const RIDE_LENGTH = PLACES.length * RIDE.each + 150;

export interface RideState {
  /** How far along (m), and how long it's been going (s). */
  s: number;
  t: number;
  /** Who's looked at each (by its place in PIECES): you, or CULL. */
  seen: ('you' | 'cull' | null)[];
  held: number[];
  /** CULL's next look (s), and what it's looking at. */
  cullWait: number;
  cullAt: number;
  place: number;
  done: boolean;
}
export const createRide = (): RideState => ({ s: 0, t: 0, seen: PIECES.map(() => null), held: PIECES.map(() => 0), cullWait: 0, cullAt: -1, place: -1, done: false });
/** How far out of the back door a piece is now (m; below 0, it's still ahead). */
export const outAt = (st: RideState, p: Piece): number => st.s - p.s + RIDE.from;
/** What there is to be looked at (the land goes with what's on it). */
export const LOOKABLE = PIECES.filter((p) => p.kind !== 'land').length;
export const seenBy = (st: RideState, who: 'you' | 'cull'): number => PIECES.reduce((n, p, i) => n + (p.kind !== 'land' && st.seen[i] === who ? 1 : 0), 0);

export type RideCue = { what: 'seen'; i: number; by: 'you' | 'cull' } | { what: 'place'; i: number } | { what: 'end' };
/** `eye` and `look`: yours. `shots`: anything you've fired (it counts as looking). */
export function stepRide(st: RideState, dt: number, eye: Vec3, look: Vec3, shots: readonly Vec3[] = []): RideCue[] {
  if (st.done) return [];
  const out: RideCue[] = [];
  st.t += dt;
  st.s += RIDE.speed * dt;
  const place = Math.floor(st.s / RIDE.each);
  if (place !== st.place) {
    st.place = place;
    out.push({ what: 'place', i: place });
  }
  const see = (i: number, by: 'you' | 'cull') => {
    st.seen[i] = by;
    out.push({ what: 'seen', i, by });
    const land = PIECES.findIndex((q) => q.kind === 'land' && q.place === PIECES[i].place);
    if (land >= 0) st.seen[land] ??= by;
  };
  st.cullWait -= dt;
  let missed = -1;
  PIECES.forEach((p, i) => {
    if (st.seen[i] || p.kind === 'land') return;
    const z = outAt(st, p);
    if (z < RIDE.from || z > RIDE.gone) return;
    const y = p.y + middleOf(p), d = { x: p.x - eye.x, y: y - eye.y, z: z - eye.z }, l = Math.hypot(d.x, d.y, d.z) || 1;
    // (Words are wide and not tall: across, they count for all of it)
    const off = p.kind === 'words' ? Math.max(0, Math.abs(Math.atan2(look.x, look.z) - Math.atan2(d.x, d.z)) - Math.atan(p.r / l)) + Math.max(0, Math.abs(Math.asin(look.y) - Math.asin(d.y / l)) - Math.atan(p.size / l)) : Math.acos(Math.max(-1, Math.min(1, (d.x * look.x + d.y * look.y + d.z * look.z) / l))) - Math.atan(p.r / l);
    st.held[i] = off < RIDE.slack ? st.held[i] + dt : 0;
    if (st.held[i] >= RIDE.hold || shots.some((q) => Math.hypot(q.x - p.x, q.y - y, q.z - z) < p.r + 0.6)) see(i, 'you');
    else if (z > RIDE.cullFar) missed = i;
  });
  if (place >= RIDE.cullFrom && missed >= 0 && st.cullWait <= 0) {
    st.cullWait = RIDE.cullEvery;
    st.cullAt = missed;
    see(missed, 'cull');
  }
  if (st.s >= RIDE_LENGTH) {
    st.done = true;
    out.push({ what: 'end' });
  }
  return out;
}
