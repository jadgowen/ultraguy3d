// Getting through it: what you walk into and what it sets off, the arena shut and open, cores and collectors, the range and the
// games at home, and winning.
import type { Sim } from '../sim';
import { islandLive, islandMid } from '../edge';
import { createFace } from '../face';
import { type Boss, bossDef } from '../boss';
import { VOID, type VoidOut, type VoidPhase, emptyVoidOut, stepBreak, stepVoid, tileSolid, tileUnder, zapHits } from '../cullArena';
import { SEAL } from '../turn';
import { type Box, type Vec3, bodyBox, boxesOverlap, v3 } from '../collision';
import { type Enemy, COLLECTOR, MINE, WARP_IN, createEnemy } from '../enemies';
import type { Level } from '../level';
import { lineOfSight } from '../enemies';
import { hitBall, stepBall, stepSeek } from '../home';
import { hitRange, targetsLeft } from '../range';
import { UPGRADE } from '../upgrades';
import { PLAYER_BODY, bodyOf, lookDir } from '../player';
import { MAX_ENERGY } from '../weapons';
import { type SimInput } from './events';
import { CLIP_WALL, COLLECTORS, INVULN_TIME, SHELL, USE_ANGLE, USE_REACH, VICTORY_TIME } from './numbers';
import { useIllusion } from './tricks';
import { useCube } from './works';

export function updateHome(sim: Sim, dt: number): void {
  const p = sim.player, s = sim.seek, was = s ? { ...s.spots[s.at] } : null;
  if (s && was) {
    const eye = sim.eye(), cue = stepSeek(s, dt, eye, lookDir(p.yaw, p.pitch), (to) => lineOfSight(eye, to, sim.solids), sim.rng);
    if (cue) sim.emit({ type: 'seek', cue, at: was, found: s.found, time: s.t });
  }
  if (!sim.ball) return;
  const water = (x: number, z: number) => sim.level.water.find((w) => x > w.min.x && x < w.max.x && z > w.min.z && z < w.max.z)?.max.y ?? null;
  for (const c of stepBall(sim.ball, dt, { solids: sim.solids, water, player: { pos: p.pos, h: bodyOf(p).hi.y, vel: p.vel, yaw: p.yaw }, bounds: sim.level.home!.bounds })) sim.emit({ type: 'ball', cue: c.what, n: c.n, at: c.at });
}

export function punt(sim: Sim, dir: Vec3, speed: number): void {
  if (!sim.ball) return;
  const c = hitBall(sim.ball, dir, speed);
  sim.emit({ type: 'ball', cue: c.what, n: c.n, at: c.at });
}

export function hitRangeTarget(sim: Sim, i: number, blade: boolean, at: Vec3): void {
  const r = sim.range;
  if (!r) return;
  const t = r.targets[i];
  const res = hitRange(r, i, blade);
  if (res === 'glanced') sim.emit({ type: 'guarded', at });
  if (res === 'broke' || res === 'cleared') sim.emit({ type: 'rangeHit', at: { ...t.pos }, left: targetsLeft(r) });
  if (res === 'cleared') sim.emit({ type: 'rangeDone', time: r.t });
}

/** A seeker mine went off: it hurts you if you're close. */
export function blowMine(sim: Sim, e: Enemy): void {
  if (!e.boom) return;
  e.boom = false;
  sim.emit({ type: 'mineBoom', at: { ...e.pos } });
  const c = sim.chest();
  if (Math.hypot(c.x - e.pos.x, c.y - e.pos.y, c.z - e.pos.z) < MINE.blast) sim.hurt(MINE.damage, e.pos);
}

/** CULL's arena, each step: the hall breaking (the cinematic), then the floor changing under you. */
export function stepArena(sim: Sim, dt: number): void {
  const v = sim.arena;
  const b = sim.boss;
  if (!v || !b) return;
  const p = sim.player;
  const standing = p.grounded || p.vel.y <= 0 ? tileUnder(v, p.pos) : null;
  const was = standing ? { ...standing.at } : null;
  const out: VoidOut = emptyVoidOut();
  if (b.cull && b.mode === 'intro' && b.cull.cinematic) stepBreak(v, b.t + dt, dt, out);
  else if (v.broken && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead') {
    if (b.cull?.full?.stage === 'inside') return; // (you're not there)
    const phase: VoidPhase = b.cull?.risen ? 'ring' : b.cull?.act === 2 ? 'shuffle' : 'drift'; // (its final form: the ring)
    const look = lookDir(p.yaw, p.pitch);
    const l = Math.hypot(look.x, look.z) || 1;
    stepVoid(v, dt, phase, { feet: p.pos, look: { x: look.x / l, z: look.z / l }, rng: sim.rng, standing, keep: b.cull?.refuge ?? null }, out);
  } else return;
  // Whatever you're standing on carries you
  if (standing && was && tileSolid(standing)) {
    p.pos = { x: p.pos.x + standing.at.x - was.x, y: p.pos.y + standing.at.y - was.y, z: p.pos.z + standing.at.z - was.z };
  }
  for (const g of out.walls) sim.cullGroup(g);
  for (const at of out.warned) sim.emit({ type: 'tileWarn', at });
  for (const at of out.gone) sim.emit({ type: 'tileGone', at });
  for (const at of out.back) sim.emit({ type: 'tileBack', at });
  for (const at of out.dropped) sim.emit({ type: 'tileDropped', at });
  if (out.shifted) sim.emit({ type: 'tileShift', at: out.shifted });
  if (out.cracked) sim.emit({ type: 'floorCracked', at: { ...p.pos } });
  if (out.ringed) sim.emit({ type: 'ringFormed', at: { ...p.pos } });
  for (const at of out.zapMarked) sim.emit({ type: 'tileZapMarked', at });
  for (const at of out.zapped) sim.emit({ type: 'tileZapped', at });
  // A zap's burn: it has you if you're on it
  for (const t of v.tiles) {
    if (t.zap >= 0 && zapHits(t, p.pos)) {
      t.zapHit = true;
      sim.emit({ type: 'tileZapHit', at: { ...p.pos } });
      sim.hurt(VOID.zap.damage, null);
    }
  }
  if (out.changed && !out.walls.length) sim.updateSolids();
}

/**
 * The checkpoint's ground may have gone since you reached it: coming back there would only drop you into
 * the abyss again, and again. So you come back at the nearest checkpoint that's still standing.
 */
export function standingCheckpoint(sim: Sim): void {
  if (sim.groundUnder(sim.checkpoint.spawn)) return;
  const near = sim.checkpoint.spawn;
  let best: Level['checkpoints'][number] | null = null;
  let bestD = Infinity;
  for (const cp of sim.level.checkpoints) {
    if (!sim.groundUnder(cp.spawn)) continue;
    const d = Math.hypot(cp.spawn.x - near.x, cp.spawn.z - near.z);
    if (d < bestD) {
      best = cp;
      bestD = d;
    }
  }
  if (best) sim.checkpoint = best;
}

/** Brings a deleted group back. */
/**
 * A boss fight's starting: the way in shuts behind you (a door's already locked; an arena with a seal
 * puts it up, and if you're standing in it you're nudged in to the boss's side), and every machine still
 * about leaves, shots and all. None is placed in an arena, so they're all strays that would wander in
 * (and the spawners are already quiet once a boss is awake).
 */
export function closeArena(sim: Sim, b: Boss): void {
  const p = sim.player;
  const seal = sim.level.blocks.filter((k) => k.group === SEAL);
  if (seal.length) {
    sim.restoreGroup(SEAL);
    for (const k of seal) {
      if (!boxesOverlap(bodyBox(p.pos, bodyOf(p)), k)) continue;
      // Out of it, on the boss's side, along its thin way
      const thinX = k.max.x - k.min.x < k.max.z - k.min.z;
      const r = PLAYER_BODY.hi.x + 0.05;
      if (thinX) p.pos.x = b.spawn.x < k.min.x ? k.min.x - r : k.max.x + r;
      else p.pos.z = b.spawn.z < k.min.z ? k.min.z - r : k.max.z + r;
    }
  }
  let gone = 0;
  for (const e of sim.enemies) {
    if (!e.alive) continue;
    e.alive = false;
    gone++;
  }
  sim.enemyShots = [];
  if (gone) sim.emit({ type: 'arenaCleared', n: gone });
}

/** Triggers he's walked into, notes he's touched, and what the use button would use. */
export function updateStory(sim: Sim, input: SimInput): void {
  const p = sim.player.pos;
  const inBox = (a: Box) => p.x > a.min.x && p.x < a.max.x && p.y > a.min.y && p.y < a.max.y && p.z > a.min.z && p.z < a.max.z;
  for (const t of sim.level.triggers ?? []) {
    if (sim.fired.has(t.id) || !t.areas.some(inBox)) continue;
    if (sim.champ && sim.champ.state !== 'done' && sim.champ.spec.holds?.includes(t.id)) continue; // (it's got its mind on something else)
    sim.fired.add(t.id);
    sim.emit({ type: 'trigger', id: t.id });
    if (t.id.startsWith(CLIP_WALL) && sim.culled.has(t.id)) {
      // CLIP comes through, and leaves a wall behind
      const boxes = sim.level.blocks.filter((b) => b.group === t.id);
      const at = { x: 0, y: 0, z: 0 };
      for (const b of boxes) {
        at.x += (b.min.x + b.max.x) / 2 / boxes.length;
        at.y += b.min.y / boxes.length;
        at.z += (b.min.z + b.max.z) / 2 / boxes.length;
      }
      sim.restoreGroup(t.id);
      sim.emit({ type: 'clipWall', group: t.id, at });
    }
  }
  const chest = sim.chest();
  for (const n of sim.level.notes ?? []) {
    if (sim.notesTaken.has(n.id)) continue;
    if (Math.hypot(n.pos.x - chest.x, n.pos.y - chest.y, n.pos.z - chest.z) < 1.1) {
      sim.notesTaken.add(n.id);
      sim.emit({ type: 'note', id: n.id });
    }
  }
  // The use button: the nearest thing within reach that he's facing
  const fx = -Math.sin(sim.player.yaw), fz = -Math.cos(sim.player.yaw);
  let best: { id: string; d: number } | null = null;
  // Things to use, and characters to talk to
  for (const it of [...(sim.level.interacts ?? []), ...(sim.level.npcs ?? [])]) {
    if (sim.away.has(it.id)) continue;
    const dx = it.pos.x - p.x, dz = it.pos.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > USE_REACH || (d > 0.4 && (dx * fx + dz * fz) / d < Math.cos(USE_ANGLE))) continue;
    if (!best || d < best.d) best = { id: it.id, d };
  }
  sim.useTarget = best?.id ?? null;
  if (input.usePressed && useIllusion(sim)) return;
  if (input.usePressed && sim.cubes.length && useCube(sim)) return;
  if (input.usePressed && sim.useTarget) sim.emit({ type: 'interact', id: sim.useTarget });
}

/** On RAY's roof (where the fight starts)? */
/** In the boss's arena: up on RAY's roof, or wading in FOG's pond (its spawn is the water's surface). */
export function onRoof(sim: Sim, b: { spawn: Vec3; arena: Vec3[]; fog: unknown }): boolean {
  const p = sim.player.pos;
  if (p.y < b.spawn.y - (b.fog ? 3 : 0.5)) return false;
  return b.arena.some((q) => Math.abs(q.x - p.x) < 1.1 && Math.abs(q.z - p.z) < 1.1);
}

/** On EDGE's square, past the way in (a step in, so it can shut behind you). */
export function inSquare(sim: Sim, b: Boss): boolean {
  const e = b.edge!;
  const p = sim.player.pos;
  return p.x > e.min.x && p.x < e.max.x && p.z > e.min.z && p.z < e.max.z - 1.2 && Math.abs(p.y - e.floorY) < 2;
}

/** Off EDGE's islands: back on one of them, not his, and not one about to go live. */
export function backOnSquare(sim: Sim, b: Boss): void {
  const e = b.edge!, p = sim.player;
  const far = [0, 1, 2, 3].filter((i) => e.pylons[i].state !== 'armed' && !islandLive(e, i)).map((i) => islandMid(e, i)).sort((m, n) => Math.hypot(n.x - b.pos.x, n.z - b.pos.z) - Math.hypot(m.x - b.pos.x, m.z - b.pos.z));
  p.pos = { ...(far[0] ?? islandMid(e, 0)) };
  p.vel = v3();
  p.stun = 0;
  p.yaw = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
  p.pitch = 0;
  sim.line = null;
  sim.invuln = INVULN_TIME * 1.5;
}

/** The Aegis Shell refills, a bar at a time, once you've gone a while without a hit. */
export function updateShell(sim: Sim, dt: number): void {
  if (!sim.tools.has('aegisShell') || sim.shell >= sim.maxShell) return;
  sim.shellWait = Math.max(0, sim.shellWait - dt);
  if (sim.shellWait > 0) return;
  sim.shellTick -= dt;
  if (sim.shellTick > 0) return;
  // (a bigger shell fills faster: full in the same time)
  sim.shellTick = (1 / (sim.upgrades.has('aegisCells') ? UPGRADE.shellRefill : SHELL.refill)) * (SHELL.max / sim.maxShell);
  sim.shell++;
  if (sim.shell === sim.maxShell) sim.emit({ type: 'shellFull' });
}

/** Where a collector's going: the nearest core still lying there (or nowhere: it stays put). */
export function collectorTarget(sim: Sim, e: Enemy): Vec3 {
  let best: Vec3 | null = null;
  let bd = Infinity;
  for (const c of sim.cores) {
    if (c.state !== 'here') continue;
    const d = Math.hypot(c.pos.x - e.pos.x, c.pos.y - e.pos.y, c.pos.z - e.pos.z);
    if (d < bd) {
      bd = d;
      best = c.pos;
    }
  }
  return best ?? e.pos;
}

/** Mission 3: the shield cores, shot to pieces or taken by FACE's collectors. */
export function updateCores(sim: Sim, dt: number): void {
  if (!sim.cores.length) return;
  for (const c of sim.cores) c.flash = Math.max(0, c.flash - dt);
  const left = sim.cores.some((c) => c.state === 'here');
  for (const e of sim.enemies) {
    if (!e.alive || e.kind !== 'collector') continue;
    if (!left || (sim.boss && sim.boss.mode !== 'dormant')) {
      e.alive = false; // nothing left to take, or FACE is fighting: they go home
      continue;
    }
    const c = sim.cores.find((k) => k.state === 'here' && Math.hypot(k.pos.x - e.pos.x, k.pos.y - e.pos.y, k.pos.z - e.pos.z) < COLLECTOR.reach);
    if (!c) continue;
    c.state = 'lost';
    e.alive = false;
    sim.emit({ type: 'coreLost', at: { ...c.pos }, lost: sim.coresLost });
    // FACE grows its shell from it
    const b = sim.boss;
    if (b?.face && b.mode === 'dormant' && sim.level.boss) b.face = createFace(sim.level.boss, sim.coresLost);
  }
  // More come while there are cores to take (and FACE hasn't woken: then it has what it has)
  if (!left || !sim.level.spawners?.length || (sim.boss && sim.boss.mode !== 'dormant')) return;
  sim.collectorTimer -= dt;
  if (sim.collectorTimer > 0) return;
  sim.collectorTimer = COLLECTORS.every;
  if (sim.enemies.filter((e) => e.alive && e.kind === 'collector').length >= COLLECTORS.maxAlive) return;
  // From one of the spawners furthest from you, of those not too far off: they come from the deep, but
  // from this part of the reef (on a long reef, not from the far end of it)
  const p = sim.player.pos;
  const away = (a: Vec3) => Math.hypot(a.x - p.x, a.z - p.z);
  const near = sim.level.spawners.filter((a) => away(a) < COLLECTORS.within);
  const from = (near.length ? near : sim.level.spawners).sort((a, b) => away(b) - away(a));
  const sp = from[Math.floor(sim.rng() * 2) % from.length];
  const e = createEnemy({ kind: 'collector', pos: { ...sp } });
  e.spawned = true;
  e.warp = WARP_IN;
  sim.enemies.push(e);
  sim.emit({ type: 'spawned', at: { ...sp } });
}

/** The boss is beaten: win its weapon, then STAGE CLEAR. */
export function victory(sim: Sim): void {
  const a = sim.arsenal;
  const def = bossDef(sim.boss!);
  const w = def.reward;
  if (w) {
    if (!a.owned.includes(w)) {
      a.owned.push(w);
      a.energy[w] = MAX_ENERGY;
    }
    sim.emit({ type: 'weaponGot', id: w });
  }
  if (def.tool) {
    sim.tools.add(def.tool);
    sim.emit({ type: 'toolGot', id: def.tool });
  }
  sim.emit({ type: 'stageClear' });
  sim.winning = VICTORY_TIME;
  sim.ring = null;
  sim.player.vel = v3();
}
