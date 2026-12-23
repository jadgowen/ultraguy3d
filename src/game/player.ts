// Player movement: platformer feel in first person. Pure logic, tested in tests/player.test.ts.
import { type Body, type Box, type Vec3, bodyBox, boxesOverlap, moveAndCollide, v3 } from './collision';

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
  airJumps: 1, // extra jumps in mid-air before you land again (the double jump)
  airJumpSpeed: 9, // a little lower than a ground jump: about 1.35 m
  maxFall: 32,
  slideSpeed: 12, // the slide: a quick low burst along the ground
  slideTime: 0.35,
  /** Walking into a ledge no higher than this, on the ground, steps him up onto it (stairs). */
  stepUp: 0.45,
  // In water, like the 2D game's: floaty, higher jumps, slow falls, a little slower to run.
  waterGravity: 0.5,
  waterMaxFall: 8,
  waterRun: 0.85,
  /** Deep water (Mission 3's caves): he can swim. Hold jump and he kicks, again and again, and up he goes; let go
   *  and he sinks, slowly. Slide, off the bottom, is a jet: a quick burst the way he's looking. Near the surface a
   *  kick's a leap, up out of it. */
  swim: false,
  swimRun: 1.08,
  swimFall: 4.6,
  stroke: { speed: 6.8, every: 0.32, leap: 10.4 },
  jet: { speed: 15, time: 0.32, wait: 0.85 },
  /** Faster than you run, in the air, you keep it (steer, but only slow if you hold back): the Viewport Gun's
   *  flings (Mission 8). Off elsewhere. And the air's drag on it then (m/s²). */
  airKeep: false,
  airDrag: 1.5,
  /** ...and flung this fast along (m/s), you're this much lighter: you soar (1: no lighter). */
  soar: 1,
  soarFrom: 12,
};
export type Tuning = typeof TUNING;

/** The player's box, from the feet up. */
export const PLAYER_BODY: Body = { lo: v3(-0.35, 0, -0.35), hi: v3(0.35, 1.7, 0.35) };
/** Low enough to slide through a 1 m gap. */
export const SLIDE_BODY: Body = { lo: v3(-0.35, 0, -0.35), hi: v3(0.35, 0.9, 0.35) };
export const EYE_HEIGHT = 1.55;
export const SLIDE_EYE_HEIGHT = 0.75;
export const MAX_PITCH = Math.PI / 2 - 0.01;

export interface PlayerInput {
  /** Strafe: -1 left .. 1 right. */
  moveX: number;
  /** Walk: -1 back .. 1 forward. */
  moveZ: number;
  jumpHeld: boolean;
  /** True only on the step the jump key went down. */
  jumpPressed: boolean;
  /** True only on the step the slide key went down. */
  slidePressed?: boolean;
}

export interface PlayerState {
  pos: Vec3; // feet
  vel: Vec3;
  yaw: number; // radians, 0 looks down -Z
  pitch: number;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  /** Mid-air jumps left; refilled on landing. */
  airJumps: number;
  /** Mid-air jumps he can make at all: 0 until he has the Vertex Boots (the double jump). */
  maxAirJumps: number;
  /** Rising from a jump that can still be cut short. */
  jumping: boolean;
  /** Seconds of knockback left: no control while it lasts. */
  stun: number;
  /** Seconds of slide left (0: not sliding). */
  slide: number;
  slideDir: { x: number; z: number };
  /** Waist-deep or more in water. */
  inWater: boolean;
  /** Seconds of a lunge left (the Edge Blade's charged swing): a fast, straight dash, air or ground. */
  dash: number;
  dashVel: { x: number; z: number };
  /** Swimming: seconds to his next kick; of a jet left; till he can jet again; and which way he jetted. */
  kick?: number;
  jet?: number;
  jetWait?: number;
  jetVel?: Vec3;
  /** Flung out of a viewport (Mission 8) and not down yet: the air keeps your speed (TUNING.airKeep). */
  flung?: boolean;
  /** Stairs: how far a step's just put him up (or down) at once. What draws him takes it, and eases it out. */
  stepped?: number;
  /** In Rivet's walker: its body, its cockpit's height, its middle (src/game/walker.ts). */
  big?: { body: Body; eye: number; chest: number };
}

export interface StepEvents {
  slid: boolean;
  jumped: boolean;
  /** The double jump, in mid-air. */
  airJumped: boolean;
  landed: boolean;
  /** Downward speed at the moment of landing. */
  landSpeed: number;
  /** Swimming: a kick; a jet. */
  stroked?: boolean;
  jetted?: boolean;
  /** Went into the water, or came out of it, this step. */
  splash: 'in' | 'out' | null;
}

export function createPlayer(spawn: Vec3, yaw = 0): PlayerState {
  return { pos: { ...spawn }, vel: v3(), yaw, pitch: 0, grounded: false, coyote: 0, jumpBuffer: 0, airJumps: TUNING.airJumps, maxAirJumps: TUNING.airJumps, jumping: false, stun: 0, slide: 0, slideDir: { x: 0, z: -1 }, inWater: false, dash: 0, dashVel: { x: 0, z: 0 } };
}

export function bodyOf(p: PlayerState): Body {
  if (p.big) return p.big.body;
  return p.slide > 0 ? SLIDE_BODY : PLAYER_BODY;
}

export function eyeHeight(p: PlayerState): number {
  if (p.big) return p.big.eye;
  return p.slide > 0 ? SLIDE_EYE_HEIGHT : EYE_HEIGHT;
}

/** Room to stand up here? (Sliding under something low, you can't until you're out.) */
export function canStand(p: PlayerState, solids: readonly Box[]): boolean {
  const box = bodyBox(p.pos, PLAYER_BODY);
  return !solids.some((s) => boxesOverlap(box, s));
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

/** Is this point inside any of the water? */
export function inWater(x: number, y: number, z: number, water: readonly Box[]): boolean {
  return water.some((w) => x > w.min.x && x < w.max.x && y > w.min.y && y < w.max.y && z > w.min.z && z < w.max.z);
}

/** Steps down: is there one under him, no further than `height`? Sets him on it (and says how far down it was). */
function stepDown(pos: Vec3, body: Body, height: number, solids: readonly Box[]): number {
  const to = { ...pos };
  if (!moveAndCollide(to, body, { x: 0, y: -height, z: 0 }, solids).hitY) return 0;
  const d = to.y - pos.y;
  pos.y = to.y;
  return d;
}

/**
 * A step up: from `from`, raised by up to `height` (if there's headroom), moved along `d`, then set back down
 * on whatever's under him. Null if he'd be in something, or wouldn't come down on anything.
 */
function tryStepUp(from: Vec3, body: Body, d: { x: number; z: number }, height: number, solids: readonly Box[]): Vec3 | null {
  const pos = { ...from };
  if (moveAndCollide(pos, body, { x: 0, y: height, z: 0 }, solids).hitY) return null;
  moveAndCollide(pos, body, { x: d.x, y: 0, z: d.z }, solids);
  const down = moveAndCollide(pos, body, { x: 0, y: -height - 0.02, z: 0 }, solids);
  if (!down.hitY || pos.y < from.y + 0.01) return null;
  return solids.some((s) => boxesOverlap(bodyBox(pos, body), s)) ? null : pos;
}

export function stepPlayer(
  p: PlayerState,
  input: PlayerInput,
  dt: number,
  solids: readonly Box[],
  t: Tuning = TUNING,
  water: readonly Box[] = [],
): StepEvents {
  const ev: StepEvents = { slid: false, jumped: false, airJumped: false, landed: false, landSpeed: 0, splash: null };
  const wasGrounded = p.grounded;
  const stunned = p.stun > 0;
  p.stun = Math.max(0, p.stun - dt);
  if (stunned) input = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false };

  p.jumpBuffer = input.jumpPressed ? t.jumpBuffer : Math.max(0, p.jumpBuffer - dt);
  p.coyote = p.grounded ? t.coyoteTime : Math.max(0, p.coyote - dt);

  // Slide: on the ground, along the keys (or straight ahead).
  const wet = p.inWater;
  const wish = wishDir(p.yaw, input.moveX, input.moveZ);
  const swim = t.swim && wet;
  p.kick = Math.max(0, (p.kick ?? 0) - dt);
  p.jet = Math.max(0, (p.jet ?? 0) - dt);
  p.jetWait = Math.max(0, (p.jetWait ?? 0) - dt);
  if (swim && input.slidePressed && !p.grounded && p.jetWait === 0) {
    // The way the keys point, up or down with where he's looking
    const l = Math.hypot(wish.x, wish.z), f = lookDir(p.yaw, p.pitch), flat = Math.hypot(f.x, f.z) || 1;
    const ahead = l === 0 ? 1 : (wish.x * f.x + wish.z * f.z) / (l * flat);
    const up = f.y * ahead, k = Math.sqrt(1 - up * up);
    const d = l > 0 ? { x: wish.x / l, z: wish.z / l } : { x: f.x / flat, z: f.z / flat };
    p.jetVel = { x: d.x * k * t.jet.speed, y: up * t.jet.speed, z: d.z * k * t.jet.speed };
    p.jet = t.jet.time;
    p.jetWait = t.jet.wait;
    ev.jetted = true;
  }
  if (input.slidePressed && p.grounded && p.slide === 0) {
    const l = Math.hypot(wish.x, wish.z);
    p.slideDir = l > 0 ? { x: wish.x / l, z: wish.z / l } : { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
    p.slide = t.slideTime;
    ev.slid = true;
  }
  const sliding = p.slide > 0;

  // Run: move the ground velocity toward where the keys point.
  const run = t.runSpeed * (swim ? t.swimRun : wet ? t.waterRun : 1);
  const tx = wish.x * run, tz = wish.z * run;
  const holding = wish.x !== 0 || wish.z !== 0;
  // Knocked back: the shove carries you; your keys don't.
  const rate = stunned ? 0 : (p.grounded ? (holding ? t.groundAccel : t.groundDecel) : t.airAccel) * dt;
  const dx = tx - p.vel.x, dz = tz - p.vel.z;
  const gap = Math.hypot(dx, dz);
  if (p.jet > 0 && p.jetVel) {
    p.vel.x = p.jetVel.x;
    p.vel.z = p.jetVel.z;
  } else if (p.dash > 0) {
    p.vel.x = p.dashVel.x;
    p.vel.z = p.dashVel.z;
  } else if (sliding) {
    p.vel.x = p.slideDir.x * t.slideSpeed;
    p.vel.z = p.slideDir.z * t.slideSpeed;
  } else if (t.airKeep && p.flung && !p.grounded && !stunned && Math.hypot(p.vel.x, p.vel.z) > run + 0.01) {
    // Flung: keep it, steer it, slow only by holding back (and a little drag)
    const s = Math.hypot(p.vel.x, p.vel.z);
    const nx = p.vel.x + wish.x * t.airAccel * dt, nz = p.vel.z + wish.z * t.airAccel * dt;
    const want = Math.max(run, Math.min(Math.hypot(nx, nz), s - t.airDrag * dt));
    const l = Math.hypot(nx, nz) || 1;
    p.vel.x = (nx / l) * want;
    p.vel.z = (nz / l) * want;
  } else if (gap <= rate) { p.vel.x = tx; p.vel.z = tz; }
  else { p.vel.x += (dx / gap) * rate; p.vel.z += (dz / gap) * rate; }

  // Jump (buffered press + coyote time), and cut it short when the key is let go.
  // Jumping out of a slide stops it, if there's room to stand.
  if (sliding && p.jumpBuffer > 0 && p.coyote > 0) {
    if (canStand(p, solids)) p.slide = 0;
    else p.jumpBuffer = 0;
  }
  if (p.jumpBuffer > 0 && p.coyote > 0) {
    p.vel.y = t.jumpSpeed;
    p.jumping = true;
    p.grounded = false;
    p.jumpBuffer = 0;
    p.coyote = 0;
    ev.jumped = true;
    p.kick = t.stroke.every;
  } else if (swim) {
    if (input.jumpHeld && !stunned && !sliding && p.kick === 0) {
      const top = !inWater(p.pos.x, p.pos.y + 1.7, p.pos.z, water) && !solids.some((s) => boxesOverlap(bodyBox({ ...p.pos, y: p.pos.y + 0.7 }, PLAYER_BODY), s));
      p.vel.y = Math.max(p.vel.y, top ? t.stroke.leap : t.stroke.speed);
      p.kick = t.stroke.every;
      p.jumping = false;
      p.jumpBuffer = 0;
      ev.stroked = true;
    }
  } else if (input.jumpPressed && !sliding && p.coyote === 0 && p.airJumps > 0 && p.maxAirJumps > 0) {
    // Double jump: a fresh press in mid-air (past coyote time) jumps again.
    p.vel.y = t.airJumpSpeed;
    p.jumping = true;
    p.airJumps--;
    p.jumpBuffer = 0;
    ev.airJumped = true;
  }
  if (p.jumping && !input.jumpHeld && p.vel.y > 0) {
    p.vel.y *= t.jumpCut;
    p.jumping = false;
  }

  if (p.dash > 0) p.vel.y = Math.max(p.vel.y, 0); // a lunge holds you up
  const soaring = t.airKeep && p.flung && !p.grounded && Math.hypot(p.vel.x, p.vel.z) > t.soarFrom;
  p.vel.y = Math.max(p.vel.y - t.gravity * (wet ? t.waterGravity : soaring ? t.soar : 1) * dt, -(swim ? t.swimFall : wet ? t.waterMaxFall : t.maxFall));
  if (p.jet > 0 && p.jetVel) p.vel.y = p.jetVel.y;
  const fallSpeed = -p.vel.y;

  const from = { ...p.pos };
  let hit = moveAndCollide(p.pos, bodyOf(p), { x: p.vel.x * dt, y: p.vel.y * dt, z: p.vel.z * dt }, solids);
  // Stairs: on the ground, walking into a step no higher than `stepUp`, up he goes onto it
  if ((hit.hitX || hit.hitZ) && wasGrounded && p.vel.y <= 0 && t.stepUp > 0) {
    const up = tryStepUp(from, bodyOf(p), { x: p.vel.x * dt, z: p.vel.z * dt }, t.stepUp, solids);
    if (up && Math.hypot(up.x - from.x, up.z - from.z) > Math.hypot(p.pos.x - from.x, p.pos.z - from.z) + 1e-4) {
      p.stepped = (p.stepped ?? 0) + up.y - from.y;
      p.pos = up;
      hit = { hitX: false, hitY: true, hitZ: false };
      p.vel.y = -0.001; // (landed on the step)
    }
  }
  // ...and down again: walking off one onto the next, he keeps his feet on them (he doesn't fall down the flight)
  if (wasGrounded && !hit.hitY && p.vel.y <= 0 && !ev.jumped && !p.big && !swim && !p.flung && p.dash === 0 && !stunned && t.stepUp > 0) {
    const d = stepDown(p.pos, bodyOf(p), t.stepUp, solids);
    if (d) {
      p.stepped = (p.stepped ?? 0) + d;
      hit = { ...hit, hitY: true };
      p.vel.y = -0.001;
    }
  }
  if (hit.hitX) p.vel.x = 0;
  if (hit.hitZ) p.vel.z = 0;
  if (p.dash > 0) {
    p.dash = Math.max(0, p.dash - dt);
    if (hit.hitX || hit.hitZ) p.dash = 0;
    if (p.dash === 0) { p.vel.x *= 0.35; p.vel.z *= 0.35; }
  }
  if (hit.hitY) {
    p.grounded = p.vel.y < 0;
    p.vel.y = 0;
    p.jumping = false;
  } else {
    p.grounded = false;
  }
  if (p.vel.y <= 0) p.jumping = false;
  if (p.grounded) p.airJumps = Math.min(t.airJumps, p.maxAirJumps);

  const nowWet = inWater(p.pos.x, p.pos.y + 0.9, p.pos.z, water);
  if (!nowWet) p.jet = 0;
  if (nowWet !== p.inWater) ev.splash = nowWet ? 'in' : 'out';
  p.inWater = nowWet;

  // The slide runs out, or ends at a wall or a ledge, but never under something too low to stand.
  if (p.slide > 0) {
    p.slide = Math.max(0, p.slide - dt);
    const ended = p.slide === 0 || hit.hitX || hit.hitZ || !p.grounded;
    // Still under something low? Keep sliding until you're out.
    if (ended) p.slide = canStand(p, solids) ? 0 : dt;
    // (Up against something in there: whichever way you push, so there's always a way back out)
    if (ended && p.slide > 0 && (hit.hitX || hit.hitZ) && holding) {
      const l = Math.hypot(wish.x, wish.z);
      p.slideDir = { x: wish.x / l, z: wish.z / l };
    }
  }

  if (p.grounded && !wasGrounded) {
    ev.landed = true;
    ev.landSpeed = fallSpeed;
    p.flung = false;
  }
  return ev;
}
