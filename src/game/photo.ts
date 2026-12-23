// PHOTO MODE's camera (src/play/photo.ts): where it flies, and how far it's let. Pure.
import { type Box, type Vec3, boxesOverlap } from './collision';

export const FLY = {
  /** Metres a second; and with SHIFT. */
  speed: 5, quick: 16,
  /** This far from where you stopped, and no further. */
  reach: 40,
  /** Wide to long (degrees), and how far it tips over. */
  wide: 95, long: 12, tip: 1.2,
  /** It's this big: it won't go into a wall. */
  size: 0.18,
};
export interface Fly { pos: Vec3; from: Vec3; yaw: number; pitch: number; roll: number; fov: number }
export interface FlyInput { x: number; y: number; z: number; turn: number; tilt: number; zoom: number; tip: number; quick: boolean }

/** How it's printed: CSS filters, so what's on the screen's what's in the picture. */
export const LOOKS = [
  { name: 'AS IT IS', css: '' },
  { name: 'WARM', css: 'sepia(0.28) saturate(1.35) contrast(1.05)' },
  { name: 'COLD', css: 'hue-rotate(-14deg) saturate(0.8) contrast(1.12) brightness(1.03)' },
  { name: 'NEWSPRINT', css: 'grayscale(1) contrast(1.45) brightness(1.08)' },
  { name: 'OLD PHOTO', css: 'sepia(0.85) contrast(0.92) brightness(1.06)' },
  { name: 'LOUD', css: 'saturate(1.9) contrast(1.15)' },
] as const;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export const startFly = (at: Vec3, yaw: number, pitch: number, fov: number): Fly => ({ pos: { x: at.x, y: at.y, z: at.z }, from: { x: at.x, y: at.y, z: at.z }, yaw, pitch, roll: 0, fov });

const inWall = (p: Vec3, solids: readonly Box[]): boolean => {
  const s = FLY.size, b: Box = { min: { x: p.x - s, y: p.y - s, z: p.z - s }, max: { x: p.x + s, y: p.y + s, z: p.z + s } };
  return solids.some((q) => boxesOverlap(b, q));
};

/** A frame of it. Forward's the way it's looking, up and down too. Slides along what's in its way, a side at a time. */
export function flown(f: Fly, i: FlyInput, dt: number, solids: readonly Box[]): void {
  const closer = f.fov / 70; // (zoomed in, it all goes slower)
  f.yaw += i.turn * closer;
  f.pitch = clamp(f.pitch + i.tilt * closer, -1.5, 1.5);
  f.roll = clamp(f.roll + i.tip * dt * 0.8, -FLY.tip, FLY.tip);
  f.fov = clamp(f.fov + i.zoom * 2.5, FLY.long, FLY.wide);
  const n = Math.max(1, Math.hypot(i.x, i.y, i.z)), v = ((i.quick ? FLY.quick : FLY.speed) * dt) / n, cp = Math.cos(f.pitch), sy = Math.sin(f.yaw), cy = Math.cos(f.yaw);
  const d: Vec3 = { x: (cy * i.x - sy * cp * i.z) * v, y: (i.y + Math.sin(f.pitch) * i.z) * v, z: (-sy * i.x - cy * cp * i.z) * v };
  // (it can start in something: hard up against a wall, say. Then it's let out)
  const stuck = inWall(f.pos, solids);
  for (const a of ['x', 'y', 'z'] as const) {
    const to = { ...f.pos, [a]: f.pos[a] + d[a] };
    if (stuck || !inWall(to, solids)) f.pos[a] = to[a];
  }
  const away = { x: f.pos.x - f.from.x, y: f.pos.y - f.from.y, z: f.pos.z - f.from.z }, far = Math.hypot(away.x, away.y, away.z);
  if (far > FLY.reach) for (const a of ['x', 'y', 'z'] as const) f.pos[a] = f.from[a] + (away[a] * FLY.reach) / far;
}
