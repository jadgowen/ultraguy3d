// Mission 5: DRAW DISTANCE, FOG's marsh. What isn't in a light isn't drawn: lanterns you shoot to light, boards that are
// there while they burn, embers you carry, lures that bite, a dark that takes you, a bell, a run. And FOG: only there to
// be hit in the light; stood up over the grove with all of the fog in it; one of four with Pip's light in it; caught.
import { describe, expect, it } from 'vitest';
import { type Boss, type BossContext, bossTouches, createBoss, damageBoss, stepBoss, tangible } from '../src/game/boss';
import { bodyBox, v3 } from '../src/game/collision';
import { FOG, fogCentre, fogFloor, handSolid, hitHand, lightLantern, popShape } from '../src/game/fog';
import { GLOW, createGlow, drawnAt, emberReach, inGlow, lightLamp, popLure, stepGlow } from '../src/game/glow';
import { PLAYER_BODY } from '../src/game/player';
import { Sim } from '../src/game/sim';
import { CHASE, GROVE, LANTERNS, MISSION5, STONES } from '../src/levels/mission5';
import { MISSION5 as LINES, NOTES } from '../src/story/script';
import { DT, idle } from './cityBot';
import { fightFog, groveSim } from './fogBot';
import { cross, marshSim } from './marshBot';

const ctx = (feet = v3(0, 0, 0)) => ({ feet, chest: { ...feet, y: feet.y + 1.1 }, movers: [], safe: false });
const marsh = () => createGlow({ lamps: [{ at: v3(0, 2, 0), radius: 10 }, { at: v3(0, 2, -60), radius: 10, keeps: true }], embers: [v3(30, 1, 0)], lures: [v3(-30, 2, 0)], top: 19, chase: [v3(0, 0, -100), v3(0, 0, -200)] });
const go = (g: ReturnType<typeof marsh>, s: number, c = ctx()) => { const cues: string[] = []; let hurt = 0; for (let t = 0; t < s; t += DT) { const o = stepGlow(g, DT, c); cues.push(...o.cues.map((q) => q.what)); hurt += o.hurt?.amount ?? 0; } return { cues, hurt }; };

describe('what is drawn', () => {
  it('a lantern: lit, it opens a light; it burns down, shrinking, and goes out', () => {
    const g = marsh(), l = g.lamps[0];
    expect(drawnAt(g, v3(5, 0, 0), v3(0, 0, 50))).toBe(false);
    expect(lightLamp(l)).toBe(true);
    go(g, 1);
    expect(drawnAt(g, v3(5, 0, 0), v3(0, 0, 50))).toBe(true);
    expect(drawnAt(g, v3(14, 0, 0), v3(0, 0, 50))).toBe(false);
    const { cues } = go(g, GLOW.burn);
    expect(cues).toContain('low');
    expect(cues).toContain('out');
    expect(l.lit).toBe(false);
    expect(drawnAt(g, v3(5, 0, 0), v3(0, 0, 50))).toBe(false);
  });
  it('some, once lit, stay lit', () => {
    const g = marsh();
    lightLamp(g.lamps[1]);
    go(g, GLOW.burn * 2);
    expect(g.lamps[1].lit).toBe(true);
  });
  it('an ember is a light you take with you, for a while', () => {
    const g = marsh();
    expect(go(g, 0.1, ctx(v3(30, 0, 0))).cues).toContain('ember');
    expect(emberReach(g)).toBeGreaterThan(6);
    expect(inGlow(g, v3(3, 0, -500), v3(0, 0, -500))).toBe(true);
    expect(go(g, GLOW.ember.time + 0.2, ctx(v3(200, 0, 0))).cues).toContain('emberOut');
    expect(g.carry).toBe(0);
  });
  it('out of the light the dark fills up, and has you; in it, it drains', () => {
    const g = marsh();
    const { cues, hurt } = go(g, GLOW.hold + 1 / GLOW.fill + 0.3, ctx(v3(0, 0, 40)));
    expect(cues).toEqual(expect.arrayContaining(['half', 'taken']));
    expect(hurt).toBe(GLOW.damage);
    lightLamp(g.lamps[0]);
    go(g, 2);
    expect(g.dark).toBe(0);
  });
  it('over the top of the fog there is no dark', () => {
    const g = marsh();
    expect(go(g, 12, ctx(v3(0, 26, 40))).hurt).toBe(0);
  });
  it('a lure bites whoever stands under it; shot, it pops', () => {
    const g = marsh();
    const r = go(g, GLOW.lure.time + 0.1, ctx(v3(-30, 0, 0)));
    expect(r.cues).toContain('bite');
    expect(r.hurt).toBe(GLOW.lure.damage);
    const h = marsh();
    expect(popLure(h, 0)).toBe(true);
    expect(go(h, 2, ctx(v3(-30, 0, 0))).cues).not.toContain('bite');
  });
  it('the run: stand about and it catches you; keep going and it does not', () => {
    for (const speed of [0, 7]) {
      const g = marsh();
      const cues: string[] = [];
      for (let t = 0, z = -105; t < 16; t += DT) { g.carry = 5; z -= speed * DT; cues.push(...stepGlow(g, DT, ctx(v3(0, 0, Math.max(-199, z)))).cues.map((q) => q.what)); }
      expect(cues).toContain('chase');
      expect(cues.includes('caught'), `at ${speed}`).toBe(speed === 0);
      expect(cues.includes('away'), `at ${speed}`).toBe(speed > 0);
    }
  });
  it('in the sim, a board is there in the light and not in the dark', () => {
    const sim = marshSim(1), b = MISSION5.blocks.find((q) => q.drawn && q.max.z < -26 && q.min.z > -44)!;
    const has = () => sim.solids.some((s) => s === b || (s.min.x === b.min.x && s.min.z === b.min.z && s.max.y === b.max.y));
    sim.step(idle, DT);
    expect(has()).toBe(false);
    for (const l of sim.glow!.lamps) lightLamp(l);
    for (let i = 0; i < 90; i++) sim.step(idle, DT);
    expect(has()).toBe(true);
  });
});

describe('the marsh', () => {
  it('has a line for every trigger, a note, and FOG at the end of it', () => {
    for (const t of MISSION5.triggers!) expect(LINES[t.id], t.id).toBeDefined();
    for (const n of MISSION5.notes!) expect(NOTES[n.id]).toBeDefined();
    expect(MISSION5.boss).toMatchObject({ kind: 'fog', lanterns: LANTERNS, perches: STONES });
    expect(CHASE.length).toBeGreaterThan(10);
  });
  it('every checkpoint stands you on something that is always there, clear, and in a light or near one', () => {
    const sim = marshSim(1);
    sim.step(idle, DT);
    for (const c of MISSION5.checkpoints) {
      const body = bodyBox({ ...c.spawn, y: c.spawn.y + 0.05 }, PLAYER_BODY);
      expect(sim.solids.some((b) => b.min.x < body.max.x && b.max.x > body.min.x && b.min.y < body.max.y && b.max.y > body.min.y && b.min.z < body.max.z && b.max.z > body.min.z), JSON.stringify(c.spawn)).toBe(false);
      expect(sim.sight({ ...c.spawn, y: c.spawn.y + 0.3 }, { ...c.spawn, y: c.spawn.y - 0.6 }).clear, JSON.stringify(c.spawn)).toBe(false);
    }
  });
  it('lighting your way, you get from the Hauler to the grove; never lighting a thing, you do not', () => {
    for (const seed of [1, 2]) {
      const r = cross(seed);
      expect(r.done, r.log.join('\n')).toBe(true);
      expect(r.deaths).toBe(0);
    }
    expect(cross(1, { dark: true, max: 150 }).done).toBe(false);
  }, 60000);
});

/** FOG, on its own, with you at `feet`. */
function alone(act: 1 | 2 | 3 = 1) {
  const b = createBoss({ kind: 'fog', pos: v3(0, 0, 0), arena: [v3(0, 0, 0)], lanterns: LANTERNS.map((l) => v3(l.x, l.y, l.z - GROVE.z)), perches: STONES.map((s) => v3(s.x, 0, s.z - GROVE.z)) });
  const f = b.fog!;
  b.mode = 'idle';
  b.last = 'intro';
  f.act = act;
  if (act === 2) f.big = 1;
  for (const l of f.lanterns) { l.lit = false; l.left = 0; }
  const c: BossContext = { feet: v3(0, 0, 9), chest: v3(0, 1.1, 9), rng: () => 0.5, sight: () => ({ clear: true }) };
  const run = (s: number, move?: (t: number) => void) => {
    const cues: string[] = [], hurts: string[] = [], out = [];
    for (let t = 0; t < s; t += DT) { move?.(t); c.chest = v3(c.feet.x, c.feet.y + 1.1, c.feet.z); c.body = bodyBox(c.feet, PLAYER_BODY); const o = stepBoss(b, DT, c).fog!; out.push(o); cues.push(...o.cues.map((q) => q.what)); hurts.push(...o.hurts.map((h) => h.by)); }
    return { cues, hurts, out };
  };
  return { b, f, c, run };
}
const to = (b: Boss, mode: Boss['mode'], more: object = {}) => { b.mode = mode; b.t = 0; Object.assign(b.fog!, { stage: 0, hurt: 0 }, more); };

describe('FOG', () => {
  it('in the dark it is fog: nothing to hit; in the light of a lantern, it is there', () => {
    const { b, f, run } = alone();
    b.pos = { ...f.lanterns[0].pos, y: 0 };
    run(DT);
    expect(tangible(b)).toBe(false);
    lightLantern(f, 0);
    b.pos = { x: f.lanterns[0].pos.x, y: 0, z: f.lanterns[0].pos.z };
    to(b, 'volley');
    b.pos = { x: f.lanterns[0].pos.x, y: 0, z: f.lanterns[0].pos.z };
    f.solid = false;
    let was = false;
    run(0.3, () => { was ||= tangible(b); });
    expect(was).toBe(true);
  });
  it('it rushes: stood still it has you, a step aside and it does not', () => {
    for (const step of [0, 4]) {
      const { b, f, c, run } = alone();
      b.pos = v3(0, 0, -3);
      to(b, 'dash', { rushes: 1 });
      let hit = false;
      const r = run(FOG.rush.warn + 1.2, (t) => { hit ||= t > FOG.rush.warn && bossTouches(b, bodyBox(c.feet, PLAYER_BODY)); if (t > FOG.rush.warn) c.feet = v3(Math.min(step, (t - FOG.rush.warn) * 9), 0, 9); });
      expect(r.cues).toContain('rush');
      expect(hit, `step ${step}`).toBe(step === 0);
      expect(f.act).toBe(1);
    }
  });
  it('it goes and puts a lantern out; hurt while it does, it is down and the lantern stays lit', () => {
    const a = alone();
    lightLantern(a.f, 2);
    to(a.b, 'siphon', { target: 2 });
    expect(a.run(6).cues).toContain('snuffed');
    const d = alone();
    lightLantern(d.f, 2);
    to(d.b, 'siphon', { target: 2 });
    let down = false;
    d.run(3, () => { if (d.f.lanterns[2].snuff > 0) d.f.hurt = FOG.stagger; down ||= d.b.mode === 'dazed'; });
    expect(d.f.lanterns[2].lit).toBe(true);
    expect(down).toBe(true);
  });
  it('each act ends where it should, however hard you hit it', () => {
    const { b, f, run } = alone();
    to(b, 'dazed', { why: 'light' });
    damageBoss(b, 99999, 'buster');
    expect(b.hp).toBeCloseTo(fogFloor(b));
    expect(run(FOG.rise + 0.2).cues).toEqual(expect.arrayContaining(['act2', 'risen']));
    expect(f.act).toBe(2);
    expect(fogCentre(b).y).toBeGreaterThan(10);
  });
  it('a hand by a lit lantern can be broken; in the dark it cannot. Both, and it comes down', () => {
    const { b, f, run } = alone(2);
    for (const h of f.hands) { h.state = 'down'; h.t = 0; h.pos = { ...f.lanterns[0].pos, y: 0.7 }; }
    expect(handSolid(b, 0)).toBe(false);
    lightLantern(f, 0);
    to(b, 'slam', { target: 0 });
    run(DT);
    expect(handSolid(b, 0)).toBe(true);
    expect(tangible(b)).toBe(false);
    for (const i of [0, 1]) while (!hitHand(b, i, 1));
    expect(run(0.6).cues).toContain('slump');
    expect(tangible(b)).toBe(true);
  });
  it('its hand sends out a ring: jump it', () => {
    for (const y of [0, 1.4]) {
      const { b, f, c, run } = alone(2);
      to(b, 'slam', { target: 0 });
      f.waves = [{ centre: v3(0, 0, 0), r: 5 }];
      c.feet = v3(0, y, 9);
      const r = run(0.8);
      expect(r.hurts.includes('wave'), `at ${y}`).toBe(y === 0);
    }
  });
  it('its breath: behind a stone you are out of it, in the open it carries you off', () => {
    const { b, c, run } = alone(2), s = STONES[0];
    to(b, 'gale');
    c.feet = v3(s.x, 0, s.z - GROVE.z + 1.7);
    expect(run(FOG.gale.in + 0.6).out.some((o) => o.push && o.push.z > 0)).toBe(false); // (breathing in, it drags you; out, it can not)
    c.feet = v3(1, 0, 12);
    expect(run(0.3).out.some((o) => o.push && o.push.z > 0)).toBe(true);
  });
  it('in the white, one of them has Pip in it: that one can be hurt; the rest pop', () => {
    const { b, f, run } = alone(3);
    f.shapes = [{ pos: v3(5, 0, 0), a: 0, act: 'ring', t: 0, dir: { x: 0, z: 1 }, alive: true }];
    f.pipFights = true;
    run(DT);
    expect(tangible(b)).toBe(true);
    expect(popShape(f.shapes[0])).toBe(true);
    expect(popShape(f.shapes[0])).toBe(false);
  });
  it('with nothing left it runs; you cannot shoot it, you catch it', () => {
    const { b, c, run } = alone(3);
    b.fog!.pipFights = true;
    b.hp = 0.0001;
    damageBoss(b, 5, 'buster');
    run(0.2);
    expect(b.mode).toBe('last');
    expect(tangible(b)).toBe(false);
    const r = run(8, () => { c.feet = v3(c.feet.x + (b.pos.x - c.feet.x) * 0.06, 0, c.feet.z + (b.pos.z - c.feet.z) * 0.06); });
    expect(r.cues).toContain('freed');
    expect(r.out.some((o) => o.freed)).toBe(true);
  });
  it('the first time, its cinematic: the lanterns lit, then out one by one; it stands up in front of you; one left burning', () => {
    const sim = groveSim(1, false), f = sim.boss!.fog!;
    for (let t = 0; t < 1; t += DT) sim.step(idle, DT);
    expect(sim.boss!.mode).toBe('intro');
    expect(f.lanterns.every((l) => l.lit)).toBe(true);
    const cues: string[] = [];
    for (let t = 0; t < FOG.cine.end; t += DT) { sim.step(idle, DT); for (const e of sim.drain()) if (e.type === 'fog') cues.push(e.what); }
    expect(cues.filter((q) => q === 'snuffed')).toHaveLength(LANTERNS.length);
    expect(cues).toContain('rise');
    expect(f.lanterns.filter((l) => l.lit)).toHaveLength(1);
  });
  it('using the light, it is a fair fight, and a couple of minutes of it; only ever shooting, you do not get past its hands', () => {
    for (const seed of [1, 2, 3]) {
      const r = fightFog(seed);
      expect(r.won, `seed ${seed}`).toBe(true);
      expect(r.t).toBeGreaterThan(90);
      expect(r.t).toBeLessThan(260);
      for (const q of ['down', 'slam', 'handBroke', 'slump', 'gale', 'shapePop', 'last', 'freed']) expect(r.cues[q], q).toBeGreaterThan(0);
    }
    expect(fightFog(1, { plain: true, max: 200 }).won).toBe(false);
  }, 60000);
  it('beaten, there is no tool in it: only Pip', () => {
    const r = fightFog(1);
    expect(r.won).toBe(true);
    expect((r.sim as Sim).boss!.mode).toBe('dying');
  }, 30000);
});
