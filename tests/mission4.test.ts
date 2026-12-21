// Mission 4: RAY's tower (up it on its stairs, floor by floor, past its spotters; CULL deleting the floors
// behind you; off the tower is a fall), the fight on its top floor (its lens, its perches, the mirrors, the
// sun, cover it breaks) and the Ray Line.
import { describe, expect, it } from 'vitest';
import { BOSS_TOUGHNESS, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { type Box, v3 } from '../src/game/collision';
import { DRONE, MINE, createEnemy, damageEnemy } from '../src/game/enemies';
import { LINE } from '../src/game/line';
import { TUNING, createPlayer, stepPlayer } from '../src/game/player';
import { RAY, hopTime, rayEye, rayOpen } from '../src/game/ray';
import { COVER, MIRROR, type SimInput, Sim } from '../src/game/sim';
import { SPOTTER } from '../src/game/spotter';
import { HAULER } from '../src/levels/hauler';
import { CATWALK, CRADLE, DAIS, FLOOR_CULLS, FLOORS, LEDGE, MEZZANINE, MIRRORS, MISSION4, STAIRS, STEP, STOREY, TOWER, TOWER_TOP } from '../src/levels/mission4';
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

/** Walks to (x, z) in a straight line, looking where it's going (a little down); `jump`: jumps as it sets off. */
function walk(sim: Sim, x: number, z: number, jump = false) {
  const events = [];
  for (let i = 0; i < 120 * 8; i++) {
    const p = sim.player.pos;
    const dx = x - p.x, dz = z - p.z;
    if (Math.hypot(dx, dz) < 0.2) break;
    sim.player.yaw = Math.atan2(-dx, -dz);
    sim.player.pitch = -0.3;
    sim.step({ ...idle, moveZ: 1, jumpPressed: jump && i === 0, jumpHeld: jump && i < 60 }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** Up a flight of stairs (STAIRS): in at the foot, up to the landing, round, up to the floor above. */
function climb(sim: Sim, s: { c: number; r: number }) {
  const { c, r } = s;
  return [[c + 1.5, r + 11.5], [c + 1.5, r + 10.5], [c + 1.5, r + 1.5], [c + 3.5, r + 1.5], [c + 3.5, r + 10.5], [c + 3.5, r + 11.5]].flatMap(([x, z]) => walk(sim, x, z));
}

/** The ledge floor (7): from the head of the stairs, out of the east window, up the ledge (its gaps jumped),
 *  along the north side (down into the cradle and up out of it, a gap), in at the north window, to the foot
 *  of the stairs up (north-west). */
function ledgeWay(sim: Sim) {
  const x = LEDGE.x0 + 0.5, z = LEDGE.z0 + 0.5;
  return [
    ...walk(sim, 36.5, 35.5),
    ...walk(sim, x, 35.5),
    ...walk(sim, x, 28.4),
    ...walk(sim, x, 25.4, true),
    ...walk(sim, x, 15.4),
    ...walk(sim, x, 12.4, true),
    ...walk(sim, x, z),
    ...walk(sim, 29.5, z),
    ...walk(sim, CRADLE.x0 + 1.5, z),
    ...run(sim, 0.4), // (down in it)
    ...walk(sim, CRADLE.x0 - 1.5, z, true),
    ...walk(sim, 20.4, z),
    ...walk(sim, 17.4, z, true),
    ...walk(sim, 15.5, z),
    ...walk(sim, 15.5, 7.5),
    ...walk(sim, 15.5, 19.5),
    ...walk(sim, 10.5, 19.5),
  ];
}

/** Where you come up onto RAY's floor: the head of the stairs, south-east. */
const STAIR_HEAD = () => v3(STAIRS.se.c + 3.5, TOWER_TOP, STAIRS.se.r + 11.5);

/** Awake on its floor, past its cinematic, you at the head of the stairs. */
function fight() {
  const sim = mission();
  sim.player.pos = STAIR_HEAD();
  run(sim, 0.05);
  expect(sim.cinema).toBe(true);
  run(sim, RAY.cine.end + 0.3);
  expect(sim.boss!.mode).toBe('idle');
  return sim;
}

/** A mirror's middle, on the floor (in the level's order). */
const mirrorAt = (i: number) => ({ ...MISSION4.boss!.mirrors![i] });
/** The mirror right in front of where it starts. */
const FRONT = () => MISSION4.boss!.mirrors!.findIndex((m) => m.x === MIRRORS[0][0] + 0.5 && m.z === MIRRORS[0][1] + 0.5);

/** On the floor, along the line from its lens (seen from above) through `p`, `by` metres past `p`. */
function past(sim: Sim, p: { x: number; z: number }, by: number) {
  const e = rayEye(sim.boss!);
  const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
  return v3(p.x + (dx / d) * by, TOWER_TOP, p.z + (dz / d) * by);
}

/** Its pillars (cover), by their middles. */
const pillars = () => {
  const out = new Map<string, Box>();
  for (const b of MISSION4.blocks) if (b.group?.startsWith(COVER)) out.set(b.group, b);
  return [...out.values()].map((b) => v3((b.min.x + b.max.x) / 2, TOWER_TOP, (b.min.z + b.max.z) / 2));
};

/** In the open, in its sight, from where it starts: out past the dais, south-west. */
const OPEN = () => v3(14.5, TOWER_TOP, 33.5);

describe('the tower', () => {
  it('has RAY on its top floor, lines for every trigger, a note, a checkpoint on every floor', () => {
    expect(MISSION4.boss?.kind).toBe('ray');
    expect(MISSION4.boss!.pos.y).toBe(TOWER_TOP);
    expect(TOWER_TOP).toBe((FLOORS - 1) * STOREY);
    for (const t of MISSION4.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION4.notes![0].id]).toBeDefined();
    expect(MISSION4.checkpoints.length).toBe(FLOORS);
    // One a floor, in order up
    const ys = MISSION4.checkpoints.map((c) => c.spawn.y).sort((a, b) => a - b);
    ys.forEach((y, i) => expect(y).toBeCloseTo(i * STOREY));
  });

  it('a step up the stairs is no trouble; a ledge twice the height is', () => {
    const at = (h: number): Box[] => [
      { min: v3(-5, -1, -5), max: v3(5, 0, 5) },
      { min: v3(-5, 0, -5), max: v3(5, h, -1) },
    ];
    for (const [h, up] of [[STEP, true], [STEP * 2, false]] as const) {
      const p = createPlayer(v3(0, 0, 0));
      for (let i = 0; i < 50; i++) stepPlayer(p, { moveX: 0, moveZ: 1, jumpHeld: false, jumpPressed: false }, DT, at(h), TUNING);
      expect(p.pos.y > 0.01).toBe(up);
    }
  });

  it('you can climb it from the street to RAY: every floor, its stairs in another corner, the planks over the split', () => {
    const sim = mission();
    sim.invuln = 1e9;
    const ev = [
      ...[[25.5, 52], [21.5, 45], [21.5, 37], [21.5, 34.5], [14.5, 34.5], [14.5, 19.5]].flatMap(([x, z]) => walk(sim, x, z)),
      ...climb(sim, STAIRS.nw),
      // The trading floor: across the front of the core
      ...[[12.5, 22.5], [32.5, 22.5]].flatMap(([x, z]) => walk(sim, x, z)),
      ...climb(sim, STAIRS.ne),
      ...[[29.5, 19.5], [29.5, 10.5], [15.5, 10.5], [15.5, 19.5]].flatMap(([x, z]) => walk(sim, x, z)),
      ...climb(sim, STAIRS.nw),
      ...[[14.5, 20.5], [14.5, 35.5]].flatMap(([x, z]) => walk(sim, x, z)),
      ...climb(sim, STAIRS.sw),
      ...[[29.5, 35.5], [29.5, 19.5]].flatMap(([x, z]) => walk(sim, x, z)),
      ...climb(sim, STAIRS.ne),
      // The balcony's broken on the south side: jump it
      ...walk(sim, 34.5, 32.5),
      ...walk(sim, 21.5, 32.5),
      ...walk(sim, 15, 32.5, true),
      ...walk(sim, 14.5, 35.5),
      ...climb(sim, STAIRS.sw),
      // The gutted floor: over the planks (looking at them)
      ...[[14.5, 35.5], [16.5, 35.5], [16.5, 22.5], [24.5, 22.5], [26.5, 25.5], [29.5, 25.5], [29.5, 35.5]].flatMap(([x, z]) => walk(sim, x, z)),
      ...climb(sim, STAIRS.se),
      ...ledgeWay(sim),
      ...climb(sim, STAIRS.nw),
      // The plant room: along the floor, under the catwalk, round to the stairs
      ...[[12.5, 23.5], [18.5, 23.5], [18.5, 36.5], [32.5, 36.5]].flatMap(([x, z]) => walk(sim, x, z)),
      ...climb(sim, STAIRS.se),
    ];
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    const fired = ev.filter((e) => e.type === 'trigger').map((e) => ('id' in e ? e.id : ''));
    expect(fired).toEqual(['street', 'lobby', 'trading', 'offices', 'servers', 'atrium', 'balcony', 'gutted', 'ledge', 'plant']);
    expect(ev.filter((e) => e.type === 'checkpoint').length).toBe(FLOORS);
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'RAY' });
    expect(sim.player.pos.y).toBeCloseTo(TOWER_TOP);
  });

  it('the planks over the split are only there while you look at them', () => {
    const plank = MISSION4.blocks.find((b) => b.watched)!;
    expect(plank).toBeDefined();
    expect(plank.max.y).toBeCloseTo(6 * STOREY);
  });

  it('off the tower is a fall: back to the checkpoint, not down on the street', () => {
    const sim = mission();
    // On the gutted floor, its south wall gone: off the edge
    sim.player.pos = v3(12.5, 6 * STOREY, 35.5);
    run(sim, 0.1);
    const ev = [...walk(sim, 12.5, 42), ...run(sim, 2)];
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(sim.player.pos.y).toBeGreaterThan(6 * STOREY - 1);
  });

  it("dropping into the atrium off the balcony (a floor down) isn't", () => {
    const sim = mission();
    sim.player.pos = v3(23.5, 5 * STOREY + 1.5, 26.5); // over the hole (clear of the trees)
    const ev = run(sim, 2);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(4 * STOREY, 0);
  });

  it('CULL deletes the floors behind you: two floors down and more, whole', () => {
    const at: Record<string, number> = { balcony: 5, gutted: 6, ledge: 7, plant: 8 };
    for (const [id, groups] of Object.entries(FLOOR_CULLS)) {
      expect(MISSION4.triggers!.some((t) => t.id === id)).toBe(true);
      for (const g of groups) expect(Number(g.slice(3))).toBeLessThanOrEqual(at[id] - 2);
    }
    const sim = mission();
    sim.player.pos = v3(25.5, 5 * STOREY, 33.5);
    run(sim, 0.1);
    const before = sim.solids.length;
    sim.cullGroup('lvl0');
    run(sim, 0.05);
    expect(sim.solids.length).toBeLessThan(before);
    expect(sim.solids.some((b) => (b as { group?: string }).group === 'lvl0')).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(5 * STOREY); // (you're fine)
  });
});

/** The one on the roof across the alley, looking in at the offices (floor 2). */
const alley = (sim: Sim) => sim.enemies.find((k) => k.kind === 'spotter' && k.pos.x > TOWER.x1 + 1 && k.pos.y > STOREY && k.pos.y < 3 * STOREY)!;

/** The spotters, from the street up. */
const spotters = () => MISSION4.enemies.filter((e) => e.kind === 'spotter').sort((a, b) => a.pos.y - b.pos.y);

describe("RAY's spotters", () => {
  it('there are ten on the way up, and each sweeps floor you can stand on', () => {
    expect(spotters().length).toBe(10);
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    for (const e of sim.enemies.filter((k) => k.kind === 'spotter')) {
      const s = e.spot!;
      const ground = MISSION4.enemies.find((k) => k.pos.x === e.spawn.x && k.pos.z === e.spawn.z && k.pos.y === e.spawn.y)!.ground!;
      for (const off of [-s.arc / 2, 0, s.arc / 2]) {
        const yaw = s.yaw0 + off;
        const x = e.pos.x - Math.sin(yaw) * s.reach, z = e.pos.z - Math.cos(yaw) * s.reach;
        const under = MISSION4.blocks.some((b) => Math.abs(b.max.y - ground) < 0.05 && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z);
        expect(under, `${e.pos.x},${e.pos.y},${e.pos.z} at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
      }
    }
  });

  it('one sees you in its beam, the alarm wakes what sleeps near it, and RAY fires down the beam', () => {
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    const spot = sim.enemies.filter((k) => k.kind === 'spotter').sort((a, b) => a.pos.y - b.pos.y)[0];
    const sleepers = sim.enemies.filter((k) => k.waiting);
    const near = sleepers.filter((k) => Math.hypot(k.spawn.x - spot.pos.x, k.spawn.z - spot.pos.z) < SPOTTER.alarmRange && Math.abs(k.spawn.y - spot.pos.y) < 30);
    const far = sleepers.filter((k) => !near.includes(k));
    expect(near.length).toBeGreaterThan(0);
    expect(far.length).toBeGreaterThan(0);
    sim.player.pos = v3(spot.spot!.gaze.x, 0, spot.spot!.gaze.z);
    let ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'spotted')).toBe(true);
    const alarm = ev.find((e) => e.type === 'alarm');
    expect(alarm && 'woke' in alarm && alarm.woke.length).toBeGreaterThan(0);
    // (Nothing else to get in the way)
    for (const k of sim.enemies) if (k !== spot) k.alive = false;
    const hp = sim.hp;
    ev = run(sim, SPOTTER.lockTime + 0.1);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: true });
    expect(sim.hp).toBe(hp - SPOTTER.damage);
  });

  it("a few shots and it's gone", () => {
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    const spot = sim.enemies.find((k) => k.kind === 'spotter')!;
    for (let i = 0; i < SPOTTER.hp - 1; i++) expect(damageEnemy(spot, 1)).toBe('hit');
    expect(damageEnemy(spot, 1)).toBe('killed');
  });

  it('the one across the alley sees in through the office windows', () => {
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    for (const k of sim.enemies) if (k.kind !== 'spotter') k.alive = false;
    const e = alley(sim);
    expect(e.pos.x).toBeGreaterThan(TOWER.x1 + 1);
    expect(e.spot!.gaze.x).toBeLessThan(TOWER.x1);
    sim.player.pos = v3(e.spot!.gaze.x, 2 * STOREY, e.spot!.gaze.z);
    expect(run(sim, 0.05).some((k) => k.type === 'spotted')).toBe(true);
  });

  it("can't see through a floor", () => {
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    const e = alley(sim);
    // On the floor under it, right where its beam would land
    expect(sim.sight(e.pos, v3(e.spot!.gaze.x, 1.1, e.spot!.gaze.z)).clear).toBe(false);
  });
});

describe("RAY's floor", () => {
  it('a mezzanine it starts on, a dais, eight mirrors, pillars; its perches up and down it', () => {
    const sim = mission();
    const b = sim.boss!;
    const r = b.ray!;
    expect(b.pos.y).toBeCloseTo(TOWER_TOP + MEZZANINE.top);
    expect(r.mirrors).toHaveLength(8);
    expect(r.perches.length).toBeGreaterThanOrEqual(4);
    expect(new Set(r.perches.map((p) => p.y.toFixed(1))).size).toBeGreaterThanOrEqual(3); // (at different heights)
    expect(pillars().length).toBeGreaterThanOrEqual(5);
    const dais = MISSION4.blocks.filter((k) => k.min.x >= DAIS.x0 - 0.01 && k.max.x <= DAIS.x1 + 1.01 && k.max.y > TOWER_TOP + 0.01 && k.max.y <= TOWER_TOP + 4 * STEP + 0.01);
    expect(dais.length).toBeGreaterThan(0);
    // The floor's big: much more than the old 6x6 roof
    const span = Math.max(...b.arena.map((p) => p.x)) - Math.min(...b.arena.map((p) => p.x));
    expect(span).toBeGreaterThan(25);
  });
});

describe('RAY', () => {
  it('wakes when you come up the stairs onto its floor', () => {
    const sim = mission();
    sim.player.pos = STAIR_HEAD();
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
    sim.player.pos = OPEN();
    expect(sim.sight(rayEye(sim.boss!), sim.chest()).clear).toBe(true);
    const hp = sim.hp;
    const ev = tillShot(sim, 8);
    const kinds = ev.map((e) => e.type);
    expect(kinds).toContain('spotted');
    expect(kinds.indexOf('rayAim')).toBeGreaterThan(kinds.indexOf('spotted'));
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: true });
    expect(sim.hp).toBe(hp - RAY.snipeDamage);
    expect(sim.boss!.ray!.look).toBe('cool'); // venting: its iris open
  });

  it("can't see you right under its mezzanine", () => {
    const sim = fight();
    const b = sim.boss!;
    sim.player.pos = v3(b.pos.x + 1, TOWER_TOP, TOWER.z0 + MEZZANINE.z1 - TOWER.z0 + 2.5);
    expect(sim.sight(rayEye(b), sim.chest()).clear).toBe(false);
  });

  it('step off the line once it has stopped dead, and the shot misses', () => {
    const sim = fight();
    sim.player.pos = OPEN();
    const hp = sim.hp;
    let ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 800 && !ev.some((e) => e.type === 'rayAim'); i++) ev = run(sim, DT);
    expect(sim.boss!.ray!.look).toBe('aim');
    sim.player.pos = v3(OPEN().x + 2, TOWER_TOP, OPEN().z); // two steps aside
    ev = run(sim, RAY.commit[0] + 0.1);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    expect(sim.hp).toBe(hp);
  });

  it('run across its line and the beam trails behind you: it misses', () => {
    const b = createBoss(MISSION4.boss!);
    b.mode = 'idle';
    const r = b.ray!;
    let x = b.pos.x + 6;
    const feet = () => ({ x, y: b.pos.y, z: b.pos.z + 7 });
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

  /** In its sight just in front of a pillar, and the spot behind it. */
  function byPillar(sim: Sim) {
    const b = sim.boss!;
    for (const c of pillars()) {
      const front = past(sim, c, -2.2);
      const behind = past(sim, c, 2);
      sim.player.pos = front;
      const seen = sim.sight(rayEye(b), sim.chest());
      sim.player.pos = behind;
      const hid = sim.sight(rayEye(b), sim.chest());
      if (seen.clear && !hid.clear && 'group' in hid && hid.group?.startsWith(COVER)) return { front, behind };
    }
    throw new Error('no pillar to hide behind');
  }

  it('its shot carries on down the line it stopped on: the pillar it hits breaks', () => {
    const sim = fight();
    const { front, behind } = byPillar(sim);
    sim.player.pos = front; // the line through you runs on into the pillar
    let ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 600 && !ev.some((e) => e.type === 'rayAim'); i++) ev = run(sim, DT);
    expect(sim.boss!.ray!.look).toBe('aim');
    sim.player.pos = behind;
    const hp = sim.hp;
    ev = run(sim, RAY.commit[0] + 0.1);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    const broke = ev.find((e) => e.type === 'broken');
    expect(broke && 'group' in broke && broke.group.startsWith(COVER)).toBe(true);
    expect(sim.hp).toBe(hp);
  });

  it('hide from it too long and it lobs flares where you are', () => {
    const sim = fight();
    sim.player.pos = byPillar(sim).behind;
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
    sim.player.pos = v3(b.pos.x + 1.5, b.pos.y, b.pos.z - 1);
    const from = { ...b.pos };
    const hp = sim.hp;
    const ev = run(sim, RAY.closeTime + RAY.pulseWarn + 0.2);
    expect(ev.some((e) => e.type === 'rayPulse')).toBe(true);
    expect(ev.some((e) => e.type === 'rayHop')).toBe(true);
    expect(sim.hp).toBeLessThanOrEqual(hp - RAY.pulseDamage);
    run(sim, hopTime(b.ray!) + 0.1);
    expect(Math.hypot(b.pos.x - from.x, b.pos.z - from.z)).toBeGreaterThan(3);
  });

  it('after a couple of shots it hops to another perch (a long way takes longer, and goes higher)', () => {
    const sim = fight();
    const b = sim.boss!;
    const from = { ...b.pos };
    b.ray!.shots = RAY.shotsPerPerch[0];
    const ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'rayHop')).toBe(true);
    const r = b.ray!;
    const far = Math.hypot(r.hopTo.x - r.hopFrom.x, r.hopTo.z - r.hopFrom.z);
    expect(hopTime(r)).toBeCloseTo(RAY.hopTime + far * RAY.hopPerMetre);
    let top = 0;
    for (let t = 0; t < hopTime(r) + 0.1; t += DT) {
      run(sim, DT);
      top = Math.max(top, b.pos.y);
    }
    expect(top).toBeGreaterThan(Math.max(r.hopFrom.y, r.hopTo.y) + RAY.hopArc * 0.9);
    expect(b.mode).toBe('idle');
    expect(Math.hypot(b.pos.x - from.x, b.pos.z - from.z)).toBeGreaterThan(3);
    expect(r.perches.some((p) => Math.abs(p.x - b.pos.x) < 0.01 && Math.abs(p.y - b.pos.y) < 0.01 && Math.abs(p.z - b.pos.z) < 0.01)).toBe(true);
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
    sim.player.pos = OPEN();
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

/** Behind the mirror right in front of where it starts: it sees you in the mirror. */
const BEHIND_MIRROR = (sim: Sim) => past(sim, mirrorAt(FRONT()), 1.8);

describe("RAY's mirrors", () => {
  it('eight stand on its floor, solid, none on a perch', () => {
    const sim = fight();
    const r = sim.boss!.ray!;
    r.mirrors.forEach((m, i) => {
      expect(m.pos.y).toBeCloseTo(TOWER_TOP);
      expect(m.pos.x).toBeCloseTo(mirrorAt(i).x);
      expect(MIRRORS.some(([x, z]) => m.pos.x === x + 0.5 && m.pos.z === z + 0.5)).toBe(true);
      expect(r.perches.every((p) => Math.hypot(p.x - m.pos.x, p.z - m.pos.z) > 2.5)).toBe(true);
      expect(sim.solids.some((b) => (b as { group?: string }).group === `${MIRROR}${i}` && m.pos.x > b.min.x && m.pos.x < b.max.x && m.pos.z > b.min.z && m.pos.z < b.max.z)).toBe(true);
    });
  });

  it("behind a bright mirror it still sees you; its shot comes back off it into its lens: hurt, blinded, open", () => {
    const sim = fight();
    const b = sim.boss!;
    sim.player.pos = BEHIND_MIRROR(sim);
    expect(sim.sight(rayEye(b), sim.chest())).toMatchObject({ clear: false, mirror: FRONT() });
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
    r.mirrors[FRONT()].scorch = RAY.mirror.scorch;
    sim.player.pos = BEHIND_MIRROR(sim);
    expect(sim.sight(rayEye(b), sim.chest())).toMatchObject({ clear: false, mirror: FRONT() });
    const ev = run(sim, RAY.hideLimit[0] + RAY.flareTime + 0.3);
    expect(ev.some((e) => e.type === 'spotted')).toBe(false);
    expect(ev.some((e) => e.type === 'rayFlares')).toBe(true);
    sim.player.pos = v3(b.pos.x + 1, TOWER_TOP, MEZZANINE.z1 + 2.5); // (under its mezzanine, out of the way)
    const ev2 = run(sim, RAY.mirror.scorch);
    expect(ev2.some((e) => e.type === 'mirrorBright')).toBe(true);
    expect(r.mirrors[FRONT()].scorch).toBeLessThanOrEqual(0);
  });

  it('a mirror behind you does nothing for you: the shot finds you first', () => {
    const sim = fight();
    const b = sim.boss!;
    // Between it and a mirror (in the open, the mirror at your back)
    const i = MIRRORS.findIndex((_, k) => {
      sim.player.pos = past(sim, mirrorAt(k), -2);
      return sim.sight(rayEye(b), sim.chest()).clear;
    });
    expect(i).toBeGreaterThanOrEqual(0);
    sim.player.pos = past(sim, mirrorAt(i), -2);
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
    sim.player.pos = BEHIND_MIRROR(sim);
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
    sim.player.pos = v3(b.pos.x + 1, TOWER_TOP, MEZZANINE.z1 + 2.5); // out of its sight, so it doesn't start shooting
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
    ev = run(sim, RAY.focus.rise + 4);
    const burns = ev.filter((e) => e.type === 'sunBurn');
    expect(burns.length).toBeGreaterThan(3);
    expect(burns.some((e) => 'hit' in e && e.hit)).toBe(true);
    expect(sim.hp).toBeLessThan(hp);
    // ...and it ends, and it hunts again
    ev = run(sim, RAY.focus.time);
    expect(ev.some((e) => e.type === 'rayFocusEnd')).toBe(true);
    expect(b.mode === 'idle' || b.mode === 'hop').toBe(true);
  });

  it('it finds you up on the dais too', () => {
    const sim = halfway();
    run(sim, RAY.focus.first + RAY.focus.rise + 0.2);
    sim.player.pos = v3((DAIS.x0 + DAIS.x1 + 1) / 2 + 2, TOWER_TOP + 4 * STEP, (DAIS.z0 + DAIS.z1 + 1) / 2);
    const hp = sim.hp;
    run(sim, 5);
    expect(sim.hp).toBeLessThan(hp);
  });

  it('lead the spot onto it and it burns its own feet: hurt, dazed, open', () => {
    const sim = halfway();
    const b = sim.boss!;
    // Down off its mezzanine, onto the floor, for this
    b.pos = { ...b.ray!.perches.find((p) => Math.abs(p.y - TOWER_TOP) < 0.01)! };
    run(sim, RAY.focus.first + RAY.focus.rise + 0.5);
    expect(b.mode).toBe('focus');
    // Stand just past it: the spot comes straight through it to you
    const f = b.ray!.focus!;
    const dx = b.pos.x - f.spot.x, dz = b.pos.z - f.spot.z, d = Math.hypot(dx, dz);
    sim.player.pos = v3(b.pos.x + (dx / d) * 1.6, b.pos.y, b.pos.z + (dz / d) * 1.6);
    const hp = b.hp;
    const ev = run(sim, 6);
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
  it('the first time up the stairs: you face it across the floor; it turns, locks on and fires one past you', () => {
    const sim = mission();
    sim.player.pos = STAIR_HEAD();
    run(sim, 0.05);
    expect(sim.cinema).toBe(true);
    const b = sim.boss!;
    // Out on its floor, facing it
    const p = sim.player;
    for (const k of ['x', 'y', 'z'] as const) expect(p.pos[k]).toBeCloseTo(MISSION4.boss!.stand![k], 2);
    expect(Math.cos(p.yaw - Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z))).toBeGreaterThan(0.99);
    const hp = sim.hp;
    const ev = run(sim, RAY.cine.end);
    expect(ev.filter((e) => e.type === 'spotted').length).toBeGreaterThan(0);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    expect(sim.hp).toBe(hp);
    expect(sim.cinema).toBe(false);
    expect(b.mode).toBe('idle');
    // No shooting it in the meantime
    expect(b.hp).toBe(RAY.hp);
  });

  it('a retry goes straight to the fight', () => {
    const sim = fight();
    sim.hurt(999, sim.player.pos, true);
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
    // It still flicks out (so you know it's there), but grabs nothing: after a moment waiting for a lock (LINE.buffer)
    const ev = [...run(other, DT, { linePressed: true }), ...run(other, LINE.buffer + 0.05)];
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

describe('the new floors', () => {
  it('the trading floor: the core stands between the stairs; across its front is in sight of a spotter', () => {
    const y = STOREY;
    const core = MISSION4.blocks.find((b) => b.min.y < y + 1 && b.max.y > y + 5 && b.min.x <= 15 && b.max.x >= 29 && b.min.z <= 7 && b.max.z >= 22);
    expect(core).toBeDefined();
    const sim = new Sim(MISSION4, () => 0.5, [], { tools: [] });
    const hung = sim.enemies.filter((k) => k.kind === 'spotter' && k.pos.y > y && k.pos.y < y + STOREY && k.pos.x < TOWER.x1);
    expect(hung.length).toBe(2);
  });

  it('the ledge floor: no way through inside; out on the ledge and back in, and off it is a fall', () => {
    const sim = mission();
    sim.invuln = 1e9;
    const y = 7 * STOREY;
    sim.player.pos = v3(STAIRS.se.c + 3.5, y, STAIRS.se.r + 11.5);
    run(sim, 0.1);
    // Straight for the stairs up, inside: the rubble stops you
    walk(sim, 15.5, 19.5);
    expect(sim.player.pos.x).toBeGreaterThan(25);
    sim.player.pos = v3(STAIRS.se.c + 3.5, y, STAIRS.se.r + 11.5);
    run(sim, 0.1);
    const ev = ledgeWay(sim);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(y);
    expect(Math.hypot(sim.player.pos.x - 10.5, sim.player.pos.z - 19.5)).toBeLessThan(0.5);
    // The cradle hangs under the ledge (a drop in, a hop out)
    const cradle = MISSION4.blocks.find((b) => b.min.x === CRADLE.x0 && b.max.y < y - 0.5 && b.max.y > y - 2)!;
    expect(cradle).toBeDefined();
    // Off the ledge: a fall
    sim.player.pos = v3(LEDGE.x1 + 0.5, y, 30.5);
    run(sim, 0.1);
    expect([...walk(sim, 44, 30.5), ...run(sim, 3)].some((e) => e.type === 'pit')).toBe(true);
    // And the spotters on the roofs next door look at the ledge
    const next = new Sim(MISSION4, () => 0.5, [], { tools: [] }).enemies.filter((k) => k.kind === 'spotter' && Math.abs(k.pos.y - (y + 2.7)) < 0.5);
    expect(next.length).toBe(2);
  });

  it('the plant room: up the steps onto the catwalk, along it and down the far end, past its gun', () => {
    const sim = mission();
    sim.invuln = 1e9;
    const y = 8 * STOREY;
    sim.player.pos = v3(STAIRS.nw.c + 3.5, y, STAIRS.nw.r + 11.5);
    run(sim, 0.1);
    const C = CATWALK;
    const z = C.z0 + 1;
    // (Each hop, then a moment to land)
    const hop = (x: number) => [...walk(sim, x, z, true), ...run(sim, 0.4)];
    const ev = [...walk(sim, 13.5, z), ...hop(15), ...hop(17), ...hop(C.x0 + 1)];
    expect(sim.player.pos.y).toBeCloseTo(y + C.top, 1);
    ev.push(...walk(sim, C.x1, z), ...walk(sim, C.x1, C.z1));
    expect(sim.player.pos.y).toBeCloseTo(y + C.top, 1);
    ev.push(...walk(sim, C.x1, C.z1 + 3), ...walk(sim, STAIRS.se.c + 1.5, STAIRS.se.r + 11.5));
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(y, 1);
    expect(MISSION4.enemies.some((e) => e.kind === 'sentry' && Math.abs(e.pos.y - (y + C.top)) < 1.5)).toBe(true);
    expect(MISSION4.enemies.filter((e) => e.kind === 'mine' && e.pos.y > y).length).toBe(3);
    expect(MISSION4.pickups.some((k) => k.big && k.pos.y > y + C.top - 0.1 && k.pos.y < y + C.top + 2)).toBe(true);
  });

  it('the city stands close round the tower, down to the street', () => {
    expect(MISSION4.scenery!.city).toBeDefined();
    expect(MISSION4.scenery!.street!.y).toBeLessThan(0);
    expect(MISSION4.scenery!.skyline).toBe(false);
  });
});
