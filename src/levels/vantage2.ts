// POINT OF VIEW's second half (the first is src/levels/vantage.ts; the rules, src/game/illusion.ts): from the last
// island of the colonnade north to the island before VANTAGE's court. A place to each new way of seeing:
//  - The Studio: toys that are as big as they look. A cliff and one little block: look at the cliff with it, and it's
//    a step. A doorway with a great block jammed in it: go right back, pick it up from there, and look at your feet.
//    A mark on an island out over the void, that wants something big: put it there from here, and there's a bridge.
//  - The Life Class: three mannequins that only move when you're not looking, and two marks. Let them come, hold them
//    on their marks with your eyes, and the gate opens. Then the avenue: six more, faster than you, that wake as you
//    pass them. Walk it backwards.
//  - The endless stair: a shaft, a stair round a great post. Up goes on for ever. Down one turn, and you're out at the
//    top of the sky.
//  - The glass: a pane going on ahead of you over the void. The stones are only there once you've seen them through it.
//  - The fold: a road down out of the sky, folding away behind you, VANTAGE over it: jumps, a beam to slide under, bits
//    that come together into bridges just as you get to them, a painted door in a wall you're running at.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, PickupSpawn, Trigger } from '../game/level';
import type { IllusionSpec, ModelSpec } from '../game/illusion';
import type { VantageSpec } from '../game/vantage';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const EYE = 1.55;

export interface SecondHalf {
  blocks: Block[];
  illusions: IllusionSpec;
  vantages: VantageSpec[];
  enemies: EnemySpawn[];
  pickups: PickupSpawn[];
  checkpoints: Checkpoint[];
  triggers: Trigger[];
  /** The island it comes out on. */
  isle: Box;
  /** Where things are, for the tests (and the camera). */
  at: { studio: number; cliff: number; deck: number; balcony: number; mark: Vec3; life: number; avenue: number; stair: Vec3; glass: number; high: number; fold: number; upper: number };
}

export function secondHalf(X: number, Y: number, z0: number): SecondHalf {
  const blocks: Block[] = [], enemies: EnemySpawn[] = [], pickups: PickupSpawn[] = [], checkpoints: Checkpoint[] = [], triggers: Trigger[] = [];
  const floor = (b: Box, extra: Partial<Block> = {}) => blocks.push(block('floor', b, { look: 'marble', ...extra }));
  const wall = (b: Box, extra: Partial<Block> = {}) => blocks.push(block('wall', b, extra));
  const trigger = (id: string, b: Box) => triggers.push({ id, areas: [b] });
  const check = (b: Box, x: number, y: number, z: number, yaw = 0) => checkpoints.push({ area: b, spawn: { x, y, z }, yaw });

  // ------------------------------------------------ the Studio
  const a = z0 - 8, U = Y + 5.2, W = 11;
  floor(box(X - 2, Y - 1, a, X + 2, Y, z0));
  // Its lower room, and the cliff across it
  floor(box(X - W, Y - 2, a - 20, X + W, Y, a));
  floor(box(X - W, Y - 2, a - 36, X + W, U, a - 20));
  const TOP = Y + 15;
  wall(box(X - W - 1, Y - 2, a - 37, X - W, TOP, a + 1));
  wall(box(X + W, Y - 2, a - 37, X + W + 1, TOP, a + 1));
  wall(box(X - W, Y - 2, a, X - 2, TOP, a + 1));
  wall(box(X + 2, Y - 2, a, X + W, TOP, a + 1));
  wall(box(X - 2, Y + 4.5, a, X + 2, TOP, a + 1));
  blocks.push(block('block', box(X + 5.5, Y, a - 5.5, X + 6.5, Y + 1, a - 4.5)));
  // (a block at the foot of the cliff, to get up on a big one from)
  blocks.push(block('block', box(X - 1.2, Y, a - 20, X + 1.2, Y + 1.5, a - 17.6)));
  // Up on the deck: the way on's a passage, jammed
  const P = 2.5, PH = 5.1;
  wall(box(X - W, Y - 2, a - 37, X - P, TOP, a - 36));
  wall(box(X + P, Y - 2, a - 37, X + W, TOP, a - 36));
  wall(box(X - P, U + PH, a - 37, X + P, TOP, a - 36));
  floor(box(X - P, U - 2, a - 44, X + P, U, a - 36));
  wall(box(X - P - 1, U - 2, a - 44, X - P, U + PH + 1, a - 37));
  wall(box(X + P, U - 2, a - 44, X + P + 1, U + PH + 1, a - 37));
  wall(box(X - P, U + PH, a - 44, X + P, U + PH + 1, a - 37));
  // The balcony, the island with the mark on it, and the bridge that isn't there yet
  const c = a - 44, L0 = c - 30;
  floor(box(X - 9, U - 2, c - 12, X + 9, U, c));
  blocks.push(block('block', box(X - 6.5, U, c - 5.5, X - 5.5, U + 1, c - 4.5)));
  const mark: Vec3 = { x: X + 15, y: U - 2, z: c - 28 };
  floor(box(mark.x - 5, mark.y - 2, mark.z - 5, mark.x + 5, mark.y, mark.z + 5));
  wall(box(mark.x - 5, mark.y - 2, mark.z - 6, mark.x + 5, mark.y + 9, mark.z - 5));
  wall(box(mark.x + 5, mark.y - 2, mark.z - 6, mark.x + 6, mark.y + 9, mark.z + 5));
  wall(box(mark.x - 3, -20, mark.z - 3, mark.x + 3, mark.y - 2, mark.z + 3));
  floor(box(X - 2, U - 0.6, L0, X + 2, U, c - 12), { group: 'studioBridge' });
  const room = box(X - W, Y - 6, c - 40, X + 24, TOP + 20, a);
  check(box(X - W, Y - 1, a - 20, X + W, Y + 3, a), X, Y, a - 2);
  check(box(X - W, U - 1, a - 36, X + W, U + 3, a - 21), X, U, a - 23);
  check(box(X - 9, U - 1, c - 12, X + 9, U + 3, c - 0.5), X, U, c - 3);
  trigger('vantageStudio', box(X - W, Y - 1, a - 6, X + W, Y + 4, a));
  trigger('vantageJam', box(X - W, U - 1, a - 30, X + W, U + 4, a - 20.5));
  trigger('vantageMark', box(X - 9, U - 1, c - 12, X + 9, U + 4, c - 1));
  pickups.push({ pos: { x: X - 8, y: U + 0.5, z: a - 34 }, big: true }, { pos: { x: X + 7, y: U + 0.5, z: c - 3 }, big: false });

  // ------------------------------------------------ the Life Class, and the avenue
  const V0 = L0 - 28, LH = 8;
  const plain = (z1: number, zEnd: number, half: number, h: number) => {
    floor(box(X - half, U - 2, zEnd, X + half, U, z1));
    wall(box(X - half - 1, U - 2, zEnd, X - half, U + h, z1));
    wall(box(X + half, U - 2, zEnd, X + half + 1, U + h, z1));
  };
  /** A wall across, with a way through the middle. */
  const across = (z: number, half: number, h: number, way: number, high: number, gate?: string) => {
    wall(box(X - half - 1, U - 2, z - 1, X - way, U + h, z));
    wall(box(X + way, U - 2, z - 1, X + half + 1, U + h, z));
    wall(box(X - way, U + high, z - 1, X + way, U + h, z));
    floor(box(X - way, U - 2, z - 1, X + way, U, z));
    if (gate) wall(box(X - way, U, z - 1, X + way, U + high, z), { group: gate });
  };
  across(L0, 12, LH, 2, 4);
  plain(L0 - 1, V0, 12, LH);
  across(V0, 12, LH, 2, 4, 'lifeGate');
  // Its furniture: plinths and screens, to lose them behind
  for (const [dx, dz, w, d, h] of [[-3.5, -9, 1.2, 1.2, 1.2], [4, -11, 1.2, 1.2, 1.2], [0, -17, 4, 0.5, 3], [-9.5, -6, 2, 2, 1], [9.5, -21, 2, 2, 1]]) blocks.push(block('block', box(X + dx - w / 2, U, L0 + dz - d / 2, X + dx + w / 2, U + h, L0 + dz + d / 2)));
  const poses = [{ at: { x: X - 7, y: U, z: L0 - 13 }, gate: 'lifeGate' }, { at: { x: X + 7, y: U, z: L0 - 13 }, gate: 'lifeGate' }];
  const life = box(X - 12, U - 1, V0, X + 12, U + LH, L0 - 1);
  const models: ModelSpec[] = [-8, 0, 8].map((dx) => ({ at: { x: X + dx, y: U, z: L0 - 24 }, yaw: Math.PI, roam: life }));
  const A1 = V0 - 1, A2 = A1 - 34;
  plain(A1, A2, 3.4, 5.5);
  wall(box(X - 4.4, U + 5.5, A2, X + 4.4, U + 6.3, A1));
  const avenue = box(X - 3.4, U - 1, A2 + 0.5, X + 3.4, U + 5, A1 - 1);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1, z = A1 - 5 - i * 4.4;
    models.push({ at: { x: X + side * 2.7, y: U, z }, yaw: side * Math.PI / 2, roam: avenue, past: z - 1.2 });
  }
  check(box(X - 12, U - 1, L0 - 8, X + 12, U + 3, L0 - 1), X, U, L0 - 3);
  check(box(X - 3.4, U - 1, A1 - 3, X + 3.4, U + 3, A1), X, U, A1 - 1);
  trigger('vantageLife', box(X - 12, U - 1, L0 - 8, X + 12, U + 4, L0 - 1));
  trigger('vantageAvenue', box(X - 3.4, U - 1, A1 - 3, X + 3.4, U + 4, A1));
  pickups.push({ pos: { x: X + 10, y: U + 0.5, z: L0 - 3 }, big: true });

  // ------------------------------------------------ the endless stair
  const E1 = A2 - 8, HO = 5.1, HI = 2.5, H = 6.4;
  floor(box(X - 5, U - 2, E1, X + 5, U, A2));
  const S: Vec3 = { x: X - (HO + HI) / 2, y: U, z: E1 - HO };
  const quad = (sx: number, sz: number, top: number) => floor(box(S.x + sx * HI, top - 0.5, S.z + sz * HI, S.x + sx * HO, top, S.z + sz * HO));
  for (let k = -1; k <= 3; k++) {
    const y = U + k * H, r = H / 16, len = (2 * HI) / 4;
    quad(1, 1, y); quad(1, -1, y + 4 * r); quad(-1, -1, y + 8 * r); quad(-1, 1, y + 12 * r);
    for (let i = 0; i < 4; i++) {
      const up = (n: number) => y + (n * 4 + i + 1) * r, s0 = -HI + i * len, s1 = s0 + len;
      floor(box(S.x + HI, up(0) - 0.6, S.z - s0, S.x + HO, up(0), S.z - s1));
      floor(box(S.x - s0, up(1) - 0.6, S.z - HO, S.x - s1, up(1), S.z - HI));
      floor(box(S.x - HO, up(2) - 0.6, S.z + s0, S.x - HI, up(2), S.z + s1));
      if (k < 3) floor(box(S.x + s0, up(3) - 0.6, S.z + HI, S.x + s1, up(3), S.z + HO));
    }
  }
  const y0 = U - H - 1, y1 = U + 4 * H + 5;
  wall(box(S.x - HI, y0, S.z - HI, S.x + HI, y1, S.z + HI)); // (the post up the middle: you never see more than a turn)
  wall(box(S.x - HO - 1, y0, S.z - HO - 1, S.x - HO, y1, S.z + HO + 1));
  wall(box(S.x + HO, y0, S.z - HO - 1, S.x + HO + 1, y1, S.z + HO + 1));
  const T = U + 3 * H + 1.6, dx0 = S.x + HI + 0.2, dx1 = S.x + HO - 0.2;
  // (south wall, the way in through it; north wall, the way out, up at the top)
  wall(box(S.x - HO, y0, S.z + HO, dx0, y1, S.z + HO + 1));
  wall(box(dx1, y0, S.z + HO, S.x + HO, y1, S.z + HO + 1));
  wall(box(dx0, y0, S.z + HO, dx1, U, S.z + HO + 1));
  wall(box(dx0, U + 3.4, S.z + HO, dx1, y1, S.z + HO + 1));
  wall(box(S.x - HO, y0, S.z - HO - 1, dx0, y1, S.z - HO));
  wall(box(dx1, y0, S.z - HO - 1, S.x + HO, y1, S.z - HO));
  wall(box(dx0, y0, S.z - HO - 1, dx1, T, S.z - HO));
  wall(box(dx0, T + 3.4, S.z - HO - 1, dx1, y1, S.z - HO));
  wall(box(S.x - HO - 1, y1, S.z - HO - 1, S.x + HO + 1, y1 + 1, S.z + HO + 1));
  wall(box(S.x - HO, y0 - 1, S.z - HO, S.x + HO, y0, S.z + HO));
  // (and shut off past the last flight up, and the last one down)
  wall(box(S.x - HI, U + 3 * H + 4.8, S.z + HI, S.x - HI + 0.5, y1, S.z + HO));
  check(box(X - 5, U - 1, E1, X + 5, U + 3, A2 - 0.5), X, U, E1 + 4);
  trigger('vantageStair', box(X - 5, U - 1, E1, X + 5, U + 4, E1 + 5));

  // ------------------------------------------------ the glass
  const G0 = S.z - HO - 1, G1 = G0 - 13;
  floor(box(X - 6, T - 2, G1, X + 6, T, G0));
  wall(box(X - 3, T - 20, G1 + 2, X + 3, T - 2, G0 - 1));
  const weave = [0, 1.4, 3.4, 5.4, 4.6, 2.2, -0.4, -3, -5.2, -4.2, -1.8, 0.4, 1.6, 0.6], lift = [0, 0.2, 0.5, 0.5, 0.2, 0, 0.3, 0.7, 0.7, 0.4, 0.1, 0, 0.2, 0];
  const panes = weave.map((dx, i) => { const z = G1 - 1.8 - i * 3.15; return box(X + dx - 1.2, T + lift[i] - 0.5, z - 1.2, X + dx + 1.2, T + lift[i], z + 1.2); });
  const G2 = panes.at(-1)!.min.z - 0.8, F0 = G2 - 12;
  panes.forEach((b, i) => blocks.push(block('platform', b, { unseen: true, group: `pane${i}` })));
  floor(box(X - 6, T - 2, F0, X + 6, T, G2));
  check(box(X - 6, T - 1, G1, X + 6, T + 3, G0), X, T, G0 - 2);
  check(box(X - 6, T - 1, F0 + 5, X + 6, T + 3, G2), X, T, G2 - 2.5);
  trigger('vantageGlass', box(X - 6, T - 1, G1 + 5, X + 6, T + 4, G0));
  pickups.push({ pos: { x: X + 4, y: T + 0.5, z: G0 - 3 }, big: true }, { pos: { x: X - 4, y: T + 0.5, z: G2 - 3 }, big: true });

  // ------------------------------------------------ the fold: down out of the sky
  const pieces: Box[] = [], strikes: Vec3[] = [], quick: VantageSpec[] = [], half = 3.5;
  let z = F0, y = T;
  const road = (n: number) => { for (let i = 0; i < n; i++) { y -= 0.4; pieces.push(box(X - half, y - 0.6, z - 4, X + half, y, z)); z -= 4; } };
  const gap = (g: number, drop: number) => { z -= g; y -= drop - 0.4; };
  const strike = (dx: number, back: number) => strikes.push({ x: X + dx, y, z: z + back });
  /** In bits, till you're on the last of the road before it, looking on. */
  const bits = (len: number, drop: number, depth: number[]) => {
    const n = 4, group = `foldbits${quick.length}`, y1b = y - 0.1, bridge = Array.from({ length: n }, (_, i) => {
      const top = y1b - (drop / n) * i;
      return box(X - 1.9, top - 0.5, z - (len / n) * i, X + 1.9, top, z - (len / n) * (i + 1));
    });
    quick.push({ pad: box(X - half, y - 0.1, z, X + half, y, z + 7), eye: { x: X, y: y + EYE, z: z + 5 }, bridge, group, depth, quick: { tolerance: 0.5, settle: 0.32 } });
    for (const b of bridge) blocks.push(block('platform', b, { unseen: true, group }));
    z -= len;
    y -= drop;
  };
  road(5); strike(1.4, 7);
  gap(4.5, 2);
  road(4); strike(-1.4, 5);
  bits(12, 0.8, [0.4, 2.2, 0.6, 2.9]);
  road(3);
  // A beam across, low: slide
  blocks.push(block('wall', box(X - half - 1, y + 1.05, z + 1, X + half + 1, y + 6, z + 2)));
  road(3); strike(0, 6); strike(2.2, 2);
  gap(5, 3);
  road(3);
  // A blank wall, right across; and a door painted on the air in front of it
  const wz = z, wy = y;
  wall(box(X - 9, wy - 6, wz - 1, X - 1.5, wy + 11, wz));
  wall(box(X + 1.5, wy - 6, wz - 1, X + 9, wy + 11, wz));
  wall(box(X - 1.5, wy + 4, wz - 1, X + 1.5, wy + 11, wz));
  wall(box(X - 1.5, wy - 0.3, wz - 1, X + 1.5, wy + 4, wz), { group: 'foldDoor' });
  const frame = [box(X - 2.1, wy, wz, X - 1.5, wy + 4.6, wz + 0.4), box(X + 1.5, wy, wz, X + 2.1, wy + 4.6, wz + 0.4), box(X - 1.5, wy + 4, wz, X + 1.5, wy + 4.6, wz + 0.4)];
  quick.push({ pad: box(X - half, wy - 0.1, wz, X + half, wy + 1, wz + 7), eye: { x: X, y: wy + EYE, z: wz + 6.5 }, bridge: frame, group: 'foldFrame', depth: [0.42, 0.7, 0.3], opens: 'foldDoor', quick: { tolerance: 0.6, settle: 0.32 } });
  for (const b of frame) blocks.push(block('platform', b, { unseen: true, group: 'foldFrame' }));
  floor(box(X - 1.5, wy - 0.6, wz - 1, X + 1.5, wy - 0.3, wz));
  z -= 1;
  road(4); strike(-1.8, 10); strike(1.8, 5);
  bits(14, 1.6, [2.6, 0.45, 1.9, 0.6]);
  road(4); strike(0, 9); strike(-1.8, 4);
  gap(5, 3);
  road(3);
  // ...and down onto the island, whatever's left of the way down
  gap(4, y - Y + 0.4);
  const isle = box(X - 7, Y - 2, z - 22, X + 7, Y, z);
  floor(isle);
  pieces.forEach((b, i) => blocks.push(block('floor', b, { unseen: true, group: `fold${i}` })));
  check(box(isle.min.x, Y - 1, isle.min.z, isle.max.x, Y + 3, isle.max.z), X, Y, isle.max.z - 5);
  trigger('vantageFold', box(X - 6, T - 1, F0 + 5, X + 6, T + 4, G2));
  trigger('vantageLast', box(isle.min.x, Y - 1, isle.min.z, isle.max.x, Y + 4, isle.max.z));
  pickups.push({ pos: { x: X - 5, y: Y + 0.5, z: isle.max.z - 6 }, big: true }, { pos: { x: X + 5, y: Y + 0.5, z: isle.max.z - 6 }, big: true });

  // A few of CULL's, where they'll be in the way
  enemies.push(
    { kind: 'drone', pos: { x: X - 6, y: Y + 6, z: a - 14 } },
    { kind: 'hopper', pos: { x: X + 7, y: U + 0.5, z: a - 30 } },
    { kind: 'sentry', pos: { x: X - 7.5, y: U + 0.6, z: c - 10.5 } },
    { kind: 'drone', pos: { x: X + 8, y: U + 5, z: c - 18 } },
    { kind: 'drone', pos: { x: X - 9, y: T + 5, z: G1 - 14 } },
    { kind: 'drone', pos: { x: X + 9, y: T + 5, z: G1 - 30 } },
    { kind: 'hopper', pos: { x: X + 3, y: Y + 0.5, z: isle.min.z + 7 } },
    { kind: 'drone', pos: { x: X - 4, y: Y + 4, z: isle.min.z + 5 } },
  );

  return {
    blocks, enemies, pickups, checkpoints, triggers, isle, vantages: quick,
    illusions: {
      toys: [
        { id: 'step', at: { x: X + 6, y: Y + 1, z: a - 5 }, size: 0.6, colour: '#f2b84a', room, needs: box(X - W, Y - 1, a - 20, X + W, Y + 5, a) },
        { id: 'jam', at: { x: X, y: U, z: a - 40 }, size: 4.8, colour: '#5fb8c8', room },
        { id: 'weight', at: { x: X - 6, y: U + 1, z: c - 5 }, size: 0.55, colour: '#e86a8a', room, needs: box(X - W, U - 5, c - 40, X + 24, TOP + 20, c) },
      ],
      marks: [{ box: box(mark.x - 3, mark.y - 0.1, mark.z - 3, mark.x + 3, mark.y, mark.z + 3), size: 2.6, opens: 'studioBridge', bridge: true }],
      models, poses,
      stair: {
        storey: H,
        up: { box: box(S.x - HO, U + H + 2.95, S.z - HO, S.x - HI, U + H + 5.5, S.z - HI) },
        down: { box: box(S.x - HO, U - 3, S.z + HI, S.x - HI, U - 1.35, S.z + HO), storeys: 4 },
      },
      glass: { area: box(X - 6, T - 1, G1, X + 6, T + 4, G1 + 6), z0: G1 + 0.6, z1: G2 - 5, y: 1.9, stones: panes, group: 'pane' },
      fold: { area: box(X - 6, T - 1, F0 - 0.5, X + 6, T + 4, F0 + 3), pieces, group: 'fold', strikes, end: isle.max.z },
    },
    at: { studio: a, cliff: a - 20, deck: U, balcony: c, mark, life: L0, avenue: A1, stair: S, glass: G1, high: T, fold: F0, upper: U },
  };
}
