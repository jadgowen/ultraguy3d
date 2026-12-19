import { describe, expect, it } from 'vitest';
import { type Vec3, v3 } from '../src/game/collision';
import type { Level } from '../src/game/level';
import { CRIT, OVERDRIVE, isCrit, pickLock, steer } from '../src/game/overdrive';
import { SHOT } from '../src/game/shots';
import { Sim, type SimEvent, type SimInput } from '../src/game/sim';
import { cleanKeys, cleanPad } from '../src/keys';
import { shown } from '../src/feel';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false };

/** A flat room with whatever enemies a test needs (and a wall to hide behind). */
function room(enemies: Level['enemies'] = [], walls: Level['blocks'] = []): Level {
  return {
    name: 'TEST',
    blocks: [{ kind: 'floor', min: v3(-40, -1, -40), max: v3(40, 0, 40) }, ...walls],
    spawn: v3(0, 0, 0),
    spawnYaw: 0,
    killY: -10,
    checkpoints: [],
    enemies,
    pickups: [],
    doors: [],
    water: [],
    goal: null,
    boss: null,
  };
}

function run(sim: Sim, seconds: number, input: SimInput | ((t: number) => SimInput) = idle): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(typeof input === 'function' ? input(i * DT) : input, DT);
    out.push(...sim.drain());
  }
  return out;
}

function aimAt(sim: Sim, c: Vec3) {
  const e = sim.eye();
  sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
  sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
}

const fireHeld: SimInput = { ...idle, fireHeld: true };
const goNow = (t: number): SimInput => ({ ...idle, ultraPressed: t === 0 });

describe('CRITs', () => {
  it("a hit on a machine's top, or in its back, is a CRIT; on its front, it isn't", () => {
    const c = v3(0, 2, 0);
    // Facing +z (yaw PI): a shot coming toward it from in front travels -z
    const yaw = Math.PI;
    expect(isCrit(v3(0, 2, 0.5), v3(0, 0, -1), c, 0.55, yaw)).toBe(false);
    expect(isCrit(v3(0, 2 + 0.55 * (CRIT.top + 0.1), 0.4), v3(0, 0, -1), c, 0.55, yaw)).toBe(true); // (its top)
    expect(isCrit(v3(0, 2, -0.5), v3(0, 0, 1), c, 0.55, yaw)).toBe(true); // (its back: the shot going its way)
    expect(isCrit(v3(0.5, 2, 0), v3(-1, 0, 0), c, 0.55, yaw)).toBe(false); // (its side)
  });

  it('a CRIT does double, and the hit says so (and how much, for the number that pops off it)', () => {
    const sim = new Sim(room([{ kind: 'hopper', pos: v3(0, 0.6, -8) }]));
    const e = sim.enemies[0];
    run(sim, 0.1);
    e.yaw = Math.PI; // (facing away from you: you're behind it)
    e.hp = 100;
    const ev = (sim as unknown as { hitEnemy: (e: unknown, d: number, at: Vec3, dir?: Vec3, crit?: boolean) => string }).hitEnemy(e, 1, e.pos, v3(0, 0, -1), true);
    expect(ev).toBe('hit');
    expect(e.hp).toBe(100 - CRIT.mult);
    const hit = sim.drain().find((x) => x.type === 'enemyHit');
    expect(hit).toMatchObject({ type: 'enemyHit', dmg: CRIT.mult, crit: true });
  });

  it("the numbers are the hits times ten, whole (a bolt's half a point is a 5)", () => {
    expect(shown(SHOT.damage)).toBe(5);
    expect(shown(SHOT.damage * CRIT.mult)).toBe(10);
    expect(shown(0.01)).toBe(1);
  });
});

describe('OVERDRIVE', () => {
  it('its meter fills as you deal damage (and take it), and says when it is full, once', () => {
    const sim = new Sim(room(), undefined, undefined, { tools: [] });
    expect(sim.ultra).toBe(0);
    sim.chargeUltra(0.5);
    expect(sim.ultra).toBeCloseTo(0.5);
    sim.hurt(3, null);
    expect(sim.ultra).toBeGreaterThan(0.5);
    sim.chargeUltra(1);
    sim.chargeUltra(1);
    expect(sim.ultra).toBe(1);
    expect(sim.drain().filter((e) => e.type === 'ultraReady').length).toBe(1);
  });

  it("the button does nothing till it's full; full, it's on: no heat, the meter spent", () => {
    const sim = new Sim(room());
    run(sim, 0.1, goNow);
    expect(sim.overdrive).toBe(0);
    sim.heat = 0.9;
    sim.overheated = true;
    sim.ultra = 1;
    const ev = run(sim, 0.1, goNow);
    expect(ev.some((e) => e.type === 'overdrive')).toBe(true);
    expect(sim.overdrive).toBeGreaterThan(0);
    expect(sim.ultra).toBe(0);
    expect(sim.overheated).toBe(false);
  });

  it("in overdrive the blaster never overheats, fires faster, and lasts its time; then it's over", () => {
    const sim = new Sim(room());
    sim.ultra = 1;
    run(sim, DT, goNow);
    let bolts = 0;
    const ev = run(sim, 3, (t) => ({ ...fireHeld, ultraPressed: false, firePressed: t === 0 }));
    bolts = ev.filter((e) => e.type === 'fire').length;
    expect(sim.overheated).toBe(false);
    expect(sim.heat).toBe(0);
    expect(bolts).toBeGreaterThan(3 / SHOT.cooldown); // (faster than the blaster's own rate)
    const end = run(sim, OVERDRIVE.time);
    expect(end.some((e) => e.type === 'overdriveEnd')).toBe(true);
    expect(sim.overdrive).toBe(0);
    expect(sim.lock).toBeNull();
  });

  it('locks on to the machine nearest the crosshair, and every shot goes to it, even fired away from it', () => {
    const sim = new Sim(room([{ kind: 'hopper', pos: v3(8, 0.6, -14) }, { kind: 'hopper', pos: v3(-16, 0.6, -10) }]));
    const [near, far] = sim.enemies;
    for (const e of sim.enemies) e.hp = 40;
    run(sim, 0.05);
    sim.player.yaw = 0; // looking straight up -z: the first one's 30 degrees off, the other one 58
    sim.player.pitch = 0;
    sim.ultra = 1;
    const ev = run(sim, DT * 2, goNow);
    expect(sim.lock?.key).toBe(near);
    expect(ev.some((e) => e.type === 'locked')).toBe(true);
    // Hold fire, looking straight ahead (not at it): the shots home in on it
    const before = near.hp;
    for (const e of sim.enemies) e.spawn = { ...e.pos };
    run(sim, 0.6, (t) => ({ ...fireHeld, firePressed: t === 0, moveX: 0, moveZ: 0 }));
    expect(near.hp).toBeLessThan(before - 10);
    expect(far.hp).toBe(40);
  });

  it("it stays locked on till that one's destroyed, then locks on to the next, and the shots hit hard", () => {
    const sim = new Sim(room([{ kind: 'drone', pos: v3(3, 2.5, -12) }, { kind: 'drone', pos: v3(-6, 2.5, -14) }]));
    run(sim, 0.05);
    aimAt(sim, sim.enemies[0].pos);
    sim.ultra = 1;
    run(sim, DT * 2, goNow);
    expect(sim.lock?.key).toBe(sim.enemies[0]);
    const ev = run(sim, 2.5, (t) => ({ ...fireHeld, firePressed: t === 0 }));
    expect(sim.enemies.every((e) => !e.alive)).toBe(true);
    expect(ev.filter((e) => e.type === 'locked').length).toBeGreaterThanOrEqual(1);
    const hit = ev.find((e) => e.type === 'enemyHit');
    expect(hit && hit.type === 'enemyHit' && hit.dmg! >= SHOT.damage * OVERDRIVE.power).toBe(true);
  });

  it("won't lock on to what's behind a wall, or behind you", () => {
    const wall = { kind: 'wall' as const, min: v3(-4, 0, -8), max: v3(4, 6, -7) };
    const sim = new Sim(room([{ kind: 'hopper', pos: v3(0, 0.6, -12) }, { kind: 'hopper', pos: v3(0, 0.6, 10) }], [wall]));
    const eye = sim.eye();
    const options = sim.enemies.map((e) => ({ key: e, pos: e.pos, radius: e.radius, alive: true }));
    expect(pickLock(eye, v3(0, 0, -1), options, sim.solids)).toBeNull();
  });

  it('its shots turn toward the target, fast, keeping their speed', () => {
    const v = steer(v3(0, 0, -10), v3(0, 0, 0), v3(10, 0, 0), 0.01);
    expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(10);
    expect(v.x).toBeGreaterThan(0);
    const there = steer(v3(0, 0, -10), v3(0, 0, 0), v3(0.01, 0, -5), 0.1);
    expect(there.z).toBeCloseTo(-10, 1);
  });

  it('going down ends it (the meter you had spent)', () => {
    const sim = new Sim(room(), undefined, undefined, { tools: [] });
    sim.ultra = 1;
    run(sim, DT, goNow);
    expect(sim.overdrive).toBeGreaterThan(0);
    sim.hurt(1000, null, true);
    expect(sim.overdrive).toBe(0);
    expect(sim.drain().some((e) => e.type === 'overdriveEnd')).toBe(true);
  });

  it('has its own key (Z) and pad button (D-pad up), and old saved bindings get them', () => {
    const keys = cleanKeys({ jump: ['Space'] });
    expect(keys.ultra).toEqual(['KeyZ']);
    const pad = cleanPad({ jump: ['A'] });
    expect(pad.ultra).toEqual(['UP']);
  });
});
