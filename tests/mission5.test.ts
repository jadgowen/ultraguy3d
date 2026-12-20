// Mission 5: FOG's marsh. Pip beeping from inside FOG; FOG hidden in its pond (rings on the water, stirred by
// shots near it and flushed out by enough of them), on guard somewhere else after it sinks, rising and lunging
// on its own, and Pip back (FOG has nothing else to give).
import { describe, expect, it } from 'vitest';
import { BOSS_TOUGHNESS, damageBoss, tangible } from '../src/game/boss';
import { BLAST, SHOT } from '../src/game/shots';
import { v3 } from '../src/game/collision';
import { FOG, fogCentre, fogFound, fogHidden } from '../src/game/fog';
import { type SimInput, Sim } from '../src/game/sim';
import { GROVE_SEAL, HUT_TOP, MARSH_SURFACE, MISSION5, MISSION5_SOURCE, DEEP_FLOOR, PEAT_TOP, POST_TOP, PUMP_FLOOR, PUMP_TOP, SLUICE } from '../src/levels/mission5';
import { LINE, clearLine } from '../src/game/line';
import { MISSION5 as LINES, NOTES } from '../src/story/script';
import { TOOLS } from '../src/game/tools';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: string[] = []) {
  const sim = new Sim(MISSION5, () => 0.5, [], { tools: tools as never });
  for (const e of sim.enemies) e.alive = false; // just FOG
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

/** Standing in FOG's pond, a few metres from it, past its intro (its cinematic): it's hidden in the mist. */
function fight() {
  const sim = mission();
  const b = sim.boss!;
  sim.player.pos = v3(b.pos.x, -1.2, b.pos.z + 6);
  run(sim, FOG.cine.end + 0.1);
  expect(b.mode).toBe('idle');
  b.fog!.waypoint = { ...b.pos };
  return sim;
}

describe('the marsh', () => {
  it("walking in, the grove's mouth closes behind you, and the marsh's machines leave; tried again, it's open", () => {
    const sim = mission();
    const b = sim.boss!;
    const mid = v3((GROVE_SEAL.min.x + GROVE_SEAL.max.x) / 2, 1, (GROVE_SEAL.min.z + GROVE_SEAL.max.z) / 2);
    const shut = () => sim.solids.some((k) => mid.x > k.min.x && mid.x < k.max.x && mid.z > k.min.z && mid.z < k.max.z && mid.y > k.min.y && mid.y < k.max.y);
    expect(shut()).toBe(false);
    // A sentry just outside the grove, still about
    const near = sim.enemies.find((e) => e.kind === 'sentry')!;
    near.alive = true;
    sim.player.pos = v3(b.pos.x, -1.2, GROVE_SEAL.min.z - 0.1); // (standing in its way: it shuts with you inside)
    run(sim, 0.2);
    expect(b.mode).toBe('intro');
    expect(shut()).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(GROVE_SEAL.min.z);
    expect(sim.enemies.some((e) => e.alive)).toBe(false);
    expect(sim.enemyShots).toHaveLength(0);
    // Beaten here: back at the checkpoint (outside), it's open again
    sim.shell = 0;
    sim.hp = 1;
    sim.invuln = 0;
    sim.hurt(50, null, true);
    run(sim, 4);
    expect(sim.player.pos.z).toBeGreaterThan(GROVE_SEAL.max.z);
    expect(shut()).toBe(false);
  });

  it('has FOG in its pond, thick fog, and lines for every trigger', () => {
    expect(MISSION5.boss?.kind).toBe('fog');
    expect(MISSION5.boss!.arena.length).toBeGreaterThan(40);
    expect(MISSION5.theme!.fogFar).toBeLessThan(40);
    for (const t of MISSION5.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION5.notes![0].id]).toBeDefined();
    expect(MISSION5.checkpoints.length).toBe(7);
    expect(Object.keys(TOOLS)).not.toContain('scanVisor');
  });

  it("Pip beeps from inside FOG, across the marsh, before the fight", () => {
    const sim = mission();
    const ev = run(sim, 4.5);
    const beeps = ev.filter((e) => e.type === 'pipBeep');
    expect(beeps.length).toBe(2);
    expect(beeps[0]).toMatchObject({ urgent: false, at: fogCentre(sim.boss!) });
  });
});

describe('the way through', () => {
  const rows = MISSION5_SOURCE.rows;
  const cell = MISSION5_SOURCE.cell;
  /** The terrain under a cell (a thing stands on its own terrain). */
  const ground = (r: number, c: number) => {
    const ch = rows[r][c];
    const t = MISSION5_SOURCE.things[ch];
    return t ? t.on : ch;
  };
  const find = (ch: string) => {
    for (let r = 0; r < rows.length; r++) {
      const c = rows[r].indexOf(ch);
      if (c >= 0) return { r, c };
    }
    throw new Error(ch);
  };
  /** Can you wade or walk from one to the other, without swimming? */
  const wade = (a: { r: number; c: number }, b: { r: number; c: number }) => {
    const ok = (r: number, c: number) => ['.', ',', '=', 'j', '_', '-', 'g'].includes(ground(r, c));
    const seen = new Set([`${a.r},${a.c}`]);
    const todo = [a];
    while (todo.length) {
      const { r, c } = todo.shift()!;
      if (r === b.r && c === b.c) return true;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${r + dr},${c + dc}`;
        if (rows[r + dr]?.[c + dc] && ok(r + dr, c + dc) && !seen.has(k)) {
          seen.add(k);
          todo.push({ r: r + dr, c: c + dc });
        }
      }
    }
    return false;
  };

  it('every row is as wide as the rest', () => {
    for (const r of rows) expect(r.length).toBe(rows[0].length);
  });

  it('from the Hauler through the village and the reed maze to the lantern water, on foot', () => {
    expect(wade(find('S'), find('N'))).toBe(true); // the village's boardwalk
    expect(wade(find('N'), find('e'))).toBe(true); // into the reeds
    expect(wade(find('e'), find('Ξ'))).toBe(true); // through them
    expect(wade(find('Ξ'), find('c'))).toBe(false); // (the ghost boardwalk's out over deep water)
    expect(wade(find('c'), find('O'))).toBe(true); // the shore of the lantern water
    // ...but the lantern water itself is too wide to wade
    expect(wade(find('O'), find('l'))).toBe(false);
  });

  it("there's a gunner on a hut's roof", () => {
    const k = find('K');
    const x = (k.c + 0.5) * cell, z = (k.r + 0.5) * cell;
    expect(MISSION5.enemies.some((e) => e.kind === 'sentry' && Math.abs(e.pos.x - x) < 0.1 && Math.abs(e.pos.z - z) < 0.1 && e.pos.y > HUT_TOP)).toBe(true);
  });

  it("the Ray Line's anchors all hang over the water, not in it", () => {
    expect(MISSION5.anchors!.length).toBeGreaterThanOrEqual(3);
    for (const a of MISSION5.anchors!) expect(a.y).toBeGreaterThan(MARSH_SURFACE + 2);
  });

  it('the lantern water: off the first post, the Ray Line puts you down on the jetty head, and a jump takes you on', () => {
    const sim = mission(['springBoots', 'rayLine']);
    const a = find('a');
    const anchor = MISSION5.anchors!.find((p) => Math.abs(p.x - (a.c + 0.5) * cell) < 0.1 && Math.abs(p.z - (a.r + 0.5) * cell) < 0.1)!;
    expect(anchor).toBeDefined();
    // The first post, out from the shore
    const o = find('O');
    const post = { x: (o.c + 0.5) * cell, z: (o.r - 1 + 0.5) * cell };
    expect(ground(o.r - 1, o.c)).toBe('p');
    sim.player.pos = v3(post.x, POST_TOP, post.z);
    const eye = v3(post.x, POST_TOP + 1.55, post.z);
    expect(Math.hypot(anchor.x - eye.x, anchor.y - eye.y, anchor.z - eye.z)).toBeLessThan(LINE.range);
    expect(clearLine(eye, anchor, MISSION5.blocks)).toBe(true);
    sim.player.yaw = Math.atan2(-(anchor.x - eye.x), -(anchor.z - eye.z));
    sim.player.pitch = Math.atan2(anchor.y - eye.y, Math.hypot(anchor.x - eye.x, anchor.z - eye.z));
    run(sim, 0.1);
    expect(run(sim, DT, { linePressed: true } as Partial<SimInput>).some((e) => e.type === 'lineFired' && !('miss' in e && e.miss))).toBe(true);
    run(sim, 3);
    expect(sim.player.pos.y).toBeCloseTo(POST_TOP, 1);
    // On the jetty head (2 x 2 cells)
    expect(Math.abs(sim.player.pos.z - anchor.z)).toBeLessThan(3);
  });
});

describe('FOG', () => {
  it('the first time in, its cinematic: the lanterns lit, then snuffed one by one as it comes across the pond; it rises in front of you; it sinks', () => {
    const sim = mission();
    const b = sim.boss!;
    const f = b.fog!;
    sim.player.pos = v3(b.pos.x, -1.2, b.pos.z + 8);
    let ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'FOG' });
    expect(sim.cinema).toBe(true);
    expect(f.lanterns.length).toBe(6);
    expect(f.lanterns.every((l) => l.lit)).toBe(true);
    ev = run(sim, FOG.cine.trailTo);
    expect(ev.filter((e) => e.type === 'lanternOut').length).toBe(6);
    expect(f.lanterns.some((l) => l.lit)).toBe(false);
    ev = run(sim, FOG.cine.riseAt + 1.2 - FOG.cine.trailTo - 0.1);
    expect(ev.some((e) => e.type === 'fogRisen')).toBe(true);
    expect(f.shown).toBe(1);
    // Up in front of you, close
    expect(Math.hypot(b.pos.x - sim.player.pos.x, b.pos.z - sim.player.pos.z)).toBeLessThan(7);
    const hp = sim.hp;
    ev = run(sim, FOG.cine.end - FOG.cine.riseAt - 1.2 + 0.2);
    expect(ev.some((e) => e.type === 'fogSink')).toBe(true);
    expect(sim.cinema).toBe(false);
    expect(fogHidden(b)).toBe(true);
    expect(f.shown).toBe(0);
    expect(sim.hp).toBe(hp);
  });

  it('tried again: no cinematic, just a look at you', () => {
    const sim = fight();
    sim.shell = 0;
    sim.hp = 1;
    sim.invuln = 0;
    sim.hurt(50, null, true);
    run(sim, 4);
    const b = sim.boss!;
    sim.player.pos = v3(b.spawn.x, -1.2, b.spawn.z + 6);
    let ev = run(sim, 0.1);
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(false);
    ev = run(sim, FOG.introTime);
    expect(ev.some((e) => e.type === 'fogSink')).toBe(true);
  });

  it('hidden, it drifts, leaves rings on the water, and spits mist', () => {
    const sim = fight();
    const b = sim.boss!;
    const from = { ...b.pos };
    const ev = run(sim, FOG.spitEvery[0] + 0.1);
    expect(Math.hypot(b.pos.x - from.x, b.pos.z - from.z)).toBeGreaterThan(1);
    expect(b.fog!.ripples.length).toBeGreaterThan(3);
    expect(sim.enemyShots.some((s) => s.look === 'mist') || ev.some((e) => e.type === 'enemyFire')).toBe(true);
  });

  it('a shot near it in the mist does no damage but flushes it out, and then it can be hurt', () => {
    const sim = fight();
    const b = sim.boss!;
    expect(tangible(b)).toBe(true);
    expect(damageBoss(b, 3, 'buster', fogCentre(b))).toBe('flushed');
    expect(b.hp).toBe(FOG.hp);
    expect(b.mode).toBe('dazed');
    expect(damageBoss(b, 3, 'buster', fogCentre(b))).toBe('hit');
    expect(b.hp).toBeCloseTo(FOG.hp - 3 * BOSS_TOUGHNESS);
    // It sinks back in after a while
    run(sim, FOG.flushed + FOG.sinkTime + 0.1);
    expect(fogHidden(b)).toBe(true);
  });

  it('a stray bolt only stirs it: it takes a few close together (it settles if you stop), or one blast', () => {
    const sim = fight();
    const b = sim.boss!;
    const c = fogCentre(b);
    expect(damageBoss(b, SHOT.damage, 'buster', c)).toBe('stirred');
    expect(damageBoss(b, SHOT.damage, 'buster', c)).toBe('stirred');
    expect(b.mode).toBe('idle');
    expect(damageBoss(b, SHOT.damage, 'buster', c)).toBe('flushed');
    expect(b.mode).toBe('dazed');
    expect(b.hp).toBe(FOG.hp);
    // Two bolts, a pause, a third: it settled in between
    const sim2 = fight();
    const b2 = sim2.boss!;
    damageBoss(b2, SHOT.damage, 'buster', fogCentre(b2));
    damageBoss(b2, SHOT.damage, 'buster', fogCentre(b2));
    run(sim2, 1.5);
    expect(damageBoss(b2, SHOT.damage, 'buster', fogCentre(b2))).toBe('stirred');
    // A blast does it at once
    const sim3 = fight();
    const b3 = sim3.boss!;
    expect(damageBoss(b3, BLAST.damage, 'buster', fogCentre(b3))).toBe('flushed');
  });

  it("sunk back in, it's gone somewhere else, and on guard a while (shots pass through it, Pip's light dim)", () => {
    const sim = fight();
    const b = sim.boss!;
    const f = b.fog!;
    damageBoss(b, BLAST.damage, 'buster', fogCentre(b));
    const was = { ...b.pos };
    let ev = run(sim, FOG.flushed + FOG.sinkTime + 0.05);
    expect(fogHidden(b)).toBe(true);
    expect(ev.some((e) => e.type === 'fogWary')).toBe(true);
    expect(Math.hypot(b.pos.x - was.x, b.pos.z - was.z)).toBeGreaterThanOrEqual(FOG.hop - 0.01);
    expect(f.wary).toBeGreaterThan(0);
    expect(tangible(b)).toBe(false);
    expect(damageBoss(b, BLAST.damage, 'buster', fogCentre(b))).toBe('ignored');
    // It lurks there while it is (no drifting back); its beeps are dim; and it doesn't rise to strike
    const at = { ...b.pos };
    ev = run(sim, FOG.wary[0] - 0.2);
    expect(b.pos).toEqual(at);
    expect(ev.filter((e) => e.type === 'pipBeep').every((e) => e.type === 'pipBeep' && e.dim)).toBe(true);
    expect(ev.some((e) => e.type === 'fogRise')).toBe(false);
    ev = run(sim, 0.3);
    expect(ev.some((e) => e.type === 'fogReady')).toBe(true);
    expect(ev.some((e) => e.type === 'pipBeep' && !e.dim)).toBe(true);
    expect(tangible(b)).toBe(true);
    // ...and its stalk starts from there
    ev = run(sim, FOG.stalk[0] - 0.3);
    expect(ev.some((e) => e.type === 'fogRise')).toBe(false);
  });

  it('flushing it with a real shot: the sim says so', () => {
    const sim = fight();
    const b = sim.boss!;
    b.fog!.waypoint = { ...b.pos }; // hold still
    // Face it and fire
    const c = fogCentre(b);
    const e = sim.eye();
    sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
    sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
    const ev = run(sim, 0.6, { firePressed: true, fireHeld: true });
    expect(ev.some((x) => x.type === 'fogStirred')).toBe(true);
    expect(ev.some((x) => x.type === 'fogFlushed')).toBe(true);
  });

  it('left alone, it rises (Pip beeping fast), lunges at you, and is open after', () => {
    const sim = fight();
    const b = sim.boss!;
    b.t = FOG.stalk[0] - 0.01;
    let ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'fogRise')).toBe(true);
    ev = run(sim, FOG.riseTime[0]);
    expect(ev.some((e) => e.type === 'pipBeep' && e.urgent)).toBe(true);
    expect(ev.some((e) => e.type === 'fogLunge')).toBe(true);
    run(sim, FOG.lungeTime);
    expect(b.mode).toBe('dazed');
    expect(damageBoss(b, 1, 'buster', fogCentre(b))).toBe('hit');
  });

  it('its lunge hurts if it reaches you', () => {
    const sim = fight();
    const b = sim.boss!;
    b.pos = { x: sim.player.pos.x, y: b.fog!.surfaceY, z: sim.player.pos.z - 3 };
    b.t = FOG.stalk[0];
    const hp = sim.hp;
    run(sim, FOG.riseTime[0] + FOG.lungeTime);
    expect(sim.hp).toBeLessThan(hp);
  });

  it('aim assist does not give away where it hides', () => {
    const sim = fight();
    const b = sim.boss!;
    sim.aimAssist = 0.2;
    const c = fogCentre(b);
    const e = sim.eye();
    sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z)) + 0.1;
    sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
    expect(sim.onTarget(0.2)).toBe(false);
    damageBoss(b, BLAST.damage, 'buster', c); // flushed: now it's fair game
    expect(sim.onTarget(0.2)).toBe(true);
  });

  it('a shot lights a lantern; in its light, FOG shows (a dark shape) and is easier to flush', () => {
    const sim = fight();
    const b = sim.boss!;
    const f = b.fog!;
    const l = f.lanterns[0];
    // Shoot it from below
    sim.player.pos = v3(l.pos.x, 0, l.pos.z + 3);
    const e = sim.eye();
    sim.player.yaw = Math.atan2(-(l.pos.x - e.x), -(l.pos.z - e.z));
    sim.player.pitch = Math.atan2(l.pos.y - e.y, Math.hypot(l.pos.x - e.x, l.pos.z - e.z));
    const ev = run(sim, 0.5, { firePressed: true });
    expect(ev.find((x) => x.type === 'lanternLit')).toMatchObject({ lit: 1 });
    expect(l.lit).toBe(true);
    // FOG, in its light
    sim.shots.length = 0;
    b.mode = 'idle';
    b.t = 0;
    b.pos = { x: l.pos.x + 2, y: f.surfaceY, z: l.pos.z + 2 };
    f.waypoint = { ...b.pos };
    run(sim, 0.05);
    expect(f.inLight).toBe(true);
    expect(f.shown).toBeCloseTo(FOG.silhouette);
    expect(fogFound(b)).toBe(true);
    // One bolt 2.5 m off flushes it (in the light, it needn't be stirred)
    expect(damageBoss(b, SHOT.damage, 'buster', { ...fogCentre(b), x: fogCentre(b).x + 2.5 })).toBe('flushed');
  });

  it('it goes and snuffs a lit lantern, holding still while it does: flush it then and the lantern stays lit', () => {
    const sim = fight();
    const b = sim.boss!;
    const f = b.fog!;
    const l = f.lanterns[0];
    l.lit = true;
    b.t = 0;
    f.target = 0;
    b.pos = { ...f.waypoint }; // (it's got where it's going)
    f.waypoint = { ...b.pos };
    const near = b.arena.reduce((a, p) => (Math.hypot(p.x - l.pos.x, p.z - l.pos.z) < Math.hypot(a.x - l.pos.x, a.z - l.pos.z) ? p : a));
    b.pos = { x: near.x, y: f.surfaceY, z: near.z };
    f.waypoint = { ...b.pos };
    let ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'lanternSnuffing')).toBe(true);
    const at = { ...b.pos };
    run(sim, FOG.lantern.snuff / 2);
    expect(b.pos).toEqual(at); // holding still
    expect(l.lit).toBe(true);
    // Left alone, it goes out
    ev = run(sim, FOG.lantern.snuff / 2 + 0.1);
    expect(ev.some((e) => e.type === 'lanternOut')).toBe(true);
    expect(l.lit).toBe(false);
    // Again, but flushed mid-snuff: the lantern stays lit
    l.lit = true;
    b.pos = { x: near.x, y: f.surfaceY, z: near.z };
    b.mode = 'idle';
    f.target = 0;
    f.waypoint = { ...b.pos };
    run(sim, 0.3);
    expect(l.snuff).toBeGreaterThan(0);
    damageBoss(b, 1, 'buster', fogCentre(b));
    run(sim, FOG.lantern.snuff);
    expect(l.lit).toBe(true);
  });

  it('from half health, a whiteout: it breathes in, the mist closes in, then it comes for you out of it', () => {
    const sim = fight();
    const b = sim.boss!;
    const f = b.fog!;
    b.hp = FOG.hp / 2;
    f.whiteIn = 0.05;
    let ev = run(sim, 0.2);
    expect(ev.some((e) => e.type === 'fogBreath')).toBe(true);
    ev = run(sim, FOG.whiteout.warn);
    expect(ev.some((e) => e.type === 'fogWhiteout')).toBe(true);
    expect(f.white).toBeGreaterThan(0);
    // No spitting in it
    sim.enemyShots.length = 0;
    ev = run(sim, FOG.whiteout.time - 0.2);
    expect(sim.enemyShots.length).toBe(0);
    ev = run(sim, 0.4);
    expect(ev.some((e) => e.type === 'fogClear')).toBe(true);
    expect(ev.some((e) => e.type === 'fogRise')).toBe(true);
  });

  it('down to a third, Pip fights back (its light on: FOG is found), and FOG lunges twice', () => {
    const sim = fight();
    const b = sim.boss!;
    const f = b.fog!;
    b.hp = FOG.desperate;
    let ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'pipFights')).toBe(true);
    expect(fogFound(b)).toBe(true);
    f.whiteIn = 99;
    b.t = FOG.stalk[1];
    ev = run(sim, FOG.riseTime[1] + FOG.lungeTime * 2 + FOG.relunge + 0.3);
    expect(ev.filter((e) => e.type === 'fogLunge').length).toBe(2);
    expect(b.mode).toBe('dazed');
  });

  it('beaten, it gives Pip back, and no tool', () => {
    const sim = fight();
    const b = sim.boss!;
    damageBoss(b, BLAST.damage, 'buster', fogCentre(b));
    b.hp = 0.1;
    b.invuln = 0;
    damageBoss(b, 1, 'buster', fogCentre(b));
    const ev = run(sim, FOG.dyingTime + 0.5);
    expect(ev.some((e) => e.type === 'toolGot')).toBe(false);
    expect(ev.some((e) => e.type === 'stageClear')).toBe(true);
    expect(ev.some((e) => e.type === 'pipBeep')).toBe(false);
  });
});

describe('the longer way', () => {
  const rows = MISSION5_SOURCE.rows;
  const cell = MISSION5_SOURCE.cell;
  const ground = (r: number, c: number) => MISSION5_SOURCE.things[rows[r][c]]?.on ?? rows[r][c];
  const find = (ch: string) => {
    for (let r = 0; r < rows.length; r++) {
      const c = rows[r].indexOf(ch);
      if (c >= 0) return { r, c };
    }
    throw new Error(ch);
  };
  const centre = (r: number, c: number) => ({ x: (c + 0.5) * cell, z: (r + 0.5) * cell });
  /** The shortest way on foot (these cells), in cells; -1 if there's none. */
  const steps = (a: { r: number; c: number }, b: { r: number; c: number }, ok: string[]) => {
    const seen = new Map([[`${a.r},${a.c}`, 0]]);
    const todo = [a];
    while (todo.length) {
      const { r, c } = todo.shift()!;
      const d = seen.get(`${r},${c}`)!;
      if (r === b.r && c === b.c) return d;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${r + dr},${c + dc}`;
        if (rows[r + dr]?.[c + dc] && ok.includes(ground(r + dr, c + dc)) && !seen.has(k)) {
          seen.set(k, d + 1);
          todo.push({ r: r + dr, c: c + dc });
        }
      }
    }
    return -1;
  };
  /** Head for a spot, looking at the ground a few metres ahead. */
  const go = (sim: Sim, r: number, c: number, max = 8) => {
    const to = centre(r, c);
    const ev: ReturnType<Sim['drain']> = [];
    for (let t = 0; t < max; t += DT) {
      const p = sim.player.pos;
      const dx = to.x - p.x, dz = to.z - p.z;
      if (Math.hypot(dx, dz) < 0.4) break;
      sim.player.yaw = Math.atan2(-dx, -dz);
      sim.player.pitch = -0.35;
      ev.push(...run(sim, DT, { moveZ: 1 }));
    }
    return ev;
  };

  it('is longer: about 220 m, seven checkpoints, a line for each new stretch', () => {
    expect(rows.length * cell).toBeGreaterThanOrEqual(215);
    for (const id of ['sluice', 'peat', 'ghost']) {
      expect(LINES[id]?.length).toBeGreaterThan(0);
      expect(MISSION5.triggers!.some((t) => t.id === id)).toBe(true);
    }
  });

  it('the sluice: its current carries you west into the mill race; the pump house is the dry way over, a gun on its roof', () => {
    expect(MISSION5.currents!.length).toBe(6); // (three rows, each either side of the pump house)
    const sim = mission();
    const j = rows.findIndex((r) => r.includes('jjjjj'));
    const start = centre(j + 1, 13);
    sim.player.pos = v3(start.x, -2, start.z);
    run(sim, 1);
    expect(sim.player.pos.x).toBeLessThan(start.x + SLUICE.x * 0.8);
    // Through the pump house, dry: in at its south door, over the grating, out of the north door
    const out = rows.map((_, r) => r).filter((r) => rows[r].includes('Ø--Ø'));
    const c = rows[out[0]].indexOf('-');
    const south = Math.max(...out), north = Math.min(...out);
    const s2 = mission();
    s2.player.pos = v3(centre(south + 1, c).x, MARSH_SURFACE, centre(south + 1, c).z);
    run(s2, 0.2);
    go(s2, south, c);
    go(s2, north - 1, c, 10);
    expect(s2.player.pos.z).toBeLessThan(centre(north, c).z);
    expect(s2.player.pos.y).toBeGreaterThan(PUMP_FLOOR - 0.5); // (on its step, not in the channel)
    expect(MISSION5.enemies.some((e) => e.kind === 'sentry' && e.pos.y > PUMP_TOP)).toBe(true);
    expect(MISSION5.enemies.filter((e) => e.kind === 'mine' && e.pos.x < 3 * cell).length).toBeGreaterThanOrEqual(2);
  });

  it('the peat diggings: the channels wind back and forth; the banks are a double jump up, not one', () => {
    expect(PEAT_TOP - -1).toBeGreaterThan(1.8); // (a jump out of the water is about 1.7)
    expect(PEAT_TOP - -1).toBeLessThan(2.9); // (a double about 3)
    const a = find('ω'), b = find('ρ');
    const n = steps(a, { r: b.r - 2, c: 7 }, [',']);
    expect(n).toBeGreaterThan(60); // (back and forth: much more than the 12 rows straight up)
    // Up a bank with a double jump
    const sim = mission(['springBoots']);
    const bank = rows.findIndex((r, i) => i > a.r - 6 && r.includes('ΠΠΠΠΠΠΠΠΠΠΠΠΠ,,'));
    const under = centre(bank + 1, 5);
    sim.player.pos = v3(under.x, -1, under.z);
    sim.player.yaw = 0; // north, at the bank
    run(sim, 0.3);
    run(sim, DT, { jumpPressed: true, jumpHeld: true, moveZ: 1 });
    run(sim, 0.25, { jumpHeld: true, moveZ: 1 }); // (near the top of it)
    run(sim, DT, { jumpPressed: true, jumpHeld: true, moveZ: 1 });
    for (let t = 0; t < 1.5 && !sim.player.grounded; t += DT) run(sim, DT, { jumpHeld: true, moveZ: 1 });
    expect(sim.player.pos.y).toBeCloseTo(PEAT_TOP, 1); // (on top: it's one cell across, so stop there)
    // One jump isn't enough
    const s1 = mission();
    s1.player.pos = v3(under.x, -1, under.z);
    s1.player.yaw = 0;
    run(s1, 0.3);
    run(s1, DT, { jumpPressed: true, jumpHeld: true, moveZ: 1 });
    run(s1, 1.2, { jumpHeld: true, moveZ: 1 });
    expect(s1.player.pos.y).toBeLessThan(0);
  });

  it("fall in the deep water and you can get out: a double jump off its floor onto the shore (and nobody walks out under the shallows)", () => {
    for (const ch of ['δ', 'O']) {
      const r = find(ch).r;
      const sim = mission(['springBoots']);
      sim.player.pos = v3(5, DEEP_FLOOR, (r - 2 + 0.5) * cell); // (two rows out, in the deep water)
      sim.player.yaw = Math.PI; // south, at the shore
      run(sim, 0.6, { moveZ: 1 });
      expect(sim.player.pos.y).toBeCloseTo(DEEP_FLOOR, 1); // (against it, not under it)
      run(sim, DT, { jumpPressed: true, jumpHeld: true, moveZ: 1 });
      run(sim, 0.5, { jumpHeld: true, moveZ: 1 });
      run(sim, DT, { jumpPressed: true, jumpHeld: true, moveZ: 1 });
      run(sim, 1.5, { jumpHeld: true, moveZ: 1 });
      expect(sim.player.pos.y).toBeCloseTo(-1, 1); // up in the shallows
      expect(sim.player.pos.z).toBeGreaterThan(r * cell - 2);
    }
  });

  it("the ghost boardwalk: keep your eyes on it and it's there all the way; look away on it and you're in the water", () => {
    expect(MISSION5.blocks.filter((k) => k.watched).length).toBeGreaterThan(4);
    const start = find('δ');
    const sim = mission();
    sim.player.pos = v3(centre(start.r - 1, start.c).x, 0.4, centre(start.r - 1, start.c).z); // (up on its first plank)
    sim.player.pitch = -0.35;
    run(sim, 0.2);
    // Up it: the solid end, the ghost planks (round each corner), the solid middle, more, the far end
    const way: [number, number][] = [];
    const on = (r: number, c: number) => '¬°'.includes(ground(r, c));
    // Follow the boardwalk from its south end (a walk along it, cell to cell)
    let r = start.r - 1, c = start.c, prev = '';
    while (on(r, c)) {
      way.push([r, c]);
      const next = [[r - 1, c], [r, c - 1], [r, c + 1]].find(([rr, cc]) => on(rr, cc) && `${rr},${cc}` !== prev)!;
      if (!next) break;
      prev = `${r},${c}`;
      [r, c] = next;
    }
    expect(way.length).toBeGreaterThan(15);
    const ev: ReturnType<Sim['drain']> = [];
    for (const [rr, cc] of way) ev.push(...go(sim, rr, cc));
    expect(sim.player.pos.y).toBeGreaterThan(0.3); // up on the planks all the way
    expect(rows[Math.floor(sim.player.pos.z / cell)][Math.floor(sim.player.pos.x / cell)]).toBe('¬');
    // On a ghost plank, looking back the way you came (away from it): it goes, and in you go
    const g = way.find(([rr, cc]) => ground(rr, cc) === '°' && way.some(([r2, c2]) => r2 === rr + 1 && c2 === cc && ground(r2, c2) === '°'))!;
    const s2 = mission();
    s2.player.pos = v3(centre(g[0], g[1]).x, 0.4, centre(g[0], g[1]).z);
    s2.player.yaw = 0;
    s2.player.pitch = -0.35;
    run(s2, 0.5);
    expect(s2.player.pos.y).toBeGreaterThan(0.3);
    s2.player.pitch = 0.6; // (up into the fog: not at the planks)
    run(s2, 2);
    expect(s2.player.pos.y).toBeLessThan(-1);
  });
});
