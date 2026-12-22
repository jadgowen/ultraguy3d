// The machines, a step at a time (each one's mind: src/game/enemies.ts, src/game/kin.ts).
import type { Sim } from '../sim';
import { REACT, ebbPoise, reeling, stepStagger } from '../react';
import { ghosted } from '../clipdash';
import { type Box, bodyBox } from '../collision';
import { DRONE, TURNS, contactDamage, rammed, recoil, stepEnemy, stepEnemyShot, touches } from '../enemies';
import { HATCH, hatchHits } from '../kin';
import { bodyOf, lookDir } from '../player';
import { TOSS } from '../sorter';
import { NOWHERE, RUN } from './numbers';
import { type SimInput } from './events';
import { blowMine, collectorTarget } from './story';
import { dropThrough, flush, sendBack } from './works';
import { fairMark } from './rails';
import { heavyAttacks } from './champs';

/** Every machine about: whose turn it is to shoot, what each does, what touches you; and their shots in the air. */
export function stepMachines(sim: Sim, p: Sim['player'], input: SimInput, all: readonly Box[], dt: number): void {
  const solids = sim.viewports ? flush(all) : all;

  // Enemies
  // Only so many shooters wind up at once: those already at it hold turns; the rest wait theirs
  let turns = sim.enemies.filter((e) => e.alive && (e.telegraph > 0 || (e.burst ?? 0) > 0 || e.state === 'aim' || e.state === 'sweep')).length;
  const mayAttack = () => (turns < (sim.walker ? TURNS * 2 : TURNS + sim.bolder) ? (turns++, true) : false);
  const ctx = { target: sim.chest(), targetVel: p.vel, firing: input.fireHeld || input.firePressed ? { from: sim.aimFrom(), dir: sim.aim() } : null, mayAttack, solids, time: sim.time, killY: sim.level.killY, rng: sim.rng, eye: sim.eye(), look: lookDir(p.yaw, p.pitch) };
  const pbox = bodyBox(p.pos, bodyOf(p));
  for (const e of sim.enemies) {
    let target = ctx.target;
    if (e.kind === 'collector') target = collectorTarget(sim, e);
    // Still warping in: it's forming, and does nothing yet
    if (e.warp && e.warp > 0) {
      e.warp = Math.max(0, e.warp - dt);
      continue;
    }
    // Just yanked in on the Ray Line: dazed a moment, nothing it does counts
    if (e.dazed && e.dazed > 0) {
      e.dazed = Math.max(0, e.dazed - dt);
      continue;
    }
    // Reeling from a hit (knocked back, launched, juggled): moved by it, nothing it does counts
    ebbPoise(e, dt);
    if (sim.viewports) dropThrough(sim, e, dt);
    if (e.alive && reeling(e)) {
      const falling = -e.vel.y;
      const r = stepStagger(e, dt, solids, sim.level.killY, sim.time);
      if (e.tossed && !e.alive) sim.emit({ type: 'enemyKilled', at: { ...e.pos }, kind: e.kind, crit: false, big: false }); // (off into the dark)
      else if (e.tossed && r.landed) {
        // Down: it's hurt, and so's whatever it came down on
        e.tossed = false;
        const hurt = Math.max(0, falling - TOSS.from) * TOSS.each;
        sim.emit({ type: 'sorter', what: 'crashed', at: { ...e.pos } });
        for (const k of sim.enemies) if (k !== e && k.alive && !k.under && Math.hypot(k.pos.x - e.pos.x, k.pos.y - e.pos.y, k.pos.z - e.pos.z) < TOSS.under + k.radius) sim.hitEnemy(k, hurt, { ...k.pos }, undefined, false, 'blast');
        if (hurt > 0) sim.hitEnemy(e, hurt, { ...e.pos }, { x: 0, y: -1, z: 0 }, false, 'blast');
      }
      if (r.pinned) {
        sim.emit({ type: 'pinned', at: r.pinned });
        sim.hitEnemy(e, REACT.pin.damage, r.pinned);
      }
      if (r.slammed && e.alive) {
        sim.emit({ type: 'slammed', at: r.slammed });
        sim.hitEnemy(e, REACT.spikeDamage, r.slammed);
      }
      continue;
    }
    const shot = stepEnemy(e, dt, target === ctx.target ? ctx : { ...ctx, target });
    if (e.dodged) {
      e.dodged = false;
      sim.emit({ type: 'dodged', at: { ...e.pos } });
    }
    if (shot && shot.fuse && shot.mark && sim.level.grindRun && !fairMark(sim, shot.mark)) {
      e.timer = RUN.retry; // (a chaser holds its bomb: not where you'd have to dodge it and something else at once)
    } else if (shot) {
      shot.from = e;
      sim.enemyShots.push(shot);
      sim.emit({ type: 'enemyFire', at: { ...shot.pos } });
    }
    if (e.cue) {
      sim.emit({ type: 'kin', kind: e.kind, what: e.cue, at: e.kind === 'hatch' ? { ...e.k!.at } : { ...e.pos } });
      // A HATCH's fist, all the way out: whatever else was stood there gets it as well
      if (e.kind === 'hatch' && e.cue === 'caught') for (const o of sim.enemies) if (o !== e && o.alive && !o.under && hatchHits(e.k!, { min: { x: o.pos.x - o.radius, y: o.pos.y - o.radius, z: o.pos.z - o.radius }, max: { x: o.pos.x + o.radius, y: o.pos.y + o.radius, z: o.pos.z + o.radius } })) sim.hitEnemy(o, HATCH.thump, { ...o.pos }, { ...e.k!.dir }, false, 'blast');
      e.cue = undefined;
    }
    if (e.kind === 'heavy' || e.rings?.length) heavyAttacks(sim, e, pbox);
    if (e.volley) {
      for (const v of e.volley) v.from = e;
      sim.enemyShots.push(...e.volley);
      sim.emit({ type: 'enemyFire', at: { ...e.pos } });
      e.volley = undefined;
    }
    if (e.kind === 'mine' && touches(e, pbox)) {
      // Bumped into: it goes off now
      e.alive = false;
      e.boom = true;
    } else if (touches(e, pbox)) {
      const blinking = sim.invuln > 0;
      sim.hurt(contactDamage(e), e.pos);
      rammed(e);
      if (!blinking) recoil(e, p.pos);
    }
    blowMine(sim, e);
  }

  // Enemy shots
  for (let i = sim.enemyShots.length - 1; i >= 0; i--) {
    const s = sim.enemyShots[i];
    if (sendBack(sim, s, dt)) { sim.enemyShots.splice(i, 1); continue; }
    const r = stepEnemyShot(s, dt * sim.rules.shots, s.phase ? [] : solids, ghosted(sim.clipDash) ? NOWHERE : bodyBox(p.pos, bodyOf(p)));
    if (!r) continue;
    sim.enemyShots.splice(i, 1);
    if (s.blast && (r !== 'expired' || s.fuse)) {
      // A bomb: it bursts where it lands (on you, or near enough)
      sim.emit({ type: 'bombBoom', at: { ...s.pos } });
      const c = sim.chest();
      if (r === 'player' || Math.hypot(c.x - s.pos.x, c.y - s.pos.y, c.z - s.pos.z) < s.blast) sim.hurt(s.damage ?? DRONE.shotDamage, s.pos);
      continue;
    }
    if (r === 'player') sim.hurt(s.damage ?? DRONE.shotDamage, s.pos);
    if (r === 'wall') sim.emit({ type: 'enemyShotWall', at: s.pos, look: s.look, dir: { ...s.vel } });
  }
}
