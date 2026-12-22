// The cannon's heat, shown on the barrel in third person as in first: dark when cool, orange then red as
// it heats, blinking red while it vents, red-hot and pulsing in OVERDRIVE.
import * as THREE from 'three';
import { throb } from './calm';

export interface Heat {
  heat: number;
  overheated: boolean;
  overdrive: boolean;
  time: number;
}

const HOT = new THREE.Color('#ff6a1a');

/** Sets `glow` (an emissive colour) for the heat; false when it's cool and something else may glow. */
export function heatGlow(glow: THREE.Color, h: Heat): boolean {
  if (h.overdrive) glow.set('#ff3010').multiplyScalar(0.7 + 0.3 * throb(h.time, 30));
  else if (h.overheated) glow.set(Math.floor(h.time * 8) % 2 ? '#ff2a10' : '#601000');
  else if (h.heat >= 0.25) glow.set('#000000').lerp(HOT, ((h.heat - 0.25) / 0.75) * 0.9);
  else return false;
  return true;
}
