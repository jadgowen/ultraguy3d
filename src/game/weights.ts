// NORMAL's weights (Mission 6): great iron cubes that lie loose. Down pulls them the way it pulls you, so when a room
// turns, they fall along whatever's down now, right across it. What they land on:
//  - a plate, on any face of a room: it goes down, and stays down, and its gate opens (once every plate on it's down);
//  - armoured glass: nothing you've got will break it, but a weight coming down on it goes straight through;
//  - you: it hurts. A machine: that's the end of it. NORMAL: src/game/normal.ts.
// Some are held up by clamps till you come by (a warning, then it's let go): a square on the floor says where.
// Pure logic: src/game/sim.ts steps them, src/render/weights.ts draws them.
import { type Box, type Vec3, boxesOverlap } from './collision';
import type { Block } from './level';
import { type Turn, quarterBox, quarterDir, quarterPoint } from './turn';

export const WEIGHT = {
  gravity: 30,
  maxFall: 34,
  /** Coming down at least this fast, it goes through glass, keeping this much of its speed. */
  smash: 5,
  keeps: 0.75,
  /** What one coming down on you does. */
  damage: 6,
  /** A clamp's warning, before it lets go. */
  warn: 0.9,
};

export interface WeightSpec {
  /** Its middle, and half its side. */
  at: Vec3;
  half: number;
  /** The turning room it's in (it goes round with it). */
  room?: string;
  /** Held in a clamp till you're in here (in the world, whichever way its room's turned by then), then this long. */
  clamp?: { when: Box; warn?: number };
  /** Out in the open: once this trigger's fired, it and what it broke stay as they are. */
  until?: string;
}

/** A plate: a weight coming to rest on it opens `gate` (a group), if that's all of the gate's plates down. */
export interface WeightPlate {
  room: string;
  box: Box;
  /** Out of the face it's on. */
  normal: Vec3;
  gate: string;
}

/** A room NORMAL tips over with you in it: `turn`, once you're in `when`, `delay` after (its `shut` group shuts then). */
export interface TipSpec {
  room: string;
  when: Box;
  turn: Turn;
  delay: number;
  shut?: string;
}

export interface Weight {
  spec: WeightSpec;
  pos: Vec3;
  half: number;
  state: 'held' | 'warn' | 'fall' | 'rest' | 'gone';
  /** Its fall, m/s (down). */
  speed: number;
  t: number;
  /** Its box, moved in place (it's solid at rest). */
  box: Block;
  /** Already come down on you, this fall. */
  hit: boolean;
  /** Glass it's been through (to put back). */
  broke: string[];
  /** Counts its landings (for the drawing). */
  thuds: number;
}
export interface PlateState { spec: WeightPlate; box: Box; normal: Vec3; down: boolean }

const place = (w: Weight) => {
  const { box: b, pos: p, half: h } = w;
  b.min = { x: p.x - h, y: p.y - h, z: p.z - h };
  b.max = { x: p.x + h, y: p.y + h, z: p.z + h };
};

export function createWeight(spec: WeightSpec): Weight {
  const w: Weight = { spec, pos: { ...spec.at }, half: spec.half, state: spec.clamp ? 'held' : 'rest', speed: 0, t: 0, box: { kind: 'block', min: { ...spec.at }, max: { ...spec.at } }, hit: false, broke: [], thuds: 0 };
  place(w);
  return w;
}
export function resetWeight(w: Weight): void {
  Object.assign(w, createWeight(w.spec), { box: w.box });
  place(w);
}
export const createPlate = (spec: WeightPlate): PlateState => ({ spec, box: spec.box, normal: spec.normal, down: false });

/** Its room's turned: round it goes, and it falls (unless a clamp has it). */
export function turnWeight(w: Weight, centre: Vec3, t: Turn): void {
  if (w.state === 'gone') return;
  w.pos = quarterPoint(w.pos, centre, t.axis, t.dir);
  place(w);
  if (w.state !== 'rest' && w.state !== 'fall') return;
  drop(w);
}
export function turnPlate(p: PlateState, centre: Vec3, t: Turn): void {
  p.box = quarterBox(p.box, centre, t.axis, t.dir);
  p.normal = quarterDir(p.normal, t.axis, t.dir);
}
export function drop(w: Weight): void {
  w.state = 'fall';
  w.speed = 0;
  w.hit = false;
}

export const weightSolid = (w: Weight) => w.state === 'rest' || w.state === 'held' || w.state === 'warn';
const under = (w: Weight, b: Box, e = 0.02) => w.pos.x + w.half - e > b.min.x && w.pos.x - w.half + e < b.max.x && w.pos.z + w.half - e > b.min.z && w.pos.z - w.half + e < b.max.z;

/** Where it'll come down (its underside), and past what glass: null, off the bottom of the world. */
export function landing(w: Weight, solids: readonly Block[]): number | null {
  const foot = w.pos.y - w.half;
  let y = -Infinity;
  for (const b of solids) if (b !== w.box && !b.glass && under(w, b) && b.max.y <= foot + 0.3) y = Math.max(y, b.max.y);
  return y === -Infinity ? null : y;
}

export interface WeightOut { let: boolean; smashed: Block[]; landed: number }

/** A step. `feet`: where you are. `solids`: everything it can land on (other weights at rest too). */
export function stepWeight(w: Weight, dt: number, feet: Vec3, solids: readonly Block[], killY: number): WeightOut {
  const out: WeightOut = { let: false, smashed: [], landed: 0 };
  if (w.state === 'held') {
    const k = w.spec.clamp!.when;
    if (feet.x > k.min.x && feet.x < k.max.x && feet.y >= k.min.y && feet.y < k.max.y && feet.z > k.min.z && feet.z < k.max.z) { w.state = 'warn'; w.t = 0; }
    return out;
  }
  if (w.state === 'warn') {
    w.t += dt;
    if (w.t >= (w.spec.clamp!.warn ?? WEIGHT.warn)) { drop(w); out.let = true; }
    return out;
  }
  if (w.state !== 'fall') return out;
  w.speed = Math.min(WEIGHT.maxFall, w.speed + WEIGHT.gravity * dt);
  const was = w.pos.y - w.half, to = was - w.speed * dt;
  let floor = -Infinity;
  const glass: Block[] = [];
  for (const b of solids) {
    if (b === w.box || !under(w, b) || b.max.y > was + 0.3 || b.max.y < to || (b.glass && w.broke.includes(b.group!))) continue;
    if (b.glass && b.group && w.speed >= WEIGHT.smash) glass.push(b);
    else floor = Math.max(floor, b.max.y);
  }
  out.smashed = glass.filter((b) => b.max.y > floor);
  for (const b of out.smashed) w.broke.push(b.group!);
  if (floor > -Infinity) {
    w.pos.y = floor + w.half;
    out.landed = w.speed;
    w.state = 'rest';
    w.thuds++;
    w.speed = 0;
  } else {
    w.pos.y = to + w.half;
    if (out.smashed.length) w.speed *= WEIGHT.keeps;
    if (w.pos.y < killY) w.state = 'gone';
  }
  place(w);
  return out;
}

/** Is it down on this plate? */
export const onPlate = (w: Weight, p: PlateState) => w.state === 'rest' && boxesOverlap({ min: { x: w.box.min.x - 0.05, y: w.box.min.y - 0.05, z: w.box.min.z - 0.05 }, max: { x: w.box.max.x + 0.05, y: w.box.max.y + 0.05, z: w.box.max.z + 0.05 } }, p.box);
