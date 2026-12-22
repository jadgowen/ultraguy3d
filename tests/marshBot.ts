// A bot that crosses FOG's marsh (the real sim, everything on): along the way, lighting each lantern it needs before it
// sets off, jumping from board to board, riding the ferry, up the tower and off it, and the run with the ember.
// `dark`: it never lights a thing.
import { champInput } from './champBot';
import { boxesOverlap, bodyBox } from '../src/game/collision';
import type { Vec3 } from '../src/game/collision';
import { PLAYER_BODY } from '../src/game/player';
import type { SimEvent, SimInput } from '../src/game/sim';
import { Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels/index';
import { BELL, HATCH, LOFT, MISSION5, RUN, SNAGS, STEPS, TOWER } from '../src/levels/mission5';
import { DT, idle, seeded } from './cityBot';

export const MARSH_TOOLS = ['springBoots', 'edgeBlade', 'aegisShell', 'rayLine'];
export const marshSim = (seed: number) => new Sim(CHAPTERS.mission5.level, seeded(seed), [], { tools: MARSH_TOOLS as never });

export interface Way { x: number; y: number; z: number; jump?: boolean; /** These lanterns, lit with this long left, before setting off to here. */ light?: number[]; ride?: boolean; when?: (s: Sim) => boolean; name?: string }
const w = (x: number, y: number, z: number, more: Partial<Way> = {}): Way => ({ x, y, z, ...more });
const lampAt = (x: number, z: number, y?: number) => {
  const i = MISSION5.glow!.lamps.findIndex((l) => Math.abs(l.at.x - x) < 0.1 && Math.abs(l.at.z - z) < 0.1 && (y === undefined || Math.abs(l.at.y - y) < 0.1));
  if (i < 0) throw new Error(`no lantern at ${x} ${z}`);
  return i;
};
const boards = (from: number, to: number) => MISSION5.blocks.filter((b) => b.drawn && b.kind === 'platform' && (b.min.z + b.max.z) / 2 < from && (b.min.z + b.max.z) / 2 > to).map((b) => ({ x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 })).sort((a, b) => b.z - a.z);
const j = { jump: true };
const cause = boards(-55, -90);
export const ROUTE: Way[] = [
  w(0, 0, -12), w(0, 0, -25, { name: 'landing' }), ...boards(-26, -44).map((b, i) => w(b.x, b.y, b.z, i ? j : { ...j, light: [lampAt(3, -34)] })), w(0, 0, -47, j),
  w(0.5, 0, -53.6, { name: 'causeway' }), ...cause.map((b, i) => w(b.x, b.y, b.z, i === 0 ? { ...j, light: [lampAt(2.6, -63.5), lampAt(-5, -81)] } : i === 4 ? { ...j, light: [lampAt(-5, -81)] } : j)), w(-12, 0, -92.4, j),
  w(-11, 0, -100, { name: 'village' }), w(-10, 0, -112), w(-9.1, 0, -116.6), w(-9.1, 1.7, -119, j), w(-10, 3.4, -122.4, j), w(-9.4, 3.4, -128, { name: 'roofs' }),
  w(-9, 3.6, -131.6, { ...j, light: [lampAt(-8, -132.5)] }), w(-6, 3.9, -134.8, j), w(-2.6, 4, -136.4, j), w(-1.4, 4, -142.2), w(-0.6, 4, -146, { ...j, light: [lampAt(-3.5, -149)] }), w(1, 3.6, -149.6, j), w(3.4, 3.2, -153, j), w(4.2, 3, -157.4, j), w(5, 3, -163),
  w(5, 0, -166), w(6, 0, -175, { name: 'ferry' }), w(6, 0, -179.4, { when: (s) => s.movers[0].at < 0.01 }), w(6, 0, -244, { ...j, ride: true, when: (s) => s.movers[0].at > 0.99 }),
  w(6, 0, -253, { name: 'tower' }), w(6, 0, -259), w(TOWER.x - 4, 0, -262), w(TOWER.x - 4, 0, -271), w(STEPS[0].at.x, STEPS[0].at.y, STEPS[0].at.z, { ...j, light: [lampAt(TOWER.x, TOWER.z, 4.8)] }),
  ...STEPS.slice(1).map((s, i): Way => w(s.at.x, s.at.y, s.at.z, { ...j, ...(i + 1 === 7 ? { light: [lampAt(TOWER.x, TOWER.z, 13.2)] } : i + 1 === 14 ? { light: [lampAt(TOWER.x, TOWER.z, 21.4)] } : {}) })),
  w((STEPS[20].at.x + TOWER.x) / 2 + 1, TOWER.roof, HATCH.z0 - 1, j),
  w(LOFT.x, LOFT.y, LOFT.z, { name: 'loft' }), w(TOWER.x, TOWER.roof, TOWER.z - 9.4, { when: (s) => s.midOver }), w(TOWER.x, -2.6, -285, { ...j, when: (s) => s.glow!.rung >= 0 }), w(TOWER.x, -2.6, -294), w(TOWER.x, 0, -299, j),
  w(6, 0, -306.5, { name: 'run' }), w(6, 0, -309.4), ...RUN.map((p) => w(p.x, p.y, p.z, j)), w(2, 0, -352.6, j), w(2, 0, -354.5), w(2.4, 0, -357.8), ...boards(-360, -402).map((p) => w(p.x, p.y, p.z, j)), w(0, 0, -404.4, j), w(0, 0, -412, { name: 'grove' }), w(0, 0, -423),
];

export class MarshBot {
  i = 0; press = 0; since = 0; rapid = 0;
  constructor(readonly sim: Sim, readonly dark = false) {}
  lost(): void {
    const p = this.sim.player.pos;
    let best = Infinity;
    ROUTE.forEach((q, i) => { const d = Math.hypot(q.x - p.x, (q.y - p.y) * 3, q.z - p.z); if (d < best) { best = d; this.i = i; } });
    this.since = this.sim.time;
  }
  input(): SimInput {
    const champ = champInput(this.sim);
    if (champ) return champ;
    const s = this.sim, p = s.player, out: SimInput = { ...idle }, q = ROUTE[Math.min(this.i, ROUTE.length - 1)], from = ROUTE[this.i - 1], g = s.glow!;
    this.press = Math.max(0, this.press - DT);
    this.rapid = (this.rapid + 1) % 12;
    let mx = 0, mz = 0, hop = false, aim: Vec3 | null = null;
    const go = (x: number, z: number, near = 0.2) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; } return d; };
    const foes = s.enemies.filter((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 15 && Math.abs(e.pos.y - p.pos.y) < 7 && s.sight(s.eye(), e.pos).clear).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z));
    if (s.mini?.state === 'on') {
      const m = s.mini.spec.at, a = Math.atan2(p.pos.z - m.z, p.pos.x - m.x) + 0.6;
      go(m.x + Math.cos(a) * 4.6, m.z + Math.sin(a) * 4.6);
      if (foes[0] && Math.hypot(foes[0].pos.x - p.pos.x, foes[0].pos.z - p.pos.z) < 5) hop = true;
      aim = foes[0]?.pos ?? null;
    } else {
      let hold = !!q.when && !q.when(s);
      const need = this.dark ? undefined : q.light?.find((i) => !g.lamps[i].lit || g.lamps[i].left < 8);
      if (p.grounded && need !== undefined && s.time - this.since < 25) { hold = true; aim = g.lamps[need].at; }
      // The bell
      if (q.when && !hold ? false : from && Math.abs(from.z - (TOWER.z - 9.4)) < 0.1 && g.rung < 0) { aim = BELL; hold = true; }
      if (hold) {
        // (Riding: keep to the middle of it, off its logs, round its wrecks)
        if (q.ride) {
          const deck = s.movers[0].boxes[0], cz = (deck.min.z + deck.max.z) / 2 + 0.8, n = SNAGS.find((k) => k.z < p.pos.z + 0.6 && k.z > p.pos.z - 5);
          go(n?.side ? 6 - n.side * 1.9 : 6, cz, 0.15);
          const last = s.movers[0].at, v = ((last - (this.was ?? last)) * -58) / DT;
          if (n && !n.side && p.pos.z - n.z < 0.75 + Math.abs(v) * 0.16 && p.pos.z > n.z) hop = true;
        } else if (from) go(from.x, from.z, 0.15);
      } else {
        const d = go(q.x, q.z);
        if (d < 0.6 && p.grounded && Math.abs(q.y - p.pos.y) < 0.9 && this.i < ROUTE.length - 1) { this.i++; this.since = s.time; }
        const wall = s.solids.some((b) => boxesOverlap(bodyBox({ x: p.pos.x + mx * 0.4, y: p.pos.y + 0.46, z: p.pos.z + mz * 0.4 }, PLAYER_BODY), b));
        const edge = from && Math.hypot(from.x - p.pos.x, from.z - p.pos.z) > 0.7;
        if (p.grounded && ((q.jump && (edge || d < 3)) || (wall && s.time - this.since > 1))) hop = true;
        if (!p.grounded && p.vel.y < 1 && p.airJumps > 0 && q.jump && d > 1 && (p.pos.y < q.y + 0.3 || d > 3) && p.pos.y - q.y < 4) hop = true;
        if (p.inWater && q.jump && p.vel.y < 1) hop = true;
      }
      // Shoot what's near, if it isn't the lantern's turn
      if (!aim && foes[0] && !(this.i > ROUTE.findIndex((k) => k.name === 'run'))) aim = foes[0].pos;
    }
    this.was = s.movers[0].at;
    if (aim) {
      const e = s.eye(), ax = aim.x - e.x, az = aim.z - e.z;
      p.yaw = Math.atan2(-ax, -az);
      p.pitch = Math.atan2(aim.y - e.y, Math.hypot(ax, az));
      out.fireHeld = true;
      out.firePressed = this.rapid === 0;
      out.blastPressed = s.blastWait === 0 && foes.length > 0 && aim === foes[0].pos;
    } else if (mx || mz) { p.yaw = Math.atan2(-mx, -mz); p.pitch = 0; }
    const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    out.moveZ = mx * f.x + mz * f.z;
    out.moveX = mx * r.x + mz * r.z;
    if (hop && this.press <= 0) { out.jumpPressed = true; this.press = 0.22; }
    out.jumpHeld = true;
    return out;
  }
  was: number | undefined;
}

export function cross(seed: number, o: { dark?: boolean; max?: number; from?: string } = {}) {
  const sim = marshSim(seed), bot = new MarshBot(sim, o.dark);
  if (o.from) { bot.i = ROUTE.findIndex((k) => k.name === o.from); const q = ROUTE[bot.i]; sim.player.pos = { x: q.x, y: q.y, z: q.z }; }
  const log: string[] = [];
  let hurt = 0, deaths = 0, pits = 0, seenI = -1, seenT = 0, t = 0;
  const marks: Record<string, number> = {}, seen = new Set<string>();
  for (; t < (o.max ?? 480); t += DT) {
    const at = bot.i;
    sim.step(bot.input(), DT);
    if (bot.i !== seenI) { seenI = bot.i; seenT = t; const n = ROUTE[bot.i].name; if (n && !(n in marks)) marks[n] = Math.round(t); }
    const p = sim.player.pos, here = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`;
    if (sim.midOn) seenT = t;
    if (t - seenT > 45 && !sim.midOn) { log.push(`${t.toFixed(0)}s STUCK at ${at} (${here}) for ${JSON.stringify(ROUTE[at])}`); break; }
    for (const e of sim.drain() as SimEvent[]) {
      if (e.type === 'glow') { seen.add(e.what); if (e.what !== 'lit' && e.what !== 'low' && e.what !== 'out') log.push(`${t.toFixed(0)}s ${e.what} at ${at}`); }
      if (e.type === 'hurt' || e.type === 'shellHit') { hurt += e.amount; log.push(`${t.toFixed(0)}s ${e.type} ${e.amount} at ${at} (${here})`); }
      if (e.type === 'pit') { pits++; log.push(`${t.toFixed(0)}s pit at ${at} for ${ROUTE[at].x.toFixed(1)},${ROUTE[at].z.toFixed(1)}`); }
      if (e.type === 'died') { deaths++; log.push(`${t.toFixed(0)}s died`); }
      if (e.type === 'respawned' || e.type === 'pit' || (e.type === 'glow' && e.what === 'caught')) bot.lost();
      if (e.type === 'miniDone' || e.type === 'checkpoint') log.push(`${t.toFixed(0)}s ${e.type}`);
      if (e.type === 'bossIntro') return { sim, log, t, hurt, deaths, pits, marks, seen, done: true };
    }
    if (sim.player.grounded && bot.i > 0 && p.y < Math.min(ROUTE[bot.i].y, ROUTE[bot.i - 1].y) - 1.6 && !sim.player.inWater) bot.lost();
  }
  return { sim, log, t, hurt, deaths, pits, marks, seen, done: false };
}
