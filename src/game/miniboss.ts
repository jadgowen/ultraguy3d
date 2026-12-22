// Minibosses (round 171): on each stage with machines, between you and its boss, a fight of its own. Walk into
// its ground and a force field rings it (you can't leave, they can't follow you out); its waves warp in one after
// another (the last of them its heavies, or a swarm); clear them all and the field drops: your life back, bolts.
// Fall (or go down) and it's all as it was: the field down, the machines gone, ready for you to walk back in.
// Pure logic: src/game/sim.ts runs it (Sim.stepMini), src/render/miniboss.ts draws the field.
import { type Box, type Vec3, v3 } from './collision';
import { type EnemyKind, type EnemySpawn, BOMBER, GROWN, BURROWER, HEAVY, HOPPER, RAMMER, SPLITTER, WARDEN } from './enemies';
import { KIN_WALKS } from './kin';

export interface MinibossSpec {
  /** What it's called (on screen when it starts). */
  name: string;
  /** The middle of its ground, on the floor. */
  at: Vec3;
  /** How far the field is from the middle. */
  radius: number;
  /** Its waves, in order: each warps in when the last is all down. */
  waves: EnemyKind[][];
  /** Somewhere else that starts it (a doorway you might otherwise slip past it to). */
  also?: Box;
  /** Its ground's a rectangle instead of a circle (x and z bounds), e.g. a corridor wall to wall. */
  box?: { x0: number; x1: number; z0: number; z1: number };
  /** A wall machine across one end (round 173): what you fight, instead of (or as well as) waves. */
  wall?: WallSpec;
  /** Each time one of the wall's eyes goes, these warp in. */
  adds?: EnemyKind[];
}

/**
 * A wall machine: a slab of armour across the field (along x, at `z`; its face toward the field is `face`: +1, the
 * field's at greater z). Its eyes (`x` along it, `up` off the floor) open one at a time, in turn: open, an eye can
 * be shot (shut, it shrugs it off), fires at you, and burns its lane (the strip of floor in front of it, the field's
 * width split one lane per eye) from the floor up. All its eyes out, it comes down; the way on is open.
 */
export interface WallSpec {
  z: number;
  x0: number;
  x1: number;
  height: number;
  thick: number;
  face: 1 | -1;
  eyes: { x: number; up: number }[];
}

export const WALL = {
  /** An eye opening: its lane flickers (a warning); it can be shot already. */
  warn: 0.9,
  /** Open: its lane burns, it fires. (Its last eye, longer.) */
  open: 3.4,
  last: 1.4,
  /** Shutting, and the beat before the next opens. */
  close: 0.45,
  gap: 0.5,
  /** Each eye out makes the rest this much quicker. */
  faster: 0.16,
  /** Its lanes: how high the burn reaches (a pillar's top's no way out), what it does. */
  laneHeight: 6,
  laneDamage: 3,
  /** Where an eye sits: this far out from the wall's face. */
  eyeOut: 0.7,
};

/** The wall's slab (a solid till it's beaten). */
export function wallBox(m: MinibossSpec): Box {
  const w = m.wall!;
  const back = w.z - w.face * w.thick;
  return { min: v3(w.x0, m.at.y - 1, Math.min(w.z, back)), max: v3(w.x1, m.at.y + w.height, Math.max(w.z, back)) };
}

/** The buttresses up its front: between its lanes, and at its ends. */
export function wallRibs(m: MinibossSpec): Box[] {
  const b = wallBox(m), f = m.wall!.face, front = f > 0 ? b.max.z : b.min.z;
  const xs = [b.min.x + 0.4, ...[...wallLanes(m)].sort((p, q) => p.min.x - q.min.x).slice(1).map((l) => l.min.x), b.max.x - 0.4];
  return xs.map((x) => ({ min: v3(x - 0.4, b.min.y, Math.min(front, front + f * 0.9)), max: v3(x + 0.4, b.max.y - 0.6, Math.max(front, front + f * 0.9)) }));
}

/** Its eyes, placed (machines of their own: 'eye'), facing the field. */
export function eyeSpawns(m: MinibossSpec): EnemySpawn[] {
  const w = m.wall;
  if (!w) return [];
  const look = w.face > 0 ? Math.PI : 0; // (yaw 0 faces -z)
  return w.eyes.map((e) => ({ kind: 'eye' as EnemyKind, pos: v3(e.x, m.at.y + e.up, w.z + w.face * WALL.eyeOut), look }));
}

/** Its lanes, one per eye (in the eyes' order): the strip of the field in front of each, floor up. */
export function wallLanes(m: MinibossSpec): Box[] {
  const w = m.wall!;
  const b = m.box ?? { x0: m.at.x - m.radius, x1: m.at.x + m.radius, z0: m.at.z - m.radius, z1: m.at.z + m.radius };
  const order = w.eyes.map((e, i) => ({ x: e.x, i })).sort((p, q) => p.x - q.x);
  const n = w.eyes.length, step = (b.x1 - b.x0) / n;
  const far = w.face > 0 ? b.z1 : b.z0;
  const out: Box[] = new Array(n);
  order.forEach((o, k) => {
    out[o.i] = { min: v3(b.x0 + k * step, m.at.y - 1, Math.min(w.z, far)), max: v3(b.x0 + (k + 1) * step, m.at.y + WALL.laneHeight, Math.max(w.z, far)) };
  });
  return out;
}

/** Is (x, z) within its ground (`pad` further out, or in if negative)? */
export function inField(m: MinibossSpec, x: number, z: number, pad = 0): boolean {
  const b = m.box;
  if (b) return x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad;
  return Math.hypot(x - m.at.x, z - m.at.z) < m.radius + pad;
}

export const MINI = {
  /** Within this much of its radius from the middle (and on its floor), it starts. */
  trigger: 0.8,
  /** Starting it, you're put at least this far inside the field (not in its posts). */
  inside: 1.2,
  /** The field: how tall, how thick its posts, how many to the metre round. */
  height: 12,
  post: 0.9,
  perMetre: 1.6,
  /** Between waves: a beat before the next warps in. */
  gap: 1.2,
  /** Done: bolts. */
  bolts: 25,
};

/** The force field round its ground: posts (boxes) all the way round, close enough that nothing gets between. */
export function fieldPosts(m: MinibossSpec): Box[] {
  if (m.box) return boxPosts(m);
  const n = Math.ceil(Math.PI * 2 * m.radius * MINI.perMetre);
  const h = MINI.post / 2;
  const out: Box[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = m.at.x + Math.cos(a) * m.radius, z = m.at.z + Math.sin(a) * m.radius;
    out.push({ min: v3(x - h, m.at.y - 2, z - h), max: v3(x + h, m.at.y + MINI.height, z + h) });
  }
  return out;
}

/** A rectangle's posts: along every side but the wall's (its slab's the field there). */
function boxPosts(m: MinibossSpec): Box[] {
  const b = m.box!, h = MINI.post / 2, out: Box[] = [];
  const post = (x: number, z: number) => out.push({ min: v3(x - h, m.at.y - 2, z - h), max: v3(x + h, m.at.y + MINI.height, z + h) });
  const line = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * MINI.perMetre);
    for (let i = 0; i <= n; i++) post(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n);
  };
  const w = m.wall;
  const wallAt = (z: number) => !!w && Math.abs(w.z - z) < 0.01;
  if (!wallAt(b.z0)) line(b.x0, b.z0, b.x1, b.z0);
  if (!wallAt(b.z1)) line(b.x0, b.z1, b.x1, b.z1);
  line(b.x0, b.z0, b.x0, b.z1);
  line(b.x1, b.z0, b.x1, b.z1);
  return out;
}

/** Is someone standing at `feet` on its ground, in far enough to start it? */
export function inMiniGround(m: MinibossSpec, feet: Vec3): boolean {
  const a = m.also;
  if (a && feet.x > a.min.x && feet.x < a.max.x && feet.z > a.min.z && feet.z < a.max.z && feet.y > a.min.y - 0.5 && feet.y < a.max.y) return true;
  if (m.box) return Math.abs(feet.y - m.at.y) < 1.5 && inField(m, feet.x, feet.z, -1.5);
  return Math.abs(feet.y - m.at.y) < 1.5 && Math.hypot(feet.x - m.at.x, feet.z - m.at.z) < m.radius * MINI.trigger;
}

/** Where to put someone starting it from `feet`: where they are, or pulled in clear of the field's posts. */
export function insideField(m: MinibossSpec, feet: Vec3): Vec3 {
  const b = m.box;
  if (b) {
    const k = MINI.inside;
    return { x: Math.max(b.x0 + k, Math.min(b.x1 - k, feet.x)), y: feet.y, z: Math.max(b.z0 + k, Math.min(b.z1 - k, feet.z)) };
  }
  const dx = feet.x - m.at.x, dz = feet.z - m.at.z, d = Math.hypot(dx, dz);
  const most = m.radius - MINI.inside;
  if (d <= most) return feet;
  return { x: m.at.x + (dx / d) * most, y: feet.y, z: m.at.z + (dz / d) * most };
}

/** How high above the floor a machine of this kind is placed (its middle; flyers up in the air). */
export function standHeight(kind: EnemyKind): number {
  if (kind === 'heavy') return -HEAVY.body.lo.y;
  if (kind === 'hopper') return -HOPPER.body.lo.y;
  if (kind === 'rammer') return -RAMMER.body.lo.y / GROWN; // (createEnemy lifts it the rest)
  if (kind === 'warden') return -WARDEN.body.lo.y / GROWN;
  if (kind === 'splitter') return -SPLITTER.body.lo.y;
  if (kind === 'burrower') return -BURROWER.body.lo.y;
  if (KIN_WALKS(kind)) return 0.5;
  if (kind === 'bomber') return 6 + BOMBER.body.hi.y;
  if (kind === 'mine') return 1.4;
  return 3; // drones, and the rest that fly
}

/**
 * Where a wave's machines warp in: round the ring, at 0.55-0.8 of its radius, starting across from `you` and
 * working round both ways, each on floor (`floorAt` says if there's floor at a point, and its height) and not
 * on top of another. Heavies go first, furthest across.
 */
export function wavePlaces(m: MinibossSpec, kinds: EnemyKind[], you: Vec3, floorAt: (x: number, z: number) => number | null): EnemySpawn[] {
  const order = [...kinds].sort((a, b) => (a === 'heavy' ? -1 : 0) - (b === 'heavy' ? -1 : 0));
  const across = Math.atan2(m.at.z - you.z, m.at.x - you.x);
  const tries: { x: number; z: number }[] = [];
  const b = m.box;
  if (b) {
    // A rectangle: anywhere on it (in from its sides), furthest from you first
    for (let x = b.x0 + 1.5; x <= b.x1 - 1.5; x += 1.5) for (let z = b.z0 + 2.5; z <= b.z1 - 1.5; z += 1.5) tries.push({ x, z });
    tries.sort((p, q) => Math.hypot(q.x - you.x, q.z - you.z) - Math.hypot(p.x - you.x, p.z - you.z));
  }
  for (const k of b ? [] : [0.7, 0.55, 0.82, 0.4]) {
    for (let s = 0; s < 24; s++) {
      const step = Math.ceil(s / 2) * (s % 2 ? 1 : -1);
      const a = across + (step * Math.PI) / 12;
      tries.push({ x: m.at.x + Math.cos(a) * m.radius * k, z: m.at.z + Math.sin(a) * m.radius * k });
    }
  }
  const out: EnemySpawn[] = [];
  const taken: { x: number; z: number; r: number }[] = [];
  for (const kind of order) {
    const room = kind === 'heavy' ? 2.2 : 1.3;
    let placed = false;
    for (const t of tries) {
      if (taken.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < p.r + room)) continue;
      const fy = floorAt(t.x, t.z);
      if (fy === null || Math.abs(fy - m.at.y) > 1.2) continue;
      out.push({ kind, pos: v3(t.x, fy + standHeight(kind), t.z) });
      taken.push({ ...t, r: room });
      placed = true;
      break;
    }
    // Nowhere on the floor: in the middle (in the air if it flies), so it's there all the same
    if (!placed) out.push({ kind, pos: v3(m.at.x, m.at.y + standHeight(kind), m.at.z) });
  }
  return out;
}
