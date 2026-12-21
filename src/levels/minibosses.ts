// Each stage's miniboss (src/game/miniboss.ts): where its field goes up (an open stretch of the way, before the
// boss), and its waves, from the stage's own machines and, last, its heavies.
import type { MinibossSpec } from '../game/miniboss';
import { v3 } from '../game/collision';
import { FOUNDRY } from './mission2';

const GATE_X = (FOUNDRY.gate.x0 + FOUNDRY.gate.x1) / 2;

export const MINIBOSSES: Record<string, MinibossSpec> = {
  // The rooftop before VERTEX's tower: your first heavy, after a warm-up
  mission1: { name: 'ROOFTOP AMBUSH', at: v3(19, 0, 68), radius: 8, also: { min: v3(8, -1, 64), max: v3(30, 3, 66.5) } /* (the roof's whole north edge, where you jump off it) */, waves: [['hopper', 'hopper', 'hopper', 'drone', 'drone'], ['heavy']] },
  // Right in front of the foundry gate (and its doorway starts it too: no slipping past along the wall)
  mission2: { name: 'THE FOUNDRY GATE', at: v3(GATE_X, 0, FOUNDRY.gate.z + 6.5), radius: 6.5, also: { min: v3(FOUNDRY.gate.x0, -1, FOUNDRY.gate.z), max: v3(FOUNDRY.gate.x1, 3, FOUNDRY.gate.z + 3) }, waves: [['rammer', 'rammer', 'hopper', 'hopper'], ['mine', 'mine', 'drone', 'drone'], ['heavy']] },
  // Down on the sea floor, on the way to FACE's dome
  mission3: { name: 'THE SEA FLOOR', at: v3(13, -6, 137), radius: 7, waves: [['splitter', 'drone', 'drone'], ['burrower', 'mine', 'mine'], ['heavy']] },
  // The tower's lobby, before the climb
  mission4: { name: 'THE LOBBY', at: v3(21.5, 0, 30.5), radius: 8, waves: [['hopper', 'hopper', 'hopper', 'drone', 'drone'], ['rammer', 'bomber'], ['heavy']] },
  // The island in the marsh
  mission5: { name: 'THE ISLAND', at: v3(17, -1, 147), radius: 7, waves: [['burrower', 'burrower', 'drone'], ['bomber', 'mine', 'mine'], ['heavy']] },
  // NORMAL's gate
  // The court's corridor, wall to wall: THE BULWARK stands across its far end (between you and the boss). Its three
  // eyes take turns: open, each burns its third of the corridor (the left and right lanes have the pillars in them)
  mission6: {
    name: 'THE BULWARK',
    at: v3(0, 0, -304.5),
    radius: 12,
    box: { x0: -7, x1: 7, z0: -318, z1: -291 },
    wall: { z: -318, x0: -7.5, x1: 7.5, height: 11, thick: 2.5, face: 1, eyes: [{ x: -4.67, up: 3.2 }, { x: 0, up: 7.4 }, { x: 4.67, up: 5.2 }] },
    waves: [],
    adds: ['hopper', 'hopper'],
  },
  // On the way to CLIP's island
  mission7: { name: 'THE GLITCH', at: v3(0, 6, -234), radius: 7, waves: [['splitter', 'splitter', 'mine', 'mine'], ['drone', 'drone', 'drone', 'burrower'], ['heavy', 'drone']] },
  // In the walker: a blockade across the road to SCALE
  walker: { name: 'THE BLOCKADE', at: v3(0, 2, 38), radius: 9, waves: [['rammer', 'rammer', 'rammer', 'bomber', 'bomber'], ['warden', 'warden', 'hopper', 'hopper', 'hopper'], ['heavy', 'heavy']] },
  // The last landing before VANTAGE
  vantage: { name: 'THE OVERLOOK', at: v3(107, 20, -277), radius: 7, waves: [['drone', 'drone', 'drone', 'drone'], ['hopper', 'hopper', 'hopper', 'bomber'], ['heavy']] },
  // The last of the yard before SPLINE
  railyard: { name: 'THE SWITCHYARD', at: v3(0, 0, -549), radius: 7, waves: [['rammer', 'rammer', 'hopper', 'hopper'], ['bomber', 'bomber', 'drone'], ['heavy']] },
  // MESH's hall
  mission8: { name: 'THE TROPHY HALL', at: v3(0, 8, -230), radius: 7, waves: [['warden', 'splitter', 'drone', 'drone'], ['burrower', 'mine', 'mine', 'bomber'], ['heavy', 'heavy']] },
  // CULL's last line
  mission9: { name: 'THE LAST LINE', at: v3(0, 0, -155), radius: 7, waves: [['drone', 'drone', 'drone', 'hopper', 'hopper', 'hopper'], ['warden', 'warden', 'bomber', 'mine', 'mine'], ['heavy', 'heavy', 'splitter']] },
};
