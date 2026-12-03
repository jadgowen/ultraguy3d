// Mission 5: FOG's marsh. Pip beeping from inside FOG; FOG hidden in its pond (rings on the water, flushed
// out by a shot near it), rising and lunging on its own, and the Scan Visor.
import { describe, expect, it } from 'vitest';
import { damageBoss, tangible } from '../src/game/boss';
import { v3 } from '../src/game/collision';
import { FOG, fogCentre, fogHidden } from '../src/game/fog';
import { type SimInput, Sim } from '../src/game/sim';
import { HUT_TOP, MARSH_SURFACE, MISSION5, MISSION5_SOURCE, POST_TOP } from '../src/levels/mission5';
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

/** Standing in FOG's pond, a few metres from it, past its intro: it's hidden in the mist. */
function fight() {
  const sim = mission();
  const b = sim.boss!;
  sim.player.pos = v3(b.pos.x, -1.2, b.pos.z + 6);
  run(sim, FOG.introTime + 0.1);
  expect(b.mode).toBe('idle');
  return sim;
}

describe('the marsh', () => {
  it('has FOG in its pond, thick fog, and lines for every trigger', () => {
    expect(MISSION5.boss?.kind).toBe('fog');
    expect(MISSION5.boss!.arena.length).toBeGreaterThan(40);
    expect(MISSION5.theme!.fogFar).toBeLessThan(40);
    for (const t of MISSION5.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION5.notes![0].id]).toBeDefined();
    expect(MISSION5.checkpoints.length).toBe(4);
    expect(TOOLS.scanVisor.name).toBe('SCAN VISOR');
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
    const ok = (r: number, c: number) => ['.', ',', '='].includes(ground(r, c));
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
    expect(wade(find('e'), find('c'))).toBe(true); // through them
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
  it('wakes when you wade into its pond, and sinks out of sight after a look at you', () => {
    const sim = mission();
    const b = sim.boss!;
    sim.player.pos = v3(b.pos.x, -1.2, b.pos.z + 6);
    let ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'FOG' });
    ev = run(sim, FOG.introTime);
    expect(ev.some((e) => e.type === 'fogSink')).toBe(true);
    expect(fogHidden(b)).toBe(true);
    expect(b.fog!.shown).toBe(0);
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
    expect(b.hp).toBe(FOG.hp - 3);
    // It sinks back in after a while
    run(sim, FOG.flushed + FOG.sinkTime + 0.1);
    expect(fogHidden(b)).toBe(true);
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
    const ev = run(sim, 0.6, { firePressed: true });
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
    damageBoss(b, 1, 'buster', c); // flushed: now it's fair game
    expect(sim.onTarget(0.2)).toBe(true);
  });

  it('beaten, it gives the Scan Visor (and Pip back)', () => {
    const sim = fight();
    const b = sim.boss!;
    damageBoss(b, 1, 'buster', fogCentre(b));
    b.hp = 1;
    b.invuln = 0;
    damageBoss(b, 1, 'buster', fogCentre(b));
    const ev = run(sim, FOG.dyingTime + 0.5);
    expect(ev.find((e) => e.type === 'toolGot')).toMatchObject({ id: 'scanVisor' });
    expect(ev.some((e) => e.type === 'pipBeep')).toBe(false);
  });
});
