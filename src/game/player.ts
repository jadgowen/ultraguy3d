// Player movement: platformer feel in first person. Pure logic, tested in tests/player.test.ts.
import { type Body, type Box, type Vec3, moveAndCollide, v3 } from './collision';

export const TUNING = {
  runSpeed: 7, // m/s
  groundAccel: 70, // m/s² toward the wished velocity: snappy starts
  groundDecel: 60, // m/s² when no key is held: snappy stops
  airAccel: 30, // still steerable mid-jump, like Ultraguy
  gravity: 30,
  jumpSpeed: 10, // full hold: about 1.67 m high
  jumpCut: 0.45, // let go of jump while rising and the rise is cut to this: short hops
  coyoteTime: 0.1, // seconds after walking off a ledge you can still jump
  jumpBuffer: 0.12, // seconds a jump press is remembered before landing
  maxFall: 32,
};
export type Tuning = typeof TUNING;

/** The player's box, from the feet up. */
export const PLAYER_BODY: Body = { lo: v3(-0.35, 0, -0.35), hi: v3(0.35, 1.7, 0.35) };
export const EYE_HEIGHT = 1.55;
export const MAX_PITCH = Math.PI / 2 - 0.01;

export interface PlayerInput {
  /** Strafe: -1 left .. 1 right. */
  moveX: number;
  /** Walk: -1 back .. 1 forward. */
  moveZ: number;
  jumpHeld: boolean;
  /** True only on the step the jump key went down. */
  jumpPressed: boolean;
}

export interface PlayerState {
  pos: Vec3; // feet
  vel: Vec3;
  yaw: number; // radians, 0 looks down -Z
  pitch: number;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  /** Rising from a jump that can still be cut short. */
  jumping: boolean;
  /** Seconds of knockback left: no control while it lasts. */
  stun: number;
}

export interface StepEvents {
  jumped: boolean;
  landed: boolean;
  /** Downward speed at the moment of landing. */
  landSpeed: number;
}

export function createPlayer(spawn: Vec3, yaw = 0): PlayerState {
  return { pos: { ...spawn }, vel: v3(), yaw, pitch: 0, grounded: false, coyote: 0, jumpBuffer: 0, jumping: false, stun: 0 };
}

export function applyLook(p: PlayerState, dx: number, dy: number, sensitivity: number): void {
  p.yaw -= dx * sensitivity;
  p.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, p.pitch - dy * sensitivity));
}

/** Unit-or-shorter ground direction for the held keys, turned by yaw. */
export function wishDir(yaw: number, moveX: number, moveZ: number): { x: number; z: number } {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  // forward = (-sin, -cos), right = (cos, -sin)
  let x = -s * moveZ + c * moveX;
  let z = -c * moveZ - s * moveX;
  const l = Math.hypot(x, z);
  if (l > 1) { x /= l; z /= l; }
  return { x, z };
}

/** Facing direction (unit) including pitch. */
export function lookDir(yaw: number, pitch: number): Vec3 {
  const cp = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
}

export function stepPlayer(
  p: PlayerState,
  input: PlayerInput,
  dt: number,
  solids: readonly Box[],
  t: Tuning = TUNING,
): StepEvents {
  const ev: StepEvents = { jumped: false, landed: false, landSpeed: 0 };
  const wasGrounded = p.grounded;
  const stunned = p.stun > 0;
  p.stun = Math.max(0, p.stun - dt);
  if (stunned) input = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false };

  p.jumpBuffer = input.jumpPressed ? t.jumpBuffer : Math.max(0, p.jumpBuffer - dt);
  p.coyote = p.grounded ? t.coyoteTime : Math.max(0, p.coyote - dt);

  // Run: move the ground velocity toward where the keys point.
  const wish = wishDir(p.yaw, input.moveX, input.moveZ);
  const tx = wish.x * t.runSpeed, tz = wish.z * t.runSpeed;
  const holding = wish.x !== 0 || wish.z !== 0;
  // Knocked back: the shove carries you; your keys don't.
  const rate = stunned ? 0 : (p.grounded ? (holding ? t.groundAccel : t.groundDecel) : t.airAccel) * dt;
  const dx = tx - p.vel.x, dz = tz - p.vel.z;
  const gap = Math.hypot(dx, dz);
  if (gap <= rate) { p.vel.x = tx; p.vel.z = tz; }
  else { p.vel.x += (dx / gap) * rate; p.vel.z += (dz / gap) * rate; }

  // Jump (buffered press + coyote time), and cut it short when the key is let go.
  if (p.jumpBuffer > 0 && p.coyote > 0) {
    p.vel.y = t.jumpSpeed;
    p.jumping = true;
    p.grounded = false;
    p.jumpBuffer = 0;
    p.coyote = 0;
    ev.jumped = true;
  }
  if (p.jumping && !input.jumpHeld && p.vel.y > 0) {
    p.vel.y *= t.jumpCut;
    p.jumping = false;
  }

  p.vel.y = Math.max(p.vel.y - t.gravity * dt, -t.maxFall);
  const fallSpeed = -p.vel.y;

  const hit = moveAndCollide(p.pos, PLAYER_BODY, { x: p.vel.x * dt, y: p.vel.y * dt, z: p.vel.z * dt }, solids);
  if (hit.hitX) p.vel.x = 0;
  if (hit.hitZ) p.vel.z = 0;
  if (hit.hitY) {
    p.grounded = p.vel.y < 0;
    p.vel.y = 0;
    p.jumping = false;
  } else {
    p.grounded = false;
  }
  if (p.vel.y <= 0) p.jumping = false;

  if (p.grounded && !wasGrounded) {
    ev.landed = true;
    ev.landSpeed = fallSpeed;
  }
  return ev;
}
