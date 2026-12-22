// The miniboss that stays put: THE BULWARK, NORMAL's stage's (src/game/miniboss.ts). Every other stage has something of
// its own (src/levels/champions.ts).
import type { MinibossSpec } from '../game/miniboss';
import { v3 } from '../game/collision';

export const MINIBOSSES: Record<string, MinibossSpec> = {
  // NORMAL's gate
  // The court's corridor, wall to wall: THE BULWARK stands across its far end (between you and the boss). Its three
  // eyes take turns: open, each burns its third of the corridor (the left and right lanes have the pillars in them)
  mission6: {
    name: 'THE BULWARK',
    at: v3(0, 0, -260.5),
    radius: 12,
    box: { x0: -7, x1: 7, z0: -274, z1: -247 },
    wall: { z: -274, x0: -7.5, x1: 7.5, height: 11, thick: 2.5, face: 1, eyes: [{ x: -4.67, up: 3.2 }, { x: 0, up: 7.4 }, { x: 4.67, up: 5.2 }] },
    waves: [],
    adds: ['hopper', 'hopper'],
  },
};
