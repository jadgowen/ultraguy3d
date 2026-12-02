// Rivet's convoy (Mission 2, docs/story.md): his tow truck in front, Black Jared's food truck behind,
// driving a road of points across the industrial district. It stops at anything in the road (a
// barricade: shoot it down) and waits if you fall too far behind. From a `hold` point on (the
// bridge) it crawls, and the sim sends waves at it. Drones shoot it; if it's wrecked, the mission
// goes back to your last checkpoint. Pure logic.
import type { Box, Vec3 } from './collision';
import type { PathPoint } from './level';

export const CONVOY = {
  speed: 4, // m/s on the road
  holdSpeed: 1.3, // crawling across the bridge
  /** Distance between the two trucks along the road. */
  gap: 7,
  hp: 20,
  /** What one drone shot knocks off it (armoured: less than off you). */
  shotDamage: 1,
  /** It stops for a barricade this far ahead of the lead truck. */
  lookAhead: 4.5,
  /** ...and waits for you if you're this far behind it. */
  waitFor: 16,
  /** Each truck's half-size: across and along. */
  halfWidth: 1.05,
  halfLength: 2.4,
  height: 2.6,
};

export type VehicleKind = 'rivet' | 'jared';

export interface Vehicle {
  kind: VehicleKind;
  /** On the road (wheels). */
  pos: Vec3;
  /** Facing (0 = -Z). */
  yaw: number;
}

export interface Convoy {
  path: PathPoint[];
  /** Distance along the road at each point. */
  at: number[];
  /** How far along the road the lead truck is. */
  d: number;
  hp: number;
  started: boolean;
  moving: boolean;
  arrived: boolean;
  vehicles: Vehicle[];
  /** Seconds of the hit flash. */
  flash: number;
}

export function createConvoy(path: PathPoint[]): Convoy {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i].pos.x - path[i - 1].pos.x, path[i].pos.z - path[i - 1].pos.z));
  const c: Convoy = {
    path,
    at,
    d: Math.min(CONVOY.gap, at[at.length - 1]),
    hp: CONVOY.hp,
    started: false,
    moving: false,
    arrived: false,
    vehicles: [
      { kind: 'rivet', pos: { ...path[0].pos }, yaw: 0 },
      { kind: 'jared', pos: { ...path[0].pos }, yaw: 0 },
    ],
    flash: 0,
  };
  place(c);
  return c;
}

export const roadLength = (c: Convoy) => c.at[c.at.length - 1];

/** Where on the road distance `d` is, which way the road runs there, and which leg it's on. */
export function pointAt(c: Convoy, d: number): { pos: Vec3; yaw: number; leg: number } {
  const n = c.path.length;
  if (n === 1) return { pos: { ...c.path[0].pos }, yaw: 0, leg: 0 };
  const dd = Math.max(0, Math.min(roadLength(c), d));
  let i = 0;
  while (i < n - 2 && c.at[i + 1] < dd) i++;
  const a = c.path[i].pos, b = c.path[i + 1].pos;
  const len = c.at[i + 1] - c.at[i] || 1;
  const k = (dd - c.at[i]) / len;
  return {
    pos: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k },
    yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)),
    leg: i,
  };
}

function place(c: Convoy): void {
  c.vehicles.forEach((v, i) => {
    const p = pointAt(c, c.d - i * CONVOY.gap);
    v.pos = p.pos;
    v.yaw = p.yaw;
  });
}

/** Crawling: the lead truck is on a leg that starts at a hold point (the bridge). */
export function holding(c: Convoy): boolean {
  if (!c.started || c.arrived) return false;
  return c.path[pointAt(c, c.d).leg].hold;
}

/** Each truck's box (square-ish around it, good enough for shots and enemies). */
export function vehicleBoxes(c: Convoy): Box[] {
  return c.vehicles.map((v) => {
    const s = Math.abs(Math.sin(v.yaw)), co = Math.abs(Math.cos(v.yaw));
    const hx = co * CONVOY.halfWidth + s * CONVOY.halfLength;
    const hz = s * CONVOY.halfWidth + co * CONVOY.halfLength;
    return { min: { x: v.pos.x - hx, y: v.pos.y, z: v.pos.z - hz }, max: { x: v.pos.x + hx, y: v.pos.y + CONVOY.height, z: v.pos.z + hz } };
  });
}

/** The middle of each truck (what drones aim at). */
export const vehicleCentres = (c: Convoy): Vec3[] => c.vehicles.map((v) => ({ x: v.pos.x, y: v.pos.y + 1.3, z: v.pos.z }));

/**
 * One step. `blocked(from, to)`: is anything in the road between those points? `player`: where you
 * are (it waits for you). Returns 'arrived' the step it reaches the end of the road.
 */
export function stepConvoy(c: Convoy, dt: number, blocked: (from: Vec3, to: Vec3) => boolean, player: Vec3): 'arrived' | null {
  c.flash = Math.max(0, c.flash - dt);
  if (!c.started || c.arrived) {
    c.moving = false;
    return null;
  }
  const here = pointAt(c, c.d);
  const ahead = pointAt(c, c.d + CONVOY.lookAhead);
  // Waits for you if you're well behind it (measured along the way it's heading)
  const dir = { x: -Math.sin(here.yaw), z: -Math.cos(here.yaw) };
  const behind = (player.x - here.pos.x) * dir.x + (player.z - here.pos.z) * dir.z < -CONVOY.waitFor;
  c.moving = !blocked(here.pos, ahead.pos) && !behind;
  if (c.moving) c.d = Math.min(roadLength(c), c.d + (holding(c) ? CONVOY.holdSpeed : CONVOY.speed) * dt);
  place(c);
  if (c.d >= roadLength(c)) {
    c.arrived = true;
    c.moving = false;
    return 'arrived';
  }
  return null;
}

/** A hit. Returns true if that wrecked it. */
export function damageConvoy(c: Convoy, amount: number): boolean {
  if (c.hp <= 0) return false;
  c.hp = Math.max(0, c.hp - amount);
  c.flash = 0.15;
  return c.hp === 0;
}
