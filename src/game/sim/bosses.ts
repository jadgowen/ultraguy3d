// The boss, a step at a time: what it does this step, and what of it can be shot.
import type { Sim } from '../sim';
import { VERTEX, waveHits } from '../vertex';
import { hitPart } from '../champion';
import {
  EDGE, bitHits, breakerReady, edgeCentre as edgeCentreOf, hitBit, islandOf, lineHits, lungeHits, ringCatches, slamHits, slashHits,
  throwBreaker, waveCatches,
} from '../edge';
import { FACE } from '../face';
import { RAY, popReflection } from '../ray';
import { WATCH, hitWatcher, turnMirror, watcherEye } from '../watch';
import { BOSS_DEFS, type Boss, VOLT, bossCentre, bossDef, bossTouches, boltHits, startIntro, stepBoss } from '../boss';
import { FOG, handSolid, hitHand, lightLantern, popShape } from '../fog';
import { GLOW, lightLamp, popLure } from '../glow';
import { EX, type ExState, createEx, exTempo, hitSeeker, stepEx } from '../ex';
import { NORMAL, breakLock, locksLeft } from '../normal';
import { ghosted } from '../clipdash';
import { handleLive, onIsland, shoveClip } from '../clip';
import { SHEET, shoveSheet } from '../sheets';
import { webPoints } from '../web';
import { CULL } from '../cull';
import { PANEL } from '../panels';
import { inVoid } from '../cullArena';
import { type Box, type Vec3, bodyBox, moveAndCollide } from '../collision';
import { WARP_IN, createEnemy } from '../enemies';
import { FULL, INSIDE, isEdge } from '../cullFull';
import { placedPickup } from '../pickups';
import { DEEP } from '../deep';
import { BOLTS } from '../upgrades';
import { SLIDE_BODY, bodyOf, lookDir } from '../player';
import { OVERDRIVE } from '../overdrive';
import { DEPTH, depthAct, depthDive, depthTop, eyeAt, hatchOpen, markHits, ringHits } from '../depth';
import { GRIND, nearestOnRail } from '../grind';
import { SPLINE, grindNodes, handleAt, handleUp, hitKnot, hitSplineHandle, knotAt, splineHurt, splineStrikes } from '../spline';
import { PENROSE, inMagma, penroseCentre, penroseEye, penroseMarkHits, strikeRadius } from '../penrose';
import { AXES, SCALE, handlePos, handleRadius, handlesLeft, hitHandle, scaleRingHits, scaleHandleUp, treadScale } from '../scale';
import { EXPRESS, SHRINK, STRETCH, expressEngine, expressLive, hitExpress, hitStretch, stretchHandle, stretchLive } from '../proportion';
import { COVER } from './numbers';
import { chipAround, clipDoes, dropHealth, throwUp, watcherDown } from './weather';
import { growBack, hammerLands, resize } from './town';
import { closeArena, inSquare, onRoof, victory } from './story';
import { inCourt, inPlaza, inYard } from './tricks';
import { normalDoes } from './rooms';
import { depthLight, depthStruck } from './works';

/**
 * Things of the boss's you can shoot that aren't the boss: FACE's pods (one shot pops one), FOG's
 * lanterns (a shot lights one). Always the same list, in the same order, for a step (hittables() indexes it).
 */
export function bossExtras(sim: Sim): { pos: Vec3; radius: number; alive: boolean; key: unknown; hit: (dmg: number) => boolean }[] {
  const b = sim.boss;
  const out: { pos: Vec3; radius: number; alive: boolean; key: unknown; hit: (dmg: number) => boolean }[] = [];
  // The wire's points
  if (sim.web) for (const q of webPoints(sim.web)) out.push({ pos: q.pos, radius: q.radius, alive: q.alive, key: q.key, hit: () => {
    const what = q.hit();
    if (what) sim.emit({ type: 'web', what, at: { ...q.pos } });
    return !!what;
  } });
  // A champion's parts: the soft one, open or not; its armour
  const ch = sim.champ;
  if (ch) for (const q of ch.parts) out.push({ pos: q.pos, radius: q.radius, alive: ch.state === 'on' && q.alive, key: q, hit: (dmg) => {
    const at = { ...q.pos }, r = hitPart(ch, q, dmg);
    if (r === 'glanced') { sim.emit({ type: 'guarded', at }); return false; }
    sim.emit({ type: 'enemyHit', at, dmg, key: q });
    if (r !== 'down') return false;
    sim.enemyShots = [];
    sim.updateSolids();
    sim.emit({ type: 'champ', what: 'dead', kind: ch.spec.kind, at: { ...ch.pos } });
    return true;
  } });
  // The town's own handles, the express's engine, and the one that grows you back
  for (const s of sim.stretches) out.push({ pos: stretchHandle(s), radius: STRETCH.radius, alive: stretchLive(s), key: s, hit: (dmg) => {
    const at = stretchHandle(s), what = hitStretch(s, dmg);
    sim.emit({ type: 'stretch', what: what ?? 'hit', kind: s.spec.kind, axis: s.spec.axis, at });
    return !!what;
  } });
  if (sim.express) {
    const x = sim.express;
    out.push({ pos: expressEngine(x), radius: 2.5, alive: expressLive(x), key: x, hit: (dmg) => {
      const at = expressEngine(x);
      if (!hitExpress(x, dmg)) { sim.emit({ type: 'enemyHit', at, dmg, key: x }); return false; }
      for (const e of sim.enemies) if (e.alive && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < EXPRESS.blast) sim.hitEnemy(e, EXPRESS.blastDamage, { ...e.pos });
      chipAround(sim, at, EXPRESS.blast * 0.7, 30);
      sim.emit({ type: 'express', what: 'wreck', at });
      return true;
    } });
  }
  const grow = sim.level.proportion?.shrink;
  if (grow) out.push({ pos: grow.handle, radius: SHRINK.radius, alive: sim.small && !sim.resizing, key: 'grow', hit: (dmg) => {
    sim.growLeft -= dmg;
    sim.emit({ type: 'growHandle', at: grow.handle });
    if (sim.growLeft > 0) return false;
    growBack(sim);
    return true;
  } });
  // SCALE's handles, while it's big: break one and it shrinks
  const sc = b?.scale;
  if (sc && b) {
    for (const a of AXES) {
      out.push({ pos: handlePos(b, a), radius: handleRadius(b), alive: scaleHandleUp(b, a) && !sim.cinema, key: `handle-${a}`, hit: (dmg) => {
        const at = handlePos(b, a);
        if (hitHandle(b, a, dmg)) {
          sim.emit({ type: 'handleBroke', at, axis: a, left: handlesLeft(b) });
          if (sc.act === 1) sim.emit({ type: 'scaleShrink', at: bossCentre(b), left: handlesLeft(b) });
          return true;
        }
        sim.emit({ type: 'handleHit', at, axis: a });
        return false;
      } });
    }
  }
  // SPLINE's handles, and the knots it ties
  if (b?.spline) {
    const sp = b.spline;
    for (const i of [0, 1] as const) {
      const at = handleAt(sp, i);
      out.push({ pos: at, radius: SPLINE.handle.radius, alive: handleUp(b, i), key: `spline-handle-${i}`, hit: (dmg) => {
        const off = hitSplineHandle(b, i, dmg);
        sim.chargeUltra(dmg * OVERDRIVE.perDamage);
        sim.emit({ type: 'splineShot', what: 'handle', at, off });
        return off;
      } });
    }
    for (const k of sp.hazards) if (k.kind === 'knot') {
      const at = knotAt(sp, k);
      out.push({ pos: at, radius: SPLINE.knot.half, alive: k.hp > 0 && k.t > SPLINE.grow, key: k, hit: (dmg) => {
        const off = hitKnot(sp, k, dmg);
        sim.emit({ type: 'splineShot', what: 'knot', at, off });
        return off;
      } });
    }
  }
  // CLIP's sheets, by their handles: the stage's, and in the fight, its own
  for (const q of sim.sheets) if (q.spec.push) out.push({ pos: q.handle, radius: SHEET.handle, alive: q.on && Math.hypot(q.handle.x - sim.player.pos.x, q.handle.z - sim.player.pos.z) < 40, key: q, hit: (damage) => {
    shoveSheet(q, damage);
    sim.emit({ type: 'sheet', what: 'shove', at: { ...q.handle } });
    return false;
  } });
  if (b?.clip) for (const i of [0, 1] as const) {
    const q = b.clip.sheets[i];
    out.push({ pos: q.handle, radius: SHEET.handle, alive: handleLive(b, i), key: q, hit: (damage) => {
      if (!shoveClip(b, i, damage)) return false;
      sim.chargeUltra(damage * OVERDRIVE.perDamage * 0.5);
      sim.emit({ type: 'sheet', what: 'shove', at: { ...q.handle } });
      return false;
    } });
  }
  // The plumb's locks, up on NORMAL's balconies
  if (b?.normal) for (const l of b.normal.locks) {
    out.push({ pos: l.pos, radius: NORMAL.lock.radius, alive: b.normal.act === 3 && b.mode !== 'phase' && b.mode !== 'dying' && l.hp > 0, key: l, hit: (damage) => {
      const r = breakLock(b, l, damage, sim.chest());
      sim.emit({ type: 'normal', what: r === 'gone' ? 'lock' : r === 'hit' ? 'lockHit' : 'lockShut', at: { ...l.pos }, left: locksLeft(b) });
      return r === 'gone';
    } });
  }
  const ed = b?.edge;
  if (ed && b && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead') {
    // The breakers on the pylons (once he's cut them open), and his bits in the air
    if (ed.split) ed.pylons.forEach((k, i) => out.push({ pos: k.breaker, radius: EDGE.breaker.radius, alive: k.state === 'live' || k.state === 'spent', key: k, hit: () => {
      if (!breakerReady(ed, i)) sim.emit({ type: 'breakerDead', pylon: i, at: { ...k.breaker } });
      else throwBreaker(b, i);
      return false;
    } }));
    for (const k of ed.bits) out.push({ pos: k.pos, radius: EDGE.bits.radius, alive: k.state === 'aim' || k.state === 'fly' || k.state === 'stuck', key: k, hit: (damage) => {
      if (!hitBit(k, damage)) return false;
      sim.emit({ type: 'bitBroke', at: { ...k.pos } });
      if (k.drop) dropHealth(sim, { x: k.pos.x, y: Math.max(k.pos.y, b.edge!.floorY + 0.6), z: k.pos.z });
      return true;
    } });
  }
  // RAY's tower: watchers, fuses, mirrors to turn; and in the dark, its reflections
  const w = sim.watching;
  if (w && (!b || b.mode === 'dormant')) {
    for (const k of w.watchers) out.push({ pos: { x: k.pos.x, y: k.pos.y + 1.1, z: k.pos.z }, radius: WATCH.watcher.radius, alive: k.alive, key: k, hit: (damage) => {
      const r = hitWatcher(k, damage, sim.player.pos), at = watcherEye(k);
      if (r === 'glanced') sim.emit({ type: 'guarded', at, shield: true });
      else if (r === 'hit') sim.emit({ type: 'enemyHit', at, dmg: damage, key: k });
      else watcherDown(sim, at, false);
      return r === 'broke';
    } });
    w.spec.fuses.forEach((at, i) => out.push({ pos: at, radius: WATCH.fuse.radius, alive: w.fuses[i] <= 0, key: at, hit: () => {
      w.fuses[i] = WATCH.fuse.out;
      sim.emit({ type: 'fuseOut', at: { ...at }, fuse: i });
      return true;
    } }));
    (w.spec.beam?.mirrors ?? []).forEach((m, i) => out.push({ pos: m.at, radius: WATCH.beam.mirror, alive: !w.beam!.open, key: m, hit: () => {
      if (turnMirror(w, i)) sim.emit({ type: 'mirrorTurned', at: { ...m.at }, i });
      return false;
    } }));
  }
  for (const k of b?.ray?.copies ?? []) out.push({ pos: k.pos, radius: RAY.radius, alive: k.alive && b!.mode === 'hunt', key: k, hit: () => {
    if (!popReflection(k)) return false;
    sim.emit({ type: 'ray', what: 'pop', at: { ...k.pos } });
    return true;
  } });
  for (const pod of b?.face?.pods ?? []) out.push({ pos: pod.pos, radius: pod.anchor ? FACE.anchorRadius : FACE.pods.radius, alive: pod.alive, key: pod, hit: () => sim.hitPod(pod) });
  // LURE: all scales. Shots ring off it
  const lure = sim.deep?.lure;
  if (lure && (!b || b.mode === 'dormant')) out.push({ pos: lure.pos, radius: DEEP.lure.radius * 0.85, alive: lure.mode !== 'sleep', key: lure, hit: () => {
    sim.emit({ type: 'shotWall', at: { ...lure.pos } });
    return false;
  } });
  // FOG's marsh: its lanterns, its lures, the bell
  const g = sim.glow;
  if (g && (!b || b.mode === 'dormant')) {
    for (const l of g.lamps) out.push({ pos: l.at, radius: GLOW.hit, alive: !l.lit || l.left < GLOW.fade + 3, key: l, hit: () => {
      if (lightLamp(l)) sim.emit({ type: 'glow', what: 'lit', at: { ...l.at } });
      return false;
    } });
    g.spec.lures.forEach((at, i) => out.push({ pos: at, radius: GLOW.lure.radius, alive: g.lures[i].back <= 0, key: at, hit: () => {
      if (popLure(g, i)) sim.emit({ type: 'glow', what: 'pop', at: { ...at } });
      return true;
    } }));
    if (g.spec.bell) out.push({ pos: g.spec.bell, radius: 1.3, alive: true, key: g.spec.bell, hit: () => {
      if (g.rung < 0 && sim.midOver) {
        g.rung = 0;
        sim.emit({ type: 'glow', what: 'bell', at: { ...g.spec.bell! } });
        sim.cullGroup('bellgate', 'broken', { ...g.spec.bell! });
      }
      return false;
    } });
  }
  // EX: what's drifting at you
  for (const m of sim.ex?.marks ?? []) if (m.kind === 'seeker') out.push({ pos: m.pos, radius: EX.seeker.radius + 0.2, alive: m.t >= 0 && m.t < m.life, key: m.key, hit: (dmg) => {
    if (!hitSeeker(m, dmg)) return false;
    sim.emit({ type: 'ex', what: 'popped', at: { ...m.pos } });
    return true;
  } });
  const f = b?.fog;
  if (f && b) {
    for (const i of [0, 1] as const) out.push({ pos: f.hands[i].pos, radius: FOG.hand.radius, alive: handSolid(b, i), key: f.hands[i], hit: (dmg) => {
      const broke = hitHand(b, i, dmg);
      sim.chargeUltra(dmg * OVERDRIVE.perDamage);
      sim.emit({ type: 'bossHit', at: { ...f.hands[i].pos }, weak: broke, dmg });
      if (broke) sim.emit({ type: 'fog', what: 'handBroke', at: { ...f.hands[i].pos } });
      return broke;
    } });
    for (const k of f.shapes) out.push({ pos: { x: k.pos.x, y: k.pos.y + FOG.centreY, z: k.pos.z }, radius: FOG.white.radius, alive: k.alive, key: k, hit: () => {
      if (popShape(k)) sim.emit({ type: 'fog', what: 'shapePop', at: { x: k.pos.x, y: k.pos.y + FOG.centreY, z: k.pos.z } });
      return true;
    } });
  }
  // (Before the fight they're just lanterns: no lighting them till it's woken)
  if (f && b.mode !== 'dormant' && b.mode !== 'dying' && b.mode !== 'dead') {
    f.lanterns.forEach((l, i) => out.push({ pos: l.pos, radius: FOG.lantern.radius, alive: !l.lit && !sim.cinema, key: l, hit: () => {
      if (!lightLantern(f, i)) return false;
      sim.emit({ type: 'lanternLit', at: { ...l.pos }, lit: f.lanterns.filter((q) => q.lit).length });
      return false;
    } }));
  }
  return out;
}

/** EX: what CULL's drawn on top of its fight (src/game/ex.ts). */
function exDoes(sim: Sim, ex: ExState, b: Boss, dt: number): void {
  const p = sim.player;
  const o = stepEx(ex, dt, {
    feet: p.pos, chest: sim.chest(), vel: p.vel, yaw: p.yaw, grounded: p.grounded, eye: sim.eye(), look: lookDir(p.yaw, p.pitch), rng: sim.rng,
    safe: sim.invuln > 0 || sim.dying > 0 || ghosted(sim.clipDash),
    floor: (x, z, y) => { const f = sim.floorAt(x, z, y + 1.2); return f !== null && Math.abs(f - y) < 1.3 ? f : null; },
    aloft: sim.plunging || sim.tiled || !!sim.grind || !!sim.carry || b.clip?.act === 4 || b.cull?.full?.stage === 'inside',
  }, BOSS_DEFS[b.kind].hp);
  if (o.call) sim.emit({ type: 'exCall', ...o.call });
  for (const e of o.events) sim.emit({ type: 'ex', what: e.what, at: { ...e.at } });
  if (o.hurt) sim.hurt(o.hurt.damage, o.hurt.from);
}

/** One step of its fight. True when that's the end of it (you've won: nothing else happens this step). */
export function bossStep(sim: Sim, b: Boss, p: Sim['player'], dt: number, solids: readonly Box[]): boolean {
  const nr = b.normal?.room;
  const inArena = !!nr && Math.abs(p.pos.x - nr.centre.x) < nr.half - 1.5 && Math.abs(p.pos.z - nr.centre.z) < nr.half - 1.5 && Math.abs(p.pos.y + 1 - nr.centre.y) < nr.half;
  if (b.mode === 'dormant' && (sim.doors.some((d) => d.state === 'locked') || (b.edge && inSquare(sim, b)) || ((b.ray || b.fog) && onRoof(sim, b)) || inArena || (b.clip && onIsland(b, p.pos)) || (b.scale && inPlaza(sim, b)) || (b.penrose && inCourt(sim, b)) || (b.spline && inYard(sim, b)) || (b.cull && sim.arena && inVoid(p.pos)))) {
    startIntro(b);
    if (b.cull) b.cull.cinematic = !!sim.arena && !sim.arena.broken; // the first time: CULL culls its hall
    if (b.vertex) {
      b.vertex.cinematic = !sim.vertexSeen; // the first time: it drops in through the roof
      sim.vertexSeen = true;
    }
    if (b.fog) {
      b.fog.cinematic = !sim.fogSeen; // the first time: it comes across the pond at you, snuffing the lanterns
      sim.fogSeen = true;
    }
    if (b.mesh) {
      b.mesh.cinematic = !sim.meshSeen; // the first time: the floor gets up
      sim.meshSeen = true;
      if (b.mesh.cinematic) {
        // In off the threshold, facing it (the camera's on you to start)
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
        p.pos = { x: b.pos.x + (dx / l) * 14, y: b.mesh.floorY + 0.4, z: b.pos.z + (dz / l) * 14 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = Math.atan2(dx / l, dz / l);
      }
    }
    if (b.depth) {
      b.depth.cinematic = !sim.depthSeen; // the first time: it stacks itself up out of the floor
      sim.depthSeen = true;
      if (b.depth.cinematic) {
        // In from the door, facing it
        p.pos = { x: b.pos.x + 3, y: b.depth.floorY, z: b.pos.z + 11 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = Math.atan2(3, 11);
      }
    }
    if (b.ray) {
      b.ray.cinematic = !sim.raySeen; // the first time: it comes up over the edge, opens, and finds you
      sim.raySeen = true;
      if (b.ray.cinematic) {
        // Out on its floor, facing the middle of it
        p.pos = { x: b.spawn.x, y: b.spawn.y, z: b.spawn.z + 10 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = 0;
      }
    }
    if (b.edge) {
      b.edge.cinematic = !sim.edgeSeen; // the first time: he's up on a roof over the square
      sim.edgeSeen = true;
      if (b.edge.cinematic) {
        // In from the avenue, looking up at him
        const e = b.edge;
        p.pos = sim.level.boss?.stand ? { ...sim.level.boss.stand } : { x: (e.min.x + e.max.x) / 2, y: e.floorY, z: e.max.z - 2 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = 0;
      }
    }
    if (b.normal) {
      b.normal.cinematic = !sim.normalSeen; // the first time: its room lights up, its rings lock the wells
      sim.normalSeen = true;
      if (b.normal.cinematic) {
        // In from the door, facing it
        const c = b.normal.room.centre;
        p.pos = { x: c.x, y: c.y - b.normal.room.half, z: c.z + 9 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = 0;
      }
    }
    if (b.clip) {
      b.clip.cinematic = !sim.clipSeen; // the first time: it renders in, copies itself, snaps back
      sim.clipSeen = true;
      if (b.clip.cinematic) {
        // A few steps onto the island from the landing (the way in), facing its middle
        const h = b.clip.home;
        p.pos = { x: h.x, y: b.clip.floorY, z: h.z + 7 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = 0;
      }
    }
    if (b.face) {
      b.face.cinematic = !sim.faceSeen; // the first time: its hall powers up, its shell builds round it
      sim.faceSeen = true;
      if (b.face.cinematic) {
        // You've walked on in while it talks: down off the landing, facing it (so the fight starts
        // with the camera in the hall, not back in the doorway's water)
        const h = b.face.home;
        const dx = p.pos.x - h.x, dz = p.pos.z - h.z, l = Math.hypot(dx, dz) || 1;
        p.pos = { x: h.x + (dx / l) * 8, y: b.face.floorY, z: h.z + (dz / l) * 8 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = Math.atan2(dx / l, dz / l);
      }
    }
    if (b.spline) {
      b.spline.cinematic = !sim.splineSeen; // the first time: it draws itself in over its yard
      sim.splineSeen = true;
      if (!b.spline.cinematic) b.t = SPLINE.introTime - 0.5;
      else {
        // At the roundhouse's open end, looking out over the city
        p.pos = { x: b.pos.x, y: p.pos.y, z: b.pos.z + SPLINE.spur + 5 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = 0;
        p.pitch = -0.12;
      }
    }
    if (b.penrose) {
      b.penrose.cinematic = !sim.vantageSeen; // the first time: it builds itself, a bar at a time
      sim.vantageSeen = true;
      b.penrose.resume = sim.vantageAct;
      if (!b.penrose.cinematic) b.t = PENROSE.introTime - 0.5;
      else {
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
        p.pitch = 0.45;
      }
    }
    if (b.scale) {
      b.scale.resume = sim.scaleAct;
      b.scale.cinematic = !sim.scaleSeen; // the first time: it grows itself up out of the plaza
      sim.scaleSeen = true;
      if (!b.scale.cinematic) b.t = SCALE.introTime - 0.6; // a retry: straight to it
      else {
        // Stood still over it, looking up at where it's growing
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
        p.pos = { x: b.pos.x + (dx / l) * 14, y: b.scale.floorY + 0.05, z: b.pos.z + (dz / l) * 14 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
        p.pitch = 0.22;
      }
    }
    sim.emit({ type: 'bossIntro', name: bossDef(b).name });
    closeArena(sim, b);
  }
  if (b.normal) {
    b.normal.turning = sim.rooms.some((r) => r.turning && r.spec.id === b.normal!.room.id);
    b.normal.blocks = sim.weights.filter((w) => w.spec.room === b.normal!.room.id && w.state !== 'gone').map((w) => w.pos);
  }
  const wasDying = b.mode === 'dying';
  if (b.spline) b.spline.on = !sim.grind ? null : sim.grind.rail === b.spline.rail ? 'line' : 'lane';
  if (sim.exMode && sim.ex?.boss !== b) {
    sim.ex = createEx(b);
    if (b.spline) b.spline.ex = true;
  }
  const out = stepBoss(b, sim.ex ? dt * exTempo(b, BOSS_DEFS[b.kind].hp) : dt, { feet: p.pos, chest: sim.chest(), rng: sim.rng, sight: (x, y) => sim.sight(x, y), eye: sim.eye(), look: lookDir(p.yaw, p.pitch), riding: !!sim.grind && isEdge(b.cull?.full, sim.grind.rail), body: bodyBox(p.pos, bodyOf(p)), grounded: p.grounded, hollows: sim.enemies.filter((e) => e.alive && e.kind === 'hollow').length, ghost: ghosted(sim.clipDash), safe: sim.invuln > 0 || sim.dying > 0, ...(b.cull && sim.arena ? { spots: sim.arena.tiles.filter((t) => t.state === 'here' && !t.dropped && !t.ringed && t.zap < 0 && !t.slide).map((t) => ({ ...t.at })) } : {}) });
  for (const s of out.shots) {
    sim.enemyShots.push(s);
    sim.emit({ type: 'enemyFire', at: { ...s.pos } });
  }
  if (sim.ex) exDoes(sim, sim.ex, b, dt);
  if (out.marked) sim.emit({ type: 'strikeMarked', at: { ...b.strikes[b.strikes.length - 1].pos } });
  for (const bolt of out.bolts) {
    sim.emit({ type: 'bolt', at: { ...bolt.pos } });
    if (boltHits(bolt, p.pos)) sim.hurt(VOLT.strikeDamage, bolt.pos);
  }
  const sp = out.spline;
  if (sp && b.spline) {
    for (const what of sp.events) sim.emit({ type: 'spline', what, at: { ...b.spline.head } });
    if (sp.gift) sim.pickups.push(placedPickup(sp.gift, true));
    const g = sim.grind, body = g && (g.boost ?? 0) > 0 ? SLIDE_BODY : bodyOf(p);
    if (sim.invuln === 0 && sim.dying === 0 && splineStrikes(b, p.pos, body.lo.y, body.hi.y)) {
      sim.hurt(SPLINE.hitDamage, null);
      if (g) g.speed = g.min ?? GRIND.min;
      sim.emit({ type: 'railCrash', at: { ...p.pos } });
    }
    // Jumping a lash on its line: the nodes you pass in the air count too
    if (!g && b.spline.rail && b.spline.line?.ridden) {
      const n = nearestOnRail(b.spline.rail, p.pos);
      if (n.flat < 2 && p.pos.y - n.pos.y > -0.5 && p.pos.y - n.pos.y < 4) for (const k of grindNodes(b, n.s, n.s)) {
        splineHurt(b);
        sim.emit({ type: 'nodeBroken', at: { ...k.pos }, left: b.spline.nodes.filter((q) => q.alive).length });
        sim.emit({ type: 'bossHit', at: { ...k.pos }, weak: true });
      }
    }
  }
  const po = out.penrose, look0 = lookDir(p.yaw, 0);
  if (po && b.penrose) {
    if (po.wholeNow !== null) sim.emit({ type: 'vantageWhole', whole: po.wholeNow });
    if (po.turned) sim.emit({ type: 'vantageTurned', at: penroseEye(b) });
    if (po.marked) sim.emit({ type: 'strikeMarked', at: po.marked });
    for (const at of po.melted) {
      if (b.penrose.act !== 3) { sim.emit({ type: 'magma', at }); continue; }
      // (over its tiles: the watched ones it hits are knocked out for a bit. Not a shy one: you'd never know, since
      // they're never there when you look)
      (sim.level.gazes ?? []).forEach((g) => { if (g.act && !g.shy) g.stones.forEach((k, i) => {
        if (at.x + 1.4 > k.min.x && at.x - 1.4 < k.max.x && at.z + 1.4 > k.min.z && at.z - 1.4 < k.max.z) sim.tileOut.set(`${g.group}${i}`, PENROSE.tiles.out);
      }); });
      sim.emit({ type: 'tileOut', at });
    }
    if (po.cue) {
      sim.vantageAct = b.penrose.act;
      sim.emit({ type: 'vantageCue', what: po.cue.what, at: po.cue.at });
      // (a new act: something to be going on with, on the rim, your side)
      if (po.cue.what === 'floor' || po.cue.what === 'away') {
        const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, k = 24.2 / Math.max(0.5, Math.abs(dx), Math.abs(dz));
        dropHealth(sim, { x: b.pos.x + dx * k, y: b.pos.y + 0.6, z: b.pos.z + dz * k });
      }
    }
    const floorless = sim.tiled;
    if (floorless !== sim.culled.has('courtFloor')) {
      if (floorless) sim.cullGroup('courtFloor', 'hidden');
      else {
        sim.restoreGroup('courtFloor');
        if (p.pos.y < b.pos.y + 0.05 && p.pos.y > b.pos.y - 4) p.pos.y = b.pos.y + 0.05; // (it comes back under you)
      }
    }
    if (po.done) {
      sim.emit({ type: 'vantageCue', what: 'dashed', at: { x: p.pos.x + look0.x * 2, y: b.pos.y + 0.2, z: p.pos.z + look0.z * 2 } });
      sim.hitBoss(99, 'buster', penroseCentre(b));
    }
    for (const m of b.penrose.marks) {
      if (penroseMarkHits(m, p.pos, strikeRadius(b))) {
        m.hit = true;
        sim.hurt(PENROSE.strike.damage, m.pos);
      }
    }
    // Its magma: stand in it and it burns, and throws you up out of it
    sim.magmaWait = Math.max(0, sim.magmaWait - dt);
    const pool = b.penrose.magma.find((k) => inMagma(k, p.pos));
    if (pool && sim.magmaWait === 0 && sim.dying === 0) {
      sim.magmaWait = PENROSE.magma.every;
      sim.hurt(PENROSE.magma.damage, null);
      p.vel.y = Math.max(p.vel.y, PENROSE.magma.hop);
      p.grounded = false;
      sim.emit({ type: 'magmaBurn', at: { ...p.pos } });
    }
  }
  const so = out.scale;
  if (so && b.scale) {
    if (so.slam) sim.emit({ type: 'scaleSlam', at: so.slam });
    if (so.grow) sim.emit({ type: 'scaleGrow', at: bossCentre(b) });
    if (so.dashed) sim.emit({ type: 'scaleDash', at: bossCentre(b) });
    if (so.cue) sim.emit({ type: 'scaleCue', ...so.cue });
    if (so.hit) sim.hurt(so.hit.damage, so.hit.from);
    if (so.hammer) hammerLands(sim, so.hammer);
    if (so.shift) {
      const at = so.shift === 'small' ? sim.level.proportion!.small! : sim.level.proportion!.giant!;
      resize(sim, so.shift, at.at, 0);
    }
    // The last of it, underfoot
    if (treadScale(b, p.pos)) sim.hitBoss(1, 'buster', { ...b.pos });
    for (const w of b.scale.rings) {
      if (scaleRingHits(w, p.pos)) {
        w.hit = true;
        sim.hurt(b.scale.act === 2 ? SCALE.huge.ring.damage : SCALE.slam.damage, w.centre);
      }
    }
  }
  const vo = out.vertex;
  if (vo && b.vertex) {
    if (vo.landed) sim.emit({ type: 'vertexLand', at: vo.landed });
    if (vo.wave) sim.emit({ type: 'vertexWave', at: vo.wave });
    if (vo.opened) sim.emit({ type: 'vertexOpen', at: vo.opened });
    if (vo.aim) sim.emit({ type: 'vertexAim', at: { ...b.pos } });
    if (vo.launched) sim.emit({ type: 'vertexLaunch', at: vo.launched });
    if (vo.rebound) sim.emit({ type: 'vertexRebound', at: vo.rebound });
    if (vo.flare) sim.emit({ type: 'vertexFlare', at: { ...b.pos } });
    if (vo.pinball) sim.emit({ type: 'vertexPinball', at: { ...b.pos } });
    if (vo.camp) sim.emit({ type: 'vertexCamp', at: { ...b.pos } });
    for (const w of b.vertex.waves) {
      if (waveHits(w, p.pos)) {
        w.hit = true;
        sim.hurt(VERTEX.waveDamage, w.centre);
      }
    }
  }
  const fc = out.face;
  if (fc && b.face) {
    const c = bossCentre(b);
    if (fc.pulse) sim.emit({ type: 'facePulse', at: fc.pulse });
    for (const to of fc.launched) sim.emit({ type: 'podLaunch', from: { ...c }, to });
    for (const at of fc.latched) sim.emit({ type: 'podLatched', at });
    if (fc.podAim) sim.emit({ type: 'podAim', at: fc.podAim });
    if (fc.fortify) sim.emit({ type: 'faceFortify', at: c });
    if (fc.burst) sim.emit({ type: 'faceBurst', at: c });
    if (fc.scanAim) sim.emit({ type: 'faceScan', at: c });
    if (fc.scanGo) sim.emit({ type: 'faceSweep', at: c });
    for (const q of fc.cues) sim.emit({ type: 'faceCue', what: q.what, at: q.at });
    if (fc.pressHit) sim.hurt(FACE.mask.damage, { x: p.pos.x, y: p.pos.y, z: b.face.home.z });
    if (fc.scanHit) {
      sim.emit({ type: 'faceScanHit', at: { ...p.pos } });
      sim.hurt(FACE.scanDamage, { x: b.face.home.x, y: p.pos.y, z: b.face.home.z });
    }
  }
  const ro = out.ray;
  if (ro) {
    for (const c of ro.cues) sim.emit({ type: 'ray', what: c.what, at: c.at });
    if (ro.snipe) {
      sim.emit({ type: 'snipe', from: ro.snipe.from, to: ro.snipe.to, hit: ro.snipe.hit });
      if (ro.snipe.group) sim.cullGroup(ro.snipe.group, 'broken', ro.snipe.to);
    }
    for (const h of ro.hurts) {
      sim.hurtBy = h.by;
      sim.hurt(h.amount, h.from);
    }
    if (ro.cues.some((c) => c.what === 'act3')) for (const g of [...sim.culled]) if (g.startsWith(COVER)) sim.restoreGroup(g);
    if (ro.cues.some((c) => c.what === 'sunBack') && b.mode === 'dying') {
      // Its own last look finished it
      sim.enemyShots = [];
      sim.emit({ type: 'bossDefeated', at: { ...b.pos }, name: bossDef(b).name, boss: b.kind });
      if (sim.boltDrops) sim.emit({ type: 'boltsGot', n: BOLTS.boss, at: { ...b.pos } });
    }
  }
  const fo = out.fog;
  if (fo) {
    if (fo.beep) sim.emit({ type: 'pipBeep', at: fo.beep.at, urgent: fo.beep.urgent, dim: fo.beep.dim });
    for (const c of fo.cues) sim.emit({ type: 'fog', what: c.what, at: c.at });
    for (const h of fo.hurts) { sim.hurtBy = h.by; sim.hurt(h.amount, h.from); }
    if (fo.push && sim.dying <= 0) moveAndCollide(p.pos, bodyOf(p), { x: fo.push.x * dt, y: fo.push.y * dt, z: fo.push.z * dt }, solids);
    if (fo.freed) {
      // You've got Pip
      sim.enemyShots = [];
      sim.emit({ type: 'bossDefeated', at: bossCentre(b), name: bossDef(b).name, boss: b.kind });
      if (sim.boltDrops) sim.emit({ type: 'boltsGot', n: BOLTS.boss, at: bossCentre(b) });
    }
  }
  const no = out.normal;
  if (no && b.normal) normalDoes(sim, b, b.normal, no, dt);
  // The Boots, on the floor: walk over them
  if (sim.boots && Math.hypot(p.pos.x - sim.boots.x, p.pos.z - sim.boots.z) < 1.3 && Math.abs(p.pos.y - sim.boots.y) < 2) {
    sim.tools.add('gravityBoots');
    sim.emit({ type: 'bootsGot', at: { ...sim.boots } });
    sim.boots = null;
  }
  const dpo = out.depth;
  if (dpo && b.depth) {
    const top = { x: b.pos.x, y: depthTop(b), z: b.pos.z };
    if (dpo.windup) sim.emit({ type: 'depthWindup', at: top });
    if (dpo.ring) sim.emit({ type: 'depthRing', at: { ...b.pos } });
    if (dpo.marked) sim.emit({ type: 'depthMarked', at: dpo.marked });
    for (const at of dpo.fell) sim.emit({ type: 'depthColumn', at });
    if (dpo.opened) sim.emit({ type: 'depthOpened', at: top, hatch: b.depth.hatch });
    if (dpo.shut) sim.emit({ type: 'depthShut', at: top });
    if (dpo.plate !== null) sim.emit({ type: 'depthPlate', at: { x: b.pos.x, y: b.pos.y + (dpo.plate + 0.5) * ((DEPTH.height - 0.9) / DEPTH.plates), z: b.pos.z }, i: dpo.plate });
    if (dpo.lid) sim.emit({ type: 'depthLid', at: top });
    if (dpo.eye) sim.emit({ type: 'depthEye', at: { x: b.pos.x, y: b.pos.y + DEPTH.centreY, z: b.pos.z } });
    if (dpo.sorted) sim.emit({ type: 'depthSorted', at: dpo.sorted });
    if (dpo.burst) sim.emit({ type: 'depthBurst', at: top });
    if (dpo.shed !== null) sim.emit({ type: 'depthShed', at: { x: b.pos.x, y: b.pos.y + (dpo.shed + 0.5) * ((DEPTH.height - 0.9) / DEPTH.plates), z: b.pos.z }, i: dpo.shed });
    if (dpo.down) {
      sim.emit({ type: 'depthDown', at: { x: b.pos.x, y: b.pos.y, z: b.pos.z } });
      sim.cullGroup('depthTower', 'hidden'); // (nothing left standing there)
    }
    if (dpo.flush) {
      sim.emit({ type: 'depthFlush', at: top });
      sim.clearViewports();
    }
    // Nobody stands on it: up on its top (out of a ceiling viewport), it shrugs you off, back down to the
    // floor where it can get at you
    const onTop =
      b.mode !== 'dead' && b.mode !== 'dying' && b.mode !== 'dormant' && !sim.cinema &&
      Math.abs(p.pos.x - b.pos.x) < DEPTH.half + 0.3 && Math.abs(p.pos.z - b.pos.z) < DEPTH.half + 0.3 && p.pos.y >= depthTop(b) - 0.2;
    if (dpo.aimed) sim.emit({ type: 'depthLight', what: 'aim', at: eyeAt(b) });
    if (dpo.lit) sim.emit({ type: 'depthLight', what: 'lit', at: eyeAt(b) });
    if (b.depth.beam) depthLight(sim, b, dt);
    const dived = onTop && p.grounded ? depthDive(b, sim.landed) : 'shut';
    if (dived === 'hit') {
      // The heaviest thing in here: down through its top, and thrown back out of it
      const a = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
      p.vel = { x: Math.sin(a) * DEPTH.dive.out, y: DEPTH.dive.up, z: Math.cos(a) * DEPTH.dive.out };
      p.grounded = false;
      p.jumping = false;
      sim.landed = 0;
      sim.invuln = Math.max(sim.invuln, 1.6);
      sim.emit({ type: 'depthDived', at: { ...p.pos } });
      depthStruck(sim, b, { ...p.pos });
    } else if (onTop && (p.grounded || (p.vel.y <= 0 && !(depthAct(b) === 3 && hatchOpen(b))))) {
      let dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z;
      if (Math.hypot(dx, dz) < 0.2) dx = 1;
      const d = Math.hypot(dx, dz);
      p.vel.x = (dx / d) * DEPTH.shrug.out;
      p.vel.z = (dz / d) * DEPTH.shrug.out;
      p.vel.y = DEPTH.shrug.up;
      p.grounded = false;
      p.jumping = false;
      sim.emit({ type: 'depthShrug', at: { ...p.pos }, slow: dived === 'slow' });
      if (depthAct(b) !== 3) sim.hurt(DEPTH.contactDamage, null);
    }
    for (const w of b.depth.rings) {
      if (ringHits(w, p.pos)) {
        w.hit = true;
        sim.hurt(DEPTH.ringDamage, w.centre);
      }
    }
    for (const m of b.depth.marks) {
      if (markHits(m, p.pos)) {
        m.hit = true;
        sim.hurt(DEPTH.markDamage, null);
      }
    }
  }
  const mo = out.mesh;
  if (mo && b.mesh) {
    for (const c of mo.cues) sim.emit({ type: 'mesh', what: c.what, at: c.at });
    if (mo.drag && sim.dying <= 0) moveAndCollide(p.pos, bodyOf(p), { x: mo.drag.x * dt, y: 0, z: mo.drag.z * dt }, sim.solids);
    if (mo.hurt && sim.invuln <= 0) sim.hurt(mo.hurt.damage, mo.hurt.from);
    if (mo.hurt?.throw && sim.dying <= 0) throwUp(sim, mo.hurt.throw);
  }
  const uo = out.cull;
  if (uo && b.cull) {
    for (const c of uo.cues) sim.emit({ type: 'cull', what: c.what, at: c.at });
    if (uo.changed) sim.updateSolids();
    if (b.cull.act > sim.cullAct) sim.cullAct = b.cull.act;
    if (uo.panelHit) {
      sim.emit({ type: 'cull', what: 'panelHit', at: { ...p.pos } });
      sim.hurt(PANEL.damage, null);
    }
    if (uo.burnt) sim.hurt(CULL.flashDamage, bossCentre(b));
    if (uo.irisWarn) sim.emit({ type: 'cull', what: 'irisWarn', at: { ...p.pos } });
    if (uo.iris) {
      sim.emit({ type: 'cull', what: 'iris', at: { ...p.pos } });
      sim.hurt(INSIDE.irisDamage, null);
    }
    for (const at of uo.summon) {
      const e = createEnemy({ kind: 'hollow', pos: { ...at } });
      e.spawned = true;
      e.warp = WARP_IN;
      sim.enemies.push(e);
      sim.emit({ type: 'hollowCalled', at: { ...at } });
    }
    if (uo.beat) sim.emit({ type: 'cullBeat', at: bossCentre(b), beat: uo.beat });
    if (uo.risen) sim.emit({ type: 'fullView', at: bossCentre(b) });
    if (uo.framed) sim.emit({ type: 'cullFramed', at: { ...p.pos } });
    if (uo.echo) sim.emit({ type: 'cullEcho', at: { ...b.cull.full!.echo!.ghost }, kind: uo.echo });
    for (const at of uo.strikes) sim.emit({ type: 'echoStrike', at, kind: b.cull.full?.echo?.kind ?? 'depth' });
    if (uo.echoHurt) sim.hurt(uo.echoHurt.damage, uo.echoHurt.at);
    if (uo.captured) {
      sim.emit({ type: 'cullCaptured', at: { ...p.pos } });
      sim.hurt(FULL.captureDamage, bossCentre(b));
    }
  }
  if (out.clip) clipDoes(sim, b, out.clip);
  for (const w of b.normal?.waves ?? []) {
    if (waveHits(w, p.pos)) {
      w.hit = true;
      sim.hurt(NORMAL.waveDamage, w.centre);
    }
  }
  for (const w of b.face?.waves ?? []) {
    if (waveHits(w, p.pos)) {
      w.hit = true;
      sim.hurt(FACE.pulseDamage, w.centre);
    }
  }
  const eo = out.edge;
  if (eo && b.edge) {
    const e = b.edge;
    if (eo.slashStart !== null) sim.emit({ type: 'edgeSlash', at: { ...b.pos }, combo: eo.slashStart, yaw: b.yaw });
    if (eo.slashing && slashHits(b, p.pos)) {
      e.hitDone = true;
      sim.hurt(EDGE.slashDamage, b.pos);
    }
    if (eo.lungeStart) sim.emit({ type: 'edgeLunge', at: eo.lungeStart });
    if (eo.lunge && lungeHits(eo.lunge, p.pos)) {
      e.hitDone = true;
      sim.hurt(EDGE.lungeDamage, b.pos);
    }
    if (eo.waveAt) sim.emit({ type: 'edgeWave', at: eo.waveAt, low: eo.waveLow });
    if (eo.leapAt) sim.emit({ type: 'edgeLeap', at: eo.leapAt });
    if (eo.slamAt) {
      sim.emit({ type: 'edgeSlam', at: eo.slamAt });
      if (slamHits(eo.slamAt, p.pos)) sim.hurt(EDGE.slamDamage, eo.slamAt);
    }
    if (eo.broke) sim.emit({ type: 'edgeBroke', at: edgeCentreOf(b) });
    if (eo.phased) sim.emit({ type: 'edgePhase', at: eo.phased });
    if (eo.feint) sim.emit({ type: 'edgeFeint', at: eo.feint });
    if (eo.dashAt) sim.emit({ type: 'edgeDash', at: eo.dashAt });
    if (eo.counter) sim.emit({ type: 'edgeCounter', at: eo.counter });
    if (eo.riposte) sim.emit({ type: 'edgeRiposte', at: eo.riposte });
    if (eo.read) sim.emit({ type: 'edgeRead', at: eo.read });
    if (eo.gridAt) sim.emit({ type: 'edgeGrid', at: eo.gridAt });
    if (eo.gridCut) sim.emit({ type: 'edgeGridCut', at: { ...b.pos } });
    for (const l of e.lines) {
      if (lineHits(l, p.pos) && p.pos.y < e.floorY + 4) {
        l.hit = true;
        sim.hurt(EDGE.grid.damage, null);
      }
    }
    if (eo.bitsAt) sim.emit({ type: 'edgeBits', at: eo.bitsAt });
    if (eo.bitFly) sim.emit({ type: 'bitFly', at: eo.bitFly });
    for (const k of e.bits) {
      if (bitHits(k, sim.chest())) {
        k.hit = true;
        sim.hurt(EDGE.bits.damage, k.pos);
      }
    }
    if (eo.siphonAt) sim.emit({ type: 'edgeSiphon', at: eo.siphonAt });
    if (eo.downAt) sim.emit({ type: 'edgeDown', at: eo.downAt });
    if (eo.sliced) {
      sim.cullGroup('sqRoof', 'cut');
      sim.emit({ type: 'edgeRoof', at: { ...b.pos } });
    }
    if (eo.split) {
      // Everything round the square, its rim, and the cross through its middle
      for (const g of ['sqRoof', 'sqCity', 'sqRim', 'sqCross']) sim.cullGroup(g, 'cut');
      sim.emit({ type: 'edgeSplit', at: { ...b.pos } });
    }
    if (eo.armed !== null) sim.emit({ type: 'breaker', pylon: eo.armed, at: { ...e.pylons[eo.armed].breaker } });
    if (eo.zapped !== null) {
      // (On the ground there, it goes through you too: be in the air)
      const onYou = islandOf(e, p.pos) === eo.zapped && p.grounded;
      sim.emit({ type: 'islandLive', pylon: eo.zapped, at: { ...e.pylons[eo.zapped].at }, onYou });
      if (onYou) sim.hurt(EDGE.breaker.damage, null);
    }
    if (eo.live !== null) sim.emit({ type: 'pylonLive', pylon: eo.live, at: { ...e.pylons[eo.live].at } });
    if (eo.evaded) sim.emit({ type: 'edgeEvaded', at: eo.evaded });
    if (eo.rebooted) sim.emit({ type: 'edgeReboot', at: eo.rebooted });
    if (eo.shorted) {
      sim.emit({ type: 'edgeShorted', ...eo.shorted, breaker: e.split });
      // Something shaken loose by it: a little health, now and then
      if (++sim.shorts % 2 === 1) dropHealth(sim, { x: eo.shorted.at.x, y: e.floorY + 2, z: eo.shorted.at.z });
      if (b.mode === 'dying') {
        // The current finished him
        sim.enemyShots = [];
        sim.emit({ type: 'bossDefeated', at: eo.shorted.at, name: bossDef(b).name, boss: b.kind });
        if (sim.boltDrops) sim.emit({ type: 'boltsGot', n: BOLTS.boss, at: eo.shorted.at });
      }
    }
    const pb = bodyBox(p.pos, bodyOf(p));
    for (const w of e.waves) {
      if (waveCatches(w, pb)) {
        w.hit = true;
        sim.hurt(EDGE.waveDamage, w.pos);
      }
    }
    for (const r of e.rings) {
      if (ringCatches(r, pb)) {
        r.hit = true;
        sim.hurt(EDGE.ringDamage, r.centre);
      }
    }
  }
  if (!b.scale?.punt && bossTouches(b, bodyBox(p.pos, bodyOf(p)))) sim.hurt(bossDef(b).contactDamage, b.pos); // (not SCALE, knocked flying)
  if (wasDying && b.mode === 'dead') victory(sim);
  if (sim.winning > 0) return true;
  return false;
}
