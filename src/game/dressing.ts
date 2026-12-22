// What a place is dressed with (shelves, lockers, lampposts, the truck...), made solid. Its models are only drawn; these
// boxes are where they are (src/levels/dressing.json, measured off the models: move one, and move its box), and they
// stop *you*: not shots, not machines, not a boss (so no fight's any different for them).
//
// Four rules keep them honest:
//  - one that you're already in doesn't count till you're out of it, so you can never be stuck in one
//  - one whose floor has gone (cut away, folded up) has gone with it
//  - one stood on something that moves goes with it
//  - only what's near you is looked at, a step at a time
import { wallRibs } from './miniboss';
import { boxesOverlap } from './collision';
import type { Box } from './collision';
import type { Block, Level, Placed } from './level';
import type { MoverSpec } from './watch';

/** Somebody standing there: this wide each way from their middle, this tall. (Nobody here gets walked through.) */
export const POST = { half: 0.26, tall: 1.6 };
/** Those who don't stay put (Pip hides, and hovers). */
const RESTLESS = new Set(['pip']);
/** How near to you one's got to be to matter this step. */
const NEAR = 3;

export const post = (p: Placed): Box => ({
  min: { x: p.pos.x - POST.half, y: p.pos.y, z: p.pos.z - POST.half },
  max: { x: p.pos.x + POST.half, y: p.pos.y + POST.tall, z: p.pos.z + POST.half },
});

/** Everybody who's standing about in a level. */
export const standing = (level: Level): Placed[] => [...(level.npcs ?? []).filter((n) => !RESTLESS.has(n.id)), ...(level.props ?? []).filter((p) => p.id.startsWith('watcher:'))];

export interface Dressing { box: Box; /** What it stands on, if that can go. */ on: Block[]; /** ...or which of the level's movers. */ rides: number; /** ...or the ribs of a wall machine (gone when it is). */ wall?: boolean }

/** A level's dressing, each with what's under it. */
export function dressingOf(level: Level): Dressing[] {
  const loose = level.blocks.filter((b) => b.group);
  const ribs = level.miniboss?.wall ? wallRibs(level.miniboss) : [];
  return [...ribs.map((box): Dressing => ({ box, on: [], rides: -1, wall: true })), ...[...(level.dressing ?? []), ...standing(level).map(post)].map((box): Dressing => {
    const x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2;
    const under = (b: Box) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && Math.abs(b.max.y - box.min.y) < 0.35;
    return { box, on: loose.filter(under), rides: (level.movers ?? []).findIndex((m) => m.boxes.some(under)) };
  })];
}

/** What of it's solid to a body here, now. */
export function dressingNow(all: readonly Dressing[], body: Box, solids: readonly Box[], movers: readonly { spec: MoverSpec; at: number }[] = [], wall = true): Box[] {
  const s = 0.01, a = body.min, b = body.max;
  const inside: Box = { min: { x: a.x + s, y: a.y + s, z: a.z + s }, max: { x: b.x - s, y: b.y - s, z: b.z - s } };
  const out: Box[] = [];
  for (const { box, on, rides, wall: rib } of all) {
    if (rib && !wall) continue;
    let k = box;
    if (rides >= 0 && movers[rides]?.at) {
      const { spec, at } = movers[rides], q = spec.by;
      k = { min: { x: box.min.x + q.x * at, y: box.min.y + q.y * at, z: box.min.z + q.z * at }, max: { x: box.max.x + q.x * at, y: box.max.y + q.y * at, z: box.max.z + q.z * at } };
    }
    if (k.min.x > b.x + NEAR || k.max.x < a.x - NEAR || k.min.z > b.z + NEAR || k.max.z < a.z - NEAR || k.min.y > b.y + NEAR || k.max.y < a.y - NEAR) continue;
    if (boxesOverlap(inside, k)) continue;
    if (on.length && !on.some((q) => solids.includes(q))) continue;
    out.push(k);
  }
  return out;
}
