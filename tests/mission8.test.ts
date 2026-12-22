// Mission 8 (src/levels/mission8.ts): BEHIND EVERYTHING. The back of the world, all of it wire: sheets to walk on,
// swells to ride, points to light, a wall to unravel, something under the sheet; and MESH in THE LOOM, which is the
// floor, then you, then a net.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../src/game/collision';
import { MESH, type MeshDo, drainK, meshCentre, meshFloor, meshLoose, meshOpen, meshTangible } from '../src/game/meshboss';
import type { Sim, SimInput } from '../src/game/sim';
import { WEB, clothHeight, dropK, faceHeight, faceThere, pinOpen, webWalls } from '../src/game/web';
import { CHAPTERS } from '../src/levels/index';
import { BASTED, CRACK, HIGH, HUNT, KNIT, LAST_WALL, LOW, MISSION8, PINS, REMAKE, SCRAPS, SHEET, STAIR, STREETS, SWELL, WALLS, WALL_TOP } from '../src/levels/mission8';
import { MISSION8 as LINES, NOTES } from '../src/story/script';
import { DT, idle } from './cityBot';
import { fightMesh, loomSim, through, wireSim } from './wireBot';

const put = (sim: Sim, pos: Vec3) => { sim.player.pos = { ...pos }; sim.player.vel = { x: 0, y: 0, z: 0 }; sim.player.grounded = false; };
/** `secs` of the same; or till `done`. */
const run = (sim: Sim, secs: number, input: Partial<SimInput> = {}, done?: () => boolean) => {
  const cues: string[] = [];
  for (let t = 0; t < secs && !done?.(); t += DT) {
    sim.step({ ...idle, ...input }, DT);
    for (const e of sim.drain()) if (e.type === 'web' || e.type === 'mesh') cues.push(e.what);
  }
  return cues;
};
/** Without the Aegis Shell, which would take the hits. */
const bare = (sim: Sim) => { sim.tools.delete('aegisShell'); return sim; };
/** A quiet stage: nobody about. */
const quiet = (seed = 1) => { const s = bare(wireSim(seed)); s.enemies.length = 0; if (s.mini) s.mini.state = 'done'; return s; };
const shootAt = (sim: Sim, at: Vec3) => {
  const p = sim.player, eye = { x: p.pos.x, y: p.pos.y + 1.55, z: p.pos.z }, dx = at.x - eye.x, dz = at.z - eye.z;
  p.yaw = Math.atan2(-dx, -dz);
  p.pitch = Math.atan2(at.y - eye.y, Math.hypot(dx, dz));
};

describe('the way through the back of the world', () => {
  it('the crack: too tall to jump, and the Clip Dash goes through it', () => {
    expect(MISSION8.blocks.filter((b) => b.glitch)).toHaveLength(2);
    expect(CRACK.max.y).toBeGreaterThan(8);
    expect(LAST_WALL.max.y - LOW).toBeGreaterThan(7);
  });

  it('a sheet: you stand on it, and it carries you up and down as it rolls', () => {
    const sim = quiet(), w = sim.web!;
    put(sim, { x: 0, y: 3, z: -30 });
    run(sim, 2);
    const ys: number[] = [];
    for (let i = 0; i < 1000; i++) {
      run(sim, DT);
      ys.push(sim.player.pos.y);
      expect(Math.abs(sim.player.pos.y - clothHeight(w, SHEET, sim.player.pos.x, sim.player.pos.z))).toBeLessThan(0.5);
    }
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(1);
  });

  it("the walls across the swell: too tall from the trough even with the Spring Boots, not from a crest", () => {
    // (a jump and a double jump: about 4.4 m)
    const low = { ...SWELL, swells: [] };
    expect(WALL_TOP).toBeGreaterThan(4.6);
    const w = quiet().web!;
    for (const wall of WALLS) {
      let top = -9;
      for (let t = 0; t < 8; t += 0.05) { w.t = t; top = Math.max(top, clothHeight(w, SWELL, 0, wall.max.z + 1)); }
      expect(top, `at ${wall.max.z}`).toBeGreaterThan(4);
    }
    w.t = 0;
    expect(clothHeight(w, low, 0, -100)).toBeLessThan(0.3);
  });

  it('a strip: nothing there till three points in a row are lit; then a face, solid', () => {
    const sim = quiet(), s = sim.web!.strips[0], p = STAIR.points;
    expect(s.faces.every((f) => f < 0)).toBe(true);
    put(sim, { x: 0, y: 0.1, z: -145 });
    run(sim, 0.3);
    shootAt(sim, p[2]);
    const cues = run(sim, 2, { firePressed: true }, () => faceThere(s, 0));
    expect(cues).toContain('lit');
    expect(cues).toContain('filled');
    const mid = { x: (p[0].x + p[1].x + p[2].x) / 3, z: (p[0].z + p[1].z + p[2].z) / 3 };
    const y = faceHeight(p[0], p[1], p[2], mid.x, mid.z)!;
    put(sim, { ...mid, y: y + 1 });
    run(sim, 1);
    expect(sim.player.pos.y).toBeCloseTo(y, 0);
    expect(sim.player.grounded).toBe(true);
  });

  it('only tacked together: those faces come undone, and their points are there to light again', () => {
    const sim = quiet(), s = sim.web!.strips[1];
    put(sim, { x: 0, y: HIGH + 0.1, z: -203 });
    s.lit = s.lit.map((_, i) => (i < 6 ? sim.web!.t : -1));
    expect(run(sim, 0.2)).toContain('filled');
    expect(faceThere(s, 2)).toBe(true);
    expect(run(sim, BASTED.basted! + 0.3)).toContain('undone');
    expect(faceThere(s, 2)).toBe(false);
    expect(s.lit[4]).toBe(-1);
  });

  it('the knitted wall: solid till you Ray Line its thread, then it comes undone', () => {
    const sim = quiet(), w = sim.web!;
    put(sim, { x: KNIT.thread.x, y: HIGH + 0.1, z: -246.5 });
    run(sim, 0.3);
    shootAt(sim, KNIT.thread);
    run(sim, 1, { firePressed: true });
    expect(webWalls(w)).toHaveLength(1);
    const cues = run(sim, 0.1, { linePressed: true });
    expect(cues.concat(run(sim, WEB.unravel + 0.2))).toEqual(expect.arrayContaining(['pulled', 'unravelled']));
    expect(webWalls(w)).toHaveLength(0);
    sim.player.yaw = 0;
    run(sim, 1.2, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(-252);
  });

  it("what's under the sheet: stand still and it comes up under you; up on a scrap you're safe", () => {
    const sim = quiet();
    put(sim, { x: 0, y: HIGH + 2, z: -284 });
    const cues = run(sim, 25, {}, () => sim.hp < 28);
    expect(cues.slice(0, 2)).toEqual(['wake', 'mark']);
    expect(sim.hp).toBe(28 - WEB.hunter.damage);
    const safe = quiet();
    safe.fired.add('hunted');
    put(safe, { x: SCRAPS[2].x, y: SCRAPS[2].y + 0.1, z: SCRAPS[2].z + 1 });
    run(safe, 25);
    expect(safe.hp).toBe(28);
  });

  it('the three pins: hooded till you get near; all three out and you on the sheet, and the lot of it goes down', () => {
    const sim = quiet(), w = sim.web!;
    sim.fired.add('hunted');
    put(sim, { x: 0, y: HIGH + 2, z: -280 });
    run(sim, 0.4);
    expect(PINS.map((_, i) => pinOpen(w, i))).toEqual([false, false, false]);
    put(sim, { x: SCRAPS[2].x, y: SCRAPS[2].y + 0.1, z: SCRAPS[2].z + 1.2 });
    run(sim, 0.5);
    expect(pinOpen(w, 0)).toBe(true);
    shootAt(sim, PINS[0]);
    expect(run(sim, 1, { firePressed: true }, () => w.pins[0])).toContain('pin');
    w.pins = [true, true, true];
    run(sim, 1);
    expect(w.dropped).toBe(-1);
    put(sim, { x: 0, y: HIGH + 2, z: -340 });
    const cues = run(sim, WEB.drop + 2);
    expect(cues).toEqual(expect.arrayContaining(['drop', 'down']));
    expect(dropK(w.dropped)).toBe(1);
    expect(HUNT.drop).toBe(HIGH - LOW);
    expect(sim.player.pos.y).toBeLessThan(LOW + 3);
    expect(sim.hp).toBe(28);
  });

  it('the remake: the way fills itself in as you come (but for what you have to shoot), undone behind you', () => {
    const sim = quiet(), s = sim.web!.strips.find((k) => k.spec.id === 'street')!;
    expect(s.faces.some((f) => f >= 0)).toBe(false);
    put(sim, { x: 0, y: LOW + 0.1, z: -371 });
    run(sim, 1);
    expect(s.faces.slice(0, 2).every((f) => f >= 0)).toBe(true);
    expect(STREETS[1].shoot).toHaveLength(1);
    expect(MISSION8.collapse).toMatchObject({ trigger: 'remake', end: REMAKE.end });
  });

  it('start to finish, on foot: a bot gets to THE LOOM, and meets everything on the way', () => {
    const seen = new Set<string>();
    const r = through(1, 300, (_, __, evs) => { for (const e of evs) if (e.type === 'web') seen.add(e.what); });
    expect(r.bot.at).toBe('done');
    expect(r.deaths).toEqual([]);
    expect([...seen]).toEqual(expect.arrayContaining(['lit', 'filled', 'undone', 'pulled', 'unravelled', 'wake', 'pin', 'drop', 'down']));
    expect(r.t).toBeGreaterThan(110);
  }, 60000);
});

describe('MESH', () => {
  /** Straight to a thing it does, you at `at` off the middle of the loom. */
  const doing = (act: 1 | 2 | 3, what: MeshDo, at: { x: number; z: number }) => {
    const sim = bare(loomSim(1)), b = sim.boss!, m = b.mesh!;
    b.mode = 'idle';
    Object.assign(m, { act, what, t: 0, rings: [], line: null, sunk: act === 1 ? 0 : 1, swell: 1 });
    b.hp = act === 1 ? 50 : MESH.floors[act - 2];
    b.yaw = Math.atan2(-at.x, -at.z);
    b.pos = { x: m.home.x, y: act === 1 ? m.floorY : m.slabY, z: m.home.z };
    sim.hp = 28;
    put(sim, { x: m.home.x + at.x, y: (act === 1 ? m.floorY + 1 : m.slabY) + 0.1, z: m.home.z + at.z });
    return { sim, b, m };
  };

  it("the floor's there and it isn't: you stand on the sheet, and it goes down the plughole at the middle", () => {
    const { sim, b, m } = doing(1, 'drain', { x: 0, z: 12 });
    run(sim, 0.3);
    expect(sim.player.grounded).toBe(true);
    run(sim, MESH.drain.grow);
    expect(drainK(m)).toBeGreaterThan(0.9);
    expect(meshFloor(b, m.home.x, m.home.z)!).toBeLessThan(m.floorY - 4);
    // (stand there and it drags you in; run and you get away)
    const near = () => Math.hypot(sim.player.pos.x - m.home.x, sim.player.pos.z - m.home.z);
    const was = near();
    run(sim, 1);
    expect(near()).toBeLessThan(was - 2);
    sim.player.yaw = Math.PI;
    const then = near();
    run(sim, 0.8, { moveZ: 1 });
    expect(near()).toBeGreaterThan(then);
  });

  it('comes up where you stand: stood there, it catches you; it dips first, and off that spot it misses', () => {
    const still = doing(1, 'stalk', { x: 6, z: 6 });
    expect(run(still.sim, 6, {}, () => still.sim.hp < 28)).toContain('mark');
    expect(still.sim.hp).toBe(28 - MESH.under.damage);
    const off = doing(1, 'stalk', { x: 6, z: 6 });
    run(off.sim, 6, {}, () => off.m.what === 'mark' && off.m.t > MESH.under.mark - MESH.under.hold);
    put(off.sim, { x: off.b.pos.x + 5, y: off.m.floorY + 1, z: off.b.pos.z });
    run(off.sim, MESH.under.hold + 0.4);
    expect(off.sim.hp).toBe(28);
  });

  it("under the sheet you can't hurt it; up out of it you can", () => {
    const { sim, b, m } = doing(1, 'stalk', { x: 10, z: 10 });
    expect(meshOpen(b)).toBe(false);
    let opened = false;
    for (let i = 0; i < 600 && !opened; i++) { sim.hp = 28; run(sim, DT); opened = meshOpen(b); }
    expect(opened).toBe(true);
    expect(['vertex', 'edge', 'ray', 'stand']).toContain(m.what);
  });

  it('with an act’s health gone it changes: the floor, then you, then the net', () => {
    const r = fightMesh(3);
    expect(r.won).toBe(true);
    expect(r.act).toBe(3);
    expect(r.acts).toHaveLength(2);
    for (const c of ['thorns', 'line', 'look', 'drain', 'gather', 'stands', 'aim', 'beam', 'crouch', 'land', 'raise', 'sweep', 'tired', 'net', 'closed', 'pull']) expect(r.cues[c], c).toBeGreaterThan(0);
    expect(r.cues.pull).toBeGreaterThan(1);
    expect(r.t).toBeGreaterThan(80);
    expect(r.t).toBeLessThan(200);
  }, 60000);

  it('with nothing but the buster, it can be won too', () => {
    expect(fightMesh(7, { plain: true }).won).toBe(true);
  }, 60000);

  it('do nothing and it beats you', () => {
    const r = fightMesh(2, { idler: true, max: 120 });
    expect(r.won).toBe(false);
    expect(r.sim.dying > 0 || r.sim.hp <= 0).toBe(true);
  }, 60000);

  it("as you: the buster's lane, out of it by the time it fires or you're hit", () => {
    const stay = doing(2, 'aim', { x: 0, z: 12 });
    run(stay.sim, MESH.you.aim + 0.3);
    expect(stay.sim.hp).toBe(28 - MESH.you.laneDamage);
    const go = doing(2, 'aim', { x: 0, z: 12 });
    run(go.sim, MESH.you.aim - 0.2);
    put(go.sim, { x: go.sim.player.pos.x + 5, y: go.m.slabY + 0.1, z: go.sim.player.pos.z });
    run(go.sim, 0.7);
    expect(go.sim.hp).toBe(28);
  });

  it("as you: the blade's at your ankles, so jump it", () => {
    const stay = doing(2, 'sweep', { x: 0, z: 12 });
    run(stay.sim, MESH.you.raise + MESH.you.sweep);
    expect(stay.sim.hp).toBe(28 - MESH.you.sweepDamage);
  });

  it('as you: solid till it runs out of breath, then its chest is open', () => {
    for (const what of ['idle', 'aim', 'leap', 'sweep'] as const) expect(meshOpen(doing(2, what, { x: 0, z: 14 }).b), what).toBe(false);
    const { b, m } = doing(2, 'tired', { x: 0, z: 14 });
    expect(meshOpen(b)).toBe(true);
    expect(meshCentre(b).y).toBeGreaterThan(m.slabY + 5);
  });

  it("a net: closing in; its loose end's what you pull, and it whips away after", () => {
    const { sim, b, m } = doing(3, 'net', { x: 0, z: 0 });
    m.radius = MESH.net.from;
    run(sim, MESH.net.whip + 0.2);
    expect(m.radius).toBeLessThan(MESH.net.from - 2);
    expect(meshLoose(b)).toBe(true);
    const c = meshCentre(b), was = m.radius;
    shootAt(sim, c);
    expect(run(sim, 0.1, { linePressed: true })).toContain('pull');
    expect(m.pulls).toBe(1);
    expect(b.hp).toBe(MESH.floors[2]);
    expect(m.radius).toBeGreaterThan(was);
    expect(meshLoose(b)).toBe(false);
  });

  it("the first time in there's a cinematic; tried again, there isn't", () => {
    const first = loomSim(1, false);
    expect(first.boss!.mode).toBe('intro');
    expect(first.boss!.mesh!.cinematic).toBe(true);
    expect(meshTangible(first.boss!)).toBe(false);
    run(first, MESH.cine.end + 0.5);
    expect(first.boss!.mode).toBe('idle');
    expect(loomSim(1).boss!.mesh!.cinematic).toBe(false);
  });

  it('beaten, it all comes undone, and the mission is won', () => {
    const { sim, b, m } = doing(3, 'net', { x: 0, z: 0 });
    m.pulls = 2;
    b.hp = MESH.floors[3];
    run(sim, MESH.net.whip + 0.2);
    shootAt(sim, meshCentre(b));
    run(sim, 0.1, { linePressed: true });
    expect(b.mode).toBe('dying');
    run(sim, MESH.dyingTime + 4);
    expect(b.mode).toBe('dead');
    expect(sim.hp).toBeGreaterThan(0);
  });
});

describe('the story of it', () => {
  it('has MESH, a line for every trigger, a note, and its place', () => {
    expect(MISSION8.boss?.kind).toBe('mesh');
    for (const t of MISSION8.triggers ?? []) expect(LINES[t.id], t.id).toBeDefined();
    for (const id of ['start', 'awake', 'loose', 'down', 'undone', 'caught', 'won', 'retry', 'plan', 'gather', 'net', 'last', 'tired', 'buster', 'boots', 'blade', 'under', 'vertex', 'edge', 'ray', 'drain']) expect(LINES[id], id).toBeDefined();
    expect(LINES.intro).toHaveLength(4);
    for (const n of MISSION8.notes ?? []) expect(NOTES[n.id]).toBeDefined();
    expect(CHAPTERS.mission8.level.miniboss?.name).toBe('LOOSE ENDS');
  });
});
