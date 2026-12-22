// Plays Mission 3's dive: swims from place to place (hold jump to go up, let go to come down), shoots the pylons on the
// way and whatever's near, rides the slipstream and the flood, runs from LURE and gets it to hit FACE's gate.
import type { Vec3 } from '../src/game/collision';
import type { Sim, SimInput } from '../src/game/sim';
import { RUN, SLIP } from '../src/levels/mission3';

type Step = { at: Vec3; near?: number } | { core: number; from: Vec3 } | { wait: (s: Sim) => boolean; at?: Vec3 } | { gate: true };
const to = (x: number, y: number, z: number, near = 1.6): Step => ({ at: { x, y, z }, near });

export const DIVE: Step[] = [
  to(15, -2, 458), to(15, -30, 447, 6), { core: 0, from: { x: 20, y: -21, z: 447 } }, to(15, -38, 440, 3), to(15, -38, 424, 3),
  to(18, -26, 402, 3), { core: 1, from: { x: 19, y: -25, z: 398 } }, to(15, -30, 378, 2), to(15, -31, 368, 2), ...SLIP.slice(1, -1).map((p) => to(p.x, p.y, p.z, 5)),
  { wait: (s) => s.player.pos.y < -38 }, { wait: (s) => s.mini!.state === 'done', at: { x: 15, y: -40, z: 292 } },
  to(8, -40, 296), to(3, -40, 296, 0.9), to(3, -27.4, 296, 0.9), to(-3, -28, 296), to(-4, -28, 288), to(-4, -28, 283, 0.7), to(-4, -17.6, 283, 0.7), to(-2, -18, 277), to(14, -18, 277), to(20, -18, 275, 0.7), to(20, -9.4, 275, 0.7), to(24, -10, 277),
  { core: 4, from: { x: 25, y: -10, z: 278 } }, { wait: (s) => (s.deep!.flood ?? -99) > -12 }, to(14, -9, 275, 2), to(14, -9, 264, 2), to(14, -26, 257, 3), to(4, -36, 248, 4),
  { wait: (s) => s.deep!.lure!.mode !== 'sleep' }, ...RUN.map((p) => to(p.x, p.y, p.z, 4)), to(15, -14, 100, 4), { gate: true },
  to(15, -16, 66, 2), to(15, -14, 56, 2), to(15, -4, 50, 2), to(15, 0, 40, 1), to(15, -1, 37, 1.2), to(15, -6, 29.5, 0.8),
];

export class DiveBot {
  i = 0;
  hits = 0;
  private fire = false;
  private was = '';
  constructor(readonly way: Step[] = DIVE) {}
  get done(): boolean { return this.i >= this.way.length; }

  input(sim: Sim): SimInput {
    const p = sim.player, out: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
    const step = this.way[this.i];
    if (!step) return out;
    let goal: Vec3 | null = null, shoot: Vec3 | null = null;
    const lure = sim.deep!.lure!;
    if ('core' in step) {
      const c = sim.cores[step.core];
      goal = step.from;
      shoot = c.pos;
      if (c.state === 'broken') this.i++;
    } else if ('wait' in step) {
      if (step.wait(sim)) this.i++;
      else if (step.at && sim.mini!.state === 'on') {
        // Round the ring's edge, away from whatever's nearest, hopping
        const near = sim.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z))[0];
        const a = Math.atan2(p.pos.z - step.at.z, p.pos.x - step.at.x), e = near ? Math.atan2(near.pos.z - step.at.z, near.pos.x - step.at.x) : a - 1;
        const t = a + (Math.sin(a - e) >= 0 ? 0.5 : -0.5);
        goal = { x: step.at.x + Math.cos(t) * 7, y: step.at.y + (sim.time % 1.4 < 0.3 ? 2 : 0), z: step.at.z + Math.sin(t) * 7 };
      } else goal = step.at ?? null;
    } else if ('gate' in step) {
      // In front of it; and once LURE's coming, out of the way
      const g = lure.mode === 'charge' || (lure.mode === 'aim' && lure.t > 1.12);
      goal = g ? { x: 34, y: -13, z: 76 } : { x: 15, y: -13, z: 72 };
      if (g) out.slidePressed = true;
      if (lure.mode === 'stuck') this.i++;
    } else {
      goal = step.at;
      const d = Math.hypot(goal.x - p.pos.x, goal.y - p.pos.y, goal.z - p.pos.z);
      if (d < (step.near ?? 1.6)) this.i++;
    }
    let dir = goal ? { x: goal.x - p.pos.x, z: goal.z - p.pos.z } : { x: 0, z: 0 };
    const l = Math.hypot(dir.x, dir.z);
    dir = l > 0.25 ? { x: dir.x / l, z: dir.z / l } : { x: 0, z: 0 };
    if (goal && goal.y > p.pos.y + (p.inWater ? 0.2 : 0.6)) out.jumpHeld = true;
    out.jumpPressed = out.jumpHeld && p.grounded && !this.was;
    this.was = out.jumpPressed ? 'j' : '';
    // Look at what there is to shoot, or where you're going
    const eye = { x: p.pos.x, y: p.pos.y + 1.55, z: p.pos.z };
    if (!shoot) {
      let near = 22;
      for (const e of sim.enemies) {
        if (!e.alive || (e.warp ?? 0) > 0) continue;
        const d = Math.hypot(e.pos.x - eye.x, e.pos.y - eye.y, e.pos.z - eye.z);
        if (d < near) { near = d; shoot = e.pos; }
      }
    }
    if (shoot) {
      const dx = shoot.x - eye.x, dy = shoot.y - eye.y, dz = shoot.z - eye.z;
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      this.fire = !this.fire;
      out.firePressed = this.fire && sim.heat < 0.8;
    } else {
      if (l > 0.25) p.yaw = Math.atan2(-dir.x, -dir.z);
      p.pitch = 0;
    }
    const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: -f.z, z: f.x };
    out.moveZ = dir.x * f.x + dir.z * f.z;
    out.moveX = dir.x * r.x + dir.z * r.z;
    return out;
  }
}
