// Mission 7: NEAR PLANE. CLIP's sheets (one side's drawn, the other's only lines), the town, road and tower they cut,
// the world's edge coming on behind you, CLIP on its island in four acts, and the Clip Dash you tear off it.
import { describe, expect, it } from 'vitest';
import { type Boss, damageBoss } from '../src/game/boss';
import { CLIP, LAST, LAST_CAGE, LAST_EDGE, RUN, clipCentre, clipDrawn, clipTangible } from '../src/game/clip';
import { CLIP_DASH, createClipDash, stepClipDash, tryClipDash } from '../src/game/clipdash';
import { COLLAPSE, clipBox, createCollapse, resetCollapse, stepCollapse } from '../src/game/collapse';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { stepEnemyShot } from '../src/game/enemies';
import type { Block } from '../src/game/level';
import { SLIDE_BODY, createPlayer } from '../src/game/player';
import { type Sheet, createSheet, cutBlock, cutBox, drawnSide, shoveSheet, stepSheet, sweepAt } from '../src/game/sheets';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS, TOOLS } from '../src/game/tools';
import { CHAPTERS } from '../src/levels/index';
import { EDGE_END, EDGE_START, HIGH, HOLE, ISLAND, MISSION7, OUT, PARK, ROAD, ROOFS, SHEETS, STEPS, TOWER, WALLS, WEAVE } from '../src/levels/mission7';
import { FIT, HAULER, MISSION7 as LINES, NOTES } from '../src/story/script';
import { fightClip, islandSim } from './clipBot';
import { through } from './planeBot';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: readonly string[] = ALL_TOOLS.filter((t) => t !== 'clipDash')) {
  const sim = new Sim(MISSION7, () => 0.5, [], { tools: tools as never });
  for (const e of sim.enemies) e.alive = false;
  return sim;
}
function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}
const solidAt = (boxes: readonly Box[], p: Vec3) => boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);
const did = (ev: SimEvent[], what: string) => ev.some((e) => e.type === 'clip' && e.what === what);

describe('the sheets', () => {
  const area = { min: v3(-9, -9, -9), max: v3(9, 9, 9) };
  const push = () => createSheet({ id: 's', axis: 'z', sign: 1, from: 4, to: -6, push: { step: 1, back: 2 }, area });

  it('cut what is drawn at the sheet, and leave the frames only past it', () => {
    const s = push(), b = { min: v3(0, 0, 0), max: v3(1, 1, 8) };
    expect(drawnSide(s, v3(0, 0, 5))).toBe(true);
    expect(drawnSide(s, v3(0, 0, 3))).toBe(false);
    expect(cutBox(s, b)).toMatchObject({ min: { z: 4 }, max: { z: 8 } });
    expect(cutBox(s, b, true)).toMatchObject({ min: { z: 0 }, max: { z: 4 } });
    expect(cutBox(s, { min: v3(0, 0, 0), max: v3(1, 1, 3) })).toBeNull();
    const all = new Map<string, Sheet>([['s', s]]);
    expect(cutBlock(all, b)).toEqual(b); // (nothing to do with it)
    expect(cutBlock(all, { ...b, sheets: ['s'] })!.min.z).toBe(4);
    s.on = false;
    expect(cutBlock(all, { ...b, sheets: ['s'] })!.min.z).toBe(0); // (off: it's all drawn)
    expect(cutBlock(all, { ...b, sheets: ['s'], undrawn: true })).toBeNull();
  });

  it('with a handle: each bolt shoves it on, never past its end, and left alone it creeps back', () => {
    const s = push(), me = v3(0, 0, 6);
    let t = 0;
    const step = (secs: number) => { for (let i = 0; i < secs / DT; i++) stepSheet(s, DT, (t += DT), me); };
    shoveSheet(s, 1);
    expect(s.hit).toBeGreaterThan(0);
    step(0.15);
    const at = s.at;
    expect(at).toBeLessThan(4);
    step(1);
    expect(s.at).toBeGreaterThan(at);
    step(20);
    expect(s.at).toBeCloseTo(4);
    for (let i = 0; i < 60; i++) { shoveSheet(s, 1); step(0.1); }
    expect(s.at).toBeGreaterThanOrEqual(-6);
    expect(s.at).toBeLessThan(-5);
  });

  it('sweeping: to one end, a rest, and back', () => {
    const spec = SHEETS.find((s) => s.id === 'town')!, seen = Array.from({ length: 1200 }, (_, i) => sweepAt(spec, i / 50));
    expect(Math.min(...seen)).toBeCloseTo(spec.from);
    expect(Math.max(...seen)).toBeCloseTo(spec.to);
    expect(seen.filter((v) => Math.abs(v - spec.to) < 0.01).length / 50).toBeGreaterThan(spec.sweep!.rest);
  });
});

describe('the collapse', () => {
  const spec = { start: 16, end: -100, trigger: 'edge' };

  it("doesn't move until it's set off; then comes on, faster when you're far ahead, and stops at the end", () => {
    const c = createCollapse(spec);
    stepCollapse(c, 1, 0);
    expect(c.z).toBe(16);
    c.on = true;
    stepCollapse(c, 1, 10);
    expect(c.z).toBeCloseTo(16 - COLLAPSE.speed);
    const before = c.z;
    stepCollapse(c, 1, before - COLLAPSE.catchUp - 5);
    expect(before - c.z).toBeCloseTo(COLLAPSE.speed * COLLAPSE.fast);
    for (let i = 0; i < 100; i++) stepCollapse(c, 1, -200);
    expect(c.z).toBe(-100);
  });

  it('cuts boxes at the front: gone past it, cut short across it, untouched before it', () => {
    const c = { ...createCollapse(spec), z: 0, on: true };
    expect(clipBox(c, { min: v3(0, 0, 1), max: v3(1, 1, 3) })).toBeNull();
    expect(clipBox(c, { min: v3(0, 0, -2), max: v3(1, 1, 2) })!.max.z).toBe(0);
    const whole = { min: v3(0, 0, -4), max: v3(1, 1, -1) };
    expect(clipBox(c, whole)).toBe(whole);
  });

  it('back at a checkpoint, it drops back behind you and waits (never further back than it started)', () => {
    const c = { ...createCollapse(spec), z: -40, on: true };
    resetCollapse(c, -50);
    expect(c.z).toBe(-50 + COLLAPSE.lead);
    expect(c.wait).toBe(COLLAPSE.grace);
    resetCollapse(c, 10);
    expect(c.z).toBe(16);
  });

  it('in the mission: past THE GLITCH it comes on, and cuts the world away behind you; it stops short of the island', () => {
    const sim = mission();
    expect(sim.collapse!.on).toBe(false);
    sim.player.pos = v3(0, HIGH, -178.5);
    const ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'trigger' && e.id === 'edge')).toBeDefined();
    expect(sim.collapse!.on).toBe(true);
    const was = sim.collapse!.z;
    sim.player.pos = v3(0, HIGH, -216);
    run(sim, 4);
    expect(sim.collapse!.z).toBeLessThan(was - 6);
    expect(solidAt(sim.solids, v3(0, HIGH - 0.3, sim.collapse!.z + 1.5))).toBe(false);
    expect(EDGE_START).toBeGreaterThan(-178);
    expect(MISSION7.collapse!.end).toBe(EDGE_END);
    expect(ISLAND.z + CLIP.half).toBeLessThan(EDGE_END);
  });

  it('caught by it: hurt, and back at the last checkpoint with it behind you again', () => {
    const sim = mission();
    sim.player.pos = v3(0, HIGH, -175);
    run(sim, 0.1);
    sim.collapse!.on = true;
    sim.collapse!.z = -174.9;
    const hp = sim.hp + sim.shell, ev = run(sim, 0.2);
    expect(ev.some((e) => e.type === 'caught')).toBe(true);
    expect(sim.hp + sim.shell).toBe(hp - COLLAPSE.damage);
    expect(sim.player.pos.z).toBeCloseTo(-175);
    expect(sim.collapse!.z).toBeGreaterThan(-175 + 5);
  });
});

describe('the Clip Dash', () => {
  const floor: Box = { min: v3(-20, -1, -20), max: v3(20, 0, 20) };
  const glitch: Block = { kind: 'wall', glitch: true, min: v3(-3, 0, -3.2), max: v3(3, 4, -3) };
  const air = (): ReturnType<typeof createPlayer> => {
    const p = createPlayer(v3(0, 1.5, 0));
    p.vel.y = 3;
    return p;
  };

  it('only in mid-air, and once a jump', () => {
    const c = createClipDash();
    const ground = createPlayer(v3(0, 0, 0));
    ground.grounded = true;
    expect(tryClipDash(c, ground, { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, slidePressed: true })).toBe(false);
    const p = air();
    expect(tryClipDash(c, p, { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, slidePressed: true })).toBe(true);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(CLIP_DASH.speed);
    p.dash = 0;
    expect(tryClipDash(c, p, { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, slidePressed: true })).toBe(false);
    p.grounded = true;
    stepClipDash(c, p, DT, []);
    expect(c.used).toBe(false);
  });

  it('in the sim: through a glitch wall, never stopping inside it', () => {
    const level = { ...MISSION7, blocks: [{ kind: 'floor' as const, ...floor }, glitch], enemies: [], boss: null, triggers: [], collapse: undefined, checkpoints: [], pickups: [], anchors: [], notes: [], spawn: v3(0, 0, 0) };
    const sim = new Sim(level, () => 0.5, [], { tools: ['clipDash', 'springBoots'] });
    const blocked = new Sim(level, () => 0.5, [], { tools: ['springBoots'] });
    for (const s of [sim, blocked]) {
      run(s, 0.3);
      run(s, 0.05, { jumpPressed: true, jumpHeld: true });
      run(s, 1 / 120, { slidePressed: true, jumpHeld: true });
      run(s, 1);
    }
    expect(sim.player.pos.z).toBeLessThan(-3.6);
    expect(blocked.player.pos.z).toBeGreaterThan(-3);
  });

  it('shots go through you while it lasts', () => {
    const level = { ...MISSION7, blocks: [{ kind: 'floor' as const, ...floor }], enemies: [], boss: null, triggers: [], collapse: undefined, checkpoints: [], pickups: [], anchors: [], notes: [], spawn: v3(0, 0, 0) };
    const sim = new Sim(level, () => 0.5, [], { tools: ['clipDash'] });
    run(sim, 0.3);
    run(sim, 0.05, { jumpPressed: true, jumpHeld: true });
    sim.player.yaw = Math.PI / 2; // dash off sideways, across the shot
    run(sim, 1 / 120, { slidePressed: true, jumpHeld: true });
    const c = sim.chest();
    sim.enemyShots.push({ pos: v3(c.x, c.y, c.z - 0.5), vel: v3(0, 0, 10), life: 2 });
    const hp = sim.hp;
    run(sim, 0.05);
    expect(sim.hp).toBe(hp);
  });

  it("is CLIP's to give", () => {
    expect(TOOLS.clipDash.name).toBe('CLIP DASH');
    expect(ALL_TOOLS).toContain('clipDash');
  });
});

describe('the way through', () => {
  it('the bridge over the hole is only there when it is not drawn', () => {
    const sim = mission(), mid = v3(0, -0.2, (HOLE.z0 + HOLE.z1) / 2), town = sim.sheets.find((s) => s.spec.id === 'town')!;
    let there = 0, gone = 0;
    for (let i = 0; i < 1600; i++) {
      run(sim, DT);
      const past = town.at > HOLE.z0 + 0.5, solid = solidAt(sim.solids, mid);
      if (past) { expect(solid).toBe(true); there++; }
      if (town.at < HOLE.z1 - 0.5) { expect(solid).toBe(false); gone++; }
    }
    expect(there).toBeGreaterThan(200);
    expect(gone).toBeGreaterThan(100);
  });

  it('the roofs, and the slabs over the weave: turn about, drawn and not', () => {
    for (const row of [ROOFS, WEAVE]) row.forEach((r, i) => { if (i) { expect(r[2]).toBe(!row[i - 1][2]); expect(row[i - 1][1] - r[0]).toBeLessThan(3); } });
  });

  it("there's no road till you draw it", () => {
    const sim = mission(), at = v3(0, -0.2, -10), road = sim.sheets.find((s) => s.spec.id === 'road')!;
    run(sim, 0.1);
    expect(solidAt(sim.solids, at) && road.at > -9).toBe(false);
    sim.player.pos = v3(0, 0, 8);
    let shoves = 0;
    for (let i = 0; i < 400 && road.at > -12; i++) {
      const e = sim.eye(), h = road.handle;
      sim.player.pos = v3(0, 0, Math.max(road.at + 4, -8));
      sim.player.vel = v3();
      sim.player.yaw = Math.atan2(-(h.x - e.x), -(h.z - e.z));
      sim.player.pitch = Math.atan2(h.y - e.y, Math.hypot(h.x - e.x, h.z - e.z));
      shoves += run(sim, 0.1, { fireHeld: true, firePressed: i % 3 === 0 }).filter((ev) => ev.type === 'sheet' && ev.what === 'shove').length;
    }
    expect(shoves).toBeGreaterThan(8);
    expect(road.at).toBeLessThan(-11);
    expect(road.at).toBeGreaterThan(ROAD.z1 - 1);
  });

  it('the tower: a jump to a step, all the way round and up', () => {
    STEPS.forEach((s, i) => { if (i) { expect(s.y - STEPS[i - 1].y).toBeLessThan(1.5); expect(Math.hypot(s.x - STEPS[i - 1].x, s.z - STEPS[i - 1].z)).toBeLessThan(5); } });
    expect(TOWER.top - STEPS[STEPS.length - 1].y).toBeLessThan(1.6);
  });

  it("CLIP's walls aren't there till it puts them there; the first you slide under, the second you can't jump", () => {
    const sim = mission(), w = WALLS.slide, mid = v3((w.min.x + w.max.x) / 2, (w.min.y + w.max.y) / 2, (w.min.z + w.max.z) / 2);
    expect(solidAt(sim.solids, mid)).toBe(false);
    const t = MISSION7.triggers!.find((q) => q.id === 'clipwall0')!;
    sim.player.pos = v3(0, HIGH, (t.areas[0].min.z + t.areas[0].max.z) / 2);
    expect(run(sim, 0.1).some((e) => e.type === 'clipWall')).toBe(true);
    expect(solidAt(sim.solids, mid)).toBe(true);
    expect(w.min.y - HIGH).toBeGreaterThan(SLIDE_BODY.hi.y);
    expect(w.min.y - HIGH).toBeLessThan(1.7);
    expect(WALLS.swing.max.y - HIGH).toBeGreaterThan(3.1);
  });

  it('a bot gets through it, start to island, ahead of the edge', () => {
    for (const seed of [1, 3]) {
      let gap = 99;
      const r = through(seed, { max: 260, onStep: (s) => { if (s.collapse!.on && s.collapse!.z > EDGE_END + 1) gap = Math.min(gap, s.collapse!.z - s.player.pos.z); } });
      expect(r.log.filter((l) => l.includes('STUCK'))).toEqual([]);
      expect(r.done).toBe(true);
      expect(r.deaths + r.caught).toBe(0);
      expect(gap).toBeLessThan(24); // (it's close)
    }
  }, 120_000);

  it("one that never touches a handle doesn't get past the road", () => {
    const r = through(1, { idler: true, max: 150 });
    expect(r.done).toBe(false);
    expect(Object.keys(r.marks)).not.toContain('tower');
  }, 60_000);

  it('has CLIP, THE GLITCH, lines for every trigger and cue, a note, and a place in the story', () => {
    expect(MISSION7.boss?.kind).toBe('clip');
    for (const t of MISSION7.triggers!) expect(LINES[t.id], t.id).toBeDefined();
    for (const k of ['start', 'intro', 'plan', 'retry', 'caught', 'caught1', 'wiped', 'heave', 'streak', 'echo', 'copies', 'half', 'gift', 'cage', 'wallHit', 'unlock', 'run', 'corner', 'won']) expect(LINES[k], k).toBeDefined();
    expect(LINES.intro.length).toBe(3);
    expect(NOTES[MISSION7.notes![0].id]).toBeDefined();
    expect(HAULER.table7 && FIT.clipDash.before.length && HAULER.wall7).toBeTruthy();
    const mini = CHAPTERS.mission7.level.miniboss!;
    expect(Math.hypot(mini.at.x - PARK.x, mini.at.z - PARK.z)).toBeLessThan(8);
  });

  it('every checkpoint is on solid ground that no sheet can take', () => {
    const still = MISSION7.blocks.filter((b) => !b.sheets && !b.undrawn);
    for (const cp of MISSION7.checkpoints) expect(solidAt(still, v3(cp.spawn.x, cp.spawn.y - 0.2, cp.spawn.z)), `${cp.spawn.z}`).toBe(true);
    expect(OUT.z1).toBe(EDGE_END);
  });
});

describe('CLIP', () => {
  /** On the island, its cinematic seen, and just starting. */
  function fight() {
    const sim = islandSim(1);
    run(sim, 0.1);
    for (let i = 0; i < 2000 && (sim.boss!.mode === 'dormant' || sim.boss!.mode === 'intro' || sim.boss!.mode === 'phase'); i++) run(sim, DT);
    sim.hp = 1e6;
    return sim;
  }
  /** Shoves CLIP's sheet till something happens. */
  const until = (sim: Sim, what: string, each: (b: Boss) => void, most = 40) => {
    const all: SimEvent[] = [];
    for (let i = 0; i < most / DT; i++) {
      each(sim.boss!);
      all.push(...run(sim, DT));
      if (did(all, what)) return all;
    }
    return all;
  };
  const hold = (sim: Sim) => { sim.player.pos = v3(ISLAND.x, HIGH, ISLAND.z + 9); sim.player.vel = v3(); };

  it('the first time in, a cinematic; a retry goes straight to it', () => {
    const sim = islandSim(1, false);
    run(sim, 0.1);
    expect(sim.cinema).toBe(true);
    run(sim, CLIP.cine.build[0] - 0.3);
    expect(sim.boss!.fade).toBe(0);
    const ev = run(sim, CLIP.cine.end - CLIP.cine.build[0] + 0.5);
    for (const w of ['split', 'merge', 'sheet']) expect(did(ev, w), w).toBe(true);
    expect(sim.cinema).toBe(false);
    expect(sim.boss!.clip!.act).toBe(1);
    expect(sim.boss!.clip!.sheets[0].on).toBe(true);
    const again = islandSim(1);
    run(again, 0.1);
    expect(again.cinema).toBe(false);
  });

  it("behind its sheet nothing you fire touches it; shove the world over it and it's caught, and open", () => {
    const sim = fight(), b = sim.boss!;
    expect(clipDrawn(b, b.pos)).toBe(false);
    expect(clipTangible(b)).toBe(false);
    expect(damageBoss(b, 4, 'buster', clipCentre(b))).toBe('ignored');
    const ev = until(sim, 'caught', (q) => { hold(sim); const s = q.clip!.sheets[0]; s.goal -= s.sign * 0.05; });
    expect(did(ev, 'caught')).toBe(true);
    expect(b.mode).toBe('dazed');
    expect(clipDrawn(b, b.pos)).toBe(true);
    expect(clipTangible(b)).toBe(true);
    b.invuln = 0;
    const hp = b.hp;
    expect(damageBoss(b, 2, 'buster', clipCentre(b))).toBe('hit');
    expect(b.hp).toBeLessThan(hp);
  });

  it('do nothing, and the sheet gets to you: wiped', () => {
    const sim = fight();
    sim.hp = 1e6;
    const ev = until(sim, 'wiped', () => hold(sim));
    expect(did(ev, 'wiped')).toBe(true);
  });

  it('its glitch shots go through walls', () => {
    const wall: Box = { min: v3(-2, 0, -1), max: v3(2, 3, -0.5) };
    const target: Box = { min: v3(-0.35, 0, -4), max: v3(0.35, 1.7, -3.3) };
    const solid = { pos: v3(0, 1, 2), vel: v3(0, 0, -12), life: 2 };
    const glitch = { ...solid, pos: v3(0, 1, 2), phase: true };
    let r: string | null = null;
    for (let i = 0; i < 120 && !r; i++) r = stepEnemyShot(solid, DT, [wall], target);
    expect(r).toBe('wall');
    r = null;
    for (let i = 0; i < 120 && !r; i++) r = stepEnemyShot(glitch, DT, glitch.phase ? [] : [wall], target);
    expect(r).toBe('player');
  });

  it('the scraps it runs out over: each a jump from the last, its walls on them, the edge stopping short of the end', () => {
    RUN.forEach((r, i) => {
      if (i) { expect(RUN[i - 1].z1 - r.z0).toBeLessThanOrEqual(6); expect(Math.abs(r.x - RUN[i - 1].x)).toBeLessThanOrEqual(5); }
      for (const w of r.walls) { expect(w).toBeLessThan(r.z0 - 3); expect(w).toBeGreaterThan(r.z1 + 3); }
    });
    const last = RUN[RUN.length - 1];
    expect(LAST_CAGE).toBeGreaterThan(last.z1);
    expect(LAST_CAGE).toBeLessThan(LAST_EDGE);
    // Not there till it pastes them
    const sim = fight();
    for (let i = 0; i < RUN.length; i++) expect(sim.culled.has(`${LAST}${i}`)).toBe(true);
  });

  it('a bot beats it: all four acts, the dash torn off it, its walls gone through, and run down at the end', () => {
    for (const seed of [1, 4]) {
      const r = fightClip(seed, { max: 260 });
      expect(r.won).toBe(true);
      expect(r.acts.length).toBe(4);
      for (const w of ['caught', 'deleted', 'tear', 'gift', 'wallThrough', 'unlock', 'run', 'paste', 'corner', 'breach']) expect(r.cues[w], w).toBeGreaterThan(0);
      expect(r.sim.tools.has('clipDash')).toBe(true);
      expect(r.t).toBeGreaterThan(75);
      expect(r.taken).toBeGreaterThan(5);
    }
  }, 120_000);

  it("one that only shoots at CLIP doesn't", () => {
    const r = fightClip(1, { plain: true, max: 200 });
    expect(r.won).toBe(false);
    expect(r.act).toBe(1);
  }, 60_000);

  it('a fresh go: back to act one, its scraps and its edge gone', () => {
    const r = fightClip(1, { max: 260 }), sim = r.sim;
    expect(r.won).toBe(true);
    const s2 = fight(), b = s2.boss!;
    b.clip!.act = 4;
    s2.hp = 1;
    s2.hurt(100, null, true);
    run(s2, 3);
    expect(s2.boss!.clip!.act).toBeLessThanOrEqual(1);
    expect(s2.collapse!.spec).toBe(s2.level.collapse);
    expect(sim.boss!.mode === 'dying' || sim.boss!.mode === 'dead').toBe(true);
  }, 60_000);
});
