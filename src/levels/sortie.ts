// MISSION 9: THE LONG WAY ROUND, the flight across the void (src/flight/). It's flown, not walked: the
// game runs the flight sim and its own scene instead (src/main.ts). This is only the stand-in level every
// chapter has, a deck to stand on, never seen.
import type { Level } from '../game/level';

export const SORTIE_LEVEL: Level = {
  name: 'THE LONG WAY ROUND',
  blocks: [{ kind: 'floor', min: { x: -10, y: -1, z: -10 }, max: { x: 10, y: 0, z: 10 } }],
  spawn: { x: 0, y: 0, z: 0 },
  spawnYaw: 0,
  killY: -20,
  checkpoints: [],
  enemies: [],
  pickups: [],
  doors: [],
  water: [],
  goal: null,
  boss: null,
};
