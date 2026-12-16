// Gravity bands (Mission 6, out on NORMAL's walkways: its pull leaking out of the rooms). A band is a box of
// air where down isn't down: while it's lit, whoever's in it is pushed along it (sideways, off a walkway
// with no rails; or back, against you), or lifted up it (a column you step off into and ride up). Some
// are always lit; some pulse, with a flicker of warning before they come on. Pure logic: the sim pushes,
// src/render/drifts.ts draws them.
import type { Box, Vec3 } from './collision';

export const DRIFT = {
  /** Seconds of flicker before a pulsing band comes on. */
  warn: 0.6,
};

export interface DriftSpec {
  box: Box;
  /** Metres a second: sideways or back (y 0), or up a lift (y > 0, how fast it takes you up). */
  push: Vec3;
  /** A pulsing band: lit `on` seconds, dark `off`, starting `at` seconds into its cycle. (None: always lit.) */
  cycle?: { on: number; off: number; at?: number };
}

/** Lit, about to be (flickering), or dark, at `time`. */
export function driftState(d: DriftSpec, time: number): 'on' | 'warn' | 'off' {
  if (!d.cycle) return 'on';
  const { on, off, at = 0 } = d.cycle;
  const k = (((time + at) % (on + off)) + on + off) % (on + off);
  if (k < on) return 'on';
  return k > on + off - DRIFT.warn ? 'warn' : 'off';
}

/** The lit band you're in (feet to chest), if any. */
export function driftAt(drifts: readonly DriftSpec[], pos: Vec3, time: number): DriftSpec | null {
  for (const d of drifts) {
    const b = d.box;
    if (pos.x > b.min.x && pos.x < b.max.x && pos.z > b.min.z && pos.z < b.max.z && pos.y + 0.9 > b.min.y && pos.y < b.max.y && driftState(d, time) === 'on') return d;
  }
  return null;
}
