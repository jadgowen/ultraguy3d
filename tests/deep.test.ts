// Mission 3's dive: swimming, the caves (nothing open that shouldn't be), the slipstreams, FACE's skins, the flood, LURE;
// and a bot, all the way from the beach to FACE's door.
import { describe, expect, it } from 'vitest';
import { bx, carve, fillWater } from '../src/game/cave';
import { DEEP, alongTrack, track } from '../src/game/deep';
import { type SimInput, Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels/index';
import { BLACK, CATHEDRAL, COLUMNS, GATE, GATE_HALL, LEDGES, MISSION3, SLIP, SURFACE, WELL } from '../src/levels/mission3';
import { seeded } from './cityBot';
import { DiveBot } from './diveBot';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
function dive(x: number, y: number, z: number) {
  const sim = new Sim(MISSION3, () => 0.5, [], { tools: ['springBoots', 'edgeBlade'] as never });
  for (const e of sim.enemies) e.alive = false;
  sim.player.pos = { x, y, z };
  return sim;
}
function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const out: ReturnType<Sim['drain']> = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    out.push(...sim.drain());
  }
  return out;
}
const solidAt = (x: number, y: number, z: number) => MISSION3.blocks.some((b) => x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z);
const wetAt = (x: number, y: number, z: number) => MISSION3.water.some((b) => x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z);

describe('caves', () => {
  it('two hollows that meet: open between, rock all round, no box over another', () => {
    const rock = carve([bx(0, 4, 0, 4, 0, 4), bx(3, 9, 1, 3, 1, 3)]);
    const at = (x: number, y: number, z: number) => rock.filter((b) => x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z).length;
    expect(at(2, 2, 2)).toBe(0);
    expect(at(4.5, 2, 2)).toBe(0);
    for (const [x, y, z] of [[-1, 2, 2], [2, -1, 2], [2, 5, 2], [6, 0.5, 2], [10, 2, 2], [6, 3.5, 2]]) expect(at(x, y, z)).toBe(1);
  });

  it('water in them up to the top of the sea; not where it is dry, but for the columns', () => {
    const w = fillWater([bx(0, 10, -10, 5, 0, 10)], 0, [bx(0, 5, -10, 5, 0, 10)], [bx(1, 2, -10, -5, 1, 2)]);
    const at = (x: number, y: number, z: number) => w.some((b) => x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z);
    expect(at(7, -5, 5)).toBe(true);
    expect(at(7, 1, 5)).toBe(false);
    expect(at(3, -5, 5)).toBe(false);
    expect(at(1.5, -7, 1.5)).toBe(true);
  });

  it("Mission 3's: no way out of them into nothing", () => {
    // Out from inside every hollow: each place just past its walls is rock, or another hollow (or the maps at either end)
    const holes = MISSION3.caves!.hollows, inHole = (x: number, y: number, z: number) => holes.some((h) => x > h.min.x && x < h.max.x && y > h.min.y && y < h.max.y && z > h.min.z && z < h.max.z);
    for (const h of holes.slice(0, -2)) for (let i = 0; i < 40; i++) {
      const f = (a: number, b: number, k: number) => a + (b - a) * (((i * k) % 41) + 0.437) / 41;
      const x = f(h.min.x, h.max.x, 7), y = f(h.min.y, h.max.y, 11), z = f(h.min.z, h.max.z, 17), e = 0.3;
      for (const [px, py, pz] of [[h.min.x - e, y, z], [h.max.x + e, y, z], [x, h.min.y - e, z], [x, h.max.y + e, z], [x, y, h.min.z - e], [x, y, h.max.z + e]]) {
        if (inHole(px, py, pz) || (pz < 48 && py > -8) || (pz > 434 && py > -4)) continue;
        expect(solidAt(px, py, pz), `${px.toFixed(1)},${py.toFixed(1)},${pz.toFixed(1)}`).toBe(true);
      }
    }
  });

  it('nobody, nothing and no checkpoint of it is in the rock; the hall FACE holds is dry, the caves are not', () => {
    for (const e of [...MISSION3.enemies, ...MISSION3.pickups]) expect(solidAt(e.pos.x, e.pos.y + 0.2, e.pos.z)).toBe(false);
    for (const c of MISSION3.checkpoints) expect(solidAt(c.spawn.x, c.spawn.y + 0.9, c.spawn.z)).toBe(false);
    expect(wetAt(15, -30, 290)).toBe(false);
    for (const c of COLUMNS) expect(wetAt((c.min.x + c.max.x) / 2, c.max.y - 1, (c.min.z + c.max.z) / 2)).toBe(true);
    for (const b of [CATHEDRAL, BLACK, GATE_HALL]) expect(wetAt((b.min.x + b.max.x) / 2, b.min.y + 14, b.min.z + 3)).toBe(true);
  });
});

describe('swimming', () => {
  it('jump held, he kicks and goes up; let go, he sinks; slide, off the bottom, he jets the way he looks', () => {
    const sim = dive(15, -25, 398);
    const up = run(sim, 2, { jumpHeld: true });
    expect(up.filter((e) => e.type === 'swim' && e.what === 'kick').length).toBeGreaterThan(3);
    expect(sim.player.pos.y).toBeGreaterThan(-18);
    const y = sim.player.pos.y;
    run(sim, 1.5);
    expect(sim.player.pos.y).toBeLessThan(y - 3);
    expect(sim.player.vel.y).toBeGreaterThan(-5);
    const z = sim.player.pos.z;
    sim.player.yaw = 0;
    expect(run(sim, DT, { slidePressed: true }).some((e) => e.type === 'swim' && e.what === 'jet')).toBe(true);
    run(sim, 0.35);
    expect(sim.player.pos.z).toBeLessThan(z - 4);
    expect(run(sim, DT, { slidePressed: true }).some((e) => e.type === 'swim')).toBe(false); // (not again just yet)
  });

  it('at the surface, a kick is a leap: out of the hole and up onto the shallows', () => {
    const sim = dive(15, -6, 452);
    sim.player.yaw = Math.PI; // back to the beach
    run(sim, 3, { jumpHeld: true });
    run(sim, 1.5, { jumpHeld: true, moveZ: 1 });
    expect(sim.player.pos.z).toBeGreaterThan(454);
    expect(sim.player.pos.y).toBeGreaterThan(-2.1);
  });

  it('only here: in any other water he wades', () => {
    expect((new Sim(CHAPTERS.mission5.level, () => 0.5) as unknown as { tuning: { swim: boolean } }).tuning.swim).toBe(false);
  });
});

describe('the deep', () => {
  it('a slipstream carries you down the tunnel, hands off, and throws you out into the dry hall', () => {
    const sim = dive(15, -30.9, 360);
    run(sim, 9);
    expect(sim.player.pos.z).toBeLessThan(WELL.max.z - 2);
    expect(sim.player.inWater).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(WELL.min.y, 1);
    const t = track(SLIP);
    expect(alongTrack(t, t.length).pos.z).toBeCloseTo(SLIP[SLIP.length - 1].z);
  });

  it("FACE's skin: shut till its pylon is down", () => {
    const sim = dive(15, -30, 375);
    run(sim, 2, { moveZ: 1, jumpHeld: true });
    expect(sim.player.pos.z).toBeGreaterThan(370.6);
    sim.cores[1].state = 'broken';
    expect(run(sim, 0.1).some((e) => e.type === 'skin' && e.group === 'skin1')).toBe(true);
    run(sim, 1, { moveZ: 1, jumpHeld: true });
    expect(sim.player.pos.z).toBeLessThan(370);
  });

  it('up a column of water, and out of the side of it onto a ledge', () => {
    const sim = dive(3, -39.9, 296);
    run(sim, 3.4, { jumpHeld: true });
    sim.player.yaw = Math.PI / 2; // west, to the ledge
    run(sim, 1, { jumpHeld: true, moveZ: 1 });
    run(sim, 0.6);
    expect(sim.player.pos.y).toBeCloseTo(LEDGES[0].max.y, 1);
  });

  it('the pylon at the top of the hall holds the sea back: break it, and up you come on top of the flood', () => {
    const sim = dive(15, -39.9, 285);
    sim.cores[4].state = 'broken';
    const ev = run(sim, (WELL.max.y - WELL.min.y) / DEEP.flood + 1);
    expect(ev.some((e) => e.type === 'deep' && e.what === 'flood')).toBe(true);
    expect(ev.some((e) => e.type === 'deep' && e.what === 'full')).toBe(true);
    expect(sim.player.pos.y).toBeGreaterThan(-12);
    expect(sim.water.length).toBe(MISSION3.water.length + 1);
    // Away back to before it, and it's dry again
    sim.restartStage();
    expect(sim.water.length).toBe(MISSION3.water.length);
  });

  it('LURE: lying still till you go to its light; then after you; a death, and it is a way behind you again', () => {
    const sim = dive(14, -45.9, 250);
    run(sim, 1);
    const l = () => sim.deep!.lure!;
    expect(l().mode).toBe('sleep');
    sim.player.pos = { x: 0, y: -40, z: 246 };
    run(sim, 0.1);
    expect(l().mode).toBe('wake');
    const hp = sim.hp;
    run(sim, DEEP.lure.wake + 4);
    expect(l().mode).not.toBe('wake');
    // Caught up with
    l().mode = 'chase';
    l().s = 40;
    const at = alongTrack(l().track, 48).pos;
    for (let i = 0; i < 240; i++) {
      sim.player.pos = { ...at };
      run(sim, DT);
    }
    expect(sim.hp).toBeLessThan(hp);
    sim.hurt(99, null, true);
    run(sim, 3);
    expect(l().mode).toBe('chase');
    expect(Math.hypot(l().pos.x - sim.player.pos.x, l().pos.z - sim.player.pos.z)).toBeGreaterThan(3.5);
  });

  it("LURE's behind you, whatever you do: stop, go back, take your time; it's never through the tunnels before you are", () => {
    const go = (plan: (t: number, len: number) => number) => {
      const sim = dive(14, -45.9, 250);
      sim.player.pos = { x: 0, y: -40, z: 246 };
      run(sim, 0.1);
      const l = sim.deep!.lure!;
      let ahead = 0, bites = 0, first = '', most = 0;
      for (let t = 0; t < 60; t += DT) {
        const s = plan(t, l.track.length), was = { ...l.pos };
        // (At the end of it, out into the hall)
        sim.player.pos = s >= l.track.length ? { x: 15, y: -20, z: 95 } : { ...alongTrack(l.track, s).pos };
        sim.player.vel = { x: 0, y: 0, z: 0 };
        sim.hp = sim.maxHp;
        const after = l.mode === 'chase';
        const ev = run(sim, DT);
        if (after) bites += ev.filter((e) => e.type === 'deep' && e.what === 'bite').length;
        if (after) most = Math.max(most, Math.hypot(l.pos.x - was.x, l.pos.y - was.y, l.pos.z - was.z) / DT);
        if (l.mode === 'chase') ahead = Math.max(ahead, l.s - s);
        else if (l.mode !== 'wake' && !first) first = `${l.mode} ${s >= l.track.length - 1}`;
      }
      return { ahead, bites, first, most };
    };
    // Stood still halfway: it comes for you, again and again, and never by you
    const still = go((t) => Math.min(70, 30 + t * 8));
    expect(still.ahead).toBeLessThan(1);
    expect(still.bites).toBeGreaterThan(4);
    expect(still.first).toBe('');
    // Up, back, and on: it's back after you, and out in the hall only once you are
    const back = go((t, len) => (t < 6 ? 30 + t * 8 : t < 10 ? 78 - (t - 6) * 8 : Math.min(len, 46 + (t - 10) * 8)));
    expect(back.ahead).toBeLessThan(12);
    expect(back.first).toBe('circle true');
    // Flat out: always just behind
    const off = go((t, len) => Math.min(len, 20 + t * 9.5));
    expect(off.bites).toBeLessThan(2);
    expect(off.first).toBe('circle true');
    for (const r of [still, back, off]) expect(r.most).toBeLessThan(24);
  });

  it("three charges into FACE's gate, and it's gone, with LURE stuck in it; charges anywhere else don't count", () => {
    const sim = dive(15, -16, 72);
    const l = sim.deep!.lure!;
    sim.fired.add('bait');
    const charge = (x: number) => {
      const out: string[] = [];
      for (let t = 0; t < 14; t += DT) {
        sim.player.pos = { x: l.mode === 'charge' ? 36 : x, y: -13, z: 72 };
        for (const e of run(sim, DT)) if (e.type === 'deep') out.push(e.what);
        if (out.some((w) => ['miss', 'gate', 'stuck'].includes(w))) break;
      }
      return out[out.length - 1];
    };
    l.mode = 'circle';
    l.pos = { ...sim.deep!.spec.lure!.perch };
    expect(charge(-8)).toBe('miss');
    expect(charge(15)).toBe('gate');
    expect(charge(15)).toBe('gate');
    expect(sim.culled.has('gate')).toBe(false);
    expect(charge(15)).toBe('stuck');
    expect(sim.culled.has('gate')).toBe(true);
    // Under its chin, and on
    sim.player.pos = { x: 15, y: -16, z: 66 };
    sim.player.yaw = 0;
    run(sim, 1.6, { moveZ: 1, jumpHeld: true });
    expect(sim.player.pos.z).toBeLessThan(GATE.min.z);
  });

  it.each([1, 2])('a bot swims it, beach to dome (%i)', (seed) => {
    {
      const sim = new Sim(CHAPTERS.mission3.level, seeded(seed), [], { tools: ['springBoots', 'edgeBlade'] as never });
      const bot = new DiveBot();
      let t = 0, deaths = 0, hp = sim.hp;
      for (; t < 300 && !bot.done; t += DT) {
        sim.step(bot.input(sim), DT);
        sim.drain();
        if (sim.hp <= 0 && hp > 0) deaths++;
        hp = sim.hp;
      }
      expect(bot.done).toBe(true);
      expect(deaths).toBeLessThan(3);
      expect(sim.player.pos.z).toBeLessThan(32);
      expect(sim.player.pos.y).toBeLessThan(SURFACE);
    }
  }, 60000);
});
