// Round 170: machines' shots meet your tools: quicker, they lead you, and a parry sends one back at its gun.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { PARRY } from '../src/game/blade';
import { DRONE, ENEMY_SHOT, SENTRY, createEnemy, leadAim, stepEnemy } from '../src/game/enemies';
import { REACT, airborne, ebbPoise, reeling, stepStagger, takeBlow } from '../src/game/react';
import { type SimInput, Sim } from '../src/game/sim';
import { MISSION2 } from '../src/levels/mission2';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

describe('leading', () => {
  it('straight at you with no lead; ahead of you, the way you run, with it', () => {
    const from = v3(0, 1, 0), at = v3(0, 1, -20), vel = v3(6, 0, 0);
    const straight = leadAim(from, at, vel, 20, 0);
    expect(straight.x).toBeCloseTo(0, 5);
    const led = leadAim(from, at, vel, 20, 1);
    // Where you'll be when it gets there: about 1 s at 20 m/s, so about 6 m to the side
    expect(led.x / -led.z).toBeGreaterThan(0.25);
    expect(led.x / -led.z).toBeLessThan(0.35);
  });

  it("a dash isn't followed: past a run's speed it's led as a run", () => {
    const from = v3(0, 1, 0), at = v3(0, 1, -20);
    const fast = leadAim(from, at, v3(30, 0, 0), 20, 1), run = leadAim(from, at, v3(9, 0, 0), 20, 1);
    expect(fast.x).toBeCloseTo(run.x, 5);
  });

  it('a sentry burst: the first at you, the last where you will be', () => {
    const e = createEnemy({ kind: 'sentry', pos: v3(0, 1, 0) });
    const ctx = { target: v3(0, 1, -15), targetVel: v3(7, 0, 0), solids: [], time: 0, killY: -50, rng: () => 0.5 };
    const shots = [];
    for (let t = 0; t < 4 && shots.length < 3; t += DT) {
      const s = stepEnemy(e, DT, ctx);
      if (s) shots.push(s);
    }
    expect(shots.length).toBe(3);
    expect(Math.abs(shots[0].vel.x)).toBeLessThan(0.5);
    expect(shots[2].vel.x).toBeGreaterThan(shots[1].vel.x);
    expect(shots[1].vel.x).toBeGreaterThan(shots[0].vel.x);
    expect(Math.hypot(shots[0].vel.x, shots[0].vel.y, shots[0].vel.z)).toBeCloseTo(SENTRY.shotSpeed, 3);
  });

  it("a drone's bolt is quick now: from 20 m it's on you in about a second", () => {
    expect(20 / DRONE.shotSpeed).toBeLessThanOrEqual(1);
    expect(DRONE.shotSpeed * ENEMY_SHOT.life).toBeGreaterThan(DRONE.range);
  });
});

describe('parry: return to sender', () => {
  it('a shot cut back goes at the machine that fired it, hard enough to break it', () => {
    const sim = new Sim(MISSION2, () => 0.5, [], { tools: ['edgeBlade'] as never });
    sim.enemies = [];
    for (let i = 0; i < 30; i++) { sim.step(idle, DT); sim.drain(); }
    const c = sim.chest();
    // A drone off to the front left, in the clear; its shot coming in from just in front
    const spot = [v3(-6, 2, -10), v3(6, 2, -10), v3(-4, 1, -7), v3(4, 1, -7), v3(0, 1.5, -8)].map((o) => v3(c.x + o.x, c.y + o.y, c.z + o.z)).find((q) => sim.sight({ x: c.x, y: c.y, z: c.z - 1.5 }, q).clear)!;
    expect(spot).toBeTruthy();
    const drone = createEnemy({ kind: 'drone', pos: spot });
    drone.alive = true;
    sim.enemies = [drone];
    sim.enemyShots.push({ pos: { x: c.x, y: c.y, z: c.z - 1.5 }, vel: { x: 0, y: 0, z: 20 }, life: 3, from: drone });
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    const ev = sim.drain();
    const p = ev.find((k) => k.type === 'parried') as { back?: boolean } | undefined;
    expect(p?.back).toBe(true);
    const back = sim.shots.find((s) => s.parried)!;
    expect(back).toBeTruthy();
    expect(back.power?.other).toBe(PARRY.power);
    // Pointing at the drone
    const to = { x: drone.pos.x - back.pos.x, y: drone.pos.y - back.pos.y, z: drone.pos.z - back.pos.z };
    const l = Math.hypot(to.x, to.y, to.z), v = Math.hypot(back.vel.x, back.vel.y, back.vel.z);
    expect((to.x * back.vel.x + to.y * back.vel.y + to.z * back.vel.z) / (l * v)).toBeGreaterThan(0.999);
    // ...and it breaks it
    for (let i = 0; i < 120 && drone.alive; i++) { sim.step(idle, DT); sim.drain(); }
    expect(drone.alive).toBe(false);
  });
});

describe('hit reactions', () => {
  const flat = [{ min: v3(-50, -1, -50), max: v3(50, 0, 50) }];
  const hopper = () => {
    const e = createEnemy({ kind: 'hopper', pos: v3(0, 0.5, 0) });
    e.grounded = true;
    return e;
  };
  it('enough hits in a moment stagger it: the shot it was winding up is lost', () => {
    const d = createEnemy({ kind: 'drone', pos: v3(0, 3, 0) });
    d.telegraph = 0.3;
    let r = takeBlow(d, 'bolt', v3(0, 0, -1), 0.5);
    expect(r.staggered).toBe(false);
    for (let i = 0; i < 5 && !r.staggered; i++) r = takeBlow(d, 'bolt', v3(0, 0, -1), 0.5);
    expect(r.staggered).toBe(true);
    expect(d.telegraph).toBe(0);
    expect(reeling(d)).toBe(true);
  });

  it('poise ebbs: hits spread out never stagger it', () => {
    const d = createEnemy({ kind: 'drone', pos: v3(0, 3, 0) });
    for (let i = 0; i < 10; i++) {
      expect(takeBlow(d, 'bolt', v3(0, 0, -1), 0.5).staggered).toBe(false);
      ebbPoise(d, 0.5);
    }
  });

  it('a blast knocks it back; into a wall hard, it is pinned', () => {
    const e = hopper();
    const wall = { min: v3(-5, 0, -3), max: v3(5, 4, -2) };
    takeBlow(e, 'blast', v3(0, 0, -1), 4);
    let pinned = false;
    for (let t = 0; t < 1 && !pinned; t += DT) pinned = !!stepStagger(e, DT, [...flat, wall], -50, t).pinned;
    expect(pinned).toBe(true);
    expect(e.stagger).toBeGreaterThan(REACT.pin.stagger - 0.1);
  });

  it('launched, it goes up; hits keep it up (a juggle); spiked, it slams down', () => {
    const e = hopper();
    expect(takeBlow(e, 'launch', v3(0, 0, -1), 2).launched).toBe(true);
    let top = 0;
    for (let t = 0; t < 0.4; t += DT) { stepStagger(e, DT, flat, -50, t); top = Math.max(top, e.pos.y); }
    expect(top).toBeGreaterThan(2);
    expect(airborne(e)).toBe(true);
    // Kept busy, it hangs: still up well after it'd have come down
    for (let t = 0; t < 1.2; t += DT) {
      if (Math.round(t / DT) % 12 === 0) takeBlow(e, 'bolt', v3(0, 0, -1), 0.5);
      stepStagger(e, DT, flat, -50, t);
    }
    expect(airborne(e)).toBe(true);
    takeBlow(e, 'spike', v3(0, 0, -1), 4);
    let slammed = false;
    for (let t = 0; t < 1 && !slammed; t += DT) slammed = !!stepStagger(e, DT, flat, -50, t).slammed;
    expect(slammed).toBe(true);
    expect(airborne(e)).toBe(false);
  });

  it("a warden's too heavy to launch, and a sentry's bolted down", () => {
    const w = createEnemy({ kind: 'warden', pos: v3(0, 0.75, 0) });
    expect(takeBlow(w, 'launch', v3(0, 0, -1), 2).launched).toBe(false);
    const s = createEnemy({ kind: 'sentry', pos: v3(0, 1, 0) });
    takeBlow(s, 'blast', v3(0, 0, -1), 4);
    for (let t = 0; t < 0.5; t += DT) stepStagger(s, DT, flat, -50, t);
    expect(s.pos).toEqual(v3(0, 1, 0));
  });

  it('in the sim: the second cut launches a hopper in front of you', () => {
    const sim = new Sim(MISSION2, () => 0.5, [], { tools: ['edgeBlade'] as never });
    const e = sim.enemies.filter((k) => k.kind === 'hopper').sort((a, b) => b.pos.z - a.pos.z)[0];
    sim.enemies = [e];
    e.hp = 50;
    sim.player.pos = v3(e.pos.x, 0.01, e.pos.z + 1.6);
    sim.player.yaw = 0;
    const ev: string[] = [];
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    for (let i = 0; i < Math.round(0.3 / DT); i++) { sim.step(idle, DT); ev.push(...sim.drain().map((k) => k.type)); }
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    for (let i = 0; i < Math.round(0.2 / DT); i++) { sim.step(idle, DT); ev.push(...sim.drain().map((k) => k.type)); }
    expect(ev).toContain('launched');
    expect(airborne(e)).toBe(true);
  });
});

describe('a juggle hangs, it never climbs', () => {
  it('held trigger on a launched hopper: it hangs about where it is, no higher', () => {
    const e = createEnemy({ kind: 'hopper', pos: v3(0, 0.5, 0) });
    e.grounded = true;
    const flat = [{ min: v3(-50, -1, -50), max: v3(50, 0, 50) }];
    takeBlow(e, 'launch', v3(0, 0, -1), 2);
    for (let t = 0; t < 0.35; t += DT) stepStagger(e, DT, flat, -50, t);
    const y0 = e.pos.y;
    for (let i = 0; i < 240; i++) {
      if (i % 11 === 0) takeBlow(e, 'bolt', v3(0, 0, -1), 0.5); // (a bolt every 0.09 s)
      stepStagger(e, DT, flat, -50, i * DT);
    }
    expect(e.pos.y).toBeLessThan(y0 + 0.6);
  });
});
