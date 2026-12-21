// The Edge Blade (docs/story.md): EDGE's sword, once you've beaten him. A melee weapon on its own button.
//  - swing: press to cut in front of you. Press again inside the combo window for the next cut; the
//    third (an overhead) does double damage, and throws a wave of light ahead of you: a vertical slice that
//    flies on (BLADE.wave*), cutting what it passes. Then it rests (BLADE.cooldown) before the next string
//    of cuts, so it can't just be spammed into a boss.
//  - parry: a swing that meets an enemy shot just in front of you sends it back the way it came, as
//    your own shot.
//  - sword dash: press it mid-slide (or mid-Clip-Dash) and you cut through the dash: for a moment every
//    shot near you, from any side, goes back where it came from, and what you dash through is cut. One
//    per slide or dash, and it works while the blade rests: the deliberate, reliable parry.
//  - lunge: hold the button, and once it's charged let go: you dash forward, cutting through what you
//    pass.
// Pure logic: the sim asks what a swing hits.
import type { Vec3 } from './collision';

/** A parried shot: back at whoever fired it, as an Ultra Blast this many times as hard (8: enough for any common machine). */
export const PARRY = { power: 2 };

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
  /** The sword dash: how long it parries (all round you), how far, and what it does to what you pass. */
  sweepTime: 0.4,
  sweepReach: 2.8,
  sweepDamage: 2,
  /** The third cut's wave: launched this long after the press (as the overhead comes down), this fast, for this
   *  long; what it cuts (once each), and how big it is: as tall as him and more, and thin. */
  waveDelay: 0.2,
  waveSpeed: 24,
  waveLife: 0.6,
  waveDamage: 4,
  waveHalfHeight: 1.3,
  waveHalfWidth: 0.55,
};

/** The third cut's wave of light, flying on ahead of him. */
export interface SlashWave {
  pos: Vec3;
  /** Its heading (flat), and that as a yaw (for drawing it). */
  dir: { x: number; z: number };
  yaw: number;
  /** Seconds it's been flying. */
  t: number;
  /** What it's already cut. */
  hit: Set<unknown>;
}

/** Is `at` (a thing of `radius`) in the wave's path as it moves from `from` to its `pos`? */
export function waveCuts(w: SlashWave, from: Vec3, at: Vec3, radius: number): boolean {
  const dx = at.x - from.x, dz = at.z - from.z;
  const along = dx * w.dir.x + dz * w.dir.z;
  const step = Math.hypot(w.pos.x - from.x, w.pos.z - from.z);
  if (along < -radius || along > step + radius) return false;
  const across = Math.abs(-dx * w.dir.z + dz * w.dir.x);
  return across < BLADE.waveHalfWidth + radius && Math.abs(at.y - w.pos.y) < BLADE.waveHalfHeight + radius;
}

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
  /** Seconds of sword dash left (0: none). */
  sweep: number;
  /** What this sword dash has already cut (one hit each). */
  sweepHit: Set<unknown>;
  /** This slide or dash has had its sword dash. */
  sweepUsed: boolean;
  /** The press that started a sword dash is still held: it doesn't charge a lunge until let go. */
  swallow: boolean;
}

export function createBlade(): BladeState {
  return { since: 99, combo: 2, held: 0, lunge: 0, lungeHit: new Set(), cool: 0, open: false, sweep: 0, sweepHit: new Set(), sweepUsed: false, swallow: false };
}

export interface BladeOut {
  /** A swing started this step: its cut number (0-2), or null. */
  swing: number | null;
  /** A lunge started this step. */
  lunge: boolean;
  /** It's rested, and ready to cut again. */
  ready: boolean;
}

/**
 * The sword dash: while `dashing` (sliding, or in a Clip Dash), a press starts one, once per dash. Call it
 * before stepBlade, and don't pass that press on to it. Out of a dash, the next one can have one again.
 */
export function trySweep(s: BladeState, dashing: boolean, pressed: boolean): boolean {
  if (!dashing) {
    s.sweepUsed = false;
    return false;
  }
  if (!pressed || s.sweepUsed) return false;
  s.sweep = BLADE.sweepTime;
  s.sweepHit.clear();
  s.sweepUsed = true;
  s.swallow = true;
  return true;
}

/** One step of the button: swings on press, a lunge on release after a full charge. */
export function stepBlade(s: BladeState, dt: number, pressed: boolean, held: boolean): BladeOut {
  const out: BladeOut = { swing: null, lunge: false, ready: false };
  s.since += dt;
  s.sweep = Math.max(0, s.sweep - dt);
  if (s.swallow && !held) s.swallow = false;
  if (s.swallow) held = false;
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
/** Parrying: early in a swing, or a sword dash. */
export const parrying = (s: BladeState) => s.since < BLADE.parryTime || s.sweep > 0;

/** Is `target` (a point) in the cut from `eye`, looking along flat (yaw) `fx, fz`? */
export function inCut(eye: Vec3, yaw: number, target: Vec3, reach = BLADE.reach, extra = 0): boolean {
  const dx = target.x - eye.x, dy = target.y - eye.y, dz = target.z - eye.z;
  const flat = Math.hypot(dx, dz);
  if (flat > reach + extra || Math.abs(dy) > 2.2 + extra) return false;
  if (flat < 0.6 + extra) return true;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  return (dx * fx + dz * fz) / flat > Math.cos(BLADE.cone);
}
