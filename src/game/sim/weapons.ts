// What he fires, throws and swings: the Ultra Gun, overdrive, bubbles and rings, the Ray Line, the Edge Blade.
import type { Sim } from '../sim';
import { type Blow } from '../react';
import { BLADE, PARRY, inCut, parrying, stepBlade, trySweep, waveCuts } from '../blade';
import { RAY } from '../ray';
import { LINE, SWING } from '../line';
import { bossCentre, bossRadius, tangible } from '../boss';
import { meshCentre } from '../meshboss';
import { looseThreads } from '../web';
import { type Vec3, moveAndCollide, rayVsBox } from '../collision';
import { type Enemy } from '../enemies';
import { KIN_WALKS } from '../kin';
import { BALL } from '../home';
import { RANGE } from '../range';
import { bodyOf, lookDir, stepPlayer } from '../player';
import { BUBBLE, createBubble, splashed, stepBubble } from '../bubble';
import { RING, createRing, ringMayHit, ringTouches, stepRing, throwRing } from '../ring';
import { type ChargeLevel, HEAT, SHOT, type Shot, aimFromMuzzle, createShot } from '../shots';
import { type Lockable, OVERDRIVE, inSight, pickLock, toward } from '../overdrive';
import { spend } from '../weapons';
import { DROPSHIP, shipUp } from '../dropship';
import { WALKER } from '../walker';
import { CORE } from './numbers';
import { type SimInput } from './events';
import { bossExtras } from './bosses';
import { handleViewportGun } from './works';
import { useIllusion } from './tricks';
import { batSun, chipBarricade } from './weather';
import { hitRangeTarget, punt } from './story';

export function fire(sim: Sim, level: ChargeLevel = 0): void {
  if (sim.arsenal.equipped === 'spark') return fireSpark(sim);
  if (sim.arsenal.equipped === 'bubble') return fireBubble(sim);
  // The Ultra Blast doesn't wait for the bolts
  if (level === 0 && (sim.fireCooldown > 0 || sim.overheated || sim.shots.length >= SHOT.maxOnScreen)) return;
  const from = sim.aimFrom();
  const look = sim.aim();
  // In overdrive: straight at what it's locked on to (and the shots home in on it)
  const lock = sim.overdrive > 0 ? sim.lock : null;
  const aimAt = (m: Vec3) => (lock ? toward(m, lock.pos) : aimFromMuzzle(from, look, m, sim.solids, sim.hittables()));
  // (The walker's shell: out of the railgun on its spine)
  let m = sim.walker && level === 2 ? sim.railMuzzle() : sim.muzzle();
  // Hugging a wall? The muzzle may be inside it: fire from the head instead.
  if (sim.solids.some((s) => m.x > s.min.x && m.x < s.max.x && m.y > s.min.y && m.y < s.max.y && m.z > s.min.z && m.z < s.max.z)) m = sim.eye();
  const shot = createShot(m, aimAt(m), level);
  if (sim.walker && level === 2) {
    // The walker's shell: a big ball of lightning, faster, that bursts where it lands
    const S = WALKER.shell, sp = S.speed / Math.hypot(shot.vel.x, shot.vel.y, shot.vel.z);
    shot.vel = { x: shot.vel.x * sp, y: shot.vel.y * sp, z: shot.vel.z * sp };
    shot.size = S.size;
    shot.burst = true;
  }
  sim.shots.push(shot);
  if (sim.overdrive > 0) overdriven(shot);
  if (sim.walker && level === 0) {
    // Its left arm's cannon too, in step with the right (one bolt's heat for the pair)
    let l = sim.muzzle(-1);
    if (sim.solids.some((s) => l.x > s.min.x && l.x < s.max.x && l.y > s.min.y && l.y < s.max.y && l.z > s.min.z && l.z < s.max.z)) l = sim.eye();
    const left = createShot(l, aimAt(l), level);
    if (sim.overdrive > 0) overdriven(left);
    sim.shots.push(left);
  }
  sim.emit({ type: 'fire' });
  if (level > 0) {
    sim.emit({ type: 'chargeShot', level });
    return;
  }
  sim.fireCooldown = sim.overdrive > 0 ? OVERDRIVE.cooldown : SHOT.cooldown;
  if (sim.walker || sim.overdrive > 0) return; // (the walker's guns never overheat, nor does it in overdrive)
  // Each bolt heats it; full, it overheats
  sim.heat = Math.min(1, sim.heat + HEAT.perBolt);
  sim.sinceBolt = 0;
  if (sim.heat >= 1) {
    sim.overheated = true;
    sim.emit({ type: 'overheat' });
  }
}

/** What OVERDRIVE can lock on to: the machines, the boss, what's the boss's to shoot, the cores, the drop-ships. */
export function lockables(sim: Sim): Lockable[] {
  const out: Lockable[] = [];
  for (const e of sim.enemies) if (e.alive && !e.under) out.push({ key: e, pos: e.pos, radius: e.radius, alive: true });
  const b = sim.boss;
  if (b && tangible(b) ) out.push({ key: b, pos: bossCentre(b), radius: bossRadius(b), alive: true });
  for (const x of bossExtras(sim)) if (x.alive) out.push({ key: x.key, pos: x.pos, radius: x.radius, alive: true });
  for (const c of sim.cores) if (c.state === 'here') out.push({ key: c, pos: c.pos, radius: CORE.radius, alive: true });
  for (const d of sim.dropships) if (shipUp(d)) out.push({ key: d, pos: d.pos, radius: DROPSHIP.radius, alive: true });
  return out;
}

/** Into overdrive (the button, with the meter full), and while it's on: the lock, and the clock. */
export function stepOverdrive(sim: Sim, input: SimInput, dt: number): void {
  if (input.ultraPressed && sim.canOverdrive) {
    sim.ultra = 0;
    sim.overdrive = OVERDRIVE.time;
    sim.heat = 0;
    sim.overheated = false;
    sim.lock = null;
    if (!sim.walker && sim.arsenal.owned.includes('buster')) sim.equip('buster');
    sim.emit({ type: 'overdrive' });
  }
  if (sim.overdrive <= 0) return;
  if (sim.overdrive <= dt) {
    endOverdrive(sim);
    return;
  }
  sim.overdrive -= dt;
  const options = lockables(sim);
  const eye = sim.aimFrom();
  // Locked on: it stays on that one till it's gone (or it's been out of sight a while)
  if (sim.lock) {
    const now = options.find((o) => o.key === sim.lock!.key);
    if (now) {
      sim.lock = now;
      sim.lockLost = inSight(eye, now.pos, sim.solids, now.radius) ? 0 : sim.lockLost + dt;
      if (sim.lockLost < OVERDRIVE.lostAfter && Math.hypot(now.pos.x - eye.x, now.pos.y - eye.y, now.pos.z - eye.z) <= OVERDRIVE.range * 1.2) return;
    }
    sim.lock = null;
  }
  const next = pickLock(eye, lookDir(sim.player.yaw, sim.player.pitch), options, sim.solids);
  if (next) {
    sim.lock = next;
    sim.lockLost = 0;
    sim.emit({ type: 'locked', at: { ...next.pos } });
  }
}

/** Out of overdrive (its time's up, or you went down). */
export function endOverdrive(sim: Sim): void {
  if (sim.overdrive <= 0 && !sim.lock) return;
  sim.overdrive = 0;
  sim.lock = null;
  sim.emit({ type: 'overdriveEnd' });
}

/** A shot fired in overdrive: it homes in, and it hits hard. */
export function overdriven(shot: Shot): void {
  shot.seek = true;
  shot.power = { other: OVERDRIVE.power, boss: OVERDRIVE.bossPower };
}

/** The blaster cools (a moment after the last bolt); overheated, it vents all the way down first. The Ultra Blast comes back. */
export function stepHeat(sim: Sim, dt: number): void {
  sim.sinceBolt += dt;
  if (sim.overheated) {
    sim.heat = Math.max(0, sim.heat - HEAT.vent * dt);
    if (sim.heat === 0) {
      sim.overheated = false;
      sim.emit({ type: 'vented' });
    }
  } else if (sim.sinceBolt > HEAT.coolDelay) sim.heat = Math.max(0, sim.heat - HEAT.cool * dt);
  if (sim.blastWait > 0) {
    sim.blastWait = Math.max(0, sim.blastWait - dt);
    if (sim.blastWait === 0) sim.emit({ type: 'blastReady' });
  }
}

/** Fire held: the blaster fires bolts automatically (other weapons, a press at a time). The Ultra Blast's own button. */
export function handleFire(sim: Sim, input: SimInput, dt: number): void {
  if (sim.viewports) {
    handleViewportGun(sim, input, dt);
    return;
  }
  stepHeat(sim, dt);
  stepOverdrive(sim, input, dt);
  // (your hands are full: fire puts it down)
  if (sim.heldToy || sim.handful) {
    if (input.firePressed) useIllusion(sim);
    return;
  }
  if (input.blastPressed) {
    if (sim.blastWait > 0) sim.emit({ type: 'blastWait' });
    else {
      const was = sim.arsenal.equipped;
      sim.arsenal.equipped = 'buster'; // (whatever's in hand: the blast is the Ultra Gun's)
      fire(sim, 2);
      sim.arsenal.equipped = was;
      sim.blastWait = sim.blastCooldown;
    }
  }
  if (sim.arsenal.equipped === 'buster' ? input.firePressed || input.fireHeld : input.firePressed) fire(sim);
}

export function fireBubble(sim: Sim): void {
  if (sim.fireCooldown > 0 || sim.bubbles.length >= BUBBLE.maxOnScreen) return;
  if (!spend(sim.arsenal)) {
    sim.emit({ type: 'noEnergy' });
    return;
  }
  const look = sim.aim();
  const c = sim.chest();
  sim.bubbles.push(createBubble({ x: c.x + look.x * 0.6, y: c.y, z: c.z + look.z * 0.6 }, look));
  sim.fireCooldown = 0.25;
  sim.emit({ type: 'fire' });
}

/** Bubble Bombs bounce along, and burst on what they touch: everything close by gets splashed. */
export function updateBubbles(sim: Sim, dt: number): void {
  const targets = sim.hittables();
  for (let i = sim.bubbles.length - 1; i >= 0; i--) {
    const b = sim.bubbles[i];
    if (!stepBubble(b, dt, sim.solids, targets, sim.water)) continue;
    sim.bubbles.splice(i, 1);
    sim.emit({ type: 'bubbleBurst', at: { ...b.pos } });
    for (const k of splashed(b.pos, targets)) sim.hitTarget(k, BUBBLE.damage, 'bubble', { ...b.pos });
  }
}

export function fireSpark(sim: Sim): void {
  if (sim.fireCooldown > 0) return;
  sim.fireCooldown = 0.2;
  if (!sim.ring) {
    if (!spend(sim.arsenal)) {
      sim.emit({ type: 'noEnergy' });
      return;
    }
    sim.ring = createRing(sim.chest());
    sim.emit({ type: 'ringUp' });
    sim.emit({ type: 'fire' });
  } else if (sim.ring.mode === 'orbit') {
    const look = sim.aim();
    const c = sim.chest();
    throwRing(sim.ring, { x: c.x + look.x * 0.5, y: c.y + look.y * 0.5, z: c.z + look.z * 0.5 }, look);
    sim.emit({ type: 'ringThrown' });
    sim.emit({ type: 'fire' });
  }
}

/** The Spark Ring: moves, zaps what it touches, eats enemy shots. */
export function updateRing(sim: Sim, dt: number): void {
  const r = sim.ring;
  if (!r) return;
  const end = stepRing(r, dt, sim.chest(), sim.solids);
  if (end) {
    sim.ring = null;
    sim.emit({ type: 'ringGone', at: { ...r.pos } });
    return;
  }
  for (const e of sim.enemies) {
    if (e.alive && !e.under && ringTouches(r, e.pos, e.radius) && ringMayHit(r, e)) sim.hitEnemy(e, RING.damage, { ...e.pos });
  }
  if (sim.boss?.ray?.sun && ringTouches(r, sim.boss.ray.sun.pos, RAY.last.radius)) batSun(sim, true);
  const b = sim.boss;
  if (b && tangible(b) && ringTouches(r, bossCentre(b), bossRadius(b)) && ringMayHit(r, b)) sim.hitBoss(RING.damage, 'spark', bossCentre(b));
  for (let i = sim.enemyShots.length - 1; i >= 0; i--) {
    const s = sim.enemyShots[i];
    if (!ringTouches(r, s.pos, 0.2)) continue;
    sim.enemyShots.splice(i, 1);
    sim.emit({ type: 'blocked', at: { ...s.pos } });
  }
}

export function fireLine(sim: Sim): void {
  if (!sim.tools.has('rayLine') || sim.line || sim.lineCooldown > 0 || sim.dying > 0) return;
  const eye = sim.eye();
  const look = lookDir(sim.player.yaw, sim.player.pitch);
  const anchors = sim.level.anchors ?? [];
  const small = sim.enemies.filter((e) => e.alive && !e.under);
  const i = sim.lineAim();
  if (i < 0 && sim.lineBuffer === 0 && (sim.level.anchors?.length ?? 0) > 0) {
    // Nothing locked yet: hold the press a moment (it fires the moment a hook locks)
    sim.lineBuffer = LINE.buffer;
    return;
  }
  sim.lineBuffer = 0;
  sim.lineCooldown = LINE.cooldown;
  if (i < 0) {
    // Nothing to grab: it flicks out as far as it goes (or to the wall) and snaps back
    const r = sim.lineRange;
    const far = { x: eye.x + look.x * r, y: eye.y + look.y * r, z: eye.z + look.z * r };
    const s = sim.sight(eye, far);
    sim.emit({ type: 'lineFired', from: eye, to: s.clear ? far : s.at, yank: false, miss: true });
    return;
  }
  if (i < anchors.length) {
    // The rail yard's anchors swing you: the rope's as long as you are from it now (reeling in to its length)
    const c = sim.chest(), a = anchors[i];
    sim.line = { to: { ...a }, t: 0, ...(sim.level.swingAnchors ? { swing: { len: Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) } } : {}) };
    if (sim.level.swingAnchors) {
      sim.grind = null;
      sim.player.airJumps = sim.player.maxAirJumps;
      sim.emit({ type: 'swingStart', at: { ...a } });
    }
    sim.emit({ type: 'lineFired', from: eye, to: { ...anchors[i] }, yank: false });
    return;
  }
  // MESH's loose end: a good pull on it
  const b = sim.boss, ends = i - anchors.length - small.length;
  if (ends === 0 && b) {
    const at = meshCentre(b);
    sim.emit({ type: 'lineFired', from: eye, to: at, yank: true });
    sim.hitBoss(99, 'buster', at);
    return;
  }
  // A knit wall's: all of it comes undone
  if (ends > 0) {
    const k = looseThreads(sim.web!)[ends - 1];
    k.pulled = 0;
    sim.emit({ type: 'lineFired', from: eye, to: { ...k.spec.thread }, yank: true });
    sim.emit({ type: 'web', what: 'pulled', at: { ...k.spec.thread } });
    return;
  }
  // A machine: yanked to you
  const e = small[i - anchors.length];
  const from = { ...e.pos };
  const p = sim.player.pos;
  const fl = Math.hypot(look.x, look.z) || 1;
  const f = { x: look.x / fl, y: 0, z: look.z / fl };
  const ground: Enemy['kind'][] = ['hopper', 'rammer', 'sentry', 'warden', 'splitter', 'burrower'];
  const y = ground.includes(e.kind) || KIN_WALKS(e.kind) ? p.y + (e.kind === 'warden' ? 0.8 : 0.6) : p.y + 1;
  // Out in front of you, but short of a wall if there's one closer
  let reach = LINE.yankTo;
  for (const b of sim.solids) {
    const t = rayVsBox({ x: p.x, y, z: p.z }, f, b, reach);
    if (t !== null) reach = Math.max(LINE.yankMin, t - e.radius - 0.2);
  }
  e.pos = { x: p.x + f.x * reach, y, z: p.z + f.z * reach };
  e.spawn = { ...e.pos }; // a drone hovers about its spawn: it's here now
  e.vel = { x: 0, y: 0, z: 0 };
  e.dazed = LINE.yankDaze;
  sim.emit({ type: 'lineFired', from: eye, to: from, yank: true });
  sim.hitEnemy(e, LINE.yankDamage, e.pos);
}

/** Being pulled along the Ray Line: straight at the anchor, until you're there, stuck, or jump off. */
export function pullLine(sim: Sim, input: SimInput, dt: number): ReturnType<typeof stepPlayer> {
  const p = sim.player;
  const l = sim.line!;
  l.t += dt;
  if (l.swing) return swingLine(sim, input, dt);
  const chest = sim.chest();
  const d = { x: l.to.x - chest.x, y: l.to.y - chest.y, z: l.to.z - chest.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
  const step = Math.min(LINE.speed * dt, len);
  const before = { ...p.pos };
  moveAndCollide(p.pos, bodyOf(p), { x: dir.x * step, y: dir.y * step, z: dir.z * step }, sim.solids);
  const moved = Math.hypot(p.pos.x - before.x, p.pos.y - before.y, p.pos.z - before.z);
  p.grounded = false;
  p.vel = { x: dir.x * LINE.speed, y: dir.y * LINE.speed, z: dir.z * LINE.speed };
  if (len - step < LINE.arrive || l.t > LINE.maxTime || input.jumpPressed || moved < step * 0.2) {
    // Let go: a hop, and the double jump back
    sim.line = null;
    p.vel = { x: dir.x * LINE.speed * 0.3, y: LINE.hop, z: dir.z * LINE.speed * 0.3 };
    p.airJumps = p.maxAirJumps;
    p.jumping = false;
    sim.emit({ type: 'lineEnd' });
  }
  return { jumped: false, airJumped: false, landed: false, landSpeed: 0, slid: false, splash: null };
}

/** Swinging on the Ray Line: a pendulum from the anchor (the rope reels in to its length); push the swing
 *  with the stick; jump to let go (with a kick, and your double jump back), or land on something. */
export function swingLine(sim: Sim, input: SimInput, dt: number): ReturnType<typeof stepPlayer> {
  const p = sim.player, l = sim.line!, sw = l.swing!;
  const none = { jumped: false, airJumped: false, landed: false, landSpeed: 0, slid: false, splash: null };
  const off = 1.2; // (the rope's on his chest)
  const let_go = (jumped: boolean) => {
    sim.line = null;
    if (jumped) p.vel = { x: p.vel.x * SWING.boost, y: Math.max(p.vel.y * SWING.boost, 0) + SWING.kick, z: p.vel.z * SWING.boost };
    p.airJumps = p.maxAirJumps;
    p.jumping = false;
    p.flung = true; // (you keep the swing's speed through the air)
    sim.lineCooldown = LINE.cooldown;
    sim.emit({ type: 'lineEnd' });
  };
  if ((input.jumpPressed && l.t > 0.05) || (input.linePressed && l.t > 0.05) || l.t > SWING.maxTime) { // (not the press that fired it)
    let_go(input.jumpPressed);
    return { ...none, jumped: input.jumpPressed };
  }
  sw.len = Math.max(SWING.len, sw.len - SWING.reel * dt);
  // Gravity, and a push from the stick (along where you're looking)
  const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
  p.vel = {
    x: p.vel.x + (f.x * input.moveZ + r.x * input.moveX) * SWING.push * dt,
    y: p.vel.y - sim.tuning.gravity * dt,
    z: p.vel.z + (f.z * input.moveZ + r.z * input.moveX) * SWING.push * dt,
  };
  const before = { ...p.pos };
  const res = moveAndCollide(p.pos, bodyOf(p), { x: p.vel.x * dt, y: p.vel.y * dt, z: p.vel.z * dt }, sim.solids);
  const landed = res.hitY && p.vel.y < 0;
  if (res.hitX) p.vel.x = 0;
  if (res.hitY) p.vel.y = 0;
  if (res.hitZ) p.vel.z = 0;
  // The rope: no further than its length from the anchor (the outward part of your speed goes)
  const c = { x: p.pos.x, y: p.pos.y + off, z: p.pos.z };
  const d = { x: c.x - l.to.x, y: c.y - l.to.y, z: c.z - l.to.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  if (len < sw.len) sw.len = Math.max(SWING.take, len); // (the slack taken up)
  if (len > sw.len) {
    const n = { x: d.x / len, y: d.y / len, z: d.z / len };
    const want = { x: l.to.x + n.x * sw.len, y: l.to.y + n.y * sw.len - off, z: l.to.z + n.z * sw.len };
    moveAndCollide(p.pos, bodyOf(p), { x: want.x - p.pos.x, y: want.y - p.pos.y, z: want.z - p.pos.z }, sim.solids);
    const out = p.vel.x * n.x + p.vel.y * n.y + p.vel.z * n.z;
    if (out > 0) p.vel = { x: p.vel.x - n.x * out, y: p.vel.y - n.y * out, z: p.vel.z - n.z * out };
  }
  p.grounded = false;
  sim.fallTop = p.pos.y;
  // Feet on something: you're down, let go
  if (landed || (l.t > 0.2 && Math.hypot(p.pos.x - before.x, p.pos.y - before.y, p.pos.z - before.z) < 1e-4)) let_go(false);
  return none;
}

/** The Edge Blade: cuts, the lunge, and parries. */
export function updateBlade(sim: Sim, input: SimInput, dt: number): void {
  if (!sim.tools.has('edgeBlade')) return;
  const s = sim.blade;
  const p = sim.player;
  // Pressed mid-slide or mid-dash: a sword dash (the slide carries on a little longer for it)
  const dashing = p.slide > 0 || (p.dash > 0 && sim.clipDash.t > 0);
  const swept = trySweep(s, dashing, !!input.meleePressed);
  if (swept) {
    if (p.slide > 0) p.slide = Math.max(p.slide, BLADE.sweepTime * 0.6);
    sim.emit({ type: 'swordDash' });
  }
  const out = stepBlade(s, dt, !!input.meleePressed && !swept, !!input.meleeHeld);
  if (out.ready) sim.emit({ type: 'bladeReady' });
  const eye = sim.eye();
  const targets: { at: Vec3; hit: (dmg: number, blow?: Blow) => void; key: unknown; radius: number }[] = [];
  for (const e of sim.enemies) if (e.alive && !e.under) targets.push({ at: e.pos, radius: e.radius, key: e, hit: (d, blow) => sim.hitEnemy(e, d, { ...e.pos }, undefined, false, blow) });
  const b = sim.boss;
  if (b && tangible(b)) {
    const c = bossCentre(b);
    // Where the blade meets him: the side of him facing you
    const dx = eye.x - c.x, dz = eye.z - c.z, l = Math.hypot(dx, dz) || 1;
    const at = { x: c.x + (dx / l) * bossRadius(b), y: c.y, z: c.z + (dz / l) * bossRadius(b) };
    targets.push({ at: c, radius: bossRadius(b), key: b, hit: (d) => sim.hitBoss(d, 'buster', at) });
  }
  (sim.range?.targets ?? []).forEach((t, i) => {
    if (t.up) targets.push({ at: t.pos, radius: RANGE.radius, key: t, hit: () => hitRangeTarget(sim, i, true, t.pos) });
  });
  if (sim.ball) targets.push({ at: sim.ball.pos, radius: BALL.radius, key: sim.ball, hit: () => punt(sim, lookDir(p.yaw, p.pitch), BALL.blade) });
  for (const x of bossExtras(sim)) if (x.alive) targets.push({ at: x.pos, radius: x.radius, key: x.key, hit: (d) => x.hit(d) });
  for (const c of sim.cores) if (c.state === 'here') targets.push({ at: c.pos, radius: CORE.radius, key: c, hit: (d) => sim.hitCore(c, d, c.pos) });
  if (out.swing !== null) {
    sim.emit({ type: 'swing', combo: out.swing });
    if (out.swing === 2) sim.waveIn = BLADE.waveDelay;
    const dmg = BLADE.damage[out.swing];
    // The second cut launches; the third, the overhead, spikes what's in the air
    const blow: Blow = out.swing === 1 ? 'launch' : out.swing === 2 ? 'spike' : 'cut';
    for (const t of targets) {
      if (!inCut(eye, p.yaw, t.at, BLADE.reach, t.radius)) continue;
      sim.emit({ type: 'bladeHit', at: { ...t.at } });
      t.hit(dmg, blow);
    }
    // Barricades in reach
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (let k = 0.6; k <= BLADE.reach; k += 0.5) {
      if (chipBarricade(sim, { x: eye.x + fx * k, y: p.pos.y + 1, z: eye.z + fz * k }, BLADE.breakDamage)) break;
    }
  }
  // The overhead's coming down: off goes its wave, from in front of him at chest height, straight ahead
  if (sim.waveIn > 0) {
    sim.waveIn -= dt;
    if (sim.waveIn <= 0 && sim.hp > 0) {
      const c = sim.chest();
      const dir = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
      const at = { x: c.x + dir.x * 0.7, y: p.pos.y + 1.0, z: c.z + dir.z * 0.7 };
      sim.slashWaves.push({ pos: at, dir, yaw: p.yaw, t: 0, hit: new Set() });
      sim.emit({ type: 'slashWave', at: { ...at }, yaw: p.yaw });
    }
  }
  for (let i = sim.slashWaves.length - 1; i >= 0; i--) {
    const w = sim.slashWaves[i];
    const from = { ...w.pos };
    w.t += dt;
    const to = { x: from.x + w.dir.x * BLADE.waveSpeed * dt, y: from.y, z: from.z + w.dir.z * BLADE.waveSpeed * dt };
    // A wall stops it (a barricade takes a chip as it does)
    const s = sim.sight(from, to);
    w.pos = s.clear ? to : { x: s.at!.x - w.dir.x * 0.05, y: from.y, z: s.at!.z - w.dir.z * 0.05 };
    for (const t of targets) {
      if (w.hit.has(t.key) || !waveCuts(w, from, t.at, t.radius)) continue;
      w.hit.add(t.key);
      sim.emit({ type: 'bladeHit', at: { ...t.at } });
      t.hit(BLADE.waveDamage, 'cut');
    }
    if (!s.clear || w.t >= BLADE.waveLife) {
      if (!s.clear) chipBarricade(sim, s.at!, BLADE.breakDamage * 2);
      sim.slashWaves.splice(i, 1);
      sim.emit({ type: 'slashWaveEnd', at: { ...w.pos }, wall: !s.clear });
    }
  }
  if (out.lunge) {
    p.dash = BLADE.lungeTime;
    p.dashVel = { x: -Math.sin(p.yaw) * BLADE.lungeSpeed, z: -Math.cos(p.yaw) * BLADE.lungeSpeed };
    p.slide = 0;
    sim.emit({ type: 'lunge' });
  }
  if (s.lunge > 0) {
    const c = sim.chest();
    for (const t of targets) {
      if (s.lungeHit.has(t.key) || Math.hypot(t.at.x - c.x, t.at.y - c.y, t.at.z - c.z) > 1.3 + t.radius) continue;
      s.lungeHit.add(t.key);
      sim.emit({ type: 'bladeHit', at: { ...t.at } });
      t.hit(BLADE.lungeDamage, 'lunge');
    }
  }
  // A sword dash cuts what you dash through, once each
  if (s.sweep > 0) {
    const c = sim.chest();
    for (const t of targets) {
      if (s.sweepHit.has(t.key) || Math.hypot(t.at.x - c.x, t.at.y - c.y, t.at.z - c.z) > 1.5 + t.radius) continue;
      s.sweepHit.add(t.key);
      sim.emit({ type: 'bladeHit', at: { ...t.at } });
      t.hit(BLADE.sweepDamage, 'cut');
    }
  }
  // RAY's last sun: in reach, facing it, mid-swing
  if (parrying(s)) batSun(sim, false);
  // Parry: shots just in front of you, early in a swing, go back where they came from; in a sword
  // dash, shots from any side, a little further off
  if (parrying(s)) {
    const c = sim.chest();
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const all = s.sweep > 0;
    for (let i = sim.enemyShots.length - 1; i >= 0; i--) {
      const sh = sim.enemyShots[i];
      const dx = sh.pos.x - c.x, dy = sh.pos.y - c.y, dz = sh.pos.z - c.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > (all ? BLADE.sweepReach : BLADE.parryReach)) continue;
      if (!all && d > 0.5 && (dx * fx + dz * fz) / Math.hypot(dx, dz) < Math.cos(BLADE.cone)) continue;
      sim.enemyShots.splice(i, 1);
      // Back at whoever fired it (if it's still there), as hard as an Ultra Blast and then some
      const f = sh.from;
      const dir = f && f.alive && !f.under ? { x: f.pos.x - sh.pos.x, y: f.pos.y - sh.pos.y, z: f.pos.z - sh.pos.z } : { x: -sh.vel.x, y: -sh.vel.y, z: -sh.vel.z };
      // (RAY's suns go back in its eye)
      const eye = sim.boss?.ray && tangible(sim.boss) ? bossCentre(sim.boss) : null;
      if (eye) Object.assign(dir, { x: eye.x - sh.pos.x, y: eye.y - sh.pos.y, z: eye.z - sh.pos.z });
      const back = createShot(sh.pos, dir, 2);
      back.power = { other: PARRY.power, boss: 1 };
      back.parried = true;
      sim.shots.push(back);
      sim.emit({ type: 'parried', at: { ...sh.pos }, back: !!f?.alive });
    }
  }
}
