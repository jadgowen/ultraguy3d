// The Depth Works: viewports, what goes through them, the sorting light, cubes, belts and plates.
import type { Sim } from '../sim';
import { bodyFor, canDrop } from '../react';
import { type Boss, bossDef } from '../boss';
import type { Block } from '../level';
import { type Box, type Vec3, bodyBox, boxesOverlap, moveAndCollide } from '../collision';
import { type Enemy, type EnemyShot } from '../enemies';
import { bodyOf, lookDir, wishDir } from '../player';
import { createShot } from '../shots';
import { inSight } from '../overdrive';
import { DEPTH, depthHurt, depthImpact, eyeAt, lensAt } from '../depth';
import { DRAW, FOCUS, LIGHT, castLight, funnel, lightTouches, shotThrough } from '../sorter';
import { CUBE, type Cube, type PortId, VIEWPORT, aimViewport, createViewports, cubeBox, inField, onPlate, setViewport, stepCube, throughViewport } from '../viewport';
import { type SimInput } from './events';

/** The Viewport Gun: fire for the green one, the blast button for the magenta one. */
export function handleViewportGun(sim: Sim, input: SimInput, dt: number): void {
  const v = sim.viewports!;
  v.cooldown = Math.max(0, v.cooldown - dt);
  const ids: PortId[] = [];
  if (input.firePressed) ids.push(0);
  if (input.blastPressed) ids.push(1);
  for (const id of ids) {
    if (v.cooldown > 0) break;
    v.cooldown = VIEWPORT.cooldown;
    const r = aimViewport(sim.aimFrom(), lookDir(sim.player.yaw, sim.player.pitch), sim.solids, v.ports[id === 0 ? 1 : 0]);
    if (r.ok) {
      setViewport(v, id, r.port);
      sim.emit({ type: 'viewportPlaced', id, port: r.port });
    } else sim.emit({ type: 'viewportFizzle', id, at: r.at });
  }
}

/** Focus: in the air, aiming with the Viewport Gun, the world slows (while it lasts). */
export function focused(sim: Sim, input: SimInput, dt: number): number {
  if (!sim.viewports) return dt;
  const f = sim.focus, was = f.on;
  f.on = !!input.aimHeld && !sim.player.grounded && !sim.cinema && !sim.finale && sim.dying <= 0 && sim.winning <= 0 && f.left > (was ? 0 : 0.25);
  if (f.on && !was) sim.emit({ type: 'sorter', what: 'focus', at: { ...sim.player.pos } });
  if (f.on) f.left = Math.max(0, f.left - dt);
  else if (sim.player.grounded) f.left = Math.min(FOCUS.time, f.left + dt * FOCUS.back);
  return f.on ? dt * FOCUS.slow : dt;
}

/** The sorting light, wherever your viewports send it: what it burns, and the eyes it opens. */
export function stepSorter(sim: Sim, dt: number): void {
  const spec = sim.level.sorter;
  if (!spec) return;
  sim.lights = spec.lights.map((l) => castLight(l.from, l.dir, sim.solids, sim.viewports, spec.eyes, { margin: LIGHT.margin }));
  spec.eyes.forEach((e, i) => {
    const on = sim.lights.some((l) => l.eye === i), was = sim.eyes[i] ?? 0;
    if (sim.openGates.has(e.gate)) { sim.eyes[i] = 1; return; }
    sim.eyes[i] = Math.max(0, Math.min(1, was + (on ? dt / LIGHT.charge : -dt / LIGHT.fade)));
    if (sim.eyes[i] < 1) return;
    sim.openGates.add(e.gate);
    sim.emit({ type: 'sorter', what: 'eye', at: { ...e.at } });
  });
  sim.burnWait -= dt;
  const burn = sim.burnWait <= 0;
  if (burn) sim.burnWait = LIGHT.every;
  const p = sim.player, box = bodyBox(p.pos, bodyOf(p));
  for (const l of sim.lights) {
    const at = sim.invuln <= 0 && sim.dying <= 0 ? lightTouches(l, box) : null;
    if (at) {
      sim.emit({ type: 'sorter', what: 'burnt', at });
      sim.hurt(LIGHT.hurt, at);
    }
    if (burn) for (const e of sim.enemies) {
      if (!e.alive || e.under) continue;
      const r = e.radius, hit = lightTouches(l, { min: { x: e.pos.x - r, y: e.pos.y - r, z: e.pos.z - r }, max: { x: e.pos.x + r, y: e.pos.y + r, z: e.pos.z + r } });
      if (hit) sim.hitEnemy(e, LIGHT.burn, hit, undefined, false, 'bolt');
    }
  }
  for (const g of spec.guards) {
    if (sim.openGates.has(g.gate) || sim.pieces.length || guardsLeft(sim, g.gate).length) continue;
    sim.openGates.add(g.gate);
    sim.emit({ type: 'sorter', what: 'guards', at: { ...p.pos } });
  }
}

/** The pale panels in a floor stand up out of it a hair, to be seen. You step over that; a machine would stop dead at it
 *  (and never walk over a viewport on one). To a machine, they're flush. */
const flushed = new WeakMap<Box, Box>();
export function flush(solids: readonly Box[]): Box[] {
  return solids.map((s) => {
    if (!(s as Block).screen || s.max.y - s.min.y > 0.5) return s;
    let f = flushed.get(s);
    if (!f) flushed.set(s, (f = { ...s, max: { ...s.max, y: s.max.y - 0.02 } }));
    return f;
  });
}

/** The machines keeping a gate shut. */
export function guardsLeft(sim: Sim, gate: string): Enemy[] {
  const a = sim.level.sorter?.guards.find((g) => g.gate === gate)?.area;
  if (!a) return [];
  const inIt = (q: Vec3) => q.x > a.min.x && q.x < a.max.x && q.z > a.min.z && q.z < a.max.z;
  return sim.enemies.filter((e) => (e.alive || e.waiting) && (inIt(e.spawn) || inIt(e.pos)));
}

/** A machine over a viewport in the floor (or knocked into one): through it goes, and down hard. */
export function dropThrough(sim: Sim, e: Enemy, dt: number): void {
  const v = sim.viewports;
  if (!v?.ports[0] || !v.ports[1] || !e.alive || !canDrop(e) || e.under) return;
  // Near one in the floor, on foot: drawn to its middle (they'd stop just short, or hop it)
  for (const q of v.ports) {
    if (!q || q.n.y < 0.9 || e.tossed) continue;
    const dx = q.at.x - e.pos.x, dz = q.at.z - e.pos.z, d = Math.hypot(dx, dz), up = e.pos.y - q.at.y;
    if (d > DRAW.reach || d < 0.05 || up < 0 || up > DRAW.height + e.radius) continue;
    const k = Math.min(d, DRAW.pull * dt) / d;
    moveAndCollide(e.pos, bodyFor(e), { x: dx * k, y: 0, z: dz * k }, flush(sim.solids));
  }
  const t = throughViewport(v, e.pos, bodyFor(e), e.vel, dt, e.grounded, e.yaw);
  if (!t) return;
  e.pos = t.pos;
  e.vel = t.vel;
  e.grounded = false;
  e.air = 5;
  e.busy = 0;
  e.stagger = Math.max(e.stagger ?? 0, 0.3);
  if (!e.tossed) sim.emit({ type: 'sorter', what: 'tossed', at: { ...e.pos } });
  e.tossed = true;
}

/** A machine's shot into a viewport comes out as yours, and turns for whatever machine's about ahead of it. */
export function sendBack(sim: Sim, s: EnemyShot, dt: number): boolean {
  const t = sim.viewports && !s.blast ? shotThrough(sim.viewports, s.pos, s.vel, dt) : null;
  if (!t) return false;
  const l = Math.hypot(t.vel.x, t.vel.y, t.vel.z) || 1;
  let dir = { x: t.vel.x / l, y: t.vel.y / l, z: t.vel.z / l }, best = 0.25;
  for (const e of sim.enemies) {
    if (!e.alive || e.under) continue;
    const dx = e.pos.x - t.at.x, dy = e.pos.y - t.at.y, dz = e.pos.z - t.at.z, d = Math.hypot(dx, dy, dz) || 1;
    const k = (dx * dir.x + dy * dir.y + dz * dir.z) / d - d * 0.004;
    if (d > 60 || k < best || !inSight(t.at, e.pos, sim.solids, e.radius)) continue;
    best = k;
    dir = { x: dx / d, y: dy / d, z: dz / d };
  }
  const back = createShot(t.at, dir, 1);
  back.parried = true;
  back.power = { other: 2, boss: 1 };
  sim.shots.push(back);
  sim.emit({ type: 'sorter', what: 'returned', at: { ...t.at } });
  return true;
}

/** Where a carried cube goes: out in front of your eye (never down at the floor you're on: it'd drag). */
export function holdPoint(sim: Sim): Vec3 {
  const p = sim.player;
  const look = lookDir(p.yaw, Math.max(-0.6, Math.min(0.5, p.pitch)));
  const e = sim.eye();
  const y = e.y - 0.25 + look.y * CUBE.carry;
  return { x: e.x + look.x * CUBE.carry, y: Math.max(y, p.pos.y + CUBE.half + CUBE.lift), z: e.z + look.z * CUBE.carry };
}

/** Is a gate open (its every plate down, or it's been opened for good)? */
export function gateOpen(sim: Sim, gate: string): boolean {
  const plates = sim.level.plates ?? [];
  if (sim.openGates.has(gate)) return true;
  return plates.some((pl) => pl.gate === gate) && plates.every((pl, i) => pl.gate !== gate || sim.plateDown[i]);
}

/** The use button with cubes about: put down the one you have, or pick up the one in front of you. */
export function useCube(sim: Sim): boolean {
  const held = sim.heldCube;
  if (held) {
    held.held = false;
    sim.emit({ type: 'cubeDrop', at: { ...held.pos } });
    return true;
  }
  const e = sim.eye();
  const look = lookDir(sim.player.yaw, sim.player.pitch);
  let best: Cube | null = null, bd = Infinity;
  for (const c of sim.cubes) {
    if (c.away > 0) continue;
    const dx = c.pos.x - e.x, dy = c.pos.y - e.y, dz = c.pos.z - e.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > CUBE.reach + CUBE.half || (d > 0.5 && (dx * look.x + dy * look.y + dz * look.z) / d < 0.75)) continue;
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  if (!best) return false;
  best.held = true;
  sim.emit({ type: 'cubeGrab', at: { ...best.pos } });
  return true;
}

/** You, into a viewport (after you've moved: pressed against one, landed on one, or standing on one). */
export function throughViewports(sim: Sim, input: SimInput, ev: { landed: boolean; landSpeed: number }, dt: number): void {
  const p = sim.player;
  // (Falling at one in the floor: drawn in to its middle)
  const into = p.grounded ? null : funnel(sim.viewports!, p.pos, p.vel.y, dt);
  if (into) moveAndCollide(p.pos, bodyOf(p), { x: into.x, y: 0, z: into.z }, sim.solids);
  const wish = wishDir(p.yaw, input.moveX, input.moveZ);
  const run = sim.tuning.runSpeed;
  const vel = {
    x: Math.abs(p.vel.x) > 0.01 ? p.vel.x : wish.x * run,
    y: ev.landed ? -ev.landSpeed : p.vel.y,
    z: Math.abs(p.vel.z) > 0.01 ? p.vel.z : wish.z * run,
  };
  const t = throughViewport(sim.viewports!, p.pos, bodyOf(p), vel, dt, p.grounded && !ev.landed, p.yaw);
  if (!t) return;
  p.pos = t.pos;
  p.vel = t.vel;
  if (t.face !== null) p.yaw = t.face;
  else p.yaw += t.turn;
  p.grounded = false;
  p.flung = true;
  p.slide = 0;
  p.dash = 0;
  p.airJumps = p.maxAirJumps;
  sim.fallTop = p.pos.y;
  const held = sim.heldCube;
  if (held) held.pos = { ...sim.eye() };
  sim.emit({ type: 'viewportThrough', from: t.from, at: { ...p.pos }, speed: Math.hypot(t.vel.x, t.vel.y, t.vel.z) });
}

/** DEPTH, hit (the last time, that's the end of it). */
export function depthStruck(sim: Sim, b: Boss, at: Vec3): void {
  sim.emit({ type: 'depthHit', at, left: b.hp });
  if (b.hp > 0) return;
  sim.enemyShots = [];
  sim.emit({ type: 'bossDefeated', at, name: bossDef(b).name, boss: b.kind });
}

/** DEPTH's light: from its eye to where it's looking, through your viewports if they're in the way of it. */
export function depthLight(sim: Sim, b: Boss, dt: number): void {
  const k = b.depth!.beam!, L = DEPTH.beam, from = eyeAt(b), p = sim.player;
  const to = { x: k.at.x - from.x, y: k.at.y + 0.9 - from.y, z: k.at.z - from.z }, l = Math.hypot(to.x, to.y, to.z) || 1;
  const way = { x: to.x / l, y: to.y / l, z: to.z / l };
  k.path = castLight(from, way, sim.solids, sim.viewports, [{ at: lensAt(b), radius: L.lens }], { bend: L.bend, margin: L.margin });
  if (!k.lit) return;
  const at = sim.invuln <= 0 && sim.dying <= 0 ? lightTouches(k.path, bodyBox(p.pos, bodyOf(p))) : null;
  if (at) {
    sim.emit({ type: 'sorter', what: 'burnt', at });
    sim.hurt(L.damage, at);
  }
  if (k.path.eye < 0 || !k.path.bent) return;
  k.feed += dt;
  if (k.feed < L.feed) return;
  const lens = lensAt(b);
  sim.emit({ type: 'depthLight', what: 'fed', at: lens });
  depthHurt(b);
  depthStruck(sim, b, lens);
}

/** The cubes (carried, falling, through viewports), and the plates they and you hold down. */
export function stepCubes(sim: Sim, dt: number): void {
  const v = sim.viewports ?? createViewports();
  for (const c of sim.cubes) {
    if (c.away > 0) {
      c.away -= dt;
      if (c.away <= 0) {
        c.away = 0;
        c.pos = { ...c.home };
        c.vel = { x: 0, y: 0, z: 0 };
        c.grounded = false;
        sim.emit({ type: 'cubeChute', at: { ...c.home } });
      }
      continue;
    }
    const others = sim.cubes.filter((k) => k !== c && !k.held && k.away <= 0).map(cubeBox);
    const falling = -c.vel.y;
    const was = c.grounded;
    const t = stepCube(c, dt, others.length ? [...sim.solids, ...others] : sim.solids, v, c.held ? holdPoint(sim) : null);
    if (t) sim.emit({ type: 'cubeThrough', at: { ...c.pos } });
    // A scrub field won't let a cube through: back it goes where it came from
    if (sim.level.fields && inField(cubeBox(c), sim.level.fields)) {
      if (c.held) sim.emit({ type: 'cubeDrop', at: { ...c.pos } });
      c.held = false;
      sim.emit({ type: 'cubeScrubbed', at: { ...c.pos }, home: { ...c.home } });
      c.pos = { ...c.home };
      c.vel = { x: 0, y: 0, z: 0 };
      c.grounded = false;
      continue;
    }
    if (!was && c.grounded && falling > 4) sim.emit({ type: 'cubeLand', at: { ...c.pos }, speed: falling });
    // Down on DEPTH's top: on its open hatch, it's a hit (and the cube's smashed); on its armour, it's thrown off
    const b = sim.boss;
    if (!was && c.grounded && b?.depth) {
      const at = { ...c.pos, y: c.pos.y - CUBE.half };
      const r = depthImpact(b, at, falling);
      if (r === 'hit') {
        c.away = DEPTH.chute;
        c.pos = { ...c.home, y: c.home.y - 100 };
        depthStruck(sim, b, at);
      } else if (r === 'shut' || r === 'slow') {
        const dx = c.pos.x - b.pos.x, dz = c.pos.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
        if (r === 'shut') c.vel = { x: (dx / l) * 6, y: 5, z: (dz / l) * 6 };
        sim.emit({ type: 'depthClang', at, slow: r === 'slow' });
      }
    }
    if (c.pos.y < sim.level.killY && c.away <= 0) {
      sim.emit({ type: 'cubeLost', at: { ...c.pos } });
      c.held = false;
      c.pos = { ...c.home };
      c.vel = { x: 0, y: 0, z: 0 };
    }
  }
  const plates = sim.level.plates ?? [];
  const p = sim.player;
  plates.forEach((pl, i) => {
    const down = (!pl.cubeOnly && p.grounded && onPlate(pl, p.pos)) || sim.cubes.some((c) => !c.held && c.away <= 0 && onPlate(pl, { ...c.pos, y: c.pos.y - CUBE.half }));
    const at = { x: (pl.box.min.x + pl.box.max.x) / 2, y: pl.box.max.y, z: (pl.box.min.z + pl.box.max.z) / 2 };
    if (down && !sim.plateDown[i]) {
      sim.plateDown[i] = true;
      if (pl.latch) sim.latched.add(i);
      sim.emit({ type: 'plateDown', at, gate: pl.gate });
    } else if (!down && sim.plateDown[i] && !pl.latch) {
      sim.plateDown[i] = false;
      sim.emit({ type: 'plateUp', at, gate: pl.gate });
    }
  });
  // The gates: open while all their plates are down (shut again only once the way's clear)
  for (const gate of sim.gates) {
    const blocks = sim.level.blocks.filter((b) => b.group === gate);
    const mid = blocks.length ? { x: (blocks[0].min.x + blocks[0].max.x) / 2, y: blocks[0].min.y, z: (blocks[0].min.z + blocks[0].max.z) / 2 } : { ...p.pos };
    const open = gateOpen(sim, gate);
    if (open && !sim.culled.has(gate)) {
      sim.cullGroup(gate, 'hidden');
      sim.emit({ type: 'gateOpen', gate, at: mid });
    } else if (!open && sim.culled.has(gate)) {
      const inIt = blocks.some((g) => boxesOverlap(bodyBox(p.pos, bodyOf(p)), g) || sim.cubes.some((c) => boxesOverlap(cubeBox(c), g)));
      if (inIt) continue;
      sim.restoreGroup(gate);
      sim.emit({ type: 'gateShut', gate, at: mid });
    }
  }
}
