// A bot that goes through NORMAL's fortress (the real sim, everything on) by its waypoints: into the pads, over the gaps
// while the bands are lit, along the glass without stopping, down the long hall, up the lift, round the House. A
// waypoint in a room is where it is as the room's built: the bot works out where that's got to. `idler`: it won't run.
import { PLAYER_BODY } from '../src/game/player';
import { bodyBox, boxesOverlap } from '../src/game/collision';
import type { Vec3 } from '../src/game/collision';
import { driftState } from '../src/game/drift';
import type { SimEvent, SimInput } from '../src/game/sim';
import { Sim } from '../src/game/sim';
import { quarterPoint } from '../src/game/turn';
import { CHAPTERS } from '../src/levels/index';
import { ARENA, BOTTOM, BUOY, FALL, HOUSE, ISLANDS, LEAPS, MISSION6, PANES, ROOM_B, UNDER, inRoom, shaftY } from '../src/levels/mission6';
import { DT, idle, seeded } from './cityBot';

export const ROOM_TOOLS = ['springBoots', 'edgeBlade', 'aegisShell', 'rayLine'];
export const roomSim = (seed: number) => new Sim(CHAPTERS.mission6.level, seeded(seed), [], { tools: ROOM_TOOLS as never });

export interface Way { x: number; y: number; z: number; name?: string; jump?: boolean; /** Where it is in this room, as it's built. */ room?: string; /** Into the pad here. */ pad?: boolean; line?: boolean; band?: number; when?: (s: Sim) => boolean; near?: number }
const w = (x: number, y: number, z: number, more: Partial<Way> = {}): Way => ({ x, y, z, ...more });
const mid = (b: { min: Vec3; max: Vec3 }, more: Partial<Way> = {}) => w((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2, more);
const inB = (x: number, y: number, z: number, more: Partial<Way> = {}) => { const q = inRoom(ROOM_B, x, y, z, x, y, z).min; return w(q.x, q.y, q.z, { room: 'b', ...more }); };
const inH = (x: number, y: number, z: number, more: Partial<Way> = {}) => { const q = inRoom(HOUSE, x, y, z, x, y, z).min; return w(q.x, q.y, q.z, { room: 'house', ...more }); };
const j = { jump: true };
/** Fallen through this pane. */
const through1 = (i: number) => (s: Sim) => s.rooms[2].turns.length > 0 && s.player.pos.y < shaftY(PANES[i].d) - 2;
export const ROUTE: Way[] = [
  w(0, 0, 72), w(0, 0, 63), mid(ISLANDS[0], j), mid(ISLANDS[1], j), mid(ISLANDS[2], j), w(-2, 2, 31),
  mid(BUOY, { line: true }), w(0, 0, 12, j), w(0, 0, 3, { name: 'pad' }), w(0, 0, -7),
  w(2, 0, -13, { room: 'a', name: 'roomA' }), w(7, 1, -13, { room: 'a', pad: true }),
  w(7, 7, -17, { room: 'a' }), w(7, 7, -25, { room: 'a' }), w(0, 0, -29, { name: 'leaps' }),
  w(0, 0, LEAPS[0].to - 2, { jump: true, band: 0 }), w(-1, 0, LEAPS[1].from + 0.8), w(0, 0, LEAPS[1].to - 1.5, { jump: true, band: 1 }), w(0, 0, -59, { name: 'bridge' }),
  w(0, 0, -101.5, { near: 1.2 }), w(0, 0, -106), inB(2, 0, 2.5, { name: 'roomB' }), inB(6, 1.5, 2.5, { pad: true }),
  inB(6, 6, -1.9), inB(6, 9.5, 2.5), inB(3.5, 12, 2.5, { pad: true }), inB(0, 12, -1.9), inB(-3.5, 12, 2.5), inB(-6, 10.5, 2.5, { pad: true }),
  inB(-6, 6, -1.9), inB(-6, 2.5, 2.5), inB(-3.5, 0, 2.5, { pad: true }), inB(-4.6, 0, -1, {}), inB(-4.6, 0, -3.4, { when: (s) => s.player.pos.y < -2 }),
  w(0, UNDER.y, -124, { name: 'under' }), w(0, UNDER.y, -132), w(0, UNDER.y, -142, { name: 'fall' }),
  w(4, shaftY(PANES[0].d), -164, { when: through1(0) }), w(3.2, shaftY(PANES[1].d), -164, { when: through1(1) }), w(-3, shaftY(PANES[2].d), -164, { when: through1(2) }), w(2.2, BOTTOM, -168.4, { name: 'bottom' }), w(0, BOTTOM, -171.5), w(0, BOTTOM, -177),
  w(0, BOTTOM, -181, { when: (s) => s.player.pos.y > 0.1, name: 'lift' }), w(0, 0, -187), w(5, 0, -192, { name: 'deck' }), w(0, 0, -196), w(0, 0, -200),
  inH(9, 0, 1, { name: 'house' }), inH(12, 2, 0, { pad: true }),
  inH(12, 6, 7), inH(12, 12, 7), inH(12, 20.5, 7), inH(12, 21, 0), inH(10, 24, 0, { pad: true }),
  inH(8, 24, 6.4), inH(-4, 24, 7), inH(-10, 24, 5), inH(-10, 24, 0), inH(-12, 22, 0, { pad: true }),
  inH(-12, 19, 0), inH(-12, 12, 0), w(0, 0, -224, { name: 'out' }), w(0, 0, -234), w(0, 0, -243, { name: 'court' }), w(0, 0, -254), w(0, 0, -270), w(0, 0, -279), w(0, 0, ARENA.centre.z + 9, { name: 'hall' }),
];

export class RoomBot {
  i = 0; since = 0; press = 0; rapid = 0; best = 0;
  constructor(readonly sim: Sim, readonly idler = false) {}
  /** Where a waypoint is now. */
  at(q: Way): Vec3 {
    const r = q.room && this.sim.rooms.find((k) => k.spec.id === q.room);
    return r ? r.turns.reduce((v, t) => quarterPoint(v, r.spec.centre, t.axis, t.dir), { x: q.x, y: q.y, z: q.z }) : q;
  }
  /** Back at a checkpoint: on from the nearest waypoint at or before where it had got to. */
  lost(): void {
    const p = this.sim.player.pos, d = (k: Way) => { const a = this.at(k); return Math.hypot(a.x - p.x, (a.y - p.y) * 2, a.z - p.z); };
    let b = 0;
    ROUTE.forEach((k, i) => { if (i <= this.i && d(k) < d(ROUTE[b]) - 0.01) b = i; });
    this.i = Math.min(b, ROUTE.length - 1);
    this.since = this.sim.time;
  }
  input(): SimInput {
    const s = this.sim, p = s.player, out: SimInput = { ...idle };
    this.press -= DT;
    this.rapid = (this.rapid + 1) % 14;
    const q = ROUTE[this.i], to = this.at(q), from = this.i ? this.at(ROUTE[this.i - 1]) : null;
    let mx = 0, mz = 0, hop = false, aim: Vec3 | null = null;
    const go = (x: number, z: number, near = 0) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; } return d; };
    const foes = s.enemies.filter((e) => e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.y - p.pos.y, e.pos.z - p.pos.z) < 22 && s.sight(s.eye(), e.pos).clear).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z));
    const mini = s.mini;
    if (mini?.state === 'on') {
      // Its open eye; and not in the third of the way that eye burns
      const lane = s.wallLane(), eyes = s.enemies.filter((e) => e.kind === 'eye'), eye = eyes[lane], x = eye ? (eye.pos.x < -1 ? 2 : -2) : p.pos.x;
      go(x, -264.5 + Math.sin(s.time * 0.7), 0.3);
      aim = eye?.alive ? eye.pos : foes.filter((e) => e.kind !== 'eye')[0]?.pos ?? null;
      // (Something about that it can't see: go and find it)
      const add = s.enemies.find((e) => e.alive && e.kind !== 'eye');
      if (!aim && add && s.time % 12 > 5) go(add.pos.x, add.pos.z, 3);
    } else {
      const next = () => { this.i = Math.min(ROUTE.length - 1, this.i + 1); this.since = s.time; };
      const d = go(to.x, to.z, 0.1), turned = q.pad && s.rooms.some((r) => r.spec.id === q.room && r.turning);
      if (turned || (!q.pad && (q.name !== 'bottom' || s.rooms[2].turns.length > 0) && (q.when ? q.when(s) : d < (q.near ?? 0.6) && Math.abs(to.y - p.pos.y) < 1.4 && (p.grounded || !q.jump)))) { if (this.i < ROUTE.length - 1) next(); }
      else {
        const wall = s.solids.some((b) => boxesOverlap(bodyBox({ x: p.pos.x + mx * 0.4, y: p.pos.y + 0.46, z: p.pos.z + mz * 0.4 }, PLAYER_BODY), b));
        if (q.band !== undefined && p.grounded && Math.abs(p.pos.z - LEAPS[q.band].from) < 2.5) {
          const lit = driftState(MISSION6.drifts![q.band], s.time) === 'on' && driftState(MISSION6.drifts![q.band], s.time + 0.9) === 'on';
          if (!lit) go(from!.x, from!.z, 0.2);
          else if (p.pos.z < LEAPS[q.band].from + 0.5) hop = true;
        } else if (q.line && p.grounded) {
          aim = MISSION6.anchors![0];
          if (s.time - this.since > 0.6 && s.lineCooldown <= 0) out.linePressed = true;
          mx = mz = 0;
        } else if (q.jump && p.grounded) {
          const edge = !s.solids.some((b) => p.pos.x + mx * 0.5 > b.min.x && p.pos.x + mx * 0.5 < b.max.x && p.pos.z + mz * 0.5 > b.min.z && p.pos.z + mz * 0.5 < b.max.z && b.max.y > p.pos.y - 0.5 && b.max.y < p.pos.y + 0.3);
          if (edge) hop = true;
        } else if (wall && p.grounded && !q.pad) hop = true;
        // A pane gone in front: jump it
        if (p.grounded && !q.room && !q.line && p.pos.z < -59 && p.pos.z > -101) {
          const x = p.pos.x, z = p.pos.z - 0.6;
          if (!s.solids.some((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && Math.abs(b.max.y - p.pos.y) < 0.4)) hop = true;
          if (this.idler && Math.floor(s.time / 1.2) % 2) mx = mz = 0;
        }
        if (!p.grounded && p.vel.y < 0.5 && p.airJumps > 0 && (hopAt(this, p.pos) || (wall && !q.pad)) && p.pos.z > -164 - 1e9) hop = hop || (p.pos.y < to.y + 1.2 && d > 1.5 && (!!q.jump || (p.pos.z < -59 && p.pos.z > -101))) || wall;
      }
      // Out from under what's about to come down
      for (const k of s.weights) if ((k.state === 'warn' || k.state === 'fall') && k.pos.y > p.pos.y && k.spec.room === 'fall' && Math.abs(k.pos.x - p.pos.x) < k.half + 0.6) { mx = k.pos.x > 0 ? -1 : 1; mz = 0; }
      if (!aim && foes[0] && !q.pad) aim = foes[0].pos;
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
const hopAt = (_b: RoomBot, _p: Vec3) => true;

export function through(seed: number, o: { idler?: boolean; max?: number; from?: string; onStep?: (s: Sim, bot: RoomBot, evs: SimEvent[]) => void } = {}) {
  const sim = roomSim(seed), bot = new RoomBot(sim, o.idler);
  if (o.from) { bot.i = ROUTE.findIndex((k) => k.name === o.from); const q = bot.at(ROUTE[bot.i]); sim.player.pos = { ...q, y: q.y + 0.1 } as Vec3; }
  const log: string[] = [], marks: Record<string, number> = {}, seen = new Set<string>();
  let hurt = 0, deaths = 0, pits = 0, seenI = -1, seenT = 0, t = 0;
  for (; t < (o.max ?? 420); t += DT) {
    const i = bot.i;
    sim.step(bot.input(), DT);
    if (bot.i !== seenI) { seenI = bot.i; seenT = t; const n = ROUTE[bot.i].name; if (n && !(n in marks)) marks[n] = Math.round(t); }
    const p = sim.player.pos, here = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`;
    if (sim.mini?.state === 'on') seenT = t;
    if (t - seenT > 30) { log.push(`${t.toFixed(0)}s STUCK at ${i} (${here}) for ${JSON.stringify(bot.at(ROUTE[i]))}`); break; }
    const evs = sim.drain() as SimEvent[];
    o.onStep?.(sim, bot, evs);
    for (const e of evs) {
      if (e.type === 'weight') { seen.add(e.what); if (e.what !== 'warn' && e.what !== 'let') log.push(`${t.toFixed(1)}s ${e.what} (${here})`); }
      if (e.type === 'tipping' || e.type === 'turnEnd') log.push(`${t.toFixed(1)}s ${e.type} ${e.room} (${here})`);
      if (e.type === 'hurt' || e.type === 'shellHit') { hurt += e.amount; log.push(`${t.toFixed(0)}s ${e.type} ${e.amount} at ${i} (${here})`); }
      if (e.type === 'pit') { pits++; log.push(`${t.toFixed(0)}s pit at ${i} (${here})`); }
      if (e.type === 'died') { deaths++; log.push(`${t.toFixed(0)}s died`); }
      if (e.type === 'respawned' || e.type === 'pit') bot.lost();
      if (e.type === 'miniDone' || e.type === 'checkpoint') log.push(`${t.toFixed(0)}s ${e.type}`);
      if (e.type === 'bossIntro') return { sim, log, t, hurt, deaths, pits, marks, seen, done: true };
    }
  }
  return { sim, log, t, hurt, deaths, pits, marks, seen, done: false };
}
void FALL;
