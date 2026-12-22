// What a level does by itself: the deep and LURE, coils and drifts, being watched, the dark, moving floors, the cut coming up
// behind you, wires, sheets that come and go, and the page folding open.
import type { Sim } from '../sim';
import { BLADE } from '../blade';
import { along, resetSweep, stepSweep } from '../sweep';
import { LOOSE, SLICE, type SliceNow, sliceAt, sliceCatches } from '../slices';
import { lastSunNear, sendLastSun } from '../ray';
import { WATCH, moverAt, stepSeen } from '../watch';
import { type Boss, bossCentre, bossDef } from '../boss';
import { drawnAt, stepGlow } from '../glow';
import { COLLAPSE, pastFront, stepCollapse } from '../collapse';
import { CLIP, type ClipOut, LAST, LAST_EDGE, RUN as SCRAPS, clipReturn } from '../clip';
import { stepSheet } from '../sheets';
import { meshFloor } from '../meshboss';
import { WEB, clothHeight, stepWeb, webSurface, webWalls } from '../web';
import { rewindCosmos } from '../cosmos';
import { type Box, type Vec3, bodyBox, boxesOverlap, moveAndCollide, v3 } from '../collision';
import { type Enemy } from '../enemies';
import type { Block } from '../level';
import { placedPickup } from '../pickups';
import { DEEP, createDeep, stepDeep } from '../deep';
import { SPRINGS, createSprings, stepSprings, throwOf } from '../springs';
import { PLAYER_BODY, bodyOf, lookDir } from '../player';
import { seesBox, stepWatch } from '../culling';
import { sectionAt, stepUnfold } from '../unfold';
import { type ViewportState } from '../viewport';
import { type SimInput } from './events';
import { INVULN_TIME } from './numbers';

/** The cut, each step: it comes on along the way; a section trembles, then goes (and you with it, if you're on it). */
export function updateSweep(sim: Sim, dt: number): void {
  const w = sim.sweep;
  if (!w?.on) return;
  // (Not while a boss is awake: it's done with by then)
  if (sim.boss && sim.boss.mode !== 'dormant') return;
  const r = stepSweep(w, dt, along(w.spec, sim.player.pos), (id) => (id === 'mini' ? sim.midOver : sim.fired.has(id)));
  if (r.warn) sim.emit({ type: 'sweepWarn', groups: [...r.warn.groups] });
  for (const gone of r.gone) {
    for (const g of gone.groups) sim.cullGroup(g, 'cut');
    sim.emit({ type: 'sweepGone', groups: [...gone.groups] });
  }
}

/** Back to a checkpoint: the way's put back from a little behind it, and the cut waits a moment. */
export function rewindSweep(sim: Sim): void {
  if (sim.cosmos) { rewindCosmos(sim.cosmos); sim.updateSolids(); }
  const w = sim.sweep;
  if (!w?.on) return;
  // (The vending machines and the loose slabs still ahead are whole again)
  const back = [...resetSweep(w, along(w.spec, sim.checkpoint.spawn)), ...sim.looseAt.keys()];
  sim.looseAt.clear();
  for (const g of back) {
    if (g.startsWith('vend') && sim.barricades.get(g)! <= 0) continue;
    if (!sim.culled.delete(g)) continue;
    sim.emit({ type: 'restored', group: g });
  }
  sim.updateSolids();
}

export function updateLoose(sim: Sim, dt: number): void {
  const loose = (sim.looseBlocks ??= sim.level.blocks.filter((b) => b.loose));
  if (!loose.length) return;
  const p = sim.player;
  if (p.grounded) {
    const r = PLAYER_BODY.hi.x;
    for (const b of loose) {
      if (sim.looseAt.has(b.group!) || sim.culled.has(b.group!)) continue;
      if (Math.abs(b.max.y - p.pos.y) > 0.05 || p.pos.x + r < b.min.x || p.pos.x - r > b.max.x || p.pos.z + r < b.min.z || p.pos.z - r > b.max.z) continue;
      sim.looseAt.set(b.group!, 1e-6);
      sim.emit({ type: 'looseShake', group: b.group!, at: { ...p.pos } });
    }
  }
  for (const [g, t] of [...sim.looseAt]) {
    if (t > 0) {
      if (t + dt < LOOSE.hold) sim.looseAt.set(g, t + dt);
      else {
        sim.looseAt.set(g, -LOOSE.back);
        sim.cullGroup(g, 'cut');
      }
    } else if (t + dt < 0) sim.looseAt.set(g, t + dt);
    else {
      // (Not if the cut's been through since)
      sim.looseAt.delete(g);
      const w = sim.sweep;
      if (!w || w.spec.sections.findIndex((k) => k.groups.includes(g)) >= w.i) sim.restoreGroup(g);
    }
  }
}

/** The wire's surface under your feet (a cloth, a face, MESH's sheet): a small plate of it to stand on. */
export function wirePlate(sim: Sim, dt: number): { plate: Block; lift: number } | null {
  const p = sim.player, w = sim.web, b = sim.boss;
  let s = w ? webSurface(w, p.pos) : null;
  let lift = 0;
  if (w && s?.cloth) {
    const t = w.t;
    w.t = t - 0.02;
    lift = (s.y - clothHeight(w, s.cloth, p.pos.x, p.pos.z)) / 0.02;
    w.t = t;
  }
  if (b?.mesh) {
    const y = meshFloor(b, p.pos.x, p.pos.z);
    if (y !== null && y <= p.pos.y + WEB.under) s = { y, vy: 0, cloth: null };
  }
  sim.onCloth = s?.cloth && p.pos.y - s.y < 0.7 ? s.cloth : null;
  if (!s) return null;
  if (p.pos.y < s.y || (p.grounded && p.vel.y <= 0.01 && p.pos.y - s.y < WEB.stick)) p.pos.y = s.y;
  void dt;
  return { plate: { kind: 'platform', unseen: true, min: { x: p.pos.x - 0.5, y: s.y - 0.3, z: p.pos.z - 0.5 }, max: { x: p.pos.x + 0.5, y: s.y, z: p.pos.z + 0.5 } }, lift };
}

export function throwUp(sim: Sim, v: number): void {
  const p = sim.player;
  p.vel.y = Math.max(p.vel.y, v);
  p.grounded = false;
  p.coyote = 0;
  p.slide = 0;
}

export function updateWeb(sim: Sim, dt: number): void {
  const w = sim.web, p = sim.player;
  if (!w || (sim.boss && sim.boss.mode !== 'dormant')) return;
  const walls = webWalls(w).length;
  const o = stepWeb(w, dt, { feet: p.pos, on: sim.onCloth, fired: (id) => sim.fired.has(id), safe: sim.dying > 0 });
  if (webWalls(w).length !== walls) sim.updateSolids();
  for (const c of o.cues) sim.emit({ type: 'web', what: c.what, at: c.at });
  if (o.hit) {
    sim.hurt(WEB.hunter.damage, o.hit);
    if (sim.dying <= 0) throwUp(sim, o.throw);
  }
}

export function startDeep(sim: Sim): void {
  sim.deep = sim.level.deep ? createDeep(sim.level.deep) : null;
  sim.water = sim.level.water;
}

/** The deep: skins letting go, the flood coming up, slipstreams, LURE. */
export function updateDeep(sim: Sim, dt: number, mine: readonly Box[]): void {
  const d = sim.deep, p = sim.player;
  if (!d || (sim.boss && sim.boss.mode !== 'dormant')) return;
  const down = (i: number) => sim.cores[i]?.state === 'broken';
  // (Not while the ring's up: it waits for that)
  const rode = d.push;
  const o = stepDeep(d, dt, { feet: p.pos, chest: sim.chest(), wet: p.inWater, safe: sim.invuln > 0 || sim.dying > 0, down: (i) => down(i) && !(d.spec.flood?.core === i && sim.mini?.state === 'on'), fired: (id) => sim.fired.has(id), rng: sim.rng });
  if (d.water && sim.water === sim.level.water) {
    sim.water = [...sim.level.water, d.water];
    if (sim.mini?.state === 'waiting') sim.mini.state = 'done'; // (no fight at the bottom of that)
  }
  for (const g of o.opened) {
    const b = d.spec.skins.find((k) => k.group === g)!.box;
    sim.cullGroup(g, 'lifted');
    sim.emit({ type: 'skin', group: g, at: { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 } });
  }
  if (o.lift > 0 && p.inWater) {
    p.vel.y = Math.max(p.vel.y, o.lift);
    p.grounded = false;
  }
  d.push = o.push;
  if (rode && !o.push && !p.inWater && !p.grounded) {
    // Out of the end of a slipstream, into the air: it throws you
    p.vel = { x: rode.x * 1.15, y: Math.max(p.vel.y, rode.y + 3), z: rode.z * 1.15 };
    p.flung = true;
    sim.emit({ type: 'swim', what: 'jet', at: { ...p.pos } });
  }
  if (o.push && sim.dying <= 0) {
    // Carried: the sinking stops, the stick still leans you about
    if (p.vel.y < 0) p.vel.y *= Math.max(0, 1 - dt * 12);
    moveAndCollide(p.pos, bodyOf(p), { x: o.push.x * dt, y: o.push.y * dt, z: o.push.z * dt }, mine);
  }
  if (o.broke) sim.cullGroup(o.broke, 'broken', { ...d.lure!.pos });
  for (const c of o.cues) sim.emit({ type: 'deep', what: c.what, at: c.at });
  if (o.hurt) sim.hurt(DEEP.lure.damage, o.hurt);
}

export function startSprings(sim: Sim): void {
  const spec = sim.level.springs;
  sim.springs = spec ? createSprings(spec) : null;
  if (spec?.sign) sim.cullGroup(spec.sign.down, 'hidden'); // (the sign's still up)
}

/** Mission 1: VERTEX on ahead of you, what it brings down, its shockwaves over the roofs; and the coils that throw you. */
export function updateSprings(sim: Sim, dt: number): void {
  const s = sim.springs, p = sim.player;
  if (!s || (sim.boss && sim.boss.mode !== 'dormant')) return;
  const o = stepSprings(s, dt, { feet: p.pos, grounded: p.grounded, safe: sim.invuln > 0 || !!s.ride || sim.dying > 0 }, (id) => sim.fired.has(id));
  const chase = (what: 'hop' | 'land' | 'heavy' | 'stomp' | 'topple' | 'toppled', at: Vec3) => sim.emit({ type: 'chase', what, at: { ...at } });
  if (o.landed) chase(o.breaks || o.toppling || s.beam === 'sat' ? 'heavy' : 'land', o.landed);
  if (o.hopped) chase('hop', o.hopped);
  if (o.stomped) chase('stomp', o.stomped);
  if (o.breaks) sim.cullGroup(o.breaks, 'broken', { ...s.pos });
  if (o.culls) sim.cullWhenUnseen(o.culls);
  if (o.toppling) {
    sim.cullGroup(s.spec.sign!.up, 'hidden');
    chase('topple', s.pos);
  }
  if (o.toppled) {
    sim.restoreGroup(s.spec.sign!.down);
    chase('toppled', p.pos);
  }
  if (o.pressed >= 0) sim.emit({ type: 'coil', what: 'press', at: { ...s.spec.coils[o.pressed].at } });
  if (o.threw >= 0) {
    const c = s.spec.coils[o.threw], th = throwOf(c, p.pos);
    s.coils[o.threw] = 0;
    s.ride = { coil: o.threw, t: 0, time: th.time, vx: th.vx, vz: th.vz };
    p.vel = { x: th.vx, y: th.vy, z: th.vz };
    p.grounded = false;
    p.jumping = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
    p.slide = 0;
    sim.emit({ type: 'coil', what: c.beam ? 'fling' : 'throw', at: { ...c.at } });
    if (c.beam && s.spec.beam && !sim.fired.has(s.spec.beam.fires)) {
      sim.fired.add(s.spec.beam.fires);
      sim.emit({ type: 'trigger', id: s.spec.beam.fires });
    }
  }
  if (o.hit) sim.hurt(SPRINGS.wave.damage, o.hit);
}

/** RAY's tower, each step: its lights, its watchers, its great eye, the burning beam; and how seen you are. */
export function updateWatch(sim: Sim, input: SimInput, dt: number): void {
  const w = sim.watching;
  if (!w || (sim.boss && sim.boss.mode !== 'dormant') || sim.dying > 0) return;
  // (Ringed in by the miniboss: they know where you are, and it's not the light's business)
  if (sim.midOn) w.wait = Math.max(w.wait, 1);
  const p = sim.player, body = bodyBox(p.pos, bodyOf(p));
  const o = stepSeen(w, dt, { chest: sim.chest(), feet: p.pos, body, firing: input.fireHeld || input.firePressed || !!input.blastPressed, sight: (a, c) => sim.sight(a, c) });
  if (o.warned) sim.emit({ type: 'spotted', at: { ...p.pos } });
  if (o.lost) sim.emit({ type: 'unseen' });
  if (o.eye) sim.emit({ type: 'greatEye', what: o.eye, at: { ...w.spec.eye!.at } });
  for (const at of o.heard) sim.emit({ type: 'watcherHeard', at });
  for (const at of o.burnt) watcherDown(sim, at, true);
  for (const i of o.relit) sim.emit({ type: 'fuseBack', at: { ...w.spec.fuses[i] }, fuse: i });
  if (o.opened) {
    sim.emit({ type: 'beamHome', at: { ...w.spec.beam!.cell } });
    sim.cullGroup(w.spec.beam!.gate, 'lifted');
  }
  if (o.burn && sim.invuln === 0) {
    sim.emit({ type: 'beamBurn', at: o.burn });
    sim.hurt(WATCH.beam.damage, null);
  }
  if (o.caught) {
    sim.emit({ type: 'snipe', from: { ...o.caught }, to: sim.chest(), hit: true });
    sim.hurt(WATCH.damage, o.caught, false, true);
    sim.raiseAlarm(p.pos);
  }
}

export function watcherDown(sim: Sim, at: Vec3, burnt: boolean): void {
  sim.emit({ type: 'watcherBroke', at, burnt });
  if (sim.boltDrops) sim.emit({ type: 'boltsGot', n: 4, at: { ...at } });
}

/** At a checkpoint: not caught since the last one? A little something for it. */
export function notCaught(sim: Sim): void {
  const w = sim.watching;
  if (!w) return;
  if (!w.caught) {
    const p = sim.player.pos, f = lookDir(sim.player.yaw, 0);
    sim.emit({ type: 'ghost', at: { ...p } });
    if (sim.hp < sim.maxHp) dropHealth(sim, { x: p.x + f.x, y: p.y + 1, z: p.z + f.z });
    if (sim.boltDrops) sim.emit({ type: 'boltsGot', n: 10, at: { ...p } });
  }
  w.caught = false;
}

/** RAY's last sun, sent back at it. */
export function batSun(sim: Sim, blast: boolean): void {
  const b = sim.boss, s = b?.ray?.sun;
  if (!b || !s || !s.mine) return;
  const c = sim.chest(), p = sim.player;
  if (!blast) {
    if (!lastSunNear(b, c)) return;
    const dx = s.pos.x - c.x, dz = s.pos.z - c.z, d = Math.hypot(dx, dz);
    if (d > 1 && (dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) / d < Math.cos(BLADE.cone)) return;
  }
  sendLastSun(b);
  sim.emit({ type: 'ray', what: 'lastSent', at: { ...s.pos } });
}

/** A ferry: off when you've stepped on it, there and it waits; you're off it and a way away, it comes back to your end. */
export function ferryAt(sim: Sim, m: Sim['movers'][number], dt: number): number {
  const p = sim.player.pos, s = m.spec, deck = m.boxes[0], mid = { x: (deck.min.x + deck.max.x) / 2, z: (deck.min.z + deck.max.z) / 2 };
  const on = p.x > deck.min.x - 0.3 && p.x < deck.max.x + 0.3 && p.z > deck.min.z - 0.3 && p.z < deck.max.z + 0.3 && p.y > deck.max.y - 0.5 && p.y < deck.max.y + 4;
  if (on) {
    m.held = Math.min(s.wait, (m.held ?? 0) + dt);
    return m.held >= s.wait ? Math.min(1, m.at + dt / s.time) : m.at;
  }
  m.held = 0;
  // (Back for you: to whichever end's nearer you)
  const a = { x: mid.x - s.by.x * m.at, z: mid.z - s.by.z * m.at }, b = { x: a.x + s.by.x, z: a.z + s.by.z };
  const end = Math.hypot(p.x - a.x, p.z - a.z) < Math.hypot(p.x - b.x, p.z - b.z) ? 0 : 1;
  return end < m.at ? Math.max(0, m.at - (dt * 4) / s.time) : m.at;
}

/** FOG's marsh, each step: its lights, what they draw, the dark, what comes out of it. */
export function updateGlow(sim: Sim, dt: number): boolean {
  const g = sim.glow;
  if (!g || sim.dying > 0) return false;
  const b = sim.boss, p = sim.player;
  const o = stepGlow(g, dt, { feet: p.pos, chest: sim.chest(), movers: sim.movers.map((m) => ({ by: m.spec.by, at: m.at })), safe: sim.midOn || (!!b && b.mode !== 'dormant') });
  for (const c of o.cues) sim.emit({ type: 'glow', what: c.what, at: c.at });
  let changed = false;
  const you = sim.chest();
  for (const k of sim.drawnBlocks) {
    const on = drawnAt(g, { x: (k.min.x + k.max.x) / 2, y: k.max.y, z: (k.min.z + k.max.z) / 2 }, you);
    if (on === sim.drawnNow.has(k)) continue;
    // (Nothing's drawn round you: it waits till you're out of its way)
    if (on && boxesOverlap(k, bodyBox(p.pos, bodyOf(p)))) continue;
    if (on) sim.drawnNow.add(k);
    else sim.drawnNow.delete(k);
    changed = true;
  }
  if (changed) sim.updateSolids();
  if (o.hurt) {
    sim.hurt(o.hurt.amount, o.hurt.back ? null : o.hurt.from, true);
    if (o.hurt.back && sim.dying <= 0) { sim.placeAtCheckpoint(); return true; }
  }
  return false;
}

/** What moves, moves (and takes you with it, if you're on it; or shoves you along, if you're in its way). */
export function stepMovers(sim: Sim, dt: number): void {
  const p = sim.player;
  for (const m of sim.movers) {
    const at = m.spec.ferry ? ferryAt(sim, m, dt) : moverAt(m.spec, sim.time + dt), k = at - m.at;
    m.at = at;
    if (k === 0) continue;
    const d = { x: m.spec.by.x * k, y: m.spec.by.y * k, z: m.spec.by.z * k }, r = PLAYER_BODY.hi.x;
    const on = p.grounded && !sim.line && m.boxes.some((b) => Math.abs(b.max.y - p.pos.y) < 0.06 && p.pos.x + r > b.min.x && p.pos.x - r < b.max.x && p.pos.z + r > b.min.z && p.pos.z - r < b.max.z);
    for (const b of m.boxes) for (const e of ['x', 'y', 'z'] as const) { b.min[e] += d[e]; b.max[e] += d[e]; }
    // (A viewport on it goes with it)
    for (const v of sim.viewports?.ports ?? []) if (v && m.boxes.includes(v.host)) v.at = { x: v.at.x + d.x, y: v.at.y + d.y, z: v.at.z + d.z };
    const body = bodyBox(p.pos, bodyOf(p));
    if (on || m.boxes.some((b) => boxesOverlap(b, body))) moveAndCollide(p.pos, bodyOf(p), d, sim.solidsNow.filter((b) => !m.boxes.includes(b)));
  }
}

/** EDGE's cuts across the way: him watching the road near you. They catch CULL's machines too. */
export function updateSlices(sim: Sim): void {
  const slices = sim.level.slices;
  if (!slices) return;
  const p = sim.player, box = bodyBox(p.pos, bodyOf(p));
  const quiet = !!sim.boss && sim.boss.mode !== 'dormant';
  slices.forEach((s, i) => {
    const mx = (s.a.x + s.b.x) / 2, mz = (s.a.z + s.b.z) / 2;
    const was = sim.sliceNow[i]?.state;
    const near = !quiet && !sim.culled.has(s.group) && Math.hypot(mx - p.pos.x, mz - p.pos.z) < SLICE.range;
    let now: SliceNow = near ? sliceAt(s, sim.time) : { state: 'off' };
    // (Come near one mid-cut and it waits its turn: always a warning first)
    if (now.state === 'cut' && was !== 'warn' && was !== 'cut') now = { state: 'off' };
    sim.sliceNow[i] = now;
    if (now.state !== 'cut') return;
    if (was === 'warn') sim.emit({ type: 'slice', at: { x: mx, y: s.a.y + 1, z: mz }, runs: !!s.run });
    if (sliceCatches(s, now, box)) sim.hurt(SLICE.damage, null);
    for (const e of sim.enemies) {
      if (!e.alive || !sliceCatches(s, now, { min: { x: e.pos.x - e.radius, y: e.pos.y - e.radius, z: e.pos.z - e.radius }, max: { x: e.pos.x + e.radius, y: e.pos.y + e.radius, z: e.pos.z + e.radius } })) continue;
      if (was === 'warn' || s.run) sim.hitEnemy(e, s.run ? SLICE.machine / 4 : SLICE.machine, { ...e.pos });
    }
  });
}

/** A small capsule, dropped here, for a while. */
export function dropHealth(sim: Sim, at: Vec3): void {
  sim.pickups.push({ pos: { ...at }, vel: { x: 0, y: 3, z: 0 }, big: false, kind: 'health', fixed: false, life: 14, grounded: false });
}

/** Damage to a barricade at this point (a shot or a cut that hit it). */
export function chipBarricade(sim: Sim, at: Vec3, damage: number): boolean {
  const e = 0.08;
  const b = sim.level.blocks.find(
    (k) => k.breakable && k.group && !sim.culled.has(k.group) &&
      at.x > k.min.x - e && at.x < k.max.x + e && at.y > k.min.y - e && at.y < k.max.y + e && at.z > k.min.z - e && at.z < k.max.z + e,
  );
  if (!b) return false;
  const g = b.group!;
  const left = (sim.barricades.get(g) ?? b.breakable!) - damage;
  sim.barricades.set(g, left);
  if (left <= 0) sim.cullGroup(g, 'broken', at);
  else sim.emit({ type: 'chipped', at });
  return true;
}

/** Everything breakable within `radius` of a point takes `damage` (once a group): a blast's worth. */
export function chipAround(sim: Sim, at: Vec3, radius: number, damage: number): void {
  const groups = new Map<string, Block>();
  for (const k of sim.level.blocks) {
    if (!k.breakable || !k.group || sim.culled.has(k.group) || groups.has(k.group)) continue;
    // (how far the point is from the box)
    const dx = Math.max(k.min.x - at.x, 0, at.x - k.max.x), dy = Math.max(k.min.y - at.y, 0, at.y - k.max.y), dz = Math.max(k.min.z - at.z, 0, at.z - k.max.z);
    if (Math.hypot(dx, dy, dz) < radius) groups.set(k.group, k);
  }
  for (const [g, k] of groups) {
    const left = (sim.barricades.get(g) ?? k.breakable!) - damage;
    sim.barricades.set(g, left);
    const c = { x: (k.min.x + k.max.x) / 2, y: k.max.y, z: (k.min.z + k.max.z) / 2 };
    if (left <= 0) sim.cullGroup(g, 'broken', c);
    else sim.emit({ type: 'chipped', at: c });
  }
}

/** CULL's rules each step: watched ground comes and goes with his gaze; pending groups go when unwatched. */
export function updateCulling(sim: Sim, dt: number): void {
  const eye = sim.eye();
  const look = lookDir(sim.player.yaw, sim.player.pitch);
  const box = bodyBox(sim.player.pos, bodyOf(sim.player));
  let changed = false;
  for (const [b, w] of sim.watch) {
    const inside = box.min.x < b.max.x && box.max.x > b.min.x && box.min.y < b.max.y && box.max.y > b.min.y && box.min.z < b.max.z && box.max.z > b.min.z;
    if (stepWatch(w, seesBox(eye, look, b), dt, inside)) changed = true;
  }
  if (changed) sim.updateSolids();
  for (const g of sim.cullPending) {
    const blocks = sim.level.blocks.filter((b) => b.group === g);
    if (!blocks.some((b) => seesBox(eye, look, b))) sim.cullGroup(g);
  }
}

/** The sheets sweep, or creep back; what they cut goes with them. */
export function updateSheets(sim: Sim, dt: number): void {
  const p = sim.player.pos;
  let moved = !!sim.boss?.clip && sim.boss.mode !== 'dormant';
  for (const s of sim.sheets) {
    const near = Math.abs((s.spec.area.min.z + s.spec.area.max.z) / 2 - p.z) < 110;
    if (!near) continue;
    if (stepSheet(s, dt, sim.time, p)) moved = true;
    if (!s.spec.push) continue;
    if (s.at === s.spec.to && !s.ends) { s.ends = 1; sim.emit({ type: 'sheet', what: 'end', at: { ...s.handle } }); }
    else if (Math.abs(s.at - s.spec.to) > 2) s.ends = 0;
  }
  if (moved) sim.updateSolids();
}

/** What CLIP did this step. */
export function clipDoes(sim: Sim, b: Boss, o: ClipOut): void {
  for (const e of o.events) {
    sim.emit({ type: 'clip', what: e.what, at: e.at });
    if (e.what === 'breach' && b.mode === 'dying') {
      // (its last cage: that's the end of it)
      sim.enemyShots = [];
      sim.emit({ type: 'bossDefeated', at: bossCentre(b), name: bossDef(b).name, boss: b.kind });
    }
    if (e.what === 'flicker') sim.emit({ type: 'clipFlicker', at: e.at, out: b.mode === 'phase' });
  }
  for (const at of o.pops) sim.emit({ type: 'clip', what: 'pop', at });
  for (const h of o.hurt) sim.hurt(h.damage, h.from);
  if (o.gift) {
    sim.tools.add('clipDash');
    sim.pickups.push(placedPickup({ x: b.clip!.centre.x, y: b.clip!.floorY + 0.5, z: b.clip!.centre.z }, true));
  }
  for (const i of o.paste) sim.restoreGroup(`${LAST}${i}`);
  if (o.run && sim.collapse) {
    // The edge comes on again, over the island and out after it
    const c = sim.collapse, z = b.clip!.centre.z;
    c.on = true;
    c.spec = { ...c.spec, end: z + LAST_EDGE, speed: CLIP.run.edge };
    c.z = z + CLIP.half + CLIP.run.lead;
    c.wait = CLIP.run.wait;
    // Something to pick up on the way: on the first scrap it pastes
    const s = SCRAPS[0];
    sim.pickups.push(placedPickup({ x: b.clip!.centre.x + s.x, y: b.clip!.floorY + 0.5, z: z + (s.z0 + s.z1) / 2 }, true));
    sim.emit({ type: 'collapseStart' });
  }
}

/** Off CLIP's island, or its last run, or caught by the edge on it: back on, where it's still there (the fight goes on). */
export function backOnIsland(sim: Sim, b: Boss): void {
  const p = sim.player;
  p.pos = clipReturn(b);
  p.vel = v3();
  p.stun = 0;
  sim.line = null;
  sim.invuln = Math.max(sim.invuln, INVULN_TIME);
  if (b.clip!.act === 4) {
    p.yaw = 0;
    if (sim.collapse?.on) { sim.collapse.z = Math.max(sim.collapse.z, p.pos.z + 12); sim.collapse.wait = CLIP.run.grace; }
  }
  sim.updateSolids();
}

/** What's waiting for its bit of street to come up isn't about yet; and on the page, everything's on the line. */
export function foldEnemies(sim: Sim): void {
  const u = sim.unfold;
  if (!u) return;
  const wait = (e: Enemy) => { const q = sectionAt(u, e.pos.z); return !!q && !u.up.has(q.id); };
  sim.folded = sim.enemies.filter(wait);
  sim.enemies = sim.enemies.filter((e) => !wait(e));
}

/** The Prologue, unfolding. */
export function updateUnfold(sim: Sim, dt: number): void {
  const u = sim.unfold;
  if (!u) return;
  const p = sim.player, o = stepUnfold(u, dt, p);
  if (u.mode === 'flat') {
    p.vel.z = 0;
    for (const e of sim.enemies) { e.pos.z = 0; e.vel.z = 0; }
    for (const s of sim.shots) if (s.pos) { s.pos.z = 0; s.vel.z = 0; }
    for (const s of sim.enemyShots) { s.pos.z = 0; s.vel.z = 0; }
  }
  for (const c of o.cues) {
    sim.emit({ type: 'unfold', ...c });
    if (c.what === 'section') {
      const here = sim.folded.filter((e) => sectionAt(u, e.pos.z)?.id === c.id);
      sim.folded = sim.folded.filter((e) => !here.includes(e));
      sim.enemies.push(...here);
    }
    if (c.what === 'fold') { sim.enemyShots = []; for (const e of sim.enemies) e.alive = false; }
  }
  if (o.changed) sim.updateSolids();
}

/** The world's edge comes on. Returns true if it caught you (and you've died of it). */
export function updateCollapse(sim: Sim, dt: number): boolean {
  const c = sim.collapse;
  if (!c) return false;
  if (!c.on && sim.fired.has(c.spec.trigger)) {
    c.on = true;
    sim.emit({ type: 'collapseStart' });
  }
  if (!c.on) return false;
  const before = c.z;
  const you = lookDir(sim.player.yaw, sim.player.pitch);
  stepCollapse(c, dt * sim.rules.chase, sim.player.pos.z, you.z > 0.35);
  if (c.z !== before) {
    sim.updateSolids();
    // Whatever's past it is gone
    for (const e of sim.enemies) if (e.alive && pastFront(c, e.pos.z)) e.alive = false;
    sim.pickups = sim.pickups.filter((k) => !pastFront(c, k.pos.z));
    sim.enemyShots = sim.enemyShots.filter((s) => !pastFront(c, s.pos.z));
    if (sim.viewports?.ports.some((v) => v && pastFront(c, v.at.z - 0.3))) {
      sim.emit({ type: 'sorter', what: 'gone', at: { ...sim.player.pos } });
      sim.viewports.ports = sim.viewports.ports.map((v) => (v && pastFront(c, v.at.z - 0.3) ? null : v)) as ViewportState['ports'];
    }
  }
  if (!pastFront(c, sim.player.pos.z) || sim.dying > 0) return false;
  sim.emit({ type: 'caught' });
  sim.hurt(COLLAPSE.damage, null, true);
  sim.line = null;
  if (sim.boss?.clip?.act === 4 && sim.dying === 0) backOnIsland(sim, sim.boss);
  else sim.placeAtCheckpoint();
  return sim.dying > 0;
}
