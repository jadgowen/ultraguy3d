// On the rails: riding, hopping, leaning, the trains, and getting back on (SPLINE's night line).
import type { Sim } from '../sim';
import { type Boss, bossDef } from '../boss';
import { cullRidden } from '../cull';
import { FIELD_MIDDLE } from '../cullArena';
import { type Vec3, bodyBox, boxesOverlap } from '../collision';
import { FULL, atLens, insideFloor, isEdge } from '../cullFull';
import { BOLTS } from '../upgrades';
import { SLIDE_BODY, bodyOf, wishDir } from '../player';
import { OVERDRIVE } from '../overdrive';
import { inGap, GRIND, type GrindState, type Rail, boostGrind, nearestOnRail, planHop, railAt, railHeading, railLength, stepGrind } from '../grind';
import { cullState, hazardHits } from '../runHazards';
import { SPLINE, grindNodes, rodeThrough, splineHurt, splineReturn } from '../spline';
import { type SimInput } from './events';
import { INVULN_TIME, RUN } from './numbers';
import { liftClear } from './rooms';

/** On a rail: along it; jump to come off it (keeping the speed); off its end, you fly. */
export function rideRail(sim: Sim, input: SimInput, dt: number) {
  const p = sim.player, g = sim.grind!;
  const none = { jumped: false, airJumped: false, landed: false, landSpeed: 0, slid: false, splash: null };
  // Across to another rail: jump with the stick to one side (round 178: the flick's gone; only a jump hops)
  const side = railSide(sim, input, g);
  if (input.jumpPressed && Math.abs(side) > 0.5) {
    const plan = planHop(sim.rails(), g, p.pos, side > 0 ? 1 : -1, sim.tuning.gravity);
    if (plan) {
      p.vel = { ...plan.vel };
      p.jumping = false;
      leaveRail(sim, true);
      sim.hop = { rail: plan.rail, t: 0, time: plan.time };
      sim.emit({ type: 'railHop', at: { ...p.pos }, to: { ...plan.at } });
      return { ...none, jumped: true };
    }
  }
  if (input.jumpPressed) {
    const r = stepGrind(g, 0, sim.tuning.gravity);
    p.vel = { x: r.vel.x, y: Math.max(0, r.vel.y) + GRIND.jump, z: r.vel.z };
    p.jumping = true;
    leaveRail(sim, true);
    return { ...none, jumped: true };
  }
  if (input.slidePressed && boostGrind(g)) sim.emit({ type: 'grindBoost', at: { ...p.pos } });
  const s0 = g.s;
  const was = railHeading(g.rail, g.s);
  const r = stepGrind(g, dt, sim.tuning.gravity);
  p.pos = r.pos;
  p.vel = r.vel;
  p.grounded = false;
  p.coyote = 0;
  sim.fallTop = p.pos.y;
  // A grind run: the camera comes round behind you; a barrier over the rail, you crash through it
  if (sim.runRules) {
    let want = Math.atan2(-r.vel.x, -r.vel.z);
    const spline = !!sim.boss?.spline && sim.boss.mode !== 'dormant';
    if (spline) {
      // (SPLINE's fight: the bends turn you, and you can look about: it's only drawn back to straight ahead gently)
      const turned = railHeading(g.rail, g.s) - was;
      p.yaw += Math.atan2(Math.sin(turned), Math.cos(turned));
      // (...to where the rail's going, a little way on: into the bend)
      want = railHeading(g.rail, g.s + RUN.ahead);
    }
    let d = want - p.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    p.yaw += d * (1 - Math.exp(-(spline ? RUN.followFight : RUN.follow) * dt));
  }
  // SPLINE's rail: its nodes break as you go through them
  const b = sim.boss;
  if (b?.spline && g.rail === b.spline.rail) {
    for (const n of grindNodes(b, s0, g.s)) {
      const left = b.spline.nodes.filter((k) => k.alive).length;
      splineHurt(b);
      sim.chargeUltra(SPLINE.nodeDamage * OVERDRIVE.perDamage);
      sim.emit({ type: 'nodeBroken', at: { ...n.pos }, left });
      sim.emit({ type: 'bossHit', at: { ...n.pos }, weak: true });
    }
    // The last line, to its end: through its head
    if (rodeThrough(b, g.s)) {
      sim.enemyShots = [];
      sim.invuln = Math.max(sim.invuln, SPLINE.dyingTime);
      sim.emit({ type: 'bossDefeated', at: { ...b.spline.head }, name: bossDef(b).name, boss: b.kind });
      if (sim.boltDrops) sim.emit({ type: 'boltsGot', n: BOLTS.boss, at: { ...b.spline.head } });
    }
  }
  // CULL's final form: up its edge, into its lens
  if (b?.cull?.full && isEdge(b.cull.full, g.rail) && atLens(g.rail, g.s, g.dir)) {
    const lens = { ...b.cull.full.lens };
    const res = cullRidden(b);
    leaveRail(sim, false);
    sim.chargeUltra(FULL.ride * OVERDRIVE.perDamage);
    if (res === 'inside') {
      // Through it, and in
      sim.cullIn = true;
      sim.enemyShots = [];
      for (const e of sim.enemies) if (e.kind === 'hollow') e.alive = false;
      p.pos = { x: FIELD_MIDDLE.x, y: insideFloor(b.cull.floorY) + 0.05, z: FIELD_MIDDLE.z + 7 };
      p.vel = { x: 0, y: 0, z: 0 };
      p.yaw = 0;
      p.pitch = 0.1;
      p.flung = false;
      sim.fallTop = p.pos.y;
      sim.invuln = Math.max(sim.invuln, 1.5);
      sim.emit({ type: 'cull', what: 'inside', at: { ...p.pos } });
      return none;
    }
    // ...and down you go, onto the middle of the ring
    p.pos = { x: FIELD_MIDDLE.x, y: lens.y - FULL.lensRadius - 1.5, z: FIELD_MIDDLE.z };
    p.vel = { x: 0, y: 0, z: 0 };
    p.flung = false;
    sim.fallTop = p.pos.y;
    sim.emit({ type: 'lensHit', at: lens, left: b.hp });
    return none;
  }
  if (r.end) {
    p.vel = { x: r.vel.x, y: Math.max(0, r.vel.y) + GRIND.hop, z: r.vel.z };
    leaveRail(sim, false);
  }
  return none;
}

/** The stick's sideways (-1..1) as you go along the rail: + to your right. */
export function railSide(sim: Sim, input: SimInput, g: GrindState): number {
  const w = wishDir(sim.player.yaw, input.moveX, input.moveZ);
  const { tan } = railAt(g.rail, g.s);
  const fl = Math.hypot(tan.x, tan.z) || 1;
  const f = { x: (tan.x / fl) * g.dir, z: (tan.z / fl) * g.dir };
  return w.x * -f.z + w.z * f.x;
}

export function stepHazards(sim: Sim): void {
  const list = sim.runRules?.hazards;
  if (!list) return;
  const p = sim.player;
  for (const h of list) {
    if ((h.kind === 'train' || h.kind === 'cull') && !sim.hazardWoke.has(h)) {
      if (Math.hypot(p.pos.x - h.wake.x, p.pos.y - h.wake.y, p.pos.z - h.wake.z) < h.wakeDist) {
        sim.hazardWoke.set(h, sim.time);
        sim.emit(h.kind === 'train' ? { type: 'trainComing', at: railAt(h.rail, h.from).pos } : { type: 'railCulling', at: { ...h.rail.points[0] } });
      }
    }
    if (h.kind === 'cull' && cullState(sim.hazardWoke.get(h), sim.time) === 'gone') sim.culledRails.add(h.rail);
  }
  if (sim.invuln > 0 || sim.dying > 0) return;
  const g = sim.grind;
  const body = bodyBox(p.pos, g && (g.boost ?? 0) > 0 ? SLIDE_BODY : bodyOf(p));
  for (const h of list) {
    if (sim.hazardSpent.has(h) || !hazardHits(h, sim.hazardWoke.get(h), sim.time, p.pos, body)) continue;
    if (h.kind === 'train') sim.hazardSpent.add(h);
    sim.hurt(RUN.crash, null);
    if (g) g.speed = g.min ?? GRIND.min;
    sim.emit({ type: 'railCrash', at: { ...p.pos } });
    return;
  }
}

/** The barriers over a grind run's rails: through one (on a rail, kneeling low and boosting ducks you under a
 *  high one; or in the air), and you crash: hurt, and on a rail, slowed right down. */
export function crashes(sim: Sim): void {
  if (!sim.crashBlocks.length || sim.invuln > 0 || sim.dying > 0) return;
  const p = sim.player, g = sim.grind;
  const body = bodyBox(p.pos, g && (g.boost ?? 0) > 0 ? SLIDE_BODY : bodyOf(p));
  if (!sim.crashBlocks.some((b) => boxesOverlap(body, b))) return;
  sim.hurt(RUN.crash, null);
  if (g) g.speed = g.min ?? GRIND.min;
  sim.emit({ type: 'railCrash', at: { ...p.pos } });
}

/**
 * A grind run: is a chaser's bomb fair here? Only if there's a rail next to it to hop to (2 to 5 m across, not
 * far up or down) that runs on clear of its ends, and of any barrier, a good way both sides of where it lands.
 */
export function fairMark(sim: Sim, m: Vec3): boolean {
  const gap = RUN.markClear;
  return sim.rails().some((r) => {
    const n = nearestOnRail(r, m);
    if (n.flat < 2 || n.flat > 5 || Math.abs(n.pos.y - m.y) > 5 || n.s < gap || n.s > railLength(r) - gap) return false;
    // (clear of barriers along it, a good way both sides)
    for (let s = n.s - gap; s <= n.s + gap; s += 1.5) {
      const q = railAt(r, s).pos;
      if (sim.crashBlocks.some((b) => q.x > b.min.x - 0.5 && q.x < b.max.x + 0.5 && q.z > b.min.z - 0.5 && q.z < b.max.z + 0.5 && q.y + 2 > b.min.y && q.y - 0.5 < b.max.y)) return false;
    }
    return true;
  });
}

/**
 * SPLINE's fight: a straight jump goes round the bend with the rail you jumped from (at this speed a straight line
 * would leave you well off it), so you come down on it. Hold the stick to a side and it lets you go. True while it has you.
 */
export function bendJump(sim: Sim, rails: readonly Rail[], input: SimInput, dt: number): boolean {
  const r = sim.lastRail, p = sim.player;
  if (!sim.boss?.spline || sim.boss.mode === 'dormant' || !r || !rails.includes(r)) return false;
  const n = nearestOnRail(r, p.pos);
  const above = p.pos.y - n.pos.y;
  if (n.flat > RUN.bend.within || above < -1.5 || above > RUN.bend.over || (!r.closed && (n.s < 0.5 || n.s > railLength(r) - 1))) return false;
  const { tan } = railAt(r, n.s), l = Math.hypot(tan.x, tan.z) || 1;
  const side = wishDir(p.yaw, input.moveX, input.moveZ);
  if (Math.abs(side.x * -tan.z + side.z * tan.x) / l > 0.5) return false;
  const v = Math.max(RUN.bend.min, Math.hypot(p.vel.x, p.vel.z)), k = 1 - Math.exp(-RUN.bend.pull * dt);
  // (your view goes round with it: by how far along it you've come since the last step)
  const turned = railHeading(r, n.s) - railHeading(r, n.s - v * dt);
  p.yaw += Math.atan2(Math.sin(turned), Math.cos(turned));
  p.vel.x = (tan.x / l) * v;
  p.vel.z = (tan.z / l) * v;
  p.pos.x += (n.pos.x - p.pos.x) * k;
  p.pos.z += (n.pos.z - p.pos.z) * k;
  return true;
}

/** On SPLINE's own line your view tips with it, up its climb and down its dive (and back level off it), so you see
 *  what's on it, and what's at the end of it. */
export function leanDown(sim: Sim, dt: number): void {
  const s = sim.boss?.spline, g = sim.grind;
  let want = 0;
  if (s?.rail && g?.rail === s.rail) want = Math.asin(Math.max(-1, Math.min(1, railAt(g.rail, g.s + 5).tan.y))) * 0.8;
  else if (!sim.lean) return;
  const was = sim.lean;
  sim.lean += (want - was) * (1 - Math.exp(-3.5 * dt));
  if (!want && Math.abs(sim.lean) < 1e-4) sim.lean = 0;
  sim.player.pitch += sim.lean - was;
}

/** A grind run: falling, you're drawn across toward the rail under you (it's hard to fall between them). */
export function railMagnet(sim: Sim, rails: readonly Rail[], dt: number): void {
  const p = sim.player;
  let best: { x: number; z: number; d: number } | null = null;
  for (const r of rails) {
    const n = nearestOnRail(r, p.pos);
    const below = p.pos.y - n.pos.y;
    if (inGap(r, n.s) || n.flat > RUN.magnet || n.flat < 0.05 || below < -0.5 || below > RUN.magnetDepth) continue;
    if (!best || n.flat < best.d) best = { x: n.pos.x, z: n.pos.z, d: n.flat };
  }
  if (!best) return;
  const k = 1 - Math.exp(-RUN.magnetPull * dt);
  p.pos.x += (best.x - p.pos.x) * k;
  p.pos.z += (best.z - p.pos.z) * k;
}

export function leaveRail(sim: Sim, jumped: boolean): void {
  const g = sim.grind;
  if (!g) return;
  sim.lastRail = g.rail;
  sim.railWait = GRIND.again;
  sim.player.flung = true; // (you keep your speed through the air)
  sim.grind = null;
  liftClear(sim); // (a rail can run through things: if you come off it inside one, up out of it)
  sim.emit({ type: 'grindEnd', at: { ...sim.player.pos }, time: g.time, jumped });
}

/** Off SPLINE's circuit: back over it where you fell, going (the fight goes on). */
export function backOnCircuit(sim: Sim, b: Boss): void {
  const p = sim.player, back = splineReturn(b);
  sim.grind = null;
  sim.hop = null;
  sim.line = null;
  p.pos = back.pos;
  p.vel = back.vel;
  p.yaw = back.yaw;
  p.pitch = 0;
  sim.lean = 0;
  p.stun = 0;
  p.flung = true;
  p.airJumps = p.maxAirJumps;
  sim.invuln = INVULN_TIME * 1.5;
}
