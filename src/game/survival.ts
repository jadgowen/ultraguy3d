// SURVIVAL (the Sketchbook, after the ending): round after round, on one life. Two rounds of machines, drawn onto the
// page a wave at a time, and then a boss, in its own place, one you've beaten; and again, a bit more of everything. Past
// the first few, the bosses are as CULL's drawn them since (EX). Between rounds you're patched up a little, and now and
// then it draws three things in the air: walk into one and it's yours till you go down. Pure logic: src/play/bout.ts
// runs it (this ring, a boss's place, this ring again); the ring's src/levels/sketchbook.ts.
import type { Vec3 } from './collision';
import { type EnemyKind, HEAVY, WARP_IN, createEnemy } from './enemies';
import { KIN_WALKS, kinOf } from './kin';
import type { Rules } from './difficulty';
import type { Sim } from './sim';
import type { Levels } from './upgrades';
import { type Fighter, FIGHTERS } from '../levels/bouts';
import { RING } from '../levels/sketchbook';

export type BoonId = 'ink' | 'paper' | 'margin' | 'blotter' | 'charge' | 'tape' | 'redraw' | 'pencil' | 'sharp';
export interface BoonDef { name: string; how: string; colour: string; /** The most you can have. */ most: number }
export const BOONS: Record<BoonId, BoonDef> = {
  ink: { name: 'HEAVY INK', how: 'you hit a fifth harder', colour: '#ff5a4a', most: 99 },
  paper: { name: 'THICK PAPER', how: 'every hit takes a sixth less', colour: '#5fb4ff', most: 3 },
  margin: { name: 'WIDE MARGINS', how: 'eight more bars of life, full', colour: '#ffb070', most: 3 },
  blotter: { name: 'BLOTTER', how: 'every machine down mends you a little', colour: '#7fff9a', most: 2 },
  charge: { name: 'FULL CHARGE', how: 'OVERDRIVE’s ready at the start of every round', colour: '#c08aff', most: 1 },
  tape: { name: 'STICKY TAPE', how: 'go down once, and get back up', colour: '#fff4c0', most: 1 },
  redraw: { name: 'REDRAWN', how: 'all your life back, now', colour: '#ff8ac8', most: 99 },
  pencil: { name: 'SOFT PENCIL', how: 'their shots come slower', colour: '#c8ccd4', most: 2 },
  sharp: { name: 'SHARPENER', how: 'the Ultra Blast’s back sooner', colour: '#ffd23f', most: 2 },
};
export const BOON_IDS = Object.keys(BOONS) as BoonId[];

export const SURVIVAL = {
  /** Machines, machines, boss. */
  cycle: 3,
  /** What a round's machines come to, all told: at first, and more each round. (What each is worth: COST.) */
  budget: 8,
  more: 3.2,
  /** No more of them at once than this. */
  crowd: 14,
  /** From this round on they're tougher, so much a round. */
  toughFrom: 7,
  tougher: 0.09,
  /** And from the start, a bit more each round: what a hit takes, how quick their shots are, and one more of them at a time
   *  going for you every so many rounds. */
  harder: 0.1,
  /** (A boss's hits are big enough already: this much of it.) */
  bossHarder: 0.4,
  quicker: 0.015,
  bolder: 3,
  /** The next lot don't wait for the last of these: this many still up, and one more every so many rounds. */
  over: 4,
  /** The breath before a round's first wave; between waves; after a round. */
  ready: 2.6,
  gap: 1.1,
  after: 1.4,
  /** Patched up after each round, and after a boss: this much of your life. */
  heal: 0.18,
  healBoss: 0.4,
  /** Bosses go in: this many as they were; then as many again a toss-up; then all EX. */
  plain: 3,
  /** The two that can't come: one needs the walker, one the glider. */
  not: ['scale', 'skybox'] as Fighter[],
  boon: { out: 8, up: 1.3, reach: 1.7, wait: 0.7 },
  blotter: 1,
  margin: 2,
  bolts: { round: 5, boss: 20 },
};

/** What each machine's worth of a round's budget, and the first round it turns up in. */
const COST: Partial<Record<EnemyKind, readonly [number, number]>> = {
  hopper: [1, 1], drone: [1.2, 1], jack: [1.4, 1], moth: [1.4, 2], wisp: [1.5, 2], ripsaw: [2, 2], rammer: [2, 4], crane: [2, 4], needle: [2.2, 5], stutter: [2.2, 4],
  splitter: [2.6, 5], moon: [2.5, 7], tank: [3, 5], bomber: [2.8, 7], warden: [3.4, 8], strider: [3.6, 8], heavy: [8, 8],
};

export type Phase = 'ready' | 'wave' | 'rest' | 'boons' | 'boss' | 'over';
export interface Boon { id: BoonId; at: Vec3 }
export interface Run {
  round: number;
  phase: Phase;
  /** Seconds in it. */
  t: number;
  waves: EnemyKind[][];
  wave: number;
  /** All it's taken: seconds, machines, bosses. */
  time: number;
  machines: number;
  beaten: Fighter[];
  /** What's in the air, and what you've taken. */
  offer: Boon[];
  have: Partial<Record<BoonId, number>>;
  /** Who's still to come, in order; who's next, and whether it's EX. */
  order: Fighter[];
  next: { who: Fighter; ex: boolean } | null;
  /** Your life, from one place to the next (null: all of it). */
  hp: number | null;
  shell: number | null;
  /** The sticky tape's been used. */
  taped: boolean;
}

export type RunEvent =
  | { type: 'round'; n: number }
  | { type: 'wave'; n: number; of: number }
  | { type: 'cleared'; n: number }
  | { type: 'offered' }
  | { type: 'boon'; id: BoonId; at: Vec3 }
  /** Off to a boss. */
  | { type: 'boss'; who: Fighter; ex: boolean }
  | { type: 'mended'; at: Vec3 };

const shuffled = <T>(list: readonly T[], rng: () => number): T[] => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(rng() * (i + 1))); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const isBossRound = (n: number): boolean => n % SURVIVAL.cycle === 0;
/** Which round's the first with this many bosses gone. */
const has = (r: Run, id: BoonId): number => r.have[id] ?? 0;

/** A round's machines, a wave at a time: two or three sorts of them, so many of each as it comes to. */
export function wavesFor(round: number, rng: () => number): EnemyKind[][] {
  let left = SURVIVAL.budget + SURVIVAL.more * (round - 1);
  const n = round < 4 ? 2 : round < 13 ? 3 : 4, out: EnemyKind[][] = [];
  const kinds = (Object.keys(COST) as EnemyKind[]).filter((k) => COST[k]![1] <= round);
  for (let i = 0; i < n; i++) {
    let spend = left / (n - i);
    const cast = shuffled(kinds.filter((k) => COST[k]![0] <= spend && k !== 'heavy'), rng).slice(0, 3), wave: EnemyKind[] = [];
    left -= spend;
    // (now and then, from a way in, the last wave has a heavy at the front of it)
    if (i === n - 1 && round >= COST.heavy![1] && rng() < 0.5) { wave.push('heavy'); spend -= COST.heavy![0]; }
    for (let g = 0; spend > 0.4 && wave.length < SURVIVAL.crowd && g < 60; g++) {
      const k = cast[g % cast.length];
      if (COST[k]![0] > spend + 0.5) { if (cast.every((c) => COST[c]![0] > spend + 0.5)) break; continue; }
      wave.push(k);
      spend -= COST[k]![0];
    }
    if (!wave.length) wave.push('hopper', 'drone');
    out.push(wave);
  }
  return out;
}

export function startRun(done: readonly Fighter[], rng: () => number): Run {
  const pool = FIGHTERS.filter((f) => done.includes(f) && !SURVIVAL.not.includes(f));
  // (CULL's never first)
  const order = shuffled(pool, rng);
  if (order[0] === 'cull' && order.length > 1) order.push(order.shift()!);
  return { round: 1, phase: 'ready', t: 0, waves: wavesFor(1, rng), wave: -1, time: 0, machines: 0, beaten: [], offer: [], have: {}, order, next: null, hp: null, shell: null, taped: false };
}

/** What you've picked up, done to the file's rules. */
export const runRules = (r: Run, rules: Rules): Rules => ({
  ...rules, dealt: rules.dealt * (1 + 0.2 * has(r, 'ink')), taken: rules.taken * (1 - 0.16 * has(r, 'paper')) * (1 + SURVIVAL.harder * (r.phase === 'boss' ? SURVIVAL.bossHarder : 1) * (r.round - 1)),
  shots: rules.shots * (1 - 0.15 * has(r, 'pencil')) * Math.min(1.4, 1 + SURVIVAL.quicker * (r.round - 1)),
});
export const runLevels = (r: Run, l: Readonly<Levels>): Levels => ({ ...l, armour: l.armour + SURVIVAL.margin * has(r, 'margin') });

/** Into a new place: as you were in the last one. */
export function carryIn(r: Run, sim: Sim): void {
  sim.hp = Math.min(sim.maxHp, r.hp ?? sim.maxHp);
  if (sim.tools.has('aegisShell')) sim.shell = Math.min(sim.maxShell, r.shell ?? sim.maxShell);
  if (has(r, 'charge')) sim.ultra = 1;
  sim.spare = has(r, 'tape') && !r.taped ? 1 : 0;
}
function mend(r: Run, sim: Sim, k: number): void {
  sim.hp = Math.min(sim.maxHp, sim.hp + Math.round(sim.maxHp * k));
  r.hp = sim.hp;
  r.shell = sim.shell;
}

/** It's down: patched up; back to the ring, with something to pick. */
export function bossDown(r: Run, sim: Sim, rng: () => number): void {
  r.beaten.push(r.next!.who);
  r.next = null;
  mend(r, sim, SURVIVAL.healBoss);
  offer(r, sim, rng);
}

/** Three things in the air: none you've all of already. */
function offer(r: Run, sim: Sim, rng: () => number): void {
  const hurt = sim.hp < sim.maxHp * 0.65;
  const pool = shuffled(BOON_IDS.filter((id) => (id === 'tape' ? !has(r, 'tape') || r.taped : has(r, id) < BOONS[id].most) && (id !== 'redraw' || hurt) && (id !== 'charge' || !has(r, 'charge'))), rng).slice(0, 3);
  if (hurt && !pool.includes('redraw')) pool[Math.floor(rng() * 3)] = 'redraw';
  r.offer = pool.map((id, i) => ({ id, at: { x: (i - 1) * 4.2, y: SURVIVAL.boon.up, z: -SURVIVAL.boon.out } }));
  r.phase = 'boons';
  r.t = 0;
}

function nextRound(r: Run, rng: () => number, out: RunEvent[]): void {
  r.round++;
  r.t = 0;
  r.wave = -1;
  if (isBossRound(r.round) && r.order.length) {
    const n = r.beaten.length, who = r.order.shift()!;
    r.order.push(who); // (round again, once they've all been)
    r.next = { who, ex: n >= SURVIVAL.plain * 2 || (n >= SURVIVAL.plain && rng() < 0.5) };
    r.phase = 'boss';
    out.push({ type: 'boss', ...r.next });
    return;
  }
  r.waves = wavesFor(r.round, rng);
  r.phase = 'ready';
}

/** What's still up of this round. */
export const leftIn = (r: Run, sim: Sim): number => sim.enemies.filter((e) => e.alive || (e.warp ?? 0) > 0).length + r.waves.slice(r.wave + 1).reduce((n, w) => n + w.length, 0);

/** Puts a wave on the page: round the ring, the far side of you first, off the furniture. */
function draw(sim: Sim, kinds: EnemyKind[], tough: number): void {
  const you = sim.player.pos, away = Math.atan2(-you.z, -you.x), taken: { x: number; z: number }[] = [];
  const spots: { x: number; z: number }[] = [];
  for (const k of [0.62, 0.8, 0.42]) for (let i = 0; i < 26; i++) { const a = away + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * ((Math.PI * 2) / 26); spots.push({ x: Math.cos(a) * RING.radius * k, z: Math.sin(a) * RING.radius * k }); }
  [...kinds].sort((a, b) => (a === 'heavy' ? -1 : 0) - (b === 'heavy' ? -1 : 0)).forEach((kind, i) => {
    const room = kind === 'heavy' || kind === 'strider' ? 3 : 1.9, big = kind === 'heavy' || kind === 'strider' || kind === 'tank' ? 1.8 : 1;
    const q = spots.find((s) => taken.every((t) => Math.hypot(t.x - s.x, t.z - s.z) > room) && Math.hypot(s.x - you.x, s.z - you.z) > 7 && sim.floorAt(s.x, s.z, 1) !== null
      && ![[-1, 0], [1, 0], [0, -1], [0, 1]].some(([x, z]) => sim.floorAt(s.x + x * big, s.z + z * big, 9) !== 0)) ?? spots[i];
    taken.push(q);
    const flies = kinOf(kind) ? !KIN_WALKS(kind) : kind === 'drone' || kind === 'bomber';
    const e = createEnemy({ kind, pos: { x: q.x, y: flies ? (kind === 'bomber' ? 6 : 2.8) : kind === 'heavy' ? HEAVY.radius : 0.9, z: q.z }, ...(tough > 1 ? { tough } : {}) }, sim.rng() * 6 + i);
    e.spawned = true;
    e.warp = WARP_IN;
    e.aware = true;
    sim.enemies.push(e);
  });
}

/** One step of it, in the ring. (At a boss, only the clock: src/play/bout.ts says when it's down.) */
export function stepRun(r: Run, sim: Sim, dt: number, downed: number): RunEvent[] {
  const out: RunEvent[] = [], S = SURVIVAL, p = sim.player.pos;
  if (r.phase === 'over' || sim.dying > 0) return out;
  r.t += dt;
  r.time += dt;
  if (sim.spare === 0 && has(r, 'tape')) r.taped = true;
  if (downed) {
    r.machines += downed;
    if (has(r, 'blotter') && sim.hp < sim.maxHp) { sim.healing += downed * S.blotter * has(r, 'blotter'); out.push({ type: 'mended', at: { ...p } }); }
  }
  switch (r.phase) {
    case 'ready':
      if (r.t - dt === 0) { if (has(r, 'charge')) sim.ultra = 1; out.push({ type: 'round', n: r.round }); }
      if (r.t >= S.ready) { r.phase = 'wave'; r.t = S.gap; }
      break;
    case 'wave': {
      const up = sim.enemies.filter((e) => e.alive || (e.warp ?? 0) > 0).length, over = r.wave >= 0 && r.wave < r.waves.length - 1 ? Math.min(5, Math.floor(r.round / S.over)) : 0;
      if (up > over || (!over && sim.pieces.length)) { r.t = 0; break; }
      if (r.t < S.gap) break;
      if (++r.wave < r.waves.length) {
        sim.bolder = Math.min(6, Math.floor(r.round / S.bolder));
        draw(sim, r.waves[r.wave], 1 + Math.max(0, r.round - S.toughFrom) * S.tougher);
        out.push({ type: 'wave', n: r.wave + 1, of: r.waves.length });
        r.t = 0;
        break;
      }
      out.push({ type: 'cleared', n: r.round });
      mend(r, sim, S.heal);
      sim.enemyShots = [];
      r.phase = 'rest';
      r.t = 0;
      break;
    }
    case 'rest':
      if (r.t < S.after) break;
      if (isBossRound(r.round + 1) && r.order.length) nextRound(r, sim.rng, out);
      else { offer(r, sim, sim.rng); out.push({ type: 'offered' }); }
      break;
    case 'boons': {
      if (r.t < S.boon.wait) break;
      const got = r.offer.find((b) => Math.hypot(b.at.x - p.x, b.at.z - p.z) < S.boon.reach && p.y < 3);
      if (!got) break;
      take(r, sim, got.id);
      out.push({ type: 'boon', id: got.id, at: { ...got.at } });
      r.offer = [];
      nextRound(r, sim.rng, out);
      break;
    }
  }
  return out;
}

/** It's yours. */
export function take(r: Run, sim: Sim, id: BoonId): void {
  if (id === 'tape') { r.taped = false; sim.spare = 1; }
  r.have[id] = id === 'tape' ? 1 : has(r, id) + 1;
  if (id === 'margin') { sim.levels = { ...sim.levels, armour: sim.levels.armour + SURVIVAL.margin }; sim.hp = sim.maxHp; }
  if (id === 'redraw') sim.hp = sim.maxHp;
  if (id === 'charge') sim.ultra = 1;
  if (id === 'sharp') sim.blastK = 1 - 0.25 * r.have.sharp!;
}

/** What it pays: rounds got through, and bosses. */
export const runBolts = (r: Run): number => (r.round - 1) * SURVIVAL.bolts.round + r.beaten.length * SURVIVAL.bolts.boss;
