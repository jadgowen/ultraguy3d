// Each stage's miniboss (src/game/miniboss.ts): where its field goes up (an open stretch of the way, before the
// boss), and its waves, from the stage's own machines and, last, its heavies.
import type { MinibossSpec } from '../game/miniboss';
import { v3 } from '../game/collision';
import { PLAZA } from './mission2';
import { READING } from './mission4';
import { LOFT } from './mission5';

export const MINIBOSSES: Record<string, MinibossSpec> = {
  // The rooftop before VERTEX's tower: your first heavy, after a warm-up
  mission1: { name: 'ROOFTOP AMBUSH', at: v3(19, 0, 68), radius: 8, also: { min: v3(8, -1, 64), max: v3(30, 3, 66.5) } /* (the roof's whole north edge, where you jump off it) */, waves: [['hopper', 'hopper', 'hopper', 'drone', 'drone'], ['heavy']] },
  // Meridian Plaza, wall to wall: the cut waits for it, and so must you
  mission2: { name: 'MERIDIAN PLAZA', at: PLAZA, radius: 11, also: { min: { x: PLAZA.x - 13, y: -1, z: PLAZA.z - 1 }, max: { x: PLAZA.x + 13, y: 12, z: PLAZA.z + 1 } }, waves: [['hopper', 'hopper', 'hopper', 'drone', 'drone'], ['rammer', 'sentry', 'mine', 'mine'], ['heavy', 'drone', 'drone']] },
  // Down on the sea floor, on the way to FACE's dome
  mission3: { name: 'THE SEA FLOOR', at: v3(13, -6, 137), radius: 7, waves: [['splitter', 'drone', 'drone'], ['burrower', 'mine', 'mine'], ['heavy']] },
  // The tower's lobby, before the climb
  mission4: { name: 'THE READING ROOM', at: READING, radius: 7, also: { min: { x: READING.x - 1.5, y: READING.y - 1, z: 0.6 }, max: { x: READING.x + 1.5, y: READING.y + 6, z: 16 } }, waves: [['hopper', 'hopper', 'hopper', 'drone', 'drone'], ['rammer', 'bomber'], ['heavy']] },
  // Up in the bell loft, over the top of the fog
  mission5: { name: 'THE BELL LOFT', at: LOFT, radius: 6.6, waves: [['drone', 'drone', 'drone', 'drone'], ['hopper', 'hopper', 'bomber', 'mine', 'mine'], ['heavy', 'drone', 'drone']] },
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
  // On the way to CLIP's island
  mission7: { name: 'THE GLITCH', at: v3(0, 6, -164), radius: 7, waves: [['splitter', 'splitter', 'mine', 'mine'], ['drone', 'drone', 'drone', 'burrower'], ['heavy', 'drone']] },
  // In the walker: a blockade across the road to SCALE
  walker: { name: 'THE BLOCKADE', at: v3(0, 2, 38), radius: 9, waves: [['rammer', 'rammer', 'rammer', 'bomber', 'bomber'], ['warden', 'warden', 'hopper', 'hopper', 'hopper'], ['heavy', 'heavy']] },
  // The last landing before VANTAGE
  vantage: { name: 'THE OVERLOOK', at: v3(107, 20, -277), radius: 7, waves: [['drone', 'drone', 'drone', 'drone'], ['hopper', 'hopper', 'hopper', 'bomber'], ['heavy']] },
  // The last of the yard before SPLINE
  // MESH's hall
  mission8: { name: 'THE TROPHY HALL', at: v3(0, 8, -230), radius: 7, waves: [['warden', 'splitter', 'drone', 'drone'], ['burrower', 'mine', 'mine', 'bomber'], ['heavy', 'heavy']] },
  // CULL's last line
  mission9: { name: 'THE LAST LINE', at: v3(0, 0, -155), radius: 7, waves: [['drone', 'drone', 'drone', 'hopper', 'hopper', 'hopper'], ['warden', 'warden', 'bomber', 'mine', 'mine'], ['heavy', 'heavy', 'splitter']] },
};
