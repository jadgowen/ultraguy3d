// The Edge Blade (docs/story.md): EDGE's sword, once you've beaten him. A melee weapon on its own button.
//  - swing: press to cut in front of you. Press again inside the combo window for the next cut; the
//    third does double damage.
//  - parry: a swing that meets an enemy shot just in front of you sends it back the way it came, as
//    your own shot.
//  - lunge: hold the button, and once it's charged let go: you dash forward, cutting through what you
//    pass.
// Pure logic: the sim asks what a swing hits.
import type { Vec3 } from './collision';

export const BLADE = {
  reach: 2.8,
  /** Half-angle of the cut, either side of where you look. */
  cone: 1.2,
  damage: [2, 2, 4],
  /** Time between cuts you can't cut again in, and the window after it to carry the combo on. */
  swingTime: 0.22,
  comboWindow: 0.45,
  /** A swing parries shots this long after it starts, this close. */
  parryTime: 0.22,
  parryReach: 2.4,
  /** Hold this long for a lunge. */
  chargeTime: 0.6,
  lungeSpeed: 20,
  lungeTime: 0.28,
  lungeDamage: 6,
  /** Damage to barricades, per cut. */
  breakDamage: 2,
};

export interface BladeState {
  /** Seconds since the last swing started (big when idle). */
  since: number;
  /** Which cut of the combo the last swing was (0, 1, 2). */
  combo: number;
  /** Seconds the button has been held (for the lunge). */
  held: number;
  /** Seconds of lunge left. */
  lunge: number;
  /** What this lunge has already hit (one hit each). */
  lungeHit: Set<unknown>;
}

export function createBlade(): BladeState {
  return { since: 99, combo: 2, held: 0, lunge: 0, lungeHit: new Set() };
}

export interface BladeOut {
  /** A swing started this step: its cut number (0-2), or null. */
  swing: number | null;
  /** A lunge started this step. */
  lunge: boolean;
}

/** One step of the button: swings on press, a lunge on release after a full charge. */
export function stepBlade(s: BladeState, dt: number, pressed: boolean, held: boolean): BladeOut {
  const out: BladeOut = { swing: null, lunge: false };
  s.since += dt;
  s.lunge = Math.max(0, s.lunge - dt);
  if (s.lunge === 0) s.lungeHit.clear();
  if (pressed && s.since >= BLADE.swingTime) {
    s.combo = s.since <= BLADE.swingTime + BLADE.comboWindow ? (s.combo + 1) % 3 : 0;
    s.since = 0;
    out.swing = s.combo;
  }
  if (held) s.held += dt;
  else {
    if (s.held >= BLADE.chargeTime) {
      s.lunge = BLADE.lungeTime;
      s.lungeHit.clear();
      s.combo = 2;
      s.since = 0;
      out.lunge = true;
    }
    s.held = 0;
  }
  return out;
}

export const bladeCharged = (s: BladeState) => s.held >= BLADE.chargeTime;
/** Parrying: early in a swing. */
export const parrying = (s: BladeState) => s.since < BLADE.parryTime;

/** Is `target` (a point) in the cut from `eye`, looking along flat (yaw) `fx, fz`? */
export function inCut(eye: Vec3, yaw: number, target: Vec3, reach = BLADE.reach, extra = 0): boolean {
  const dx = target.x - eye.x, dy = target.y - eye.y, dz = target.z - eye.z;
  const flat = Math.hypot(dx, dz);
  if (flat > reach + extra || Math.abs(dy) > 2.2 + extra) return false;
  if (flat < 0.6 + extra) return true;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  return (dx * fx + dz * fz) / flat > Math.cos(BLADE.cone);
}
