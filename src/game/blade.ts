// The Edge Blade (docs/story.md): EDGE's sword, once you've beaten him. A melee weapon on its own button.
//  - swing: press to cut in front of you. Press again inside the combo window for the next cut; the
//    third does double damage. Then it rests (BLADE.cooldown) before the next string of cuts, so it
//    can't just be spammed into a boss.
//  - parry: a swing that meets an enemy shot just in front of you sends it back the way it came, as
//    your own shot. While the blade rests, a tap is still a parry: a flick of the blade that sends shots
//    back but cuts nothing, and doesn't touch the rest (its own short reset stops it being mashed into
//    a wall). Holding, while it rests, does nothing: only a tap parries.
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
  /** Seconds from a string's last cut (its third, the last before the window ran out, or a lunge) to the next. */
  cooldown: 2,
  /** A parry flick (a tap while it rests) can't come again for this long. */
  flickReset: 0.35,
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
  /** Seconds before it can cut again (after a string of cuts). */
  cool: number;
  /** A string of cuts is going (the combo window's open). */
  open: boolean;
  /** Seconds since the last parry flick (big when none). */
  flick: number;
}

export function createBlade(): BladeState {
  return { since: 99, combo: 2, held: 0, lunge: 0, lungeHit: new Set(), cool: 0, open: false, flick: 99 };
}

export interface BladeOut {
  /** A swing started this step: its cut number (0-2), or null. */
  swing: number | null;
  /** A lunge started this step. */
  lunge: boolean;
  /** It's rested, and ready to cut again. */
  ready: boolean;
  /** A tap while it rests: a parry flick (no cut). */
  flick: boolean;
}

/** One step of the button: swings on press, a lunge on release after a full charge. */
export function stepBlade(s: BladeState, dt: number, pressed: boolean, held: boolean): BladeOut {
  const out: BladeOut = { swing: null, lunge: false, ready: false, flick: false };
  s.since += dt;
  s.flick += dt;
  s.lunge = Math.max(0, s.lunge - dt);
  if (s.lunge === 0) s.lungeHit.clear();
  if (s.cool > 0) {
    s.cool = Math.max(0, s.cool - dt);
    out.ready = s.cool === 0;
  }
  // The window ran out before a third cut: the string's over, rest (counted from its last cut)
  if (s.open && s.since > BLADE.swingTime + BLADE.comboWindow) {
    s.open = false;
    s.cool = Math.max(0, BLADE.cooldown - s.since);
    out.ready = s.cool === 0;
  }
  // Resting: a tap is a parry flick
  if (pressed && s.cool > 0 && s.flick >= BLADE.flickReset && s.since >= BLADE.parryTime) {
    s.flick = 0;
    out.flick = true;
  }
  if (pressed && s.cool === 0 && s.since >= BLADE.swingTime) {
    s.combo = s.open ? (s.combo + 1) % 3 : 0;
    s.since = 0;
    out.swing = s.combo;
    s.open = s.combo < 2;
    if (s.combo === 2) s.cool = BLADE.cooldown; // the third: that's the string
  }
  if (held && s.cool === 0) s.held += dt;
  else {
    if (s.held >= BLADE.chargeTime && s.cool === 0) {
      s.lunge = BLADE.lungeTime;
      s.lungeHit.clear();
      s.combo = 2;
      s.since = 0;
      s.open = false;
      s.cool = BLADE.cooldown + BLADE.lungeTime;
      out.lunge = true;
    }
    s.held = 0;
  }
  return out;
}

export const bladeCharged = (s: BladeState) => s.held >= BLADE.chargeTime;
/** Parrying: early in a swing. */
/** Parrying: early in a swing, or a flick. */
export const parrying = (s: BladeState) => s.since < BLADE.parryTime || s.flick < BLADE.parryTime;

/** Is `target` (a point) in the cut from `eye`, looking along flat (yaw) `fx, fz`? */
export function inCut(eye: Vec3, yaw: number, target: Vec3, reach = BLADE.reach, extra = 0): boolean {
  const dx = target.x - eye.x, dy = target.y - eye.y, dz = target.z - eye.z;
  const flat = Math.hypot(dx, dz);
  if (flat > reach + extra || Math.abs(dy) > 2.2 + extra) return false;
  if (flat < 0.6 + extra) return true;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  return (dx * fx + dz * fz) / flat > Math.cos(BLADE.cone);
}
