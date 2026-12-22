// Each stage's champion (src/game/champion.ts): which, the ground that's its own, and what it bars. (NORMAL's stage has
// THE BULWARK instead, src/levels/minibosses.ts; FACE's has LURE, that's in the water with you; SPLINE's has no floor.)
import type { Box } from '../game/collision';
import type { ChampSpec } from '../game/champion';
import type { Block, Level } from '../game/level';
import { ATRIUM } from './mission1';
import { PLAZA } from './mission2';
import { READING } from './mission4';
import { HATCH, LOFT } from './mission5';
import { PARK } from './mission7';
import { LOOSE_ENDS } from './mission8';
import { DESK } from './mission9';
import { WORKS, I as FAR } from './depthworks';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});

/** TESSELLATE's floor: the landing's middle, in 2 m tiles, black and white like a board. */
export const TILED = { x0: 100, z0: -281.7, n: 7, size: 2, y: 20 };
const tiles = Array.from({ length: TILED.n * TILED.n }, (_, i) => {
  const c = i % TILED.n, r = Math.floor(i / TILED.n);
  return { group: `tess${i}`, at: { x: TILED.x0 + (c + 0.5) * TILED.size, y: TILED.y, z: TILED.z0 + (r + 0.5) * TILED.size }, white: (c + r) % 2 === 1 };
});

export const CHAMPIONS: Record<string, ChampSpec> = {
  // Under the skylight VERTEX put you through. (Caged: the coil that throws you out of there)
  mission1: {
    kind: 'wrecker', name: 'THE WRECKER', hint: 'get off its line · it sticks in the wall: shoot its hatch',
    at: { x: 0, y: ATRIUM.floor, z: -187 },
    ground: { x0: ATRIUM.x0, x1: ATRIUM.x1, z0: ATRIUM.z0 + 1, z1: ATRIUM.z1 - 1 },
    way: [box(-9.4, ATRIUM.floor, -202.4, -6.6, ATRIUM.floor + 5, -199.6)],
  },
  // Meridian Plaza, wall to wall: the cut waits for it, and so must you
  mission2: {
    kind: 'snips', name: 'SNIPS', hint: 'jump the blades · stuck, its screw\'s loose',
    at: { x: PLAZA.x, y: 0, z: PLAZA.z },
    ground: { x0: PLAZA.x - 12.4, x1: PLAZA.x + 12.4, z0: PLAZA.z - 12.6, z1: PLAZA.z + 12.6 },
    way: [box(PLAZA.x - 14, -1, PLAZA.z - 13.9, PLAZA.x + 14, 14, PLAZA.z - 13.3)],
    shut: [box(PLAZA.x - 14, -1, PLAZA.z + 13.3, PLAZA.x + 14, 14, PLAZA.z + 13.9)],
  },
  // The reading room
  mission4: {
    kind: 'index', name: 'THE INDEX', hint: 'what\'s on the page is what\'s coming · shut, its clasp\'s undone',
    at: { x: READING.x + 1, y: READING.y, z: READING.z },
    ground: { x0: -12.6, x1: 15.6, z0: 0.9, z1: 15.7 },
    way: [box(10.8, READING.y, -0.1, 13.8, READING.y + 3.2, 0.7)],
  },
  // Up in the bell loft, over the top of the fog (the hatch behind you; the bell over the way off's quiet till it's done)
  mission5: {
    kind: 'ringer', name: 'THE RINGER', hint: 'jump what it tolls · shoot up into its mouth',
    at: { x: LOFT.x - 1, y: LOFT.y, z: LOFT.z - 1.4 },
    ground: { x0: LOFT.x - 11, x1: LOFT.x + 9, z0: LOFT.z - 8.6, z1: HATCH.z0 - 0.3 },
    way: [],
  },
  // On the way to CLIP's island
  mission7: {
    kind: 'zfight', name: 'Z-FIGHT', hint: 'get between them, half way · then get out of it',
    at: { ...PARK },
    ground: { x0: -10, x1: 10, z0: -171.6, z1: -156.4 },
    way: [box(-14, PARK.y - 1, -173.4, 14, PARK.y + 11, -172.8)],
    shut: [box(-14, PARK.y - 1, -155.4, 14, PARK.y + 11, -154.8)],
  },
  // In the walker, in the main street, between you and the railway
  walker: {
    kind: 'windup', name: 'WINDUP', hint: 'it\'s tin in front: get behind it, to the key',
    at: { x: 1, y: 2, z: 38 },
    ground: { x0: -5.9, x1: 15.5, z0: 34, z1: 58.5 },
    start: { x0: -5.9, x1: 15.5, z0: 34, z1: 55 },
    way: [box(-36, 0, 32.6, 36, 34, 33.2)],
  },
  // The last landing before VANTAGE's studio: its floor
  vantage: {
    kind: 'tessellate', name: 'TESSELLATE', hint: 'the ones that shiver are about to go · hit the gold one',
    at: { x: 107, y: TILED.y, z: -274.7 },
    ground: { x0: 100, x1: 114, z0: -283.6, z1: -263.8 },
    start: { x0: 100, x1: 114, z0: -279, z1: -268.5 },
    way: [box(104.6, TILED.y, -284.6, 109.4, TILED.y + 9, -284)],
    tiles,
  },
  // Behind the knit wall
  mission8: {
    kind: 'bobbin', name: 'BOBBIN', hint: 'it can\'t roll over its own wire: lead it across',
    at: { ...LOOSE_ENDS },
    ground: { x0: -12.8, x1: 12.8, z0: -274.8, z1: -251.6 },
    way: [box(-16, LOOSE_ENDS.y - 3, -275.9, 16, LOOSE_ENDS.y + 12, -275.3)],
    holds: ['hunted'],
  },
  // The far side of the dark, where DEPTH's rejects end up
  depthworks: {
    kind: 'stamp', name: 'REJECTED', hint: 'it goes through viewports too: get it to stamp on one',
    at: { x: 0, y: FAR.farY, z: -536 },
    ground: { x0: -FAR.w + 0.4, x1: FAR.w - 0.4, z0: FAR.z1 + 0.3, z1: FAR.far - 0.6 },
    way: [box(WORKS.door.x0, FAR.farY, FAR.z1 - 0.9, WORKS.door.x1, FAR.farY + WORKS.door.h, FAR.z1 - 0.3)],
  },
  // CULL's desktop
  mission9: {
    kind: 'cursor', name: 'THE CURSOR', hint: 'be out of the box when it\'s selected · it\'s busy: shoot the hourglass',
    at: { x: 0, y: 6, z: (DESK.z0 + DESK.z1) / 2 },
    ground: { x0: DESK.x0 + 0.2, x1: DESK.x1 - 0.2, z0: DESK.z1 + 0.2, z1: DESK.z0 - 0.2 },
    way: [box(-18, 3, DESK.z1 - 0.9, 18, 18, DESK.z1 - 0.3)],
    holds: ['drift'],
  },
};

/** The stage with its champion. (A copy. And what it needs of the place: TESSELLATE its floor in tiles, Z-FIGHT more room.) */
export function withChampion(level: Level, id: string): Level {
  const c = CHAMPIONS[id];
  if (!c) return level;
  let blocks: Block[] = level.blocks;
  if (c.kind === 'tessellate') {
    const T = TILED, x1 = T.x0 + T.n * T.size, z1 = T.z0 + T.n * T.size;
    blocks = blocks.flatMap((b) => {
      if (Math.abs(b.min.x - T.x0) > 0.01 || Math.abs(b.max.x - x1) > 0.01 || Math.abs(b.max.y - T.y) > 0.01 || b.min.z > T.z0 || b.max.z < z1) return [b];
      const part = (z0: number, z2: number): Block => ({ ...b, min: { ...b.min, z: z0 }, max: { ...b.max, z: z2 } });
      // (drawn by src/render/champion.ts, birds and all)
      return [part(b.min.z, T.z0), part(z1, b.max.z), ...c.tiles!.map((t): Block => ({ kind: 'floor', min: { x: t.at.x - 1, y: T.y - 0.5, z: t.at.z - 1 }, max: { x: t.at.x + 1, y: T.y, z: t.at.z + 1 }, group: t.group, unseen: true }))];
    });
  }
  if (c.kind === 'zfight') {
    const y = PARK.y;
    blocks = [...blocks, ...[-1, 1].flatMap((s): Block[] => [
      { kind: 'platform', ...box(s * 8, y - 1.5, -171.4, s * 10, y, -156.6), look: 'asphalt' },
    ])];
  }
  return { ...level, blocks, champion: c };
}
