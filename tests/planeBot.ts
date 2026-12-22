// A bot that goes through CLIP's level (the real sim, everything on): over the bridge while it's there, across the
// swinging sheets jump by jump, shoving the ones with handles and following the road they draw, up the tower, down the
// power line, through THE GLITCH, and away from the edge. `idler`: it never shoots a handle.
import { champInput } from './champBot';
import { PLAYER_BODY } from '../src/game/player';
import { bodyBox, boxesOverlap } from '../src/game/collision';
import type { Vec3 } from '../src/game/collision';
import type { SimEvent, SimInput } from '../src/game/sim';
import { Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels/index';
import { HIGH, HOLE, PARK, PILLAR, RAVINE_ANCHOR, ROOF, ROOFS, STEPS, SWING_ANCHOR, TOWER, WEAVE } from '../src/levels/mission7';
import { DT, idle, seeded } from './cityBot';

export const PLANE_TOOLS = ['springBoots', 'edgeBlade', 'aegisShell', 'rayLine', 'gravityBoots'];
export const planeSim = (seed: number) => new Sim(CHAPTERS.mission7.level, seeded(seed), [], { tools: PLANE_TOOLS as never });

export interface Way { x: number; y: number; z: number; name?: string; jump?: boolean; line?: Vec3; slide?: boolean; climb?: boolean; rail?: boolean; /** The sheet to shove while on the way to it. */ shove?: string; /** The sheet this pad's cut by, and which side it's on. */ side?: [string, boolean]; bridge?: boolean; near?: number }
const w = (x: number, y: number, z: number, more: Partial<Way> = {}): Way => ({ x, y, z, ...more });
const pads = (id: string, y: number, list: [number, number, boolean][]) => list.map(([a, b, drawn]) => w(0, y, (a + b) / 2, { jump: true, side: [id, drawn] }));
export const ROUTE: Way[] = [
  w(3.4, 0, 184), w(0, 0, 164, { name: 'town' }), w(0, 0, HOLE.z0 + 1.2), w(0, 0, HOLE.z1 - 1.5, { bridge: true }), w(0, 0, 118, {}), w(0, 0, 113), w(0, ROOF, 108.5, { climb: true }),
  w(0, ROOF, 101, {}), w(0, ROOF, 93, { name: 'roofs' }), ...pads('roofs', ROOF, ROOFS), w(0, ROOF - 0.5, 57, { jump: true, name: 'ravine' }), w(0, ROOF - 0.5, 53),
  w(0, PILLAR.max.y, 35, { line: RAVINE_ANCHOR }), w(0, PILLAR.max.y, 32), w(0, 0, 18, { jump: true }), w(0, 0, 6, { name: 'road', shove: 'road' }),
  w(1, 0, -12, { shove: 'road' }), w(2.4, 0, -26.6, { shove: 'road' }), w(0, 0, -34, { jump: true, shove: 'road' }), w(0, 0, -50, { shove: 'road' }), w(0, 0, -56), w(0, 0, -59),
  w(0, HIGH, -66, { climb: true }), w(0, HIGH, -75, { name: 'tower' }), w(-3.6, HIGH, -80), w(-3.9, HIGH, -82.2),
  ...STEPS.map((s) => w(s.x, s.y, s.z, { jump: true, shove: 'tower', near: 0.9 })), w(2.5, TOWER.top, -85.5, { jump: true, shove: 'tower' }), w(0, TOWER.top, -90, { name: 'ride' }), w(0, HIGH, -151, { rail: true }),
  w(0, HIGH, PARK.z, { name: 'park' }), w(0, HIGH, -175, { name: 'run' }), w(0, HIGH, -186.4), w(0, HIGH, -190.5, { slide: true }), w(0, HIGH, -197.5, { jump: true }), w(2.8, HIGH + 0.6, -204, { jump: true }), w(-0.8, HIGH, -210, { jump: true }),
  w(0, HIGH, -217, { jump: true, name: 'weave' }), ...pads('weave', HIGH, WEAVE), w(0, HIGH, -247, { jump: true }), w(0, HIGH, -249), w(0, HIGH, -257, { line: SWING_ANCHOR }),
  w(2.5, HIGH, -262, { name: 'tunnel' }), w(2.5, HIGH, -274.5), w(0, HIGH, -276.8), w(0, HIGH, -283, { slide: true }), w(0, HIGH, -291),
  w(0, HIGH, -294, { name: 'far', shove: 'out' }), w(1.5, HIGH, -308, { shove: 'out' }), w(1.5, HIGH, -321, { shove: 'out' }), w(0, HIGH, -330, { shove: 'out' }), w(0, HIGH, -335), w(0, HIGH, -342, { name: 'island' }), w(0, HIGH, -350, { jump: true }),
];

export class PlaneBot {
  i = 0; since = 0; press = 0; rapid = 0;
  constructor(readonly sim: Sim, readonly idler = false) {}
  lost(): void {
    const p = this.sim.player.pos, d = (k: Way) => Math.hypot(k.x - p.x, (k.y - p.y) * 2, k.z - p.z);
    let b = 0;
    ROUTE.forEach((k, i) => { if (d(k) < d(ROUTE[b]) - 0.01) b = i; });
    this.i = b;
    this.since = this.sim.time;
  }
  input(): SimInput {
    const champ = champInput(this.sim);
    if (champ) return champ;
    const s = this.sim, p = s.player, out: SimInput = { ...idle };
    this.press -= DT;
    this.rapid = (this.rapid + 1) % 14;
    const q = ROUTE[this.i];
    let mx = 0, mz = 0, hop = false, aim: Vec3 | null = null, still = false;
    const go = (x: number, z: number, near = 0) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; } else mx = mz = 0; return d; };
    const foes = s.enemies.filter((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.y - p.pos.y, e.pos.z - p.pos.z) < 22 && s.sight(s.eye(), e.pos).clear).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z));
    if (s.mini?.state === 'on') {
      const a = s.time * 0.7;
      go(PARK.x + Math.cos(a) * 4, PARK.z + Math.sin(a) * 4, 0.3);
      aim = foes[0]?.pos ?? null;
    } else {
      if (q.shove === 'tower' && p.grounded && p.pos.y < q.y - 2) { this.i = ROUTE.findIndex((k) => k.shove === 'tower') - 2; return out; } // (fell off it: round to the bottom again)
      const d = go(q.x, q.z, 0.1), sheet = (id: string) => s.sheets.find((k) => k.spec.id === id)!;
      const floorAt = (x: number, z: number, y = p.pos.y) => s.solids.some((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y > y - 0.6 && b.max.y < y + 0.35);
      // (round the tower's foot, not into it)
      if (p.grounded && q.y === HIGH && q.z > -83 && q.z < -78 && p.pos.z < -82 && p.pos.z > -98) { if (Math.abs(p.pos.x) < 8) go(p.pos.x < 0 ? -8.4 : 8.4, p.pos.z); else go(p.pos.x, -78); }
      const edge = p.grounded && !floorAt(p.pos.x + mx * 0.45, p.pos.z + mz * 0.45);
      if (d < (q.near ?? 0.7) && Math.abs(q.y - p.pos.y) < 1.2 && (p.grounded || !(q.jump || q.climb))) { this.i = Math.min(ROUTE.length - 1, this.i + 1); this.since = s.time; }
      if (q.bridge && p.grounded && p.pos.z > HOLE.z0) { const k = sheet('town'); still = !(k.at > HOLE.z0 + 3 && k.spec.sweep && k.at >= k.goal && s.time % 0.01 >= 0 && k.at > 159.5); }
      if (q.side) {
        // Over at the side it's on, and only when there's room there for a while
        const [id, drawn] = q.side, k = sheet(id), way = k.sign * (drawn ? 1 : -1), x = k.at + way * 1.7, soon = k.at;
        const to = Math.max(-3.9, Math.min(3.9, x));
        if (p.grounded) {
          const prev = ROUTE[this.i - 1].side, pw = prev ? sheet(prev[0]).sign * (prev[1] ? 1 : -1) : 0, stay = prev ? Math.max(-3.9, Math.min(3.9, k.at + pw * 0.75)) : to;
          const front = Math.abs(p.pos.z - q.z) - 2.6;
          if (front > 2.9 || edge) go(p.pos.z - q.z > 0 && !edge ? stay : stay, front > 2.9 ? q.z : p.pos.z + 0.3, 0.15);
          if (front > 2.9) { go(stay, q.z); }
          else { go(stay, p.pos.z, 0.2); if (Math.abs(p.pos.x - stay) < 0.7 && Math.abs(soon) < 2.7) hop = true; }
          if (hop) go(to, q.z);
        } else go(to, q.z);
      }
      if (q.line && p.grounded) {
        aim = q.line;
        still = true;
        if (s.time - this.since > 0.5 && s.lineWait <= 0) out.linePressed = true;
      } else if (q.shove && !this.idler) {
        const k = sheet(q.shove);
        aim = k.handle;
        if (k.axis === 'z') { if (p.pos.z - k.at < 2.2 && Math.abs(k.at - k.spec.to) > 1) still = true; }
        else if (k.at < Math.min(q.y + 0.25, k.spec.to - 0.8)) still = true;
      }
      if (q.slide && p.grounded) out.slidePressed = this.rapid === 0;
      if (q.rail && !s.grind && p.grounded) { go(0, -96); if (p.pos.z < -91.6) hop = true; }
      if (still) mx = mz = 0;
      const wall = (mx || mz) && s.solids.some((b) => boxesOverlap(bodyBox({ x: p.pos.x + mx * 0.4, y: p.pos.y + 0.46, z: p.pos.z + mz * 0.4 }, PLAYER_BODY), b));
      if (!still && !q.side && !q.climb && !q.slide && p.grounded && (edge || (wall && s.time - this.since > 0.3))) hop = true;
      if (!still && q.jump && q.y > p.pos.y + 0.5 && p.grounded && !q.side && d < 5) hop = true;
      if (!still && q.climb && p.grounded && !wall && d > 3 && edge) hop = true;
      if (!p.grounded && !s.line && !s.grind && p.vel.y < 0.5 && p.airJumps > 0 && !q.climb && p.pos.y < q.y + 1.2 && d > 2.2) hop = true;
      if (!aim && foes[0] && !q.climb) aim = foes[0].pos;
      if (q.shove && !this.idler && s.time % 6 > 4.6 && foes[0]) aim = foes[0].pos;
      if (this.idler && q.shove) aim = null;
    }
    if (aim) {
      const e = s.eye(), ax = aim.x - e.x, az = aim.z - e.z;
      p.yaw = Math.atan2(-ax, -az);
      p.pitch = Math.atan2(aim.y - e.y, Math.hypot(ax, az));
      if (!q.line) { out.fireHeld = true; out.firePressed = this.rapid === 0; out.blastPressed = s.blastWait === 0; }
    } else if (mx || mz) { p.yaw = Math.atan2(-mx, -mz); p.pitch = 0; }
    const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    out.moveZ = mx * f.x + mz * f.z;
    out.moveX = mx * r.x + mz * r.z;
    if (hop && this.press <= 0) { out.jumpPressed = true; this.press = 0.24; }
    out.jumpHeld = true;
    return out;
  }
}

export function through(seed: number, o: { idler?: boolean; max?: number; from?: string; onStep?: (s: Sim, bot: PlaneBot, evs: SimEvent[]) => void } = {}) {
  const sim = planeSim(seed), bot = new PlaneBot(sim, o.idler);
  if (o.from) { bot.i = ROUTE.findIndex((k) => k.name === o.from); const q = ROUTE[bot.i]; sim.player.pos = { x: q.x, y: q.y + 0.1, z: q.z }; }
  const log: string[] = [], marks: Record<string, number> = {};
  let hurt = 0, deaths = 0, pits = 0, caught = 0, seenI = -1, seenT = 0, t = 0;
  const end = (done: boolean) => ({ sim, log, t, hurt, deaths, pits, caught, marks, done });
  for (; t < (o.max ?? 420); t += DT) {
    sim.step(bot.input(), DT);
    if (bot.i !== seenI) { seenI = bot.i; seenT = t; const n = ROUTE[bot.i].name; if (n && !(n in marks)) marks[n] = Math.round(t); }
    const p = sim.player.pos, here = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`;
    if (sim.midOn) seenT = t;
    if (t - seenT > 30) { log.push(`${t.toFixed(0)}s STUCK at ${bot.i} (${here}) for ${JSON.stringify(ROUTE[bot.i])}`); break; }
    const evs = sim.drain() as SimEvent[];
    o.onStep?.(sim, bot, evs);
    for (const e of evs) {
      if (e.type === 'hurt' || e.type === 'shellHit') { hurt += e.amount; log.push(`${t.toFixed(0)}s ${e.type} ${e.amount} at ${bot.i} (${here})`); }
      if (e.type === 'pit') { pits++; log.push(`${t.toFixed(0)}s pit at ${bot.i} (${here})`); }
      if (e.type === 'caught') { caught++; log.push(`${t.toFixed(0)}s caught at ${bot.i} (${here})`); }
      if (e.type === 'died') { deaths++; log.push(`${t.toFixed(0)}s died`); }
      if (e.type === 'respawned' || e.type === 'pit' || e.type === 'caught') bot.lost();
      if (e.type === 'miniDone' || e.type === 'checkpoint' || e.type === 'trigger') log.push(`${t.toFixed(0)}s ${e.type} ${'id' in e ? e.id : ''}`);
      if (e.type === 'bossIntro') return end(true);
    }
  }
  return end(false);
}
