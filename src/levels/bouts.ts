// Straight to the boss: each one's own place, with nothing in it but them. For the Sketchbook (src/play/bout.ts): a boss
// you've beaten, fought again, as it was or as CULL's drawn it since (EX: src/game/ex.ts).
import type { BossKind } from '../game/boss';
import { FIELD_MIDDLE, VOID, breakAtOnce } from '../game/cullArena';
import type { Level } from '../game/level';
import type { Vec3 } from '../game/collision';
import type { Sim } from '../game/sim';
import { CHAPTERS, type Chapter } from './index';
import { TOWER_HALL } from './mission1';
import { SQUARE_AT } from './mission2';
import { LEVELS } from './mission4';
import { GROVE } from './mission5';
import { ARENA as HALL } from './mission6';
import { ISLAND } from './mission7';
import { LOOM } from './mission8';
import { YARD } from './nightline';
import { SCALE_HOME } from './walker';

/** Every boss there is to fight again. (SKYBOX is in the air: src/flight/skybox.ts.) */
export type Fighter = Exclude<BossKind, 'volt' | 'tide'> | 'skybox';

const seen = (k: `${string}Seen`) => (sim: Sim) => { (sim as unknown as Record<string, boolean>)[k] = true; };

interface Place {
  chapter: Chapter;
  /** Where you start, looking which way (0: up the map). */
  at: (sim: Sim) => Vec3;
  /** Its entrance, already watched. */
  ready?: (sim: Sim) => void;
  /** It's behind a door, that's shut behind you. */
  shut?: boolean;
}

export const PLACES: Record<Exclude<Fighter, 'skybox'>, Place> = {
  vertex: { chapter: 'mission1', at: (s) => ({ x: s.boss!.pos.x, y: 0.01, z: TOWER_HALL.z1 - 3 }), ready: seen('vertexSeen'), shut: true },
  edge: { chapter: 'mission2', at: () => ({ x: SQUARE_AT.x, y: 0, z: SQUARE_AT.z + 11 }), ready: seen('edgeSeen') },
  face: { chapter: 'mission3', at: (s) => ({ x: s.boss!.face!.home.x, y: s.boss!.face!.floorY, z: s.boss!.face!.home.z + 8 }), ready: seen('faceSeen'), shut: true },
  depth: { chapter: 'depthworks', at: (s) => ({ x: s.boss!.pos.x + 3, y: s.boss!.depth!.floorY, z: s.boss!.pos.z + 11 }), ready: seen('depthSeen'), shut: true },
  ray: { chapter: 'mission4', at: () => ({ x: 0, y: LEVELS.lantern, z: 10 }), ready: seen('raySeen') },
  spline: { chapter: 'railyard', at: () => ({ x: YARD.x, y: 0, z: YARD.south - 4 }), ready: seen('splineSeen') },
  fog: { chapter: 'mission5', at: () => ({ x: 0, y: 0, z: GROVE.z + 12 }), ready: seen('fogSeen') },
  normal: { chapter: 'mission6', at: () => ({ x: 0, y: 0, z: HALL.centre.z + 10 }), ready: seen('normalSeen') },
  scale: { chapter: 'walker', at: () => ({ x: SCALE_HOME.x, y: SCALE_HOME.y, z: SCALE_HOME.z + 20 }), ready: seen('scaleSeen') },
  clip: { chapter: 'mission7', at: () => ({ x: 0, y: ISLAND.y, z: ISLAND.z + 9 }), ready: seen('clipSeen') },
  vantage: { chapter: 'vantage', at: (s) => ({ x: s.boss!.pos.x, y: s.boss!.pos.y + 0.05, z: s.boss!.pos.z + 16 }), ready: seen('vantageSeen') },
  mesh: { chapter: 'mission8', at: () => ({ x: 0, y: LOOM.y + 0.1, z: LOOM.z + 14 }), ready: seen('meshSeen'), shut: true },
  // (on one of its hall's tiles, already come apart)
  cull: { chapter: 'mission9', at: (s) => {
    const want = { x: FIELD_MIDDLE.x, z: FIELD_MIDDLE.z + 12 }, far = (t: { at: Vec3 }) => Math.hypot(t.at.x - want.x, t.at.z - want.z);
    const t = [...s.arena!.tiles].filter((k) => k.state === 'here').sort((a, b) => far(a) - far(b))[0];
    return { x: t.at.x, y: VOID.top + 0.05, z: t.at.z };
  }, ready: (sim) => { if (sim.arena) breakAtOnce(sim.arena); } },
};

/** Where a boss is, and which mission it's the end of. */
export const chapterOf = (who: Fighter): Chapter => (who === 'skybox' ? 'sortie' : PLACES[who].chapter);

/** The order they're met in. */
export const FIGHTERS: readonly Fighter[] = ['vertex', 'edge', 'face', 'depth', 'ray', 'spline', 'fog', 'normal', 'scale', 'clip', 'vantage', 'mesh', 'skybox', 'cull'];

/** EX FACE has this many of its pylons still standing (as it was: none of them). */
const EX_PYLONS = 3;

/** Its level with only it in: none of the machines on the way, nothing to pick up, nobody else to fight first. */
export function boutLevel(who: Exclude<Fighter, 'skybox'>, ex: boolean): Level {
  const l = CHAPTERS[PLACES[who].chapter].level;
  return { ...l, enemies: [], pickups: [], notes: [], champion: undefined, miniboss: undefined, triggers: [], cores: l.cores && (ex ? l.cores.slice(0, EX_PYLONS) : undefined) };
}

/** Puts you in front of it: its next step, it wakes. */
export function toBoss(sim: Sim, who: Exclude<Fighter, 'skybox'>): void {
  const place = PLACES[who], p = sim.player;
  place.ready?.(sim);
  p.pos = place.at(sim);
  p.vel = { x: 0, y: 0, z: 0 };
  p.yaw = p.pitch = 0;
  p.grounded = true;
  sim.checkpoint = { area: null, spawn: { ...p.pos }, yaw: 0 };
  if (place.shut) for (const d of sim.doors) { d.state = 'locked'; d.open = 0; }
  sim.updateSolids();
}
