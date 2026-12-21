// Mission 2: the run through the city with the cut coming after you (sweep, sections, loose slabs, EDGE's cuts
// across the way, vending machines), Meridian Plaza, EDGE on Grid Square (his guard, the pylons, what he learns,
// the shutdown and the split, the breakers, his bits, mending himself), and the Edge Blade. Bots play the lot
// (tests/cityBot.ts, tests/edgeBot.ts).
import { describe, expect, it } from 'vitest';
import { BLADE, createBlade, inCut, stepBlade, trySweep } from '../src/game/blade';
import { BOSS_TOUGHNESS, type Boss, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { type Vec3, bodyBox, v3 } from '../src/game/collision';
import { EDGE, type EdgeState, breakerReady, edgeBreak, edgeGuards, edgeOpen, hitBit, islandMid, islandOf, lineCuts, lineHits, ringCatches, throwBreaker, waveCatches } from '../src/game/edge';
import { PLAYER_BODY, SLIDE_BODY } from '../src/game/player';
import { type SimInput, Sim } from '../src/game/sim';
import { WARP_IN } from '../src/game/enemies';
import { LOOSE, SLICE, sliceAt, sliceCatches } from '../src/game/slices';
import { SWEEP, along, createSweep, resetSweep, stepSweep, wayAt } from '../src/game/sweep';
import { MISSION2, PLAZA_HOLD, RUSH, SQUARE_AT, SQUARE_HOLD, WAY } from '../src/levels/mission2';
import { HUB, MISSION2 as LINES, NOTES } from '../src/story/script';
import { playCity } from './cityBot';
import { fightEdge, squareSim } from './edgeBot';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: string[] = []) {
  return new Sim(MISSION2, () => 0.5, [], { tools: tools as never });
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** No enemies: just the way. */
const calm = (sim: Sim) => {
  for (const e of sim.enemies) e.alive = false;
};

/** Puts him at a place along the way, stood on whatever's there. */
const putAt = (sim: Sim, s: number, y = 0) => {
  const q = wayAt(WAY, s);
  sim.player.pos = { x: q.x, y, z: q.z };
  sim.player.vel = v3();
};

describe('the city', () => {
  it('is one long way in sections, all of it with ground, a story line for every trigger, and nobody else in it', () => {
    expect(SQUARE_HOLD).toBeGreaterThan(500);
    WAY.sections.forEach((k, i) => {
      if (i) expect(k.s0).toBeCloseTo(WAY.sections[i - 1].s1);
      for (const g of k.groups) expect(MISSION2.blocks.some((b) => b.group === g), g).toBe(true);
      expect(MISSION2.blocks.some((b) => !!b.group && k.groups.includes(b.group) && !b.unseen), k.groups[0]).toBe(true);
    });
    for (const t of MISSION2.triggers!) expect(LINES[t.id], t.id).toBeDefined();
    expect(NOTES[MISSION2.notes![0].id]).toBeDefined();
    const said = JSON.stringify([LINES, HUB.table2]);
    expect(said).not.toMatch(/jared|truck|hot dog|foundry/i);
  });

  it('leaves room to run it on little life: capsules and vending machines all the way along, none far apart', () => {
    // (The plaza's fight gives full life back)
    const food = [PLAZA_HOLD + 13, ...MISSION2.pickups.map((p) => along(WAY, p.pos)), ...MISSION2.blocks.filter((b) => b.breakable).map((b) => along(WAY, { x: b.min.x + 0.5, z: b.min.z + 0.5 }))].sort((a, b) => a - b);
    expect(food.length).toBeGreaterThan(12);
    let was = 0;
    for (const s of [...food, SQUARE_HOLD]) {
      expect(s - was, `after ${was}`).toBeLessThan(80);
      was = s;
    }
  });

  it('a vending machine shot open drops a capsule', () => {
    const sim = mission();
    calm(sim);
    const vend = MISSION2.blocks.find((b) => b.breakable)!;
    const n = sim.pickups.length;
    sim.cullGroup(vend.group!, 'broken');
    expect(sim.pickups.length).toBe(n + 1);
    expect(sim.pickups[n].life).toBeGreaterThan(8);
  });

  for (const seed of [2, 3, 4, 5]) it(`a bot runs it to the square (${seed}), hurt on the way but not hopeless`, () => {
    const r = playCity(seed, 240);
    expect(r.done).toBe(true);
    expect(r.t).toBeGreaterThan(80);
    expect(r.log.filter((l) => l.what === 'hurt').length).toBeGreaterThan(4);
    expect(r.log.filter((l) => l.what === 'died').length).toBeLessThan(4);
  }, 40000);
});

describe('the cut', () => {
  it('comes after you, warns, takes sections in order, and waits at its holds', () => {
    const w = createSweep(WAY);
    w.on = true;
    const gone: string[] = [], warned: string[] = [];
    for (let t = 0; t < 400; t += DT) {
      const r = stepSweep(w, DT, w.s + 20, () => false);
      if (r.warn) warned.push(r.warn.groups[0]);
      for (const g of r.gone) {
        expect(warned).toContain(g.groups[0]);
        gone.push(g.groups[0]);
      }
    }
    expect(gone).toEqual(WAY.sections.filter((k) => k.s1 < PLAZA_HOLD).map((k) => k.groups[0]).slice(0, gone.length));
    expect(w.s).toBeLessThanOrEqual(PLAZA_HOLD);
    expect(w.held).toBe(true);
    for (let t = 0; t < 200; t += DT) stepSweep(w, DT, Math.max(w.s + 20, RUSH + 5), (id) => id === 'mini');
    expect(w.s).toBeGreaterThan(PLAZA_HOLD + 40);
    expect(w.s).toBeLessThan(SQUARE_HOLD);
  });

  it("is slower than a run, hurries when it's far off, hangs back when it's at your heels, and rushes at the end", () => {
    const speed = (s: number, gap: number) => {
      const w = createSweep(WAY);
      w.on = true;
      w.wait = 0;
      w.s = s;
      stepSweep(w, 0.1, s + gap, () => true);
      return (w.s - s) / 0.1;
    };
    const usual = speed(100, 25);
    expect(usual).toBeLessThan(6);
    expect(speed(100, SWEEP.far + 10)).toBeGreaterThan(usual);
    expect(speed(100, 5)).toBeLessThan(usual);
    expect(speed(RUSH + 5, 25)).toBeGreaterThan(usual);
    expect(speed(RUSH + 5, 25)).toBeLessThan(7);
  });

  it('stand still and the street goes out from under you; back at the checkpoint, the way is there again', () => {
    const sim = mission();
    calm(sim);
    sim.startSweep();
    const ev = run(sim, 25);
    expect(ev.some((e) => e.type === 'sweepWarn')).toBe(true);
    const cut = ev.filter((e) => e.type === 'cut');
    expect(cut.length).toBeGreaterThan(0);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(ev.some((e) => e.type === 'restored')).toBe(true);
    const w = createSweep(WAY);
    w.on = true;
    w.s = 100;
    w.i = WAY.sections.findIndex((k) => k.s1 > 100);
    const back = resetSweep(w, 80);
    expect(back.length).toBeGreaterThan(0);
    expect(w.s).toBeLessThan(80 - 20);
    expect(w.wait).toBe(SWEEP.grace);
  });

  it('a loose slab holds you a moment, goes, and comes back', () => {
    const sim = mission(['springBoots']);
    calm(sim);
    const slab = MISSION2.blocks.find((b) => b.loose)!;
    sim.player.pos = { x: (slab.min.x + slab.max.x) / 2, y: slab.max.y + 0.01, z: (slab.min.z + slab.max.z) / 2 };
    sim.player.vel = v3();
    const ev = run(sim, 0.3);
    expect(ev.some((e) => e.type === 'looseShake')).toBe(true);
    expect(sim.culled.has(slab.group!)).toBe(false);
    run(sim, LOOSE.hold);
    expect(sim.culled.has(slab.group!)).toBe(true);
    putAt(sim, 5);
    run(sim, LOOSE.back + 0.2);
    expect(sim.culled.has(slab.group!)).toBe(false);
  });

  it("his cuts across the way always warn first; between them there's time to cross; low ones are jumped, high ones slid under", () => {
    const slices = MISSION2.slices!;
    expect(slices.length).toBeGreaterThan(8);
    const box = (y: number, body = PLAYER_BODY) => (s: (typeof slices)[number], now: { dx: number; dz: number }) => bodyBox({ x: (s.a.x + s.b.x) / 2 + now.dx, y: s.a.y + y, z: (s.a.z + s.b.z) / 2 + now.dz }, body);
    for (const s of slices) {
      let was = 'off';
      let clear = 0;
      for (let t = 0; t < s.every * 2; t += DT) {
        const n = sliceAt(s, t);
        if (n.state === 'cut' && t > DT) expect(['warn', 'cut']).toContain(was);
        if (n.state !== 'cut') clear += DT / 2;
        was = n.state;
        if (n.state !== 'cut') continue;
        expect(sliceCatches(s, n, box(0)(s, n))).toBe(true);
        expect(sliceCatches(s, n, box(1.2)(s, n))).toBe(s.kind !== 'low');
        expect(sliceCatches(s, n, box(0, SLIDE_BODY)(s, n))).toBe(s.kind !== 'high');
      }
      expect(clear).toBeGreaterThan(SLICE.warn);
    }
  });
});

// --- EDGE ---

const spawn = MISSION2.boss!;
function awake(): Boss {
  const b = createBoss(spawn);
  b.mode = 'idle';
  b.t = 0;
  b.edge!.cinematic = false;
  return b;
}
const M = SQUARE_AT;
const step = (b: Boss, feet: Vec3, seconds: number, rng = () => 0.5) => {
  const outs = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) outs.push(stepBoss(b, DT, { feet, chest: { ...feet, y: feet.y + 1 }, rng } as never));
  return outs as unknown as { edge: ReturnType<typeof import('../src/game/edge')['stepEdge']> }[];
};
/** Half health already gone: the square in four. */
function halved(): Boss {
  const b = awake();
  b.hp = EDGE.hp / 2 - 1;
  step(b, v3(M.x + 6, 0, M.z + 6), EDGE.phaseTime + 0.2);
  b.mode = 'idle';
  b.t = 0;
  return b;
}
const E = (b: Boss): EdgeState => b.edge!;

describe("EDGE's guard", () => {
  it('turns shots from the front, not from behind, and not while he is open', () => {
    const b = awake();
    b.yaw = 0;
    const front = { x: b.pos.x, y: 1.4, z: b.pos.z - 1 }, back = { x: b.pos.x, y: 1.4, z: b.pos.z + 1 };
    expect(edgeGuards(b, front)).toBe(true);
    expect(edgeGuards(b, back)).toBe(false);
    b.mode = 'slam';
    E(b).stage = 2;
    expect(edgeOpen(b)).toBe(true);
    expect(edgeGuards(b, front)).toBe(false);
  });

  it("an Ultra Blast knocks it aside once; he's braced for the next, for a while", () => {
    const b = awake();
    expect(edgeBreak(b, 4)).toBe(true);
    expect(b.mode).toBe('dazed');
    b.mode = 'idle';
    expect(edgeBreak(b, 4)).toBe(false);
    E(b).braced = 0;
    expect(edgeBreak(b, 4)).toBe(true);
    expect(edgeBreak(b, 0.5)).toBe(false);
  });

  it('damage counts for less on a boss, as on every boss', () => {
    const b = awake();
    const back = { x: b.pos.x, y: 1.4, z: b.pos.z + 1 };
    b.yaw = 0;
    b.invuln = 0;
    damageBoss(b, 1, 'buster', back);
    expect(b.hp).toBeCloseTo(EDGE.hp - BOSS_TOUGHNESS);
  });
});

describe('the pylons (first half)', () => {
  const lunge = (b: Boss, i: number) => {
    const k = E(b).pylons[i].at;
    b.pos = v3(M.x, 0, M.z);
    b.mode = 'lunge';
    b.t = EDGE.lungeWarn[0] - DT;
    E(b).stage = 0;
    E(b).combo = 1;
    E(b).from = { ...b.pos };
    E(b).to = { ...k };
  };

  it('a lunge that finds a live one shorts him: hurt, down, open; that pylon is spent, then live again', () => {
    const b = awake();
    lunge(b, 1);
    const outs = step(b, v3(M.x + 12, 0, M.z + 12), 1);
    const hit = outs.find((o) => o.edge.shorted);
    expect(hit!.edge.shorted!.pylon).toBe(1);
    expect(b.mode).toBe('caught');
    expect(edgeOpen(b)).toBe(true);
    expect(b.hp).toBe(EDGE.hp - EDGE.pylon.damage[0]);
    expect(E(b).pylons[1].state).toBe('spent');
    E(b).pylons[1].t = EDGE.pylon.spent[0];
    expect(step(b, v3(M.x + 12, 0, M.z + 12), DT)[0].edge.live).toBe(1);
  });

  it('a spent one does nothing to him', () => {
    const b = awake();
    E(b).pylons[1].state = 'spent';
    lunge(b, 1);
    expect(step(b, v3(M.x + 12, 0, M.z + 12), 1).some((o) => o.edge.shorted)).toBe(false);
  });

  it('it never finishes him in the first half: he goes down to come back worse', () => {
    const b = awake();
    b.hp = 2;
    lunge(b, 0);
    step(b, v3(M.x + 12, 0, M.z + 12), 0.6);
    expect(b.hp).toBeGreaterThan(0);
    expect(b.mode).toBe('caught');
    step(b, v3(M.x + 12, 0, M.z + 12), EDGE.pylon.down[0] + 0.2);
    expect(b.mode).toBe('phase');
  });

  it('he learns: dodge the same side twice and the next line leads you there', () => {
    const b = awake();
    const e = E(b);
    for (let i = 0; i < 2; i++) {
      b.pos = v3(M.x, 0, M.z + 4);
      b.mode = 'lunge';
      b.t = 0;
      e.stage = 1;
      e.combo = 1;
      e.count = 0;
      e.from = { ...b.pos };
      e.to = v3(M.x, 0, M.z - 2);
      step(b, v3(M.x + 2.5, 0, M.z), 0.6);
    }
    expect(Math.abs(e.read)).toBe(1);
  });
});

describe('his grid, waves and rings', () => {
  it('the grid always warns, one line is through you, and there is room between', () => {
    const b = awake();
    b.mode = 'grid';
    b.t = 0;
    const feet = v3(M.x + 3, 0, M.z + 3);
    step(b, feet, 0.05);
    const lines = E(b).lines;
    expect(lines.length).toBeGreaterThan(4);
    expect(lines.some((l) => Math.abs(feet[l.axis] - l.at) < 0.01)).toBe(true);
    expect(lines.every((l) => !lineCuts(l))).toBe(true);
    let caught = false, safe = true;
    const axis = lines[0].axis;
    for (let t = 0; t < 1.5; t += DT) {
      step(b, feet, DT);
      caught ||= E(b).lines.some((l) => lineHits(l, feet));
      safe &&= !E(b).lines.some((l) => lineHits(l, { ...feet, [axis]: feet[axis] + EDGE.grid.space / 2 }));
    }
    expect(caught).toBe(true);
    expect(safe).toBe(true);
  });

  it('a low wave and a ring are jumped, a high wave slid under', () => {
    const w = (low: boolean) => ({ pos: v3(), dir: { x: 0, z: 1 }, life: 1, hit: false, low });
    expect(waveCatches(w(true), bodyBox(v3(0, 0, 0), PLAYER_BODY))).toBe(true);
    expect(waveCatches(w(true), bodyBox(v3(0, 1, 0), PLAYER_BODY))).toBe(false);
    expect(waveCatches(w(false), bodyBox(v3(0, 0, 0), PLAYER_BODY))).toBe(true);
    expect(waveCatches(w(false), bodyBox(v3(0, 0, 0), SLIDE_BODY))).toBe(false);
    const ring = { centre: v3(), r: 3, hit: false };
    expect(ringCatches(ring, bodyBox(v3(3, 0, 0), PLAYER_BODY))).toBe(true);
    expect(ringCatches(ring, bodyBox(v3(3, 0.9, 0), PLAYER_BODY))).toBe(false);
  });
});

describe('limits removed (second half)', () => {
  it('at half health he shuts down, comes back up, and cuts the square into four', () => {
    const b = awake();
    b.hp = EDGE.hp / 2;
    const outs = step(b, v3(M.x + 6, 0, M.z + 6), EDGE.phaseTime + 0.1);
    expect(outs.filter((o) => o.edge.downAt).length).toBe(1);
    expect(outs.filter((o) => o.edge.phased).length).toBe(1);
    expect(outs.filter((o) => o.edge.split).length).toBe(1);
    expect(E(b).split).toBe(true);
    for (let i = 0; i < 4; i++) {
      expect(islandOf(E(b), islandMid(E(b), i))).toBe(i);
      expect(breakerReady(E(b), i)).toBe(true);
    }
    expect(islandOf(E(b), M)).toBe(-1);
  });

  it("a breaker thrown while he's busy on its island shorts him; on guard, he hops off it", () => {
    const b = halved();
    const on = islandMid(E(b), 0), feet = islandMid(E(b), 3);
    b.pos = { ...on };
    b.mode = 'dazed';
    b.t = 0;
    const hp = b.hp;
    expect(throwBreaker(b, 0)).toBe(true);
    expect(throwBreaker(b, 0)).toBe(false);
    const outs = step(b, feet, EDGE.breaker.warn + 0.05);
    expect(outs.some((o) => o.edge.zapped === 0)).toBe(true);
    expect(b.mode).toBe('caught');
    expect(b.hp).toBe(hp - EDGE.pylon.damage[1]);

    const c = halved();
    c.pos = { ...on };
    throwBreaker(c, 0);
    expect(c.mode).toBe('hop');
    const after = step(c, feet, EDGE.breaker.warn + 0.6);
    expect(after.some((o) => o.edge.evaded)).toBe(true);
    expect(after.some((o) => o.edge.shorted)).toBe(false);
    expect(islandOf(E(c), c.pos)).not.toBe(0);
  });

  it('siphoning mends him (never past half), and his breaker thrown then costs him more', () => {
    const b = halved();
    b.hp = 20;
    E(b).siphonCool = 0;
    E(b).bitCool = 5;
    const feet = islandMid(E(b), 3);
    b.t = 99;
    step(b, feet, DT * 2);
    expect(b.mode).toBe('siphon');
    const i = E(b).plug;
    step(b, feet, EDGE.siphon.start + 1);
    expect(b.hp).toBeGreaterThan(20);
    const hp = b.hp;
    throwBreaker(b, i);
    step(b, feet, EDGE.breaker.warn + 0.05);
    expect(b.mode).toBe('caught');
    expect(hp + EDGE.siphon.heal * EDGE.breaker.warn - b.hp).toBeGreaterThan(EDGE.pylon.damage[1] + 2);
  });

  it('his bits go one at a time, each stopping following you before it flies; a shot breaks one', () => {
    const b = halved();
    b.mode = 'bits';
    b.t = 0;
    const feet = islandMid(E(b), 3);
    const outs = step(b, feet, EDGE.bits.throwTime + 0.2);
    expect(outs.some((o) => o.edge.bitsAt)).toBe(true);
    const k = E(b).bits;
    expect(k.length).toBe(EDGE.bits.count);
    expect(k.filter((x) => x.state === 'aim').length).toBe(1);
    expect(hitBit(k[0], 0.5)).toBe(false);
    expect(hitBit(k[0], 0.5)).toBe(true);
    expect(k[0].state).toBe('broken');
    expect(hitBit(k[0], 5)).toBe(false);
  });

  it('off the edge, you are put back on an island (not his); die, and the square is whole again for the rematch', () => {
    const sim = squareSim(3);
    run(sim, EDGE.cine.end + 0.5);
    const b = sim.boss!;
    expect(sim.culled.has('sqRoof')).toBe(true);
    b.hp = 40;
    b.mode = 'idle';
    b.t = 0;
    sim.player.pos = { ...islandMid(b.edge!, 3) };
    for (let t = 0; t < 8 && !b.edge!.split; t += DT) {
      sim.hp = 28;
      run(sim, DT);
    }
    for (const g of ['sqCity', 'sqRim', 'sqCross']) expect(sim.culled.has(g), g).toBe(true);
    sim.hp = 28;
    sim.player.pos = { x: M.x, y: -14.9, z: M.z };
    sim.player.vel = v3(0, -20, 0);
    const ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(islandOf(b.edge!, sim.player.pos)).toBeGreaterThanOrEqual(0);
    expect(islandOf(b.edge!, sim.player.pos)).not.toBe(islandOf(b.edge!, b.pos));
    sim.hp = 1;
    sim.player.pos = { x: M.x, y: -14.9, z: M.z };
    sim.player.vel = v3(0, -20, 0);
    run(sim, 5);
    expect(sim.hp).toBeGreaterThan(20);
    for (const g of ['sqRoof', 'sqCity', 'sqRim', 'sqCross']) expect(sim.culled.has(g), g).toBe(false);
    expect(sim.boss!.edge!.split).toBe(false);
    expect(sim.boss!.hp).toBe(EDGE.hp);
  });
});

describe('the fight, played', () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  const clever = seeds.map((s) => fightEdge(s, { skill: 0.95 }));
  const plain = seeds.map((s) => fightEdge(s, { skill: 0.95, plain: true }));

  it('using the pylons and breakers wins it; ignoring them is much longer and much worse', () => {
    expect(clever.filter((r) => r.won).length).toBeGreaterThanOrEqual(4);
    const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
    expect(mean(plain.map((r) => r.t))).toBeGreaterThan(mean(clever.map((r) => r.t)) * 1.3);
    expect(mean(plain.map((r) => r.taken))).toBeGreaterThan(mean(clever.map((r) => r.taken)));
    expect(plain.filter((r) => r.won).length).toBeLessThan(6);
  });

  it('both halves happen, shorts in each, and nobody wins it in a moment', () => {
    for (const r of clever.filter((c) => c.won)) {
      expect(r.split).toBeGreaterThan(20);
      expect(r.t).toBeGreaterThan(45);
      expect(r.log.edgeShorted).toBeGreaterThanOrEqual(3);
      expect(r.log.islandLive).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('the Edge Blade', () => {
  it('three cuts in a row; the third bites hardest', () => {
    const s = createBlade();
    const cuts: number[] = [];
    for (let i = 0; i < 120; i++) {
      const out = stepBlade(s, DT, i % 30 === 0, false);
      if (out.swing !== null) cuts.push(out.swing);
    }
    expect(cuts).toEqual([0, 1, 2]); // (the fourth press came while it rested)
    expect(BLADE.damage[2]).toBeGreaterThan(BLADE.damage[0]);
  });

  it('after a string of cuts it rests two seconds, then starts a fresh string', () => {
    const s = createBlade();
    let ready = 0;
    const press = (n: number) => {
      const cuts: number[] = [];
      for (let i = 0; i < n; i++) {
        const out = stepBlade(s, DT, i % 30 === 0, false);
        if (out.swing !== null) cuts.push(out.swing);
        if (out.ready) ready++;
      }
      return cuts;
    };
    expect(press(61)).toEqual([0, 1, 2]);
    // Mashing through the rest does nothing
    expect(press(Math.round((BLADE.cooldown - 0.1) / DT) - 1)).toEqual([]);
    expect(ready).toBe(0);
    press(Math.round(0.2 / DT));
    expect(ready).toBe(1);
    expect(press(1)).toEqual([0]);
  });

  it('a single cut, left at that: the rest counts from it', () => {
    const s = createBlade();
    expect(stepBlade(s, DT, true, false).swing).toBe(0);
    let t = DT, again = -1;
    for (; t < 0.8; t += DT) stepBlade(s, DT, false, false); // the window runs out
    for (; t < 4; t += DT) {
      if (stepBlade(s, DT, true, false).swing !== null) { again = t; break; }
    }
    expect(again).toBeGreaterThanOrEqual(BLADE.cooldown - 0.05);
    expect(again).toBeLessThan(BLADE.cooldown + 0.1);
  });

  it('a lunge ends a string too', () => {
    const s = createBlade();
    for (let t = 0; t < BLADE.chargeTime + 0.05; t += DT) stepBlade(s, DT, false, true);
    expect(stepBlade(s, DT, false, false).lunge).toBe(true);
    expect(stepBlade(s, DT, true, true).swing).toBeNull();
    expect(s.cool).toBeGreaterThan(BLADE.cooldown - 0.1);
  });

  it('cuts what is in front, in reach', () => {
    const eye = v3(0, 1.5, 0);
    expect(inCut(eye, 0, v3(0, 1, -2))).toBe(true);
    expect(inCut(eye, 0, v3(0, 1, 2))).toBe(false);
    expect(inCut(eye, 0, v3(0, 1, -5))).toBe(false);
  });

  it('hits an enemy in front of you, in the sim', () => {
    const sim = mission(['edgeBlade']);
    const e = sim.enemies.filter((k) => k.kind === 'hopper').sort((a, b) => b.pos.z - a.pos.z)[0];
    sim.player.pos = v3(e.pos.x, 0.01, e.pos.z + 1.6);
    sim.player.yaw = 0;
    const hp = e.hp;
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    const ev = sim.drain();
    expect(ev.some((k) => k.type === 'swing')).toBe(true);
    expect(e.hp).toBeLessThan(hp);
  });

  it('hold and let go: a lunge', () => {
    const sim = mission(['edgeBlade']);
    calm(sim);
    run(sim, 0.3);
    const z0 = sim.player.pos.z;
    run(sim, BLADE.chargeTime + 0.1, { meleeHeld: true });
    const ev = run(sim, 0.4);
    expect(ev.some((k) => k.type === 'lunge')).toBe(true);
    expect(z0 - sim.player.pos.z).toBeGreaterThan(3);
  });

  it('swing as a shot arrives and it goes back as yours', () => {
    const sim = mission(['edgeBlade']);
    calm(sim);
    run(sim, 0.2);
    const c = sim.chest();
    sim.enemyShots.push({ pos: { x: c.x, y: c.y, z: c.z - 1.5 }, vel: { x: 0, y: 0, z: 12 }, life: 3 });
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    const ev = sim.drain();
    expect(ev.some((k) => k.type === 'parried')).toBe(true);
    expect(sim.enemyShots.length).toBe(0);
    expect(sim.shots.length).toBe(1);
    expect(sim.shots[0].vel.z).toBeLessThan(0);
  });

  it('a tap while it rests does nothing now: no flick, no parry', () => {
    const sim = mission(['edgeBlade']);
    calm(sim);
    run(sim, 0.2);
    for (let i = 0; i < 3; i++) {
      sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
      run(sim, 0.3);
    }
    expect(sim.blade.cool).toBeGreaterThan(1);
    const c = sim.chest();
    sim.enemyShots.push({ pos: { x: c.x, y: c.y, z: c.z - 1.5 }, vel: { x: 0, y: 0, z: 12 }, life: 3 });
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    expect(sim.drain().some((k) => k.type === 'parried')).toBe(false);
  });

  it('sword dash: press it mid-slide, even while it rests, and shots from any side go back', () => {
    const sim = mission(['edgeBlade']);
    calm(sim);
    run(sim, 0.3);
    for (let i = 0; i < 3; i++) {
      sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
      run(sim, 0.3);
    }
    const cool = sim.blade.cool;
    expect(cool).toBeGreaterThan(1);
    sim.step({ ...idle, slidePressed: true }, DT);
    expect(sim.player.slide).toBeGreaterThan(0);
    const c = sim.chest();
    // One coming from behind, one from the side
    sim.enemyShots.push({ pos: { x: c.x, y: c.y, z: c.z + 2 }, vel: { x: 0, y: 0, z: -12 }, life: 3 });
    sim.enemyShots.push({ pos: { x: c.x + 2, y: c.y, z: c.z }, vel: { x: -12, y: 0, z: 0 }, life: 3 });
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    const ev = [...sim.drain(), ...run(sim, 0.1, { meleeHeld: true })];
    expect(ev.some((k) => k.type === 'swordDash')).toBe(true);
    expect(ev.some((k) => k.type === 'swing')).toBe(false);
    expect(ev.filter((k) => k.type === 'parried').length).toBe(2);
    expect(sim.enemyShots.length).toBe(0);
    expect(sim.blade.cool).toBeGreaterThan(cool - 0.3); // the rest goes on
  });

  it('a sword dash cuts what you slide through, once, and holding it on charges no lunge', () => {
    const sim = mission(['edgeBlade']);
    const e = sim.enemies.filter((k) => k.kind === 'hopper').sort((a, b) => b.pos.z - a.pos.z)[0];
    for (const k of sim.enemies) if (k !== e) k.alive = false;
    e.warp = 5; // (it holds still)
    sim.player.pos = v3(e.pos.x, 0.01, e.pos.z + 1.2);
    sim.player.yaw = 0;
    run(sim, 0.2); // standing
    const hp = e.hp;
    sim.step({ ...idle, slidePressed: true, meleePressed: true, meleeHeld: true }, DT);
    let ev = sim.drain();
    expect(ev.some((k) => k.type === 'swordDash')).toBe(true);
    expect(e.hp).toBe(hp - BLADE.sweepDamage);
    // Held on through the slide and after: it cuts it once, and charges no lunge
    ev = run(sim, 1, { meleeHeld: true });
    expect(e.hp).toBe(hp - BLADE.sweepDamage);
    expect(sim.blade.held).toBe(0);
    expect(run(sim, 0.2).some((k) => k.type === 'lunge')).toBe(false);
  });

  it('out of a slide, a press is a swing as ever', () => {
    const s = createBlade();
    expect(trySweep(s, false, true)).toBe(false);
    expect(stepBlade(s, DT, true, true).swing).toBe(0);
    expect(trySweep(s, true, true)).toBe(true);
    expect(trySweep(s, true, true)).toBe(false); // one per dash
    trySweep(s, false, false);
    expect(trySweep(s, true, true)).toBe(true); // the next one
  });

  it('a spawned enemy warps in: it does nothing till it has formed', () => {
    const sim = mission();
    const e = sim.enemies.find((k) => k.kind === 'hopper')!;
    sim.player.pos = v3(e.pos.x, 0.01, e.pos.z + 3);
    run(sim, 0.3);
    e.warp = WARP_IN;
    const at = { ...e.pos };
    run(sim, WARP_IN - 0.05);
    expect(e.pos).toEqual(at);
    expect(e.warp).toBeGreaterThan(0);
    run(sim, 0.1);
    expect(e.warp).toBe(0);
  });

  it('no blade, no swing', () => {
    const sim = mission([]);
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    expect(sim.drain().some((k) => k.type === 'swing')).toBe(false);
  });
});
