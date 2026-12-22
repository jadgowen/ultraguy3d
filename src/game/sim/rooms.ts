// NORMAL's fortress: rooms that turn over, weights that fall which way's down, the pads you walk up walls from.
import type { Sim } from '../sim';
import { type Boss } from '../boss';
import { HALL_FACE, HALL_HOUSE, HALL_NET, LEDGE, NORMAL, type NormalOut, crushNormal, fallHeight, hallFloor, inBand, turnNormal } from '../normal';
import { type Weight, WEIGHT, createPlate, onPlate as pressing, resetWeight, stepWeight, turnPlate, turnWeight } from '../weights';
import {
  type PadState, type RoomState, TURN, type Turn, applyTurn, inRoomNow, padPivot, padTurn, quarterPoint, resetRoom, rotatePoint, startTurn,
  turnEase,
} from '../turn';
import { type Box, type Vec3, bodyBox, boxesOverlap, moveAndCollide, v3 } from '../collision';
import type { Block } from '../level';
import { TUNING, bodyOf, wishDir } from '../player';
import { TIP_TIME } from './numbers';

/** Rooms not got through yet, back as they were (and NORMAL's, if `all`: a fresh go at the fight). */
export function resetRooms(sim: Sim, all: boolean): void {
  const bossRoom = sim.boss?.normal?.room.id;
  for (const r of sim.rooms) {
    if (sim.solved(r) || (!all && r.spec.id === bossRoom)) continue;
    if (sim.carry?.room === r) sim.carry = null;
    resetRoom(r);
    resetWeights(sim, (w) => w.spec.room === r.spec.id);
    for (const k of sim.plates) if (k.spec.room === r.spec.id) {
      Object.assign(k, createPlate(k.spec));
      sim.restoreGroup(k.spec.gate);
    }
    for (const k of sim.tips) if (k.spec.room === r.spec.id) {
      k.t = -1;
      k.done = false;
      if (k.spec.shut) sim.cullGroup(k.spec.shut, 'hidden');
    }
  }
  // Out in the open: back up in their clamps, and the glass they broke whole again
  resetWeights(sim, (w) => !w.spec.room && !(w.spec.until && sim.fired.has(w.spec.until)));
  if (all) sim.carry = null;
  sim.updateSolids();
}

export function resetWeights(sim: Sim, which: (w: Weight) => boolean): void {
  for (const w of sim.weights) {
    if (!which(w)) continue;
    for (const g of w.broke) sim.restoreGroup(g);
    resetWeight(w);
  }
}

/** NORMAL's hall as you first find it: its floor whole, no balconies, nothing under it. */
export function wholeHall(sim: Sim): void {
  for (const g of new Set(sim.level.blocks.map((b) => b.group))) {
    if (g?.startsWith(HALL_FACE)) sim.restoreGroup(g);
    else if (g === HALL_HOUSE || g === HALL_NET) sim.cullGroup(g, 'hidden');
  }
}

/** Everything loose in a room, and NORMAL, goes round with it. */
export function settleTurn(sim: Sim, r: RoomState, t: Turn): void {
  applyTurn(r, t);
  const c = r.spec.centre;
  for (const w of sim.weights) if (w.spec.room === r.spec.id) turnWeight(w, c, t);
  for (const k of sim.plates) if (k.spec.room === r.spec.id) turnPlate(k, c, t);
  const b = sim.boss;
  if (b?.normal?.room.id === r.spec.id) turnNormal(b, t);
}

/** What NORMAL's done this step. */
export function normalDoes(sim: Sim, b: Boss, n: NonNullable<Boss['normal']>, no: NormalOut, dt: number): void {
  const p = sim.player, room = sim.rooms.find((r) => r.spec.id === n.room.id);
  for (const e of no.events) sim.emit({ type: 'normal', what: e.what, at: e.at, ...(e.dir ? { dir: e.dir } : {}) });
  if (no.tip && room) {
    const turn = padTurn({ x: -no.tip.x || 0, y: -no.tip.y || 0, z: -no.tip.z || 0 });
    if (n.cinematic) sim.turnRoom(room, turn, false);
    else sim.tipRoom(room, turn, NORMAL.tip);
  }
  if (no.boots) {
    // Act 3: its weights go; the balconies come out of the walls (you're not left in one)
    sim.boots = sim.tools.has('gravityBoots') ? null : { ...no.boots };
    for (const w of sim.weights) if (w.spec.room === n.room.id && w.state !== 'gone') {
      sim.emit({ type: 'normal', what: 'gone', at: { ...w.pos } });
      w.state = 'gone';
    }
    sim.restoreGroup(HALL_HOUSE);
    sim.updateSolids();
    const c = n.room.centre, in1 = n.room.half - LEDGE.depth - 0.6;
    if (p.pos.y < hallFloor(n.room) + LEDGE.top) p.pos = { x: Math.max(c.x - in1, Math.min(c.x + in1, p.pos.x)), y: p.pos.y, z: Math.max(c.z - in1, Math.min(c.z + in1, p.pos.z)) };
  }
  if (no.crash) {
    // Through the floor: whichever face that is by now
    const f = hallFloor(n.room);
    for (const g of new Set(((room?.boxes ?? []) as Block[]).filter((k) => k.max.y < f + 0.1).map((k) => k.group))) if (g) sim.cullGroup(g, 'broken', { x: b.pos.x, y: f, z: b.pos.z });
    sim.cullGroup(HALL_HOUSE, 'broken', { x: b.pos.x, y: f, z: b.pos.z });
    sim.boots = null;
  }
  if (no.ground) {
    sim.restoreGroup(HALL_NET);
    const net = sim.level.blocks.find((q) => q.group === HALL_NET)!, way = (at: number, lo: number, hi: number) => Math.min(hi - 5, Math.max(lo + 5, at));
    n.landOn = { x: way(p.pos.x - Math.sin(p.yaw) * 9, net.min.x, net.max.x), y: net.max.y, z: way(p.pos.z - Math.cos(p.yaw) * 9, net.min.z, net.max.z) };
  }
  if (no.rock) {
    sim.hurtBy = 'rock';
    sim.hurt(NORMAL.fall.rock.damage, { x: no.rock.x, y: no.rock.y, z: no.rock.z });
    sim.emit({ type: 'normal', what: 'rock', at: { x: no.rock.x, y: no.rock.y, z: no.rock.z } });
  }
  // A band pulling: whatever's in its strip is dragged along it
  for (const k of n.bands) if (k.warn <= 0 && k.pull > 0 && inBand(k, n.room, p.pos)) moveAndCollide(p.pos, bodyOf(p), { x: k.dir.x * NORMAL.bandSpeed * dt, y: 0, z: k.dir.z * NORMAL.bandSpeed * dt }, sim.solids);
}

export function holdFall(sim: Sim, dt: number): void {
  const n = sim.boss!.normal!, p = sim.player, c = n.room.centre, hold = fallHeight(n.room), up = p.pos.y - hold;
  if (up < 7) {
    const to = Math.max(-26, Math.min(8, -up * 3.2));
    p.vel.y += (to - p.vel.y) * Math.min(1, dt * 9) + TUNING.gravity * dt;
  }
  p.airJumps = p.maxAirJumps;
  const dx = p.pos.x - c.x, dz = p.pos.z - c.z, d = Math.hypot(dx, dz), F = NORMAL.fall.reach;
  if (d > F && p.pos.y < hallFloor(n.room) - 2) p.pos = { x: c.x + (dx / d) * F, y: p.pos.y, z: c.z + (dz / d) * F };
}

/** NORMAL's weights: let go by their clamps, falling, coming down on things; and the rooms it's about to tip. */
export function updateWeights(sim: Sim, dt: number): void {
  const p = sim.player, b = sim.boss, n = b?.normal;
  for (const k of sim.tips) {
    if (k.done) continue;
    const w = k.spec.when;
    if (k.t < 0) {
      if (p.pos.x < w.min.x || p.pos.x > w.max.x || p.pos.y < w.min.y || p.pos.y > w.max.y || p.pos.z < w.min.z || p.pos.z > w.max.z) continue;
      k.t = 0;
      if (k.spec.shut) sim.restoreGroup(k.spec.shut);
      sim.emit({ type: 'tipping', room: k.spec.room, now: false });
    }
    k.t += dt;
    const r = sim.rooms.find((q) => q.spec.id === k.spec.room);
    if (k.t >= k.spec.delay && r && sim.tipRoom(r, k.spec.turn, TIP_TIME)) {
      k.done = true;
      sim.emit({ type: 'tipping', room: k.spec.room, now: true });
    }
  }
  if (!sim.weights.length) return;
  let moved = false;
  const busy = new Set(sim.rooms.filter((r) => r.turning).map((r) => r.spec.id));
  for (const w of [...sim.weights].sort((a, z) => a.pos.y - z.pos.y)) {
    if (w.state === 'rest' || w.state === 'gone' || (w.spec.room && busy.has(w.spec.room))) continue;
    const was = w.state, out = stepWeight(w, dt, p.pos, sim.solids as readonly Block[], sim.level.killY);
    const at = { ...w.pos };
    if (was === 'held' && w.state === 'warn') sim.emit({ type: 'weight', what: 'warn', at });
    if (out.let) sim.emit({ type: 'weight', what: 'let', at });
    if (w.state !== was) moved = true;
    for (const g of out.smashed) {
      const boxes = (sim.solids as readonly Block[]).filter((k) => k.group === g.group).map((k) => ({ min: { ...k.min }, max: { ...k.max } }));
      sim.cullGroup(g.group!, 'hidden');
      sim.emit({ type: 'weight', what: 'smash', at: { ...at, y: at.y - w.half }, boxes });
    }
    if (w.state !== 'fall' && !out.landed) continue;
    const speed = out.landed || w.speed;
    // On NORMAL
    if (b && n && speed > 6 && !sim.cinema && w.spec.room === n.room.id && crushNormal(b, w.box)) {
      w.speed *= 0.4;
      sim.emit({ type: 'normal', what: 'crushed', at });
    }
    // On you: it hurts, and shoves you out from under
    const body = bodyBox(p.pos, bodyOf(p));
    if (speed > 4 && !sim.carry && boxesOverlap(body, w.box)) {
      if (!w.hit && !sim.cinema) {
        w.hit = true;
        sim.hurtBy = 'weight';
        sim.hurt(WEIGHT.damage, at);
        sim.emit({ type: 'weight', what: 'hit', at });
      }
      const c = w.spec.room ? sim.rooms.find((r) => r.spec.id === w.spec.room)?.spec.centre : null;
      const ways = [[w.box.max.x - body.min.x, 0], [w.box.min.x - body.max.x, 0], [0, w.box.max.z - body.min.z], [0, w.box.min.z - body.max.z]]
        .filter(([x, z]) => !c || Math.abs(p.pos.x + x - c.x) < halfOf(sim, w.spec.room!).x - 0.4 && Math.abs(p.pos.z + z - c.z) < halfOf(sim, w.spec.room!).z - 0.4)
        .sort((q, z) => Math.hypot(q[0], q[1]) - Math.hypot(z[0], z[1]));
      const way = ways[0];
      if (way) p.pos = { x: p.pos.x + way[0] * 1.02, y: p.pos.y, z: p.pos.z + way[1] * 1.02 };
    }
    for (const e of sim.enemies) if (e.alive && speed > 4 && e.pos.x > w.box.min.x && e.pos.x < w.box.max.x && e.pos.z > w.box.min.z && e.pos.z < w.box.max.z && e.pos.y > w.box.min.y - 0.6 && e.pos.y < w.box.max.y) sim.hitEnemy(e, 99, { ...e.pos });
    if (out.landed) {
      moved = true;
      if (out.landed > 3) sim.emit({ type: 'weight', what: 'thud', at: { ...at, y: at.y - w.half }, speed: out.landed });
      for (const k of sim.plates) {
        if (k.down || k.spec.room !== w.spec.room || !pressing(w, k)) continue;
        k.down = true;
        const left = sim.plates.filter((q) => q.spec.gate === k.spec.gate && !q.down).length;
        sim.emit({ type: 'weight', what: 'plate', at });
        if (left) continue;
        const gate = (sim.solids as readonly Block[]).filter((q) => q.group === k.spec.gate);
        const g = gate[0];
        sim.cullGroup(k.spec.gate, 'hidden');
        sim.emit({ type: 'weight', what: 'gate', at: g ? { x: (g.min.x + g.max.x) / 2, y: (g.min.y + g.max.y) / 2, z: (g.min.z + g.max.z) / 2 } : at });
      }
    }
  }
  if (moved) sim.updateSolids();
}

export function halfOf(sim: Sim, room: string): Vec3 {
  return sim.rooms.find((r) => r.spec.id === room)!.size;
}

/** Every switch, in order (shots find them by their place in this list). */
export function switchList(sim: Sim) {
  return sim.rooms.flatMap((room) => room.switches.map((sw) => ({ room, sw })));
}

/** Walking into a gravity pad on a wall: that wall's the floor now (the room tips round you). */
export function checkPads(sim: Sim, input: { moveX: number; moveZ: number }): void {
  const p = sim.player;
  if (sim.carry || sim.line || p.stun > 0) return;
  const wish = wishDir(p.yaw, input.moveX, input.moveZ);
  if (Math.hypot(wish.x, wish.z) < 0.3) return;
  const chest = sim.chest();
  for (const r of sim.rooms) {
    if (!r.pads.length || !inRoomNow(r, chest) || !sim.padsLive(r)) continue;
    const body = bodyBox(p.pos, bodyOf(p));
    const pad = r.pads.find((k) => pushingInto(k, body, wish));
    if (pad) {
      padTurnRoom(sim, r, pad);
      return;
    }
  }
}

export function pushingInto(k: PadState, body: Box, wish: { x: number; z: number }): boolean {
  const n = k.normal;
  if (Math.abs(n.y) > 0.5) return false; // on the floor or the ceiling: not a wall now
  const l = Math.hypot(wish.x, wish.z);
  if (-(wish.x * n.x + wish.z * n.z) / l < 0.5) return false; // not pushing into its wall
  const r = TURN.padReach;
  const probe: Box = {
    min: { x: body.min.x - (n.x < 0 ? 0 : r) * Math.abs(n.x), y: body.min.y, z: body.min.z - (n.z < 0 ? 0 : r) * Math.abs(n.z) },
    max: { x: body.max.x + (n.x < 0 ? r : 0) * Math.abs(n.x), y: body.max.y, z: body.max.z + (n.z < 0 ? r : 0) * Math.abs(n.z) },
  };
  return boxesOverlap(probe, k.box);
}

/** A pad's turn: quick, about where you stand; you come out on the pad's face, facing on across it. */
export function padTurnRoom(sim: Sim, r: RoomState, k: PadState): boolean {
  const t = padTurn(k.normal);
  const p = sim.player;
  const from = { ...p.pos };
  // Where you'll stand, in the room as it is now: against the pad's face, as far off the floor as you are
  // (and a little more, so the floor that's a wall next isn't in you)
  const c = r.spec.centre, h = Math.abs(k.normal.x) > 0.5 ? r.size.x : r.size.z;
  const to = { ...from, y: from.y + TURN.padClear };
  if (Math.abs(k.normal.x) > 0.5) to.x = c.x - Math.sign(k.normal.x) * h;
  else to.z = c.z - Math.sign(k.normal.z) * h;
  if (!sim.turnable(r) || !startTurn(r, t.axis, t.dir, TURN.padTime, padPivot(from, to, t))) return false;
  sim.carry = { room: r, chest: null, byYou: true, pad: { from, to } };
  p.vel = v3();
  sim.updateSolids();
  sim.emit({ type: 'turnStart', room: r.spec.id, byYou: true, pad: true });
  return true;
}

/** Rooms turning: carry whoever's inside round, and at the end, put the turn in place. */
export function updateRooms(sim: Sim, dt: number): void {
  for (const r of sim.rooms) {
    r.cool = Math.max(0, r.cool - dt);
    const t = r.turning;
    if (!t) continue;
    t.t += dt;
    const c = sim.carry?.room === r ? sim.carry : null;
    if (c?.pad) {
      // Held where you stood while the room tips round you; then set down on what's the floor now
      sim.player.pos = { ...c.pad.from };
      sim.player.vel = v3();
      if (t.t < t.time) continue;
      r.turning = null;
      r.cool = TURN.padCool;
      settleTurn(sim, r, t);
      sim.updateSolids();
      if (c.pad.tip) {
        // (Your middle's where it was, in the room; you're the right way up, and falling)
        const up = sim.chest().y - sim.player.pos.y, m = r.spec.centre, h = r.size;
        const q = quarterPoint({ ...c.pad.to, y: c.pad.to.y + up }, m, t.axis, t.dir), in1 = (v: number, a: number, w: number) => Math.max(a - w + 0.45, Math.min(a + w - 0.45, v));
        sim.player.pos = { x: in1(q.x, m.x, h.x), y: Math.max(m.y - h.y + 0.02, Math.min(m.y + h.y - 1.9, q.y - up)), z: in1(q.z, m.z, h.z) };
        sim.player.grounded = false;
        unstick(sim, r);
      } else {
        sim.player.pos = quarterPoint(c.pad.to, r.spec.centre, t.axis, t.dir);
        sim.player.grounded = false;
        liftClear(sim);
      }
      sim.carry = null;
      sim.emit({ type: 'turnEnd', room: r.spec.id, pad: !c.pad.tip });
      continue;
    }
    const k = turnEase(t.t / TURN.time);
    const angle = (t.dir * Math.PI * k) / 2;
    const chestUp = sim.chest().y - sim.player.pos.y;
    if (c?.chest) {
      const q = rotatePoint(c.chest, r.spec.centre, t.axis, angle);
      sim.player.pos = { x: q.x, y: q.y - chestUp, z: q.z };
    }
    if (t.t < TURN.time) continue;
    // Done: the boxes where the turn leaves them
    r.turning = null;
    r.cool = TURN.cool;
    settleTurn(sim, r, t);
    sim.updateSolids();
    if (c?.chest) {
      const q = quarterPoint(c.chest, r.spec.centre, t.axis, t.dir);
      sim.player.pos = { x: q.x, y: q.y - chestUp, z: q.z };
      sim.player.vel = v3();
      sim.player.grounded = false;
      unstick(sim, r);
    }
    if (c) sim.carry = null;
    sim.emit({ type: 'turnEnd', room: r.spec.id });
  }
}

/** Set down by a pad's turn: if anything's in you (it shouldn't be), up out of it. */
export function liftClear(sim: Sim): void {
  const p = sim.player;
  for (let i = 0; i < 40; i++) {
    if (!sim.solids.some((s) => boxesOverlap(bodyBox(p.pos, bodyOf(p)), s))) return;
    p.pos = { ...p.pos, y: p.pos.y + 0.05 };
  }
}

/** After a turn: if a wall's turned into you, out you come, toward the room's middle. */
export function unstick(sim: Sim, r: RoomState): void {
  const p = sim.player;
  const c = r.spec.centre;
  for (let i = 0; i < 60; i++) {
    const box = bodyBox(p.pos, bodyOf(p));
    if (!sim.solids.some((s) => boxesOverlap(box, s))) return;
    const mid = { x: c.x, y: c.y - 0.85, z: c.z };
    const dx = mid.x - p.pos.x, dy = mid.y - p.pos.y, dz = mid.z - p.pos.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    p.pos = { x: p.pos.x + (dx / d) * 0.1, y: p.pos.y + (dy / d) * 0.1, z: p.pos.z + (dz / d) * 0.1 };
  }
}

/** A shot found a switch: its room turns. */
export function hitSwitch(sim: Sim, i: number, at: Vec3): void {
  const s = switchList(sim)[i];
  if (!s || !sim.turnable(s.room)) return;
  sim.emit({ type: 'switchHit', at });
  sim.turnRoom(s.room, { axis: s.sw.spec.axis, dir: s.sw.spec.dir }, true);
}
