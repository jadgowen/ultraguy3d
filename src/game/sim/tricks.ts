// Tricks of the eye: what's only so from where you're stood, toys as big as they look, and the made places behind it all.
import type { Sim } from '../sim';
import { type Boss } from '../boss';
import { ghosted } from '../clipdash';
import { CULL, burstPicture, pictureAt } from '../cull';
import { COSMOS, createCosmos, stepCosmos } from '../cosmos';
import { PANEL } from '../panels';
import { type Vec3, bodyBox, boxesOverlap, rayVsBox } from '../collision';
import { bodyOf, lookDir } from '../player';
import { SPLINE } from '../spline';
import { GAZE, VANTAGE_VIEW, crossLoop, gazeWants, lookingAlong, onPad } from '../vantage';
import { dashPenrose, penroseCentre, takePenrose } from '../penrose';
import {
  FOLD, MODEL, type Toy, climbStair, createModel, createToy, grabToy, holdToy, onMark, stepFold, stepGlass, stepModel, stepToy, toyAt,
  toyMid, watching,
} from '../illusion';

/** VANTAGE's world: lining bridges up from their pads; loop halls. */
export function stepVantage(sim: Sim, before: Vec3, dt: number): void {
  const p = sim.player;
  const look = lookDir(p.yaw, p.pitch);
  (sim.level.vantages ?? []).forEach((v, i) => {
    const t = sim.vantageT[i];
    if (t >= 0) {
      if (t < 1) sim.vantageT[i] = Math.min(1, t + dt / (v.quick?.settle ?? VANTAGE_VIEW.settle));
      return;
    }
    const on = onPad(v, p.pos);
    if (on && sim.onVantage !== i && !v.quick) sim.emit({ type: 'vantagePad', index: i });
    if (on) sim.onVantage = i;
    else if (sim.onVantage === i) sim.onVantage = -1;
    if (!sim.cinema && lookingAlong(v, p.pos, look)) {
      sim.vantageT[i] = 0;
      sim.restoreGroup(v.group);
      if (v.opens) sim.cullGroup(v.opens);
      const m = v.bridge[Math.floor(v.bridge.length / 2)];
      sim.emit({ type: 'vantageAligned', index: i, at: { x: (m.min.x + m.max.x) / 2, y: m.max.y, z: (m.min.z + m.max.z) / 2 } });
    }
  });
  // Watched and shy stones
  const eye = sim.eye();
  for (const [id, t] of sim.tileOut) if (t <= dt) sim.tileOut.delete(id); else sim.tileOut.set(id, t - dt);
  (sim.level.gazes ?? []).forEach((g, gi) => {
    // (a court in tiles is only in tiles in its act)
    if (g.act && !sim.tiled) {
      g.stones.forEach((_, i) => { sim.gazeOn[gi][i] = false; sim.cullGroup(`${g.group}${i}`, 'hidden'); });
      return;
    }
    g.stones.forEach((b, i) => {
      const out = sim.tileOut.has(`${g.group}${i}`);
      const want = sim.cinema ? sim.gazeOn[gi][i] : !out && gazeWants(g, b, eye, look);
      if (out) sim.gazeWrong[gi][i] = GAZE.linger;
      const on = sim.gazeOn[gi][i];
      if (want === on) {
        sim.gazeWrong[gi][i] = 0;
        return;
      }
      const id = `${g.group}${i}`;
      if (want) {
        // Back at once (but not into you)
        if (boxesOverlap(bodyBox(p.pos, bodyOf(p)), b)) return;
        sim.gazeOn[gi][i] = true;
        sim.gazeWrong[gi][i] = 0;
        sim.restoreGroup(id);
        sim.emit({ type: 'gazeStone', on: true, shy: g.shy, at: { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } });
      } else if ((sim.gazeWrong[gi][i] += dt) >= GAZE.linger) {
        sim.gazeOn[gi][i] = false;
        sim.gazeWrong[gi][i] = 0;
        sim.cullGroup(id, 'hidden');
        sim.emit({ type: 'gazeStone', on: false, shy: g.shy, at: { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } });
      }
    });
  });
  updateIllusion(sim, dt, eye, look);
  (sim.level.loops ?? []).forEach((l, i) => {
    if (sim.loopsPassed.has(i)) return;
    const r = crossLoop(l, before, p.pos, p.yaw);
    if (r === 'through') {
      sim.loopsPassed.add(i);
      if (l.door) sim.cullGroup(l.door);
      sim.emit({ type: 'loopThrough', index: i });
    } else if (r === 'looped') {
      // Back to its start: the same hall, so you can't tell
      p.pos[l.axis] -= l.dir * l.back;
      sim.fallTop = Math.max(sim.fallTop, p.pos.y);
      sim.emit({ type: 'looped', n: ++sim.loopCount });
    }
  });
}

export function startCosmos(sim: Sim): void {
  const q = sim.level.cosmos;
  if (!q) return;
  sim.cosmos = createCosmos(q);
  sim.cosmosRoad = new Map(sim.level.blocks.filter((b) => b.group?.startsWith(q.frame.tiles)).map((b) => [b.group!, { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 }]));
  sim.cullAct = 1;
  sim.cullIn = false;
  for (const d of q.deletes) for (const g of d.come) sim.cullGroup(g, 'hidden');
}

export function updateCosmos(sim: Sim, dt: number): void {
  const c = sim.cosmos, p = sim.player;
  if (!c || sim.dying > 0 || (sim.boss && sim.boss.mode !== 'dormant')) return;
  const was = c.light, at = { ...p.pos };
  const o = stepCosmos(c, dt, {
    feet: p.pos, chest: sim.chest(), tall: bodyOf(p).hi.y, ghost: ghosted(sim.clipDash), safe: sim.invuln > 0,
    road: [...sim.cosmosRoad].map(([group, q]) => ({ group, at: q })), sees: (from) => sim.sight(from, sim.chest()).clear,
  });
  for (const g of o.gone) sim.cullGroup(g);
  for (const g of o.come) { sim.restoreGroup(g); sim.emit({ type: 'cosmos', what: 'span', at }); }
  if (o.changed) sim.updateSolids();
  if (o.thrown) sim.emit({ type: 'cosmos', what: 'panel', at: o.thrown.axis === 'x' ? { x: o.thrown.at, y: at.y, z: at.z } : { x: at.x, y: at.y, z: o.thrown.at } });
  if (o.by) sim.emit({ type: 'cosmos', what: 'by', at });
  if (o.rolling) sim.emit({ type: 'cosmos', what: 'rolling', at });
  if (o.arrived) sim.emit({ type: 'cosmos', what: 'arrived', at });
  if (o.shutter) sim.emit({ type: 'cosmos', what: o.shutter, at: { ...c.spec.shutter.eye } });
  if (o.hit) {
    sim.emit({ type: 'cosmos', what: 'hit', at });
    sim.hurt(PANEL.damage, null);
  }
  if (o.burnt) {
    sim.emit({ type: 'cosmos', what: 'burnt', at });
    sim.hurt(COSMOS.shutter.damage, c.spec.shutter.eye);
  }
  if (c.light !== was) {
    sim.retune();
    sim.emit({ type: 'cosmos', what: c.light ? 'light' : 'heavy', at });
  }
}

/** You've hit one of CULL's pictures of itself: it goes off. */
export function hitPicture(sim: Sim, at: Vec3): boolean {
  const b = sim.boss, q = b?.cull ? pictureAt(b, at) : null;
  if (!b || !q) return false;
  sim.enemyShots.push(...burstPicture(q, sim.chest()));
  sim.updateSolids();
  sim.emit({ type: 'cull', what: 'wrong', at: { x: q.at.x, y: q.at.y + CULL.centreY, z: q.at.z } });
  return true;
}

export function startVantage(sim: Sim): void {
  const level = sim.level, q = level.illusions;
  sim.vantageT = (level.vantages ?? []).map(() => -1);
  for (const v of level.vantages ?? []) sim.cullGroup(v.group, 'hidden');
  sim.gazeOn = (level.gazes ?? []).map((g) => g.stones.map(() => g.shy && !g.act));
  sim.gazeWrong = (level.gazes ?? []).map((g) => g.stones.map(() => 0));
  (level.gazes ?? []).forEach((g) => { if (!g.shy || g.act) g.stones.forEach((_, i) => sim.cullGroup(`${g.group}${i}`, 'hidden')); });
  sim.loopsPassed.clear();
  sim.loopCount = 0;
  sim.stairs = 0;
  if (!q) return;
  sim.toys = q.toys.map(createToy);
  sim.marksSet = q.marks.map(() => false);
  for (const m of q.marks) if (m.bridge) sim.cullGroup(m.opens, 'hidden');
  sim.models = q.models.map(createModel);
  sim.posed = q.poses.map(() => false);
  sim.freshRun();
  sim.updateSolids();
}

export function toyRoom(sim: Sim): boolean {
  const r = sim.toys[0].spec.room, p = sim.player.pos;
  return p.x > r.min.x && p.x < r.max.x && p.z > r.min.z && p.z < r.max.z && p.y > r.min.y && p.y < r.max.y;
}

export function standingOn(sim: Sim, t: Toy): boolean {
  const p = sim.player.pos;
  return Math.abs(p.y - t.box.max.y) < 0.1 && p.x > t.box.min.x - 0.35 && p.x < t.box.max.x + 0.35 && p.z > t.box.min.z - 0.35 && p.z < t.box.max.z + 0.35;
}

export function useIllusion(sim: Sim): boolean {
  const what = sim.illusionUse;
  if (!what) return false;
  const eye = sim.eye(), look = lookDir(sim.player.yaw, sim.player.pitch);
  if (what === 'drop') {
    const t = sim.heldToy!;
    if (!t.fits) { sim.emit({ type: 'toy', what: 'nowhere', at: toyMid(t), size: t.size }); return true; }
    t.held = false;
    sim.updateSolids();
    sim.emit({ type: 'toy', what: 'drop', at: toyMid(t), size: t.size });
  } else if (what === 'dash') {
    if (dashPenrose(sim.boss!)) sim.emit({ type: 'whooshed', at: sim.chest() });
  } else if (what === 'pick') {
    takePenrose(sim.boss!);
    sim.emit({ type: 'vantageCue', what: 'taken', at: penroseCentre(sim.boss!) });
  } else {
    const t = toyAt(sim.toys, eye, look, sim.solids)!.toy;
    if (what === 'tooBig') { sim.emit({ type: 'toy', what, at: toyMid(t), size: t.size }); return true; }
    grabToy(t, eye);
    sim.updateSolids();
    sim.emit({ type: 'toy', what: 'grab', at: toyMid(t), size: t.size });
  }
  return true;
}

/** Toys held and falling, marks; mannequins; the endless stair; the glass; the fold. */
export function updateIllusion(sim: Sim, dt: number, eye: Vec3, look: Vec3): void {
  const q = sim.level.illusions;
  if (!q || sim.cinema || sim.dying > 0) return;
  const p = sim.player, you = bodyBox(p.pos, bodyOf(p));
  for (const t of sim.toys) {
    if (t.held) {
      holdToy(t, eye, look, sim.solids, you);
      if (!toyRoom(sim)) { t.held = false; t.box.min.y = t.box.max.y = -999; sim.updateSolids(); } // (it stays in its room)
      else continue;
    }
    const what = stepToy(t, dt, sim.solids, you);
    if (what) sim.emit({ type: 'toy', what, at: toyMid(t), size: t.size });
    q.marks.forEach((m, i) => {
      if (sim.marksSet[i]) return;
      const on = onMark(m, t);
      if (on === 'set') {
        sim.marksSet[i] = true;
        if (m.bridge) sim.restoreGroup(m.opens);
        else sim.cullGroup(m.opens);
        sim.emit({ type: 'toy', what: 'set', at: toyMid(t), size: t.size });
      } else if (on === 'light' && what === 'land') sim.emit({ type: 'toy', what: 'light', at: toyMid(t), size: t.size });
    });
  }
  const marks = q.poses.map((k, i) => ({ ...k, done: sim.posed[i] }));
  for (const m of sim.models) {
    if (m.set || Math.abs(m.pos.z - p.pos.z) > 60 || Math.abs(m.pos.y - p.pos.y) > 8) continue;
    const clear = (a: Vec3, b: Vec3) => {
      const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
      return !sim.solids.some((k) => k !== m.box && (rayVsBox(a, d, k, 1) ?? 2) < 0.97);
    };
    const seen = watching(m, eye, look, clear), was = m.watched;
    const what = stepModel(m, dt, p.pos, seen, marks, sim.solids);
    if (m.awake && seen && !was) sim.emit({ type: 'model', what: 'still', at: { ...m.pos } });
    if (!what) continue;
    if (what === 'touch') sim.hurt(MODEL.damage, m.pos);
    sim.emit({ type: 'model', what, at: { ...m.pos } });
    if (what === 'set') {
      const i = q.poses.findIndex((k, n) => !sim.posed[n] && k.at.x === m.pos.x && k.at.z === m.pos.z);
      sim.posed[i] = marks[i].done = true;
      const gate = q.poses[i].gate;
      if (q.poses.every((k, n) => k.gate !== gate || sim.posed[n])) {
        sim.cullGroup(gate);
        sim.emit({ type: 'model', what: 'gate', at: { ...m.pos } });
      }
    }
  }
  const up = climbStair(q.stair, p.pos);
  if (up) {
    p.pos.y += up.by;
    sim.fallTop = p.pos.y;
    sim.emit({ type: 'stair', n: up.out ? 0 : ++sim.stairs, out: up.out });
  }
  const g = sim.glass;
  if (g && Math.abs(p.pos.y - g.pos.y) < 40) {
    const was = g.on;
    for (const c of stepGlass(g, dt, p.pos, eye, look)) {
      const b = g.spec.stones[c.i], id = `${g.spec.group}${c.i}`;
      if (c.on) sim.restoreGroup(id);
      else sim.cullGroup(id, 'hidden');
      sim.emit({ type: 'glass', what: c.on ? 'on' : 'off', at: { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } });
    }
    if (g.on && !was) sim.emit({ type: 'glass', what: 'start', at: { ...g.pos } });
  }
  const f = sim.fold;
  if (f && (f.on || p.pos.z < q.fold.area.max.z)) {
    const end = f.gone >= f.spec.pieces.length;
    const o = stepFold(f, dt, p.pos);
    if (o.started) sim.emit({ type: 'fold', what: 'start', at: { ...p.pos } });
    for (const i of o.folded) {
      const b = f.spec.pieces[i];
      sim.cullGroup(`${f.spec.group}${i}`, 'hidden');
      sim.emit({ type: 'fold', what: 'piece', at: { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } });
    }
    for (const at of o.aimed) sim.emit({ type: 'fold', what: 'aim', at });
    for (const at of o.fell) sim.emit({ type: 'fold', what: 'fell', at });
    if (o.hit) { sim.hurt(FOLD.strike.damage, null); sim.emit({ type: 'fold', what: 'hit', at: o.hit }); }
    if (!end && f.gone >= f.spec.pieces.length) sim.emit({ type: 'fold', what: 'end', at: { ...p.pos } });
  }
}

/** In SPLINE's roundhouse (the spurs start from its open end). */
export function inYard(sim: Sim, b: Boss): boolean {
  const p = sim.player.pos, z = p.z - (b.pos.z + SPLINE.spur);
  return Math.abs(p.x - b.pos.x) < 22 && z > -1 && z < 22 && sim.player.grounded;
}

/** In VANTAGE's court. */
export function inCourt(sim: Sim, b: Boss): boolean {
  const p = sim.player.pos;
  return Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < 24 && Math.abs(p.y - b.pos.y) < 4;
}

/** In SCALE's plaza (where it waits). */
export function inPlaza(sim: Sim, b: Boss): boolean {
  const s = b.scale!, p = sim.player.pos;
  return p.x > s.min.x + 2 && p.x < s.max.x - 2 && p.z > s.min.z + 2 && p.z < s.max.z - 2;
}
