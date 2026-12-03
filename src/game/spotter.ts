// RAY's spotters (Mission 4): lens masts in the canyon city, relaying RAY's sight out past where it can
// see from its tower. Each sweeps a beam you can see over its own patch of street, there and back across
// an arc, landing a fixed way out from the mast (so right under it is safe: it can't look straight down).
// Step into the beam where it has a clear line to you and it locks on: the beam turns red and tracks you,
// and a moment later RAY fires down it. Break the line first (into cover) and the shot hits that. Being
// seen also sounds the alarm: CULL's machines sleeping nearby wake. Shoot a spotter and it's gone.
// Pure logic: the sim calls in here.
import type { Vec3 } from './collision';
import type { Sight } from './ray';

export const SPOTTER = {
  hp: 4,
  radius: 0.7,
  /** How far out from the mast its beam lands (m), by default. */
  reach: 11,
  /** How wide it sweeps (radians, all of it), by default. */
  arc: 1.8,
  /** How fast it sweeps (radians a second). */
  turn: 0.55,
  /** You're in the beam within this angle of it (radians), or this close to where it lands. */
  cone: 0.07,
  spot: 2.2,
  lockTime: 1.4,
  /** Out of its sight this long while it's locked on, and it gives up. */
  lose: 0.5,
  cool: 2,
  damage: 6,
  /** Sleeping machines this close to a spotter that sees you wake up. */
  alarmRange: 30,
  contactDamage: 2,
};

export interface SpotterState {
  /** Where the middle of its sweep points (yaw: 0 is up the map, -Z). */
  yaw0: number;
  arc: number;
  reach: number;
  /** How high the street under its beam is. */
  ground: number;
  /** Where it's pointing in its sweep, from the middle. */
  off: number;
  dirn: 1 | -1;
  look: 'sweep' | 'lock' | 'cool';
  lookT: number;
  lost: number;
  /** Where the beam lands right now. */
  gaze: Vec3;
}

export interface SpotterOut {
  spotted: boolean;
  lost: boolean;
  snipe: { from: Vec3; to: Vec3; hit: boolean; group?: string } | null;
}

export interface SpotterContext {
  chest: Vec3;
  feet: Vec3;
  sight: (a: Vec3, b: Vec3) => Sight;
}

/** Where its beam lands when it points this way (from the lens at `at`). */
function landing(s: SpotterState, at: Vec3, yaw: number): Vec3 {
  return { x: at.x - Math.sin(yaw) * s.reach, y: s.ground, z: at.z - Math.cos(yaw) * s.reach };
}

export function createSpotter(at: Vec3, yaw0 = 0, arc = SPOTTER.arc, reach = SPOTTER.reach, ground = 0): SpotterState {
  const s: SpotterState = { yaw0, arc, reach, ground, off: 0, dirn: 1, look: 'sweep', lookT: 0, lost: 0, gaze: { x: 0, y: 0, z: 0 } };
  s.gaze = landing(s, at, yaw0);
  return s;
}

/** Are you in the beam: close to its line, or near where it lands? */
export function inSpotBeam(s: SpotterState, eye: Vec3, chest: Vec3, feet: Vec3): boolean {
  const g = { x: s.gaze.x - eye.x, y: s.gaze.y - eye.y, z: s.gaze.z - eye.z };
  const c = { x: chest.x - eye.x, y: chest.y - eye.y, z: chest.z - eye.z };
  const gl = Math.hypot(g.x, g.y, g.z) || 1;
  const cl = Math.hypot(c.x, c.y, c.z) || 1;
  // Only along the beam as far as it goes (not behind where it lands)
  if (cl < gl + 1 && (g.x * c.x + g.y * c.y + g.z * c.z) / (gl * cl) > Math.cos(SPOTTER.cone)) return true;
  return Math.hypot(s.gaze.x - feet.x, s.gaze.z - feet.z) < SPOTTER.spot && Math.abs(s.ground - feet.y) < 2.5;
}

/** One step of a spotter whose lens is at `eye`. Its facing (for drawing) comes back too. */
export function stepSpotter(s: SpotterState, eye: Vec3, dt: number, ctx: SpotterContext): SpotterOut & { yaw: number } {
  const out: SpotterOut = { spotted: false, lost: false, snipe: null };
  s.lookT += dt;
  switch (s.look) {
    case 'sweep': {
      s.off += s.dirn * SPOTTER.turn * dt;
      if (Math.abs(s.off) >= s.arc / 2) {
        s.off = Math.sign(s.off) * (s.arc / 2);
        s.dirn = s.dirn === 1 ? -1 : 1;
      }
      // Back toward the sweep's line after a lock (it drifts back from wherever it was looking)
      const want = landing(s, eye, s.yaw0 + s.off);
      const k = Math.min(1, 6 * dt);
      s.gaze.x += (want.x - s.gaze.x) * k;
      s.gaze.y += (want.y - s.gaze.y) * k;
      s.gaze.z += (want.z - s.gaze.z) * k;
      if (inSpotBeam(s, eye, ctx.chest, ctx.feet) && ctx.sight(eye, ctx.chest).clear) {
        s.look = 'lock';
        s.lookT = 0;
        s.lost = 0;
        out.spotted = true;
      }
      break;
    }
    case 'lock': {
      const k = Math.min(1, 9 * dt);
      s.gaze.x += (ctx.chest.x - s.gaze.x) * k;
      s.gaze.y += (ctx.chest.y - s.gaze.y) * k;
      s.gaze.z += (ctx.chest.z - s.gaze.z) * k;
      const seen = ctx.sight(eye, ctx.chest);
      s.lost = seen.clear ? 0 : s.lost + dt;
      if (s.lost >= SPOTTER.lose) {
        s.look = 'sweep';
        s.lookT = 0;
        out.lost = true;
        break;
      }
      if (s.lookT < SPOTTER.lockTime) break;
      out.snipe = seen.clear
        ? { from: { ...eye }, to: { ...ctx.chest }, hit: true }
        : { from: { ...eye }, to: seen.at, hit: false, ...(seen.group ? { group: seen.group } : {}) };
      s.look = 'cool';
      s.lookT = 0;
      break;
    }
    case 'cool':
      if (s.lookT >= SPOTTER.cool) {
        s.look = 'sweep';
        s.lookT = 0;
      }
      break;
  }
  return { ...out, yaw: Math.atan2(-(s.gaze.x - eye.x), -(s.gaze.z - eye.z)) };
}
