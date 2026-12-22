// THE SKETCHBOOK: a ring CULL drew, on a page, for SURVIVAL (src/game/survival.ts). A round floor of paper; a step up in
// the middle of it; four pencils stuck in it to get behind; two rulers propped to run up; the rest's only drawn
// (src/render/sketchbook.ts). The edge of the page is the edge of the ring.
import type { Block, Level } from '../game/level';

/** The ring: how far to its edge; the step in the middle; the pencils (from the middle, how far, how thick, how tall). */
export const RING = { radius: 25, step: { half: 4.5, rise: 0.4 }, pencil: { out: 13.5, half: 0.75, tall: 5.2 }, eraser: { out: 18, half: 2, tall: 0.7 }, wall: 14 };
/** Where the pencils and the erasers are, as angles. */
export const PENCILS = [0.25, 0.75, 1.25, 1.75].map((k) => k * Math.PI);
export const ERASERS = [0, 0.5, 1, 1.5].map((k) => k * Math.PI);

const at = (a: number, r: number) => ({ x: Math.cos(a) * r, z: Math.sin(a) * r });
const blocks: Block[] = [{ kind: 'floor', min: { x: -40, y: -1, z: -40 }, max: { x: 40, y: 0, z: 40 }, unseen: true }];
{
  const { half, rise } = RING.step;
  // (a stack of cards, a corner turned on each: two low steps you walk up)
  blocks.push({ kind: 'platform', min: { x: -half, y: 0, z: -half }, max: { x: half, y: rise, z: half }, unseen: true });
  blocks.push({ kind: 'platform', min: { x: -half + 1, y: 0, z: -half + 1 }, max: { x: half - 1, y: rise * 2, z: half - 1 }, unseen: true });
  for (const a of PENCILS) { const p = at(a, RING.pencil.out), h = RING.pencil.half; blocks.push({ kind: 'wall', min: { x: p.x - h, y: 0, z: p.z - h }, max: { x: p.x + h, y: RING.pencil.tall, z: p.z + h }, unseen: true }); }
  for (const a of ERASERS) { const p = at(a, RING.eraser.out), h = RING.eraser.half, long = Math.abs(Math.cos(a)) > 0.5; blocks.push({ kind: 'block', min: { x: p.x - (long ? 0.9 : h), y: 0, z: p.z - (long ? h : 0.9) }, max: { x: p.x + (long ? 0.9 : h), y: RING.eraser.tall, z: p.z + (long ? h : 0.9) }, unseen: true }); }
  // The edge of the page (nothing gets past it)
  const n = Math.ceil((Math.PI * 2 * RING.radius) / 1.4);
  for (let i = 0; i < n; i++) { const p = at((i / n) * Math.PI * 2, RING.radius + 0.9); blocks.push({ kind: 'wall', min: { x: p.x - 0.9, y: 0, z: p.z - 0.9 }, max: { x: p.x + 0.9, y: RING.wall, z: p.z + 0.9 }, unseen: true }); }
}

export const SKETCHBOOK: Level = {
  name: 'THE SKETCHBOOK',
  theme: {
    skyTop: '#d8cdb4', skyHorizon: '#efe6d2', fog: '#e8dec8', fogNear: 60, fogFar: 190,
    floor: '#e6dcc6', wall: '#cdbfa2', platform: '#f0c040', block: '#e88a9a', water: '#2aa8c0',
    sun: { colour: '#fff0d8', intensity: 1.7, from: [14, 30, 10] }, ambient: { sky: '#fff8ea', ground: '#cbbf9f', intensity: 0.62 },
  },
  blocks, spawn: { x: 0, y: 0, z: 9 }, spawnYaw: 0, killY: -30,
  checkpoints: [], enemies: [], pickups: [], doors: [], water: [], goal: null, boss: null,
};
