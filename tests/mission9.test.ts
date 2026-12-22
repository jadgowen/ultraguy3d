// Mission 9: CULL. The set struck round you, panels, the picture you've to stay in, the shutter, the drift; and CULL:
// its armour thrown at you, its pictures, its full view, and in through its lens.
import { describe, expect, it } from 'vitest';
import type { Boss } from '../src/game/boss';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { frameAt, shutterNow } from '../src/game/cosmos';
import { CULL, cullCentre } from '../src/game/cull';
import { ECHO, FULL, INSIDE } from '../src/game/cullFull';
import { DROPPED, FIELD_MIDDLE, TILE_GROUP, VOID, WALL_GROUP, tileSolid } from '../src/game/cullArena';
import { PANEL, solidAt as panelAt } from '../src/game/panels';
import { type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS } from '../src/game/tools';
import { ARENA, COURT, DESK, EYE_HALL, HIGH, LANE, MISSION9, PAD, PIECES, PORCH, ROAD } from '../src/levels/mission9';
import { CHAPTERS, MISSIONS } from '../src/levels/index';
import { ENDING_CRAWL, HAULER, MISSION9 as LINES, NOTES } from '../src/story/script';
import { seeded } from './cityBot';
import { cullFighter } from './cullBot';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: readonly string[] = ALL_TOOLS, rng: () => number = () => 0.5) {
  const sim = new Sim(MISSION9, rng, [], { tools: tools as never });
  for (const e of sim.enemies) e.alive = false;
  return sim;
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}, each?: () => void) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.();
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** Stands you on a tile of the broken field (by its slot). */
function onTile(sim: Sim, col: number, row: number) {
  const t = sim.arena!.tiles.find((k) => k.col === col && k.row === row && !k.dropped)!;
  sim.player.pos = v3(t.at.x, t.at.y, t.at.z);
  sim.player.vel = v3();
  return t;
}

/** Holds CULL where it is, doing nothing. */
function still(b: Boss) {
  b.mode = 'idle';
  b.t = 0;
  b.cull!.panels = [];
  b.cull!.refuge = null;
}

const solidAt = (boxes: readonly Box[], p: Vec3) => boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);

describe('the way to the middle', () => {
  it('every checkpoint is on solid ground, and the arena is wide', () => {
    for (const cp of MISSION9.checkpoints) expect(solidAt(MISSION9.blocks, v3(cp.spawn.x, cp.spawn.y - 0.5, cp.spawn.z))).toBe(true);
    expect(ARENA.x1 - ARENA.x0).toBeGreaterThanOrEqual(30);
  });

  it('a panel is solid but for its way through', () => {
    expect(panelAt({ kind: 'door', u: 2 }, 2.5, 1)).toBe(false);
    expect(panelAt({ kind: 'door', u: 2 }, 2 + PANEL.door + 0.2, 1)).toBe(true);
    expect(panelAt({ kind: 'hurdle', u: 0 }, 9, PANEL.hurdle + 0.1)).toBe(false);
    expect(panelAt({ kind: 'beam', u: 0 }, 9, PANEL.beam + 0.1)).toBe(true);
    expect(panelAt({ kind: 'window', u: 0 }, 0, 0.5)).toBe(true);
    expect(panelAt({ kind: 'window', u: 0 }, 0, 2)).toBe(false);
  });

  it("the road's only there in the picture", () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, -120);
    run(sim, 0.2);
    const near = ROAD[0], far = ROAD[ROAD.length - 1];
    expect(sim.solids.includes(near)).toBe(true);
    expect(sim.solids.includes(far)).toBe(false);
  });

  it('the shutter burns you in the open, and not behind something; its foot puts it out', () => {
    for (const hide of [false, true]) {
      const sim = mission();
      const c = sim.cosmos!;
      let burnt = false;
      run(sim, 7, {}, () => {
        const b = sim.movers[2].boxes[0], x = hide ? (b.min.x + b.max.x) / 2 : 8.4;
        sim.player.pos = v3(x, HIGH, hide ? b.max.z + 0.6 : -190);
        sim.player.vel = v3();
      }).forEach((e) => (burnt ||= e.type === 'cosmos' && e.what === 'burnt'));
      expect(burnt).toBe(!hide);
      sim.player.pos = v3(0, HIGH, EYE_HALL.z1 + 1.5);
      run(sim, 0.2);
      expect(shutterNow(c).state).toBe('out');
      expect(sim.culled.has('eyewall')).toBe(true);
    }
  });

  it('end to end: the set goes, the panels, the picture, the shutter, the drift, the porch', () => {
  const sim = mission(undefined, seeded(3));
  sim.level.minis?.splice(0);
  const p = sim.player;
  let t = 0; const ev: Record<string, number> = {};
  const step = (i: object) => { sim.step({ ...idle, ...i }, DT); t += DT; for (const e of sim.drain()) ev[e.type] = (ev[e.type] ?? 0) + 1; };
  const to = (x: number, z: number) => { p.yaw = Math.atan2(-(x - p.pos.x), -(z - p.pos.z)); };
  while (p.pos.z > -15 && t < 5) { to(0, -20); step({ moveZ: 1 }); }
  for (let i = 0; i < 120 * 10; i++) step({});
  expect(MISSION9.cosmos!.deletes[0].gone.every((g) => sim.culled.has(g))).toBe(true);
  // The lane, by reading the panel that's nearest
  let jump = 0, slideWait = 0;
  while (p.pos.z > COURT.z1 + 3 && t < 90 && sim.dying <= 0) {
    const c = sim.cosmos!;
    const mine = (q: (typeof c.panels)[number]) => q.axis === 'z' ? (q.at < p.pos.z ? p.pos.z - q.at : 99) : ((p.pos.x - q.at) * q.dir > 0 ? Math.abs(p.pos.x - q.at) : 99);
    const next = c.panels.filter((q) => q.wait <= 0.2 && !q.passed).sort((a, b) => mine(a) - mine(b))[0];
    let x = 0, z = p.pos.z - 4, go = 1; const d = next ? mine(next) : 99;
    let press = false, slide = false;
    if (next && next.axis === 'z') { if (next.cut.kind === 'door' || next.cut.kind === 'window') x = next.cut.u; if (d < 6 && Math.abs(x - p.pos.x) > 1.2) { z = p.pos.z - 0.5; } }
    else if (next && d < 14 && (next.cut.kind !== 'hurdle' && next.cut.kind !== 'beam')) { x = p.pos.x; z = next.cut.u; if (Math.abs(z - p.pos.z) < 0.5) go = 0; }
    const rel = (next?.speed ?? 9) + (next?.axis === 'z' ? 7 : 0);
    if (next && next.cut.kind !== 'door' && next.cut.kind !== 'beam' && d < rel * 0.28 && p.grounded) press = true;
    if (next && next.cut.kind === 'beam' && d < rel * 0.17 && p.grounded && slideWait <= 0) { slide = true; slideWait = 0.5; }
    slideWait -= DT;
    for (const [a] of LANE.gaps) if (p.pos.z > a && p.pos.z - a < 0.8 && p.grounded) press = true;
    if (!p.grounded && p.vel.y < 0 && LANE.gaps.some(([a, b]) => p.pos.z < a && p.pos.z > b) && jump === 1) { press = true; jump = 2; }
    if (press && p.grounded) jump = 1;
    to(x, z);
    step({ moveZ: go, jumpPressed: press, jumpHeld: true, slidePressed: slide });
  }
  expect(p.pos.z).toBeLessThan(COURT.z1 + 4);
  // The picture
  while (p.pos.z > PAD.z1 + 2 && t < 100) { to(0, PAD.z1); step({ moveZ: 1 }); }
  const c = sim.cosmos!;
  while (c.frame.state === 'waiting' && t < 110) step({});
  let falls = 0; let last = -1; let air = 0;
  while (c.frame.state !== 'there' && t < 180) {
    const f = frameAt(c);
    // the next slab on, that's there
    const here = ROAD.filter((b) => c.road.has(b.group!));
    const k0 = ROAD.findIndex((b) => Math.abs((b.min.x + b.max.x) / 2 - p.pos.x) < (b.max.x - b.min.x) / 2 + 0.3 && Math.abs((b.min.z + b.max.z) / 2 - p.pos.z) < (b.max.z - b.min.z) / 2 + 0.3);
    last = k0 < 0 && p.grounded ? -1 : Math.max(last, k0); const k = last;
    const on = [...ROAD.keys()].filter((i) => here.includes(ROAD[i]) && i > k);
    const n = on.length ? ROAD[on[0]] : null;
    const mid = n ? { x: (n.min.x + n.max.x) / 2, z: (n.min.z + n.max.z) / 2 } : f;
    const d = Math.hypot(mid.x - p.pos.x, mid.z - p.pos.z);
    to(mid.x, mid.z);
    const ahead = { x: p.pos.x - Math.sin(p.yaw) * 0.5, z: p.pos.z - Math.cos(p.yaw) * 0.5 };
    const g = sim.solids.some((b) => ahead.x > b.min.x && ahead.x < b.max.x && ahead.z > b.min.z && ahead.z < b.max.z && Math.abs(b.max.y - p.pos.y) < 0.6);
    const ahead2 = Math.hypot(mid.x - f.x, mid.z - f.z) < 5 ? 1 : 0;
    let press = false;
    if (!g && p.grounded) { press = true; air = 0; }
    if (!p.grounded) { air += DT; if (p.vel.y < -1 && air > 0.3 && !g) { press = true; air = -9; } }
    if (ev.pit) { falls++; delete ev.pit; }
    step({ moveZ: d > 0.4 ? ahead2 : 0, jumpPressed: press, jumpHeld: true });
  }
  expect(falls).toBeLessThan(3);
  while (p.pos.z > EYE_HALL.z0 + 1 && t < 200) { to(0, p.pos.z - 5); step({ moveZ: 1, jumpHeld: true }); }
  // From behind one thing to behind the next
  while (p.pos.z > EYE_HALL.z1 + 3 && t < 260 && sim.dying <= 0) {
    const s = shutterNow(c);
    const row = sim.movers.slice(0, 5).flatMap((m) => m.boxes).map((b) => ({ x: (b.min.x + b.max.x) / 2, z: b.max.z + 0.8 }));
    const best = row.filter((r) => r.z < p.pos.z + 9).sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z));
    if (s.state === 'shut' || s.state === 'out') { to(p.pos.x * 0.9, p.pos.z - 5); step({ moveZ: 1 }); }
    else { const q = best[0]; to(q.x, q.z); step({ moveZ: Math.hypot(q.x - p.pos.x, q.z - p.pos.z) > 0.3 ? 1 : 0 }); }
  }
  while (p.pos.z > DESK.z1 + 1.5 && t < 280) { to(0, p.pos.z - 5); step({ moveZ: 1 }); }
  // The drift
  for (let i = 0; i <= PIECES.length && t < 400; i++) {
    const m = i < PIECES.length ? sim.movers[5 + i].boxes[0] : { min: { x: -5, y: 5, z: PORCH.z1 }, max: { x: 5, y: HIGH, z: PORCH.z0 } };
    let n = 0; let a = 0;
    while (n++ < 120 * 12) {
      const mx = (m.min.x + m.max.x) / 2, mz = i < PIECES.length ? (m.min.z + m.max.z) / 2 : PORCH.z0 - 4;
      const d = Math.hypot(mx - p.pos.x, mz - p.pos.z);
      if (p.grounded && Math.abs(p.pos.y - m.max.y) < 0.2 && d < 3) break;
      to(mx, mz);
      const s = { x: p.pos.x - Math.sin(p.yaw) * 0.7, z: p.pos.z - Math.cos(p.yaw) * 0.7 };
      const g = sim.solids.some((b) => s.x > b.min.x && s.x < b.max.x && s.z > b.min.z && s.z < b.max.z && Math.abs(b.max.y - p.pos.y) < 0.6);
      let press = false;
      if (p.grounded && !g) { press = true; a = 0; }
      if (!p.grounded) { a += DT; if (p.vel.y < 0 && a > 0.2) { press = true; a = -99; } }
      step({ moveZ: d > 0.5 ? 1 : 0, jumpPressed: press, jumpHeld: true });
    }
  }
  expect(p.pos.z).toBeLessThan(PORCH.z0);
  expect(sim.dying).toBe(0);
  }, 60000);
});

/** Into the fight, past its cinematic: armour on. */
function intoFight(sim = mission()) {
  sim.player.pos = v3(0, 6, ARENA.z1 + 2);
  sim.player.yaw = 0;
  run(sim, 0.8, { moveZ: 1 });
  run(sim, 0.4);
  run(sim, VOID.cine.end + 0.1);
  onTile(sim, 3, 3);
  return sim;
}

/** Hits CULL as a shot of yours would. */
function hit(sim: Sim, damage: number) {
  const b = sim.boss!;
  (sim as unknown as { hitBoss(d: number, w: string, at: Vec3): void }).hitBoss(damage, 'buster', cullCentre(b));
}

describe('CULL', () => {
  it('in its armour nothing gets through; six panels thrown, it is open, and only so much comes off it at a go', () => {
    const sim = intoFight();
    const b = sim.boss!, m = b.cull!;
    run(sim, 3, {}, () => (sim.invuln = 5));
    expect(m.act).toBe(1);
    hit(sim, 5);
    expect(b.hp).toBe(CULL.hp);
    const bot = cullFighter(sim, { shoots: false });
    let n = 0;
    while (b.mode !== 'dazed' && n++ < 120 * 60) { sim.invuln = 5; sim.hp = 28; sim.step(bot(), DT); sim.drain(); }
    expect(b.mode).toBe('dazed');
    expect(m.plates).toBe(0);
    hit(sim, 100);
    expect(b.hp).toBeGreaterThanOrEqual(CULL.hp - CULL.most - 0.01);
    expect(b.hp).toBeLessThan(CULL.hp);
  });

  /** On to its pictures. */
  function pictures(rng = 0.4) {
    const sim = intoFight();
    void rng;
    const b = sim.boss!, m = b.cull!;
    m.act = 2;
    b.hp = CULL.second;
    m.panels = [];
    m.refuge = null;
    b.mode = 'warpOut';
    b.t = 0;
    run(sim, 1.2, {}, () => (sim.invuln = 5));
    expect(b.mode).toBe('pictures');
    return sim;
  }

  it('its pictures: one of them is really there; hit it, and it is caught', () => {
    const sim = pictures();
    const b = sim.boss!, m = b.cull!;
    expect(m.pictures.length).toBe(CULL.pictures[0] + 1);
    expect(m.pictures.filter((p) => p.real).length).toBe(1);
    // (the pictures are solid: things to hide behind)
    expect(sim.solids.filter((s) => m.pictures.some((p) => p.box === s)).length).toBeGreaterThan(0);
    hit(sim, 1);
    run(sim, 0.1, {}, () => (sim.invuln = 5));
    expect(b.mode).toBe('dazed');
    expect(m.pictures.length).toBe(0);
  });

  it("too slow, and it takes yours: it burns in the open, not with one of its pictures between you", () => {
    for (const hide of [false, true]) {
      const sim = pictures();
      const b = sim.boss!, m = b.cull!;
      const flat = m.pictures.find((p) => !p.real)!, real = m.pictures.find((p) => p.real)!;
      let flashed = false;
      const ev = run(sim, 11, {}, () => {
        if (flashed) return;
        const dx = flat.at.x - real.at.x, dz = flat.at.z - real.at.z, l = Math.hypot(dx, dz);
        const k = hide ? 1 + 1 / l : 0.5;
        const pic = { x: real.at.x + dx * k, z: real.at.z + dz * k };
        if (hide) { sim.player.pos = v3(pic.x, flat.at.y, pic.z); }
        else { m.pictures.filter((p) => !p.real).forEach((p) => (p.gone = true)); sim.player.pos = v3(FIELD_MIDDLE.x, HIGH + 1, FIELD_MIDDLE.z); }
        sim.player.vel = v3();
        if (b.mode === 'pictures' && b.t < 5) b.t = 5;
        sim.invuln = 0;
        flashed = b.mode === 'dazed';
      });
      const cues = ev.filter((e) => e.type === 'cull').map((e) => (e.type === 'cull' ? e.what : ''));
      expect(cues).toContain('flash');
      expect(cues.includes('burnt')).toBe(!hide);
    }
  });

  it('beaten, it does not fall: it rises (a cinematic), all its health back', () => {
    const sim = intoFight();
    const b = sim.boss!;
    b.cull!.act = 2;
    b.mode = 'dazed';
    b.t = 0;
    b.hp = 0.1;
    b.cull!.openHp = 0.1;
    hit(sim, 1);
    expect(b.mode).toBe('transform');
    run(sim, FULL.rise.time + 0.2, {}, () => (sim.invuln = 5));
    expect(b.cull!.full).not.toBeNull();
    expect(b.hp).toBe(CULL.hp);
  });

  it('a fighter who finds its way through can get it to rise, from the start', () => {
    for (const seed of [1, 2, 3]) {
      const sim = mission(undefined, seeded(seed));
      intoFight(sim);
      const bot = cullFighter(sim, { finds: 4 });
      let n = 0;
      while (!sim.boss!.cull!.risen && n++ < 120 * 260) { sim.hp = Math.max(sim.hp, 10); sim.step(bot(), DT); sim.drain(); }
      expect(sim.boss!.cull!.risen).toBe(true);
    }
  }, 60000);
});

describe('CULL, FULL VIEW (its final form)', () => {
  /** Into the fight, and CULL beaten once: on to its final form. */
  function full() {
    const sim = intoFight();
    const b = sim.boss!;
    b.cull!.act = 2;
    b.mode = 'dazed';
    b.t = 0;
    b.hp = 0.1;
    b.cull!.openHp = 0.1;
    b.invuln = 0;
    hit(sim, 1);
    run(sim, FULL.rise.time + 0.2, {}, () => (sim.invuln = 5));
    expect(b.cull!.full).not.toBeNull();
    onTile(sim, 3, 6); // (by the deck: away from its frame, to start with)
    return sim;
  }
  /** Onto one of its edges, a little way up it, heading up. */
  function onEdge(sim: Sim, i = 0) {
    const r = sim.boss!.cull!.full!.edges[i];
    const [a, c] = r.points;
    sim.player.pos = v3(a.x + (c.x - a.x) * 0.1, a.y + (c.y - a.y) * 0.1 + 0.6, a.z + (c.z - a.z) * 0.1);
    sim.player.vel = v3((c.x - a.x) * 0.3, -1, (c.z - a.z) * 0.3);
    sim.player.grounded = false;
  }

  it('its frame hunts you; stay in it, and it captures you', () => {
    const sim = full();
    const f = sim.boss!.cull!.full!;
    const d0 = Math.hypot(f.aim.x - sim.player.pos.x, f.aim.z - sim.player.pos.z);
    run(sim, 1.5);
    expect(Math.hypot(f.aim.x - sim.player.pos.x, f.aim.z - sim.player.pos.z)).toBeLessThan(d0);
    const hp = sim.hp + sim.shell;
    sim.invuln = 0;
    const ev = run(sim, 8);
    expect(ev.some((e) => e.type === 'cullFramed')).toBe(true);
    expect(ev.some((e) => e.type === 'cullCaptured')).toBe(true);
    expect(sim.hp + sim.shell).toBeLessThanOrEqual(hp - FULL.captureDamage);
  });

  it('its four edges are rails: ride one up into its lens, a third of it, and you come down in the middle', () => {
    const sim = full();
    const b = sim.boss!;
    expect(b.cull!.full!.edges.every((r) => sim.rails().includes(r))).toBe(true);
    onEdge(sim);
    let caught = false;
    const ev = run(sim, 5, {}, () => {
      sim.invuln = 5;
      caught ||= !!sim.grind;
      if (sim.grind) expect(b.cull!.full!.capture).toBe(0); // (on its edge, it can't see you)
    });
    expect(caught).toBe(true);
    expect(ev.find((e) => e.type === 'lensHit')).toMatchObject({ left: CULL.hp - FULL.ride });
    expect(b.hp).toBe(CULL.hp - FULL.ride);
    expect(Math.hypot(sim.player.pos.x - FIELD_MIDDLE.x, sim.player.pos.z - FIELD_MIDDLE.z)).toBeLessThan(1);
    expect(sim.player.pos.y).toBeGreaterThan(VOID.top - 1);
  });

  it("dazed after a ride, its edges go out a while", () => {
    const sim = full();
    const b = sim.boss!;
    onEdge(sim);
    run(sim, 5, {}, () => (sim.invuln = 5));
    expect(b.cull!.full!.dazed).toBeGreaterThan(0);
    expect(b.cull!.full!.edges.some((r) => sim.rails().includes(r))).toBe(false);
    run(sim, FULL.dazed + 0.1, {}, () => (sim.invuln = 5));
    expect(b.cull!.full!.edges.every((r) => sim.rails().includes(r))).toBe(true);
  });

  /** Two rides up its edges. */
  function twoRides(sim: Sim) {
    const ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 2; i++) {
      run(sim, FULL.dazed + 0.2, {}, () => (sim.invuln = 5));
      onEdge(sim, i);
      ev.push(...run(sim, 5, {}, () => (sim.invuln = 5)));
    }
    return ev;
  }
  it('the third ride goes in through the lens: its iris, its panels, and its heart, that shots put out', () => {
    const sim = full();
    const b = sim.boss!, f = b.cull!.full!;
    const ev = twoRides(sim);
    expect(ev.filter((e) => e.type === 'lensHit').length).toBe(2);
    run(sim, FULL.dazed + 0.2, {}, () => (sim.invuln = 5));
    onEdge(sim, 2);
    run(sim, 5, {}, () => (sim.invuln = 5));
    expect(f.stage).toBe('inside');
    expect(sim.player.pos.y).toBeGreaterThan(HIGH + INSIDE.up - 2);
    // Out at the edge when it closes: it catches you
    let caught = false, panels = 0;
    run(sim, 9, {}, () => {
      sim.hp = 28;
      sim.invuln = 0;
      sim.player.pos = v3(FIELD_MIDDLE.x + INSIDE.open - 2, sim.player.pos.y, FIELD_MIDDLE.z);
      panels = Math.max(panels, f.inside!.panels.length);
    }).forEach((e) => (caught ||= e.type === 'cull' && e.what === 'iris'));
    expect(caught).toBe(true);
    expect(panels).toBeGreaterThan(0);
    // ...and a fighter in there finishes it: the mission is won, no tool, only the ending
    const bot = cullFighter(sim);
    const end: ReturnType<typeof run> = [];
    let n = 0;
    while (!end.some((e) => e.type === 'bossDefeated') && n++ < 120 * 60) { sim.hp = 28; sim.step(bot(), DT); end.push(...sim.drain()); }
    expect(end.some((e) => e.type === 'bossDefeated')).toBe(true);
    end.push(...run(sim, CULL.dyingTime + 0.5));
    expect(end.some((e) => e.type === 'stageClear')).toBe(true);
    expect(end.some((e) => e.type === 'toolGot')).toBe(false);
  });

  it("its lieutenants' echoes, in turn: DEPTH's columns find you standing still; EDGE's blade, unless you jump it; VERTEX's slam where you were", () => {
    const sim = full();
    const b = sim.boss!;
    const f = b.cull!.full!;
    f.summonIn = f.volleyIn = 999;
    // (what it deals, counted as it's dealt: the Aegis Shell takes it and grows back)
    let dealt = 0;
    const hurt = sim.hurt.bind(sim);
    sim.hurt = (n, from, ign) => {
      if (sim.invuln <= 0) dealt += n;
      hurt(n, from, ign);
    };
    const hurtBy = (kind: string, each: () => void) => {
      dealt = 0;
      const ev = run(sim, ECHO.len[kind as 'depth'] + 0.2, {}, () => {
        each();
        f.away = 1; // (its frame isn't after you: only its echo)
        f.capture = 0;
        f.volleyIn = 999;
        sim.arena!.zapIn = 999; // (nor its arena)
      });
      return { hurt: dealt, ev };
    };
    // VOLT: standing still, the bolts come down on you
    onTile(sim, 3, 3);
    f.echoIn = 0.01;
    let r = hurtBy('depth', () => (sim.invuln = 0));
    expect(r.ev.find((e) => e.type === 'cullEcho')).toMatchObject({ kind: 'depth' });
    expect(r.ev.filter((e) => e.type === 'echoStrike').length).toBe(ECHO.depth.rounds * 3);
    expect(r.hurt).toBeGreaterThanOrEqual(ECHO.damage);
    // EDGE: on the ring, standing, its blade cuts you; held up off the floor, it goes under
    const ringTile = sim.arena!.tiles.find((t) => t.ringAt >= 0 && tileSolid(t))!;
    const stand = () => {
      sim.player.pos = v3(ringTile.at.x, ringTile.at.y, ringTile.at.z);
      sim.player.vel = v3();
    };
    stand();
    f.echoIn = 0.01;
    r = hurtBy('edge', () => {
      sim.invuln = 0;
      stand();
    });
    expect(r.ev.find((e) => e.type === 'cullEcho')).toMatchObject({ kind: 'edge' });
    expect(r.hurt).toBe(ECHO.damage);
    // VERTEX: its slam where you stand
    f.echoIn = 0.01;
    r = hurtBy('vertex', () => {
      sim.invuln = 0;
      stand();
    });
    expect(r.ev.find((e) => e.type === 'cullEcho')).toMatchObject({ kind: 'vertex' });
    expect(r.ev.some((e) => e.type === 'echoStrike')).toBe(true);
    expect(r.hurt).toBe(ECHO.damage);
  });

  it("EDGE's blade goes under you if you're up off the floor", () => {
    const sim = full();
    const f = sim.boss!.cull!.full!;
    f.echoes = 1; // (EDGE's turn)
    f.echoIn = 0.01;
    const t = sim.arena!.tiles.find((k) => k.ringAt >= 0 && tileSolid(k))!;
    let dealt = 0;
    const hurt = sim.hurt.bind(sim);
    sim.hurt = (n, from, ign) => {
      if (sim.invuln <= 0) dealt += n;
      hurt(n, from, ign);
    };
    run(sim, ECHO.len.edge + 0.2, {}, () => {
      sim.invuln = 0;
      sim.player.pos = v3(t.at.x, t.at.y + 1.5, t.at.z); // (in the air)
      sim.player.vel = v3();
      f.away = 1;
      f.capture = 0;
      f.volleyIn = 999;
      f.summonIn = 999;
      sim.arena!.zapIn = 999;
    });
    expect(sim.boss!.cull!.full!.echo).toBeNull(); // (it's been and gone)
    expect(dealt).toBe(0);
  });

  it('has its lines: the hollows, the rise a line to a beat, its final form', () => {
    for (const k of ['hollows', 'rise', 'cores', 'unfold', 'open', 'fullView', 'fullAgain', 'framed', 'captured', 'glance', 'lens1', 'lens2', 'inside', 'insideHalf', 'echoDepth', 'echoEdge', 'echoVertex']) expect(LINES[k]?.length, k).toBeGreaterThan(0);
    expect(LINES.open.map((l) => l.text).join(' ')).toContain('FULL VIEW');
  });

  it('beaten by its final form, you come back to that (not the whole fight again)', () => {
    const sim = full();
    sim.invuln = 0;
    sim.hp = 1;
    (sim as unknown as { hurt(n: number, at: Vec3 | null): void }).hurt(10, null);
    let ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'respawned')).toBe(true);
    expect(sim.boss!.cull!.full).toBeNull();
    sim.player.pos = v3(0, 6, ARENA.z1 + 2);
    sim.player.yaw = 0;
    ev = run(sim, 0.8, { moveZ: 1 });
    ev.push(...run(sim, CULL.introTime + 1, {}, () => (sim.invuln = 5)));
    expect(ev.some((e) => e.type === 'fullView')).toBe(true);
    expect(sim.boss!.cull!.full).not.toBeNull();
    expect(sim.boss!.hp).toBe(CULL.hp);
  });
});

describe("CULL's arena", () => {
  /** Walks in from the lens deck, till the cinematic starts. */
  function walkIn(sim: Sim) {
    sim.player.pos = v3(0, 6, ARENA.z1 + 2);
    sim.player.yaw = 0;
    const ev = run(sim, 0.8, { moveZ: 1 });
    ev.push(...run(sim, 1.6));
    return ev;
  }
  const broken = (rng?: () => number) => {
    const sim = mission(ALL_TOOLS, rng);
    walkIn(sim);
    run(sim, VOID.cine.end + 0.1);
    return sim;
  };

  it('at first it is a hall: a floor of tiles edge to edge you can walk across, walled in', () => {
    const sim = mission();
    sim.player.pos = v3(-12, 6, ARENA.z1 - 2);
    sim.player.yaw = Math.PI; // (looking back, so it doesn't start)
    run(sim, 0.2);
    // Walk the length of it sideways, along the near row: never falls
    for (let i = 0; i < 300; i++) sim.step({ ...idle, moveX: 1 }, DT);
    expect(sim.player.pos.y).toBeCloseTo(6, 1);
    expect(sim.player.pos.x).toBeLessThan(ARENA.x1); // the wall stops you
    expect(sim.solids.filter((b) => (b as { group?: string }).group?.startsWith(WALL_GROUP)).length).toBeGreaterThan(20);
  });

  it('the first time you walk in, CULL culls the hall around you, and you watch', () => {
    const sim = mission();
    const ev = walkIn(sim);
    expect(sim.cinema).toBe(true);
    const at = { ...sim.player.pos };
    for (let i = 0; i < 2400 && sim.cinema; i++) {
      ev.push(...run(sim, DT, { moveX: 1, firePressed: true, fireHeld: true }));
      if (sim.cinema) expect(sim.shots.length).toBe(0); // (you can't shoot through it)
    }
    ev.push(...run(sim, 0.1));
    // Every wall, then the floor cracked apart, and some of it dropped away
    const walls = new Set(ev.filter((e) => e.type === 'culled').map((e) => (e as { group: string }).group));
    expect([...walls].filter((g) => g.startsWith(WALL_GROUP)).length).toBe(sim.arena!.walls.length);
    expect(ev.some((e) => e.type === 'floorCracked')).toBe(true);
    expect(ev.filter((e) => e.type === 'tileDropped').length).toBe(DROPPED.size);
    // You were carried with your tile, and you're still on it
    expect(sim.player.pos.y).toBeCloseTo(6, 1);
    expect(Math.abs(sim.player.pos.z - at.z)).toBeLessThan(0.5);
    expect(sim.cinema).toBe(false);
    expect(sim.arena!.broken).toBe(true);
  });

  it('what is left is a field you can get all over: every platform a jump from another, from the deck', () => {
    const sim = broken();
    const live = sim.arena!.tiles.filter((t) => tileSolid(t));
    const near = live.filter((t) => t.row === VOID.rows - 1);
    const seen = new Set(near);
    const todo = [...near];
    while (todo.length) {
      const a = todo.pop()!;
      for (const b of live) {
        if (seen.has(b)) continue;
        const gap = Math.max(Math.abs(a.at.x - b.at.x), Math.abs(a.at.z - b.at.z)) - VOID.size;
        if (gap < 3.2 && b.at.y - a.at.y < 1.5) {
          seen.add(b);
          todo.push(b);
        }
      }
    }
    expect(seen.size).toBe(live.length);
    // ...with real gaps between them
    expect(live.length).toBe(VOID.cols * VOID.rows - DROPPED.size);
    expect(VOID.pitch * VOID.spread - VOID.size).toBeGreaterThan(2);
  });

  it('drift: tiles flicker, then they go, then they come back; one going under you drops you', () => {
    const sim = broken(() => 0.1); // (so CULL picks yours)
    const b = sim.boss!;
    const t = onTile(sim, 2, 2);
    const ev = run(sim, VOID.cullEvery[0] + VOID.warn[0] + 0.3, {}, () => { sim.invuln = 10; still(b); sim.arena!.zapIn = 1000; });
    expect(ev.some((e) => e.type === 'tileWarn')).toBe(true);
    expect(ev.some((e) => e.type === 'tileGone')).toBe(true);
    expect(t.state === 'gone' || ev.some((e) => e.type === 'pit')).toBe(true);
    const back = run(sim, VOID.goneFor[0] + 1, {}, () => { sim.invuln = 10; still(b); });
    expect(back.some((e) => e.type === 'tileBack')).toBe(true);
  });

  it("in its final form it selects your tile and zaps it: a selection box that fills, then a burn, if you're still on it", () => {
    for (const stay of [true, false]) {
      const sim = broken();
      const b = sim.boss!, v = sim.arena!;
      b.cull!.risen = true;
      v.zapIn = 1000;
      const hold = () => { still(b); v.cullIn = 1000; sim.enemyShots = []; };
      run(sim, VOID.ringForm + 0.4, {}, () => { sim.invuln = 10; v.zapIn = 1000; hold(); });
      const ring = v.tiles.filter((t) => t.ringAt >= 0), t = ring[0];
      const stand = (k: typeof t) => { sim.player.pos = v3(k.at.x, k.at.y, k.at.z); sim.player.vel = v3(); };
      stand(t);
      v.zapIn = 0.02;
      const ev = run(sim, 0.06, {}, () => { sim.invuln = 10; hold(); });
      expect(ev.some((e) => e.type === 'tileZapMarked')).toBe(true);
      expect(t.zap).toBeGreaterThanOrEqual(0); // (yours, first)
      // ...and always somewhere safe near you
      const safe = v.tiles.filter((k) => !k.dropped && !k.ringed && k.state === 'here' && k.zap < 0 && Math.hypot(k.at.x - t.at.x, k.at.z - t.at.z) < VOID.zap.safeReach);
      expect(safe.length).toBeGreaterThan(0);
      if (!stay) stand(safe[0]);
      sim.invuln = 0;
      const burn = run(sim, VOID.zap.warn + VOID.zap.burn, {}, () => { v.zapIn = 1000; hold(); });
      expect(burn.some((e) => e.type === 'tileZapped')).toBe(true);
      expect(burn.some((e) => e.type === 'tileZapHit')).toBe(stay);
    }
  });

  it('your tile carries you as it bobs', () => {
    const sim = broken();
    const b = sim.boss!;
    const t = onTile(sim, 4, 2);
    run(sim, 0.1);
    for (let i = 0; i < 200; i++) {
      run(sim, DT, {}, () => { sim.invuln = 10; still(b); });
      if (t.state === 'here') expect(Math.abs(sim.player.pos.y - t.at.y)).toBeLessThan(0.05);
    }
  });

  it('shuffle: in its second act, whole lines of tiles slide along', () => {
    const sim = broken();
    const b = sim.boss!;
    b.cull!.act = 2;
    onTile(sim, 3, VOID.rows - 1);
    const ev = run(sim, VOID.shiftEvery * 3, {}, () => { sim.invuln = 10; still(b); });
    expect(ev.some((e) => e.type === 'tileShift')).toBe(true);
    expect(sim.arena!.tiles.some((t) => `${t.col},${t.row}` !== t.group.slice(TILE_GROUP.length))).toBe(true);
  });

  it('its final form: all but a turning ring and the way in are culled; the ring carries you round', () => {
    const sim = broken();
    const b = sim.boss!;
    b.cull!.risen = true;
    onTile(sim, 3, VOID.rows - 1);
    const ev = run(sim, VOID.ringForm + 1.5, {}, () => { sim.invuln = 10; still(b); });
    expect(ev.some((e) => e.type === 'ringFormed')).toBe(true);
    const ring = sim.arena!.tiles.filter((t) => t.ringAt >= 0);
    expect(ring.length).toBe(8);
    for (const t of ring) expect(Math.hypot(t.at.x - FIELD_MIDDLE.x, t.at.z - FIELD_MIDDLE.z)).toBeCloseTo(VOID.ringRadius, 0);
    const standing = sim.arena!.tiles.filter((t) => tileSolid(t) && t.ringAt < 0);
    expect(standing.length).toBeLessThanOrEqual(3); // the middle, the way in
    // Stand on one: round you go
    const r = ring[0];
    sim.player.pos = v3(r.at.x, r.at.y, r.at.z);
    sim.player.vel = v3();
    run(sim, DT);
    const a0 = Math.atan2(sim.player.pos.x - FIELD_MIDDLE.x, sim.player.pos.z - FIELD_MIDDLE.z);
    run(sim, 1, {}, () => { sim.invuln = 10; still(b); if (r.state !== 'here') r.state = 'here'; });
    const a1 = Math.atan2(sim.player.pos.x - FIELD_MIDDLE.x, sim.player.pos.z - FIELD_MIDDLE.z);
    expect(Math.abs(a1 - a0)).toBeGreaterThan(VOID.ringSpin * 0.7);
    expect(Math.hypot(sim.player.pos.x - FIELD_MIDDLE.x, sim.player.pos.z - FIELD_MIDDLE.z)).toBeCloseTo(VOID.ringRadius, 0);
  });

  it('beaten and tried again, the hall stays broken: no cinematic, just the fight', () => {
    const sim = broken();
    sim.hp = 1;
    sim.shell = 0;
    sim.invuln = 0;
    sim.player.pos = v3(0, -30, -150); // (off the edge)
    run(sim, 4);
    expect(sim.boss!.mode).toBe('dormant');
    expect(sim.arena!.broken).toBe(true);
    expect(sim.arena!.tiles.filter((t) => tileSolid(t)).length).toBe(VOID.cols * VOID.rows - DROPPED.size);
    const ev = walkIn(sim);
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(false);
    run(sim, CULL.introTime + 0.1);
    expect(sim.boss!.mode).not.toBe('intro');
  });

  it('a fresh go at the mission puts the hall back', () => {
    const sim = broken();
    sim.restartStage();
    expect(sim.arena!.broken).toBe(false);
    expect(sim.solids.filter((b) => (b as { group?: string }).group?.startsWith(WALL_GROUP)).length).toBe(sim.arena!.walls.length);
  });
});

describe('the end', () => {
  it('has CULL, lines for every trigger and beat, a note, the ending, and a place in the story', () => {
    expect(MISSION9.boss?.kind).toBe('cull');
    for (const t of MISSION9.triggers!) expect(LINES[t.id]).toBeDefined();
    for (const k of ['start', 'cross', 'bare', 'armour', 'second', 'split', 'wrong', 'caught', 'flashWarn', 'sheltered', 'burnt', 'won']) expect(LINES[k]).toBeDefined();
    expect(NOTES[MISSION9.notes![0].id]).toBeDefined();
    expect(ENDING_CRAWL.length).toBeGreaterThan(4);
    expect(CHAPTERS.mission9.level.blocks).toBe(MISSION9.blocks); // (the chapter's is a copy, with its miniboss)
    expect(HAULER.table9 && HAULER.back9 && HAULER.wall9).toBeTruthy();
  });

  it('afterwards, every mission can be played again, in order (the Depth Works after FACE, the walker after NORMAL, the flight before CULL)', () => {
    expect(MISSIONS.map((m) => m.id)).toEqual(['mission1', 'mission2', 'mission3', 'depthworks', 'mission4', 'railyard', 'mission5', 'mission6', 'walker', 'mission7', 'vantage', 'mission8', 'sortie', 'mission9']);
    // (The flight's boss is SKYBOX, in the flight sim: src/flight/skybox.ts)
    for (const m of MISSIONS) if (m.id !== 'sortie') expect(CHAPTERS[m.id].level.boss).toBeTruthy();
  });
});
