import { describe, expect, it } from 'vitest';
import { BOSS_TOUGHNESS, type Boss, WEAKNESS_DAMAGE, createBoss, damageBoss, startIntro, stepBoss, tangible, bossTouches } from '../src/game/boss';
import { BUBBLE, createBubble, splashed, stepBubble } from '../src/game/bubble';
import { type Box, bodyBox, v3 } from '../src/game/collision';
import { PLAYER_BODY, type PlayerInput, TUNING, createPlayer, stepPlayer } from '../src/game/player';
import { Sim, type SimInput } from '../src/game/sim';
import { TIDE, lungeLights, tideSegments } from '../src/game/tide';
import { STAGES } from '../src/levels';
import { STAGE2, STAGE2_SOURCE } from '../src/levels/stage2';

const DT = 1 / 120;
const floor: Box = { min: v3(-50, -1, -50), max: v3(50, 0, 50) };
const still: PlayerInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false };
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false };

/** Peak height of one held jump from standing, with or without water over the floor. */
function jumpPeak(water: Box[]): number {
  const p = createPlayer(v3(0, 0.3, 0));
  for (let i = 0; i < 60; i++) stepPlayer(p, still, DT, [floor], undefined, water);
  let peak = 0;
  for (let i = 0; i < 400; i++) {
    stepPlayer(p, { ...still, jumpPressed: i === 0, jumpHeld: true }, DT, [floor], undefined, water);
    peak = Math.max(peak, p.pos.y);
  }
  return peak;
}

describe('water', () => {
  const pool: Box = { min: v3(-50, 0, -50), max: v3(50, 6, 50) };

  it('makes jumps higher, like the 2D game', () => {
    expect(jumpPeak([])).toBeLessThan(1.8);
    expect(jumpPeak([pool])).toBeGreaterThan(3);
  });

  it('makes falls slower', () => {
    // Speed half a second into a fall from high up (still in the air either way)
    const deep: Box = { min: v3(-50, 0, -50), max: v3(50, 40, 50) };
    const fall = (water: Box[]) => {
      const p = createPlayer(v3(0, 30, 0));
      for (let i = 0; i < 60; i++) stepPlayer(p, still, DT, [floor], undefined, water);
      return -p.vel.y;
    };
    expect(fall([])).toBeGreaterThan(12);
    expect(fall([deep])).toBeLessThanOrEqual(TUNING.waterMaxFall);
  });

  it('reports a splash going in and coming out', () => {
    const p = createPlayer(v3(0, 0.01, 2));
    const puddle: Box = { min: v3(-5, 0, -5), max: v3(5, 2, 0) };
    const splashes: string[] = [];
    for (let i = 0; i < 240; i++) {
      const ev = stepPlayer(p, { ...still, moveZ: i < 120 ? 1 : -1 }, DT, [floor], undefined, [puddle]);
      if (ev.splash) splashes.push(ev.splash);
    }
    expect(splashes).toEqual(['in', 'out']);
  });
});

describe('SUNKEN REEF', () => {
  it('walks you through the shutter onto the walkway round the pool, and wakes Tide', () => {
    const sim = new Sim(STAGE2, () => 0.99);
    const door = STAGE2.doors[0].box;
    sim.player.pos = { x: (door.min.x + door.max.x) / 2, y: 0, z: door.max.z + 2 };
    const seen: string[] = [];
    for (let i = 0; i < 120 * 4 && !seen.includes('bossIntro'); i++) {
      sim.step({ ...idle, moveZ: 1 }, DT);
      seen.push(...sim.drain().map((e) => e.type));
    }
    expect(seen).toContain('doorLocked');
    expect(seen).toContain('bossIntro');
  });

  it('builds, with water, a door, checkpoints and Tide in his pool', () => {
    expect(STAGE2.water.length).toBeGreaterThan(0);
    expect(STAGE2.doors).toHaveLength(1);
    expect(STAGE2.checkpoints.length).toBeGreaterThanOrEqual(2);
    expect(STAGE2.boss?.kind).toBe('tide');
    expect(STAGE2.boss!.pos.y).toBe(STAGE2_SOURCE.terrain.P[1].top); // the pool's surface
    expect(STAGE2.boss!.arena.length).toBeGreaterThan(50); // his pool's cells
  });

  it("the ledge can be reached from the flooded hall, but not from the same height on dry land", () => {
    const ledgeTop = STAGE2_SOURCE.terrain['5'][0].top;
    expect(jumpPeak([])).toBeLessThan(ledgeTop - 0.5); // a dry ground jump is far short
    // In the hall: jump and double jump straight up
    const hallWater = STAGE2.water.find((w) => w.max.y > 5)!;
    const p = createPlayer({ x: (hallWater.min.x + hallWater.max.x) / 2, y: 0.01, z: (hallWater.min.z + hallWater.max.z) / 2 });
    for (let i = 0; i < 30; i++) stepPlayer(p, still, DT, STAGE2.blocks, undefined, STAGE2.water);
    let peak = 0;
    for (let i = 0; i < 400; i++) {
      stepPlayer(p, { ...still, jumpPressed: i === 0 || i === 60, jumpHeld: true }, DT, STAGE2.blocks, undefined, STAGE2.water);
      peak = Math.max(peak, p.pos.y);
    }
    expect(peak).toBeGreaterThan(ledgeTop + 0.3);
  });

  it('starts you standing on the beach', () => {
    const sim = new Sim(STAGE2, () => 0.99);
    for (let i = 0; i < 60; i++) sim.step(idle, DT);
    expect(sim.player.grounded).toBe(true);
    expect(sim.player.inWater).toBe(false);
  });
});

describe('Tide', () => {
  function tide(): Boss {
    const b = createBoss(STAGE2.boss!);
    startIntro(b);
    return b;
  }
  /** Runs until a mode starts; returns the shots fired on the way. */
  function until(b: Boss, mode: Boss['mode'], feet = v3(b.tide!.centre.x, 0.4, b.tide!.centre.z + 10), max = 20) {
    const shots = [];
    for (let i = 0; i * DT < max && b.mode !== mode; i++) shots.push(...stepBoss(b, DT, { feet, chest: { ...feet, y: feet.y + 1.1 }, rng: () => 0.5 }).shots);
    return shots;
  }

  it('rises with his bar filling, then circles under the water where he can’t be shot', () => {
    const b = tide();
    until(b, 'idle');
    expect(b.introFill).toBe(1);
    for (let i = 0; i < 120; i++) stepBoss(b, DT, { feet: v3(0, 0.4, 0), chest: v3(0, 1.5, 0), rng: () => 0.5 });
    expect(b.pos.y).toBeLessThan(b.tide!.centre.y);
    expect(tangible(b)).toBe(false);
  });

  it('surfaces to spit a fan of bubbles, and can be shot then', () => {
    const b = tide();
    until(b, 'surface');
    const shots = until(b, 'lunge');
    expect(shots.filter((s) => s.look === 'bubble')).toHaveLength(3);
  });

  it('lights the line of his lunge first, then charges along it through where you stood', () => {
    const b = tide();
    const s = () => b.tide!;
    const feet = v3(STAGE2.boss!.pos.x + 3, 0.4, STAGE2.boss!.pos.z + 6);
    until(b, 'lunge', feet);
    expect(lungeLights(b).length).toBeGreaterThan(0);
    expect(tangible(b)).toBe(false);
    const box = bodyBox(feet, PLAYER_BODY);
    let hit = false;
    for (let i = 0; i < 400 && b.mode === 'lunge'; i++) {
      stepBoss(b, DT, { feet, chest: { ...feet, y: 1.5 }, rng: () => 0.5 });
      if (bossTouches(b, box)) hit = true;
    }
    expect(hit).toBe(true);
    // Somewhere well off his line is safe
    const off = { x: s().from.x + (s().to.x - s().from.x) / 2 + 6, y: 0.4, z: s().from.z + (s().to.z - s().from.z) / 2 };
    expect(tideSegments(b).every((p) => Math.hypot(p.x - off.x, p.z - off.z) > TIDE.segmentRadius)).toBe(true);
  });

  it('is weak to the Spark Ring', () => {
    const b = tide();
    until(b, 'surface');
    for (let i = 0; i < 120; i++) stepBoss(b, DT, { feet: v3(0, 0.4, 0), chest: v3(0, 1.5, 0), rng: () => 0.5 });
    expect(tangible(b)).toBe(true);
    expect(damageBoss(b, 2, 'spark')).toBe('weak');
    expect(b.hp).toBeCloseTo(28 - WEAKNESS_DAMAGE * BOSS_TOUGHNESS);
  });

  it('beating him wins the Bubble Bomb, and the stage then reports it is done', () => {
    const sim = new Sim(STAGE2, () => 0.5);
    sim.restartAfterClear = false;
    const b = sim.boss!;
    startIntro(b);
    // Stand on the walkway and wait for him to rear up, then finish him
    sim.player.pos = { x: b.tide!.centre.x, y: 0.4, z: b.tide!.centre.z + 9 };
    sim.invuln = 999;
    let seen: string[] = [];
    for (let i = 0; i < 120 * 30 && !seen.includes('bossDefeated'); i++) {
      if (tangible(b)) {
        b.hp = 0.1;
        b.invuln = 0;
        const c = b.pos, e = sim.eye();
        sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
        sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
        sim.step({ ...idle, firePressed: true }, DT);
      } else sim.step(idle, DT);
      sim.invuln = 999;
      seen.push(...sim.drain().map((e) => e.type));
    }
    expect(seen).toContain('bossDefeated');
    seen = [];
    for (let i = 0; i < 120 * 12 && !seen.includes('stageDone'); i++) {
      sim.step(idle, DT);
      seen.push(...sim.drain().map((e) => e.type));
    }
    expect(seen).toContain('stageDone');
    expect(sim.arsenal.owned).toContain('bubble');
    expect(sim.finished).toBe(true);
  });
});

describe('Bubble Bomb', () => {
  it('bounces along the floor and keeps going', () => {
    const b = createBubble(v3(0, 1, 0), v3(0, 0, -1));
    let maxY = 0;
    for (let i = 0; i < 120; i++) {
      expect(stepBubble(b, DT, [floor], [])).toBe(false);
      maxY = Math.max(maxY, b.pos.y);
    }
    expect(b.pos.z).toBeLessThan(-8);
    expect(maxY).toBeLessThan(1.6);
    expect(b.pos.y).toBeLessThan(1.2);
  });

  it('bursts on what it touches and splashes what is close by', () => {
    const near = { pos: v3(0, 0.5, -6), radius: 0.5, alive: true };
    const beside = { pos: v3(1.2, 0.5, -6.5), radius: 0.5, alive: true };
    const far = { pos: v3(8, 0.5, -6), radius: 0.5, alive: true };
    const b = createBubble(v3(0, 0.5, 0), v3(0, 0, -1));
    let burst = false;
    for (let i = 0; i < 240 && !burst; i++) burst = stepBubble(b, DT, [floor], [near, beside, far]);
    expect(burst).toBe(true);
    expect(splashed(b.pos, [near, beside, far])).toEqual([0, 1]);
  });

  it('floats up in water instead of falling', () => {
    const water: Box = { min: v3(-50, 0, -50), max: v3(50, 10, 50) };
    const b = createBubble(v3(0, 1, 0), v3(0, 0, -1));
    for (let i = 0; i < 90; i++) stepBubble(b, DT, [floor], [], [water]);
    expect(b.pos.y).toBeGreaterThan(1.5);
  });

  it('costs 1 energy and only two at a time', () => {
    const sim = new Sim(STAGE2, () => 0.99, ['bubble']);
    sim.equip('bubble');
    for (let i = 0; i < 4; i++) {
      sim.step({ ...idle, firePressed: true }, DT);
      for (let k = 0; k < 40; k++) sim.step(idle, DT);
    }
    expect(sim.bubbles.length).toBeLessThanOrEqual(BUBBLE.maxOnScreen);
    expect(sim.arsenal.energy.bubble).toBeGreaterThanOrEqual(28 - 4);
  });
});

describe('stage select', () => {
  it('puts every stage in its own square, with the middle left for you', () => {
    const slots = STAGES.map((s) => s.slot);
    expect(new Set(slots).size).toBe(slots.length);
    expect(slots).not.toContain(4);
    expect(slots.every((s) => s >= 0 && s <= 8)).toBe(true);
  });
});

describe('Tide keeps to his pool', () => {
  it('swims only where there is water, never under the walkway', () => {
    const b = createBoss(STAGE2.boss!);
    startIntro(b);
    // The pool is several water boxes (split round the island): take their outline
    const parts = STAGE2.water.filter((w) => w.max.y < 0.5);
    const pool = {
      min: { x: Math.min(...parts.map((w) => w.min.x)), z: Math.min(...parts.map((w) => w.min.z)) },
      max: { x: Math.max(...parts.map((w) => w.max.x)), z: Math.max(...parts.map((w) => w.max.z)) },
    };
    const feet = v3(b.tide!.centre.x, 0, pool.max.z + 1);
    for (let i = 0; i < 120 * 60; i++) {
      stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.37 });
      if (b.mode === 'idle' || b.mode === 'surface') {
        expect(b.pos.x - TIDE.headRadius).toBeGreaterThan(pool.min.x);
        expect(b.pos.x + TIDE.headRadius).toBeLessThan(pool.max.x);
        expect(b.pos.z - TIDE.headRadius).toBeGreaterThan(pool.min.z);
        expect(b.pos.z + TIDE.headRadius).toBeLessThan(pool.max.z);
      }
    }
  });
});
