// Mission 2: the convoy (stops for barricades, waits for you, takes hits, crawls over the bridge while
// waves come), EDGE's duel (his guard and its openings, combo, lunge, waves, slam) and the Edge Blade.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { BOSS_TOUGHNESS, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { BLADE, createBlade, inCut, stepBlade, trySweep } from '../src/game/blade';
import { CONVOY, createConvoy, holding, pointAt, roadLength, stepConvoy } from '../src/game/convoy';
import { EDGE, edgeGuards, edgeOpen, hopTime, lungeHits, onLeaf, ringCatches, waveCatches } from '../src/game/edge';
import type { Vec3 } from '../src/game/collision';
import { bodyBox } from '../src/game/collision';
import { PLAYER_BODY, SLIDE_BODY } from '../src/game/player';
import { DECK, type SimInput, Sim } from '../src/game/sim';
import { WARP_IN } from '../src/game/enemies';
import { MISSION2, MISSION2_SOURCE } from '../src/levels/mission2';
import { MISSION2 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const at = (row: number, col: number) => ({ x: (col + 0.5) * 2, y: 0, z: (row + 0.5) * 2 });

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

/** No enemies: just the road. */
const calm = (sim: Sim) => {
  for (const e of sim.enemies) e.alive = false;
};

describe('the district', () => {
  it('has a road for the convoy, barricades on it, a bridge to hold and EDGE on it', () => {
    expect(MISSION2.path!.length).toBe(7);
    expect(MISSION2.path!.filter((p) => p.hold).length).toBe(2); // the rail yard, the bridge
    const bars = new Set(MISSION2.blocks.filter((b) => b.breakable).map((b) => b.group));
    expect([...bars].sort()).toEqual(['bar1', 'bar2', 'bar3', 'bar4', 'bar5']);
    expect(MISSION2.spawners!.length).toBeGreaterThan(3);
    expect(MISSION2.boss?.kind).toBe('edge');
    expect(MISSION2.blocks.filter((b) => b.group?.startsWith(DECK)).length).toBeGreaterThan(8);
    for (const t of MISSION2.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION2.notes![0].id]).toBeDefined();
    expect(MISSION2.checkpoints.length).toBe(5);
  });
});

describe('the convoy', () => {
  it('drives up the road, and stops at a barricade', () => {
    const sim = mission();
    calm(sim);
    sim.startConvoy();
    // Walk along beside it
    for (let i = 0; i < 20; i++) {
      run(sim, 0.5);
      sim.player.pos = v3(sim.convoy!.vehicles[0].pos.x + 3, 0.01, sim.convoy!.vehicles[0].pos.z);
    }
    const c = sim.convoy!;
    expect(c.started).toBe(true);
    expect(c.moving).toBe(false);
    const bar = MISSION2.blocks.find((b) => b.group === 'bar1')!;
    // Stopped short of it
    expect(c.vehicles[0].pos.z).toBeGreaterThan(bar.max.z);
    expect(c.vehicles[0].pos.z - bar.max.z).toBeLessThan(CONVOY.lookAhead + CONVOY.halfWidth + 0.5);
  });

  it('shoot the barricade down and it drives on', () => {
    const sim = mission();
    calm(sim);
    sim.startConvoy();
    const p = at(MISSION2_SOURCE.rows.findIndex((r) => r.includes('x')) + 2, 3);
    sim.player.pos = v3(p.x, 0.01, p.z);
    sim.player.yaw = 0;
    let ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 20 && !sim.culled.has('bar1'); i++) {
      sim.step({ ...idle, firePressed: true }, DT);
      ev.push(...sim.drain(), ...run(sim, 0.3));
    }
    expect(ev.some((e) => e.type === 'chipped')).toBe(true);
    expect(ev.some((e) => e.type === 'broken' && e.group === 'bar1')).toBe(true);
    expect(sim.culled.has('bar1')).toBe(true);
    ev = run(sim, 3);
    expect(sim.convoy!.moving).toBe(true);
  });

  it('waits for you if you fall far behind', () => {
    const c = createConvoy(MISSION2.path!);
    c.started = true;
    const far = { ...MISSION2.path![0].pos, z: MISSION2.path![0].pos.z + 30 };
    stepConvoy(c, 0.1, () => false, far);
    expect(c.moving).toBe(false);
    stepConvoy(c, 0.1, () => false, c.vehicles[1].pos);
    expect(c.moving).toBe(true);
  });

  it('crawls over the bridge, while drones fly in from over the river', () => {
    const sim = mission();
    calm(sim);
    const c = sim.convoy!;
    sim.startConvoy();
    const h = MISSION2.path!.length - 1 - [...MISSION2.path!].reverse().findIndex((p) => p.hold);
    c.d = c.at[h] + 1;
    const ev = run(sim, 8, {});
    expect(holding(c)).toBe(true);
    expect(c.d).toBeLessThan(c.at[h] + 1 + CONVOY.holdSpeed * 8 + 0.1);
    const came = ev.filter((e) => e.type === 'spawned');
    expect(came.length).toBeGreaterThan(1);
    expect(sim.enemies.some((e) => e.alive && e.spawned)).toBe(true);
    // ...from over the river, not the rail yard behind
    for (const e of came) if (e.type === 'spawned') expect(e.at.z).toBeLessThan(c.path[h].pos.z + 10);
  });

  it('crawls over the rail yard too, with drones off the roofs round it', () => {
    const sim = mission();
    calm(sim);
    const c = sim.convoy!;
    sim.startConvoy();
    const h = MISSION2.path!.findIndex((p) => p.hold);
    expect(h).toBeLessThan(MISSION2.path!.length - 2);
    c.d = c.at[h] + 1;
    sim.player.pos = v3(c.vehicles[0].pos.x, 0.01, c.vehicles[0].pos.z + 2);
    const ev = run(sim, 6, {});
    expect(holding(c)).toBe(true);
    const came = ev.filter((e) => e.type === 'spawned');
    expect(came.length).toBeGreaterThan(0);
    for (const e of came) if (e.type === 'spawned') expect(Math.hypot(e.at.x - c.vehicles[0].pos.x, e.at.z - c.vehicles[0].pos.z)).toBeLessThan(50);
  });

  it('drones go for the trucks; wrecked, the mission goes back to the checkpoint', () => {
    const sim = mission();
    calm(sim);
    sim.startConvoy();
    const c = sim.convoy!;
    const start = c.d;
    c.hp = 1;
    // A drone shot straight into the lead truck
    const v = c.vehicles[0].pos;
    sim.enemyShots.push({ pos: { x: v.x + 3, y: v.y + 1.2, z: v.z }, vel: { x: -12, y: 0, z: 0 }, life: 3 });
    let ev = run(sim, 0.5);
    expect(ev.some((e) => e.type === 'convoyHit')).toBe(true);
    expect(ev.some((e) => e.type === 'convoyLost')).toBe(true);
    expect(ev.some((e) => e.type === 'died')).toBe(true);
    ev = [];
    for (let i = 0; i < 120 * 3 && !ev.some((e) => e.type === 'respawned'); i++) ev.push(...run(sim, DT));
    expect(ev.some((e) => e.type === 'respawned')).toBe(true);
    expect(sim.convoy!.hp).toBe(CONVOY.hp);
    expect(sim.convoy!.d).toBeCloseTo(start, 0);
  });

  it('across the bridge, EDGE drops in', () => {
    const sim = mission();
    calm(sim);
    sim.startConvoy();
    const c = sim.convoy!;
    c.d = roadLength(c) - 0.5;
    const back = pointAt(c, c.d - CONVOY.gap).pos;
    sim.player.pos = v3(back.x + 2, 0.01, back.z);
    const ev = run(sim, 1);
    expect(ev.some((e) => e.type === 'convoyArrived')).toBe(true);
    expect(ev.some((e) => e.type === 'bossIntro' && e.name === 'EDGE')).toBe(true);
  });
});

describe('EDGE', () => {
  const awake = () => {
    const b = createBoss(MISSION2.boss!);
    b.mode = 'idle';
    b.yaw = 0; // facing -Z
    return b;
  };

  it('guards from the front: shots there glance off; from the side they land', () => {
    const b = awake();
    const front = { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z - 0.9 };
    const side = { x: b.pos.x + 0.9, y: b.pos.y + 1.4, z: b.pos.z };
    expect(edgeGuards(b, front)).toBe(true);
    expect(damageBoss(b, 2, 'buster', front)).toBe('guarded');
    expect(edgeGuards(b, side)).toBe(false);
    expect(damageBoss(b, 2, 'buster', side)).toBe('hit');
  });

  it('is open from the front once a combo is done, its blade down', () => {
    const b = awake();
    b.mode = 'slash';
    b.edge!.combo = 2;
    const front = { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z - 0.9 };
    b.t = 0.2; // winding up
    expect(edgeGuards(b, front)).toBe(true);
    b.t = EDGE.slashWarn[0] + EDGE.slashGap + EDGE.slashActive + 0.1;
    expect(edgeOpen(b)).toBe(true);
    expect(edgeGuards(b, front)).toBe(false);
  });

  it('a full charge knocks his guard aside, even mid wind-up; a half charge glances off', () => {
    const b = awake();
    const front = { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z - 0.9 };
    expect(damageBoss(b, 2, 'buster', front)).toBe('guarded');
    expect(b.mode).toBe('idle');
    b.mode = 'lunge';
    b.edge!.stage = 0;
    b.t = 0.3;
    const hp = b.hp;
    expect(damageBoss(b, 4, 'buster', front)).toBe('hit');
    expect(b.mode).toBe('dazed');
    expect(b.hp).toBeCloseTo(hp - 4 * BOSS_TOUGHNESS);
    expect(edgeGuards(b, front)).toBe(false);
    // Mid-leap he can't be knocked out of it
    const c = awake();
    c.mode = 'slam';
    c.edge!.stage = 1;
    expect(damageBoss(c, 4, 'buster', { x: c.pos.x, y: c.pos.y + 1.4, z: c.pos.z - 0.9 })).toBe('guarded');
  });

  it('its waves: a high one you slide under or jump; a low one you jump', () => {
    const high = { pos: v3(0, 0, 0), dir: { x: 0, z: 1 }, life: 1, hit: false, low: false };
    expect(waveCatches(high, bodyBox(v3(0, 0, 0.2), PLAYER_BODY))).toBe(true);
    expect(waveCatches(high, bodyBox(v3(0, 1.5, 0.2), PLAYER_BODY))).toBe(false);
    expect(waveCatches(high, bodyBox(v3(0, 0, 0.2), SLIDE_BODY))).toBe(false);
    expect(waveCatches(high, bodyBox(v3(3, 0, 0.2), PLAYER_BODY))).toBe(false);
    const low = { ...high, low: true };
    expect(waveCatches(low, bodyBox(v3(0, 0, 0.2), PLAYER_BODY))).toBe(true);
    expect(waveCatches(low, bodyBox(v3(0, 0, 0.2), SLIDE_BODY))).toBe(true);
    expect(waveCatches(low, bodyBox(v3(0, 0.8, 0.2), PLAYER_BODY))).toBe(false);
  });

  it("the slam's ring catches you on the deck, not jumping it; the lunge only along its line", () => {
    const r = { centre: v3(0, 0, 0), r: 4, hit: false };
    expect(ringCatches(r, bodyBox(v3(4, 0, 0), PLAYER_BODY))).toBe(true);
    expect(ringCatches(r, bodyBox(v3(4, 0.7, 0), PLAYER_BODY))).toBe(false);
    expect(ringCatches(r, bodyBox(v3(2, 0, 0), PLAYER_BODY))).toBe(false);
    const seg = { from: v3(0, 0, 0), to: v3(0, 0, -3) };
    expect(lungeHits(seg, v3(0.4, 0, -1.5))).toBe(true);
    expect(lungeHits(seg, v3(1.6, 0, -1.5))).toBe(false);
    expect(lungeHits(seg, v3(0, 0, -4.5))).toBe(false);
  });

  it('combos you up close; lunges, flings waves and leaps at you from further off', () => {
    const seen = new Set<string>();
    let rng = 0;
    const r = () => (rng = (rng + 0.37) % 1);
    // Far: you stand off down the bridge
    const b = awake();
    for (let i = 0; i < 120 * 40; i++) {
      const feet = { x: b.pos.x, y: 0, z: b.pos.z - 7 };
      stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: r });
      seen.add(b.mode);
    }
    expect(seen.has('lunge')).toBe(true);
    expect(seen.has('wave')).toBe(true);
    expect(seen.has('slam')).toBe(true);
    // Near: you stay in his face
    const c = awake();
    for (let i = 0; i < 120 * 10; i++) {
      const feet = { x: c.pos.x, y: 0, z: c.pos.z - 2 };
      stepBoss(c, DT, { feet, chest: { ...feet, y: 1.1 }, rng: r });
      seen.add(`near:${c.mode}`);
    }
    expect(seen.has('near:slash')).toBe(true);
  });

  it("after every attack he's open a while", () => {
    const b = awake();
    let rng = 0.1;
    const r = () => (rng = (rng + 0.29) % 1);
    let attacks = 0, openFor = 0;
    const windows: number[] = [];
    let last = b.mode;
    for (let i = 0; i < 120 * 60; i++) {
      const feet = { x: b.pos.x + 1, y: 0, z: b.pos.z - (i % 2400 < 1200 ? 6 : 2.5) };
      stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: r });
      if (edgeOpen(b)) openFor += DT;
      if (b.mode !== last) {
        if (last !== 'idle' && last !== 'intro') {
          attacks++;
          windows.push(openFor);
        }
        openFor = 0;
        last = b.mode;
      }
    }
    expect(attacks).toBeGreaterThan(8);
    for (const w of windows) expect(w).toBeGreaterThan(0.6);
  });

  it('lunges along the line it showed: stand on it and you are hit, step off it and you are not', () => {
    for (const aside of [false, true]) {
      const sim = mission();
      calm(sim);
      const b = sim.boss!;
      const spot = at(10, 12);
      sim.player.pos = v3(spot.x, 0.01, spot.z);
      run(sim, 0.1);
      b.mode = 'lunge';
      b.t = 0;
      b.edge!.stage = 0;
      b.edge!.combo = 1;
      b.edge!.count = 0;
      b.pos = { x: spot.x, y: b.edge!.floorY, z: spot.z - 6 };
      run(sim, EDGE.lungeWarn[0] - 0.1);
      if (aside) sim.player.pos = v3(spot.x + 2.2, sim.player.pos.y, spot.z); // (still on the deck)
      const hp = sim.hp;
      run(sim, 0.8);
      expect(sim.hp < hp).toBe(!aside);
    }
  });

  it('at half health he flares up, untouchable a moment, then fights faster', () => {
    const b = awake();
    b.hp = 14;
    const feet = { x: b.pos.x, y: 0, z: b.pos.z - 6 };
    stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.5 });
    expect(b.mode).toBe('phase');
    expect(damageBoss(b, 4, 'buster', { x: b.pos.x, y: 1.4, z: b.pos.z + 0.9 })).toBe('guarded');
    for (let i = 0; i < 120 * (EDGE.phaseTime + 0.1); i++) stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.5 });
    expect(b.edge!.raged).toBe(true);
    expect(b.mode).not.toBe('phase');
  });

  it('beaten, it gives the Edge Blade', () => {
    const sim = mission();
    calm(sim);
    sim.startConvoy();
    sim.convoy!.d = roadLength(sim.convoy!);
    run(sim, EDGE.cine.end + 0.5);
    const b = sim.boss!;
    expect(b.mode).not.toBe('dormant');
    b.hp = 0.1;
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster')).toBe('killed');
    const ev = run(sim, EDGE.dyingTime + 0.5);
    expect(ev.some((e) => e.type === 'toolGot' && e.id === 'edgeBlade')).toBe(true);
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

describe('a run through', () => {
  it('a bot clears the road ahead of the convoy and sees it over the bridge', () => {
    const sim = mission();
    sim.startConvoy();
    const c = sim.convoy!;
    let t = 0;
    for (; t < 240 && !c.arrived; t += 0.25) {
      // It keeps the enemies down and the barricades in front of the convoy shot away...
      for (const e of sim.enemies) if (e.alive) e.alive = false;
      sim.enemyShots = [];
      const v0 = c.vehicles[0].pos;
      for (const g of ['bar1', 'bar2', 'bar3', 'bar4', 'bar5']) {
        const bar = MISSION2.blocks.find((b) => b.group === g)!;
        const dx = Math.max(bar.min.x - v0.x, 0, v0.x - bar.max.x), dz = Math.max(bar.min.z - v0.z, 0, v0.z - bar.max.z);
        if (Math.hypot(dx, dz) < 7) sim.cullGroup(g, 'broken');
      }
      // ...and walks beside the lead truck
      const v = c.vehicles[0].pos;
      sim.player.pos = v3(v.x + 3, 0.01, v.z);
      sim.player.vel = v3();
      run(sim, 0.25);
    }
    expect(c.arrived).toBe(true);
    expect(sim.boss!.mode).not.toBe('dormant');
    // Most of the time is the bridge
    expect(t).toBeGreaterThan(50);
    expect(t).toBeLessThan(160);
    // The road behind is still there for the sim: main deletes it as the convoy passes
    expect(sim.hp).toBeGreaterThan(0);
  });
});

describe('falling off once the road behind the trucks is gone', () => {
  it("brings you back where there's still ground, not over the gap again and again", () => {
    const sim = mission();
    calm(sim);
    sim.startConvoy();
    run(sim, 0.5);
    // The trucks have gone on; the depot (where you started, and your checkpoint) is deleted behind them
    sim.cullGroup('road1');
    expect(sim.culled.has('road1')).toBe(true);
    // Off the edge
    sim.player.pos = { ...sim.player.pos, y: MISSION2.killY - 1 };
    const ev = run(sim, 3);
    expect(ev.filter((e) => e.type === 'pit').length).toBe(1);
    expect(sim.player.grounded).toBe(true);
    expect(sim.player.pos.y).toBeGreaterThan(-1);
  });

  it('a checkpoint still standing is used as it is', () => {
    const sim = mission();
    calm(sim);
    const start = { ...sim.player.pos };
    sim.player.pos = { ...start, y: MISSION2.killY - 1 };
    run(sim, 1);
    expect(Math.hypot(sim.player.pos.x - start.x, sim.player.pos.z - start.z)).toBeLessThan(0.5);
  });
});

describe("EDGE's drawbridge", () => {
  function aimAt(sim: Sim, c: Vec3) {
    const e = sim.eye();
    sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
    sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
  }
  /** Over the bridge with the convoy: the cinematic (the first time), then the fight. */
  function fight() {
    const sim = mission();
    calm(sim);
    sim.startConvoy();
    sim.convoy!.d = roadLength(sim.convoy!);
    const ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 240 && !ev.some((e) => e.type === 'bossIntro'); i++) ev.push(...run(sim, DT));
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(true);
    run(sim, EDGE.cine.end + 0.1);
    expect(sim.boss!.mode).not.toBe('intro');
    return sim;
  }
  const deckRows = (_sim: Sim, lo: number, hi: number) =>
    [...new Set(MISSION2.blocks.filter((k) => k.group?.startsWith(DECK) && (k.min.z + k.max.z) / 2 > lo && (k.min.z + k.max.z) / 2 < hi).map((k) => k.group!))];
  /** Shoots leaf `i`'s winch from where you stand; returns what happened while the shot flew. */
  function shootWinch(sim: Sim, i: number) {
    aimAt(sim, sim.boss!.edge!.leaves[i].winch);
    const ev = run(sim, DT, { firePressed: true });
    for (let k = 0; k < 120 && !ev.some((e) => e.type === 'leafUp' || e.type === 'winchLocked'); k++) ev.push(...run(sim, DT));
    return ev;
  }
  /** EDGE parked: mode `m` at a point on the bridge. */
  function park(sim: Sim, m: 'idle' | 'slash', z: number) {
    const b = sim.boss!;
    b.mode = m;
    b.t = m === 'idle' ? -100 : 0;
    b.pos = { x: 26, y: b.edge!.floorY, z };
    b.edge!.combo = 2;
    b.edge!.hitDone = false;
    b.invuln = 0;
  }

  it('two leaves meeting mid-span, a winch on the rail at each hinge', () => {
    const b = createBoss(MISSION2.boss!);
    const [n, s] = b.edge!.leaves;
    expect(n.tip).toBe(s.tip);
    expect(n.dir).toBe(1);
    expect(s.dir).toBe(-1);
    expect(n.hinge).toBeLessThan(n.tip);
    expect(s.hinge).toBeGreaterThan(s.tip);
    expect(n.winch.x).toBeLessThan(b.edge!.min.x);
    expect(s.winch.x).toBeGreaterThan(b.edge!.max.x);
    expect(deckRows(new Sim(MISSION2, () => 0.5), n.hinge, n.tip).length).toBe(4);
  });

  it('the first time over, a cinematic: both leaves go up with him riding the north one; he leaps down as they come down', () => {
    const sim = mission();
    calm(sim);
    sim.startConvoy();
    sim.convoy!.d = roadLength(sim.convoy!);
    let ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 240 && !ev.some((e) => e.type === 'bossIntro'); i++) ev.push(...run(sim, DT));
    const b = sim.boss!;
    const e = b.edge!;
    expect(sim.cinema).toBe(true);
    // You on the south span, facing up the bridge
    expect(sim.player.pos.z).toBeGreaterThan(e.leaves[1].hinge);
    ev = run(sim, EDGE.cine.rise[1] + 0.5 - b.t);
    expect(e.leaves.every((l) => l.state === 'up')).toBe(true);
    expect(ev.filter((x) => x.type === 'leafUp').length).toBe(2);
    expect(ev.filter((x) => x.type === 'hidden').length).toBe(8);
    expect(b.pos.y).toBeGreaterThan(e.floorY + 4);
    run(sim, EDGE.cine.land + 0.2 - b.t);
    expect(b.pos.y).toBe(e.floorY);
    expect(e.leaves.every((l) => l.state === 'down')).toBe(true);
    ev = run(sim, EDGE.cine.end + 0.2 - b.t);
    expect(sim.cinema).toBe(false);
    expect(b.mode).not.toBe('intro');
    expect(e.rings.every((r) => r.hit)).toBe(true); // (its landing ring was for show)
  });

  it('a winch shot raises its leaf: the deck over it goes, walls at both ends; down a while later, and the winch rests', () => {
    const sim = fight();
    const e = sim.boss!.edge!;
    park(sim, 'idle', 8);
    const l = e.leaves[1];
    const ev = shootWinch(sim, 1);
    expect(ev.find((x) => x.type === 'leafUp')).toMatchObject({ leaf: 1, trapped: false });
    for (const g of deckRows(sim, l.tip, l.hinge)) expect(ev.some((x) => x.type === 'hidden' && x.group === g)).toBe(true);
    // Walled off: you can't walk into the gap
    const zs = sim.solids.filter((k) => k.max.y > e.floorY + 6 && k.min.x < e.min.x).map((k) => (k.min.z + k.max.z) / 2);
    expect(zs.some((z) => Math.abs(z - l.hinge) < 1)).toBe(true);
    expect(zs.some((z) => Math.abs(z - l.tip) < 1)).toBe(true);
    const later = run(sim, l.rise + l.hold + EDGE.leaf.lower + 0.2);
    expect(later.some((x) => x.type === 'leafDown' && x.leaf === 1)).toBe(true);
    expect(later.filter((x) => x.type === 'restored').length).toBe(4);
    expect(l.cool).toBeGreaterThan(EDGE.leaf.cool - 1);
    // Resting: a shot now won't turn it
    expect(shootWinch(sim, 1).find((x) => x.type === 'winchLocked')).toMatchObject({ onIt: false });
  });

  it("you can't raise the leaf you're standing on", () => {
    const sim = fight();
    park(sim, 'idle', 8);
    sim.player.pos = { x: 26, y: 0, z: 25 };
    const ev = shootWinch(sim, 1);
    expect(ev.find((x) => x.type === 'winchLocked')).toMatchObject({ onIt: true });
    expect(sim.boss!.edge!.leaves[1].state).toBe('down');
  });

  it('caught mid-attack on the leaf, he slides down it into the gears: chewed, open, then vaults out past the hinge', () => {
    const sim = fight();
    const b = sim.boss!;
    const l = b.edge!.leaves[0];
    sim.player.pos = { x: 26, y: 0, z: 23 };
    park(sim, 'slash', 16);
    const hp = b.hp;
    let ev = shootWinch(sim, 0);
    expect(ev.find((x) => x.type === 'leafUp')).toMatchObject({ leaf: 0, trapped: true });
    expect(b.mode).toBe('tipped');
    expect(edgeOpen(b)).toBe(true);
    ev = run(sim, l.rise + 0.1);
    expect(ev.find((x) => x.type === 'edgeCaught')).toMatchObject({ damage: EDGE.gears });
    expect(b.hp).toBe(hp - EDGE.gears);
    expect(b.mode).toBe('caught');
    expect(Math.abs(b.pos.z - l.hinge)).toBeLessThan(1.2);
    expect(b.pos.y).toBeLessThan(b.edge!.floorY);
    expect(edgeOpen(b)).toBe(true);
    // Hits land from the front, down there
    expect(edgeGuards(b, { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z + 0.9 })).toBe(false);
    ev = [];
    for (let i = 0; i < 120 * 5 && !ev.some((x) => x.type === 'edgeVaulted'); i++) ev.push(...run(sim, DT));
    expect(ev.some((x) => x.type === 'edgeVaulted')).toBe(true);
    expect(l.state).not.toBe('lowering'); // (out before it comes down on him)
    ev = run(sim, hopTime(12) + 0.02);
    expect(b.pos.y).toBe(b.edge!.floorY);
    // Out from under the leaf and across the gap, onto the other half
    expect(onLeaf(l, b.pos)).toBe(false);
    expect((b.pos.z - l.tip) * l.dir).toBeGreaterThan(1);
    expect(ev.filter((x) => x.type === 'edgeSlam' || x.type === 'edgeVaulted').length).toBe(0);
    expect(b.edge!.rings.length).toBeGreaterThan(0);
  });

  it('on guard when it goes up, he leaps clear to the fixed span', () => {
    const sim = fight();
    const b = sim.boss!;
    const l = b.edge!.leaves[0];
    sim.player.pos = { x: 26, y: 0, z: 23 };
    park(sim, 'idle', 16);
    const hp = b.hp;
    const ev = shootWinch(sim, 0);
    ev.push(...run(sim, hopTime(8) + 0.2));
    expect(ev.find((x) => x.type === 'leafUp')).toMatchObject({ trapped: false });
    expect(ev.some((x) => x.type === 'edgeEvaded')).toBe(true);
    expect(ev.some((x) => x.type === 'edgeCaught')).toBe(false);
    expect(b.hp).toBe(hp);
    expect((b.pos.z - l.hinge) * l.dir).toBeLessThan(0);
  });

  it("he keeps off a leaf that's up", () => {
    const sim = fight();
    const b = sim.boss!;
    const l = b.edge!.leaves[1];
    sim.player.pos = { x: 26, y: 0, z: 18 };
    park(sim, 'idle', 8);
    shootWinch(sim, 1);
    expect(l.state).not.toBe('down');
    b.pos = { x: 26, y: b.edge!.floorY, z: 24 };
    run(sim, DT * 2);
    expect(onLeaf(l, b.pos)).toBe(false);
  });

  it('a retry goes straight to the fight, the bridge all down again', () => {
    const sim = fight();
    park(sim, 'idle', 8);
    shootWinch(sim, 1);
    expect(sim.boss!.edge!.leaves[1].state).not.toBe('down');
    sim.hurt(999, sim.player.pos, true);
    let cinema: boolean | null = null;
    for (let i = 0; i < Math.round(8 / DT) && cinema === null; i++) {
      sim.step(idle, DT);
      if (sim.drain().some((e) => e.type === 'bossIntro')) cinema = sim.cinema;
    }
    expect(cinema).toBe(false);
    expect(sim.boss!.edge!.leaves.every((l) => l.state === 'down')).toBe(true);
    expect([...sim.culled].some((g) => g.startsWith(DECK))).toBe(false);
    const e = sim.boss!.edge!;
    expect(sim.solids.some((k) => k.max.y > e.floorY + 6 && k.min.x < e.min.x && k.max.x > e.max.x && k.max.z - k.min.z < 1)).toBe(false);
  });

  it('the gears can finish him', () => {
    const sim = fight();
    const b = sim.boss!;
    sim.player.pos = { x: 26, y: 0, z: 23 };
    park(sim, 'slash', 16);
    b.hp = 3;
    shootWinch(sim, 0);
    const ev = run(sim, b.edge!.leaves[0].rise + 0.1);
    expect(ev.some((x) => x.type === 'edgeCaught')).toBe(true);
    expect(ev.find((x) => x.type === 'bossDefeated')).toMatchObject({ name: 'EDGE' });
    expect(b.mode).toBe('dying');
  });
});
