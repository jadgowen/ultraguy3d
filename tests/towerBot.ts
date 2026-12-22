// A bot that climbs RAY's tower (the real sim, everything on): from one bit of shadow to the next. At each it looks
// at where the lights will be, and goes when the way to the next is darkest; shoots watchers in the back, and
// whatever it wakes; turns the mirrors; rides the cradles; gets in a box when the great eye ticks. `blind`: it never
// thinks about the lights at all, just goes.
import { champInput } from './champBot';
import { boxesOverlap, bodyBox } from '../src/game/collision';
import type { Vec3 } from '../src/game/collision';
import { PLAYER_BODY } from '../src/game/player';
import type { SimEvent, SimInput } from '../src/game/sim';
import { Sim } from '../src/game/sim';
import { inCone, lampCone, type Watcher, lampYaw, patrol, watcherCone } from '../src/game/watch';
import { CHAPTERS } from '../src/levels/index';
import { STEPS, TOP } from '../src/levels/mission4';
import { DT, idle, seeded } from './cityBot';

export const TOWER_TOOLS = ['springBoots', 'edgeBlade', 'aegisShell'];
export const towerSim = (seed: number) => new Sim(CHAPTERS.mission4.level, seeded(seed), [], { tools: TOWER_TOOLS as never });

export interface Way { x: number; y: number; z: number; /** A place to stop and look. */ stop?: boolean; /** Jump to it from the last. */ jump?: boolean; /** First: this. */ when?: (s: Sim) => boolean; /** Shoot these first. */ turn?: boolean; ride?: number }
const w = (x: number, y: number, z: number, more: Partial<Way> = {}): Way => ({ x, y, z, ...more });
const stop = { stop: true }, jump = { jump: true };
/** On this mover, out of anything's way. */
export const ROUTE: Way[] = [
  w(-4.8, 0, 71, stop), w(-2.9, 0, 66), w(-3.3, 0, 59.2, stop), w(-3.4, 0, 53.6, stop), w(2.9, 0, 49.6, stop), w(5.7, 0, 38.4, stop), w(0, 0, 34.6, stop), w(5.6, 0, 28.8, stop), w(2.4, 0, 24), w(0, 0, 17), w(0, 0, 14.4, stop),
  w(5.7, 0, 11.7, stop), w(11.2, 0, 5.3, stop), w(9.9, 0, -4.2, stop), w(12.2, 0, -10.6, stop), w(15, 0, -12.4), w(15, 0, -14.7), w(0.4, 8, -14.7),
  w(-5.2, 8, -12.4, stop), w(-12.4, 8, -12.8), w(-12.6, 8, -8.2, stop), w(-12.6, 8, -2.4, stop), w(-12.8, 8, 3, jump), w(-12.6, 8, 4.8, stop), w(-12.6, 8, 12.4, stop), w(-4.7, 8, 12.7, stop), w(-2.8, 8, 13.2), w(2.2, 8, 13.2, jump), w(4, 8, 12.7, stop), w(9.7, 8, 12.8, stop), w(14.7, 8, 11.4), w(14.7, 16, -3),
  w(14.6, 16, -4.6, stop), w(11.4, 16, -4.4), w(5.6, 16, -4, stop), w(5.4, 16, 4, stop), w(3.4, 16, 7), w(1, 16, 5.6), w(-1.4, 16, 5.6, stop), w(-1.6, 16, 2.2, stop), w(-10.4, 16, 2.2, stop), w(-10.6, 16, -2.6, stop), w(-1.2, 16, -2.8, stop), w(-1.2, 16, -7.6, stop), w(-11.4, 16, -7.8, stop), w(-11.6, 16, -12.4), w(-14.7, 16, -13), w(-14.7, 24, 3),
  w(-14.4, 24, 4), w(-10, 24, 5), w(0.5, 24, 5), w(9.5, 24, 5, { when: (s) => s.midOver }), w(12.3, 24, 2.6), w(12.6, 24, -1.6),
  w(13.6, 24, -2.6, { stop: true, turn: true }), w(13.8, 24, -9.2, { when: (s) => !!s.watching!.beam!.open }), w(19.2, 24, -9.2), w(18.6, 24, -11.4),
  w(18.6, 25.4, -16.2, jump), w(18.4, 25.4, -18.6, stop), w(13.6, 27, -19, jump), w(12, 27, -18.4, stop), w(9.2, 27, -19),
  w(4.4, 27.4, -19, { jump: true, when: (s) => s.movers[0].at < 0.02, ride: 0 }), w(-8.6, 28.6, -19, { jump: true, when: (s) => s.movers[0].at > 0.98 }), w(-10.8, 28.6, -18.6, stop), w(-12.2, 28.6, -19),
  w(-17.2, 30.4, -19, jump), w(-18.8, 30.4, -15, stop), w(-18.8, 30.4, -13.4), w(-18.8, 32.2, -9, jump), w(-18.6, 32.2, -7, stop), w(-18.8, 32.2, -5.4), w(-18.8, 32.2, -2.5, { when: (s) => s.movers[1].at < 0.02, ride: 1 }), w(-18.8, 40, 1, { jump: true, when: (s) => s.movers[1].at > 0.98 }),
  w(-18.6, 40, 2.7), w(-13.8, 40, 2.7, stop), w(-13.8, 40, -1.5),
];
/** Where the shaft starts, in the route. */
export const SHAFT = ROUTE.length;
// (Stairs between them: walked, no jumps. Round the corners by what's past the box, and what's behind it)
const near: Record<number, [number, number]> = { 2: [-12.6, -14.2], 11: [13.8, 10.2] };
for (const k of STEPS) {
  const d = k.dir, back = k.i === 16 ? -1 : k.i === 11 ? -0.4 : k.booth ? 0.1 : 1.1;
  if (near[k.i]) ROUTE.push(w(near[k.i][0], k.y - 2, near[k.i][1]));
  if (k.i === 11) ROUTE.push(w(13.8, k.y, 13));
  if (k.i === 16) ROUTE.push(w(-11.9, k.y - 2, 14.6), w(-15, k.y - 0.4, 14.6), w(-15, k.y, 12.4));
  ROUTE.push(w(k.x - d.x * back, k.y, k.z - d.z * back, k.booth ? stop : {}), w(k.x + d.x * 1.45, k.y, k.z + d.z * 1.45));
}
ROUTE.push(w(TOP.x, TOP.y, TOP.z), w(TOP.x, 80, TOP.z - 4.4), w(-6, 80, 1));

export class TowerBot {
  i = 0;
  press = 0;
  wait = 0;
  planned = -1;
  since = 0;
  left = false;
  guess = 0;
  rounds: Watcher[][] = [];
  constructor(readonly sim: Sim, readonly blind = false) {}

  /** How long you'd be in the light going from here to the next stop, leaving in `after` seconds. */
  private lit(after: number): number {
    const s = this.sim, W = s.watching!, p = s.player.pos, spec = W.spec;
    let at = { ...p }, t = 0, sum = 0;
    const look = (q: Vec3, when: number) => {
      const c = { x: q.x, y: q.y + 1.1, z: q.z };
      spec.lamps.forEach((l) => {
        if (l.fuse !== undefined && W.fuses[l.fuse] > when) return;
        if (Math.hypot(l.at.x - q.x, l.at.y - q.y, l.at.z - q.z) > 40) return;
        const cone = lampCone(l, lampYaw(l, W.t + when));
        if (inCone({ ...cone, half: cone.half + 0.05 }, c) && s.sight(cone.lens, c).clear) sum += 0.1;
      });
    };
    const spy = (q: Vec3) => { for (const k of this.rounds[Math.min(this.rounds.length - 1, Math.round(t * 10))] ?? []) if (Math.hypot(k.pos.x - q.x, k.pos.z - q.z) < 11 && Math.abs(k.pos.y - q.y) < 2 && inCone(watcherCone(k), { x: q.x, y: q.y + 1.1, z: q.z })) sum += 0.1; };
    for (; t < after; t += 0.1) { look(at, t); spy(at); }
    for (let k = this.i; k < ROUTE.length; k++) {
      const q = ROUTE[k];
      for (let n = 0; n < 60; n++) {
        const d = { x: q.x - at.x, y: q.y - at.y, z: q.z - at.z }, l = Math.hypot(d.x, d.z);
        if (l < 0.7) break;
        const m = 0.62 / l;
        at = { x: at.x + d.x * m, y: at.y + d.y * m, z: at.z + d.z * m };
        t += 0.1;
        look(at, t);
        spy(at);
      }
      if (q.stop || q.ride !== undefined) break;
    }
    return sum;
  }

  input(): SimInput {
    const champ = champInput(this.sim);
    if (champ) return champ;
    if (this.sim.player.grounded && this.i > 0 && this.sim.player.pos.y < Math.min(ROUTE[this.i].y, ROUTE[this.i - 1].y) - 1.2) this.lost(); // (fell)
    const sim = this.sim, p = sim.player, out: SimInput = { ...idle }, W = sim.watching!;
    this.press = Math.max(0, this.press - DT);
    const q = ROUTE[Math.min(this.i, ROUTE.length - 1)], from = ROUTE[this.i - 1];
    const mini = sim.mini?.state === 'on' ? sim.mini : null;
    let mx = 0, mz = 0, hop = false;
    const go = (x: number, z: number, near = 0.2) => {
      const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > near) { mx = dx / d; mz = dz / d; }
      return d;
    };
    const foes = sim.enemies.filter((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 20 && Math.abs(e.pos.y - p.pos.y) < 7 && sim.sight(sim.eye(), e.pos).clear)
      .sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z));
    let aim: Vec3 | null = foes[0]?.pos ?? null;
    if (mini) {
      const m = mini.spec.at, a = Math.atan2(p.pos.z - m.z, p.pos.x - m.x) + 0.6;
      go(m.x + Math.cos(a) * 5.4, m.z + Math.sin(a) * 5.4);
      if (foes[0] && Math.hypot(foes[0].pos.x - p.pos.x, foes[0].pos.z - p.pos.z) < 5) hop = true;
    } else {
      const dist = Math.hypot(q.x - p.pos.x, q.z - p.pos.z), eye = W.eye;
      // Stood somewhere to look from?
      let hold = false;
      if ((p.grounded || from?.ride !== undefined) && from && (from.stop || q.when || q.jump) && !this.left) {
        if (q.when && !q.when(sim)) hold = true;
        else if (from.stop && !this.blind) {
          if (this.planned !== this.i) {
            this.planned = this.i;
            // Where the watchers will be on their rounds
            const all = W.watchers.filter((k) => k.alive && Math.hypot(k.pos.x - p.pos.x, k.pos.z - p.pos.z) < 24 && Math.abs(k.pos.y - p.pos.y) < 2).map((k) => ({ ...k, pos: { ...k.pos }, stare: 0 }));
            this.rounds = [];
            for (let n = 0; all.length && n < 170; n++) { this.rounds.push(all.map((k) => ({ ...k, pos: { ...k.pos } }))); all.forEach((k) => patrol(k, 0.1)); }
            let best = Infinity;
            this.wait = 0;
            for (let a = 0; a <= 11; a += 0.25) {
              const c = this.lit(a) * 10 + a * 0.12;
              if (c < best - 1e-9) { best = c; this.guess = this.lit(a); this.wait = a; }
            }
          }
          this.wait -= DT;
          if (this.wait > 0) hold = true;
          // The great eye: off as it shuts (in a box till then)
          if (this.i > SHAFT && eye && (eye.state !== 'shut' || eye.t > 1.3)) hold = true;
        }
        // Turning the mirrors, from here
        if (from.turn && !W.beam!.open) {
          hold = true;
          const want = [0, 1, 0, 1];
          const k = W.beam!.turns.findIndex((v, i) => v !== want[i]);
          if (k >= 0) {
            const m = W.spec.beam!.mirrors[k].at;
            if (!sim.sight(sim.eye(), m).clear) go(m.x + 2.2, m.z + (m.z < -8 ? 1.6 : -1.6), 0.3);
            aim = m;
            if (sim.sight(sim.eye(), m).clear && Math.floor(sim.time * 1.5) % 2 === 0) out.firePressed = Math.abs((sim.time * 1.5) % 1) < 0.05;
          }
        }
        if (!hold) this.left = true;
      }
      if (hold && from && !from.turn) {
        const m = from.ride !== undefined ? sim.movers[from.ride] : null, k = m?.boxes[0];
        go(k ? (k.min.x + k.max.x) / 2 : from.x, k ? (k.min.z + k.max.z) / 2 : from.z, k ? 0.3 : 0.15);
      } else if (!hold) {
        go(q.x, q.z);
        if (dist < 0.55 && p.grounded && Math.abs(q.y - p.pos.y) < 0.9 && this.i < ROUTE.length - 1) {
          this.i++;
          this.left = false;
          this.since = sim.time;
        }
        const wall = sim.solids.some((b) => boxesOverlap(bodyBox({ x: p.pos.x + mx * 0.4, y: p.pos.y + 0.46, z: p.pos.z + mz * 0.4 }, PLAYER_BODY), b));
        if (p.grounded && (q.jump || (wall && sim.time - this.since > 1.5))) hop = true;
        if (!p.grounded && p.vel.y < 0.6 && p.airJumps > 0 && (p.pos.y < q.y + 0.35 || dist > 3) && dist > 0.8 && q.jump) hop = true;
      }
      // A watcher's back
      const back = W.watchers.find((k) => k.alive && Math.hypot(k.pos.x - p.pos.x, k.pos.z - p.pos.z) < 12 && Math.abs(k.pos.y - p.pos.y) < 2 && Math.cos(Math.atan2(k.pos.x - p.pos.x, k.pos.z - p.pos.z) - k.yaw) < Math.cos(1.5) && sim.sight(sim.eye(), { x: k.pos.x, y: k.pos.y + 1.1, z: k.pos.z }).clear);
      if (!foes.length && back && !this.blind) { aim = { x: back.pos.x, y: back.pos.y + 1.1, z: back.pos.z }; out.firePressed = true; out.fireHeld = true; }
    }
    if (foes.length) { out.fireHeld = out.firePressed = true; out.blastPressed = sim.blastWait === 0; }
    if (aim) {
      const e = sim.eye(), ax = aim.x - e.x, az = aim.z - e.z;
      p.yaw = Math.atan2(-ax, -az);
      p.pitch = Math.atan2(aim.y - e.y, Math.hypot(ax, az));
    } else if (mx || mz) { p.yaw = Math.atan2(-mx, -mz); p.pitch = 0; }
    const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    out.moveZ = mx * f.x + mz * f.z;
    out.moveX = mx * r.x + mz * r.z;
    if (hop && this.press <= 0) { out.jumpPressed = true; this.press = 0.25; }
    out.jumpHeld = true;
    return out;
  }
  /** Put back somewhere: pick the route up from there. */
  lost(): void {
    const p = this.sim.player.pos;
    let best = Infinity;
    ROUTE.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, (q.y - p.y) * 3, q.z - p.z);
      if (d < best) { best = d; this.i = i; }
    });
    this.left = false;
    this.planned = -1;
    this.since = this.sim.time;
  }
}

export function climb(seed: number, o: { blind?: boolean; max?: number; from?: number } = {}) {
  const sim = towerSim(seed), bot = new TowerBot(sim, o.blind);
  if (o.from !== undefined) {
    const q = ROUTE[o.from];
    sim.player.pos = { x: q.x, y: q.y, z: q.z };
    bot.i = o.from;
  }
  const log: { i: number; t: number; what: string }[] = [];
  let hurt = 0, caught = 0, deaths = 0, pits = 0, stuck = 0, seenI = -1, seenT = 0;
  const max = o.max ?? 600;
  let t = 0;
  for (; t < max; t += DT) {
    const at = bot.i;
    sim.step(bot.input(), DT);
    if (bot.i !== seenI) { seenI = bot.i; seenT = t; }
    if (sim.midOn) seenT = t;
    if (t - seenT > 45 && !sim.midOn) { const p = sim.player.pos; log.push({ i: at, t, what: `STUCK (${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)})` }); stuck++; break; }
    for (const e of sim.drain() as SimEvent[]) {
      if (e.type === 'hurt') { hurt += e.amount; log.push({ i: at, t, what: `hurt ${e.amount}` }); }
      if (e.type === 'snipe') { caught++; const f = e.from, W = sim.watching!, k = W.lamps.findIndex((l) => l.cone.lens.x === f.x && l.cone.lens.z === f.z); log.push({ i: at, t, what: `caught by ${k >= 0 ? `lamp ${k}` : f.y > 76.3 ? 'eye' : `watcher ${W.watchers.findIndex((q) => Math.hypot(q.pos.x - f.x, q.pos.z - f.z) < 0.6)}`} (${sim.player.pos.x.toFixed(1)},${sim.player.pos.y.toFixed(1)},${sim.player.pos.z.toFixed(1)}) planned ${bot.guess.toFixed(1)} ${sim.enemies.some((q) => q.alive) ? 'foes' : ''}` }); }
      if (e.type === 'pit') { pits++; log.push({ i: at, t, what: 'pit' }); }
      if (e.type === 'died') { deaths++; log.push({ i: at, t, what: 'died' }); }
      if (e.type === 'respawned' || e.type === 'pit') bot.lost();
      if (e.type === 'checkpoint' || e.type === 'ghost' || e.type === 'beamHome' || e.type === 'miniDone' || e.type === 'watcherBroke') log.push({ i: at, t, what: e.type });
      if (e.type === 'bossIntro') return { sim, bot, log, t, hurt, caught, deaths, pits, stuck, done: true };
    }
  }
  return { sim, bot, log, t, hurt, caught, deaths, pits, stuck, done: false };
}
