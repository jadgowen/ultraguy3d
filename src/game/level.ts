// Round 1's test level: an arena with steps and a ledge, then a pit run over floating platforms.
// Plain data; src/render/world.ts turns it into meshes. Y is up, the arena's north door faces -Z.
import type { Box, Vec3 } from './collision';

export type BlockKind = 'floor' | 'wall' | 'platform' | 'block';

export interface Block extends Box {
  kind: BlockKind;
}

export interface Level {
  name: string;
  blocks: Block[];
  spawn: Vec3;
  spawnYaw: number;
  /** Fall below this and you've fallen in a pit. */
  killY: number;
  targets: Vec3[];
}

const b = (kind: BlockKind, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Block => ({
  kind,
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});

export const TEST_LEVEL: Level = {
  name: 'PROVING GROUND',
  spawn: { x: 0, y: 0, z: 8 },
  spawnYaw: 0,
  killY: -14,
  blocks: [
    // Arena
    b('floor', -12, -1, -12, 12, 0, 12),
    b('wall', -13, -1, -13, -12, 6, 13),
    b('wall', 12, -1, -13, 13, 6, 13),
    b('wall', -12, -1, 12, 12, 6, 13),
    b('wall', -12, -1, -13, -2, 6, -12), // north wall, left of the door
    b('wall', 2, -1, -13, 12, 6, -12), // north wall, right of the door
    b('wall', -2, 4, -13, 2, 6, -12), // over the door

    // Cover blocks
    b('block', -6, 0, -2, -4, 2, 0),
    b('block', -3, 0, 4, -1, 1, 6),
    b('block', 3, 0, -6, 5, 1.2, -4),

    // Steps up to the east ledge
    b('platform', 6, 0, 5, 9, 0.8, 8),
    b('platform', 9, 0, 5, 12, 1.6, 8),
    b('platform', 9, 0, 2, 12, 2.4, 5),
    b('block', 9, 0, -10, 12, 2.4, 2), // the ledge

    // Pit run: walls down into the dark, platforms over nothing
    b('wall', -6, -12, -42, -5, 6, -13),
    b('wall', 5, -12, -42, 6, 6, -13),
    b('platform', -1.5, -0.6, -16, 1.5, 0, -13.5),
    b('platform', -4, 0.2, -20.5, -1, 0.8, -18),
    b('platform', 1, 1.0, -25, 4, 1.6, -22.5),
    b('platform', -1.5, 0.4, -29.5, 1.5, 1.0, -27),

    // Landing on the far side
    b('floor', -5, -1, -42, 5, 0, -31.5),
    b('wall', -6, -1, -43, 6, 6, -42),
    b('block', -1, 0, -38, 1, 1.5, -36),
  ],
  targets: [
    { x: 0, y: 1.6, z: -4 },
    { x: -5, y: 3.4, z: -1 },
    { x: -8, y: 1.6, z: 8 },
    { x: 10.5, y: 4, z: -6 },
    { x: 7, y: 2.2, z: 10 },
    { x: 0, y: 3.2, z: -21 },
    { x: 0, y: 2.6, z: -37 },
    { x: 3, y: 3.2, z: -39 },
    { x: -3, y: 3.2, z: -39 },
  ],
};
