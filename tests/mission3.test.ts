// Mission 3: the reef's shield cores (salvaged, or taken by FACE's collectors), FACE's shell (panels that
// break and regrow, gaps to shoot the core through, volleys, pulses) and the Aegis Shell.
import { describe, expect, it } from 'vitest';
import { createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { v3, type Vec3 } from '../src/game/collision';
import { createEnemy } from '../src/game/enemies';
import { FACE, panelAt, panelWorld } from '../src/game/face';
import { COLLECTORS, SHELL, type SimInput, Sim } from '../src/game/sim';
import { CURRENT, MISSION3, MISSION3_SOURCE, TOWER_TOP } from '../src/levels/mission3';
import { MISSION3 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: string[] = []) {
  const sim = new Sim(MISSION3, () => 0.5, [], { tools: tools as never });
  for (const e of sim.enemies) e.alive = false; // just the reef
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

/** FACE on its own, awake. */
function face(lost = 0) {
  const b = createBoss(MISSION3.boss!, lost);
  b.mode = 'idle';
  b.t = 0;
  return b;
}

const ctxAt = (feet: Vec3) => ({ feet, chest: { ...feet, y: feet.y + 1.1 }, rng: () => 0.5 });

describe('the reef', () => {
  it('has seven cores, four collector spawners, FACE behind a door, and a line for every trigger', () => {
    expect(MISSION3.cores!.length).toBe(7);
    expect(MISSION3.spawners!.length).toBe(4);
    expect(MISSION3.boss?.kind).toBe('face');
    expect(MISSION3.doors.length).toBeGreaterThan(0);
    expect(MISSION3.water.length).toBeGreaterThan(10);
    for (const t of MISSION3.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION3.notes![0].id]).toBeDefined();
    expect(MISSION3.checkpoints.length).toBe(4);
  });
});

describe('the way through', () => {
  const rows = MISSION3_SOURCE.rows;
  const cell = MISSION3_SOURCE.cell;
  const ground = (r: number, c: number) => {
    const t = MISSION3_SOURCE.things[rows[r][c]];
    return t ? t.on : rows[r][c];
  };
  const find = (ch: string) => {
    for (let r = 0; r < rows.length; r++) {
      const c = rows[r].indexOf(ch);
      if (c >= 0) return { r, c };
    }
    throw new Error(ch);
  };
  const at = (p: { r: number; c: number }, y: number) => v3((p.c + 0.5) * cell, y, (p.r + 0.5) * cell);
  /** On the reef floor, from one cell to another, without going over anything. */
  const walk = (a: { r: number; c: number }, b: { r: number; c: number }, ok: string[]) => {
    const seen = new Set([`${a.r},${a.c}`]);
    const todo = [a];
    while (todo.length) {
      const { r, c } = todo.shift()!;
      if (r === b.r && c === b.c) return true;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${r + dr},${c + dc}`;
        if (rows[r + dr]?.[c + dc] && ok.includes(ground(r + dr, c + dc)) && !seen.has(k)) {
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

  it('the sea wall: the only way past is its breach', () => {
    const u = find('U'), e = find('E');
    expect(walk(u, e, ['r', 'B'])).toBe(true);
    expect(walk(u, e, ['r'])).toBe(false); // (not without climbing the rubble)
  });

  it("the tower: from the reef floor, a jump and a double jump in the water put you on top, by its core", () => {
    const sim = mission(['springBoots']);
    const j = find('j');
    // Stand just east of the tower, facing it
    sim.player.pos = at({ r: j.r, c: j.c + 1 }, -6);
    sim.player.yaw = Math.PI / 2; // west
    run(sim, 0.3);
    run(sim, DT, { jumpPressed: true, jumpHeld: true }); // (a press is one step: held, it'd spend the double jump too)
    run(sim, 0.5, { jumpHeld: true });
    run(sim, DT, { jumpPressed: true, jumpHeld: true });
    run(sim, 0.55, { jumpHeld: true, moveZ: 1 }); // (not too far: it's only 4 m across)
    run(sim, 0.6);
    expect(sim.player.pos.y).toBeCloseTo(TOWER_TOP, 1);
    expect(sim.coresGot).toBeGreaterThanOrEqual(1);
  });

  it('the current carries you west, toward the sinkhole; behind a rock, it does not', () => {
    expect(MISSION3.currents!.length).toBeGreaterThan(5);
    const sim = mission();
    const q = find('q');
    // In the open, a few cells east of the sinkhole
    sim.player.pos = at({ r: q.r, c: q.c + 6 }, -6);
    const x0 = sim.player.pos.x;
    run(sim, 1);
    expect(sim.player.pos.x).toBeLessThan(x0 + CURRENT.x * 0.8);
    // In the lee of a rock: just downstream (west) of one
    const rock = find('x');
    sim.player.pos = at({ r: rock.r, c: rock.c - 1 }, -6);
    const x1 = sim.player.pos.x;
    run(sim, 1);
    expect(Math.abs(sim.player.pos.x - x1)).toBeLessThan(0.2);
    // And it runs into a sinkhole with no bottom
    expect(ground(q.r, q.c - 1)).toBe('~');
  });

  it('the tunnel: through the ridge with a roof over you, and a side passage to the core', () => {
    const x = find('X'), t = find('t');
    expect(walk(x, t, ['r', 'm'])).toBe(true);
    expect(walk(find('J'), find('z'), ['m'])).toBe(true);
    // Its roof: something solid over the tunnel's floor
    const z = at(find('z'), -6);
    expect(MISSION3.blocks.some((b) => z.x > b.min.x && z.x < b.max.x && z.z > b.min.z && z.z < b.max.z && b.min.y > -6 && b.min.y < -2)).toBe(true);
  });

  it('collectors come from this part of the reef, not the far end', () => {
    const sim = mission();
    const w = find('U');
    sim.player.pos = at(w, -6);
    const ev = run(sim, COLLECTORS.first + 0.1);
    const sp = ev.find((e) => e.type === 'spawned') as { at: Vec3 };
    expect(sp).toBeDefined();
    expect(Math.hypot(sp.at.x - sim.player.pos.x, sp.at.z - sim.player.pos.z)).toBeLessThan(COLLECTORS.within);
  });
});

describe('the shield cores', () => {
  it('swimming up to one salvages it, and a death keeps what you got', () => {
    const sim = mission();
    const c = sim.cores[0];
    sim.player.pos = v3(c.pos.x, c.pos.y - 0.9, c.pos.z);
    const ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'coreGot')).toMatchObject({ got: 1, total: 7 });
    expect(sim.coresGot).toBe(1);
    sim.hurt(99, null, true);
    run(sim, 3);
    expect(sim.coresGot).toBe(1);
  });

  it('collectors come from the deep while cores are left', () => {
    const sim = mission();
    const ev = run(sim, COLLECTORS.first + 0.1);
    expect(ev.some((e) => e.type === 'spawned')).toBe(true);
    expect(sim.enemies.filter((e) => e.alive && e.kind === 'collector').length).toBe(1);
  });

  it('a collector that reaches a core takes it, and FACE grows two more panels', () => {
    const sim = mission();
    const before = sim.boss!.face!.panels.length;
    const c = sim.cores.find((k) => Math.abs(k.pos.y - -0.1) < 0.01)!; // the high ledge's (out in the open)
    sim.enemies.push(createEnemy({ kind: 'collector', pos: v3(c.pos.x + 3, c.pos.y, c.pos.z) }));
    const ev = run(sim, 2);
    expect(ev.some((e) => e.type === 'coreLost')).toBe(true);
    expect(c.state).toBe('lost');
    expect(sim.coresLost).toBe(1);
    expect(sim.boss!.face!.panels.length).toBe(before + FACE.perCore);
  });
});

describe('FACE', () => {
  it('panels take two hits to break, and leave a gap that grows back', () => {
    const b = face();
    const f = b.face!;
    const at = { x: f.home.x, y: f.home.y, z: f.home.z + FACE.shell };
    const p = panelAt(f, { x: 0, y: 0, z: 1 })!;
    expect(damageBoss(b, 1, 'buster', at, { x: 0, y: 0, z: -1 })).toBe('panel');
    b.invuln = 0;
    expect(damageBoss(b, 1, 'buster', at, { x: 0, y: 0, z: -1 })).toBe('broke');
    expect(p.regrow).toBeGreaterThan(0);
    expect(b.hp).toBe(28); // the core's untouched
    // Freeze the shell's turn so the gap stays put while it regrows
    for (let t = 0; t < FACE.regrow[0] + 0.1; t += DT) {
      stepBoss(b, DT, ctxAt({ ...f.home, y: f.home.y - FACE.hover, z: f.home.z + 8 }));
      b.mode = 'idle';
      b.t = 0;
    }
    expect(p.regrow).toBe(0);
    expect(p.hp).toBe(FACE.panelHp);
  });

  it('through a gap, a shot lined up with the core hits it; one that only grazes the gap does not', () => {
    const b = face();
    const f = b.face!;
    const at = { x: f.home.x, y: f.home.y, z: f.home.z + FACE.shell };
    panelAt(f, { x: 0, y: 0, z: 1 })!.regrow = 5;
    expect(damageBoss(b, 1, 'buster', at, { x: 0, y: 0, z: -1 })).toBe('hit');
    expect(b.hp).toBe(27);
    b.invuln = 0;
    // Going sideways across the gap: misses the core
    expect(damageBoss(b, 1, 'buster', at, { x: 1, y: 0, z: 0 })).toBe('deflected');
  });

  it('a volley: the panels facing you glow, then fly at you as shards and leave gaps', () => {
    const b = face();
    const f = b.face!;
    const feet = { x: f.home.x, y: f.home.y - FACE.hover, z: f.home.z + 9 };
    b.t = FACE.idleTime[0];
    stepBoss(b, DT, ctxAt(feet));
    expect(b.mode).toBe('volley');
    const primed = f.panels.filter((p) => p.primed);
    expect(primed.length).toBe(FACE.volleyCount[0]);
    // The glowing ones face you
    for (const p of primed) expect(panelWorld(f, p).z).toBeGreaterThan(0.3);
    let shots = 0;
    for (let t = 0; t < FACE.volleyWarn[0] + 0.1; t += DT) shots += stepBoss(b, DT, ctxAt(feet)).shots.length;
    expect(shots).toBe(FACE.volleyCount[0]);
    expect(primed.every((p) => p.regrow > 0)).toBe(true);
  });

  it('a pulse runs out along the floor: it catches feet on the floor', () => {
    const sim = mission();
    const b = sim.boss!;
    const f = b.face!;
    b.mode = 'pulse';
    b.t = 0;
    b.last = 'volley';
    sim.player.pos = v3(f.home.x, b.pos.y, f.home.z + 6);
    const hp = sim.hp;
    const ev = run(sim, 2);
    expect(ev.some((e) => e.type === 'facePulse')).toBe(true);
    expect(sim.hp).toBeLessThan(hp);
  });

  it('each core it salvaged makes its shell bigger', () => {
    expect(face(0).face!.panels.length).toBe(FACE.panels);
    expect(face(3).face!.panels.length).toBe(FACE.panels + 3 * FACE.perCore);
  });

  it('beaten, it gives the Aegis Shell', () => {
    const sim = mission();
    const b = sim.boss!;
    b.mode = 'idle';
    b.hp = 1;
    for (const p of b.face!.panels) p.regrow = 50;
    sim.player.pos = v3(b.face!.home.x, b.pos.y, b.face!.home.z + 8);
    damageBoss(b, 1, 'buster', { ...b.face!.home, z: b.face!.home.z + FACE.shell }, { x: 0, y: 0, z: -1 });
    const ev = run(sim, FACE.dyingTime + 0.5);
    expect(ev.find((e) => e.type === 'toolGot')).toMatchObject({ id: 'aegisShell' });
    expect(sim.tools.has('aegisShell')).toBe(true);
  });
});

describe('the Aegis Shell', () => {
  it('takes hits before your health does', () => {
    const sim = mission(['aegisShell']);
    expect(sim.shell).toBe(SHELL.max);
    const hp = sim.hp;
    sim.hurt(3, null);
    expect(sim.shell).toBe(SHELL.max - 3);
    expect(sim.hp).toBe(hp);
    // A hit bigger than what's left: the rest goes through
    sim.hurt(SHELL.max, null, true);
    expect(sim.shell).toBe(0);
    expect(sim.hp).toBe(hp - 3);
  });

  it('refills after a few seconds without a hit', () => {
    const sim = mission(['aegisShell']);
    sim.hurt(SHELL.max, null);
    run(sim, SHELL.wait - 0.2);
    expect(sim.shell).toBe(0);
    const ev = run(sim, 0.2 + SHELL.max / SHELL.refill + 0.3);
    expect(sim.shell).toBe(SHELL.max);
    expect(ev.some((e) => e.type === 'shellFull')).toBe(true);
  });

  it("isn't there without it", () => {
    const sim = mission();
    expect(sim.shell).toBe(0);
    const hp = sim.hp;
    sim.hurt(3, null);
    expect(sim.hp).toBe(hp - 3);
  });
});
