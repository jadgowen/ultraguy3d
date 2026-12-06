// Mission 4: RAY's gaze (it sweeps, locks on, fires; cover and its blind spot under the tower), the fight
// on the tower top (its lens, its perches, cover it breaks) and the Ray Line.
import { describe, expect, it } from 'vitest';
import { BOSS_TOUGHNESS, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { v3 } from '../src/game/collision';
import { DRONE, MINE, createEnemy, damageEnemy } from '../src/game/enemies';
import { LINE } from '../src/game/line';
import { RAY, rayEye, rayOpen } from '../src/game/ray';
import { COVER, MIRROR, SPAN, SPAN_AIM, type SimInput, Sim } from '../src/game/sim';
import { SPOTTER } from '../src/game/spotter';
import { HAULER } from '../src/levels/hauler';
import { MISSION4, MISSION4_SOURCE, GORGE, TOWER_TOP } from '../src/levels/mission4';
import { MISSION4 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: string[] = []) {
  const sim = new Sim(MISSION4, () => 0.5, [], { tools: tools as never });
  for (const e of sim.enemies) {
    // just RAY
    e.alive = false;
    e.waiting = false;
  }
  return sim;
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** Awake on its roof, past its cinematic, you standing on the roof too. */
function fight() {
  const sim = mission();
  sim.player.pos = v3(17, TOWER_TOP, 7);
  run(sim, 0.05);
  expect(sim.cinema).toBe(true);
  run(sim, RAY.cine.end + 0.3);
  expect(sim.boss!.mode).toBe('idle');
  return sim;
}

describe('the canyon', () => {
  it("has RAY on its tower, a gaze route, and lines for every trigger", () => {
    expect(MISSION4.boss?.kind).toBe('ray');
    expect(MISSION4.boss!.pos.y).toBe(TOWER_TOP);
    expect(MISSION4.gaze!.length).toBe(6);
    for (const t of MISSION4.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION4.notes![0].id]).toBeDefined();
    expect(MISSION4.checkpoints.length).toBe(6);
  });

  it('every ledge up the back is out of its sight: the tower is in the way', () => {
    const sim = mission();
    const eye = rayEye(sim.boss!);
    const ledges = MISSION4.blocks.filter((b) => b.kind === 'platform');
    expect(ledges.length).toBeGreaterThan(5);
    for (const l of ledges) {
      const chest = { x: (l.min.x + l.max.x) / 2, y: l.max.y + 1.1, z: (l.min.z + l.max.z) / 2 };
      expect(sim.sight(eye, chest).clear).toBe(false);
    }
  });
});

describe("RAY's gaze", () => {
  it('sweeps to you in the open, locks on, and fires', () => {
    const sim = mission();
    const g = MISSION4.gaze![1].pos;
    sim.player.pos = v3(g.x, 0, g.z);
    expect(sim.sight(rayEye(sim.boss!), sim.chest()).clear).toBe(true);
    const hp = sim.hp;
    const ev = run(sim, 2.5 + RAY.lockTime[0] + 0.2);
    expect(ev.some((e) => e.type === 'spotted')).toBe(true);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: true });
    expect(sim.hp).toBe(hp - RAY.snipeDamage);
  });

  it('get out of its line before it fires, and it loses you', () => {
    const sim = mission();
    const g = MISSION4.gaze![1].pos;
    sim.player.pos = v3(g.x, 0, g.z);
    let ev = run(sim, 2.5);
    expect(ev.some((e) => e.type === 'spotted')).toBe(true);
    expect(sim.boss!.ray!.look).toBe('lock');
    // Under the tower: it can't see straight down
    sim.player.pos = v3(21, 0, 19);
    const hp = sim.hp;
    ev = run(sim, RAY.lose + 0.2);
    expect(ev.some((e) => e.type === 'unseen')).toBe(true);
    expect(sim.hp).toBe(hp);
  });

  it("never sees you right under its tower", () => {
    const sim = mission();
    sim.player.pos = v3(21, 0, 19);
    const ev = run(sim, 20);
    expect(ev.some((e) => e.type === 'spotted')).toBe(false);
  });
});

describe('RAY', () => {
  it('wakes when you climb onto its roof', () => {
    const sim = mission();
    sim.player.pos = v3(17, TOWER_TOP, 7);
    const ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'RAY' });
  });

  it('its iris is shut while it hunts (shots glance off); open while it aims and while it vents', () => {
    const sim = fight();
    const b = sim.boss!;
    b.ray!.look = 'sweep';
    expect(damageBoss(b, 1, 'buster', b.pos)).toBe('guarded');
    b.ray!.look = 'cool';
    expect(rayOpen(b)).toBe(true);
    expect(damageBoss(b, 1, 'buster', b.pos)).toBe('hit');
    expect(b.hp).toBeCloseTo(RAY.hp - BOSS_TOUGHNESS);
  });

  it('hunts you down in the open, locks on, stops dead, and fires down the line', () => {
    const sim = fight();
    sim.player.pos = v3(21, TOWER_TOP, 11); // in the open, off its line to the pillars and mirrors
    const hp = sim.hp;
    const ev = run(sim, 4);
    const kinds = ev.map((e) => e.type);
    expect(kinds).toContain('spotted');
    expect(kinds.indexOf('rayAim')).toBeGreaterThan(kinds.indexOf('spotted'));
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: true });
    expect(sim.hp).toBe(hp - RAY.snipeDamage);
    expect(sim.boss!.ray!.look).toBe('cool'); // venting: its iris open
  });

  it('step off the line once it has stopped dead, and the shot misses', () => {
    const sim = fight();
    sim.player.pos = v3(21, TOWER_TOP, 11);
    const hp = sim.hp;
    let ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 400 && !ev.some((e) => e.type === 'rayAim'); i++) ev = run(sim, DT);
    expect(sim.boss!.ray!.look).toBe('aim');
    sim.player.pos = v3(19, TOWER_TOP, 11); // two steps aside
    ev = run(sim, RAY.commit[0] + 0.1);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    expect(sim.hp).toBe(hp);
  });

  it('run across its line and the beam trails behind you: it misses', () => {
    const b = createBoss(MISSION4.boss!);
    b.mode = 'idle';
    const r = b.ray!;
    let x = b.pos.x + 6;
    const feet = () => ({ x, y: b.pos.y, z: b.pos.z - 7 });
    r.gaze = { ...feet(), y: feet().y + 1.1 };
    r.look = 'lock';
    r.lookT = 0;
    r.burstLeft = 1;
    let shot: { hit: boolean } | null = null;
    for (let i = 0; i < 120 * 2 && !shot; i++) {
      x -= 7 * DT; // running flat out across
      const f = feet();
      const out = stepBoss(b, DT, { feet: f, chest: { ...f, y: f.y + 1.1 }, rng: () => 0.5 });
      shot = out.ray?.snipe ?? shot;
    }
    expect(shot).toMatchObject({ hit: false });
  });

  it('its shot carries on down the line it stopped on: the pillar it hits breaks', () => {
    const sim = fight();
    const b = sim.boss!;
    b.pos = { ...b.spawn };
    sim.player.pos = v3(21, TOWER_TOP, 14); // the line through you runs on into a pillar
    let ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 600 && !ev.some((e) => e.type === 'rayAim'); i++) ev = run(sim, DT);
    expect(sim.boss!.ray!.look).toBe('aim');
    // Out of the line, behind that pillar
    sim.player.pos = v3(25, TOWER_TOP, 9.5);
    expect(sim.sight(rayEye(b), sim.chest()).clear).toBe(false);
    const hp = sim.hp;
    ev = run(sim, RAY.commit[0] + 0.1);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    const broke = ev.find((e) => e.type === 'broken');
    expect(broke && 'group' in broke && broke.group.startsWith(COVER)).toBe(true);
    expect(sim.hp).toBe(hp);
  });

  it('hide from it too long and it lobs flares where you are', () => {
    const sim = fight();
    const b = sim.boss!;
    b.pos = { ...b.spawn };
    sim.player.pos = v3(25, TOWER_TOP, 9.5); // behind a pillar
    const hp = sim.hp;
    const ev = run(sim, RAY.hideLimit[0] + RAY.flareTime + 0.6);
    expect(ev.some((e) => e.type === 'rayFlares')).toBe(true);
    expect(ev.some((e) => e.type === 'rayBurst')).toBe(true);
    expect(sim.hp).toBe(hp - RAY.flareDamage);
  });

  it('come too close and it blasts round it, then leaps away', () => {
    const sim = fight();
    const b = sim.boss!;
    b.ray!.look = 'sweep';
    sim.player.pos = v3(b.pos.x + 1.5, TOWER_TOP, b.pos.z - 1);
    const from = { ...b.pos };
    const hp = sim.hp;
    const ev = run(sim, RAY.closeTime + RAY.pulseWarn + 0.2);
    expect(ev.some((e) => e.type === 'rayPulse')).toBe(true);
    expect(ev.some((e) => e.type === 'rayHop')).toBe(true);
    expect(sim.hp).toBeLessThanOrEqual(hp - RAY.pulseDamage);
    run(sim, RAY.hopTime + 0.1);
    expect(Math.hypot(b.pos.x - from.x, b.pos.z - from.z)).toBeGreaterThan(3);
  });

  it('after a couple of shots it hops to another perch', () => {
    const sim = fight();
    const b = sim.boss!;
    const from = { ...b.pos };
    b.ray!.shots = RAY.shotsPerPerch[0];
    const ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'rayHop')).toBe(true);
    run(sim, RAY.hopTime + 0.1);
    expect(b.mode).toBe('idle');
    expect(Math.hypot(b.pos.x - from.x, b.pos.z - from.z)).toBeGreaterThan(3);
    expect(b.pos.y).toBeCloseTo(TOWER_TOP);
  });

  it('at half health it draws itself up, then fires in bursts of three', () => {
    const sim = fight();
    const b = sim.boss!;
    b.hp = RAY.hp / 2;
    let ev = run(sim, 0.05);
    expect(b.mode).toBe('phase');
    expect(damageBoss(b, 1, 'buster', b.pos)).toBe('guarded');
    run(sim, RAY.phaseTime);
    b.ray!.focusWait = 99; // (not the sun yet)
    sim.player.pos = v3(21, TOWER_TOP, 11);
    ev = run(sim, 6);
    expect(ev.some((e) => e.type === 'rayPhase')).toBe(false); // (once only)
    const shots = ev.filter((e) => e.type === 'snipe');
    expect(shots.length).toBeGreaterThanOrEqual(3);
  });

  it('beaten, it gives the Ray Line', () => {
    const sim = fight();
    const b = sim.boss!;
    b.hp = 0.1;
    b.ray!.look = 'lock';
    damageBoss(b, 1, 'buster', b.pos);
    const ev = run(sim, RAY.dyingTime + 0.5);
    expect(ev.find((e) => e.type === 'toolGot')).toMatchObject({ id: 'rayLine' });
  });
});

/** Runs till it fires (or gives up after `max` seconds). */
function tillShot(sim: Sim, max = 6) {
  const all: ReturnType<typeof run> = [];
  for (let i = 0; i < Math.round(max / DT) && !all.some((e) => e.type === 'snipe'); i++) all.push(...run(sim, DT));
  return all;
}

/** Behind its south-west mirror, from where it starts: it sees you in the mirror. */
const BEHIND_MIRROR = () => v3(15.3, TOWER_TOP, 14);

describe("RAY's mirrors", () => {
  it('four stand on its roof, one in from each corner, solid; it has four perches, one on each edge', () => {
    const sim = fight();
    const r = sim.boss!.ray!;
    expect(r.mirrors).toHaveLength(4);
    expect(r.perches).toHaveLength(4);
    for (const m of r.mirrors) {
      expect(m.pos.y).toBeCloseTo(TOWER_TOP);
      expect(r.perches.every((p) => Math.hypot(p.x - m.pos.x, p.z - m.pos.z) > 2.5)).toBe(true);
      // Solid: its lens can't see through one (it sees you in it, though), and you can't walk through
      const s = sim.sight(rayEye(sim.boss!), { x: m.pos.x, y: m.pos.y + 1.2, z: m.pos.z });
      expect(s.clear).toBe(false);
      expect(sim.solids.some((b) => (b as { group?: string }).group?.startsWith(MIRROR) && m.pos.x > b.min.x && m.pos.x < b.max.x && m.pos.z > b.min.z && m.pos.z < b.max.z)).toBe(true);
    }
  });

  it("behind a bright mirror it still sees you; its shot comes back off it into its lens: hurt, blinded, open", () => {
    const sim = fight();
    const b = sim.boss!;
    sim.player.pos = BEHIND_MIRROR();
    expect(sim.sight(rayEye(b), sim.chest())).toMatchObject({ clear: false, mirror: 2 });
    const hp = sim.hp;
    const ev = tillShot(sim);
    expect(ev.some((e) => e.type === 'spotted')).toBe(true);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    expect(ev.find((e) => e.type === 'rayReflected')).toMatchObject({ damage: RAY.mirror.reflect });
    expect(sim.hp).toBe(hp);
    expect(b.hp).toBe(RAY.hp - RAY.mirror.reflect);
    expect(b.mode).toBe('dazed');
    expect(rayOpen(b)).toBe(true);
    run(sim, RAY.mirror.blind[0] / 2);
    expect(damageBoss(b, 1, 'buster', b.pos)).toBe('hit');
    // Then it shakes it off and leaps to another perch
    const ev2 = run(sim, RAY.mirror.blind[0] / 2 + 0.1);
    expect(ev2.some((e) => e.type === 'rayHop')).toBe(true);
  });

  it('the mirror is scorched a while: it hides you (no bouncing), and it lobs flares; then it comes bright again', () => {
    const sim = fight();
    const b = sim.boss!;
    const r = b.ray!;
    r.mirrors[2].scorch = RAY.mirror.scorch;
    sim.player.pos = BEHIND_MIRROR();
    expect(sim.sight(rayEye(b), sim.chest())).toMatchObject({ clear: false, mirror: 2 });
    const ev = run(sim, RAY.hideLimit[0] + RAY.flareTime + 0.3);
    expect(ev.some((e) => e.type === 'spotted')).toBe(false);
    expect(ev.some((e) => e.type === 'rayFlares')).toBe(true);
    sim.player.pos = v3(25, TOWER_TOP, 9.5); // (behind a pillar, out of the way)
    const ev2 = run(sim, RAY.mirror.scorch);
    expect(ev2.some((e) => e.type === 'mirrorBright')).toBe(true);
    expect(r.mirrors[2].scorch).toBeLessThanOrEqual(0);
  });

  it('a mirror behind you does nothing for you: the shot finds you first', () => {
    const sim = fight();
    const b = sim.boss!;
    // Between it and the mirror (in the open, the mirror at your back)
    sim.player.pos = v3(17.8, TOWER_TOP, 16);
    expect(sim.sight(rayEye(b), sim.chest()).clear).toBe(true);
    const hp = sim.hp;
    const ev = tillShot(sim);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: true });
    expect(ev.some((e) => e.type === 'rayReflected')).toBe(false);
    expect(sim.hp).toBe(hp - RAY.snipeDamage);
  });

  it('its own shot off a mirror can finish it', () => {
    const sim = fight();
    const b = sim.boss!;
    b.hp = RAY.mirror.reflect;
    sim.player.pos = BEHIND_MIRROR();
    const ev = [...tillShot(sim), ...run(sim, RAY.dyingTime + 0.5)];
    expect(ev.some((e) => e.type === 'bossDefeated')).toBe(true);
    expect(ev.find((e) => e.type === 'toolGot')).toMatchObject({ id: 'rayLine' });
  });
});

describe('the sun, focused', () => {
  /** At half health, drawn up, about to turn its mirrors on you. */
  function halfway() {
    const sim = fight();
    const b = sim.boss!;
    b.hp = RAY.hp / 2;
    run(sim, 0.05);
    expect(b.mode).toBe('phase');
    run(sim, RAY.phaseTime + 0.05);
    sim.player.pos = v3(25, TOWER_TOP, 9.5); // out of its sight, so it doesn't start shooting
    return sim;
  }

  it('at half health it turns its bright mirrors on you: a spot of sun chases you and burns', () => {
    const sim = halfway();
    const b = sim.boss!;
    let ev = run(sim, RAY.focus.first + 0.2);
    expect(ev.some((e) => e.type === 'rayFocus')).toBe(true);
    expect(b.mode).toBe('focus');
    expect(damageBoss(b, 1, 'buster', b.pos)).toBe('guarded'); // (its lens to the sun)
    const hp = sim.hp;
    ev = run(sim, RAY.focus.rise + 3);
    const burns = ev.filter((e) => e.type === 'sunBurn');
    expect(burns.length).toBeGreaterThan(3);
    expect(burns.some((e) => 'hit' in e && e.hit)).toBe(true);
    expect(sim.hp).toBeLessThan(hp);
    // ...and it ends, and it hunts again
    ev = run(sim, RAY.focus.time);
    expect(ev.some((e) => e.type === 'rayFocusEnd')).toBe(true);
    expect(b.mode === 'idle' || b.mode === 'hop').toBe(true);
  });

  it('lead the spot onto it and it burns its own feet: hurt, dazed, open', () => {
    const sim = halfway();
    const b = sim.boss!;
    run(sim, RAY.focus.first + RAY.focus.rise + 0.5);
    expect(b.mode).toBe('focus');
    // Stand just past it: the spot comes straight through it to you
    const f = b.ray!.focus!;
    const dx = b.pos.x - f.spot.x, dz = b.pos.z - f.spot.z, d = Math.hypot(dx, dz);
    sim.player.pos = v3(b.pos.x + (dx / d) * 1.6, TOWER_TOP, b.pos.z + (dz / d) * 1.6);
    const hp = b.hp;
    const ev = run(sim, 4);
    expect(ev.find((e) => e.type === 'raySelfBurn')).toMatchObject({ damage: RAY.focus.self });
    expect(b.hp).toBe(hp - RAY.focus.self);
    expect(['dazed', 'hop', 'idle']).toContain(b.mode);
  });

  it('it needs two bright mirrors to do it', () => {
    const sim = halfway();
    const b = sim.boss!;
    for (const m of b.ray!.mirrors.slice(1)) m.scorch = 99;
    const ev = run(sim, RAY.focus.first + 0.5);
    expect(ev.some((e) => e.type === 'rayFocus')).toBe(false);
  });
});

describe("RAY's cinematic", () => {
  it('the first time onto the roof: you face it from the north edge; it turns, locks on and fires one past you', () => {
    const sim = mission();
    sim.player.pos = v3(17, TOWER_TOP, 7);
    run(sim, 0.05);
    expect(sim.cinema).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(9);
    expect(sim.player.yaw).toBeCloseTo(Math.PI);
    const hp = sim.hp;
    const ev = run(sim, RAY.cine.end);
    expect(ev.some((e) => e.type === 'spotted')).toBe(true);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    expect(sim.hp).toBe(hp);
    expect(sim.cinema).toBe(false);
    expect(sim.boss!.mode).toBe('idle');
    // No shooting it in the meantime
    expect(sim.boss!.hp).toBe(RAY.hp);
  });

  it('a retry goes straight to the fight', () => {
    const sim = fight();
    sim.hurt(999, sim.player.pos);
    let cinema: boolean | null = null;
    for (let i = 0; i < Math.round(8 / DT) && cinema === null; i++) {
      sim.step(idle, DT);
      if (sim.drain().some((e) => e.type === 'bossIntro')) cinema = sim.cinema;
    }
    expect(cinema).toBe(false);
  });
});

describe('the Ray Line', () => {
  it('pulls you up to an anchor you aim at, and lets go with a hop', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine', 'springBoots'] });
    const a = HAULER.anchors![0];
    sim.player.pos = v3(a.x, 0, a.z - 4);
    sim.player.yaw = Math.PI; // facing +Z
    sim.player.pitch = Math.atan2(a.y - 1.55, 4);
    let ev = run(sim, DT, { linePressed: true });
    expect(ev.some((e) => e.type === 'lineFired')).toBe(true);
    expect(sim.line).not.toBeNull();
    // Pulled in until it lets go
    let ended = false;
    for (let t = 0; t < 1 && !ended; t += DT) ended = run(sim, DT).some((e) => e.type === 'lineEnd');
    expect(ended).toBe(true);
    expect(Math.hypot(sim.chest().x - a.x, sim.chest().y - a.y, sim.chest().z - a.z)).toBeLessThan(LINE.arrive + 0.6);
    expect(sim.player.vel.y).toBeGreaterThan(0);
  });

  it("does nothing without it; with nothing to aim at it misses", () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: [] });
    const a = HAULER.anchors![0];
    sim.player.pos = v3(a.x, 0, a.z - 4);
    sim.player.yaw = Math.PI;
    sim.player.pitch = Math.atan2(a.y - 1.55, 4);
    expect(run(sim, DT, { linePressed: true }).some((e) => e.type === 'lineFired')).toBe(false);
    const other = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    other.player.pos = v3(a.x, 0, a.z - 4);
    other.player.yaw = 0; // facing away
    other.player.pitch = 0;
    // It still flicks out (so you know it's there), but grabs nothing
    const ev = run(other, DT, { linePressed: true });
    expect(ev.find((e) => e.type === 'lineFired')).toMatchObject({ miss: true });
    expect(other.line).toBeNull();
    expect(other.lineAim()).toBe(-1);
  });

  it('aimed at a small machine, it yanks it to you', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    const p = sim.player.pos;
    const drone = createEnemy({ kind: 'drone', pos: v3(p.x, p.y + 1.6, p.z - 12) });
    sim.enemies.push(drone);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    const ev = run(sim, DT, { linePressed: true });
    expect(ev.find((e) => e.type === 'lineFired')).toMatchObject({ yank: true });
    expect(drone.alive).toBe(true);
    expect(Math.hypot(drone.pos.x - p.x, drone.pos.z - p.z)).toBeLessThan(LINE.yankTo + DRONE.strafe + 0.1);
  });

  it("a yanked machine lands out of reach, dazed a moment: it can't hurt you, then it's itself again", () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    const p = sim.player.pos;
    const hopper = createEnemy({ kind: 'hopper', pos: v3(p.x, p.y + 0.6, p.z - 12) });
    sim.enemies.push(hopper);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    run(sim, DT, { linePressed: true });
    const d = Math.hypot(hopper.pos.x - p.x, hopper.pos.z - p.z);
    expect(d).toBeGreaterThan(MINE.blast); // (out past a mine's blast too)
    expect(d).toBeLessThanOrEqual(LINE.yankTo + 0.01);
    expect(hopper.dazed).toBeGreaterThan(0);
    // Dazed: put it right on top of you, and it still doesn't hurt
    const hp = sim.hp;
    hopper.pos = v3(p.x, p.y + 0.6, p.z);
    run(sim, LINE.yankDaze * 0.8);
    expect(sim.hp).toBe(hp);
    run(sim, LINE.yankDaze);
    expect(hopper.dazed).toBe(0);
  });

  it('a yanked machine stops short of a wall between you', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    const p = sim.player.pos;
    const drone = createEnemy({ kind: 'drone', pos: v3(p.x, p.y + 1.6, p.z - 12) });
    sim.enemies.push(drone);
    const wall = { kind: 'wall' as const, min: v3(p.x - 3, p.y - 1, p.z - 3.2), max: v3(p.x + 3, p.y + 1.2, p.z - 3) }; // low: the line sees over it, a drone (held at chest height) does not
    (sim.solids as typeof wall[]).push(wall);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    run(sim, DT, { linePressed: true });
    expect(drone.pos.z).toBeGreaterThan(wall.max.z);
  });
});

/** The spotters, south (where you come in) first. */
const spotters = () => MISSION4.enemies.filter((e) => e.kind === 'spotter').sort((a, b) => b.pos.z - a.pos.z);

describe("RAY's spotters", () => {
  it('there are six, and each sweeps ground you can stand on', () => {
    expect(spotters().length).toBe(6);
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    for (const e of sim.enemies.filter((k) => k.kind === 'spotter')) {
      const s = e.spot!;
      for (const off of [-s.arc / 2, 0, s.arc / 2]) {
        const yaw = s.yaw0 + off;
        const x = e.pos.x - Math.sin(yaw) * s.reach, z = e.pos.z - Math.cos(yaw) * s.reach;
        // Inside the canyon, not inside the canyon walls
        expect(x).toBeGreaterThan(2);
        expect(x).toBeLessThan(40);
        const wall = MISSION4.blocks.some((b) => b.kind === 'wall' && b.max.y > 20 && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z);
        expect(wall).toBe(false);
      }
    }
  });

  it('one sees you in its beam, the alarm wakes what sleeps near it, and RAY fires down the beam', () => {
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    const spot = sim.enemies.filter((k) => k.kind === 'spotter').sort((a, b) => b.pos.z - a.pos.z)[0];
    const sleepers = sim.enemies.filter((k) => k.waiting);
    const near = sleepers.filter((k) => Math.hypot(k.spawn.x - spot.pos.x, k.spawn.z - spot.pos.z) < SPOTTER.alarmRange);
    const far = sleepers.filter((k) => Math.hypot(k.spawn.x - spot.pos.x, k.spawn.z - spot.pos.z) > SPOTTER.alarmRange);
    expect(near.length).toBeGreaterThan(0);
    expect(far.length).toBeGreaterThan(0);
    sim.player.pos = v3(spot.spot!.gaze.x, 0, spot.spot!.gaze.z);
    let ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'spotted')).toBe(true);
    const alarm = ev.find((e) => e.type === 'alarm');
    expect(alarm && 'woke' in alarm && alarm.woke.length).toBe(near.length);
    expect(near.every((k) => k.alive && !k.waiting)).toBe(true);
    expect(far.every((k) => !k.alive && k.waiting)).toBe(true);
    // (Nothing else to get in the way)
    for (const k of sim.enemies) if (k !== spot) k.alive = false;
    const hp = sim.hp;
    ev = run(sim, SPOTTER.lockTime + 0.1);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: true });
    expect(sim.hp).toBe(hp - SPOTTER.damage);
  });

  it("never sees you right under its mast, and a few shots and it's gone", () => {
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    for (const k of sim.enemies) if (k.kind !== 'spotter') k.alive = false;
    const spot = sim.enemies.filter((k) => k.kind === 'spotter').sort((a, b) => b.pos.z - a.pos.z)[0];
    sim.player.pos = v3(spot.pos.x + 0.8, 0, spot.pos.z + 0.8);
    expect(run(sim, 20).some((e) => e.type === 'spotted')).toBe(false);
    for (let i = 0; i < SPOTTER.hp - 1; i++) expect(damageEnemy(spot, 1)).toBe('hit');
    expect(damageEnemy(spot, 1)).toBe('killed');
  });

  it('the one on the rim watches the ledges up the back', () => {
    const rim = spotters().find((e) => e.pos.y > 20)!;
    expect(rim).toBeDefined();
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    for (const k of sim.enemies) if (k.kind !== 'spotter') k.alive = false;
    // On the middle ledge, where its beam lands
    const e = sim.enemies.find((k) => k.kind === 'spotter' && k.pos.y > 20)!;
    const ledge = MISSION4.blocks.find((b) => b.kind === 'platform' && Math.abs(b.max.y - 7.2) < 0.01 && b.min.x < e.spot!.gaze.x && b.max.x > e.spot!.gaze.x)!;
    expect(ledge).toBeDefined();
    sim.player.pos = v3(e.spot!.gaze.x, ledge.max.y, (ledge.min.z + ledge.max.z) / 2);
    expect(run(sim, 0.05).some((k) => k.type === 'spotted')).toBe(true);
  });
});

describe('the bridge', () => {
  const bridge = () => MISSION4.triggers!.find((t) => t.id === 'bridge')!.areas[0];

  it('on it, RAY takes aim at it, and shoots the far part out: you go down into the gorge', () => {
    const sim = mission();
    const t = bridge();
    sim.player.pos = v3((t.min.x + t.max.x) / 2, 0, (t.min.z + t.max.z) / 2);
    let ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'spanAim')).toBe(true);
    // Run on out over it...
    const span = MISSION4.blocks.find((b) => b.group?.startsWith(SPAN))!;
    sim.player.pos = v3((span.min.x + span.max.x) / 2, 0, (span.min.z + span.max.z) / 2);
    const hp = sim.hp;
    ev = run(sim, SPAN_AIM + 2.5);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    expect(ev.some((e) => e.type === 'broken' && e.group.startsWith(SPAN))).toBe(true);
    // ...and it goes out from under you: down, but not dead
    expect(sim.player.pos.y).toBeCloseTo(GORGE, 1);
    expect(sim.hp).toBe(hp);
    // RAY's back to watching the plaza, not you
    expect(sim.boss!.ray!.look).not.toBe('lock');
    // It stays down
    (sim as unknown as { respawnAfterDeath(): void }).respawnAfterDeath();
    expect([...sim.culled].some((g) => g.startsWith(SPAN))).toBe(true);
  });

  it('there is a way from the market to RAY, with the bridge gone (Spring Boots: up 2.5 m at a time)', () => {
    const { rows, terrain, things } = MISSION4_SOURCE;
    const height = (ch: string) => {
      const t = things[ch] ? things[ch].on : ch;
      const spec = terrain[t].filter((s) => !s.group?.startsWith(SPAN));
      return spec.length ? Math.max(...spec.map((s) => s.top)) : -Infinity;
    };
    let start: [number, number] = [0, 0], goal: [number, number] = [0, 0];
    rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === 'S') start = [r, c];
      if (ch === 'R') goal = [r, c];
    }));
    const seen = new Set([start.join()]);
    const queue = [start];
    while (queue.length) {
      const [r, c] = queue.shift()!;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= rows.length || nc < 0 || nc >= rows[0].length || seen.has(`${nr},${nc}`)) continue;
        if (height(rows[nr][nc]) - height(rows[r][c]) > 2.5) continue;
        seen.add(`${nr},${nc}`);
        queue.push([nr, nc]);
      }
    }
    expect(seen.has(goal.join())).toBe(true);
  });
});
