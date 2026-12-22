// Mission 2: CUTTING EDGE. Downtown at sunset, and EDGE is cutting it out of the world behind you: a section of
// street at a time, sliced through and let fall (src/game/sweep.ts). One way through, 580 m of it, to the square
// at its heart where the city's power comes in, and where he's waiting:
//   the avenue (north) → the market (east) → over the rooftops (north) → along a fallen tower (west) → the
//   underpass (north) → Meridian Plaza (a stand-up fight; the cut waits for it) → the last avenue, flat out →
//   Grid Square.
// Built along its line: each leg's a frame (u: to your right, w: on ahead), each section of it a cull group of a
// dozen metres with the buildings either side. The buildings are plain unseen boxes here: src/render/cutcity.ts
// draws them, and the rest of the city round them, and lets them fall.
// There's no shield yet, so health is the thing to spend: a set number of capsules, the big ones a little out of
// the way (with the cut coming), vending machines worth shooting open, and a full patch-up at the plaza.
import type { Box, Vec3 } from '../game/collision';
import type { EnemyKind, EnemySpawn } from '../game/enemies';
import { GROWN } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, PickupSpawn, Placed, Trigger } from '../game/level';
import type { SliceSpec } from '../game/slices';
import { type SweepSection, type SweepSpec, along } from '../game/sweep';
import { SQUARE, SQUARE_GROUPS } from '../game/edge';
import { SEAL } from '../game/turn';

/** Half the street's width; how deep the buildings along it are; how far down everything goes. */
export const STREET = 7;
const DEEP = 12;
const DOWN = -26;
/** The vending machines' groups start with this: shot open, one drops a capsule. */
export const VEND = 'vend';
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

const blocks: Block[] = [];
const enemies: EnemySpawn[] = [];
const pickups: PickupSpawn[] = [];
const checkpoints: Checkpoint[] = [];
const triggers: Trigger[] = [];
const slices: SliceSpec[] = [];
const notes: Placed[] = [];
const sections: SweepSection[] = [];
const path: { x: number; z: number }[] = [];
let count = 0, vends = 0, looses = 0;

/** How high a kind's middle is over what it stands on (fliers: over the street). */
const STAND: Partial<Record<EnemyKind, number>> = { drone: 3, hopper: 0.55, rammer: 0.55 * GROWN, mine: 1.4, sentry: 0.7, splitter: 0.8, bomber: 6, warden: 0.8 };

type Dir = 'n' | 'e' | 'w';
const FWD: Record<Dir, { x: number; z: number }> = { n: { x: 0, z: -1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } };
const YAW: Record<Dir, number> = { n: 0, e: -Math.PI / 2, w: Math.PI / 2 };

/** One section, as it's being built: u across (+ right), w on ahead (0 at its start), y as it is. */
class Piece {
  readonly group = `c${count++}`;
  readonly groups = [this.group];
  constructor(private readonly o: { x: number; z: number }, readonly dir: Dir, readonly len: number) {}

  at(u: number, y: number, w: number): Vec3 {
    const f = FWD[this.dir];
    return v(this.o.x + f.x * w - f.z * u, y, this.o.z + f.z * w + f.x * u);
  }
  span(u0: number, u1: number, w0: number, w1: number, y0: number, y1: number): Box {
    const a = this.at(u0, y0, w0), b = this.at(u1, y1, w1);
    return { min: v(Math.min(a.x, b.x), y0, Math.min(a.z, b.z)), max: v(Math.max(a.x, b.x), y1, Math.max(a.z, b.z)) };
  }
  box(kind: BlockKind, u0: number, u1: number, w0: number, w1: number, y0: number, y1: number, more: Partial<Block> = {}): this {
    blocks.push({ kind, ...this.span(u0, u1, w0, w1, y0, y1), group: this.group, ...more });
    return this;
  }
  /** Road (and its pavements), at y. */
  road(w0 = 0, w1 = this.len, y = 0, half = STREET): this {
    this.box('floor', -half + 2, half - 2, w0, w1, y - 1.2, y, { look: 'asphalt' });
    for (const s of [-1, 1]) this.box('floor', s * half, s * (half - 2), w0, w1, y - 1.2, y + 0.15, { look: 'paving' });
    return this;
  }
  /** A roof (or any slab of floor), with its building going all the way down under it. */
  roof(u0: number, u1: number, w0: number, w1: number, y: number): this {
    this.box('floor', u0, u1, w0, w1, y - 0.6, y, { look: 'concrete' });
    return this.building(u0, u1, w0, w1, y - 0.6);
  }
  building(u0: number, u1: number, w0: number, w1: number, top: number, bottom = DOWN): this {
    return this.box('wall', u0, u1, w0, w1, bottom, top, { unseen: true });
  }
  /** Buildings down both sides (heights left, right; 0: none that side). */
  sides(left: number, right: number, half = STREET, w0 = 0, w1 = this.len): this {
    if (left) this.building(-half - DEEP, -half, w0, w1, left);
    if (right) this.building(half, half + DEEP, w0, w1, right);
    return this;
  }
  car(u: number, w: number, long = true, y = 0): this {
    const a = long ? 0.95 : 2.1, b = long ? 2.1 : 0.95;
    return this.box('block', u - a, u + a, w - b, w + b, y, y + 1.3, { unseen: true, look: 'boxcar' });
  }
  /** A loose slab: a piece of its own (it goes a moment after you're on it). */
  loose(u0: number, u1: number, w0: number, w1: number, y: number, thick = 0.5): this {
    const group = `${this.group}L${looses++}`;
    this.groups.push(group);
    return this.box('platform', u0, u1, w0, w1, y - thick, y, { group, loose: true, look: 'hazard' });
  }
  vend(u: number, w: number, y = 0): this {
    const group = `${VEND}${vends++}`;
    this.groups.push(group);
    return this.box('block', u - 0.5, u + 0.5, w - 0.5, w + 0.5, y, y + 1.9, { group, breakable: 1.5, unseen: true });
  }
  foe(kind: EnemyKind, u: number, w: number, y = 0): this {
    enemies.push({ kind, pos: this.at(u, y + (STAND[kind] ?? 1), w) });
    return this;
  }
  health(u: number, w: number, y = 0, big = false): this {
    pickups.push({ pos: this.at(u, y + 0.75, w), big });
    return this;
  }
  /** A cut of EDGE's across the way at w. */
  wall(w: number, every: number, phase: number, y = 0, half = STREET): this {
    slices.push({ kind: 'wall', a: this.at(-half, y, w), b: this.at(half, y, w), every, phase, group: this.group });
    return this;
  }
  /** One that comes down the way at you, from w back `run` metres. */
  runner(kind: 'low' | 'high', w: number, run: number, every: number, phase: number, y = 0, half = STREET): this {
    const f = FWD[this.dir];
    slices.push({ kind, a: this.at(-half, y, w), b: this.at(half, y, w), every, phase, run: { x: -f.x * run, z: -f.z * run }, group: this.group });
    return this;
  }
  say(id: string, w0 = 0, w1 = 3, y = 0, half = STREET): this {
    triggers.push({ id, areas: [this.span(-half, half, w0, w1, y - 3, y + 9)] });
    return this;
  }
  checkpoint(w: number, y: number, dir: Dir = this.dir, half = STREET): this {
    checkpoints.push({ area: this.span(-half, half, w - 3, w + 3, y - 1, y + 3), spawn: this.at(0, y, w), yaw: YAW[dir] });
    return this;
  }
  end(u: number, w: number): { x: number; z: number } {
    const p = this.at(u, 0, w);
    return { x: p.x, z: p.z };
  }
}

/** A straight stretch of the way. */
class Leg {
  w = 0;
  constructor(readonly from: { x: number; z: number }, readonly dir: Dir, private s: number) {}
  get here(): { x: number; z: number } {
    const f = FWD[this.dir];
    return { x: this.from.x + f.x * this.w, z: this.from.z + f.z * this.w };
  }
  add(len: number, build: (p: Piece) => void): this {
    const p = new Piece(this.here, this.dir, len);
    build(p);
    sections.push({ groups: p.groups, s0: this.s, s1: this.s + len });
    this.w += len;
    this.s += len;
    return this;
  }
  /** The corner at its end: a square of the way, and the next leg off it. (`w`: the corner square's side.) */
  corner(next: Dir, build: (p: Piece) => void): Leg {
    const side = STREET * 2;
    this.add(side, build);
    const f = FWD[this.dir], g = FWD[next];
    const mid = { x: this.here.x - f.x * STREET, z: this.here.z - f.z * STREET };
    path.push(mid);
    return new Leg({ x: mid.x + g.x * STREET, z: mid.z + g.z * STREET }, next, this.s);
  }
  get at(): number {
    return this.s;
  }
}

// --- The avenue: the evening rush, stopped where it stood ---
path.push({ x: 0, z: 8 });
const market = new Leg({ x: 0, z: 8 }, 'n', 0)
  .add(14, (p) => p.road().sides(26, 34).building(-19, 19, -12, 0, 30).car(-3.6, 9).car(3.4, 12))
  .add(12, (p) => p.road().sides(38, 22).car(3.4, 4).car(-3.4, 9).foe('hopper', -1, 6).foe('hopper', 2, 10).foe('drone', 4, 11, 1))
  // A bus slewed across: over it, or round its tail
  .add(12, (p) => p.road().sides(30, 30).box('block', -7, 3, 5, 8, 0, 2.7, { look: 'plate' }).foe('drone', 0, 10.5, 1).foe('hopper', 4.5, 10).vend(-6, 10.5, 0.15))
  // The first of the road already gone
  .add(12, (p) => p.road(0, 3).road(7, 12).sides(24, 40).say('gap', 0, 3).foe('drone', 0, 9).car(3.6, 9.6).checkpoint(10, 0))
  .add(12, (p) => p.road().sides(44, 28).box('block', 1.6, 4.4, 2, 8, 0, 2.4, { look: 'boxcar' }).health(3, 5, 2.4).foe('hopper', -3, 6).foe('hopper', -1, 10).foe('drone', 3, 11, 1))
  // The first cut across the way
  .add(12, (p) => p.road().sides(32, 32).say('slices', 0, 3).wall(6.5, 2.8, 0).car(-4, 2.5).vend(6, 10, 0.15))
  .corner('e', (p) => p.road().building(-19, 7, 14, 26, 46).building(-19, -7, 0, 14, 36).checkpoint(8, 0, 'e').say('market', 0, 14));

// --- The market: stalls, a shop with its shutter up, and cuts to cross ---
const roofs = market
  .add(14, (p) => p.road().sides(28, 20).box('block', -4, -1, 4, 5.2, 0, 1.1, { look: 'wood' }).box('block', 1.5, 4.5, 8, 9.2, 0, 1.1, { look: 'wood' }).foe('sentry', 0, 12.5).foe('hopper', 4, 5).foe('hopper', -3, 10).foe('drone', -4, 13, 1))
  .add(12, (p) => p.road().sides(34, 26).wall(2.5, 2.6, 0).wall(6, 2.6, 0.85).wall(9.5, 2.6, 1.7).foe('sentry', 3, 11.4))
  // The road's in pieces, held up by nothing: keep moving
  .add(14, (p) => {
    p.road(0, 2).road(12.5, 14).sides(22, 36).say('loose', 0, 2);
    for (const [u, w] of [[-3.2, 2.5], [0.6, 2.5], [-1.4, 5.9], [2.4, 5.9], [-3.2, 9.2], [0.6, 9.2]]) p.loose(u, u + 3.3, w, w + 2.8, 0);
    p.loose(4.4, 6.6, 9.2, 11.8, 0.8).health(5.5, 10.5, 0.8).foe('drone', 0, 13, 1).foe('drone', -4, 13.5);
  })
  // A shop, its shutter up: a big capsule at the back, if you've time (and it's mined)
  .add(14, (p) => p.road().sides(30, 0).building(7, 19, 0, 3, 24).building(7, 19, 10, 14, 24).building(14, 19, 3, 10, 24).building(7, 14, 3, 10, 24, 3.6)
    .box('floor', 7, 14, 3, 10, -1.2, 0.15, { look: 'wood' }).box('block', 8, 9, 5.2, 7.6, 0.15, 1.25, { look: 'wood' }).health(12.6, 6.5, 0.15, true).foe('mine', 11, 4.4).foe('mine', 11, 8.6).foe('rammer', -2, 11).foe('warden', 2, 13).say('shop', 0, 3))
  // He's got the range: blades down the whole street, low and high by turns
  .add(14, (p) => p.road().sides(40, 30).say('runners', 0, 3).runner('low', 14, 26, 5.2, 0).runner('high', 14, 26, 5.2, 2.6).car(-4.4, 5).foe('drone', 3, 12, 1.4).foe('drone', -3, 13, 0.6).vend(6, 3, 0.15))
  .corner('n', (p) => p.road().building(-7, 7, 14, 26, 40).building(7, 19, 0, 26, 32).checkpoint(8, 0, 'n').say('climb', 2, 14).health(5, 11, 0.15));

// --- Over the rooftops: the street's gone from here, so up the scaffold and over ---
const HIGH = 6;
const tower = roofs
  .add(12, (p) => p.road().sides(30, 36).box('platform', 0.8, 5.2, 2.5, 6, 1, 1.4, { look: 'planks' }).box('platform', -5.2, -0.8, 4, 8, 2.8, 3.2, { look: 'planks' })
    .box('block', 0.4, 5.4, 7, 12, 0, 4.9, { look: 'girder' }).foe('drone', -3, 10.5, 4))
  .add(14, (p) => p.roof(-6, 6, 0, 14, HIGH).sides(26, 40, 12).box('block', -4, -1, 4, 6.5, HIGH, HIGH + 1.4, { look: 'plate' }).box('block', 2, 4.5, 8, 10.5, HIGH, HIGH + 1.4, { look: 'plate' }).foe('drone', -2, 11, HIGH).foe('drone', 3, 13, HIGH + 1).foe('hopper', 0, 8, HIGH).say('roofs', 0, 3, HIGH))
  .add(14, (p) => p.roof(-6, 6, 4, 14, HIGH + 0.8).sides(34, 28, 12).foe('hopper', -2, 9, HIGH + 0.8).foe('hopper', 3, 12, HIGH + 0.8).foe('bomber', 0, 12, HIGH + 0.8).vend(-5, 12.8, HIGH + 0.8))
  // A lower roof; a water tank on it is the way up to the ledge on the right, and what's on that
  .add(14, (p) => p.roof(-5, 5, 5, 14, HIGH - 1).sides(24, 0, 12).building(12, 24, 0, 14, 38).roof(7.2, 11.5, 7, 13, HIGH + 3).box('block', 2.4, 4.8, 8.6, 11, HIGH - 1, HIGH + 1, { look: 'rust' }).health(9.6, 10, HIGH + 3, true).foe('bomber', 0, 10, HIGH - 1).say('ledge', 4, 7, HIGH))
  // A tower he's cut to ribbons, its floors coming away as you climb them
  .add(16, (p) => {
    p.sides(36, 30, 11).building(-3, 3, 5, 14, HIGH - 0.6);
    p.loose(-2.6, 2.6, 1.4, 4.6, HIGH - 0.4).loose(0.8, 4.6, 5, 8, HIGH + 0.6).loose(-4, -0.2, 8.2, 11.2, HIGH + 1.4).loose(-1.6, 2.2, 11.8, 15.2, HIGH + 2).foe('drone', 0, 14.5, HIGH + 2);
  })
  .add(14, (p) => p.roof(-6, 6, 0, 14, HIGH + 1.6).sides(28, 44, 12).wall(5, 2.6, 0, HIGH + 1.6, 6).wall(9.5, 2.6, 1.3, HIGH + 1.6, 6).foe('sentry', 0, 12.6, HIGH + 1.6).foe('sentry', 4, 12.6, HIGH + 1.6).health(-5, 7.2, HIGH + 1.6))
  .corner('w', (p) => p.roof(-7, 7, 4.5, 14, HIGH + 1.6).building(-7, 19, 14, 26, 34).building(7, 19, 0, 14, 40).checkpoint(9.5, HIGH + 1.6, 'w').vend(5, 12.8, HIGH + 1.6));

// --- The fallen tower: forty floors of it, lying across the gap. You run along its side, over its windows ---
const TOWER = HIGH + 1.6;
const FACE = 4.5;
const under = tower
  .add(14, (p) => p.box('floor', -FACE, FACE, 0, 14, TOWER - 7, TOWER, { look: 'plate' }).say('tower', 0, 3, TOWER).foe('drone', -2, 9, TOWER).foe('drone', 2, 13, TOWER).foe('hopper', 0, 11, TOWER))
  // Its windows: they'll take your weight, once
  .add(15, (p) => {
    for (const w of [0, 4.6, 9.2, 13.8]) p.box('floor', -FACE, FACE, w, Math.min(15, w + 1.4), TOWER - 7, TOWER, { look: 'plate' });
    for (const w of [1.4, 6, 10.6]) for (const u of [-FACE, 0.05]) p.loose(u, u + FACE - 0.05, w, w + 3.2, TOWER, 0.25);
    p.foe('drone', 0, 13, TOWER + 0.6).say('glass', 0, 1.4, TOWER);
  })
  .add(14, (p) => p.box('floor', -FACE, FACE, 0, 14, TOWER - 7, TOWER, { look: 'plate' }).runner('high', 14, 24, 4.4, 0, TOWER, FACE).runner('low', 14, 24, 4.4, 2.2, TOWER, FACE).health(3.6, 6, TOWER))
  // Snapped in half: down to the rest of it; a ledge below, off to the side
  .add(14, (p) => p.box('floor', -FACE, FACE, 5, 14, TOWER - 10, TOWER - 2.4, { look: 'plate' }).box('floor', 6.4, 9.4, 6, 10, TOWER - 5, TOWER - 4, { look: 'concrete' }).box('platform', 5, 6.6, 10.5, 12.5, TOWER - 4, TOWER - 3.4, { look: 'girder' })
    .health(8, 8, TOWER - 4, true).foe('hopper', -2, 9, TOWER - 2.4).foe('hopper', 2, 12, TOWER - 2.4))
  .add(12, (p) => p.box('floor', -FACE, FACE, 0, 12, TOWER - 10, TOWER - 2.4, { look: 'plate' }).wall(3, 2.6, 0, TOWER - 2.4, FACE).wall(6, 2.6, 0.7, TOWER - 2.4, FACE).wall(9, 2.6, 1.4, TOWER - 2.4, FACE).foe('mine', 2, 11, TOWER - 2.4))
  .corner('n', (p) => p.roof(-7, 7, 0, 14, TOWER - 2.4).building(-7, 7, 14, 26, 30).building(-19, -7, -4, 26, 36).checkpoint(8, TOWER - 2.4, 'n').say('under', 2, 14, TOWER - 2.4).vend(-5.5, 12, TOWER - 2.4));

// --- The underpass: down out of the sun, a line of stopped trains, and nowhere to jump to ---
const SUB = -4, LID = 1.6;
const lid = (p: Piece, w0 = 0, w1 = p.len) => p.box('wall', -6, 6, w0, w1, LID, LID + 1.4, { look: 'concrete' }).building(-7, 7, w0, w1, 27, LID + 1.4).box('wall', -7, -6, w0, w1, SUB - 1.2, LID + 1.4, { look: 'concrete' }).box('wall', 6, 7, w0, w1, SUB - 1.2, LID + 1.4, { look: 'concrete' });
/** A beam down across the way: room to slide under it, and no more. */
const slide = (p: Piece, w: number, y = SUB) => p.box('block', -6, 6, w, w + 1.6, y + 1, LID, { look: 'hazard' });
const plaza = under
  .add(16, (p) => {
    const top = TOWER - 2.4, n = Math.ceil((top - SUB) / 0.4), run = 14 / n;
    for (let i = 0; i < n; i++) p.box('floor', -6, 6, i * run, i === n - 1 ? 16 : (i + 1) * run, SUB - 1.2, top - ((top - SUB) * (i + 1)) / n, { look: 'concrete' });
    p.building(-19, -6, 0, 16, 26).building(6, 19, 0, 16, 32).foe('hopper', 2, 14.6, SUB);
  })
  .add(14, (p) => { p.box('floor', -6, 6, 0, 14, SUB - 1.2, SUB, { look: 'gravel' }).say('dark', 0, 3, SUB).foe('splitter', 0, 6, SUB).foe('hopper', 3, 8.4, SUB).health(-5, 5, SUB); slide(lid(p), 10); })
  // Trains, stopped in the dark
  .add(16, (p) => lid(p).box('floor', -6, 6, 0, 16, SUB - 1.2, SUB, { look: 'gravel' }).box('block', -1.6, 1.4, 1, 14, SUB, SUB + 2.9, { look: 'boxcar' }).foe('mine', -4, 6, SUB).foe('mine', -4, 11, SUB).foe('hopper', 4, 8, SUB).foe('hopper', 3.6, 13, SUB).vend(5.4, 3, SUB))
  .add(14, (p) => { slide(lid(p).box('floor', -6, 6, 0, 8, SUB - 1.2, SUB, { look: 'gravel' }).box('floor', -6, 6, 11.5, 14, SUB - 1.2, SUB, { look: 'gravel' }), 1.4); p.wall(5.4, 2.4, 0, SUB, 6).foe('drone', 0, 13, SUB - 0.6).foe('sentry', 3, 13, SUB); })
  .add(14, (p) => {
    for (let i = 0; i < 10; i++) p.box('floor', -6, 6, i, i === 9 ? 14 : i + 1, SUB - 1.2, SUB + ((i + 1) * -SUB) / 10, { look: 'concrete' });
    p.building(-19, -6, 0, 14, 30).building(6, 19, 0, 14, 24).foe('rammer', 0, 12).foe('hopper', 3, 12.6).checkpoint(11.5, 0, 'n', 6).say('plaza', 10, 14);
  });

// --- Meridian Plaza: open ground, and CULL's garrison on it. The cut waits here till it's done ---
export const PLAZA_HOLD = plaza.at;
const PLAZA_R = 13;
const last = plaza
  .add(PLAZA_R * 2, (p) => {
    p.box('floor', -PLAZA_R, PLAZA_R, 0, PLAZA_R * 2, -1.2, 0, { look: 'paving' });
    p.sides(34, 28, PLAZA_R).building(-19, -6, -0.5, 0, 24);
    p.building(-PLAZA_R - DEEP, -STREET, PLAZA_R * 2, PLAZA_R * 2 + 1, 24).building(STREET, PLAZA_R + DEEP, PLAZA_R * 2, PLAZA_R * 2 + 1, 24);
    for (const [u, w] of [[-7, 7], [7, 7], [-7, 19], [7, 19]]) p.box('block', u - 1.2, u + 1.2, w - 1.2, w + 1.2, 0, 1, { look: 'marble' });
  });
const plazaMid = { x: last.here.x, z: last.here.z + PLAZA_R };

// --- The last avenue: he's stopped waiting. Nothing to fight but the clock ---
export const RUSH = last.at;
last
  .add(12, (p) => p.road(1).sides(36, 42, STREET, 1).say('rush', 1, 4).checkpoint(4.5, 0))
  .add(12, (p) => p.road(0, 2).road(6.5, 12).sides(30, 26).car(-3.4, 9))
  .add(12, (p) => p.road().sides(44, 34).wall(3, 2.4, 0).wall(8, 2.4, 1.2).foe('drone', 2, 11.5).health(-6, 5.5, 0.15))
  .add(14, (p) => {
    p.sides(26, 38);
    for (const [u, w] of [[-1.7, 0.4], [-4.6, 3.8], [1, 3.8], [-1.7, 7.2], [-4.6, 10.6], [1, 10.6]]) p.loose(u, u + 3.6, w, w + 3, 0);
    p.foe('drone', 0, 13, 1).foe('drone', 3, 13.5);
  })
  .add(14, (p) => p.road().sides(34, 30).runner('low', 14, 28, 4.2, 0).runner('high', 14, 28, 4.2, 2.1).box('block', -2, 7, 6, 8.6, 0, 2.2, { look: 'plate' }))
  .add(12, (p) => p.road(5.2, 12).sides(40, 36).foe('drone', 2, 10, 1).health(5.8, 10, 0.15))
  .add(12, (p) => p.road().sides(28, 46).wall(2.5, 2.4, 0).wall(5.8, 2.4, 0.8).wall(9.1, 2.4, 1.6));
/** Where the cut stops for good: the square's his. */
export const SQUARE_HOLD = last.at;
const gate = new Piece(last.here, 'n', 10);
gate.road().sides(40, 40).checkpoint(4, 0).say('square', 0, 6).health(-4.5, 7, 0, true).health(4.5, 7, 0).vend(6, 2, 0.15);
path.push({ x: last.here.x, z: last.here.z - 10 - SQUARE.half * 2 });

// --- Grid Square: where the city's power comes in ---
export const SQUARE_AT = v(last.here.x, 0, last.here.z - 10 - SQUARE.half);
{
  const { half, rim, gap } = SQUARE, c = SQUARE_AT;
  const b = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, group: string | undefined, more: Partial<Block> = {}, kind: BlockKind = 'floor') =>
    blocks.push({ kind, min: v(c.x + x0, y0, c.z + z0), max: v(c.x + x1, y1, c.z + z1), ...(group ? { group } : {}), look: 'marble', ...more });
  // Four islands that stay; the cross between them and the rim round them, that don't
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b(Math.min(sx * gap, sx * rim), Math.max(sx * gap, sx * rim), Math.min(sz * gap, sz * rim), Math.max(sz * gap, sz * rim), -3, 0, undefined);
    const p = SQUARE.pylon;
    b(sx * p - 0.7, sx * p + 0.7, sz * p - 0.7, sz * p + 0.7, 0, 4, undefined, { unseen: true, look: undefined }, 'block');
  }
  const { cross, rim: edge, city } = SQUARE_GROUPS;
  b(-gap, gap, -rim, rim, -1.2, 0, cross, { look: 'paving' });
  b(-rim, -gap, -gap, gap, -1.2, 0, cross, { look: 'paving' });
  b(gap, rim, -gap, gap, -1.2, 0, cross, { look: 'paving' });
  b(-half, half, -half, -rim, -1.2, 0, edge, { look: 'paving' });
  b(-half, half, rim, half, -1.2, 0, edge, { look: 'paving' });
  b(-half, -rim, -rim, rim, -1.2, 0, edge, { look: 'paving' });
  b(rim, half, -rim, rim, -1.2, 0, edge, { look: 'paving' });
  // The city round it, right up to it: he'll have that too
  const wall = (x0: number, x1: number, z0: number, z1: number, top: number) => b(x0, x1, z0, z1, DOWN, top, city, { unseen: true, look: undefined }, 'wall');
  const h = half;
  wall(-h, -4, -h - 13, -h, 34);
  wall(-4, 4, -h - 13, -h, SQUARE.perch - 5);
  // (The top of the one he starts on: a piece of its own, sliced off behind him)
  b(-4, 4, -h - 13, -h, SQUARE.perch - 5, SQUARE.perch, SQUARE_GROUPS.roof, { unseen: true, look: undefined }, 'wall');
  wall(4, h, -h - 13, -h, 42);
  for (const [i, top] of [38, 26, 44].entries()) {
    const z0 = -h + (i * h * 2) / 3, z1 = z0 + (h * 2) / 3;
    wall(-h - 13, -h, z0, z1, top);
    wall(h, h + 13, z0, z1, 70 - top);
  }
  wall(-h - 13, -STREET, h, h + 10, 30);
  wall(STREET, h + 13, h, h + 10, 36);
  // The way in, shut behind you
  b(-STREET, STREET, h, h + 0.6, -1, 9, SEAL, { unseen: true, look: undefined }, 'wall');
}

const SWEEP_PLAN: SweepSpec = { path, sections, rush: RUSH, holds: [{ s: PLAZA_HOLD - 1, until: 'mini' }, { s: SQUARE_HOLD - 1, until: 'never' }] };
/** Where a point is along the way (m from the start). */
export const wayS = (p: { x: number; z: number }): number => along(SWEEP_PLAN, p);
/** The corners, sections and length of it, for the tests and the drawing. */
export const WAY = SWEEP_PLAN;
export const PLAZA = v(plazaMid.x, 0, plazaMid.z);

notes.push({ id: 'edges', pos: v(SQUARE_AT.x - 5.6, 1, SQUARE_AT.z + SQUARE.half + 8.5), yaw: 0 });

export const MISSION2: Level = {
  name: 'CUTTING EDGE',
  theme: {
    skyTop: '#2a1a4a',
    skyHorizon: '#ff8a5a',
    fog: '#c8604e',
    fogNear: 46,
    fogFar: 210,
    floor: '#6a6470',
    wall: '#8a6a6e',
    platform: '#d8a040',
    block: '#8c5a50',
    water: '#2aa8c0',
    sun: { colour: '#ffb072', intensity: 2.8, from: [9, 27, 25] },
    ambient: { sky: '#ffd0c4', ground: '#8a5a78', intensity: 2.3 },
  },
  blocks,
  spawn: v(0, 0, 3),
  spawnYaw: 0,
  killY: -15,
  checkpoints,
  enemies,
  pickups,
  doors: [],
  water: [],
  goal: null,
  boss: {
    kind: 'edge',
    pos: v(SQUARE_AT.x, 0, SQUARE_AT.z - 3.5),
    arena: [],
    square: SQUARE_AT,
    perches: [v(SQUARE_AT.x, SQUARE.perch, SQUARE_AT.z - SQUARE.half - 1.6)],
    stand: v(SQUARE_AT.x, 0, SQUARE_AT.z + SQUARE.half - 6),
  },
  triggers,
  notes,
  slices,
  sweep: SWEEP_PLAN,
  // The city's drawn by src/render/cutcity.ts
  scenery: { seed: 23, wallsFrom: 999, skyline: false, mesas: false, birds: 14, dust: '#ffc8a0' },
};
