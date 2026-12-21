import { describe, expect, it } from 'vitest';
import { SHOT } from '../src/game/shots';
import { BOOM, placeBoom } from '../src/game/camera';
import { type Box, v3 } from '../src/game/collision';
import type { Level } from '../src/game/level';
import { lookDir } from '../src/game/player';
import { Sim, type SimInput, THIRD_ARM } from '../src/game/sim';
import { STAGE1 } from '../src/levels/stage1';
import { DEFAULTS, clean } from '../src/settings';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false };
const head = v3(0, 1.55, 0);

describe('over-the-shoulder camera', () => {
  it('sits behind and to the right of his head in the open', () => {
    const c = placeBoom(head, 0, 0, 1, []); // facing -Z
    expect(c.pos.z).toBeCloseTo(BOOM.back); // behind
    expect(c.pos.x).toBeCloseTo(BOOM.side); // right
    expect(c.pos.y).toBeCloseTo(head.y + BOOM.up);
    expect(placeBoom(head, 0, 0, -1, []).pos.x).toBeCloseTo(-BOOM.side); // the other shoulder
  });

  it('keeps its distance past a wall behind him, and cuts the wall away instead', () => {
    const wall: Box = { min: v3(-5, 0, 1.5), max: v3(5, 5, 2) };
    const c = placeBoom(head, 0, 0, 1, [wall]);
    expect(c.pos.z).toBeCloseTo(BOOM.back); // no closer
    // The near plane reaches just past the wall's inside face (1.5 from his head), short of him
    expect(c.near).toBeCloseTo(BOOM.back - 1.5 + 0.05, 2);
    expect(c.near).toBeLessThan(BOOM.back - BOOM.keep + 1e-9);
    // In the open, the near plane is the usual
    expect(placeBoom(head, 0, 0, 1, []).near).toBe(BOOM.near);
  });

  it("doesn't pump in and out walking between two close walls", () => {
    // A narrow stairwell: walls either side, looking a little across it
    const walls: Box[] = [{ min: v3(-2.2, 0, -20), max: v3(-1.2, 8, 20) }, { min: v3(1.2, 0, -20), max: v3(2.2, 8, 20) }];
    const dists: number[] = [];
    for (let x = -0.8; x <= 0.8; x += 0.1) dists.push(placeBoom({ ...head, x }, 0.35, 0, 1, walls).distance);
    expect(Math.max(...dists) - Math.min(...dists)).toBeLessThan(0.8); // only the sideways nudge at the shoulder
    for (const d of dists) expect(d).toBeGreaterThan(BOOM.back - 0.1);
  });

  it('a wall cut-away never cuts into him, even with his back to it', () => {
    const wall: Box = { min: v3(-5, 0, 0.36), max: v3(5, 5, 1) };
    const c = placeBoom(head, 0, 0, 1, [wall]);
    expect(c.near).toBeLessThanOrEqual(BOOM.back - BOOM.keep + 1e-9);
  });

  it('stays out of a wall right beside his shoulder', () => {
    const wall: Box = { min: v3(0.4, 0, -5), max: v3(1, 5, 5) };
    const c = placeBoom(head, 0, 0, 1, [wall]);
    expect(c.pos.x).toBeLessThan(wall.min.x - BOOM.margin + 0.001);
  });

  it('comes down under a low ceiling instead of going through it', () => {
    const ceiling: Box = { min: v3(-5, 2.2, -5), max: v3(5, 3, 5) };
    const c = placeBoom(head, 0, -0.6, 1, [ceiling]); // looking down: the camera swings up
    expect(c.pos.y).toBeLessThan(ceiling.min.y - BOOM.margin + 0.001);
  });

  it('swings up behind him as you look down, and down as you look up', () => {
    expect(placeBoom(head, 0, -0.5, 1, []).pos.y).toBeGreaterThan(head.y + BOOM.up);
    expect(placeBoom(head, 0, 0.5, 1, []).pos.y).toBeLessThan(head.y + BOOM.up);
  });
});

describe('third-person aiming', () => {
  function room(): Level {
    return {
      name: 'T',
      blocks: [{ kind: 'floor', min: v3(-20, -1, -20), max: v3(20, 0, 20) }],
      spawn: v3(0, 0, 0),
      spawnYaw: 0,
      killY: -10,
      checkpoints: [],
      enemies: [{ kind: 'drone', pos: v3(-1, 1.7, -10) }],
      pickups: [],
      doors: [],
      water: [],
      goal: null,
      boss: null,
    };
  }

  /** Puts the crosshair (from the shoulder camera) on the drone and fires once. */
  function shootFromShoulder(sim: Sim): number {
    const d = sim.enemies[0];
    d.phase = 0;
    sim.thirdPerson = true;
    const p = sim.player;
    for (let i = 0; i < 4; i++) {
      // Camera where main would put it, then aim the camera's line at the drone
      const eye = sim.eye();
      const cam = placeBoom(eye, p.yaw, p.pitch, 1, sim.solids).pos;
      sim.viewOrigin = cam;
      p.yaw = Math.atan2(-(d.pos.x - cam.x), -(d.pos.z - cam.z));
      p.pitch = Math.atan2(d.pos.y - cam.y, Math.hypot(d.pos.x - cam.x, d.pos.z - cam.z));
    }
    sim.step({ ...idle, firePressed: true }, DT);
    for (let i = 0; i < 60; i++) sim.step(idle, DT);
    return d.hp;
  }

  it('hits what is under the crosshair, though the shot leaves his arm, not the camera', () => {
    const sim = new Sim(room(), () => 0.99);
    expect(shootFromShoulder(sim)).toBe(3 - SHOT.damage);
  });

  it('fires from his right arm', () => {
    const sim = new Sim(room(), () => 0.99);
    sim.thirdPerson = true;
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    sim.step({ ...idle, firePressed: true }, DT);
    const shot = sim.shots[0];
    expect(shot.pos.x).toBeGreaterThan(THIRD_ARM.side * 0.8); // to his right
    expect(shot.pos.z).toBeLessThan(-THIRD_ARM.reach * 0.8); // out in front
  });

  it('never picks something between him and the camera', () => {
    const sim = new Sim(room(), () => 0.99);
    sim.thirdPerson = true;
    sim.viewOrigin = v3(0.75, 1.9, 3.2);
    const from = sim.aimFrom();
    const look = lookDir(sim.player.yaw, sim.player.pitch);
    // The aim starts level with his head along the camera's line, not back at the camera
    const back = (from.x - sim.viewOrigin.x) * look.x + (from.y - sim.viewOrigin.y) * look.y + (from.z - sim.viewOrigin.z) * look.z;
    expect(back).toBeGreaterThan(2.5);
  });

  it('still plays Stage 1 to Volt from the door checkpoint', () => {
    const sim = new Sim(STAGE1, () => 0.99);
    sim.thirdPerson = true;
    const cp = STAGE1.checkpoints.reduce((a, b) => (a.spawn.z < b.spawn.z ? a : b));
    sim.player.pos = { ...cp.spawn };
    const seen: string[] = [];
    for (let i = 0; i < 120 * 3 && !seen.includes('bossIntro'); i++) {
      sim.step({ ...idle, moveZ: 1 }, DT);
      seen.push(...sim.drain().map((e) => e.type));
    }
    expect(seen).toContain('bossIntro');
  });
});

describe('view settings', () => {
  it('default to third person over the right shoulder, and keep what was saved', () => {
    expect(DEFAULTS.thirdPerson).toBe(true);
    expect(DEFAULTS.leftShoulder).toBe(false);
    expect(clean({ v: 2, thirdPerson: false, leftShoulder: true })).toMatchObject({ thirdPerson: false, leftShoulder: true });
    expect(clean({ v: 2, thirdPerson: 'yes' }).thirdPerson).toBe(true);
  });

  it('settings saved before third person was the default switch to it, once', () => {
    const old = clean({ thirdPerson: false });
    expect(old.thirdPerson).toBe(true);
    expect(clean({ ...old, thirdPerson: false }).thirdPerson).toBe(false); // picked first person since: stays
  });
});

describe('aiming: the camera closes in', () => {
  it('pulled in, it sits half as far back over the same shoulder, still far enough out to show him', () => {
    const pivot = { x: 0, y: 1.6, z: 0 };
    const out = placeBoom(pivot, 0, 0, 1, []);
    const aimed = placeBoom(pivot, 0, 0, 1, [], 1, 0.5);
    expect(aimed.distance).toBeLessThan(out.distance * 0.7);
    expect(aimed.distance).toBeGreaterThan(BOOM.hideAt);
    expect(aimed.pos.x).toBeCloseTo(out.pos.x, 5); // (the same shoulder)
    expect(aimed.pos.z).toBeCloseTo(BOOM.back * 0.5, 5);
  });
});
