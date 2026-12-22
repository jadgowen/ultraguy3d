// Mission 3: the reef's shield cores (salvaged, or taken by FACE's collectors), FACE's shell (panels that
// break and regrow, gaps to shoot the core through, volleys, pulses) and the Aegis Shell.
import { describe, expect, it } from 'vitest';
import { BOSS_TOUGHNESS, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { v3, type Vec3 } from '../src/game/collision';
import { FACE, domePower, livePods, panelAt, panelBuilt, panelWorld } from '../src/game/face';
import { CORE, SHELL, type SimInput, Sim } from '../src/game/sim';
import { DOME_FLOOR, DOME_ROWS, MISSION3, MISSION3_SOURCE, SURFACE } from '../src/levels/mission3';
import { PYLON_CORE } from '../src/game/gridLevel';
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

describe('the level', () => {
  it('has seven power pylons, no collectors, FACE behind a door, and a line for every trigger', () => {
    expect(MISSION3.cores!.length).toBe(7);
    expect(MISSION3.spawners ?? []).toHaveLength(0);
    expect(MISSION3.boss?.kind).toBe('face');
    expect(MISSION3.doors.length).toBeGreaterThan(0);
    expect(MISSION3.water.length).toBeGreaterThan(10);
    for (const t of MISSION3.triggers!) if (t.id !== 'bait') expect(LINES[t.id]).toBeDefined(); // (that one wakes LURE)
    expect(NOTES[MISSION3.notes![0].id]).toBeDefined();
    expect(MISSION3.checkpoints.length).toBe(7);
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
    const c = sim.cores[6]; // the one off the last hall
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
    expect(MISSION3.cores!.filter((k) => k.pos.y < k.base.y)).toHaveLength(1); // the Black's, hanging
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
    expect(sites.filter((s) => s.high).length).toBeGreaterThanOrEqual(FACE.anchors[0]);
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
  const inTunnel = (r: number) => /^[0-7^S]+$/.test(rows[r].slice(6, 9));
  const tunnelRows = rows.map((_, r) => r).filter(inTunnel);

  it('climbs out of the sea to a dry landing over the waterline, then goes down dry to the door', () => {
    expect(tunnelRows.length).toBeGreaterThanOrEqual(6);
    const top = rows.findIndex((row) => row.includes('^S^'));
    const floorAt = (r: number) => MISSION3_SOURCE.terrain[rows[r][6]][0].top;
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
      expect(MISSION3.blocks.some((b) => b.min.z < z && b.max.z > z && b.min.x < 15 && b.max.x > 15 && b.min.y > MISSION3_SOURCE.terrain[rows[r][6]][0].top + 2)).toBe(true);
    }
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
    sim.player.pos = v3(15, -4, 50);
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

describe('FACE rolls', () => {
  function rolling(x: number, z: number) {
    const sim = mission();
    const b = sim.boss!, f = b.face!;
    b.mode = 'idle';
    b.hp = FACE.roll.from;
    b.t = 9;
    f.launchIn = 99;
    sim.player.pos = v3(f.base.x + x, b.pos.y, f.base.z + z);
    return { sim, b, f };
  }

  it('the first chance it gets, once it is hurt: shut tight (nothing gets in), down on the floor, and at you', () => {
    const { sim, b, f } = rolling(0, 8);
    run(sim, FACE.roll.tuck + 0.3);
    expect(b.mode).toBe('roll');
    expect(f.home.y).toBeCloseTo(DOME_FLOOR + FACE.roll.radius);
    expect(f.home.z).toBeGreaterThan(f.base.z + 1);
    expect(damageBoss(b, 3, 'buster', { x: f.home.x, y: f.home.y, z: f.home.z + 2 }, { x: 0, y: 0, z: -1 })).toBe('guarded');
  });

  it('you with a pylon behind you: into it, and it cracks open; then home it goes', () => {
    const { sim, b, f } = rolling(8.2, 5.4);
    let cracked = false;
    for (let t = 0; t < 3 && !cracked; t += DT) {
      if (b.mode === 'roll' && b.t > FACE.roll.tuck) sim.player.pos = v3(f.base.x, b.pos.y + 6, f.base.z + 8); // (clear of it)
      cracked = run(sim, DT).some((e) => e.type === 'faceCue' && e.what === 'crack');
    }
    expect(cracked).toBe(true);
    expect(b.mode).toBe('dazed');
    expect(f.panels.every((p) => p.regrow > 0)).toBe(true);
    run(sim, FACE.roll.open + 2.5);
    expect(Math.hypot(f.home.x - f.base.x, f.home.y - f.base.y, f.home.z - f.base.z)).toBeLessThan(0.1);
  });
});

describe('THE MASK', () => {
  function masked() {
    const sim = mission();
    const b = sim.boss!, f = b.face!;
    b.mode = 'idle';
    f.fortifies = 1;
    b.hp = FACE.mask.at;
    sim.player.pos = v3(f.base.x, b.pos.y, f.base.z);
    run(sim, FACE.mask.form + 0.1);
    return { sim, b, f };
  }

  it('at its last: up the end of the hall, its mouth shut, nothing gets in', () => {
    const { b, f } = masked();
    expect(f.mask).toBe(1);
    expect(b.mode).toBe('press');
    expect(f.home.z).toBeLessThan(f.hall.min.z);
    expect(damageBoss(b, 3, 'buster', { ...f.home, z: f.home.z + 1.7 }, { x: 0, y: 0, z: -1 })).toBe('guarded');
  });

  it('a press: caught by the wall of it, hurt; through the way through, not', () => {
    for (const through of [false, true]) {
      const { sim, b, f } = masked();
      const hp = sim.hp;
      run(sim, 0.05);
      expect(f.press).toBeTruthy();
      expect(f.pillars.some((p) => Math.abs(p.x - f.press!.x) < FACE.mask.gap.half)).toBe(false); // (never behind a pylon)
      if (through) sim.player.pos = v3(f.press!.x, b.pos.y, f.base.z);
      else sim.player.pos = v3(f.press!.x + 5, b.pos.y, f.base.z);
      run(sim, FACE.mask.warn + 1.8);
      expect(sim.hp < hp).toBe(!through);
    }
  });

  it('two of those, and it shouts: its mouth open, and that is where to hit it', () => {
    const { sim, b, f } = masked();
    for (let t = 0; t < 12 && b.mode !== 'shout'; t += DT) run(sim, DT);
    expect(b.mode).toBe('shout');
    run(sim, 0.5);
    b.invuln = 0;
    expect(damageBoss(b, 1, 'buster', { ...f.home, z: f.home.z + 1.7 }, { x: 0, y: 0, z: -1 })).toBe('hit');
  });
});
