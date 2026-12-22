// Plays Mission 1 with nothing but his legs and his blaster: runs the way, jumps the gaps (and the shockwaves),
// steps on the coils, shoots what's near.
import { champInput } from './champBot';
import type { Vec3 } from '../src/game/collision';
import type { Sim, SimInput } from '../src/game/sim';
import { COILS } from '../src/levels/mission1';

type Step = { x: number; z: number; near?: number } | { coil: string } | { wait: (s: Sim) => boolean };
const coil = (id: string): Step => ({ coil: id });
const to = (x: number, z: number, near = 0.8): Step => ({ x, z, near });

/** The whole way, to the tower's door. */
export const WAY: Step[] = [
  to(0, -10), to(0, -21), to(1.5, -30), coil('avenue'),
  to(0, -89), { wait: (s) => !s.culled.has('signDown') }, to(0, -100), to(0, -112),
  to(0, -125), to(0, -140), to(1, -158), to(0, -168.2), to(0, -176), to(0, -186), { wait: (s) => s.player.grounded && s.player.pos.y < -13 },
  { wait: (s) => s.midOver }, to(-8, -196), coil('balcony'), to(7.5, -190), to(7.5, -175.3), to(2, -170.4), coil('gallery'), to(-8, -186), coil('skylight'),
  to(0, -218), to(0, -229), to(0, -244), to(0, -254.5), { wait: (s) => s.movers[0].at < 0.01 }, to(0, -259, 0.6), { wait: (s) => s.movers[0].at > 0.99 }, to(0, -278),
  to(0, -286.5), to(0, -291, 0.6), to(1.4, -295.6, 0.6), to(-0.3, -300.2, 0.6), to(0, -305), coil('crane'),
  to(0, -330), coil('beam'), to(0, -413),
];

export class SpringBot {
  i = 0;
  private fire = false;
  private jump = 0;
  constructor(readonly way: Step[] = WAY) {}
  get done(): boolean { return this.i >= this.way.length; }

  input(sim: Sim): SimInput {
    const champ = champInput(sim);
    if (champ) return champ;
    const p = sim.player;
    const out: SimInput = { moveX: 0, moveZ: 0, jumpHeld: this.jump-- > 0, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
    let dir = { x: 0, z: 0 };
    const step = this.way[this.i];
    if (step && !sim.springs!.ride) {
      if ('wait' in step) {
        if (step.wait(sim)) this.i++;
        else if (sim.champ!.state === 'waiting' && sim.player.pos.y < -13) dir = { x: sim.champ!.spec.at.x - p.pos.x, z: sim.champ!.spec.at.z - p.pos.z };
        else if (sim.midOn) {
          // The ambush: round and round, never still
          const a = sim.champ!.spec.at, t = sim.time * 0.9, x = a.x + Math.cos(t) * 5, z = a.z + Math.sin(t) * 5;
          dir = { x: x - p.pos.x, z: z - p.pos.z };
        }
      } else {
        const at = 'coil' in step ? COILS.find((c) => c.id === step.coil)!.at : step;
        dir = { x: at.x - p.pos.x, z: at.z - p.pos.z };
        const d = Math.hypot(dir.x, dir.z);
        if ('coil' in step ? false : d < (step.near ?? 0.8) && p.grounded) this.i++;
        if ('coil' in step && d < 0.3) dir = { x: 0, z: 0 };
      }
    } else if (step && 'coil' in step) this.i++; // (thrown: on to the next)
    const l = Math.hypot(dir.x, dir.z);
    if (l > 0.05) { dir.x /= l; dir.z /= l; }
    // A gap, or a step up, just ahead? A shockwave nearly here?
    if (p.grounded && l > 0.05) {
      const under = (x: number, z: number, lo: number, hi: number) => sim.solids.some((b) => x > b.min.x - 0.3 && x < b.max.x + 0.3 && z > b.min.z - 0.3 && z < b.max.z + 0.3 && b.max.y > p.pos.y + lo && b.max.y < p.pos.y + hi);
      const ax = p.pos.x + dir.x * 0.35, az = p.pos.z + dir.z * 0.35;
      const target = step && 'z' in step ? step : null;
      if ((!under(ax, az, -0.5, 0.46) && target) || under(p.pos.x + dir.x * 0.9, p.pos.z + dir.z * 0.9, 0.46, 1.6)) this.leap(out);
    }
    if (p.grounded) for (const w of sim.springs!.waves) {
      const gap = Math.hypot(p.pos.x - w.centre.x, p.pos.z - w.centre.z) - w.r;
      if (!w.hit && gap > 0 && gap < 3.4 && Math.abs(p.pos.y - w.centre.y) < 0.4) this.leap(out);
    }
    // Look at the nearest thing to shoot (or where you're going)
    const eye: Vec3 = { x: p.pos.x, y: p.pos.y + 1.55, z: p.pos.z };
    let best: Vec3 | null = null, near = 24;
    for (const e of sim.enemies) {
      if (!e.alive || (e.warp ?? 0) > 0) continue;
      const d = Math.hypot(e.pos.x - eye.x, e.pos.y - eye.y, e.pos.z - eye.z);
      if (d < near) { near = d; best = e.pos; }
    }
    if (best) {
      const dx = best.x - eye.x, dy = best.y - eye.y, dz = best.z - eye.z;
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      this.fire = !this.fire;
      out.firePressed = this.fire && sim.heat < 0.8;
    } else {
      if (l > 0.05) p.yaw = Math.atan2(-dir.x, -dir.z);
      p.pitch = 0;
    }
    if (l > 0.05) {
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      out.moveZ = -s * dir.x - c * dir.z;
      out.moveX = c * dir.x - s * dir.z;
    }
    return out;
  }
  private leap(out: SimInput): void {
    out.jumpPressed = out.jumpHeld = true;
    this.jump = 40;
  }
}
