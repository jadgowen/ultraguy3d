// Mission 3: the reef's shield cores (salvaged, or taken by FACE's collectors), FACE's shell (panels that
// break and regrow, gaps to shoot the core through, volleys, pulses) and the Aegis Shell.
import { describe, expect, it } from 'vitest';
import { BOSS_TOUGHNESS, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { v3, type Vec3 } from '../src/game/collision';
import { FACE, domePower, livePods, panelAt, panelBuilt, panelWorld } from '../src/game/face';
import { CORE, SHELL, type SimInput, Sim } from '../src/game/sim';
import { BASIN, COTTAGE, CURRENT, DOME_FLOOR, DOME_ROWS, GROTTO, MISSION3, MISSION3_SOURCE, PIT_FLOOR, SPIKE, STEEPLE, SURFACE, TOWER_TOP, VENT } from '../src/levels/mission3';
import { PYLON_CORE } from '../src/game/gridLevel';
import { currentOn } from '../src/game/level';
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
  it('has seven power pylons, no collectors, FACE behind a door, and a line for every trigger', () => {
    expect(MISSION3.cores!.length).toBe(7);
    expect(MISSION3.spawners ?? []).toHaveLength(0);
    expect(MISSION3.boss?.kind).toBe('face');
    expect(MISSION3.doors.length).toBeGreaterThan(0);
    expect(MISSION3.water.length).toBeGreaterThan(10);
    for (const t of MISSION3.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION3.notes![0].id]).toBeDefined();
    expect(MISSION3.checkpoints.length).toBe(7);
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
    // Up there, by its core (to shoot it)
    expect(sim.cores.some((c) => Math.hypot(c.pos.x - sim.player.pos.x, c.pos.z - sim.player.pos.z) < 4 && Math.abs(c.pos.y - TOWER_TOP) < 2.5)).toBe(true);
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

  it('the deep grotto: down into it, round its chasm, up into the village; a ceiling over all of it', () => {
    const x = find('X'), t = find('t');
    const cave = ['Γ', 'Δ', 'Θ', 'Λ', 'Ξ', 'Π', 'Φ', 'Ψ'];
    expect(walk(x, t, ['r', '<', ...cave])).toBe(true); // (through the village)
    expect(walk(x, t, ['r', '<'])).toBe(false); // (the only way on is down through it)
    // Its steps: none more than a jump (1.5 m) from the next
    const top = (ch: string) => MISSION3_SOURCE.terrain[ch][0].top;
    const order = ['r', 'Γ', 'Δ', 'Θ', 'Λ', 'Ξ', 'Π'];
    for (let i = 1; i < order.length; i++) expect(top(order[i - 1]) - top(order[i])).toBeLessThanOrEqual(1.5 + 1e-9);
    expect(top('Π')).toBe(GROTTO);
    // A ceiling over every cell of it (it's enclosed)
    rows.forEach((row, r) => [...row].forEach((_, c) => {
      if (!cave.includes(ground(r, c))) return;
      const p = at({ r, c }, 0);
      expect(MISSION3.blocks.some((b) => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && b.min.y > top(ground(r, c)) + 2 && b.min.y < 0)).toBe(true);
    }));
    // Its pylon hangs in the low cave, from its ceiling, reachable from the cavern floor
    expect(walk(find('J'), find('z'), ['Π', 'Φ', 'Ψ'])).toBe(true);
  });

  it('sealed: nothing gets over its walls, every floor is over the kill line, and no pit is without spikes', () => {
    // Walls: up far over the water (unseen past their tops)
    rows.forEach((row, r) => [...row].forEach((wall, c) => {
      if (wall !== '#' && wall !== '!') return;
      const p = at({ r, c }, 0);
      expect(Math.max(...MISSION3.blocks.filter((b) => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z).map((b) => b.max.y))).toBeGreaterThanOrEqual(30);
    }));
    // Every cell's lowest floor: over the kill line; every pit's floor: spikes on it
    const spikes = MISSION3.spikes!;
    let pits = 0;
    rows.forEach((row, r) => [...row].forEach((_cell, c) => {
      const p = at({ r, c }, 0);
      const under = MISSION3.blocks.filter((b) => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z);
      expect(under.length).toBeGreaterThan(0);
      const low = Math.min(...under.map((b) => b.max.y));
      expect(low).toBeGreaterThan(MISSION3.killY + 2);
      if (['~', '@', 'Σ'].includes(ground(r, c))) {
        pits++;
        expect(spikes.some((k) => p.x > k.min.x && p.x < k.max.x && p.z > k.min.z && p.z < k.max.z && Math.abs(k.min.y - low) < 0.01)).toBe(true);
      }
    }));
    expect(pits).toBeGreaterThan(100);
    // Under the vents too
    const vent = find('@');
    const v = at(vent, 0);
    expect(spikes.some((k) => v.x > k.min.x && v.x < k.max.x && v.z > k.min.z && v.z < k.max.z)).toBe(true);
  });
});

describe('the power pylons', () => {
  it('touching one does nothing: they are not picked up', () => {
    const sim = mission();
    const c = sim.cores[0];
    sim.player.pos = v3(c.pos.x, c.pos.y - 0.9, c.pos.z);
    run(sim, 0.3);
    expect(c.state).toBe('here');
  });

  it(`shooting one ${CORE.hp} times breaks it (FACE can't have it), and a death keeps it broken`, () => {
    const sim = mission();
    const c = sim.cores.find((k) => Math.abs(k.base.y - -1) < 0.01)!; // the high ledge's (out in the open)
    // Stand off it, level with it, and fire at it
    sim.player.pos = v3(c.pos.x, c.pos.y - 1.5, c.pos.z + 5);
    sim.player.yaw = Math.PI; // facing -z
    const all: { type: string }[] = [];
    for (let i = 0; i < CORE.hp + 3 && c.state === 'here'; i++) {
      sim.player.pos = v3(c.pos.x, c.pos.y - 1.5, c.pos.z + 5);
      sim.player.vel = v3();
      const look = { x: c.pos.x - sim.player.pos.x, z: c.pos.z - sim.player.pos.z };
      sim.player.yaw = Math.atan2(-look.x, -look.z);
      all.push(...run(sim, DT, { firePressed: true, fireHeld: true }), ...run(sim, 0.4));
    }
    expect(all.filter((e) => e.type === 'coreHit').length).toBeGreaterThanOrEqual(1);
    expect(all.find((e) => e.type === 'coreBroken')).toMatchObject({ broken: 1, total: 7 });
    expect(c.state).toBe('broken');
    expect(sim.coresBroken).toBe(1);
    sim.hurt(99, null, true);
    run(sim, 3);
    expect(sim.coresBroken).toBe(1);
  });

  it('they are optional: the way to FACE is open with every core still there', () => {
    const sim = mission();
    expect(sim.cores.every((c) => c.state === 'here')).toBe(true);
    // Nothing locks on the cores (no door or trigger needs them)
    expect(MISSION3.doors?.some((d) => JSON.stringify(d).includes('core')) ?? false).toBe(false);
  });

  it('nothing comes to take them: no collectors, however long you wait', () => {
    const sim = mission();
    run(sim, 20);
    expect(sim.enemies.some((e) => e.kind === 'collector')).toBe(false);
    expect(sim.cores.every((c) => c.state === 'here')).toBe(true);
  });

  it('each one standing feeds FACE two panels; bring one down and its shell is two thinner', () => {
    const sim = mission();
    expect(sim.boss!.face!.panels.length).toBe(FACE.panels + FACE.perCore * 7);
    const c = sim.cores[0];
    for (let i = 0; i < CORE.hp; i++) (sim as unknown as { hitCore: (c: unknown, d: number, at: unknown) => void }).hitCore(c, 1, c.pos);
    expect(c.state).toBe('broken');
    expect(sim.boss!.face!.panels.length).toBe(FACE.panels + FACE.perCore * 6);
  });

  it('fixed to a surface: a solid column at its base, its crystal up off it (or down, hanging)', () => {
    for (const k of MISSION3.cores!) {
      const up = Math.sign(k.pos.y - k.base.y);
      expect(Math.abs(k.pos.y - k.base.y)).toBeCloseTo(PYLON_CORE.crystal, 5);
      const col = MISSION3.blocks.find((b) => b.unseen && k.base.x > b.min.x && k.base.x < b.max.x && k.base.z > b.min.z && k.base.z < b.max.z && Math.abs((up > 0 ? b.min.y : b.max.y) - k.base.y) < 0.01);
      expect(col).toBeTruthy();
    }
    expect(MISSION3.cores!.filter((k) => k.pos.y < k.base.y)).toHaveLength(1); // the grotto's, hanging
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
    expect(b.hp).toBeCloseTo(28 - BOSS_TOUGHNESS);
    b.invuln = 0;
    // Going sideways across the gap: misses the core
    expect(damageBoss(b, 1, 'buster', at, { x: 1, y: 0, z: 0 })).toBe('deflected');
  });

  it('a volley: the panels facing you glow, then fly at you as shards and leave gaps', () => {
    const b = face();
    const f = b.face!;
    const feet = { x: f.home.x, y: f.home.y - FACE.hover, z: f.home.z + 9 };
    b.t = FACE.idleTime[0];
    stepBoss(b, DT, { ...ctxAt(feet), rng: () => 0 });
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
    b.hp = 0.1;
    for (const p of b.face!.panels) p.regrow = 50;
    sim.player.pos = v3(b.face!.home.x, b.pos.y, b.face!.home.z + 8);
    damageBoss(b, 1, 'buster', { ...b.face!.home, z: b.face!.home.z + FACE.shell }, { x: 0, y: 0, z: -1 });
    const ev = run(sim, FACE.dyingTime + 0.5);
    expect(ev.find((e) => e.type === 'toolGot')).toMatchObject({ id: 'aegisShell' });
    expect(sim.tools.has('aegisShell')).toBe(true);
  });
});

describe("FACE's dome", () => {
  it('is pumped dry: no water in the hall, the doorway still holds the sea back', () => {
    const C = MISSION3_SOURCE.cell;
    const hall = { min: C, max: (MISSION3_SOURCE.rows[0].length - 1) * C, zMax: (DOME_ROWS - 1) * C };
    const wet = MISSION3.water.filter((w) => w.max.z <= hall.zMax && w.min.z >= 0 && w.max.y > DOME_FLOOR);
    expect(wet.length).toBe(0);
    expect(MISSION3.boss!.pos.y).toBeCloseTo(DOME_FLOOR);
  });

  it('has somewhere for its pods on every wall, high and low, and on the pylons', () => {
    const sites = MISSION3.boss!.sites!;
    expect(sites.length).toBeGreaterThan(30);
    expect(sites.filter((s) => s.high).length).toBeGreaterThanOrEqual(FACE.anchors[1]);
    const C = MISSION3_SOURCE.cell;
    for (const s of sites) {
      // Each faces out into the hall: a step out from it is open floor, not wall or pylon
      const out = MISSION3_SOURCE.rows[Math.floor((s.pos.z + s.normal.z) / C)][Math.floor((s.pos.x + s.normal.x) / C)];
      expect('#Y').not.toContain(out);
    }
    // Some on the pylons
    expect(sites.some((s) => MISSION3_SOURCE.rows[Math.floor((s.pos.z - s.normal.z) / C)][Math.floor((s.pos.x - s.normal.x) / C)] === 'Y')).toBe(true);
  });
});

describe('the tunnel into the dome', () => {
  const C = MISSION3_SOURCE.cell;
  const rows = MISSION3_SOURCE.rows;
  const inTunnel = (r: number) => /^[0-7^]+$/.test(rows[r].slice(6, 9));
  const tunnelRows = rows.map((_, r) => r).filter(inTunnel);

  it('climbs out of the sea to a dry landing over the waterline, then goes down dry to the door', () => {
    expect(tunnelRows.length).toBeGreaterThanOrEqual(6);
    const top = rows.findIndex((row) => row.includes('^^^'));
    const floorAt = (r: number) => MISSION3_SOURCE.terrain[rows[r][7]][0].top;
    expect(floorAt(top)).toBeGreaterThan(SURFACE);
    // No step more than a hop
    for (let r = tunnelRows[0]; r < tunnelRows[tunnelRows.length - 1]; r++) expect(Math.abs(floorAt(r + 1) - floorAt(r))).toBeLessThanOrEqual(1.8);
    // Water only on the sea's side of the landing; none on the door's
    const wetRow = (r: number) => MISSION3.water.some((w) => w.min.z < (r + 0.5) * C && w.max.z > (r + 0.5) * C && w.min.x < 15 && w.max.x > 15 && w.max.y > floorAt(r));
    for (const r of tunnelRows) expect(wetRow(r)).toBe(r > top);
  });

  it('has a roof over it', () => {
    for (const r of tunnelRows) {
      const z = (r + 0.5) * C;
      expect(MISSION3.blocks.some((b) => b.min.z < z && b.max.z > z && b.min.x < 15 && b.max.x > 15 && b.min.y > MISSION3_SOURCE.terrain[rows[r][7]][0].top + 2)).toBe(true);
    }
  });
});

describe('the pits', () => {
  it('the trench and the sinkhole have spikes at the bottom, and they hurt like a fall', () => {
    expect(MISSION3.spikes!.length).toBeGreaterThan(5);
    const sim = mission();
    const k = MISSION3.spikes![0];
    sim.player.pos = v3((k.min.x + k.max.x) / 2, -4, (k.min.z + k.max.z) / 2);
    const hp = sim.hp;
    const ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'spiked')).toBe(true);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.hp).toBeLessThan(hp);
    expect(sim.player.pos.y).toBeGreaterThan(PIT_FLOOR + 3); // back at the checkpoint
  });
});

describe("FACE's pods", () => {
  /** A fight with FACE awake, you on the floor in front of it. */
  function fight() {
    const sim = mission();
    const b = sim.boss!;
    b.mode = 'idle';
    b.t = 0;
    const f = b.face!;
    sim.player.pos = v3(f.home.x, b.pos.y, f.home.z + 8);
    sim.player.yaw = 0;
    return { sim, b, f };
  }

  it('it launches pods that latch onto the walls and fire at you', () => {
    const { sim, b, f } = fight();
    b.mode = 'deploy';
    b.t = 0;
    const ev = run(sim, FACE.pods.launchWarn + FACE.pods.fly + 0.2);
    expect(ev.filter((e) => e.type === 'podLaunch').length).toBe(FACE.pods.perLaunch[0]);
    expect(ev.filter((e) => e.type === 'podLatched').length).toBe(FACE.pods.perLaunch[0]);
    for (const pod of livePods(f)) expect(f.sites[pod.site].pos).toEqual(pod.pos);
    const later = run(sim, FACE.pods.warm + FACE.pods.fireEvery[0] + FACE.pods.telegraph + 0.3);
    expect(later.some((e) => e.type === 'podAim')).toBe(true);
  });

  it('one shot pops a pod', () => {
    const { sim, f } = fight();
    f.pods.push({ pos: { ...f.sites[0].pos }, from: { ...f.home }, site: 0, state: 'live', t: 0, timer: 9, telegraph: 0, anchor: false, alive: true });
    const n = sim.enemies.length;
    const i = n + 1 + (sim.range?.targets.length ?? 0) + 0; // after the boss and any switches/targets
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (sim as any).hitTarget(i, 1, 'buster', f.pods[0].pos);
    expect(livePods(f).length).toBe(0);
    expect(sim.drain().find((e) => e.type === 'podPopped')).toMatchObject({ anchor: false, left: 0 });
  });

  it('every pod still up makes its gaps grow back faster', () => {
    const slow = face(), fast = face();
    const feet = { ...slow.face!.home, y: slow.pos.y, z: slow.face!.home.z + 8 };
    for (const b of [slow, fast]) b.face!.panels[0].regrow = 4;
    for (let k = 0; k < 3; k++) fast.face!.pods.push({ pos: { ...fast.face!.sites[k].pos }, from: { ...fast.face!.home }, site: k, state: 'live', t: 0, timer: 99, telegraph: 0, anchor: false, alive: true });
    for (let t = 0; t < 1; t += DT) {
      for (const b of [slow, fast]) {
        stepBoss(b, DT, ctxAt(feet));
        b.mode = 'idle';
        b.t = 0;
      }
    }
    expect(fast.face!.panels[0].regrow).toBeLessThan(slow.face!.panels[0].regrow - 0.8);
  });
});

describe('FACE fortifies', () => {
  it('at half health its shell locks solid and it anchors itself; shoot the anchors down and it bursts open', () => {
    const sim = mission();
    const b = sim.boss!;
    const f = b.face!;
    b.mode = 'idle';
    b.hp = FACE.fortifyAt[0];
    sim.player.pos = v3(f.home.x, b.pos.y, f.home.z + 8);
    const ev = run(sim, 0.1);
    expect(ev.some((e) => e.type === 'faceFortify')).toBe(true);
    expect(f.fortified).toBe(true);
    expect(f.pods.filter((p) => p.anchor).length).toBe(FACE.anchors[0]);
    for (const p of f.pods) expect(f.sites[p.site].high).toBe(true);
    // Nothing breaks a panel
    b.invuln = 0;
    expect(damageBoss(b, 3, 'buster', { x: f.home.x, y: f.home.y, z: f.home.z + FACE.shell }, { x: 0, y: 0, z: -1 })).toBe('guarded');
    expect(f.panels.every((p) => p.regrow === 0)).toBe(true);
    run(sim, FACE.pods.fly + 0.2);
    // Pop every anchor
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const p of [...f.pods]) (sim as any).hitPod(p);
    const burst = run(sim, 0.3);
    expect(burst.some((e) => e.type === 'faceBurst')).toBe(true);
    expect(f.fortified).toBe(false);
    expect(b.mode).toBe('dazed');
    // Open all round: a shot from anywhere reaches the core
    b.invuln = 0;
    const hp = b.hp;
    expect(damageBoss(b, 1, 'buster', { x: f.home.x + FACE.shell, y: f.home.y - FACE.sag, z: f.home.z }, { x: -1, y: 0, z: 0 })).toBe('hit');
    expect(b.hp).toBeCloseTo(hp - BOSS_TOUGHNESS);
    // ...and only once a mark
    run(sim, FACE.exposedTime + 0.5);
    expect(f.fortifies).toBe(1);
    expect(f.fortified).toBe(false);
  });
});

describe("FACE's scan", () => {
  function scanning() {
    const sim = mission();
    const b = sim.boss!;
    const f = b.face!;
    b.mode = 'scan';
    b.t = 0;
    f.scan = { angle: Math.PI / 2 - 1.2, dir: 1, gone: 0, beams: 1 }; // coming round to +z
    return { sim, b, f };
  }

  it('a beam sweeps the floor and catches you on it', () => {
    const { sim, b, f } = scanning();
    sim.player.pos = v3(f.home.x, b.pos.y, f.home.z + 6);
    const hp = sim.hp;
    const ev = run(sim, FACE.scanWarn + 1.2);
    expect(ev.some((e) => e.type === 'faceScanHit')).toBe(true);
    expect(sim.hp).toBeLessThan(hp);
  });

  it('a pylon between you and FACE shelters you', () => {
    const { sim, b, f } = scanning();
    // Behind the nearest pylon, from FACE
    const C = MISSION3_SOURCE.cell;
    const rows = MISSION3_SOURCE.rows;
    const r = rows.findIndex((row) => row.includes('Y')), c = rows[r].indexOf('Y');
    const py = { x: (c + 0.5) * C, z: (r + 0.5) * C };
    const dx = py.x - f.home.x, dz = py.z - f.home.z, l = Math.hypot(dx, dz);
    sim.player.pos = v3(py.x + (dx / l) * 2.2, b.pos.y, py.z + (dz / l) * 2.2);
    f.scan = { angle: Math.atan2(dz, dx) - 1.2, dir: 1, gone: 0, beams: 1 };
    const ev = run(sim, FACE.scanWarn + 1.2);
    expect(ev.some((e) => e.type === 'faceScanHit')).toBe(false);
  });
});

describe("FACE's cinematic", () => {
  /** Walk in from the sea: up the tunnel's steps (a hop at each), over the landing, down to the door, till it locks behind you. */
  function walkIn(sim: Sim) {
    const r = MISSION3_SOURCE.rows.findIndex((row) => row.includes('yyy'));
    sim.player.pos = v3(15, -6, (r + 0.5) * MISSION3_SOURCE.cell);
    sim.player.yaw = 0;
    const ev: ReturnType<Sim['drain']> = [];
    for (let i = 0; i < 120 * 14 && !ev.some((e) => e.type === 'bossIntro'); i++) {
      const hop = i % 60 === 0;
      sim.step({ ...idle, moveZ: 1, jumpPressed: hop, jumpHeld: i % 60 < 30 }, DT);
      ev.push(...sim.drain());
    }
    return ev;
  }

  it('the first time in: the hall powers up, its shell builds round it, it seals, then the fight', () => {
    const sim = mission();
    expect(walkIn(sim).some((e) => e.type === 'bossIntro')).toBe(true);
    const b = sim.boss!;
    const f = b.face!;
    expect(sim.cinema).toBe(true);
    expect(domePower(b)).toBe(0);
    expect(panelBuilt(f, b.t, 0, f.panels.length)).toBe(0);
    // You stand and watch: no walking off (once you've stopped), nothing hurts you
    run(sim, 0.6, { moveZ: 1 });
    const at = { ...sim.player.pos };
    const hp = sim.hp;
    run(sim, FACE.cine.powerTo - 0.5, { moveZ: 1 });
    expect(sim.player.pos.z).toBeCloseTo(at.z, 0);
    expect(domePower(b)).toBe(1);
    run(sim, FACE.cine.sealAt - FACE.cine.powerTo);
    expect(f.panels.every((_, i) => panelBuilt(f, b.t, i, f.panels.length) === 1)).toBe(true);
    expect(sim.cinema).toBe(true);
    run(sim, FACE.cine.end - FACE.cine.sealAt + 0.1);
    expect(sim.cinema).toBe(false);
    expect(b.mode).not.toBe('intro');
    expect(b.introFill).toBe(1);
    expect(sim.hp).toBe(hp);
  });

  it('tried again: no cinematic', () => {
    const sim = mission();
    walkIn(sim);
    run(sim, FACE.cine.end + 0.2);
    sim.shell = 0;
    sim.hp = 1;
    sim.invuln = 0;
    sim.hurt(50, null, true);
    run(sim, 4);
    const ev = walkIn(sim);
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(false);
    run(sim, FACE.introTime + 0.3);
    expect(sim.boss!.mode).not.toBe('intro');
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

describe('the longer way', () => {
  const rows = MISSION3_SOURCE.rows;
  const cell = MISSION3_SOURCE.cell;
  const ground = (r: number, c: number) => MISSION3_SOURCE.things[rows[r][c]]?.on ?? rows[r][c];
  const find = (ch: string) => {
    for (let r = 0; r < rows.length; r++) {
      const c = rows[r].indexOf(ch);
      if (c >= 0) return { r, c };
    }
    throw new Error(ch);
  };
  const centre = (r: number, c: number) => ({ x: (c + 0.5) * cell, z: (r + 0.5) * cell });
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
  /** Head for a spot (on the level), jumping first if asked; what happened on the way. */
  const go = (sim: Sim, r: number, c: number, jump = false, max = 6) => {
    const to = centre(r, c);
    const ev: ReturnType<Sim['drain']> = [];
    if (jump) ev.push(...run(sim, DT, { jumpPressed: true, jumpHeld: true }));
    for (let t = 0; t < max; t += DT) {
      const p = sim.player.pos;
      const dx = to.x - p.x, dz = to.z - p.z;
      if (Math.hypot(dx, dz) < 0.5) break;
      sim.player.yaw = Math.atan2(-dx, -dz);
      ev.push(...run(sim, DT, { moveZ: 1, jumpHeld: jump }));
    }
    return ev;
  };
  const hurt = (ev: { type: string }[]) => ev.some((e) => e.type === 'spiked' || e.type === 'pit' || e.type === 'died');

  it('is longer: about 245 m of it, seven checkpoints, a line for each new stretch', () => {
    expect(rows.length * cell).toBeGreaterThanOrEqual(240);
    for (const id of ['harbour', 'vents', 'village']) {
      expect(LINES[id]?.length).toBeGreaterThan(0);
      expect(MISSION3.triggers!.some((t) => t.id === id)).toBe(true);
    }
    expect(MISSION3.checkpoints.length).toBe(7);
  });

  it('the harbour: a basin too deep to jump out of in one, mines over it, a pier across (a gap in it), guns on the quay', () => {
    expect(-6 - BASIN).toBeGreaterThan(3.4);
    expect(-6 - BASIN).toBeLessThan(6);
    const mines = MISSION3.enemies.filter((e) => e.kind === 'mine');
    expect(mines.length).toBeGreaterThanOrEqual(4);
    const a = find('α'), u = find('U');
    // The pier, on its own, doesn't go all the way (there's a gap to jump), but the quay does
    expect(walk({ r: a.r - 1, c: 4 }, { r: u.r + 1, c: 4 }, [';'])).toBe(false);
    expect(walk(a, u, [',', 'r'])).toBe(true);
    // On the pier: across, jumping its gap, dry of the basin
    const sim = mission(['springBoots']);
    const start = { r: a.r - 1, c: 4 };
    sim.player.pos = v3(centre(start.r, start.c).x, -6, centre(start.r, start.c).z);
    run(sim, 0.4);
    const ev: ReturnType<Sim['drain']> = [];
    // Up it, over its gap, round the boat (it jogs east and back), off onto the far quay
    const r = start.r;
    const way: [number, number, boolean?][] = [[r - 1, 4], [r - 3, 4, true], [r - 4, 4], [r - 5, 4], [r - 5, 6], [r - 6, 6], [r - 7, 6], [r - 8, 6], [r - 8, 4], [r - 9, 4], [r - 10, 4], [r - 11, 4]];
    expect(rows[r - 2][4]).toBe('%'); // the gap
    for (const [rr, cc, j] of way) {
      if (!j) expect(rows[rr][cc]).toBe(rr === r - 11 ? ',' : ';');
      ev.push(...go(sim, rr, cc, j));
    }
    expect(hurt(ev)).toBe(false);
    expect(sim.player.pos.y).toBeGreaterThan(-6.5); // never in the basin
    expect(rows[Math.floor(sim.player.pos.z / cell)][4]).toBe(',');
    // The guns: on the quay
    expect(MISSION3.enemies.filter((e) => e.kind === 'sentry' && ground(Math.floor(e.pos.z / cell), Math.floor(e.pos.x / cell)) === ',').length).toBe(2);
  });

  it('a vent lifts you to the surface while it is on, and lets you sink while it is off', () => {
    const vent = MISSION3.currents!.find((c) => c.push.y > 0)!;
    expect(vent.pulse!.on).toBeLessThan(vent.pulse!.every);
    const sim = mission();
    const x = (vent.box.min.x + vent.box.max.x) / 2, z = (vent.box.min.z + vent.box.max.z) / 2;
    sim.player.pos = v3(x, PIT_FLOOR + SPIKE + 3, z); // (over its spikes)
    // Wait for it to come on
    while (!currentOn(vent, sim.time)) run(sim, DT);
    run(sim, 1.8);
    expect(sim.player.pos.y).toBeGreaterThan(-4);
    // Then off: down you go
    while (currentOn(vent, sim.time)) run(sim, DT);
    const top = sim.player.pos.y;
    run(sim, (VENT.every - VENT.on) * 0.9);
    expect(sim.player.pos.y).toBeLessThan(top - 3);
  });

  it('the chasm: no walking across it; off a vent, the spikes', () => {
    const i = find('ι'), k = find('κ'), cp = find('C');
    expect(walk(k, cp, ['r', '"'])).toBe(false);
    expect(walk(k, cp, ['r', '"', '@'])).toBe(true);
    // Over a spike cell, nothing holds you up
    const sim = mission();
    const r = i.r - 4, c = rows[r].indexOf('~');
    sim.player.pos = v3(centre(r, c).x, -2, centre(r, c).z);
    expect(run(sim, 4).some((e) => e.type === 'spiked')).toBe(true);
  });

  it('a bot riding the vents (west side) gets across the chasm without touching the spikes', () => {
    const sim = mission(['springBoots']);
    const k = find('κ');
    sim.player.pos = v3(centre(k.r, 4).x, -6, centre(k.r, 4).z);
    run(sim, 0.3);
    const v = find('ι').r - 13; // the chasm's first row (its north rim's just above)
    // Up the west side: vents, the ledges, vents, across one spike cell, up to the rim
    const way: [number, number][] = [[v + 11, 4], [v + 10, 4], [v + 9, 4], [v + 9, 2], [v + 8, 2], [v + 7, 2], [v + 6, 2], [v + 5, 2], [v + 4, 2], [v + 3, 2], [v + 3, 3], [v + 3, 5], [v + 2, 5], [v + 1, 5], [v, 5]];
    for (const [r, c] of way) expect(rows[r][c]).not.toBe('~');
    const ev: ReturnType<Sim['drain']> = [];
    for (const [r, c] of way) {
      // Wait at a vent for it to carry you up before going on (like you would)
      ev.push(...go(sim, r, c));
      for (let t = 0; t < VENT.every && rows[r][c] === '@' && sim.player.pos.y < -3; t += DT) ev.push(...run(sim, DT));
    }
    expect(hurt(ev)).toBe(false);
    expect(Math.floor(sim.player.pos.z / cell)).toBe(v);
    expect(sim.player.pos.y).toBeGreaterThan(-6.5);
  });

  it('the village: cottage walls more than a jump high (not a double), lanes through, a gun up the church tower', () => {
    expect(COTTAGE - -6).toBeGreaterThan(3.4);
    expect(COTTAGE - -6).toBeLessThan(6.5);
    expect(walk(find('π'), find('t'), ['<', 'r'])).toBe(true);
    const tower = MISSION3.enemies.find((e) => e.kind === 'sentry' && e.pos.y > SURFACE)!;
    expect(tower).toBeDefined();
    expect(tower.pos.y).toBeGreaterThan(STEEPLE - 0.1);
    expect(tower.pos.y).toBeLessThan(STEEPLE + 1);
    expect(MISSION3.enemies.filter((e) => e.kind === 'hopper' || e.kind === 'splitter' || e.kind === 'burrower').length).toBeGreaterThan(6);
    // The pickups in the lofts are up in them
    const lofts = MISSION3.pickups.filter((k) => ground(Math.floor(k.pos.z / cell), Math.floor(k.pos.x / cell)) === '{');
    expect(lofts.length).toBe(3);
    for (const k of lofts) expect(k.pos.y).toBeGreaterThan(-3);
  });

  it('round it, a rocky coast instead of open sea', () => {
    expect(MISSION3.scenery!.coast!.shore).toBe(rows.findIndex((r) => r.includes('/')) * cell);
  });
});

describe('the deep grotto, climbed', () => {
  const rows = MISSION3_SOURCE.rows, C = MISSION3_SOURCE.cell;
  const centreOf = (r: number, c: number) => ({ x: (c + 0.5) * C, z: (r + 0.5) * C });
  /** Walk (and jump, every so often) to each cell in turn; returns how far it got. */
  function climb(sim: Sim, path: [number, number][]): number {
    for (const [k, [r, c]] of path.entries()) {
      const to = centreOf(r, c);
      let ok = false;
      for (let t = 0; t < 4 && !ok; t += DT) {
        const p = sim.player.pos;
        sim.player.yaw = Math.atan2(-(to.x - p.x), -(to.z - p.z));
        const jump = sim.player.grounded && Math.floor(t / DT) % 30 === 0;
        sim.step({ ...idle, moveZ: 1, jumpPressed: jump, jumpHeld: true }, DT);
        sim.drain();
        ok = Math.hypot(p.x - to.x, p.z - to.z) < 0.7;
      }
      if (!ok) return k;
    }
    return path.length;
  }

  it('from the cavern floor, a step at a time, up and out into the village', () => {
    const sim = mission();
    const top = rows.findIndex((row) => row.includes('ΓΓ#######'));
    const start = top + 5; // (the cavern's top row)
    sim.player.pos = v3(centreOf(start, 3).x, GROTTO + 0.1, centreOf(start, 3).z);
    const path: [number, number][] = [[start - 1, 3], [start - 2, 4], [start - 3, 4], [start - 3, 5], [start - 4, 5], [start - 4, 6], [start - 5, 6], [start - 5, 7], [start - 6, 7], [start - 7, 7]];
    const got = climb(sim, path);
    expect(got).toBe(path.length);
    expect(sim.player.pos.y).toBeGreaterThan(-6.5);
  });

  it('and down into it from the deep reef', () => {
    const sim = mission();
    const bottom = rows.findIndex((row) => row === '#########ΓΓ####');
    sim.player.pos = v3(centreOf(bottom + 1, 9).x, -5.9, centreOf(bottom + 1, 9).z);
    const path: [number, number][] = [[bottom, 9], [bottom - 1, 9], [bottom - 2, 9], [bottom - 3, 9], [bottom - 4, 9], [bottom - 5, 9]];
    expect(climb(sim, path)).toBe(path.length);
    run(sim, 3); // (sinking: the water slows it)
    expect(sim.player.pos.y).toBeLessThan(GROTTO + 0.5);
  });
});
