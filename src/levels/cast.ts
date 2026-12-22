// Who's where. Each stage was laid out with the plain machines (drones, hoppers, sentries...); here its own ones
// (src/game/kin.ts) take some of their places, so every stage has its own mix. The plain ones are still about: they do
// their jobs, just not all of them everywhere.
// A rule goes round: `hopper: ['jack', '']` is every other hopper a JACK, starting with the first.
import { type EnemyKind, type EnemySpawn } from '../game/enemies';
import { KIN_WALKS } from '../game/kin';
import type { Level } from '../game/level';

type Rule = Partial<Record<EnemyKind, readonly (EnemyKind | '')[]>>;

export const CAST: Record<string, Rule> = {
  // SPRING LOADED: boxes with springs in, among the hoppers
  mission1: { hopper: ['', '', 'jack'] },
  // CUTTING EDGE: saws, in the streets it's cutting up
  mission2: { hopper: ['', 'ripsaw'], rammer: ['ripsaw'] },
  // SURFACE TENSION: what swims
  mission3: { drone: ['puffer', 'puffer', ''], hopper: ['', 'puffer'] },
  // DEPTH OF FIELD: holes, that somebody's on the other end of
  depthworks: { hopper: ['', '', '', '', '', 'hatch', ''], drone: ['hatch'] },
  // LINE OF SIGHT: what comes to a light
  mission4: { drone: ['moth'], splitter: ['moth'] },
  // DRAW DISTANCE: lights that aren't lanterns; and what's under the mud
  mission5: { drone: ['wisp', '', 'wisp'], hopper: ['', '', '', 'burrower'], sentry: ['wisp', ''] },
  // WHICH WAY IS UP: what hasn't fallen yet
  mission6: { drone: ['thumper', '', 'thumper'], sentry: ['', '', 'thumper', 'thumper', '', '', ''] },
  // NEAR PLANE: what's only there now and then
  mission7: { hopper: ['stutter'], splitter: ['stutter'], sentry: ['', 'stutter', ''], drone: ['', 'stutter', '', ''], burrower: ['stutter'] },
  // OUT OF PROPORTION: toy tanks, on roads you could step over
  walker: { hopper: ['tank', '', ''], rammer: ['', 'tank', ''], splitter: ['tank'], sentry: ['', 'tank'] },
  // POINT OF VIEW: paper; and a toy box or two
  vantage: { drone: ['crane', 'crane', ''], hopper: ['jack', ''] },
  // BEHIND EVERYTHING: what sews it together
  mission8: { drone: ['needle', '', 'needle'], hopper: ['needle'], bomber: ['needle'] },
  // STRUCK: CULL's own; and one of nearly everything you've met on the way
  mission9: { drone: ['moon', '', 'moon', 'crane'], hopper: ['jack'], splitter: ['ripsaw'], sentry: ['stutter', ''], bomber: ['wisp'] },
};

const WALKED = new Set<EnemyKind>(['hopper', 'rammer', 'splitter', 'warden']);

/** The highest floor under a point. */
function floorUnder(level: Level, p: EnemySpawn['pos']): number | null {
  let y: number | null = null;
  for (const b of level.blocks) if (p.x > b.min.x + 0.4 && p.x < b.max.x - 0.4 && p.z > b.min.z + 0.4 && p.z < b.max.z - 0.4 && b.max.y <= p.y + 0.1 && (y === null || b.max.y > y)) y = b.max.y;
  return y;
}

/** A stage with its own machines in it. (A copy: the stage as it was laid out is left alone.) */
export function withCast(level: Level, id: string): Level {
  const rule = CAST[id];
  if (!rule) return level;
  const seen: Partial<Record<EnemyKind, number>> = {};
  const enemies = level.enemies.map((e): EnemySpawn => {
    const list = rule[e.kind], n = (seen[e.kind] = (seen[e.kind] ?? -1) + 1), kind = list?.[n % list.length];
    if (!kind || e.small || e.chase || e.look !== undefined) return e;
    // (One that flies, for one that walked: up off the floor)
    if (kind === 'burrower') return { ...e, kind };
    if (!KIN_WALKS(kind)) return { ...e, kind, pos: { ...e.pos, y: e.pos.y + (WALKED.has(e.kind) ? 1.2 : 0) } };
    // On foot, for one that flew: put down on the floor under it (and if there's none, it's not for that place)
    const y = floorUnder(level, e.pos);
    return y === null || e.pos.y - y > 12 ? e : { ...e, kind, pos: { ...e.pos, y: y + 0.52 } };
  });
  return { ...level, enemies };
}
