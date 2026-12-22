// What a frame's events are heard by: where your ears are, and what else happened in the same one.
import type { SimEvent } from '../../game/sim';
import type { Vector3 } from 'three';

export interface Heard {
  /** All of this frame's. */
  events: readonly SimEvent[];
  /** Something new to shoot with, or wear: this frame. */
  gotWeapon: boolean;
  /** A charged shot (and how far charged). */
  chargeShot: { level: number } | undefined;
  charged: boolean;
  /** Where it's heard from: the camera. */
  ear: Vector3;
}
