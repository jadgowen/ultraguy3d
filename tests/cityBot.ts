// A bot that plays Mission 2's city (the real sim, everything on): along the way by its waypoints, jumping what's
// missing, sliding under what's low, waiting out EDGE's cuts, shooting what's near. Not clever, not lucky.
import { champInput } from './champBot';
import { bodyBox, boxesOverlap } from '../src/game/collision';
import { PLAYER_BODY } from '../src/game/player';
import type { SimEvent, SimInput } from '../src/game/sim';
import { Sim } from '../src/game/sim';
import { along, wayAt } from '../src/game/sweep';
import { CHAPTERS } from '../src/levels/index';
import { WAY } from '../src/levels/mission2';

export const DT = 1 / 120;
export const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

/** Seeded, so a run's the same every time. */
export const seeded = (n: number) => {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const citySim = (seed: number) => new Sim(CHAPTERS.mission2.level, seeded(seed), [], { tools: ['springBoots'] as never });

/** Where the climb to the roofs starts, along the way, and the street it's on. */
const CLIMB = 170, WAY_X = 82;

export class CityBot {
  jump = 0;
  side = 0;
  stuck = 0;
  best = 0;
  bestAt = 0;
  since = 0;
  stand = 0;
  constructor(readonly sim: Sim, readonly o: { shoot?: boolean; react?: number } = {}) {}

  get s(): number {
    return along(WAY, this.sim.player.pos);
  }

  /** The ground's height at a point, no higher than you can get to from y (null: nothing). */
  ground(x: number, z: number, y: number, up = 2.7): number | null {
    let best: number | null = null;
    const r = 0.2;
    for (const b of this.sim.solids) if (x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z && b.max.y <= y + up && b.max.y > y - 9 && (best === null || b.max.y > best)) best = b.max.y;
    return best;
  }
  clear(x: number, y: number, z: number): boolean {
    const box = bodyBox({ x, y: y + 0.05, z }, PLAYER_BODY);
    return !this.sim.solids.some((b) => boxesOverlap(box, b));
  }

  /** Can you stand at a point on ahead, d along and `u` across? */
  private spot(d: number, u: number, y: number) {
    const q = wayAt(WAY, this.s + d);
    const x = q.x - q.dz * u, z = q.z + q.dx * u;
    const g = this.ground(x, z, y);
    return g !== null && this.clear(x, g, z) ? { x, z, y: g } : null;
  }

  input(): SimInput {
    const sim = this.sim, p = sim.player, b = sim.boss;
    const champ = champInput(sim);
    if (champ) return champ;
    const out: SimInput = { ...idle };
    this.jump = Math.max(0, this.jump - DT);
    const s = this.s;
    if (s > this.best + 0.5) {
      this.best = s;
      this.since = sim.time;
    }
    const q = wayAt(WAY, s);
    const mini = sim.mini?.state === 'on' ? sim.mini : null;
    const foes = sim.enemies.filter((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 22 && Math.abs(e.pos.y - p.pos.y) < 8);
    foes.sort((m, n) => Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) - Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z));
    const foe = this.o.shoot === false ? null : foes.find((e) => sim.sight(sim.eye(), e.pos)) ?? null;

    // Where to: the way's a corridor; pick the line across it that has footing nearest, a stride or a jump on
    let tx: number, tz: number, wantJump = false;
    if (mini) {
      // Round the plaza, keeping it moving
      const m = mini.spec.at, a = Math.atan2(p.pos.z - m.z, p.pos.x - m.x) + 0.5;
      tx = m.x + Math.cos(a) * 6.5;
      tz = m.z + Math.sin(a) * 6.5;
      if (foe && Math.hypot(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z) < 5) wantJump = true;
    } else {
      const lat = (p.pos.x - q.x) * -q.dz + (p.pos.z - q.z) * q.dx;
      let pick: { x: number; z: number; y: number } | null = null, cost = Infinity, far = false;
      for (const d of [1, 1.8, 3, 4.2, 5.4, 6.4, 7.2]) {
        for (let u = -5.5; u <= 5.5; u += 0.7) {
          const k = this.spot(d, u, p.pos.y);
          if (!k) continue;
          const c = Math.abs(u - lat) * 1 + Math.abs(u) * 0.12 + d * 0.8 + Math.abs(k.y - p.pos.y) * 0.5 + (Math.hypot(d, u - lat) > 7.6 ? 50 : 0);
          if (c < cost) {
            cost = c;
            pick = k;
            far = d > 2;
          }
        }
        if (pick && !far) break;
      }
      if (!pick) {
        const n = wayAt(WAY, s + 4);
        pick = { x: n.x, z: n.z, y: p.pos.y };
        far = true;
      }
      // The climb to the roofs, as you'd see it: planks, planks, girders, roof (take off here, land there)
      const w = s - CLIMB, lt = (u: number, a: number, y: number) => ({ x: WAY_X + u, z: -80 - a, y });
      let hop = false;
      if (w > -4 && w < 13.5 && p.pos.y < 5.9 + (p.grounded ? 0 : 1)) {
        const [off, on] = this.stand < 1 ? [lt(3, 1.2, 0), lt(3, 4.2, 1.4)] : this.stand < 2.5 ? [lt(1.4, 5, 1.4), lt(-2.4, 6, 3.2)] : this.stand < 4 ? [lt(-1.3, 7, 3.2), lt(2.6, 9, 4.9)] : [lt(2.6, 11.2, 4.9), lt(2.6, 15, 6)];
        if (p.grounded && Math.hypot(off.x - p.pos.x, off.z - p.pos.z) > 0.7) pick = off;
        else {
          pick = on;
          hop = true;
        }
      }
      if (p.grounded) this.stand = p.pos.y;
      tx = pick.x;
      tz = pick.z;
      const dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz) || 1;
      const g = this.ground(p.pos.x + (dx / d) * 0.75, p.pos.z + (dz / d) * 0.75, p.pos.y, 3);
      const wall = !this.clear(p.pos.x + (dx / d) * 0.5, p.pos.y + 0.46, p.pos.z + (dz / d) * 0.5);
      if (p.grounded && (g === null || g < p.pos.y - 3.2 || (wall && pick.y > p.pos.y + 0.4) || hop)) wantJump = true;
      if (!p.grounded && p.vel.y < 1 && p.airJumps > 0 && (this.ground(p.pos.x, p.pos.z, p.pos.y) === null || pick.y > p.pos.y + 0.3) && Math.hypot(dx, dz) > 0.6) wantJump = true;
      // Low on ahead: slide
      const over = sim.solids.some((k) => k.min.y > p.pos.y + 0.9 && k.min.y < p.pos.y + 1.6 && p.pos.x + (dx / d) * 1.1 > k.min.x - 0.35 && p.pos.x + (dx / d) * 1.1 < k.max.x + 0.35 && p.pos.z + (dz / d) * 1.1 > k.min.z - 0.35 && p.pos.z + (dz / d) * 1.1 < k.max.z + 0.35);
      if (over && p.grounded && p.slide <= 0) out.slidePressed = true;
    }
    const dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz) || 1;
    let mx = dx / d, mz = dz / d;
    // EDGE's cuts
    (sim.level.slices ?? []).forEach((c, i) => {
      const now = sim.sliceNow[i];
      if (!now || now.state === 'off') return;
      const at = along(WAY, { x: (c.a.x + c.b.x) / 2 + (now.state === 'cut' ? now.dx : 0), z: (c.a.z + c.b.z) / 2 + (now.state === 'cut' ? now.dz : 0) });
      if (Math.abs(c.a.y - p.pos.y) > 3) return;
      const ahead = at - s;
      if (c.kind === 'wall') {
        if (ahead > 0 && ahead < 1.7 && p.grounded && (now.state === 'cut' || now.k > 0.55)) mx = mz = 0;
      } else if (now.state === 'cut' && ahead > 0 && ahead < 4.2) {
        if (c.kind === 'low' && p.grounded) wantJump = true;
        if (c.kind === 'high' && p.grounded && p.slide <= 0 && ahead < 3) out.slidePressed = true;
      }
    });
    // Aim at what's near, else look where you're going
    if (foe) {
      const e = sim.eye(), ax = foe.pos.x - e.x, az = foe.pos.z - e.z;
      p.yaw = Math.atan2(-ax, -az);
      p.pitch = Math.atan2(foe.pos.y - e.y, Math.hypot(ax, az));
      out.fireHeld = true;
      out.firePressed = true;
      out.blastPressed = sim.blastWait === 0;
    } else if (mx || mz) {
      p.yaw = Math.atan2(-mx, -mz);
      p.pitch = 0;
    }
    const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    out.moveZ = mx * f.x + mz * f.z;
    out.moveX = mx * r.x + mz * r.z;
    if (wantJump && this.jump <= 0) {
      out.jumpPressed = true;
      this.jump = 0.22;
    }
    out.jumpHeld = true;
    // Stood about too long: off to one side, and try again
    if (sim.time - this.since > 3 && !mini) {
      if (Math.floor(sim.time * 2) % 3 === 0) {
        out.moveX = Math.floor(sim.time) % 2 ? 1 : -1;
        if (this.jump <= 0) out.jumpPressed = true;
      }
    }
    void b;
    return out;
  }
}

/** Plays the run. Returns what happened, by where along the way. */
export function playCity(seed: number, max = 420, o: { shoot?: boolean } = {}) {
  const sim = citySim(seed);
  sim.startSweep();
  const bot = new CityBot(sim, o);
  const log: { s: number; t: number; what: string; amount?: number }[] = [];
  let healed = 0, minGap = 99;
  for (let t = 0; t < max; t += DT) {
    const was = bot.s, wasAt = { ...sim.player.pos };
    sim.step(bot.input(), DT);
    if (sim.sweep && sim.sweep.wait <= 0 && !sim.sweep.held) minGap = Math.min(minGap, sim.sweep.gap);
    for (const ev of sim.drain() as SimEvent[]) {
      if (ev.type === 'hurt') log.push({ s: bot.s, t, what: 'hurt', amount: ev.amount });
      if (ev.type === 'pit') log.push({ s: was, t, what: `pit(${wasAt.x.toFixed(1)},${wasAt.z.toFixed(1)})` });
      if ( ev.type === 'died' || ev.type === 'checkpoint' || ev.type === 'miniDone' || ev.type === 'miniStart') log.push({ s: bot.s, t, what: ev.type });
      if (ev.type === 'died' || ev.type === 'pit') bot.best = 0;
      if (ev.type === 'pickup') healed++;
      if (ev.type === 'bossIntro') return { sim, bot, log, healed, minGap, t, done: true };
    }
  }
  return { sim, bot, log, healed, minGap, t: max, done: false };
}
