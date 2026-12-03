// Mission 8: BEHIND EVERYTHING. The backface's way through (a tool for each part) and MESH, the
// lieutenants stitched into one, wearing each in turn.
import { describe, expect, it } from 'vitest';
import { damageBoss } from '../src/game/boss';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { clearLine } from '../src/game/line';
import { FORMS, MESH, meshCentre, meshTangible } from '../src/game/meshboss';
import { type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS } from '../src/game/tools';
import { quarterBox } from '../src/game/turn';
import { ARENA, CRACK, GAP_ANCHOR, MISSION8, ROOM, ROOM_SOLUTION, doorway } from '../src/levels/mission8';
import { DIVE_WALL, ECHO_BARS, HIGH, POOL } from '../src/levels/mission8';
import { CHAPTERS } from '../src/levels/index';
import { ACT4_CRAWL, HAULER, MISSION8 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: readonly string[] = ALL_TOOLS) {
  const sim = new Sim(MISSION8, () => 0.5, [], { tools: tools as never });
  for (const e of sim.enemies) e.alive = false;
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

const solidAt = (boxes: readonly Box[], p: Vec3) => boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);

describe('the way through the backface', () => {
  it('the crack: only the Clip Dash gets you through it', () => {
    for (const has of [true, false]) {
      const sim = mission(has ? ALL_TOOLS : ALL_TOOLS.filter((t) => t !== 'clipDash'));
      sim.player.pos = v3(0, 0, 2.5);
      run(sim, 0.3);
      run(sim, 0.08, { jumpPressed: true, jumpHeld: true });
      run(sim, DT, { slidePressed: true, jumpHeld: true });
      run(sim, 0.8, { moveZ: 1 });
      if (has) expect(sim.player.pos.z).toBeLessThan(CRACK.min.z);
      else expect(sim.player.pos.z).toBeGreaterThan(CRACK.max.z);
    }
  });

  it('the canyon: the Ray Line clears the gap from the near side', () => {
    expect(clearLine(v3(0, 9.55, -50), GAP_ANCHOR, MISSION8.blocks)).toBe(true);
    expect(solidAt(MISSION8.blocks, v3(GAP_ANCHOR.x, 7.5, GAP_ANCHOR.z - 1))).toBe(true); // ground under where it lets go
  });

  it("NORMAL's room: its way out starts on the ceiling, and its switch turns it to the far door", () => {
    const sim = mission();
    const room = sim.rooms[0];
    const exit = doorway(ROOM, 'north');
    const mid = v3((exit.min.x + exit.max.x) / 2, (exit.min.y + exit.max.y) / 2, (exit.min.z + exit.max.z) / 2);
    expect(solidAt(room.boxes, mid)).toBe(true);
    let boxes = room.boxes.map((b) => ({ min: { ...b.min }, max: { ...b.max } }));
    for (const t of ROOM_SOLUTION) boxes = boxes.map((b) => quarterBox(b, ROOM.centre, t.axis, t.dir));
    expect(solidAt(boxes, mid)).toBe(false);
    expect(room.switches[0].spec).toMatchObject(ROOM_SOLUTION[0]);
  });

  it("FACE's echo: the wall across the water only leaves a way under it, and the step out is a jump in the water", () => {
    // Over the water, the wall's in the way; under it, there's a gap to go through
    expect(solidAt(MISSION8.blocks, v3(0, HIGH + 1, (DIVE_WALL.min.z + DIVE_WALL.max.z) / 2))).toBe(true);
    expect(solidAt(MISSION8.blocks, v3(0, POOL.min.y + 1, (DIVE_WALL.min.z + DIVE_WALL.max.z) / 2))).toBe(false);
    expect(DIVE_WALL.min.y - POOL.min.y).toBeGreaterThan(2); // room to walk under
    expect(MISSION8.water).toContainEqual(POOL);
    // In the sim: on the pool's floor, walk north under the wall
    const sim = mission(ALL_TOOLS);
    sim.player.pos = v3(0, POOL.min.y, DIVE_WALL.max.z + 3);
    sim.player.yaw = 0;
    run(sim, 1.5, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(DIVE_WALL.min.z - 1);
    // ...and out: up onto the step, and from it up onto the walkway
    sim.player.pos = v3(0, POOL.min.y, POOL.min.z + 7);
    run(sim, 0.3);
    run(sim, DT, { jumpPressed: true, jumpHeld: true });
    run(sim, 0.4, { jumpHeld: true, moveZ: 1 });
    run(sim, 0.6, { moveZ: 1 });
    run(sim, 1.2); // (things fall slowly in water)
    expect(sim.player.pos.y).toBeCloseTo(HIGH - 4, 1);
    for (const top of [HIGH - 1.5, HIGH]) {
      run(sim, DT, { jumpPressed: true, jumpHeld: true });
      run(sim, 0.4, { jumpHeld: true, moveZ: 1 });
      run(sim, 0.3, { moveZ: 1 });
      run(sim, 1.2);
      expect(sim.player.pos.y).toBeCloseTo(top, 1);
    }
    expect(sim.player.pos.z).toBeLessThan(POOL.min.z);
  });

  it("EDGE's echo: barricades across the walkway, and shots bring them down", () => {
    const sim = mission(ALL_TOOLS);
    for (const b of ECHO_BARS) expect(solidAt(sim.solids, v3(0, HIGH + 1, (b.min.z + b.max.z) / 2))).toBe(true);
    sim.player.pos = v3(0, HIGH, ECHO_BARS[0].max.z + 2.5); // (on the walkway: past it, south, is the flooded hall)
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    run(sim, 0.2);
    const ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 30 && !sim.culled.has('echoBar1'); i++) {
      ev.push(...run(sim, DT, { firePressed: true, fireHeld: true }), ...run(sim, 0.3));
    }
    expect(ev.some((e) => e.type === 'chipped')).toBe(true);
    expect(sim.culled.has('echoBar1')).toBe(true);
    expect(sim.culled.has('echoBar2')).toBe(false);
  });

  it('every checkpoint is on solid ground', () => {
    for (const cp of MISSION8.checkpoints) expect(solidAt(MISSION8.blocks, v3(cp.spawn.x, cp.spawn.y - 0.5, cp.spawn.z))).toBe(true);
  });
});

describe('MESH', () => {
  /** Through the workshop's door (it locks), past the intro. */
  function fight() {
    const sim = mission();
    sim.player.pos = v3(0, 8, ARENA.z1 + 2);
    let ev = run(sim, 1.4, { moveZ: 1 });
    ev = [...ev, ...run(sim, 1.2)];
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'MESH' });
    run(sim, MESH.introTime + 0.1);
    return sim;
  }

  it('wears each lieutenant in turn', () => {
    const sim = fight();
    const ev = [];
    for (let i = 0; i < 50; i++) {
      sim.invuln = 10; // standing about: don't die of it (a fresh go starts it over)
      ev.push(...run(sim, 1));
    }
    const forms = ev.filter((e) => e.type === 'meshShift').map((e) => (e as { form: string }).form);
    expect(forms.slice(0, 3)).toEqual(FORMS.slice(1, 4));
  });

  it('can be hurt when solid; flickered out (as CLIP), shots go through', () => {
    const sim = fight();
    const b = sim.boss!;
    expect(damageBoss(b, 2, 'buster', meshCentre(b))).toBe('hit');
    b.mode = 'phase';
    expect(meshTangible(b)).toBe(false);
    expect(damageBoss(b, 2, 'buster', meshCentre(b))).toBe('ignored');
  });

  it("as VERTEX: hops to you, and its landing's shockwave catches you on the ground", () => {
    const sim = fight();
    const b = sim.boss!;
    b.mesh!.form = 'vertex';
    b.mode = 'hop';
    b.t = 0;
    sim.invuln = 0;
    const hp = sim.hp + sim.shell;
    const ev = run(sim, MESH.hopWind[0] + MESH.hopTime + 0.8);
    expect(ev.some((e) => e.type === 'meshLand')).toBe(true);
    expect(sim.hp + sim.shell).toBeLessThan(hp);
  });

  it('as RAY: a pillar between you takes the shot; in the open it finds you', () => {
    for (const covered of [true, false]) {
      const sim = fight();
      const b = sim.boss!;
      b.pos = v3(-6, 8, -146);
      sim.player.pos = covered ? v3(-6, 8, -137) : v3(0, 8, -137);
      b.mesh!.form = 'ray';
      b.mode = 'volley';
      b.t = 0;
      b.mesh!.aim = null;
      b.mesh!.formT = 100;
      sim.invuln = 0;
      const ev = run(sim, MESH.aimTime[0] + 0.05);
      const snipe = ev.find((e) => e.type === 'meshSnipe') as { hit: boolean } | undefined;
      expect(snipe?.hit).toBe(!covered);
    }
  });

  it('as CLIP: its shots go through walls', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mesh!.form = 'clip';
    b.mesh!.formT = 100;
    b.mode = 'burst';
    b.t = 0;
    run(sim, 0.6);
    expect(sim.enemyShots.some((s) => s.look === 'glitch' && s.phase)).toBe(true);
  });

  it('beaten, the mission is won (no tool: the way on is what it guarded)', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'idle';
    b.hp = 1;
    b.invuln = 0;
    damageBoss(b, 1, 'buster', meshCentre(b));
    const ev = run(sim, MESH.dyingTime + 0.5);
    expect(ev.some((e) => e.type === 'stageClear')).toBe(true);
    expect(ev.some((e) => e.type === 'toolGot')).toBe(false);
  });
});

describe('the backface', () => {
  it('has MESH, lines for every trigger and form, a note, Act 4, and a place in the story', () => {
    expect(MISSION8.boss?.kind).toBe('mesh');
    for (const t of MISSION8.triggers!) expect(LINES[t.id]).toBeDefined();
    for (const k of ['start', 'intro', 'half', 'won', ...FORMS]) expect(LINES[k]).toBeDefined();
    expect(NOTES[MISSION8.notes![0].id]).toBeDefined();
    expect(ACT4_CRAWL.at(-1)).toContain('ACT 4');
    expect(CHAPTERS.mission8.level).toBe(MISSION8);
    expect(HAULER.table8 && HAULER.back8 && HAULER.wall8).toBeTruthy();
    expect(MISSION8.theme?.untextured).toBe(true);
    expect(ARENA.x1 - ARENA.x0).toBeGreaterThan(20);
  });
});
