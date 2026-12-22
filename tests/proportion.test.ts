// OUT OF PROPORTION's handles, its train, being small, and SCALE's four acts (src/game/proportion.ts, scale.ts).
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../src/game/collision';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { SCALE, moveScale } from '../src/game/scale';
import { EXPRESS, HAMMER, RATIO, STRETCH, createExpress, createStretch, expressBox, expressEngine, hitExpress, hitStretch, resizeAt, stepExpress, stepStretch, stretchHandle } from '../src/game/proportion';
import { COUNTRY, MINIS, PROPORTION, RESERVOIR, SCALE_HOME, SMALL_SQUARE, STREET, TIER, WALKER_LEVEL, groundAt } from '../src/levels/walker';
import { WALKER as LINES } from '../src/story/script';
import { DT, idle, seeded } from './cityBot';
import { aimAt, fighter, toward } from './scaleBot';

function level(seed = 1) {
  const sim = new Sim(WALKER_LEVEL, seeded(seed), [], {});
  for (const e of sim.enemies) e.alive = false;
  return sim;
}
function put(sim: Sim, x: number, y: number, z: number) {
  sim.player.pos = { x, y, z };
  sim.player.vel = { x: 0, y: 0, z: 0 };
  sim.player.yaw = 0;
}
function run(sim: Sim, seconds: number, input: Partial<SimInput> | (() => Partial<SimInput>) = {}, until = () => false): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < seconds / DT && !until(); i++) {
    sim.step({ ...idle, ...(typeof input === 'function' ? input() : input) }, DT);
    out.push(...sim.drain());
  }
  return out;
}
const shootAt = (sim: Sim, at: () => Vec3) => () => { aimAt(sim, at()); return { fireHeld: true, firePressed: true }; };
const stretch = (sim: Sim, id: string) => sim.stretches.find((s) => s.spec.id === id)!;

describe("SCALE's handles", () => {
  it('blue: the swing bridge stretches over the gap, and you walk across dry', () => {
    const sim = level(), s = stretch(sim, 'causeway');
    put(sim, 0, 0.1, RESERVOIR.gap.z0 + 8);
    run(sim, 6, shootAt(sim, () => stretchHandle(s)), () => s.state === 'held');
    expect(s.state).toBe('held');
    sim.player.yaw = 0;
    let low = 9;
    run(sim, 8, () => { low = Math.min(low, sim.player.pos.y); return { moveZ: 1 }; }, () => sim.player.pos.z < RESERVOIR.gap.z1 - 4);
    expect(sim.player.pos.z).toBeLessThan(RESERVOIR.gap.z1 - 3);
    expect(low).toBeGreaterThan(-0.3);
  });

  it('red: a ram goes out, flattens a machine in its way, and comes back to go again', () => {
    const sim = level(), s = stretch(sim, 'pitchW'), h = stretchHandle(s);
    const e = sim.enemies.find((q) => q.kind === 'rammer') ?? sim.enemies[0];
    e.alive = true;
    e.pos = { x: (s.spec.from.max.x + s.spec.to.max.x) / 2, y: s.box.min.y + e.radius, z: h.z };
    e.hp = 5;
    put(sim, h.x + 9, 0.1, h.z + 9);
    const ev = run(sim, 4, shootAt(sim, () => stretchHandle(s)), () => s.k > 0.99);
    expect(ev.some((x) => x.type === 'stretch' && x.what === 'out')).toBe(true);
    expect(e.alive).toBe(false);
    run(sim, STRETCH.ram.hold + STRETCH.ram.back + STRETCH.ram.wait + 0.3);
    expect(s.state).toBe('rest');
    expect(s.k).toBe(0);
    expect(hitStretch(s, 99)).toBe('out');
  });

  it("green: the lift goes up with you on it, high enough to walk over the towers", () => {
    const sim = level(), s = stretch(sim, 'slab');
    put(sim, 3.4, s.box.max.y + 0.05, -45.6);
    run(sim, 0.2);
    expect(hitStretch(s, 99)).toBe('out');
    run(sim, STRETCH.out.lift + 0.3);
    expect(sim.player.pos.y).toBeGreaterThan(TIER.towers.y + 8);
    expect(sim.player.grounded).toBe(true);
  });

  it('a press shakes before it shuts, hurts if it catches you, and shot enough it jams open', () => {
    const s = createStretch({ ...PROPORTION.stretches.find((q) => q.kind === 'press')!, phase: 0 });
    const seen: string[] = [];
    for (let i = 0; i < 4 / DT; i++) { const o = stepStretch(s, DT, false, true); if (o.cue) seen.push(o.cue); }
    expect(seen.slice(0, 3)).toEqual(['warn', 'out', 'shut']);
    expect(hitStretch(s, STRETCH.hp.press + 1)).toBe('jam');
    for (let i = 0; i < 2 / DT; i++) stepStretch(s, DT, false, true);
    expect(s.state).toBe('done');
    expect(s.k).toBe(0);

    const sim = level(), q = stretch(sim, 'press1w'), b = q.spec.to;
    put(sim, (q.spec.from.max.x + b.max.x) / 2, groundAt(0, (b.min.z + b.max.z) / 2) + 0.05, (b.min.z + b.max.z) / 2);
    const ev = run(sim, 4);
    expect(ev.filter((x) => x.type === 'hurt').length).toBeGreaterThan(0);
  });

  it('the presses can be run: time it, and nobody lays a brick on you', () => {
    const sim = level();
    sim.fired.add('shrunk');
    put(sim, 0, TIER.downtown.y + 0.1, 22);
    const hp = sim.hp;
    run(sim, 40, () => {
      const z = sim.player.pos.z;
      const next = sim.stretches.filter((s) => s.spec.kind === 'press' && s.box.max.z > z - 7 && s.box.min.z < z + 1);
      const shut = next.some((s) => s.state !== 'rest' && s.state !== 'back') || next.some((s) => s.state === 'rest' && s.t > 0.35);
      const inIt = next.some((s) => s.box.min.z - 1.5 < z && s.box.max.z + 1.5 > z);
      return { moveZ: !shut || inIt ? 1 : 0, slidePressed: inIt };
    }, () => sim.player.pos.z < -10);
    expect(sim.player.pos.z).toBeLessThan(-9);
    expect(sim.hp).toBe(hp);
  });

  it('every handle in the town can be got at: none is inside a block', () => {
    const sim = level();
    for (const s of sim.stretches) {
      if (s.spec.kind === 'gate') continue; // (under the ground till it's up)
      const h = stretchHandle(s);
      expect(WALKER_LEVEL.blocks.some((b) => !b.unseen && h.x > b.min.x && h.x < b.max.x && h.y > b.min.y && h.y < b.max.y && h.z > b.min.z && h.z < b.max.z), s.spec.id).toBe(false);
    }
  });
});

describe('the express', () => {
  it('whistles, comes across, and hits hard; stood off the line it goes by', () => {
    const e = createExpress(PROPORTION.express!);
    e.on = true;
    const seen: string[] = [];
    let most = 0;
    for (let i = 0; i < 12 / DT; i++) { const w = stepExpress(e, DT); if (w) seen.push(w); const b = expressBox(e); if (b) most = Math.max(most, b.max.x - b.min.x); }
    expect(seen.slice(0, 2)).toEqual(['warn', 'go']);
    expect(most).toBeGreaterThan(30);
    for (const [z, hit] of [[31.5, true], [40, false]] as const) {
      const sim = level();
      sim.fired.add('shrunk');
      put(sim, 0, groundAt(0, z) + 0.6, z);
      const ev = run(sim, 9);
      expect(ev.some((x) => x.type === 'express' && x.what === 'hit'), `at ${z}`).toBe(hit);
    }
  });

  it('enough in its engine, and it comes off the rails for good', () => {
    const e = createExpress(PROPORTION.express!);
    e.on = true;
    while (e.state !== 'run' || expressEngine(e).x < 0) stepExpress(e, DT);
    expect(hitExpress(e, EXPRESS.hp - 1)).toBe(false);
    expect(hitExpress(e, 2)).toBe(true);
    for (let i = 0; i < 20 / DT; i++) stepExpress(e, DT);
    expect(e.state).toBe('wreck');
    expect(expressBox(e)).toBe(null);
  });
});

describe('small', () => {
  it("the street you're small in is the town's own, five times over", () => {
    const big = MINIS.filter((m) => Math.abs(m.pos.x - STREET.at.x) < 40 && m.pos.z > -90 && m.pos.z < 30 && m.kind === 'house');
    expect(big.length).toBeGreaterThan(4);
    for (const m of big) {
      const x = (m.pos.x - STREET.at.x) / RATIO, z = STREET.z0 + (m.pos.z - STREET.at.z) / RATIO;
      const t = MINIS.find((q) => q.kind === 'house' && Math.hypot(q.pos.x - x, q.pos.z - z) < 0.05);
      expect(t, `${x}, ${z}`).toBeTruthy();
      expect(m.h).toBeCloseTo(t!.h * RATIO);
    }
  });

  it("act 2's hammers can be got out from under at a run, no boosts; and a hop clears what comes after", () => {
    for (const seed of [1, 2, 3]) {
      const sim = level(seed), b = sim.boss!, q = PROPORTION.small!;
      put(sim, q.at.x, q.at.y, q.at.z);
      b.mode = 'idle';
      moveScale(b, 2, q);
      run(sim, 0.2);
      let down = 0, hit = 0;
      sim.hp = 28;
      run(sim, 45, () => {
        const p = sim.player.pos, s = b.scale!, h = s.hammers.find((k) => (k.phase === 'aim' && k.t > HAMMER.aim - HAMMER.lock + 0.2) || k.phase === 'fall');
        const cx = q.centre.x, cz = q.centre.z;
        // Round the square; when a shadow stops, straight away from it (a fifth of a second to see it)
        let go = toward(sim, cx + Math.cos(sim.time * 0.5) * 18 - p.x, cz + Math.sin(sim.time * 0.5) * 18 - p.z);
        if (h) { const dx = p.x - h.at.x, dz = p.z - h.at.z, l = Math.hypot(dx, dz); if (l < 8) go = l < 0.3 ? toward(sim, cx - p.x, cz - p.z) : toward(sim, dx, dz); }
        const hop = s.rings.some((r) => { const d = Math.hypot(p.x - r.centre.x, p.z - r.centre.z) - Math.max(r.r, r.from ?? 0); return d > -1 && d < 2.6; });
        const evs = sim.hp; if (evs < 28) { hit++; sim.hp = 28; }
        down += s.hammers.filter((k) => k.phase === 'fall' && k.t < DT).length;
        return { ...go, jumpPressed: hop && sim.player.grounded, jumpHeld: hop || !sim.player.grounded };
      });
      expect(down).toBeGreaterThan(8);
      expect(hit, `seed ${seed}: ${hit} of ${down}`).toBeLessThan(down * 0.12);
    }
  });

  it('SCALE shrinks you (you look smaller and smaller, then the street is huge); reach the handle and you grow back', () => {
    const sim = level(4);
    put(sim, 0, TIER.suburbs.y + 0.1, 78);
    const ev = run(sim, 6, { moveZ: 1 }, () => !!sim.resizing);
    expect(sim.resizing?.what).toBe('shrunk');
    expect(resizeAt({ ...sim.resizing!, t: sim.resizing!.time })).toBeCloseTo(1 / RATIO);
    ev.push(...run(sim, 3, {}, () => !sim.resizing));
    expect(sim.small).toBe(true);
    expect(sim.sized).toBe(1);
    sim.hp = 1e6; // (its hammers are for the next test)
    const w = PROPORTION.shrink!;
    ev.push(...run(sim, 60, () => { aimAt(sim, { ...w.handle, y: 2 }); return { moveZ: 1, slidePressed: true }; }, () => sim.resizing?.what === 'back'));
    expect(sim.resizing?.what).toBe('back');
    ev.push(...run(sim, 4, {}, () => !sim.resizing));
    expect(sim.small).toBe(false);
    expect(Math.abs(sim.player.pos.x)).toBeLessThan(5);
    expect(sim.player.pos.z).toBeLessThan(62);
    expect(ev.filter((x) => x.type === 'resize' && x.done).length).toBe(2);
    // (and not again)
    put(sim, 0, TIER.suburbs.y + 0.1, 70);
    run(sim, 0.5);
    expect(sim.resizing).toBe(null);
  });

  it("the hammers' shadows stop before they fall: walk on out of them and you're never under one; stand still and you are", () => {
    for (const moves of [true, false]) {
      const sim = level(3);
      sim.fired.add('shrunk');
      put(sim, STREET.at.x, 0.1, -20);
      let caught = 0, n = 0;
      run(sim, 14, () => {
        n++;
        sim.hp = 28;
        const p = sim.player.pos, h = sim.hammers.find((q) => q.phase === 'aim' && q.t > HAMMER.aim - HAMMER.lock) ?? sim.hammers.find((q) => q.phase === 'fall');
        for (const q of sim.hammers) if (q.phase === 'down' && q.t < DT * 2 && Math.hypot(p.x - q.at.x, p.z - q.at.z) < HAMMER.reach) caught++;
        if (!moves || !h) return {};
        return { ...toward(sim, p.x - h.at.x + 0.1, -20 - p.z), slidePressed: n % 10 === 0 };
      });
      if (moves) expect(caught).toBe(0);
      else expect(caught).toBeGreaterThan(0);
    }
  });
});

describe('SCALE, four acts', () => {
  function fight(seed: number, skill: number, most: number, shoots = true) {
    const sim = level(seed);
    put(sim, 0, SCALE_HOME.y, SCALE_HOME.z + 20);
    const bot = fighter(sim, skill, seeded(seed + 9), shoots), acts = new Set<number>(), cues = new Set<string>();
    let t = 0;
    for (; t < most && !sim.finished && sim.winning <= 0 && sim.dying <= 0; t += DT) {
      sim.step(sim.boss!.mode === 'intro' || sim.boss!.mode === 'dormant' ? idle : bot(), DT);
      acts.add(sim.boss!.scale!.act);
      for (const e of sim.drain()) if (e.type === 'scaleCue') cues.add(e.what);
    }
    return { sim, acts, cues, t };
  }

  it('played well it goes through all four, and is trodden on, on one life', () => {
    const { sim, acts, cues, t } = fight(1, 1, 200);
    expect([...acts]).toEqual([1, 2, 3, 4]);
    expect(['dying', 'dead']).toContain(sim.boss!.mode);
    expect(t).toBeGreaterThan(60);
    for (const c of ['sweep', 'lance', 'fallen', 'crash', 'speck']) expect(cues.has(c), c).toBe(true);
  }, 60000);

  it("stood there not dodging or shooting, you go down", () => {
    expect(fight(2, 0, 120, false).sim.dying).toBeGreaterThan(0);
  }, 60000);

  it('down in act 3, you come back at act 3, not the start', () => {
    const sim = level();
    sim.scaleAct = 3;
    put(sim, 0, SCALE_HOME.y, SCALE_HOME.z + 20);
    run(sim, SCALE.introTime + 12, {}, () => sim.boss!.scale!.act === 3 && !sim.resizing);
    expect(sim.boss!.scale!.act).toBe(3);
    expect(Math.abs(sim.player.pos.x - COUNTRY.x)).toBeLessThan(COUNTRY.half);
    expect(sim.boss!.hp).toBeLessThan(SCALE.hp * 0.5);
  });

  it('and really go down there: you wake outside the square, walk in, and the fight picks up where it was', () => {
    const sim = level();
    sim.fired.add('shrunk');
    // In past the last checkpoint, as you would
    const last = WALKER_LEVEL.checkpoints[WALKER_LEVEL.checkpoints.length - 1].spawn;
    put(sim, last.x, last.y + 0.1, last.z + 1);
    run(sim, 0.5, { moveZ: 1 });
    put(sim, 0, SCALE_HOME.y, SCALE_HOME.z + 20);
    run(sim, SCALE.introTime + 0.5);
    const b = sim.boss!;
    for (const a of ['x', 'y', 'z'] as const) b.scale!.handles[a] = 0;
    b.mode = 'transform';
    b.t = 0;
    run(sim, 14, {}, () => b.scale!.act === 2 && !sim.resizing);
    expect(sim.scaleAct).toBe(2);
    sim.hp = 0.01;
    sim.invuln = 0;
    sim.hurt(100, null);
    run(sim, 6, {}, () => sim.dying <= 0 && Math.abs(sim.player.pos.x) < 40);
    expect(Math.hypot(sim.player.pos.x - last.x, sim.player.pos.z - last.z)).toBeLessThan(3);
    expect(sim.resizing).toBe(null);
    put(sim, 0, SCALE_HOME.y, SCALE_HOME.z + 20);
    sim.hp = 1e6;
    run(sim, SCALE.introTime + 12, {}, () => sim.boss!.scale!.act === 2 && !sim.resizing);
    expect(sim.boss!.scale!.act).toBe(2);
    expect(Math.abs(sim.player.pos.x - SMALL_SQUARE.x)).toBeLessThan(SMALL_SQUARE.half);
  });

  it('each act has its own ground under it, wherever you stand', () => {
    for (const at of [SMALL_SQUARE, COUNTRY])
      for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
        const x = at.x + dx * (at.half - 4), z = at.z + dz * (at.half - 4);
        expect(WALKER_LEVEL.blocks.some((b) => b.kind === 'floor' && b.min.x < x && b.max.x > x && b.min.z < z && b.max.z > z && Math.abs(b.max.y) < 0.2), `${x}, ${z}`).toBe(true);
      }
  });

  it('Rivet has something to say about all of it', () => {
    for (const id of ['bridge', 'ram', 'lift', 'gate', 'squash', 'press', 'jam', 'express', 'wreck', 'shrunk', 'street', 'hammer', 'back', 'sweep', 'lance', 'act2', 'act3', 'tall', 'wide', 'stuck', 'speck', 'won']) expect(LINES[id]?.length, id).toBeGreaterThan(0);
  });
});
