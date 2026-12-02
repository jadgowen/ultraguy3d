// The CLIP DASH (Mission 7's prize): CLIP's flicker, in a jump. In mid-air, press slide: a quick, flat dash
// where you're looking (or where the keys point). For that blink you're not quite there: enemy shots go
// through you, and so do glitch barriers (CLIP's walls, and anything else marked `glitch`). One per jump;
// landing gives it back. Pure: the sim asks when to start one and what you can pass through.
import type { Box } from './collision';
import { type PlayerInput, type PlayerState, bodyOf, wishDir } from './player';
import { bodyBox, boxesOverlap } from './collision';

export const CLIP_DASH = {
  speed: 17,
  time: 0.24,
  /** Shots still go through you for this long after it ends. */
  after: 0.12,
};

export interface ClipDashState {
  /** Seconds of the dash left (it's the player's own dash that moves him). */
  t: number;
  /** Seconds shots go through you (the dash, and a little after). */
  ghost: number;
  /** Used since you last stood on something. */
  used: boolean;
}

export function createClipDash(): ClipDashState {
  return { t: 0, ghost: 0, used: false };
}

/** Starts one if it can: in the air, a fresh slide press, not already dashing (or lunging), not knocked back. */
export function tryClipDash(c: ClipDashState, p: PlayerState, input: PlayerInput): boolean {
  if (!input.slidePressed || p.grounded || c.used || p.dash > 0 || p.stun > 0) return false;
  const wish = wishDir(p.yaw, input.moveX, input.moveZ);
  const l = Math.hypot(wish.x, wish.z);
  const dir = l > 0.2 ? { x: wish.x / l, z: wish.z / l } : { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
  p.dash = CLIP_DASH.time;
  p.dashVel = { x: dir.x * CLIP_DASH.speed, z: dir.z * CLIP_DASH.speed };
  p.vel = { x: p.dashVel.x, y: 0, z: p.dashVel.z };
  p.jumping = false;
  c.t = CLIP_DASH.time;
  c.ghost = CLIP_DASH.time + CLIP_DASH.after;
  c.used = true;
  return true;
}

/** Is any glitch barrier in his way right now (he's inside one)? */
export function insideGlitch(p: PlayerState, glitch: readonly Box[]): boolean {
  const box = bodyBox(p.pos, bodyOf(p));
  return glitch.some((g) => boxesOverlap(box, g));
}

/**
 * After the player's step. The dash runs out; but if it ends with him inside a barrier, it carries on
 * until he's through (never stuck in a wall). Landing gives the dash back.
 */
export function stepClipDash(c: ClipDashState, p: PlayerState, dt: number, glitch: readonly Box[]): void {
  c.ghost = Math.max(0, c.ghost - dt);
  if (c.t > 0) {
    c.t = Math.max(0, c.t - dt);
    if (c.t === 0 && insideGlitch(p, glitch) && (p.dashVel.x || p.dashVel.z)) {
      c.t = dt;
      p.dash = Math.max(p.dash, dt);
      c.ghost = Math.max(c.ghost, CLIP_DASH.after);
    }
    if (p.dash === 0) c.t = 0; // a real wall stopped it
  }
  if (p.grounded) c.used = false;
}

/** Can he pass through glitch barriers right now? */
export const phasing = (c: ClipDashState) => c.t > 0;
/** Do enemy shots go through him right now? */
export const ghosted = (c: ClipDashState) => c.ghost > 0;

