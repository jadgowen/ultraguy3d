// The impossible stage: vantage bridges (forced perspective), the loop hall, and VANTAGE (whole only from its eye).
import { describe, expect, it } from 'vitest';
import type { Box, Vec3 } from '../src/game/collision';
import { lookDir } from '../src/game/player';
import { type SimInput, Sim } from '../src/game/sim';
import { bridgeMiddle, crossLoop, perspectiveBox, pieceAt } from '../src/game/vantage';
import { PENROSE, penroseCentre, penroseCornersAt, penroseEye, seenWhole } from '../src/game/penrose';
import { COURT, HALL, HALL_OUT, HIGH, HIGH_Y, LOOP, PERIOD, VANTAGE1, VANTAGE2, VANTAGE_LEVEL, VANTAGE_POS } from '../src/levels/vantage';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function stage() {
  const sim = new Sim(VANTAGE_LEVEL, () => 0.5, [], { tools: ['springBoots'] as never });
  for (const e of sim.enemies) e.alive = false;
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
function aimAt(sim: Sim, c: Vec3) {
  const e = sim.eye();
  sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
  sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
}
/** Where a point is on the screen of an eye looking at `at` (two angles off the line). */
function seen(eye: Vec3, p: Vec3): [number, number] {
  return [Math.atan2(p.x - eye.x, -(p.z - eye.z)), Math.atan2(p.y - eye.y, Math.hypot(p.x - eye.x, p.z - eye.z))];
}

describe('vantage bridges', () => {
  it('a piece slid along the line of sight looks the same from the eye', () => {
    const b: Box = { min: { x: -1, y: -0.5, z: -10 }, max: { x: 1, y: 0, z: -8 } };
    const eye = { x: 0, y: 1.5, z: 0 };
    const far = perspectiveBox(b, eye, 2.5);
    const a = seen(eye, b.max), c = seen(eye, far.max);
    expect(c[0]).toBeCloseTo(a[0]);
    expect(c[1]).toBeCloseTo(a[1]);
    expect(far.max.x - far.min.x).toBeCloseTo(5); // (and it's bigger)
    const p = pieceAt(VANTAGE1, 0, 1), q = VANTAGE1.bridge[0];
    for (const k of ['x', 'y', 'z'] as const) {
      expect(p.min[k]).toBeCloseTo(q.min[k]);
      expect(p.max[k]).toBeCloseTo(q.max[k]);
    }
  });

  it("the first gap's bridge isn't there till you look along it from the eye; then you can walk it", () => {
    const sim = stage();
    sim.player.pos = { x: 0, y: 0, z: 4 };
    // Looking the wrong way: nothing
    sim.player.yaw = Math.PI;
    run(sim, 0.3);
    expect(sim.vantageT[0]).toBe(-1);
    // Off the eye but looking along: nothing
    sim.player.pos = { x: 3, y: 0, z: 8 };
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE1));
    run(sim, 0.3);
    expect(sim.vantageT[0]).toBe(-1);
    // On it, looking along
    sim.player.pos = { x: 0, y: 0, z: 4 };
    sim.player.yaw = Math.PI;
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE1));
    const ev = run(sim, 1.5);
    expect(ev.some((e) => e.type === 'vantageAligned')).toBe(true);
    expect(sim.vantageT[0]).toBe(1);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    run(sim, 4.6, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(-26);
    expect(sim.player.pos.y).toBeGreaterThan(-0.5);
  });

  it('the stair to the high platform lines up from its eye and climbs to it', () => {
    const sim = stage();
    sim.player.pos = { ...VANTAGE2.eye, y: 0 };
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE2));
    run(sim, 1.5);
    expect(sim.vantageT[1]).toBe(1);
    // Up it: a jump a step
    sim.player.yaw = -Math.PI / 2;
    sim.player.pitch = 0;
    sim.player.pos = { x: 11, y: 0, z: HALL_OUT.z };
    for (let i = 0; i < 12 * 120; i++) {
      sim.step({ ...idle, moveZ: 1, jumpPressed: i % 40 === 0, jumpHeld: true }, DT);
      sim.drain();
    }
    expect(sim.player.pos.y).toBeGreaterThan(HIGH_Y - 0.2);
    expect(sim.player.pos.x).toBeGreaterThan(HIGH.min.x);
  });
});

describe('the loop hall', () => {
  it('crossing its line going forward carries you back; backwards, you are through', () => {
    const before = { x: 0, y: 0, z: LOOP.at + 0.1 }, after = { x: 0, y: 0, z: LOOP.at - 0.1 };
    expect(crossLoop(LOOP, before, after, 0)).toBe('looped'); // facing -z: where you're going
    expect(crossLoop(LOOP, before, after, Math.PI)).toBe('through'); // facing back
    expect(crossLoop(LOOP, after, before, 0)).toBeNull();
  });

  it('walking it forwards goes on for ever; backwards, the door opens and you get out', () => {
    const sim = stage();
    sim.player.pos = { x: 0, y: 0, z: HALL.z0 - 4 };
    sim.player.yaw = 0;
    run(sim, 0.2);
    const ev = run(sim, 25, { moveZ: 1 });
    expect(ev.filter((e) => e.type === 'looped').length).toBeGreaterThanOrEqual(3);
    expect(sim.player.pos.z).toBeGreaterThan(LOOP.at);
    expect(sim.player.pos.z).toBeLessThan(HALL.z0);
    // Backwards
    sim.player.yaw = Math.PI;
    const ev2 = run(sim, 12, { moveZ: -1 });
    expect(ev2.some((e) => e.type === 'loopThrough')).toBe(true);
    expect(sim.culled.has('loopDoor')).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(LOOP.at);
    // ...and out of the door, east
    sim.player.pos = { x: 0, y: 0, z: HALL_OUT.z };
    sim.player.yaw = -Math.PI / 2;
    run(sim, 2, { moveZ: 1 });
    expect(sim.player.pos.x).toBeGreaterThan(HALL.half + 1);
  });

  it('the hall is the same a stretch on (so a loop can\'t be seen)', () => {
    // (Its pillars: the door lintels are flush with the wall)
    const hall = VANTAGE_LEVEL.blocks.filter((b) => b.max.z - b.min.z < 1.5 && b.max.x - b.min.x < 1 && b.min.z > HALL.z0 - 8 * PERIOD && b.max.z < HALL.z0);
    const key = (b: Box, dz: number) => `${b.min.x},${b.min.y},${(b.min.z + dz).toFixed(2)},${b.max.x},${b.max.y}`;
    const near = hall.filter((b) => b.max.z - b.min.z < 5 && b.min.z < HALL.z0 - 2 * PERIOD && b.min.z > HALL.z0 - 3 * PERIOD).map((b) => key(b, 0));
    const next = new Set(hall.filter((b) => b.max.z - b.min.z < 5).map((b) => key(b, -PERIOD)));
    for (const k of near) expect(next.has(k)).toBe(true);
  });
});

describe('VANTAGE', () => {
  it('its two loose ends meet, seen along its diagonal; its eye on the floor is where you see it whole', () => {
    const sim = stage();
    const b = sim.boss!;
    const eye0 = penroseEye(b);
    const eye = { ...eye0, y: eye0.y + 1.55 };
    expect(seenWhole(b, eye)).toBe(true);
    const k = penroseCornersAt(b);
    const a = seen(eye, k[0]), z = seen(eye, k[3]);
    expect(Math.abs(a[0] - z[0])).toBeLessThan(0.02);
    expect(Math.abs(a[1] - z[1])).toBeLessThan(0.02);
    // ...and it's on the court, inside its walls
    expect(Math.hypot(eye0.x - COURT.x, eye0.z - COURT.z)).toBeLessThan(COURT.half - 3);
    expect(seenWhole(b, { x: COURT.x + 15, y: COURT.y + 1.55, z: COURT.z + 15 })).toBe(false);
  });

  function fight() {
    const sim = stage();
    sim.player.pos = { x: COURT.x, y: COURT.y, z: COURT.z + 18 };
    run(sim, 0.3);
    run(sim, PENROSE.introTime + 0.5);
    expect(sim.boss!.mode === 'idle' || sim.boss!.mode === 'volley').toBe(true);
    sim.hp = 1e6;
    return sim;
  }

  it("from anywhere else, shots go through it", () => {
    const sim = fight();
    const b = sim.boss!;
    const off = penroseEye(b);
    sim.player.pos = { x: 2 * VANTAGE_POS.x - off.x, y: COURT.y, z: 2 * VANTAGE_POS.z - off.z };
    run(sim, 0.1);
    const hp = b.hp;
    aimAt(sim, penroseCentre(b));
    run(sim, 0.6, { fireHeld: true });
    expect(b.hp).toBe(hp);
  });

  it('from its eye, it can be hurt; hurt enough, it turns away; and it can be beaten', () => {
    const sim = fight();
    const b = sim.boss!;
    let turned = false, dead = false;
    for (let i = 0; i < 1500 && !dead; i++) {
      const e = penroseEye(b);
      sim.player.pos = { x: e.x, y: COURT.y, z: e.z };
      aimAt(sim, penroseCentre(b));
      const ev = run(sim, 0.05, { fireHeld: true, blastPressed: i % 20 === 0 });
      if (ev.some((x) => x.type === 'vantageTurned')) turned = true;
      if (ev.some((x) => x.type === 'bossDefeated')) dead = true;
    }
    expect(turned).toBe(true);
    expect(dead).toBe(true);
  });

  it('the look check matches the camera', () => {
    const d = lookDir(0, 0);
    expect(d.z).toBeCloseTo(-1);
  });
});
