import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import type { Level } from '../src/game/level';
import { placedPickup } from '../src/game/pickups';
import { DEATH_TIME, INVULN_TIME, MAX_HP, PIT_DAMAGE, Sim, type SimInput } from '../src/game/sim';
import { TEST_LEVEL } from '../src/game/level';
import { VOLT } from '../src/game/boss';
import { MAX_ENERGY } from '../src/game/weapons';
import { STAGE1 } from '../src/levels/stage1';

const DT = 1 / 120;
/** These tests are about your health: no Aegis Shell soaking the hits. */
const NO_SHELL = { tools: ['springBoots', 'edgeBlade'] as const };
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
    water: [],
    goal: null,
    boss: null,
  };
}

function run(sim: Sim, seconds: number, input: SimInput = idle) {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(input, DT);
}

describe('Sim', () => {
  it('blinks after a hit so the next hit right away does nothing', () => {
    const sim = new Sim(room(), undefined, undefined, NO_SHELL);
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
    const sim = new Sim(room([{ kind: 'drone', pos: v3(0, 3, -30) }]), undefined, undefined, NO_SHELL);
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
    const sim = new Sim(TEST_LEVEL, undefined, undefined, NO_SHELL);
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
    for (let shot = 0; shot < 12 && sim.enemiesLeft > 0; shot++) {
      // A bolt a time, aimed (the drone drifts; one bolt goes where you point)
      const d = sim.enemies[0].pos, eye = sim.eye();
      sim.player.yaw = Math.atan2(-(d.x - eye.x), -(d.z - eye.z));
      sim.player.pitch = Math.atan2(d.y - eye.y, Math.hypot(d.x - eye.x, d.z - eye.z));
      sim.step({ ...idle, firePressed: true }, DT);
      run(sim, 0.3);
    }
    expect(sim.enemiesLeft).toBe(0);
    expect(sim.pickups.length).toBe(1);
    expect(sim.drain().map((e) => e.type)).toContain('cleared');
  });

  it('a drone in the test level hurts a player who stands still in its view', () => {
    const sim = new Sim(TEST_LEVEL, undefined, undefined, NO_SHELL);
    run(sim, 4);
    expect(sim.hp).toBeLessThan(MAX_HP);
  });

  it('beating the boss wins his weapon, then the stage starts over with it', () => {
    const sim = new Sim(STAGE1, () => 0.99);
    const b = sim.boss!;
    b.mode = 'idle';
    b.fade = 1;
    b.hp = 0.1;
    // Stand in front of him and shoot
    sim.player.pos = { x: b.pos.x, y: 0, z: b.pos.z + 6 };
    sim.player.yaw = 0;
    sim.player.pitch = Math.atan2(VOLT.centreY - 1.55, 6);
    sim.step({ ...idle, firePressed: true }, DT);
    const seen: string[] = [];
    for (let i = 0; i < 120 * 12 && !seen.includes('restarted'); i++) {
      sim.step(idle, DT);
      seen.push(...sim.drain().map((e) => e.type));
    }
    expect(seen).toContain('bossDefeated');
    expect(seen).toContain('weaponGot');
    expect(seen).toContain('restarted');
    expect(sim.arsenal.owned).toContain('spark');
  });

  it('the Spark Ring costs energy, blocks shots around you, and is thrown by a second press', () => {
    const sim = new Sim(room(), () => 0.99, ['spark']);
    sim.equip('spark');
    run(sim, 0.3);
    sim.step({ ...idle, firePressed: true }, DT);
    expect(sim.ring?.mode).toBe('orbit');
    expect(sim.arsenal.energy.spark).toBe(MAX_ENERGY - 3);
    // A shot coming in at the ring's edge is eaten
    const c = sim.chest();
    sim.enemyShots.push({ pos: { x: c.x, y: c.y, z: c.z - 3 }, vel: { x: 0, y: 0, z: 8 }, life: 3 });
    run(sim, 0.3);
    expect(sim.enemyShots).toHaveLength(0);
    expect(sim.hp).toBe(MAX_HP);
    sim.step({ ...idle, firePressed: true }, DT);
    expect(sim.ring?.mode).toBe('thrown');
  });

  it('will not switch to a weapon you have not won', () => {
    const sim = new Sim(room());
    sim.equip('spark');
    expect(sim.arsenal.equipped).toBe('buster');
  });
});
