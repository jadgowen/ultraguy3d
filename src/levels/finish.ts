// THE BACKS OF THINGS (docs/story.md, "The ending"): where it all started, and then all of it. A white nowhere with a desk
// in it (the far end of this level, at -400); and the Hauler's back door, open, over the whole world (src/game/credits.ts).
// Only floors: everything else is drawn (src/render/credits.ts).
import type { Level } from '../game/level';

export const DESK = { x: 0, y: 0, z: -400 };
/** Where you can go: round the desk, and on the Hauler's back ramp. */
export const ROOMS = { desk: { x0: -16, x1: 16, z0: -412, z1: -372 }, deck: { x0: -2.5, x1: 2.5, z0: 5.2, z1: 9.5 } };

export const FINISH: Level = {
  checkpoints: [], enemies: [], pickups: [], doors: [], water: [], goal: null, boss: null,
  name: 'THE BACKS OF THINGS',
  theme: {
    // (Whites that aren't quite: anything brighter glows, and it'd all be one glow)
    skyTop: '#d2d8e4', skyHorizon: '#dfe3ec', fog: '#dfe3ec', fogNear: 60, fogFar: 235,
    floor: '#b8bcc8', wall: '#b8bcc8', platform: '#3a424c', block: '#b8bcc8', water: '#2aa8c0',
    sun: { colour: '#fff4e4', intensity: 1.5, from: [12, 26, -16] }, ambient: { sky: '#ffffff', ground: '#c8ccd8', intensity: 0.55 },
    untextured: true, edges: '#dfe4f0',
  },
  spawn: { x: 0, y: 0, z: -378 },
  spawnYaw: 0,
  killY: -60,
  blocks: [
    { kind: 'floor', min: { x: -60, y: -1, z: -460 }, max: { x: 60, y: 0, z: -340 } },
    { kind: 'platform', min: { x: -3, y: -0.5, z: -5 }, max: { x: 3, y: 0, z: 5 } },
    { kind: 'platform', min: { x: -3, y: -0.3, z: 5 }, max: { x: 3, y: 0, z: 10 } }, // (the ramp, down)
  ],
  npcs: [{ id: 'rivet', pos: { x: -2.45, y: 0, z: 9 }, yaw: Math.PI }, { id: 'pip', pos: { x: 2.55, y: 0.2, z: 8.3 }, yaw: Math.PI }],
  interacts: [{ id: 'page', pos: { x: 0, y: 0, z: -400 }, yaw: 0 }, { id: 'home', pos: { x: 0, y: 0, z: 3 }, yaw: 0 }],
};
