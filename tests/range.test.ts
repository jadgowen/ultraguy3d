// The range on the Hauler's beach: the board starts it, shots break the plain targets, only the Edge Blade
// the armoured ones, all of them is a time, and the clock runs out.
import { describe, expect, it } from 'vitest';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { RANGE, bestOf, createRange, hitRange, startRange, stepRange } from '../src/game/range';
import { type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS } from '../src/game/tools';
import { HAULER } from '../src/levels/hauler';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

const inside = (boxes: readonly Box[], p: Vec3) => boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);

describe('the range, by itself', () => {
  const spots = [{ pos: v3(0, 1, 0) }, { pos: v3(2, 1, 0), blade: true }];

  it('nothing to hit until the board starts it', () => {
    const r = createRange(spots);
    expect(hitRange(r, 0, false)).toBe('none');
    startRange(r);
    expect(r.targets.every((t) => t.up)).toBe(true);
  });

  it("shots glance off armour; the blade doesn't; the last one is the time", () => {
    const r = createRange(spots);
    startRange(r);
    stepRange(r, 3);
    expect(hitRange(r, 1, false)).toBe('glanced');
    expect(hitRange(r, 0, false)).toBe('broke');
    expect(hitRange(r, 0, false)).toBe('none'); // already down
    expect(hitRange(r, 1, true)).toBe('cleared');
    expect(r.running).toBe(false);
    expect(r.t).toBeCloseTo(3);
  });

  it('runs out of time', () => {
    const r = createRange(spots);
    startRange(r);
    expect(stepRange(r, RANGE.limit - 1)).toBe(false);
    expect(stepRange(r, 2)).toBe(true);
    expect(r.targets.some((t) => t.up)).toBe(false);
  });

  it('keeps the best time', () => {
    expect(bestOf(null, 30)).toEqual({ best: 30, record: true });
    expect(bestOf(30, 25)).toEqual({ best: 25, record: true });
    expect(bestOf(25, 40)).toEqual({ best: 25, record: false });
  });
});

describe("on the Hauler's beach", () => {
  it('has a board and ten targets, none inside anything solid, some armoured', () => {
    expect(HAULER.interacts?.some((i) => i.id === 'range')).toBe(true);
    expect(HAULER.range!.length).toBe(10);
    expect(HAULER.range!.filter((t) => t.blade).length).toBeGreaterThanOrEqual(2);
    for (const t of HAULER.range!) expect(inside(HAULER.blocks, t.pos)).toBe(false);
  });

  it('shots break a target in the sim, and the blade the armoured ones', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ALL_TOOLS as never });
    sim.startRange();
    const ev = sim.drain();
    expect(ev.find((e) => e.type === 'rangeStart')).toMatchObject({ n: 10 });
    // Stand in front of the first target and shoot it
    const t = HAULER.range![0].pos;
    sim.player.pos = v3(t.x, 0, t.z - 5);
    sim.player.yaw = Math.PI; // facing +Z
    sim.player.pitch = Math.atan2(t.y - 1.55, 5);
    const out = [];
    for (let i = 0; i < 60; i++) {
      sim.step({ ...idle, firePressed: i === 0, fireHeld: i === 0 }, DT);
      out.push(...sim.drain());
    }
    expect(out.find((e) => e.type === 'rangeHit')).toMatchObject({ left: 9 });
    // An armoured one: a swing breaks it (shots glance: see above)
    const k = HAULER.range!.findIndex((s) => s.blade && s.pos.y < 2);
    const a = HAULER.range![k].pos;
    sim.player.pos = v3(a.x, 0, a.z + 1.6); // from the beach side
    sim.player.yaw = 0; // facing -Z
    sim.player.pitch = 0;
    const cut = [];
    for (let i = 0; i < 40; i++) {
      sim.step({ ...idle, meleePressed: i === 0 } as SimInput, DT);
      cut.push(...sim.drain());
    }
    expect(sim.range!.targets[k].up).toBe(false);
    expect(cut.some((e) => e.type === 'rangeHit')).toBe(true);
  });
});
