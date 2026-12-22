// The minibosses: champions one at a time, the wall that comes at you, and the heavies' blows.
import type { Sim } from '../sim';
import { CHAMP, onItsGround, resetChamp, stepChamp } from '../champion';
import { MINI, type MinibossSpec, WALL, inField as inMiniField, inMiniGround, insideField, wallBox, wallLanes, wavePlaces } from '../miniboss';
import { ghosted } from '../clipdash';
import { type Box, type Vec3, bodyBox, boxesOverlap } from '../collision';
import { type Enemy, HEAVY, heavyBeamFrom, heavyBeamHits, ringHits as heavyRingHits, WARP_IN, createEnemy } from '../enemies';
import type { Block } from '../level';
import { bodyOf } from '../player';

/** The champion: walk onto its ground and it starts; what it does to you; down, and it's done. */
export function stepChampion(sim: Sim, dt: number): void {
  const c = sim.champ, p = sim.player;
  if (!c || c.state === 'done') return;
  if (c.state === 'waiting') {
    if (sim.dying > 0 || sim.cinema || !p.grounded || !onItsGround(c, p.pos)) return;
    c.state = 'on';
    // (its ground's its own: whatever of the stage's was about there clears off)
    const g = c.spec.ground;
    let gone = 0;
    for (const e of sim.enemies) {
      if (!e.alive || Math.abs(e.pos.y - c.spec.at.y) > 14 || e.pos.x < g.x0 - 6 || e.pos.x > g.x1 + 6 || e.pos.z < g.z0 - 6 || e.pos.z > g.z1 + 6) continue;
      e.alive = false;
      gone++;
    }
    if (gone) sim.emit({ type: 'arenaCleared', n: gone });
    sim.enemyShots = [];
    sim.updateSolids();
    sim.emit({ type: 'champ', what: 'start', kind: c.spec.kind, at: { ...c.spec.at } });
    return;
  }
  const out = stepChamp(c, dt, { feet: p.pos, chest: sim.chest(), grounded: p.grounded, tall: bodyOf(p).hi.y, safe: sim.invuln > 0 || sim.dying > 0, ghost: ghosted(sim.clipDash), ports: sim.viewports?.ports, rng: sim.rng });
  if (out.changed) sim.updateSolids();
  for (const q of out.cues) sim.emit({ type: 'champ', what: q.what, kind: c.spec.kind, at: q.at });
  sim.enemyShots.push(...out.shots);
  for (const h of out.hurts) sim.hurt(h.damage, h.from);
  if (out.crush) crushRound(sim, out.crush.at, out.crush.r);
  if (c.state === 'dying' && c.t >= CHAMP.dying) {
    c.state = 'done';
    sim.updateSolids();
    sim.hp = sim.maxHp;
    sim.emit({ type: 'champ', what: 'done', kind: c.spec.kind, at: { ...c.pos } });
    if (sim.boltDrops) sim.emit({ type: 'boltsGot', n: CHAMP.bolts, at: { x: p.pos.x, y: p.pos.y + 1.5, z: p.pos.z } });
    return;
  }
  if (c.state !== 'on') return;
  // Walked off and left it: it settles down again
  const g = c.spec.ground, off = Math.max(g.x0 - p.pos.x, p.pos.x - g.x1, g.z0 - p.pos.z, p.pos.z - g.z1, Math.abs(p.pos.y - c.spec.at.y) - 16);
  c.away = off > CHAMP.leave ? c.away + dt : 0;
  if (c.away < CHAMP.leaveFor) return;
  resetChamp(c);
  sim.updateSolids();
  sim.emit({ type: 'champ', what: 'left', kind: c.spec.kind, at: { ...c.spec.at } });
}

/** Something the size of a block of flats walks through the town's small things. */
export function crushRound(sim: Sim, at: Vec3, r: number): void {
  const gone = new Map<string, Block>();
  for (const b of sim.level.blocks) {
    if (!b.breakable || !b.group?.startsWith('mini') || sim.culled.has(b.group) || gone.has(b.group)) continue;
    const dx = Math.max(b.min.x - at.x, 0, at.x - b.max.x), dz = Math.max(b.min.z - at.z, 0, at.z - b.max.z);
    if (Math.hypot(dx, dz) < r && b.max.y > at.y) gone.set(b.group, b);
  }
  for (const [g, b] of gone) sim.cullGroup(g, 'broken', { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 });
}

export function freshWall(spec: MinibossSpec): NonNullable<NonNullable<Sim['miniState']>['wall']> {
  return { turn: -1, phase: 'gap', t: 1.0, eyes: spec.wall!.eyes.length, slab: wallBox(spec), lanes: wallLanes(spec) };
}

/** The wall's eyes (in the order its spec gives them). */
export function wallEyes(sim: Sim): Enemy[] {
  return sim.enemies.filter((e) => e.kind === 'eye');
}

/**
 * A wall machine, its turn: one eye at a time opens (its lane flickers), opens fully (its lane burns, it fires),
 * shuts, and a beat later the next still there opens. Every eye out makes the rest quicker; one goes and its
 * adds warp in. Its lane burns whatever's in it, floor to well over a jump.
 */
export function stepWall(sim: Sim, dt: number): void {
  const m = sim.mini!, w = m.wall!, s = m.spec;
  const eyes = wallEyes(sim);
  const alive = eyes.filter((e) => e.alive);
  if (alive.length < w.eyes) {
    w.eyes = alive.length;
    if (s.adds?.length && alive.length > 0) {
      const places = wavePlaces(s, s.adds, sim.player.pos, (x, z) => sim.floorAt(x, z, s.at.y + 1.2));
      places.forEach((sp, i) => {
        const e = createEnemy(sp, sim.rng() * 6 + i);
        e.spawned = true;
        e.warp = WARP_IN;
        e.aware = true;
        sim.enemies.push(e);
      });
      sim.emit({ type: 'spawned', at: { ...s.at } });
    }
  }
  if (!alive.length) return;
  const pace = 1 - WALL.faster * (eyes.length - alive.length);
  const eye = eyes[w.turn];
  if (w.phase !== 'gap' && w.phase !== 'close' && (!eye || !eye.alive)) {
    w.phase = 'gap';
    w.t = WALL.gap * pace;
  }
  w.t -= dt;
  if (w.t > 0) return;
  if (w.phase === 'gap') {
    // The next eye round that's still there
    let k = w.turn;
    for (let n = 0; n < eyes.length; n++) {
      k = (k + 1) % eyes.length;
      if (eyes[k].alive) break;
    }
    w.turn = k;
    w.phase = 'warn';
    w.t = WALL.warn * pace;
    eyes[k].state = 'aim';
    sim.emit({ type: 'wallEye', what: 'open', at: { ...eyes[k].pos }, lane: k });
  } else if (w.phase === 'warn') {
    w.phase = 'open';
    w.t = WALL.open * pace * (alive.length === 1 ? WALL.last : 1);
    eye.state = 'sweep';
    sim.emit({ type: 'wallEye', what: 'beam', at: { ...eye.pos }, lane: w.turn });
  } else if (w.phase === 'open') {
    w.phase = 'close';
    w.t = WALL.close;
    eye.state = 'idle';
    sim.emit({ type: 'wallEye', what: 'shut', at: { ...eye.pos }, lane: w.turn });
  } else {
    w.phase = 'gap';
    w.t = WALL.gap * pace;
  }
}

/** The miniboss: walk onto its ground and it starts; its waves one after another; all down, it's done. */
export function stepMini(sim: Sim, dt: number): void {
  const m = sim.mini;
  if (!m || m.state === 'done') return;
  const s = m.spec;
  const p = sim.player;
  if (m.state === 'waiting') {
    if (sim.dying > 0 || sim.cinema || !p.grounded || !inMiniGround(s, p.pos)) return;
    m.state = 'on';
    m.wave = -1;
    m.next = 0.8;
    p.pos = insideField(s, p.pos);
    sim.updateSolids();
    sim.emit({ type: 'miniStart', name: s.name, at: { ...s.at } });
    return;
  }
  // Everything inside the field has to be down (the stage's own machines in there too, and a splitter's pieces)
  if (m.wall) {
    stepWall(sim, dt);
    // Its lane, burning: floor to well over a jump (a pillar's top's no way out)
    const lane = sim.wallLane();
    if (lane >= 0 && !ghosted(sim.clipDash) && boxesOverlap(bodyBox(p.pos, bodyOf(p)), m.wall.lanes[lane])) {
      const eye = wallEyes(sim)[lane];
      sim.hurt(WALL.laneDamage, { x: p.pos.x, y: p.pos.y, z: eye.pos.z });
    }
  }
  // (A wall: just its eyes and what it warped in; the stage's own, a burrower dug in somewhere, don't hold it up)
  const inside = sim.enemies.some((e) => (e.alive || (e.warp ?? 0) > 0) && (!m.wall || e.kind === 'eye' || e.spawned) && inMiniField(s, e.pos.x, e.pos.z, 0.5) && e.pos.y - s.at.y < 12 && e.pos.y - s.at.y > -4);
  if (inside) {
    m.next = Math.max(m.next, MINI.gap);
    return;
  }
  m.next -= dt;
  if (m.next > 0) return;
  m.wave++;
  if (m.wave >= s.waves.length) {
    m.state = 'done';
    sim.updateSolids();
    sim.hp = sim.maxHp;
    sim.emit({ type: 'miniDone', name: s.name, at: { ...s.at } });
    if (m.wall) sim.emit({ type: 'wallDown', at: { x: (m.wall.slab.min.x + m.wall.slab.max.x) / 2, y: s.at.y, z: (m.wall.slab.min.z + m.wall.slab.max.z) / 2 } });
    if (sim.boltDrops) sim.emit({ type: 'boltsGot', n: MINI.bolts, at: { x: p.pos.x, y: p.pos.y + 1.5, z: p.pos.z } });
    return;
  }
  const places = wavePlaces(s, s.waves[m.wave], p.pos, (x, z) => sim.floorAt(x, z, s.at.y + 1.2));
  places.forEach((sp, i) => {
    const e = createEnemy(sp, sim.rng() * 6 + i);
    e.spawned = true;
    e.warp = WARP_IN;
    e.aware = true;
    sim.enemies.push(e);
  });
  m.next = MINI.gap;
  m.most = 0;
  sim.emit({ type: 'miniWave', n: m.wave + 1, of: s.waves.length, at: { ...s.at } });
  sim.emit({ type: 'spawned', at: { ...s.at } });
}

/** A heavy's beam and slams: what it started this step (for sounds), and whether they've caught you. */
export function heavyAttacks(sim: Sim, e: Enemy, pbox: Box): void {
  if (e.did) sim.emit({ type: 'heavy', what: e.did, at: e.did === 'slam' && e.rings?.length ? { ...e.rings[e.rings.length - 1] } : { ...e.pos } });
  if (!e.alive) return;
  const ghost = ghosted(sim.clipDash);
  if (!ghost && heavyBeamHits(e, pbox)) {
    e.beamHit = true;
    sim.hurt(HEAVY.beam.damage, heavyBeamFrom(e));
  }
  for (const r of e.rings ?? []) {
    if (!ghost && heavyRingHits(r, sim.player.pos)) {
      r.hit = true;
      sim.hurt(HEAVY.slam.damage, { x: r.x, y: r.y, z: r.z });
    }
  }
}
