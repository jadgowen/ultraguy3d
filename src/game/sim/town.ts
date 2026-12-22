// OUT OF PROPORTION: Rivet's walker, the town under it, and being made small.
import type { Sim } from '../sim';
import { bossCentre, bossRadius, tangible } from '../boss';
import { type Box, type Vec3, bodyBox, boxesOverlap, v3 } from '../collision';
import { WARP_IN, createEnemy } from '../enemies';
import type { Block } from '../level';
import { bodyOf, lookDir, wishDir } from '../player';
import { castRay, stepShot } from '../shots';
import { FUEL, TOPPLE, type MiniSpec } from '../minicity';
import { DROPSHIP, createDropship, dropPoint, stepDropship } from '../dropship';
import { WALKER, launchRocket, steerRocket, stepBoost, stepSkate, stepWalker, tryDash } from '../walker';
import { SCALE, puntScale, scaleRingHits, moveScale } from '../scale';
import {
  EXPRESS, HAMMER, type Hammer, RATIO, type Resizing, SHRINK, STRETCH, type Stretch, aimHammer, createExpress, createHammer, createStretch,
  expressBox, hammerCatches, stepExpress, stepHammer, stepStretch, stretchHandle,
} from '../proportion';
import { type SimInput } from './events';
import { chipAround, chipBarricade } from './weather';
import { bossExtras } from './bosses';

export function startProportion(sim: Sim): void {
  const q = sim.level.proportion;
  if (!q) return;
  sim.stretches = q.stretches.map(createStretch);
  sim.express = q.express ? createExpress(q.express) : null;
  quietProportion(sim);
  sim.updateSolids();
}

/** Going down, or back to the start: nothing half done. */
export function quietProportion(sim: Sim): void {
  sim.hammers = (['x', 'y', 'z'] as const).map((a) => createHammer(a));
  sim.hammerRings = [];
  sim.hammerWait = SHRINK.first;
  sim.hammerNext = 0;
  sim.resizing = null;
  sim.growLeft = SHRINK.hp;
}

/** The walker's made smaller (or bigger): you wait, it happens, and you're put down where that's how it looks. */
export function resize(sim: Sim, what: Resizing['what'], land: Vec3, yaw: number): void {
  const p = sim.player;
  sim.resizing = { what, t: 0, time: SHRINK.time, to: what === 'shrunk' || what === 'small' ? 1 / RATIO : RATIO, land: { ...land }, yaw };
  p.vel = v3();
  p.dash = 0;
  p.stun = 0;
  if (sim.walker) sim.walker.diving = false;
  sim.enemyShots = [];
  sim.hammerRings = [];
  sim.emit({ type: 'resize', what, done: false, at: { ...p.pos } });
}

/** Each step of that: true while it's going on. */
export function stepResize(sim: Sim, dt: number): boolean {
  const r = sim.resizing;
  if (!r) return false;
  r.t += dt;
  sim.invuln = Math.max(sim.invuln, 0.4);
  if (r.t < r.time) return true;
  const p = sim.player, q = sim.level.proportion!;
  sim.resizing = null;
  p.pos = { ...r.land };
  p.vel = v3();
  p.yaw = r.yaw;
  p.grounded = false;
  sim.fallTop = p.pos.y;
  sim.shots = [];
  sim.rockets = [];
  sim.thrown = [];
  sim.invuln = 1.6;
  const b = sim.boss;
  if (b?.scale && (r.what === 'small' || r.what === 'giant')) {
    moveScale(b, r.what === 'small' ? 2 : 3, r.what === 'small' ? q.small! : q.giant!);
    sim.scaleAct = r.what === 'small' ? 2 : 3;
  }
  if (r.what === 'shrunk') quietProportion(sim);
  if (r.what === 'back') {
    // Up through the street, and out goes everything round your feet
    sim.fired.add('grown');
    stompAt(sim, 1.5, 2);
  }
  sim.emit({ type: 'resize', what: r.what, done: true, at: { ...p.pos } });
  return true;
}

/** You're in the way of something moving: out of it. `along`: which way it's going. */
export function shoved(sim: Sim, s: Stretch, hurts: boolean): void {
  const p = sim.player, body = bodyBox(p.pos, bodyOf(p));
  if (!boxesOverlap(body, s.box)) return;
  if (s.spec.axis === 'y') {
    // (Under your feet: up you go with it)
    p.pos.y = s.box.max.y + 0.001;
    p.vel.y = Math.max(p.vel.y, 0);
    p.grounded = true;
    return;
  }
  // Out to the side you're nearer (across the way it's going), and no further into anything else
  const a = s.spec.axis === 'x' ? 'z' : 'x';
  const lo = body.max[a] - s.box.min[a], hi = s.box.max[a] - body.min[a];
  p.pos[a] += lo < hi ? -lo - 0.01 : hi + 0.01;
  if (hurts) sim.hurt(STRETCH.hurt, { x: (s.box.min.x + s.box.max.x) / 2, y: p.pos.y, z: (s.box.min.z + s.box.max.z) / 2 });
}

/** The town's handles, each step; the express; where SCALE gets hold of you, the street you're small in, and the way out of it. */
export function updateProportion(sim: Sim, dt: number): void {
  const q = sim.level.proportion;
  if (!q || sim.resizing) return;
  const p = sim.player, inside = (a: Box) => p.pos.x > a.min.x && p.pos.x < a.max.x && p.pos.y > a.min.y && p.pos.y < a.max.y && p.pos.z > a.min.z && p.pos.z < a.max.z;
  for (const s of sim.stretches) {
    const topWas = s.box.max.y;
    const on = p.grounded && Math.abs(p.pos.y - topWas) < 0.08 && p.pos.x + 1 > s.box.min.x && p.pos.x - 1 < s.box.max.x && p.pos.z + 1 > s.box.min.z && p.pos.z - 1 < s.box.max.z;
    const near = Math.abs(p.pos.z - (s.box.min.z + s.box.max.z) / 2) < STRETCH.near && Math.abs(p.pos.x) < 100;
    const o = stepStretch(s, dt, !!s.spec.area && inside(s.spec.area), near);
    if (o.cue) sim.emit({ type: 'stretch', what: o.cue === 'out' ? 'press' : o.cue, kind: s.spec.kind, axis: s.spec.axis, at: stretchHandle(s) });
    if (!o.moved) continue;
    if (on && s.spec.axis === 'y') p.pos.y = s.box.max.y + 0.001;
    const out = s.state === 'out' || s.state === 'held';
    shoved(sim, s, out && s.spec.kind === 'press');
    // Machines in the way: flattened (by a ram or a press going out, by a gate coming up or going flat)
    for (const e of sim.enemies) {
      if (!e.alive || s.caught.has(e) || s.spec.kind === 'lift') continue;
      const r = e.radius, k = s.box;
      if (e.pos.x + r < k.min.x || e.pos.x - r > k.max.x || e.pos.y + r < k.min.y || e.pos.y - r > k.max.y + (s.spec.kind === 'gate' ? 2 : 0) || e.pos.z + r < k.min.z || e.pos.z - r > k.max.z) continue;
      s.caught.add(e);
      sim.hitEnemy(e, STRETCH.damage, { ...e.pos });
    }
  }
  const x = sim.express, xs = q.express;
  if (x && xs) {
    if (!x.on && inside(xs.area)) {
      x.on = true;
      x.t = EXPRESS.gap - 1;
      for (const g of xs.hides) sim.cullGroup(g, 'lifted');
    }
    const quiet = !sim.midOver || Math.abs(p.pos.z - x.spec.z) > 60 || (!!sim.boss && sim.boss.mode !== 'dormant');
    if (!quiet) {
      const what = stepExpress(x, dt);
      if (what) sim.emit({ type: 'express', what, at: { x: x.dir > 0 ? x.spec.x0 : x.spec.x1, y: x.spec.y + 2, z: x.spec.z } });
    }
    const k = expressBox(x);
    if (k) {
      if (!x.hit && boxesOverlap(bodyBox(p.pos, bodyOf(p)), k)) {
        x.hit = true;
        // Off the line, to the side you're nearer
        const side = p.pos.z >= x.spec.z ? 1 : -1;
        sim.hurt(EXPRESS.damage, { x: p.pos.x, y: p.pos.y, z: p.pos.z - side });
        p.pos.z = x.spec.z + side * (EXPRESS.half + 1.2);
        sim.emit({ type: 'express', what: 'hit', at: sim.chest() });
      }
      for (const e of sim.enemies) {
        if (!e.alive || x.caught.has(e) || e.pos.x + e.radius < k.min.x || e.pos.x - e.radius > k.max.x || e.pos.z + e.radius < k.min.z || e.pos.z - e.radius > k.max.z || e.pos.y - e.radius > k.max.y) continue;
        x.caught.add(e);
        sim.hitEnemy(e, EXPRESS.machines, { ...e.pos });
      }
    }
  }
  const w = q.shrink;
  if (!w) return;
  if (!sim.fired.has('shrunk') && inside(w.area)) {
    // SCALE has you: a fifth the size, in the very same place
    sim.fired.add('shrunk');
    const cx = Math.max(-4, Math.min(4, p.pos.x - w.town.x)), cz = p.pos.z - w.town.z;
    p.pos.x = w.town.x + cx;
    resize(sim, 'shrunk', { x: w.copy.x + cx * RATIO, y: w.copy.y + 0.05, z: w.copy.z + Math.min(0, cz) * RATIO }, p.yaw);
    return;
  }
  if (!sim.small) return;
  // Small: its hammers, wherever you are
  const H = w.hammers, pad = HAMMER.half;
  const you = {
    x: Math.max(H.min.x + pad, Math.min(H.max.x - pad, p.pos.x + p.vel.x * HAMMER.lead)),
    y: H.min.y,
    z: Math.max(H.min.z + pad, Math.min(H.max.z - pad, p.pos.z + p.vel.z * HAMMER.lead)),
  };
  sim.hammerWait -= dt;
  if (sim.hammerWait <= 0) {
    const h = sim.hammers[sim.hammerNext++ % 3];
    if (h.phase === 'up') {
      aimHammer(h);
      sim.emit({ type: 'hammer', what: 'aim', axis: h.axis, at: you });
    }
    sim.hammerWait = SHRINK.every;
  }
  for (const h of sim.hammers) if (stepHammer(h, dt, you) === 'land') {
    hammerLands(sim, h);
    const R = SCALE.huge.ring;
    sim.hammerRings.push({ centre: { ...h.at }, r: R.from - R.wait * R.speed, from: R.from, hit: false });
  }
  for (const r of sim.hammerRings) {
    r.r += SCALE.huge.ring.speed * dt;
    if (scaleRingHits(r, p.pos)) {
      r.hit = true;
      sim.hurt(SCALE.huge.ring.damage, r.centre);
    }
  }
  sim.hammerRings = sim.hammerRings.filter((r) => r.r < SCALE.huge.ring.max);
  // The way out
  if (Math.hypot(p.pos.x - w.handle.x, p.pos.z - w.handle.z) < SHRINK.touch) growBack(sim);
}

/** One of SCALE's hammers is down: on you, on its own side's machines, on the town. */
export function hammerLands(sim: Sim, h: Hammer): void {
  sim.emit({ type: 'hammer', what: 'land', axis: h.axis, at: { ...h.at } });
  if (hammerCatches(h, sim.player.pos)) sim.hurt(HAMMER.damage, h.at);
  for (const e of sim.enemies) if (e.alive && Math.hypot(e.pos.x - h.at.x, e.pos.z - h.at.z) < HAMMER.reach + e.radius) sim.hitEnemy(e, STRETCH.damage, { ...e.pos });
  chipAround(sim, { x: h.at.x, y: h.at.y + 1.5, z: h.at.z }, HAMMER.reach, 60);
}

/** The green handle at the end of the street: back up to your own size, right where you are. */
export function growBack(sim: Sim): void {
  const w = sim.level.proportion!.shrink!, p = sim.player.pos;
  if (sim.resizing) return;
  const x = Math.max(-3.5, Math.min(3.5, (p.x - w.copy.x) / RATIO)), z = w.town.z + (p.z - w.copy.z) / RATIO;
  resize(sim, 'back', { x: w.town.x + x, y: w.town.y + 0.05, z }, sim.player.yaw);
}

/** The town coming down: a toppled thing lands along its length, a fuel tank bursts (and one sets off the next). */
export function updateFalls(sim: Sim, dt: number): void {
  for (const f of sim.falling) {
    f.t -= dt;
    if (f.t > 0) continue;
    const m = f.spec, half = Math.max(m.w, m.d) / 2, len = half + m.h;
    const from = { x: m.pos.x, z: m.pos.z };
    let n = 0;
    // Down its length, a pace at a time: every building there comes down, every machine there takes it
    for (let k = half; k <= len; k += 1.2) {
      const q = { x: from.x + f.dir.x * k, y: m.pos.y + 0.5, z: from.z + f.dir.z * k };
      const before = sim.culled.size;
      chipAround(sim, q, half * 0.9, TOPPLE.damage);
      n += sim.culled.size - before;
    }
    for (const e of sim.enemies) {
      if (!e.alive) continue;
      // (its distance from the line it fell along, on the ground)
      const rx = e.pos.x - from.x, rz = e.pos.z - from.z, along = rx * f.dir.x + rz * f.dir.z;
      if (along < 0 || along > len + e.radius) continue;
      if (Math.abs(rx * f.dir.z - rz * f.dir.x) < half + e.radius && e.pos.y < m.pos.y + 4) sim.hitEnemy(e, TOPPLE.enemyDamage, { ...e.pos });
    }
    const mid = len / 2;
    sim.emit({ type: 'toppled', at: { x: from.x + f.dir.x * mid, y: m.pos.y, z: from.z + f.dir.z * mid }, dir: { ...f.dir }, len, n });
  }
  sim.falling = sim.falling.filter((f) => f.t > 0);
  const boom = sim.fuelling.filter((b) => (b.t -= dt) <= 0);
  sim.fuelling = sim.fuelling.filter((b) => b.t > 0);
  for (const b of boom) {
    for (const e of sim.enemies) {
      if (e.alive && Math.hypot(e.pos.x - b.at.x, e.pos.y - b.at.y, e.pos.z - b.at.z) < FUEL.radius + e.radius) sim.hitEnemy(e, FUEL.enemyDamage, { ...e.pos });
    }
    chipAround(sim, b.at, FUEL.radius, FUEL.damage);
    sim.emit({ type: 'fuelBoom', at: { ...b.at } });
  }
}

export function updateBeam(sim: Sim, input: SimInput, dt: number): void {
  const G = WALKER.grab;
  if (sim.carried) sim.carried.t = Math.min(G.pull, sim.carried.t + dt);
  if (input.usePressed) {
    const use = sim.walkerUse;
    if (use === 'grab') {
      const m = sim.grabTarget()!;
      sim.carried = { spec: m, t: 0, from: { x: m.pos.x, y: m.pos.y + m.h / 2, z: m.pos.z } };
      sim.cullGroup(m.group!, 'lifted');
      sim.emit({ type: 'grabbed', at: { ...sim.carried.from }, kind: m.kind });
    } else if (use === 'throw') {
      const c = sim.carried!;
      // At what's under the crosshair (from where it's held, not the eye), lofted to drop onto it
      const look = sim.aim(), from = sim.aimFrom(), at = sim.carryPoint();
      const hit = castRay(from, look, 90, sim.solids, sim.hittables(), 0);
      const far = hit ? hit.t : 90;
      const to = { x: from.x + look.x * far, y: from.y + look.y * far, z: from.z + look.z * far };
      const dx = to.x - at.x, dy = to.y - at.y, dz = to.z - at.z, l = Math.hypot(dx, dy, dz) || 1;
      const time = l / G.speed;
      sim.thrown.push({ spec: c.spec, pos: at, vel: { x: (dx / l) * G.speed, y: (dy / l) * G.speed + 0.5 * G.gravity * time, z: (dz / l) * G.speed }, spin: 0 });
      sim.carried = null;
      sim.emit({ type: 'thrown', at });
    }
  }
  for (let i = sim.thrown.length - 1; i >= 0; i--) {
    const t = sim.thrown[i];
    t.vel.y -= G.gravity * dt;
    t.spin += dt * 9;
    const step = Math.hypot(t.vel.x, t.vel.y, t.vel.z) * dt;
    const dir = { x: t.vel.x * dt / step, y: t.vel.y * dt / step, z: t.vel.z * dt / step };
    const targets = sim.hittables();
    const hit = castRay(t.pos, dir, step, sim.solids, targets, 0.6);
    const next = { x: t.pos.x + t.vel.x * dt, y: t.pos.y + t.vel.y * dt, z: t.pos.z + t.vel.z * dt };
    if (!hit && next.y > 0.2 && next.y > sim.level.killY) {
      t.pos = next;
      continue;
    }
    sim.thrown.splice(i, 1);
    const at = hit ? { x: t.pos.x + dir.x * hit.t, y: t.pos.y + dir.y * hit.t, z: t.pos.z + dir.z * hit.t } : { ...next, y: Math.max(next.y, 0.2) };
    if (hit && hit.index >= 0) sim.hitTarget(hit.index, G.direct, 'buster', at, t.vel);
    smash(sim, at, t.spec);
  }
}

/** A thrown car lands: everything round it takes it, and so does the town. */
export function smash(sim: Sim, at: Vec3, spec: MiniSpec): void {
  const G = WALKER.grab;
  sim.hittables().forEach((h, k) => {
    if (h.alive && Math.hypot(h.pos.x - at.x, h.pos.y - at.y, h.pos.z - at.z) < G.splash + h.radius) sim.hitTarget(k, G.damage, 'buster', { ...h.pos });
  });
  chipAround(sim, at, G.splash * 0.6, G.damage * 2);
  sim.emit({ type: 'smashed', at: { ...at }, colour: spec.colour, kind: spec.kind });
}

/** CULL's drop-ships: sent as you walk in, flown, their waves beamed down, their guns. */
export function updateDropships(sim: Sim, dt: number): void {
  const specs = sim.level.dropships;
  if (!specs) return;
  const p = sim.player.pos;
  specs.forEach((s, i) => {
    if (sim.shipsSent.has(i) || sim.cinema) return;
    const a = s.area;
    if (p.x > a.min.x && p.x < a.max.x && p.y > a.min.y && p.y < a.max.y && p.z > a.min.z && p.z < a.max.z) {
      sim.shipsSent.add(i);
      const d = createDropship(s);
      sim.dropships.push(d);
      sim.emit({ type: 'dropshipIn', at: { ...d.pos }, n: sim.shipsSent.size });
    }
  });
  for (const d of sim.dropships) {
    const what = stepDropship(d, dt);
    if (what === 'drop') {
      const k = d.dropped - 1, kind = d.spec.kinds[k];
      const at = dropPoint(d, k);
      const flying = kind === 'drone' || kind === 'bomber';
      const e = createEnemy({ kind, size: sim.level.grown?.[kind], pos: { x: at.x, y: at.y + (flying ? 8 : kind === 'warden' ? 1 : 0.6), z: at.z } });
      e.spawned = true;
      e.warp = WARP_IN;
      e.aware = true;
      sim.enemies.push(e);
      sim.emit({ type: 'shipDrop', from: { x: d.pos.x, y: d.pos.y - 1.5, z: d.pos.z }, at: { ...e.pos } });
    } else if (what === 'shoot') {
      const from = { x: d.pos.x, y: d.pos.y - 2, z: d.pos.z };
      const c = sim.chest();
      const dx = c.x - from.x, dy = c.y - from.y, dz = c.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
      const v = DROPSHIP.shotSpeed / l;
      sim.enemyShots.push({ pos: from, vel: { x: dx * v, y: dy * v, z: dz * v }, life: 3, look: 'orb', damage: 1 });
      sim.emit({ type: 'enemyFire', at: from });
    } else if (what === 'crash') {
      // Down on the town: what it lands on goes, and the machines under it
      const at = { ...d.pos };
      for (const e of sim.enemies) {
        if (e.alive && Math.hypot(e.pos.x - at.x, e.pos.y - at.y, e.pos.z - at.z) < DROPSHIP.crash + e.radius) sim.hitEnemy(e, DROPSHIP.crashDamage, { ...e.pos });
      }
      chipAround(sim, at, DROPSHIP.crash * 0.7, 20);
      sim.emit({ type: 'dropshipCrash', at });
    }
  }
  sim.dropships = sim.dropships.filter((d) => d.mode !== 'gone');
}

/** Rivet's walker through SCALE's town: anything lower than her knees that she walks into (or onto) goes. */
export function crush(sim: Sim): void {
  sim.crushable ??= sim.level.blocks.filter((b) => b.breakable && b.group?.startsWith('mini'));
  if (!sim.crushable.length) return;
  const p = sim.player, v = p.vel;
  const body = bodyBox(p.pos, bodyOf(p));
  // A little ahead of her, the way she's going (so she doesn't stop at each one first)
  const pad = 0.2, ax = v.x * 0.1, az = v.z * 0.1;
  const lo = { x: body.min.x - pad + Math.min(0, ax), y: body.min.y - 0.15, z: body.min.z - pad + Math.min(0, az) };
  const hi = { x: body.max.x + pad + Math.max(0, ax), y: body.max.y, z: body.max.z + pad + Math.max(0, az) };
  const gone = new Map<string, Block>();
  for (const b of sim.crushable) {
    const g = b.group!;
    if (sim.culled.has(g) || gone.has(g) || b.max.y > p.pos.y + WALKER.crush) continue;
    if (b.max.x > lo.x && b.min.x < hi.x && b.max.y > lo.y && b.min.y < hi.y && b.max.z > lo.z && b.min.z < hi.z) gone.set(g, b);
  }
  if (!gone.size) return;
  for (const [g, b] of gone) {
    // (Everything of that group: a church's steeple goes with its nave)
    if (sim.level.blocks.some((k) => k.group === g && k.max.y > p.pos.y + WALKER.crush)) continue;
    sim.cullGroup(g, 'broken', { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 });
  }
  sim.emit({ type: 'crushed', at: { ...p.pos }, n: gone.size });
}

/**
 * Rivet's walker, before it moves: the dash (the slide button), the boosters (jump held in the air), and the
 * dive (the stomp button in the air). Returns the input with the slide taken out (it doesn't slide).
 */
export function walkerMoves(sim: Sim, input: SimInput, dt: number): SimInput {
  const w = sim.walker!;
  const p = sim.player;
  if (!sim.cinema && sim.dying === 0) {
    if (input.slidePressed && !w.diving) {
      const wish = wishDir(p.yaw, input.moveX, input.moveZ);
      const l = Math.hypot(wish.x, wish.z);
      const dir = l > 0 ? { x: wish.x / l, z: wish.z / l } : { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
      const v = tryDash(w, dir);
      if (v) {
        w.air = Math.max(w.air, WALKER.boost.after); // (the boosters are lit: jump, and they're straight on)
        p.dash = WALKER.dash.time;
        p.dashVel = v;
        if (p.vel.y < 0) p.vel.y = 0;
        sim.emit({ type: 'walkerDash', at: { ...p.pos } });
      }
    }
    if (input.linePressed && !p.grounded && !w.diving && p.dash === 0) {
      w.diving = true;
      p.vel.x *= 0.25;
      p.vel.z *= 0.25;
      sim.emit({ type: 'walkerDive', at: { ...p.pos } });
    }
  }
  if (w.diving) p.vel.y = -WALKER.dive.speed;
  const was = w.boosting;
  if (stepBoost(w, p.vel, p.grounded, !!input.jumpHeld && !sim.cinema, dt, walkerCeiling(sim) - p.pos.y) && !was) sim.emit({ type: 'walkerBoost', at: { ...p.pos } });
  // Skating: the same way it boosted, or wherever the stick says; faster than it runs
  const skated = w.skating, on = stepSkate(w, !!input.slideHeld && !sim.cinema && sim.dying === 0, dt);
  if (on !== skated) sim.tuning = { ...sim.tuning, runSpeed: on ? WALKER.skate.speed : WALKER.runSpeed };
  // (a quick boost runs on into it, or into a run: no dead stop at the end)
  if (p.dash > 0 && p.dash <= dt * 1.01) {
    const l = Math.hypot(p.dashVel.x, p.dashVel.z) || 1, v = (on ? WALKER.skate.speed : WALKER.runSpeed) / 0.35;
    p.dashVel = { x: (p.dashVel.x / l) * v, z: (p.dashVel.z / l) * v };
  }
  if (w.dashing > 0 || on) runDown(sim);
  if (on && !input.moveX && !input.moveZ) return { ...input, moveZ: 1, slidePressed: false };
  return { ...input, slidePressed: false };
}

/** How high its boosters will take it from here: so far over the ground, and lower where there's an edge to see over. */
export function walkerCeiling(sim: Sim): number {
  const p = sim.player.pos, B = WALKER.boost, q = sim.level.proportion;
  if (q && Math.abs(p.x) > 200) return B.low;
  let g = -Infinity;
  for (const b of sim.solids) if (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && b.max.y <= p.y + 0.5 && b.max.y > g) g = b.max.y;
  return (g === -Infinity ? p.y - B.ceiling : g) + B.ceiling;
}

/** Boosting or skating into machines: it's four metres of scrap going like a train. They get out of the way, in bits. */
export function runDown(sim: Sim): void {
  const p = sim.player, R = WALKER.ram, me = bodyBox(p.pos, bodyOf(p));
  sim.invuln = Math.max(sim.invuln, sim.walker!.dashing > 0 ? 0.06 : 0);
  for (const e of sim.enemies) {
    if (!e.alive || e.under || (e.warp ?? 0) > 0 || sim.time - (sim.ranDown.get(e) ?? -9) < R.again) continue;
    const k = e.radius + R.reach;
    if (e.pos.x + k < me.min.x || e.pos.x - k > me.max.x || e.pos.y + k < me.min.y || e.pos.y - k > me.max.y || e.pos.z + k < me.min.z || e.pos.z - k > me.max.z) continue;
    sim.ranDown.set(e, sim.time);
    sim.invuln = Math.max(sim.invuln, 0.25);
    sim.emit({ type: 'walkerRam', at: { ...e.pos } });
    sim.hitEnemy(e, R.damage, { ...e.pos }, undefined, false, 'cut');
  }
}

/** Rivet's walker, after it's moved: its reloads, the stomp, the dive coming down on something, the rockets. */
export function updateWalker(sim: Sim, input: SimInput, dt: number): void {
  const w = sim.walker!;
  crush(sim);
  stepWalker(w, dt);
  w.reload = sim.blastWait; // (the cannon is the blast button)
  const p = sim.player;
  if (w.diving) {
    if (p.grounded) {
      // Down: a stomp, a heavier one
      w.diving = false;
      stompAt(sim, 1.35, 2);
    } else diveContact(sim);
  } else if (input.linePressed && !sim.cinema && w.stomp === 0 && p.grounded) {
    w.stomp = WALKER.stomp.reload;
    stompAt(sim, 1, 1);
  }
  updateRockets(sim, input, dt);
  updateBeam(sim, input, dt);
  updateDropships(sim, dt);
  updateFalls(sim, dt);
  updateProportion(sim, dt);
}

/** A ring of shock round its feet (`reach`: how much further than a stomp's; `power`: how much harder). */
export function stompAt(sim: Sim, reach: number, power: number): void {
  const p = sim.player;
  const S = WALKER.stomp;
  const radius = S.radius * reach;
  const at = { ...p.pos };
  sim.emit({ type: 'stomp', at: { ...at }, radius, heavy: power > 1 });
  for (const e of sim.enemies) {
    if (!e.alive || e.under) continue;
    if (Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < radius + e.radius && Math.abs(e.pos.y - at.y) < S.reachUp) sim.hitEnemy(e, S.damage * power, { ...e.pos });
  }
  const b = sim.boss;
  if (b && tangible(b)) {
    const c = bossCentre(b), r = bossRadius(b);
    if (Math.hypot(c.x - at.x, c.z - at.z) < radius + r && c.y - r < at.y + S.reachUp) {
      sim.hitBoss(S.boss * power, 'buster', { x: c.x, y: c.y - r * 0.8, z: c.z });
      // The heavier stomp (down out of a dive) knocks SCALE away too, if it's small
      if (b.scale && power > 1 && puntScale(b, at)) sim.emit({ type: 'scalePunted', at: { ...c } });
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    chipBarricade(sim, { x: at.x + Math.sin(a) * radius * 0.6, y: at.y + 1, z: at.z + Math.cos(a) * radius * 0.6 }, S.damage * power);
  }
}

/**
 * The walker's shell bursts: an electric explosion. Everything within reach takes it (machines, SCALE and
 * its handles, the town's buildings), and the nearest few things it hit get an arc of lightning each.
 */
export function shellBurst(sim: Sim, at: Vec3): void {
  const S = WALKER.shell;
  const hits: { pos: Vec3; d: number }[] = [];
  sim.hittables().forEach((h, k) => {
    if (!h.alive) return;
    const d = Math.hypot(h.pos.x - at.x, h.pos.y - at.y, h.pos.z - at.z);
    if (d >= S.burst + h.radius) return;
    hits.push({ pos: { ...h.pos }, d });
    sim.hitTarget(k, S.damage, 'buster', { ...h.pos });
  });
  // The town: everything breakable it reaches (cars and houses go; an office block takes a dent)
  chipAround(sim, at, S.burst * 0.6, S.damage * 2);
  hits.sort((a, b) => a.d - b.d);
  sim.emit({ type: 'shellBurst', at: { ...at }, arcs: hits.slice(0, S.arcs).map((h) => h.pos) });
}

/**
 * Diving: come down on one of SCALE's handles and it takes the whole weight of you; on its cube while it's
 * small, the same; on its cube while it's big, you just bounce (up toward its top handle). Off it you bounce.
 */
export function diveContact(sim: Sim): void {
  const b = sim.boss;
  if (!b?.scale || !tangible(b) || sim.cinema || sim.resizing) return;
  const p = sim.player, w = sim.walker!, D = WALKER.dive;
  const feet = p.pos;
  let hit = false;
  {
    for (const x of bossExtras(sim)) {
      if (!x.alive || typeof x.key !== 'string' || !x.key.startsWith('handle-')) continue;
      const dx = x.pos.x - feet.x, dz = x.pos.z - feet.z, dy = x.pos.y - feet.y;
      if (Math.hypot(dx, dz) < x.radius + D.reach && dy > -x.radius - 0.6 && dy < 1.2) {
        x.hit(D.handle);
        hit = true;
        break;
      }
    }
  }
  if (!hit) {
    const c = bossCentre(b), r = bossRadius(b);
    if (Math.hypot(c.x - feet.x, c.z - feet.z) < r + D.reach * 0.5 && feet.y < c.y + r + 0.6 && feet.y > c.y - r * 0.5) {
      sim.hitBoss(D.boss, 'buster', { x: feet.x, y: c.y + r, z: feet.z }); // (deflected while it's big)
      hit = true;
    }
  }
  if (!hit) return;
  // (on it small: it's knocked away, so it can't run straight back into you)
  if (puntScale(b, feet)) sim.emit({ type: 'scalePunted', at: { ...bossCentre(b) } });
  w.diving = false;
  p.vel.y = D.bounce;
  p.jumping = false;
  sim.invuln = Math.max(sim.invuln, 0.5);
  w.air = WALKER.boost.after; // (the boosters straight back on, if jump's held)
  sim.emit({ type: 'diveHit', at: { ...feet } });
}

/**
 * What a salvo would go after now: what's nearest the crosshair and in sight, up to so many of them (indices into
 * hittables()), nearest first. The rockets are dealt out among them.
 */
export function rocketLocks(sim: Sim): number[] {
  const eye = sim.eye(), look = lookDir(sim.player.yaw, sim.player.pitch), R = WALKER.rockets;
  const near: { i: number; a: number; pos: Vec3 }[] = [];
  sim.hittables().forEach((h, i) => {
    if (!h.alive || h.radius <= 0) return;
    const to = { x: h.pos.x - eye.x, y: h.pos.y - eye.y, z: h.pos.z - eye.z };
    const d = Math.hypot(to.x, to.y, to.z);
    if (d < 2 || d > 90) return;
    const a = Math.acos(Math.max(-1, Math.min(1, (to.x * look.x + to.y * look.y + to.z * look.z) / d)));
    if (a < R.lock) near.push({ i, a: a + d * 0.002, pos: h.pos });
  });
  near.sort((a, b) => a.a - b.a);
  const out: number[] = [];
  for (const n of near.slice(0, R.marks * 2)) {
    if (sim.sight(eye, n.pos).clear !== false) out.push(n.i);
    if (out.length >= R.marks) break;
  }
  return out;
}

/** The shoulder rockets (the blade button): a salvo, one from each pod in turn, then they home in and burst. */
export function updateRockets(sim: Sim, input: SimInput, dt: number): void {
  const w = sim.walker!, R = WALKER.rockets;
  if (input.meleePressed && !sim.cinema && sim.dying === 0) {
    if (w.rockets === 0 && w.salvo === 0) {
      w.salvo = R.count;
      sim.salvoLocks = rocketLocks(sim);
      w.salvoGap = 0;
      w.rockets = R.reload;
    } else sim.emit({ type: 'blastWait' });
  }
  if (w.salvo > 0) {
    w.salvoGap -= dt;
    if (w.salvoGap <= 0) {
      w.salvo--;
      w.salvoGap = R.gap;
      const p = sim.player, e = sim.eye(), look = lookDir(p.yaw, p.pitch);
      // (Out of the face of a missile pod, on its shoulder)
      const from = { x: e.x + Math.cos(p.yaw) * 1.02 * w.side + look.x * 0.6, y: e.y + 0.62, z: e.z - Math.sin(p.yaw) * 1.02 * w.side + look.z * 0.6 };
      const far = { x: e.x + look.x * 120, y: e.y + look.y * 120, z: e.z + look.z * 120 };
      const s = sim.sight(e, far);
      // (unlocked: each one thrown a little off the aim point, so the salvo carpets it)
      const mark = s.clear ? far : s.at;
      const k = R.scatter * (w.salvo / R.count);
      const aim = { x: mark.x + (sim.rng() - 0.5) * 2 * k, y: mark.y, z: mark.z + (sim.rng() - 0.5) * 2 * k };
      sim.rockets.push(launchRocket(from, look, w.side, p.yaw, sim.salvoLocks.length ? sim.salvoLocks[w.salvo % sim.salvoLocks.length] : -1, aim));
      sim.emit({ type: 'rocketLaunch', at: from, side: w.side });
      w.side = -w.side;
    }
  }
  if (!sim.rockets.length) return;
  const targets = sim.hittables();
  for (let i = sim.rockets.length - 1; i >= 0; i--) {
    const r = sim.rockets[i];
    const t = r.lock >= 0 ? targets[r.lock] : undefined;
    steerRocket(r, t?.alive ? t.pos : r.aim, dt);
    const hit = stepShot(r, dt, sim.solids, targets);
    if (!hit) continue;
    sim.rockets.splice(i, 1);
    const at = hit.point;
    sim.emit({ type: 'rocketBlast', at: { ...at } });
    targets.forEach((h, k) => {
      if (h.alive && Math.hypot(h.pos.x - at.x, h.pos.y - at.y, h.pos.z - at.z) < R.splash + h.radius) sim.hitTarget(k, R.damage, 'buster', { ...at });
    });
    chipBarricade(sim, at, R.damage * 2);
  }
}
