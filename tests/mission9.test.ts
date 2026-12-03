// Mission 9: CULL. The way to the middle of everything, and CULL itself: only ever where you aren't
// looking; solid only while it's doing something (shooting, striking, caught); caught mid-strike from
// behind, it's open; beaten, it's the end.
import { describe, expect, it } from 'vitest';
import { damageBoss } from '../src/game/boss';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { CULL, cullCentre, cullShown, cullTangible } from '../src/game/cull';
import { type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS } from '../src/game/tools';
import { ARENA, DEPTH_WALL, HANG, HIGH, LAYER_ANCHOR, LAYER_WALL, LEDGE, MISSION9 } from '../src/levels/mission9';
import { LINE, clearLine } from '../src/game/line';
import { CHAPTERS, MISSIONS } from '../src/levels/index';
import { ENDING_CRAWL, HAULER, MISSION9 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: readonly string[] = ALL_TOOLS) {
  const sim = new Sim(MISSION9, () => 0.5, [], { tools: tools as never });
  for (const e of sim.enemies) e.alive = false;
  return sim;
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}, each?: () => void) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.();
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** Turns the player to look at a point (flat). */
function face(sim: Sim, at: Vec3) {
  const p = sim.player.pos;
  sim.player.yaw = Math.atan2(-(at.x - p.x), -(at.z - p.z));
  sim.player.pitch = 0;
}
/** Turns the player to look straight away from a point. */
function faceAway(sim: Sim, at: Vec3) {
  const p = sim.player.pos;
  sim.player.yaw = Math.atan2(at.x - p.x, at.z - p.z);
  sim.player.pitch = 0;
}

const solidAt = (boxes: readonly Box[], p: Vec3) => boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);

describe('the way to the middle', () => {
  it('every checkpoint is on solid ground, and the arena is wide', () => {
    for (const cp of MISSION9.checkpoints) expect(solidAt(MISSION9.blocks, v3(cp.spawn.x, cp.spawn.y - 0.5, cp.spawn.z))).toBe(true);
    expect(ARENA.x1 - ARENA.x0).toBeGreaterThanOrEqual(30);
  });

  it('the depth buffer: a glitch wall only the Clip Dash gets through', () => {
    for (const has of [true, false]) {
      const sim = mission(has ? undefined : ALL_TOOLS.filter((t) => t !== 'clipDash'));
      sim.player.pos = v3(0, 0, DEPTH_WALL.max.z + 2.5);
      sim.player.yaw = 0;
      run(sim, 0.3);
      run(sim, 0.08, { jumpPressed: true, jumpHeld: true });
      run(sim, DT, { slidePressed: true, jumpHeld: true });
      run(sim, 0.8, { moveZ: 1 });
      if (has) expect(sim.player.pos.z).toBeLessThan(DEPTH_WALL.min.z);
      else expect(sim.player.pos.z).toBeGreaterThan(DEPTH_WALL.max.z);
    }
  });

  it('the striped wall up to the next layer can be climbed', () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, LAYER_WALL.max.z + 2);
    sim.player.yaw = 0;
    run(sim, 2.5, { moveZ: 1 });
    expect(sim.player.pos.y).toBeCloseTo(HIGH, 1);
    expect(sim.player.pos.z).toBeLessThan(LAYER_WALL.min.z);
  });

  it("the gap: too wide to jump, but its anchor's in the Ray Line's reach from the layer", () => {
    const eye = v3(0, HIGH + 1.55, -59);
    expect(Math.hypot(LAYER_ANCHOR.x - eye.x, LAYER_ANCHOR.y - eye.y, LAYER_ANCHOR.z - eye.z)).toBeLessThan(LINE.range);
    expect(clearLine(eye, LAYER_ANCHOR, MISSION9.blocks)).toBe(true);
    // Ground under where it lets go
    expect(solidAt(MISSION9.blocks, v3(LAYER_ANCHOR.x, HIGH - 0.5, LAYER_ANCHOR.z + 1))).toBe(true);
  });

  it('the hang: jump up to the striped ceiling, hold on, and go hand over hand to the ledge', () => {
    const sim = mission();
    sim.player.pos = v3(0, HIGH, -72);
    sim.player.yaw = 0;
    run(sim, 0.2);
    run(sim, DT, { jumpPressed: true, jumpHeld: true });
    run(sim, 0.6, { jumpHeld: true });
    // Hand over hand till over the ledge, then let go
    for (let i = 0; i < 600 && sim.player.pos.z > (LEDGE.min.z + LEDGE.max.z) / 2; i++) sim.step({ ...idle, jumpHeld: true, moveZ: 1 }, DT);
    expect(sim.player.pos.y).toBeGreaterThan(HIGH + 1); // (still up there: hanging)
    run(sim, 1);
    expect(sim.player.pos.y).toBeCloseTo(LEDGE.max.y, 1);
    expect(sim.player.pos.z).toBeLessThan(LEDGE.max.z);
    expect(HANG.max.z).toBeGreaterThan(-73);
  });

  it('the lens wall can be climbed (Gravity Boots) to the door', () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, -124);
    sim.player.yaw = 0;
    run(sim, 3, { moveZ: 1 });
    expect(sim.player.pos.y).toBeGreaterThanOrEqual(MISSION9.checkpoints[1].spawn.y - 0.01);
    expect(sim.player.pos.z).toBeLessThan(-128);
  });
});

describe('CULL', () => {
  /** Through the door (it locks), past the intro, CULL gone into hiding. */
  function fight() {
    const sim = mission();
    sim.player.pos = v3(0, 6, ARENA.z1 + 2);
    sim.player.yaw = 0;
    let ev = run(sim, 0.8, { moveZ: 1 });
    ev = [...ev, ...run(sim, 1.2)];
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'CULL' });
    ev = run(sim, CULL.introTime + 0.1);
    expect(ev.some((e) => e.type === 'cullGone')).toBe(true); // it shows itself once, then it isn't there
    return sim;
  }

  it('comes back behind you, and is gone the moment you look at it', () => {
    const sim = fight();
    const b = sim.boss!;
    sim.player.yaw = 0;
    let back = false;
    run(sim, 2.5, {}, () => {
      sim.invuln = 10;
      back ||= b.mode === 'idle';
    });
    expect(back).toBe(true);
    // Behind: the far side of you from where you look (-Z)
    expect(b.pos.z).toBeGreaterThan(sim.player.pos.z);
    expect(cullShown(b)).toBe(true);
    expect(cullTangible(b)).toBe(false); // stalking: not quite there
    face(sim, cullCentre(b));
    const ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'cullGone')).toBe(true);
    expect(b.mode).toBe('warpOut');
  });

  it('while it shoots it has to be somewhere: solid, looked at or not, and the shots come', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'volley';
    b.t = 0;
    b.cull!.fired = 0;
    b.pos = v3(0, 6, -110);
    face(sim, cullCentre(b));
    run(sim, CULL.volleyWind[0] + 0.1, {}, () => { sim.invuln = 10; });
    expect(b.mode).toBe('volley'); // looked at, and still there
    expect(cullTangible(b)).toBe(true);
    expect(sim.enemyShots.some((s) => s.look === 'void')).toBe(true);
    expect(damageBoss(b, 2, 'buster', cullCentre(b))).toBe('hit');
  });

  it('from half health it comes for you from behind; caught mid-strike, it is open', () => {
    const sim = fight();
    const b = sim.boss!;
    b.hp = CULL.hp / 2;
    b.mode = 'lunge';
    b.t = 0;
    b.pos = v3(0, 6, ARENA.z1 - 3);
    sim.player.pos = v3(0, 6, ARENA.z1 - 17);
    faceAway(sim, b.pos); // looking the other way: let it come
    const ev = [];
    for (let i = 0; i < 240 && (b.mode as string) !== 'strike'; i++) ev.push(...run(sim, DT, {}, () => { sim.invuln = 10; }));
    expect(ev.some((e) => e.type === 'cullWindup' && (e as { what: string }).what === 'strike')).toBe(true);
    expect(b.mode).toBe('strike');
    ev.push(...run(sim, 0.3, {}, () => { sim.invuln = 10; })); // winding up
    expect(Math.hypot(b.pos.x - sim.player.pos.x, b.pos.z - sim.player.pos.z)).toBeLessThan(CULL.reach);
    expect(ev.some((e) => e.type === 'cullBeep' && (e as { urgent: boolean }).urgent)).toBe(true); // Pip screams
    // Turn and hit it
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster', cullCentre(b))).toBe('hit');
    expect(b.mode).toBe('dazed');
    expect(run(sim, DT).some((e) => e.type === 'cullCaught')).toBe(true);
  });

  it("left alone, the strike lands; looked at on the way in, it's gone instead", () => {
    for (const look of [false, true]) {
      const sim = fight();
      const b = sim.boss!;
      b.hp = CULL.lastPhase;
      b.mode = 'lunge';
      b.t = 0;
      b.pos = v3(0, 6, ARENA.z1 - 3);
      sim.player.pos = v3(0, 6, ARENA.z1 - 17);
      if (look) face(sim, cullCentre(b));
      else faceAway(sim, b.pos);
      sim.invuln = 0;
      const hp = sim.hp + sim.shell;
      const ev = run(sim, 2.2);
      if (look) {
        expect(ev.some((e) => e.type === 'cullGone')).toBe(true);
        expect(ev.some((e) => e.type === 'cullStrike')).toBe(false);
      } else {
        expect(ev.find((e) => e.type === 'cullStrike')).toMatchObject({ hit: true });
        expect(sim.hp + sim.shell).toBeLessThan(hp);
      }
    }
  });

  it("can't be hurt while it's hiding", () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'idle';
    expect(damageBoss(b, 4, 'buster', cullCentre(b))).toBe('ignored');
  });

  it('beaten, the mission is won: no tool, only the ending', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'dazed';
    b.t = 0;
    b.hp = 1;
    b.invuln = 0;
    damageBoss(b, 1, 'buster', cullCentre(b));
    const ev = run(sim, CULL.dyingTime + 0.5);
    expect(ev.some((e) => e.type === 'stageClear')).toBe(true);
    expect(ev.some((e) => e.type === 'toolGot')).toBe(false);
  });
});

describe('the end', () => {
  it('has CULL, lines for every trigger and beat, a note, the ending, and a place in the story', () => {
    expect(MISSION9.boss?.kind).toBe('cull');
    for (const t of MISSION9.triggers!) expect(LINES[t.id]).toBeDefined();
    for (const k of ['start', 'intro', 'gone', 'volley', 'half', 'caught', 'last', 'won']) expect(LINES[k]).toBeDefined();
    expect(NOTES[MISSION9.notes![0].id]).toBeDefined();
    expect(ENDING_CRAWL.length).toBeGreaterThan(4);
    expect(CHAPTERS.mission9.level).toBe(MISSION9);
    expect(HAULER.table9 && HAULER.back9 && HAULER.wall9).toBeTruthy();
  });

  it('afterwards, all nine missions can be played again, in order', () => {
    expect(MISSIONS.map((m) => m.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `mission${n}`));
    for (const m of MISSIONS) expect(CHAPTERS[m.id].level.boss).toBeTruthy();
  });
});
