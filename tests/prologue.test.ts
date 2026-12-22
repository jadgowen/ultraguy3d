// The Prologue (src/levels/prologue.ts, src/game/unfold.ts), played from its first step to Rivet's door: the page, the
// fold, the painted street, the cull line, and what only comes for you when you're not looking.
import { describe, expect, it } from 'vitest';
import { type Vec3, v3 } from '../src/game/collision';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { CULLED, PAGE, PROLOGUE, SET } from '../src/levels/prologue';
import { HINTS, NOTES, PROLOGUE as LINES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const make = () => new Sim(PROLOGUE, () => 0.5, [], { tools: [] });
function run(sim: Sim, s: number, input: Partial<SimInput> | (() => Partial<SimInput>) = {}, till?: () => boolean): SimEvent[] {
  const ev: SimEvent[] = [];
  for (let i = 0; i < Math.round(s / DT) && !till?.(); i++) { sim.step({ ...idle, ...(typeof input === 'function' ? input() : input) }, DT); ev.push(...sim.drain()); }
  return ev;
}
const put = (sim: Sim, p: Vec3, yaw = 0) => { sim.player.pos = { ...p }; sim.player.vel = v3(); sim.player.yaw = yaw; sim.player.pitch = 0; };
/** Past the fold, with the street up as far as `z`. */
function open(z: number): Sim {
  const sim = make();
  put(sim, v3(-0.2, 0.01, 0));
  run(sim, 4.5);
  for (let q = -4; q > z; q -= 6) { put(sim, v3(0, 0.05, q)); run(sim, DT * 2); }
  for (const e of sim.enemies) e.alive = false;
  sim['folded'] = [];
  put(sim, v3(0, 0.02, z));
  run(sim, 0.1);
  sim.hp = sim.maxHp;
  return sim;
}
/** Walks to each of these in turn, looking where it's going, jumping when `jump` says. */
function walk(sim: Sim, to: [number, number][], jump: (p: Vec3) => boolean = () => false, slide: (p: Vec3) => boolean = () => false): SimEvent[] {
  const ev: SimEvent[] = [];
  for (const [x, z] of to) ev.push(...run(sim, 12, () => {
    const p = sim.player;
    p.yaw = Math.atan2(-(x - p.pos.x), -(z - p.pos.z));
    p.pitch = 0;
    const j = jump(p.pos);
    return { moveZ: 1, jumpHeld: j, jumpPressed: j && p.grounded, slidePressed: slide(p.pos) };
  }, () => Math.hypot(sim.player.pos.x - x, sim.player.pos.z - z) < 0.4));
  return ev;
}

describe('the page', () => {
  it('is a line: left and right, whatever you press; you face the way you go, and stay on it', () => {
    const sim = make();
    run(sim, 0.5, { moveX: 1 });
    expect(sim.player.pos.x).toBeGreaterThan(PAGE.spawn + 1);
    expect(sim.player.pos.z).toBe(0);
    expect(sim.player.yaw).toBeCloseTo(-Math.PI / 2);
    run(sim, 0.3, { moveX: -1 });
    expect(sim.player.yaw).toBeCloseTo(Math.PI / 2);
    expect(sim.enemies.length).toBe(3); // (what's in the street isn't about yet)
  });
  it('is played along to its end: jumps, a hole, machines on the line, a beam; and it folds', () => {
    const sim = make();
    const near = (a: number, d: number) => sim.player.pos.x > a - d && sim.player.pos.x < a;
    const ev = run(sim, 40, () => {
      const jump = PAGE.crates.some(([a]) => near(a, 1.3)) || near(PAGE.hole[0], 0.6) || (!sim.player.grounded && sim.player.vel.y > 0);
      return { moveX: 1, jumpHeld: jump, jumpPressed: jump && sim.player.grounded, fireHeld: true, firePressed: sim.time % 0.3 < DT, slidePressed: near(PAGE.beam[0], 1) || (sim.player.pos.x > PAGE.beam[0] && sim.player.pos.x < PAGE.beam[1]) };
    }, () => sim.unfold!.mode !== 'flat');
    expect(sim.unfold!.mode).toBe('fold');
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.enemies.filter((e) => e.alive).length).toBe(0);
    const after = run(sim, 3.45, { moveX: 1 });
    expect(sim.unfold!.mode).toBe('open');
    expect(sim.player.yaw).toBeCloseTo(0); // turned to look into it
    expect(after.filter((e) => e.type === 'unfold' && e.what === 'section').length).toBeGreaterThan(0);
    expect(run(sim, 1, { moveZ: 1 }).length).toBeGreaterThanOrEqual(0);
    expect(sim.player.pos.z).toBeLessThan(-5);
  });
});

describe('the street', () => {
  it('has something said (or shown) at every turn, a note behind the wall, and Rivet\'s at the end', () => {
    for (const t of PROLOGUE.triggers!) expect(LINES[t.id] || HINTS[t.id] || t.id === 'arrive', t.id).toBeTruthy();
    expect(PROLOGUE.notes!.map((n) => n.id)).toEqual(['fronts']);
    expect(NOTES.fronts).toBeDefined();
    const ids = new Set(PROLOGUE.props!.map((p) => p.id));
    for (const id of ['garage', 'lamppost', 'hydrant', 'car', 'crate', 'zebra', 'signal', 'fountain']) expect(ids.has(id), id).toBe(true);
  });
  it('comes up as you get to it, ground first, and what was in it with it', () => {
    const sim = open(-3);
    expect(sim.unfold!.up.has('d')).toBe(false);
    expect(sim.solids.some((b) => b.max.z < -45 && b.max.z > -60)).toBe(false);
    const far = open(-25);
    expect(far.unfold!.up.has('d')).toBe(true);
    expect(PROLOGUE.triggers!.every((t) => t.areas.length === 1)).toBe(true);
  });
  it('is painted right across: no way over; round behind it, shoot the brace, and it is a bridge', () => {
    const sim = open(-18);
    walk(sim, [[0, -24]]);
    run(sim, 1, { moveZ: 1 });
    expect(sim.player.pos.z).toBeGreaterThan(SET.z);
    walk(sim, [[-5.9, -23.9], [-10, -23.9], [-10, -28.6], [-4, -28.6]]);
    expect(sim.player.pos.z).toBeLessThan(SET.z);
    const hit = run(sim, 8, () => { sim.player.yaw = Math.atan2(-(0 - sim.player.pos.x), -(-27.9 - sim.player.pos.z)); return { fireHeld: true, firePressed: sim.time % 0.3 < DT }; }, () => sim.culled.has('b:brace'));
    expect(hit.some((e) => e.type === 'unfold' && e.what === 'timber')).toBe(true);
    const down = run(sim, 1.5);
    expect(down.some((e) => e.type === 'unfold' && e.what === 'down')).toBe(true);
    expect(down.some((e) => e.type === 'hurt')).toBe(false);
    const ev = walk(sim, [[-4, -36], [0, -45]]);
    expect(ev.some((e) => e.type === 'pit' || e.type === 'died')).toBe(false);
    expect(sim.player.pos.z).toBeLessThan(-44);
  });
  it('past the cull line, goes when you look away from it', () => {
    const sim = open(-74);
    const all = [...new Set(PROLOGUE.blocks.map((b) => b.group).filter((g): g is string => !!g && CULLED.includes(g.split(':')[0])))];
    sim.player.yaw = Math.PI;
    for (const g of all) sim.cullWhenUnseen(g);
    run(sim, 0.2);
    expect(sim.culled.has('e:road')).toBe(false);
    sim.player.yaw = 0;
    run(sim, 0.2);
    for (const g of all) expect(sim.culled.has(g), g).toBe(true);
  });
});

describe('what comes up the street', () => {
  it('comes on when you are not looking, stops while you are, and has you if you stand there', () => {
    const sim = open(-84);
    expect(sim.collapse!.on).toBe(true);
    const z = sim.collapse!.z;
    run(sim, 1);
    expect(sim.collapse!.z).toBeLessThan(z - 4);
    sim.player.yaw = Math.PI;
    const held = sim.collapse!.z;
    run(sim, 2);
    expect(sim.collapse!.z).toBeCloseTo(held, 0);
    expect(sim.collapse!.held).toBe(true);
    sim.player.yaw = 0;
    expect(run(sim, 8).some((e) => e.type === 'caught')).toBe(true);
  });
  it('gets you at a shutter if you only stand on the plate; look back at it, and you are through both, over the planks and the bridge, to Rivet\'s', () => {
    const over = (p: Vec3) => p.z < -84.6 && p.z > -86.2 || (p.z < -139.4 && p.z > -140.4);
    const under = (p: Vec3) => p.z < -96.6 && p.z > -100.3;
    const blind = open(-83);
    walk(blind, [[0, -106]], over, under);
    expect(blind.player.pos.z).toBeLessThan(-104);
    expect(run(blind, 6).some((e) => e.type === 'caught')).toBe(true);

    const sim = open(-83), ev: SimEvent[] = [];
    const wind = (i: number) => { ev.push(...run(sim, 12, () => { sim.player.yaw = Math.PI; return {}; }, () => sim.unfold!.shutters[i].k >= 1)); expect(sim.unfold!.shutters[i].k).toBe(1); };
    ev.push(...walk(sim, [[0, -106]], over, under));
    wind(0);
    ev.push(...walk(sim, [[0, -123], [-3, -125.6], [-3, -135], [0, -138], [0, -148]], over));
    wind(1);
    for (const e of sim.enemies) e.alive = false;
    ev.push(...walk(sim, [[0, -165], [0, -190], [0, -197]]));
    expect(ev.some((e) => e.type === 'caught' || e.type === 'pit')).toBe(false);
    expect(ev.some((e) => e.type === 'trigger' && e.id === 'arrive')).toBe(true);
  });
  it('the last bridge is only there while you look at it', () => {
    const back = open(-164);
    put(back, v3(0, 0.02, -169), Math.PI);
    expect(run(back, 3, { moveZ: -1 }).some((e) => e.type === 'pit' || e.type === 'died')).toBe(true);
  });
});
