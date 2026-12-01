// Shutter doors: open as you walk up, slide shut behind you once you're through, then lock.
import type { Box, Vec3 } from './collision';
import type { DoorSpec } from './level';
import { PLAYER_BODY } from './player';

export const DOOR = {
  openTime: 0.6, // seconds to slide fully open (or shut)
  trigger: 1.2, // opens when you're this close to its face
  passed: 1.0, // shuts once you're this far past it
};

export type DoorState = 'closed' | 'opening' | 'open' | 'closing' | 'locked';

export interface Door {
  spec: DoorSpec;
  /** 0 shut .. 1 fully open (slid up out of the way). */
  open: number;
  state: DoorState;
  /** Which side you came from: +1 or -1 along the door's axis. */
  side: number;
}

export function createDoor(spec: DoorSpec): Door {
  return { spec, open: 0, state: 'closed', side: 0 };
}

/** The door's solid part right now (it slides up), or null when fully open. */
export function doorSolid(d: Door): Box | null {
  if (d.open >= 1) return null;
  const { min, max } = d.spec.box;
  return { min: { ...min, y: min.y + (max.y - min.y) * d.open }, max: { ...max } };
}

/** Where the player is relative to the door: signed distance from its middle along its axis, and whether they're in the doorway. */
function relate(d: Door, feet: Vec3): { along: number; gap: number; inDoorway: boolean } {
  const { min, max } = d.spec.box;
  const a = d.spec.axis;
  const across = a === 'z' ? 'x' : 'z';
  const mid = (min[a] + max[a]) / 2;
  const along = feet[a] - mid;
  const gap = Math.abs(along) - (max[a] - min[a]) / 2 - PLAYER_BODY.hi[a];
  const inDoorway = feet[across] > min[across] && feet[across] < max[across] && feet.y > min.y - 0.5 && feet.y < max.y;
  return { along, gap, inDoorway };
}

/** Advances a door. Returns what it just started doing, for sounds and banners. */
export function stepDoor(d: Door, dt: number, feet: Vec3): 'opening' | 'closing' | 'locked' | null {
  const rate = dt / DOOR.openTime;
  const { along, gap, inDoorway } = relate(d, feet);
  switch (d.state) {
    case 'closed':
      if (inDoorway && gap < DOOR.trigger) {
        d.state = 'opening';
        d.side = Math.sign(along) || 1;
        return 'opening';
      }
      return null;
    case 'opening':
      d.open = Math.min(1, d.open + rate);
      if (d.open === 1) d.state = 'open';
      return null;
    case 'open':
      if (Math.sign(along) === -d.side && gap > DOOR.passed) {
        d.state = 'closing';
        return 'closing';
      }
      return null;
    case 'closing':
      d.open = Math.max(0, d.open - rate);
      if (d.open > 0) return null;
      d.state = 'locked';
      return 'locked';
    case 'locked':
      return null;
  }
}
