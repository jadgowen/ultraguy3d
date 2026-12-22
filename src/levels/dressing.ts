// Each place's dressing, as boxes (dressing.json: x0 y0 z0 x1 y1 z1 each, measured off the models). The Hauler's is in
// parts (`home:base`, and one for each neighbour who might be there: src/levels/hauler.ts).
import type { Box } from '../game/collision';
import DRESSING from './dressing.json';

export const dressing = (id: string): Box[] =>
  ((DRESSING as Record<string, number[][]>)[id] ?? []).map(([x0, y0, z0, x1, y1, z1]) => ({ min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } }));
