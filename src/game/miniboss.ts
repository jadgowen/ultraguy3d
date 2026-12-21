// Minibosses (round 171): on each stage with machines, between you and its boss, a fight of its own. Walk into
// its ground and a force field rings it (you can't leave, they can't follow you out); its waves warp in one after
// another (the last of them its heavies, or a swarm); clear them all and the field drops: your life back, bolts.
// Fall (or go down) and it's all as it was: the field down, the machines gone, ready for you to walk back in.
// Pure logic: src/game/sim.ts runs it (Sim.stepMini), src/render/miniboss.ts draws the field.
import { type Box, type Vec3, v3 } from './collision';
import { type EnemyKind, type EnemySpawn, BOMBER, GROWN, BURROWER, HEAVY, HOPPER, RAMMER, SPLITTER, WARDEN } from './enemies';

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

/** Is someone standing at `feet` on its ground, in far enough to start it? */
export function inMiniGround(m: MinibossSpec, feet: Vec3): boolean {
  const a = m.also;
  if (a && feet.x > a.min.x && feet.x < a.max.x && feet.z > a.min.z && feet.z < a.max.z && feet.y > a.min.y - 0.5 && feet.y < a.max.y) return true;
  return Math.abs(feet.y - m.at.y) < 1.5 && Math.hypot(feet.x - m.at.x, feet.z - m.at.z) < m.radius * MINI.trigger;
}

/** Where to put someone starting it from `feet`: where they are, or pulled in clear of the field's posts. */
export function insideField(m: MinibossSpec, feet: Vec3): Vec3 {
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
  for (const k of [0.7, 0.55, 0.82, 0.4]) {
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
