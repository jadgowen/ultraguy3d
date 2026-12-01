import { describe, expect, it } from 'vitest';
import { bodyBox, boxesOverlap } from '../src/game/collision';
import { HOPPER } from '../src/game/enemies';
import { TUNING } from '../src/game/player';
import { Sim } from '../src/game/sim';
import { STAGE1, STAGE1_SOURCE } from '../src/levels/stage1';

describe('Stage 1', () => {
  it('has one shutter door, a goal and a checkpoint either side of the pit and before the door', () => {
    expect(STAGE1.doors).toHaveLength(1);
    expect(STAGE1.goal).not.toBeNull();
    expect(STAGE1.checkpoints).toHaveLength(2);
    expect(STAGE1.enemies.length).toBeGreaterThanOrEqual(10);
  });

  it('merges its cells into far fewer boxes than cells', () => {
    const cells = STAGE1_SOURCE.rows.length * STAGE1_SOURCE.rows[0].length;
    expect(STAGE1.blocks.length).toBeLessThan(cells / 5);
  });

  it('spawns nobody inside a wall', () => {
    for (const e of STAGE1.enemies) {
      const box = e.kind === 'hopper' ? bodyBox(e.pos, HOPPER.body) : { min: { x: e.pos.x - 0.5, y: e.pos.y - 0.5, z: e.pos.z - 0.5 }, max: { x: e.pos.x + 0.5, y: e.pos.y + 0.5, z: e.pos.z + 0.5 } };
      expect(STAGE1.blocks.some((b) => boxesOverlap(b, box))).toBe(false);
    }
  });

  it('starts you standing on the floor', () => {
    const sim = new Sim(STAGE1, () => 0.99);
    for (let i = 0; i < 60; i++) sim.step({ moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false }, 1 / 120);
    expect(sim.player.grounded).toBe(true);
  });

  it('never needs a climb higher than a full jump', () => {
    const jumpHeight = (TUNING.jumpSpeed * TUNING.jumpSpeed) / (2 * TUNING.gravity);
    const t = STAGE1_SOURCE.terrain;
    const top = (ch: string) => (t[ch]?.length ? t[ch][0].top : null);
    const terraces = ['.', '1', '2', '3', '4', '5'].map(top) as number[];
    for (let i = 1; i < terraces.length; i++) expect(terraces[i] - terraces[i - 1]).toBeLessThan(jumpHeight - 0.3);
  });

  it('ends the stage at the goal, then starts it over', () => {
    const sim = new Sim(STAGE1, () => 0.99);
    sim.player.pos = { x: STAGE1.goal!.x, y: STAGE1.goal!.y - 1.1, z: STAGE1.goal!.z };
    sim.step({ moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false }, 1 / 120);
    expect(sim.drain().map((e) => e.type)).toContain('stageClear');
    for (let i = 0; i < 120 * 6; i++) sim.step({ moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false }, 1 / 120);
    expect(sim.drain().map((e) => e.type)).toContain('restarted');
    expect(sim.player.pos.z).toBeCloseTo(STAGE1.spawn.z, 0);
  });

  it('walking north from the door checkpoint goes through the shutter, seals it, and reaches the goal', () => {
    const sim = new Sim(STAGE1, () => 0.99);
    const cp = STAGE1.checkpoints.reduce((a, b) => (a.spawn.z < b.spawn.z ? a : b)); // the one nearest the door
    sim.player.pos = { ...cp.spawn };
    const seen: string[] = [];
    for (let i = 0; i < 120 * 5 && !seen.includes('stageClear'); i++) {
      sim.step({ moveX: 0, moveZ: 1, jumpHeld: false, jumpPressed: false, firePressed: false }, 1 / 120);
      seen.push(...sim.drain().map((e) => e.type));
    }
    expect(seen).toContain('doorOpening');
    expect(seen).toContain('doorLocked');
    expect(seen).toContain('stageClear');
  });
});
