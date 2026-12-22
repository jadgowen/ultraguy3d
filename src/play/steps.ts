// Between one step of the sim and the next: where he was, so he (and what's as quick as him) can be drawn part way.
import { sim } from './load';

/**
 * Where he was a step ago, to draw him in between: the sim steps at 120 a second and a frame takes two one
 * time and three the next, so drawn just where the last step left him, a run (and the camera on it) judders.
 * `blend.at`: how far into the next step this frame is (0..1).
 */
export const stepFrom = { x: 0, y: 0, z: 0 };

/** ...how far that step turned your view (a rail's bend), and where SPLINE was: they're drawn in between too. */
export const stepView = { yaw: 0, pitch: 0, ps: 0, head: { x: 0, y: 0, z: 0 } };
export const blend = { at: 1 };
/** Nothing's moving: he's drawn just where he is. */
export function holdStep(): void {
  Object.assign(stepFrom, { x: sim.player.pos.x, y: sim.player.pos.y, z: sim.player.pos.z });
  stepView.yaw = stepView.pitch = 0;
  if (sim.boss?.spline) Object.assign(stepView, { ps: sim.boss.spline.ps, head: { ...sim.boss.spline.head } });
}
