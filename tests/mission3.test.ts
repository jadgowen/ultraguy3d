// Mission 3: the reef's shield cores (salvaged, or taken by FACE's collectors), FACE's shell (panels that
// break and regrow, gaps to shoot the core through, volleys, pulses) and the Aegis Shell.
import { describe, expect, it } from 'vitest';
import { createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { v3, type Vec3 } from '../src/game/collision';
import { createEnemy } from '../src/game/enemies';
import { FACE, panelAt, panelWorld } from '../src/game/face';
import { COLLECTORS, SHELL, type SimInput, Sim } from '../src/game/sim';
import { MISSION3 } from '../src/levels/mission3';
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
  it('has five cores, two collector spawners, FACE behind a door, and a line for every trigger', () => {
    expect(MISSION3.cores!.length).toBe(5);
    expect(MISSION3.spawners!.length).toBe(2);
    expect(MISSION3.boss?.kind).toBe('face');
    expect(MISSION3.doors.length).toBeGreaterThan(0);
    expect(MISSION3.water.length).toBeGreaterThan(10);
    for (const t of MISSION3.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION3.notes![0].id]).toBeDefined();
    expect(MISSION3.checkpoints.length).toBe(3);
  });
});

describe('the shield cores', () => {
  it('swimming up to one salvages it, and a death keeps what you got', () => {
    const sim = mission();
    const c = sim.cores[0];
    sim.player.pos = v3(c.pos.x, c.pos.y - 0.9, c.pos.z);
    const ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'coreGot')).toMatchObject({ got: 1, total: 5 });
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
    const c = sim.cores[2];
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
