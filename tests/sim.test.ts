import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import type { Level } from '../src/game/level';
import { placedPickup } from '../src/game/pickups';
import { DEATH_TIME, INVULN_TIME, MAX_HP, PIT_DAMAGE, Sim, type SimInput } from '../src/game/sim';
import { TEST_LEVEL } from '../src/game/level';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false };

/** A flat room with whatever enemies a test needs. */
function room(enemies: Level['enemies'] = []): Level {
  return {
    name: 'TEST',
    blocks: [{ kind: 'floor', min: v3(-20, -1, -20), max: v3(20, 0, 20) }],
    spawn: v3(0, 0, 0),
    spawnYaw: 0,
    killY: -10,
    checkpoints: [],
    enemies,
    pickups: [],
    doors: [],
    goal: null,
  };
}

function run(sim: Sim, seconds: number, input: SimInput = idle) {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(input, DT);
}

describe('Sim', () => {
  it('blinks after a hit so the next hit right away does nothing', () => {
    const sim = new Sim(room());
    sim.hurt(3, v3(0, 0, -1));
    sim.hurt(3, v3(0, 0, -1));
    expect(sim.hp).toBe(MAX_HP - 3);
    run(sim, INVULN_TIME + 0.05);
    sim.hurt(3, null);
    expect(sim.hp).toBe(MAX_HP - 6);
  });

  it('knocks you back away from the hit', () => {
    const sim = new Sim(room());
    run(sim, 0.2);
    sim.hurt(3, v3(0, 0, -1)); // hit from in front (-Z)
    run(sim, 0.2, { ...idle, moveZ: 1 }); // pushing forward does nothing while stunned
    expect(sim.player.pos.z).toBeGreaterThan(0.5);
  });

  it('dies at zero, then respawns full with the enemies back', () => {
    const sim = new Sim(room([{ kind: 'drone', pos: v3(0, 3, -30) }]));
    sim.enemies[0].alive = false;
    sim.hurt(MAX_HP, null);
    expect(sim.dying).toBeGreaterThan(0);
    expect(sim.drain().map((e) => e.type)).toContain('died');
    run(sim, DEATH_TIME + 0.05);
    expect(sim.hp).toBe(MAX_HP);
    expect(sim.enemies[0].alive).toBe(true);
    expect(sim.drain().map((e) => e.type)).toContain('respawned');
  });

  it('falling in a pit costs health and puts you back at the checkpoint', () => {
    const sim = new Sim(TEST_LEVEL);
    sim.player.pos = v3(0, -20, -21);
    sim.step(idle, DT);
    expect(sim.hp).toBe(MAX_HP - PIT_DAMAGE);
    expect(sim.player.pos.z).toBeCloseTo(TEST_LEVEL.spawn.z);
  });

  it('health capsules refill a bar at a time, up to full', () => {
    const sim = new Sim(room());
    sim.hp = 20;
    sim.pickups.push(placedPickup(v3(0, 0.3, 0), true)); // big: +10
    run(sim, 0.1);
    expect(sim.pickups).toHaveLength(0);
    expect(sim.hp).toBeLessThan(MAX_HP);
    run(sim, 1);
    expect(sim.hp).toBe(MAX_HP);
  });

  it('shooting an enemy enough destroys it and can drop a capsule', () => {
    const sim = new Sim(room([{ kind: 'drone', pos: v3(0, 1.6, -6) }]), () => 0); // rng 0: always drops
    sim.player.pitch = 0;
    for (let shot = 0; shot < 6 && sim.enemiesLeft > 0; shot++) {
      sim.step({ ...idle, firePressed: true }, DT);
      run(sim, 0.3);
    }
    expect(sim.enemiesLeft).toBe(0);
    expect(sim.pickups.length).toBe(1);
    expect(sim.drain().map((e) => e.type)).toContain('cleared');
  });

  it('a drone in the test level hurts a player who stands still in its view', () => {
    const sim = new Sim(TEST_LEVEL);
    run(sim, 4);
    expect(sim.hp).toBeLessThan(MAX_HP);
  });
});
