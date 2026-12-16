// Mission 8: BEHIND EVERYTHING. The backface's way through (a tool for each part) and MESH, the
// lieutenants stitched into one, wearing each in turn.
import { describe, expect, it } from 'vitest';
import { damageBoss } from '../src/game/boss';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { clearLine } from '../src/game/line';
import type { BossMode } from '../src/game/boss';
import { FORMS, MESH, type MeshForm, type MeshShape, meshCentre, meshShard, meshTangible } from '../src/game/meshboss';
import { type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS } from '../src/game/tools';
import { ARENA, CASES, CRACK, ECHO_PADS, GALLERY, GAP_ANCHOR, HALL, MISSION8, PILLARS, ROOM, TROPHIES, doorway } from '../src/levels/mission8';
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

  it("NORMAL's room: a wall across it too tall to jump; its two pads take you round it, and leave the room as it was", () => {
    const sim = mission();
    const room = sim.rooms[0];
    const c = ROOM.centre, floor = c.y - ROOM.half;
    // The wall across: from the floor to 7 m up (too tall to jump), wall to wall
    expect(solidAt(room.boxes, v3(c.x, floor + 6.5, c.z))).toBe(true);
    expect(solidAt(room.boxes, v3(c.x - 4.8, floor + 1, c.z))).toBe(true);
    expect(room.pads.map((p) => p.spec)).toEqual(ECHO_PADS);
    // Walk into each in turn: the first's on the east wall, the second on the floor beyond the wall across
    for (const k of room.pads) {
      const m = v3((k.box.min.x + k.box.max.x) / 2, floor, (k.box.min.z + k.box.max.z) / 2);
      sim.player.pos = v3(m.x + k.normal.x * 0.6, floor, m.z + k.normal.z * 0.6);
      sim.player.yaw = Math.atan2(k.normal.x, k.normal.z);
      run(sim, 0.2);
      expect(run(sim, 1, { moveZ: 1 }).some((e) => e.type === 'turnEnd')).toBe(true);
    }
    expect(room.turns.length).toBe(2);
    // Back as it was, and you're past the wall, by the door out
    const exit = doorway(ROOM, 'north');
    expect(solidAt(room.boxes, v3(0, exit.min.y + 1, (exit.min.z + exit.max.z) / 2))).toBe(false);
    expect(sim.player.pos.z).toBeLessThan(c.z - 0.5);
    expect(sim.player.pos.y).toBeCloseTo(floor, 1);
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
  /** Through the workshop's door (it locks); its intro (the cinematic, the first time). */
  function fight(seen = true) {
    const sim = mission();
    sim.player.pos = v3(0, 8, ARENA.z1 + 2);
    let ev = run(sim, 1.4, { moveZ: 1 });
    ev = [...ev, ...run(sim, 1.2)];
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'MESH' });
    if (seen) run(sim, MESH.cine.end + 0.1);
    return sim;
  }
  /** It's just come out of something, stood in front of you; stays this shape a long while. */
  function shaped(sim: Sim, form: MeshShape, mode: BossMode = 'idle') {
    const b = sim.boss!;
    b.mesh!.form = form;
    b.mesh!.formT = 100;
    b.mode = mode;
    b.t = 0;
    b.invuln = 0;
    b.pos = v3(0, HIGH, -186);
    sim.player.pos = v3(0, HIGH, -178);
    return b;
  }
  /** Look at a point (from your eye). */
  function look(sim: Sim, at: Vec3) {
    const e = sim.eye();
    const d = { x: at.x - e.x, y: at.y - e.y, z: at.z - e.z };
    sim.player.yaw = Math.atan2(-d.x, -d.z);
    sim.player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  }
  /** Breaks the shape it's in: it tears open. */
  function tear(sim: Sim) {
    const b = sim.boss!;
    b.mode = 'stuck';
    b.mesh!.openFor = 5;
    let ev: ReturnType<typeof run> = [];
    while ((b.mode as BossMode) !== 'crack') {
      b.invuln = 0;
      damageBoss(b, 2, 'buster', meshCentre(b));
      ev = [...ev, ...run(sim, DT)];
    }
    return ev;
  }

  it('the first time in, a cinematic: the six trophies torn off the wall, then woven into it', () => {
    const sim = fight(false);
    expect(sim.cinema).toBe(true);
    const b = sim.boss!;
    expect(b.mesh!.trophies).toHaveLength(6);
    const ev = run(sim, MESH.cine.end + 0.1);
    expect(ev.filter((e) => e.type === 'meshTrophy').map((e) => (e as { i: number }).i)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(ev.some((e) => e.type === 'meshWoven')).toBe(true);
    expect(sim.cinema).toBe(false);
    expect(b.mode).not.toBe('intro');
    // ...and you were walked in to face it
    expect(Math.hypot(sim.player.pos.x - b.pos.x, sim.player.pos.z - b.pos.z)).toBeGreaterThan(8);
  });

  it("the workshop's door locks behind you, and every machine still about leaves (none wanders in)", () => {
    const sim = mission();
    const e = sim.enemies.find((q) => q.kind === 'collector')!;
    e.alive = true; // (one still about, back down the deck)
    sim.player.pos = v3(0, 8, ARENA.z1 + 2);
    run(sim, 1.4, { moveZ: 1 });
    run(sim, 1.2);
    expect(sim.boss!.mode).toBe('intro');
    expect(sim.doors.every((d) => d.state === 'locked')).toBe(true);
    expect(sim.enemies.some((q) => q.alive)).toBe(false);
  });

  it('tried again: no cinematic', () => {
    const sim = fight();
    sim.shell = 0;
    sim.hp = 1;
    sim.invuln = 0;
    sim.hurt(50, null, true);
    run(sim, 4);
    sim.player.pos = v3(0, 8, ARENA.z1 + 2);
    const ev = run(sim, 2.6, { moveZ: 1 });
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(false);
  });

  it('shut, except where its lieutenant was open: stuck after an attack', () => {
    const sim = fight();
    const b = shaped(sim, 'vertex');
    expect(damageBoss(b, 2, 'buster', meshCentre(b))).toBe('deflected');
    b.mode = 'stuck';
    b.mesh!.openFor = 2;
    expect(damageBoss(b, 2, 'buster', meshCentre(b))).toBe('hit');
    b.mode = 'phase';
    expect(meshTangible(b)).toBe(false);
    expect(damageBoss(b, 2, 'buster', meshCentre(b))).toBe('ignored');
  });

  it("as FACE: in through the gap in its shell, and nowhere else; it turns the gap to you to fire", () => {
    const sim = fight();
    const b = shaped(sim, 'face');
    const c = meshCentre(b);
    b.mesh!.gap = 0; // (facing -z)
    expect(damageBoss(b, 2, 'buster', v3(c.x, c.y, c.z - 1.2))).toBe('hit');
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster', v3(c.x, c.y, c.z + 1.2))).toBe('deflected');
    b.mesh!.gap = Math.PI; // turned away from you
    b.mode = 'pulse';
    b.t = 0;
    const ev = run(sim, 1.4);
    expect(Math.abs(Math.atan2(Math.sin(b.mesh!.gap), Math.cos(b.mesh!.gap)))).toBeGreaterThan(Math.PI - 0.4); // (you're at +z: yaw ±π)
    expect(sim.enemyShots.length + ev.filter((e) => e.type === 'hurt').length).toBeGreaterThan(0);
  });

  it('broken, it tears open: a shot does nothing, the Ray Line rips its shard out, and it never wears that one again', () => {
    const sim = fight();
    const b = shaped(sim, 'ray');
    const hp = b.hp;
    const ev = tear(sim);
    expect(ev.some((e) => e.type === 'meshTore' && e.form === 'ray')).toBe(true);
    expect(b.hp).toBe(hp - MESH.shape);
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster', meshShard(b))).toBe('deflected');
    look(sim, meshShard(b));
    const rip = run(sim, 0.1, { linePressed: true });
    expect(rip.find((e) => e.type === 'meshRipped')).toMatchObject({ form: 'ray', left: 5, line: true });
    expect(b.mesh!.shards).not.toContain('ray');
    expect(b.mesh!.ripped).toEqual(['ray']);
    const forms = [];
    for (let i = 0; i < 60; i++) {
      sim.invuln = 10;
      forms.push(...run(sim, 1).filter((e) => e.type === 'meshShift').map((e) => (e as { form: string }).form));
    }
    expect(forms.length).toBeGreaterThan(3);
    expect(forms).not.toContain('ray');
  });

  it('a full charge rips it out too; too slow, and it stitches itself back up (and heals)', () => {
    let sim = fight();
    let b = shaped(sim, 'edge');
    tear(sim);
    expect(damageBoss(b, 4, 'buster', meshShard(b))).toBe('ripped');
    expect(b.mesh!.shards).not.toContain('edge');
    sim = fight();
    b = shaped(sim, 'edge');
    tear(sim);
    const hp = b.hp;
    const ev = run(sim, MESH.torn + 0.1);
    expect(ev.some((e) => e.type === 'meshStitched' && e.form === 'edge')).toBe(true);
    // ...and throws a shockwave off as it does
    expect(ev.some((e) => e.type === 'meshLand')).toBe(true);
    expect(b.mesh!.shards).toContain('edge');
    expect(b.hp).toBe(hp + MESH.restitch);
  });

  it('the fewer shards it has, the sooner it changes shape', () => {
    const sim = fight();
    const b = sim.boss!;
    const shifts = (shards: MeshForm[]) => {
      b.mesh!.shards = shards;
      b.mesh!.form = shards[0];
      b.mesh!.formT = 0;
      b.mode = 'idle';
      b.t = 0;
      run(sim, DT * 2);
      return b.mesh!.formT;
    };
    expect(shifts(['vertex', 'clip'])).toBeLessThan(shifts([...FORMS]));
  });

  it("as VERTEX: hops to you, two in a row, each landing's shockwave catches you on the ground; then it's stuck open", () => {
    const sim = fight();
    const b = shaped(sim, 'vertex', 'hop');
    sim.invuln = 0;
    const hp = sim.hp + sim.shell;
    const ev = run(sim, MESH.hopWind[0] + MESH.hopTime + (MESH.hops[0] - 1) * (MESH.rehop + MESH.hopTime) + 0.3);
    expect(ev.filter((e) => e.type === 'meshLand').length).toBe(MESH.hops[0]);
    expect(sim.hp + sim.shell).toBeLessThan(hp);
    expect(b.mode).toBe('stuck');
  });

  it('as EDGE: a line on the floor through you, then the lunge down it; staggered at the end', () => {
    const sim = fight();
    const b = shaped(sim, 'edge');
    run(sim, MESH.idleTime[0] + 0.05);
    expect(b.mode).toBe('dash');
    const line = b.mesh!.line!;
    expect(line.to.z).toBeGreaterThan(b.pos.z + 4); // on through you, at +z
    sim.invuln = 1000;
    const ev = run(sim, MESH.lineWarn[0] + 1 + (MESH.lunges[0] - 1) * (MESH.relunge + 1));
    // It goes down the line, then draws another back through you and goes again
    expect(ev.filter((e) => e.type === 'meshLunge').length).toBe(MESH.lunges[0]);
    expect(ev.filter((e) => e.type === 'meshLine').length).toBe(MESH.lunges[0] - 1); // (the first was drawn before)
    expect(['stuck', 'idle']).toContain(b.mode);
  });

  it("CULL's gallery down each side: out of MESH's way, a step up at each end, a case on it for each lieutenant", () => {
    expect(CASES.length).toBe(FORMS.length);
    const sim = fight();
    const m = sim.boss!.mesh!;
    expect(HALL.x1 - HALL.x0).toBe(ARENA.x1 - ARENA.x0 + 2 * GALLERY.depth);
    for (const c of CASES) {
      expect(Math.abs(c.x)).toBeGreaterThan(m.max.x + 1);
      expect(c.z).toBeGreaterThan(GALLERY.z0);
      expect(c.z).toBeLessThan(GALLERY.z1);
    }
    // Up the step and onto the gallery, from the hall's floor
    sim.boss!.mode = 'stuck';
    sim.boss!.t = -1000;
    sim.invuln = 1000;
    sim.player.pos = v3(ARENA.x1 + 1.2, HIGH, GALLERY.z1 + 2.8);
    sim.player.yaw = 0; // facing -z, toward the trophy wall
    run(sim, 0.4, { moveZ: 1 });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 0.5, { moveZ: 1, jumpHeld: true });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 1.0, { moveZ: 1, jumpHeld: true });
    expect(sim.player.pos.y).toBeCloseTo(HIGH + GALLERY.height, 1);
  });

  it('as it leaves a shape, that one takes a parting shot', () => {
    const shifting = (form: MeshForm) => {
      const sim = fight();
      const b = shaped(sim, form);
      b.mesh!.formT = 0;
      b.mode = 'idle';
      b.t = 0;
      sim.invuln = 1000;
      const ev = run(sim, DT * 2);
      return { sim, b, ev };
    };
    let r = shifting('face');
    expect(r.ev.find((e) => e.type === 'meshParting')).toMatchObject({ form: 'face' });
    expect(r.sim.enemyShots.length).toBeGreaterThanOrEqual(MESH.ringShots);
    r = shifting('vertex');
    expect(r.b.mesh!.waves.length).toBe(1);
    r = shifting('edge');
    expect(r.ev.filter((e) => e.type === 'spikeMarked').length).toBe(MESH.cutSpikes);
    r = shifting('normal');
    const at = r.b.mesh!.spikes.at(-1)!.pos;
    expect(Math.hypot(at.x - r.sim.player.pos.x, at.z - r.sim.player.pos.z)).toBeLessThan(0.01);
  });

  it('stand still too long and a spike comes up under you; keep moving and it never does', () => {
    for (const moving of [false, true]) {
      const sim = fight();
      const b = shaped(sim, 'face');
      const still = () => {
        b.mode = 'stuck';
        b.t = 0;
        b.mesh!.openFor = 1000;
        b.mesh!.formT = 1000;
      };
      still();
      sim.invuln = 1000;
      let camped = 0;
      for (let i = 0; i < 40; i++) {
        if (moving) sim.player.pos = { ...sim.player.pos, x: (i % 2 ? -1 : 1) * 4 };
        camped += run(sim, 0.1).filter((e) => e.type === 'meshCamped').length;
      }
      if (moving) expect(camped).toBe(0);
      else expect(camped).toBeGreaterThan(0);
    }
  });

  it('as RAY: a column between you takes the shot; in the open it finds you', () => {
    for (const covered of [true, false]) {
      const sim = fight();
      const b = shaped(sim, 'ray', 'volley');
      const [px, pz] = PILLARS[2];
      b.pos = v3(px, HIGH, pz - 6);
      sim.player.pos = covered ? v3(px, HIGH, pz + 3) : v3(px + 5, HIGH, pz + 3);
      b.mesh!.aim = null;
      sim.invuln = 0;
      const ev = run(sim, MESH.aimTime[0] + 0.05);
      const snipe = ev.find((e) => e.type === 'meshSnipe') as { hit: boolean } | undefined;
      expect(snipe?.hit).toBe(!covered);
      expect(b.mode).toBe('stuck');
    }
  });

  it('as NORMAL: spikes under you, then down head first where you are', () => {
    const sim = fight();
    const b = shaped(sim, 'normal', 'dive');
    sim.invuln = 0;
    const ev = run(sim, MESH.diveRise + MESH.diveHang + MESH.diveFall + 0.1);
    expect(ev.find((e) => e.type === 'meshDive')).toMatchObject({ hit: true });
    expect(Math.hypot(b.pos.x - sim.player.pos.x, b.pos.z - sim.player.pos.z)).toBeLessThan(1);
    expect(b.mode).toBe('stuck');
  });

  it('as CLIP: its shots go through walls', () => {
    const sim = fight();
    shaped(sim, 'clip', 'burst');
    run(sim, 0.6);
    expect(sim.enemyShots.some((s) => s.look === 'glitch' && s.phase)).toBe(true);
  });

  it('bare: open all the time; the floor goes up in rows across the room at you (jump them)', () => {
    for (const jump of [false, true]) {
      const sim = fight();
      const b = shaped(sim, 'bare');
      b.mesh!.shards = [];
      expect(damageBoss(b, 2, 'buster', meshCentre(b))).toBe('hit');
      b.last = 'orbs';
      b.t = 10;
      sim.invuln = 0;
      sim.shell = 0;
      run(sim, DT * 2);
      expect(b.mode).toBe('wave');
      const rows = b.mesh!.rows;
      expect(rows.length).toBeGreaterThan(2);
      // The row under you: when it comes up
      const p = sim.player.pos;
      const mine = rows.find((r) => p.z > r.box.min.z && p.z < r.box.max.z && p.x > r.box.min.x && p.x < r.box.max.x)!;
      expect(mine).toBeDefined();
      run(sim, mine.warn - 0.25);
      const hp = sim.hp + sim.shell;
      if (jump) run(sim, DT, { jumpPressed: true, jumpHeld: true });
      run(sim, 0.4, { jumpHeld: jump });
      expect(sim.hp + sim.shell < hp).toBe(!jump);
    }
  });

  it('every shard out, then bare and beaten: the mission is won (no tool: the way on is what it guarded)', () => {
    const sim = fight();
    const b = sim.boss!;
    for (const f of FORMS) {
      shaped(sim, f);
      tear(sim);
      expect(damageBoss(b, 4, 'buster', meshShard(b))).toBe('ripped');
    }
    expect(b.mesh!.ripped).toEqual([...FORMS]);
    expect(b.hp).toBe(MESH.bare);
    sim.invuln = 10;
    run(sim, MESH.shift + 0.1);
    expect(b.mesh!.form).toBe('bare');
    while (b.hp > 0) {
      b.invuln = 0;
      damageBoss(b, 2, 'buster', meshCentre(b));
    }
    const ev = run(sim, MESH.dyingTime + 0.5);
    expect(ev.some((e) => e.type === 'stageClear')).toBe(true);
    expect(ev.some((e) => e.type === 'toolGot')).toBe(false);
  });
});

describe('the backface', () => {
  it('has MESH, lines for every trigger and form, a note, Act 4, and a place in the story', () => {
    expect(MISSION8.boss?.kind).toBe('mesh');
    for (const t of MISSION8.triggers!) expect(LINES[t.id]).toBeDefined();
    for (const k of ['start', 'intro', 'retry', 'half', 'won', 'tore', 'ripped', 'stitched', 'bare', ...FORMS]) expect(LINES[k]).toBeDefined();
    expect(MISSION8.boss?.trophies).toEqual(TROPHIES);
    expect(NOTES[MISSION8.notes![0].id]).toBeDefined();
    expect(ACT4_CRAWL.at(-1)).toContain('ACT 4');
    expect(CHAPTERS.mission8.level).toBe(MISSION8);
    expect(HAULER.table8 && HAULER.back8 && HAULER.wall8).toBeTruthy();
    expect(MISSION8.theme?.untextured).toBe(true);
    expect(ARENA.x1 - ARENA.x0).toBeGreaterThan(20);
  });

});
