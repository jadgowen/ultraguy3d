// A walker that plays the fight: it reads SCALE's warnings and gets out of the way (a jump and the boosters for the
// sweep, the rings and the wall; a dash across the lance and out from under the tower and the hammers), and shoots
// what's there to be shot the rest of the time. `skill` 0..1: how often it gets out of the way in time.
import type { Vec3 } from '../src/game/collision';
import { AXES, SCALE, handlePos, scaleCentre, scaleHandleUp } from '../src/game/scale';
import type { Sim, SimInput } from '../src/game/sim';
import { DT, idle } from './cityBot';

export function aimAt(sim: Sim, c: Vec3): void {
  const e = sim.eye();
  sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
  sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
}
/** Move this way (world), whichever way it's looking. */
export function toward(sim: Sim, dx: number, dz: number): Partial<SimInput> {
  const l = Math.hypot(dx, dz) || 1, y = sim.player.yaw;
  dx /= l; dz /= l;
  return { moveX: dx * Math.cos(y) - dz * Math.sin(y), moveZ: -dx * Math.sin(y) - dz * Math.cos(y) };
}

export function fighter(sim: Sim, skill: number, rng: () => number, shoots = true): () => SimInput {
  let n = 0, side = 1, last = '', dodge = true, was = false;
  return () => {
    n++;
    const b = sim.boss!, s = b.scale!, p = sim.player.pos, t = b.t;
    const key = `${s.act}${b.mode}${s.attacks}`;
    if (key !== last) { last = key; dodge = rng() < skill; side = rng() < 0.5 ? 1 : -1; }
    const cx = (s.min.x + s.max.x) / 2, cz = (s.min.z + s.max.z) / 2;
    let go: Partial<SimInput> = {}, up = false, dash = false;
    if (s.act === 4) {
      aimAt(sim, { x: b.pos.x, y: b.pos.y + 1, z: b.pos.z });
      return { ...idle, moveZ: 1, slidePressed: n % 60 === 0 };
    }
    // What to shoot
    const live = AXES.filter((a) => scaleHandleUp(b, a)).sort((a, c) => Math.hypot(handlePos(b, a).x - p.x, handlePos(b, a).z - p.z) - Math.hypot(handlePos(b, c).x - p.x, handlePos(b, c).z - p.z));
    if (live.length) aimAt(sim, handlePos(b, live[0]));
    else aimAt(sim, scaleCentre(b));
    // Round it, not too near
    const dx = p.x - b.pos.x, dz = p.z - b.pos.z, d = Math.hypot(dx, dz) || 1, want = 17;
    if (s.act === 2) go = toward(sim, (cx + Math.sin(n * 0.004) * 16 - p.x), (cz + Math.cos(n * 0.004) * 16 - p.z));
    else go = toward(sim, -dz / d + (dx / d) * (want - d) * 0.2, dx / d + (dz / d) * (want - d) * 0.2);
    if (dodge) {
      if (s.rings.some((r) => { const q = Math.hypot(p.x - r.centre.x, p.z - r.centre.z) - r.r; return q > -1 && q < 4.5; })) up = true;
      if (b.mode === 'sweep' && t > SCALE.sweep.wind * 0.8 && s.low > 0.9) up = true;
      if (b.mode === 'lunge' && s.lance?.locked) { go = toward(sim, (-dz / d) * side, (dx / d) * side); dash = true; }
      if (b.mode === 'drop' && s.topple && s.over < 1) { go = toward(sim, -s.topple.z * side, s.topple.x * side); dash = true; }
      if (b.mode === 'press' && s.dash) { const a = (p.x - b.pos.x) * s.way.x + (p.z - b.pos.z) * s.way.z; if (a > -2 && a < 17) up = true; }
      if (s.hammers.some((h) => h.phase === 'aim' && h.t > 0.75)) { go = toward(sim, (cx - p.x) * 0.3 - (p.z - cz) * side, (cz - p.z) * 0.3 + (p.x - cx) * side); dash = true; }
    }
    const press = up && !was;
    was = up;
    return { ...idle, ...go, jumpHeld: up, jumpPressed: press, slidePressed: dash && n % 20 === 0, fireHeld: shoots, firePressed: shoots, blastPressed: shoots && n % 30 === 0, meleePressed: shoots && n % 60 === 7 };
  };
}
export { DT };
