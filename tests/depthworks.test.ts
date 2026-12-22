// Mission 4, the Depth Works (src/levels/depthworks.ts): each room solved with the Viewport Gun, and DEPTH.
import { describe, expect, it } from 'vitest';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { DEPTH, QUARTERS, depthAct, depthTop, eyeAt, hatchOpen, lensAt } from '../src/game/depth';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { aimViewport } from '../src/game/viewport';
import { FOCUS, LIGHT, castLight, shotThrough } from '../src/game/sorter';
import type { ToolId } from '../src/game/tools';
import { CEILING_TILES, CHUTES, CRANES, CUBE_HOMES, DEPTH_POS, HALL, HALL_FLOOR, HALL_OVER, HALL_WALLS, C, D, E, F, G, H, I, MISSION8_DEPTH, PANELS, SORTER, WORKS } from '../src/levels/depthworks';
import { CHAPTERS } from '../src/levels/index';
import { DEPTHWORKS } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

/** Mission 4 comes before RAY: you've only what the first three gave you. */
const BY_THEN: ToolId[] = ['springBoots', 'edgeBlade', 'aegisShell'];

function mission(): Sim {
  return new Sim(MISSION8_DEPTH, () => 0.5, [], { tools: BY_THEN });
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}, each?: () => void): SimEvent[] {
  const out: SimEvent[] = [];
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    each?.();
    sim.step({ ...idle, ...input }, DT);
    out.push(...sim.drain());
  }
  return out;
}

/** Looks at a point (from the eye). */
function look(sim: Sim, at: Vec3): void {
  const e = sim.eye();
  const dx = at.x - e.x, dy = at.y - e.y, dz = at.z - e.z;
  sim.player.yaw = Math.atan2(-dx, -dz);
  sim.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
}

/** Puts a viewport up where you look: fire (green, 0) or the blast button (magenta, 1). */
function shoot(sim: Sim, at: Vec3, id: 0 | 1): SimEvent[] {
  look(sim, at);
  run(sim, 0.3);
  look(sim, at);
  return run(sim, DT, id === 0 ? { firePressed: true } : { blastPressed: true });
}

function placed(ev: SimEvent[], id: 0 | 1): boolean {
  return ev.some((e) => e.type === 'viewportPlaced' && e.id === id);
}

/** Walks toward a point (turning to face it each step) until within `near`, or out of time. */
function walkTo(sim: Sim, at: Vec3, seconds = 4, near = 0.4): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < seconds / DT; i++) {
    const p = sim.player.pos;
    if (Math.hypot(at.x - p.x, at.z - p.z) < near) break;
    sim.player.yaw = Math.atan2(-(at.x - p.x), -(at.z - p.z));
    const ev = run(sim, DT, { moveZ: 1 });
    out.push(...ev);
    if (ev.some((e) => e.type === 'viewportThrough')) break;
  }
  return out;
}


const mid = (b: Box) => v3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
/** Stood somewhere, settled. */
function at(sim: Sim, x: number, y: number, z: number, yaw = 0): void {
  sim.player.pos = v3(x, y, z);
  sim.player.vel = v3();
  sim.player.yaw = yaw;
  sim.player.pitch = 0;
  sim.player.flung = false;
  run(sim, 0.3);
}
/** Both viewports, from where you're stood. */
function both(sim: Sim, green: Vec3, magenta: Vec3): void {
  expect(placed(shoot(sim, green, 0), 0), 'green').toBe(true);
  expect(placed(shoot(sim, magenta, 1), 1), 'magenta').toBe(true);
}
/** Runs and jumps toward a point, steering for it in the air, till it's through a viewport; then lets it fly. */
function leap(sim: Sim, to: Vec3, lip: number, after = 3): SimEvent[] {
  const out: SimEvent[] = [];
  let jumped = false;
  for (let i = 0; i < 4 / DT; i++) {
    const p = sim.player, dx = to.x - p.pos.x, dz = to.z - p.pos.z, d = Math.hypot(dx, dz);
    p.yaw = Math.atan2(-dx, -dz);
    const jump: boolean = !jumped && p.pos.z < lip + 0.5;
    jumped ||= jump;
    const ev = run(sim, DT, { moveZ: Math.min(1, d / 1.2), jumpPressed: jump, jumpHeld: jumped });
    out.push(...ev);
    if (ev.some((e) => e.type === 'viewportThrough')) break;
  }
  out.push(...run(sim, after));
  return out;
}
const went = (ev: SimEvent[]) => ev.some((e) => e.type === 'viewportThrough');
const fellIn = (ev: SimEvent[]) => ev.some((e) => e.type === 'pit');
const sorter = (ev: SimEvent[], what: string) => ev.filter((e) => e.type === 'sorter' && e.what === what);
/** Nobody home (for the rooms where the machines aren't the point). */
const quiet = () => { const sim = mission(); for (const e of sim.enemies) e.alive = false; return sim; };

describe('the Viewport Gun in the Depth Works', () => {
  it('is in your hand, not the blaster: fire and the blast button put up viewports, never bolts', () => {
    const sim = mission();
    run(sim, 0.2);
    both(sim, v3(-6.9, 2, 0), v3(6.9, 2, 0));
    expect(sim.shots.length).toBe(0);
    // A plain wall won't take one
    expect(shoot(sim, v3(0, 2, 8.1), 0).some((e) => e.type === 'viewportFizzle')).toBe(true);
  });

  it('A. near: the shot goes through the glass, you go round it', () => {
    const sim = mission();
    at(sim, 0, 0, -3);
    both(sim, v3(-6.9, 2, -1), v3(0, 1.5, -19.9));
    expect(went(walkTo(sim, v3(-7.5, 0, -1), 4, 0.05))).toBe(true);
    run(sim, 1);
    expect(sim.player.pos.z).toBeLessThan(-7.5);
  });

  it("B. up: a ledge too high to jump; drop through the floor panel and you're on it", () => {
    const sim = mission();
    at(sim, 0, 0, -23);
    both(sim, v3(-2, 9, -40.9), v3(0, 0, -27));
    walkTo(sim, v3(0, 0, -27), 4, 0.1);
    run(sim, 1.5);
    expect(sim.player.pos.y).toBeCloseTo(5, 1);
    expect(sim.player.pos.z).toBeLessThan(-33);
  });

  it('C1. the Sort: off the gantry into the deck far below, out over your head, and across to the first island', () => {
    const sim = quiet();
    at(sim, 0, C.gantry.y, C.gantry.lip + 0.8);
    both(sim, mid(PANELS.flingIn), mid(PANELS.flingOut));
    at(sim, 0, C.gantry.y, C.z0 - 5);
    const ev = leap(sim, mid(PANELS.flingIn), C.gantry.lip);
    expect(went(ev)).toBe(true);
    expect(fellIn(ev)).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(C.one.y, 1);
    expect(sim.player.pos.z).toBeLessThan(C.one.z0);
  });

  it('C1. it can\'t just be jumped', () => {
    const sim = quiet();
    at(sim, 0, C.gantry.y, C.z0 - 5);
    const ev: SimEvent[] = [];
    for (let i = 0; i < 300 && sim.player.pos.z > C.gantry.lip + 0.4; i++) ev.push(...run(sim, DT, { moveZ: 1 }));
    ev.push(...run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true }), ...run(sim, 0.33, { moveZ: 1, jumpHeld: true }));
    ev.push(...run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true }), ...run(sim, 0.3, { moveZ: 1, jumpHeld: true }), ...run(sim, DT, { moveZ: 1, slidePressed: true }), ...run(sim, 1.2, { moveZ: 1 }));
    expect(sim.player.pos.z).toBeGreaterThan(C.one.z0);
  });

  it('C2. the crane: a viewport on it goes with it; step out over the second island', () => {
    const sim = quiet();
    at(sim, 0, C.one.y, -92);
    expect(placed(shoot(sim, mid(PANELS.craneIn), 0), 0)).toBe(true);
    const crane = sim.movers[0].boxes[0];
    for (let i = 0; i < 2400 && mid(crane).z < -104.2; i++) run(sim, DT);
    expect(placed(shoot(sim, mid(crane), 1), 1)).toBe(true);
    for (let i = 0; i < 2400 && mid(crane).z > -135; i++) run(sim, DT);
    expect(sim.viewports!.ports[1]!.at.z).toBeCloseTo(-135, 0);
    expect(went(walkTo(sim, v3(mid(PANELS.craneIn).x, 0, -97), 4, 0.05))).toBe(true);
    run(sim, 1);
    expect(sim.player.pos.y).toBeCloseTo(C.two.y, 1);
    expect(sim.player.pos.z).toBeLessThan(C.two.z0);
    // (Down where it lights up)
    const land = WORKS.sort.signal.land;
    expect(sim.player.pos.x).toBeGreaterThan(land.min.x);
    expect(sim.player.pos.x).toBeLessThan(land.max.x);
  });

  it("C2. ...and there's no way round it: neither of the pit's panels can be got at from the first island, a jump off it, or falling past", () => {
    const sim = quiet(), got = new Set<string>(), t = [0.1, 0.3, 0.5, 0.7, 0.9];
    for (const x of [-9.2, -3, 3, 9.2]) for (const z of [C.one.z0, C.one.z1, C.one.z1 - 6, C.one.z1 - 12, C.one.z1 - 17]) for (const y of [8, 4, 1.6, -2, -5, -9, -14, -20, -27, -34]) {
      if (y < 1.6 && z > C.one.z1 - 1) continue;
      const e = v3(x, C.one.y + y, z);
      for (const [name, b] of [['back', PANELS.deepBack], ['in', PANELS.deepIn]] as const) for (const u of t) for (const w of t) for (const face of [b.min.y, b.max.y]) {
        const d = v3(b.min.x + (b.max.x - b.min.x) * u - e.x, face - e.y, b.min.z + (b.max.z - b.min.z) * w - e.z), l = Math.hypot(d.x, d.y, d.z);
        const r = aimViewport(e, v3(d.x / l, d.y / l, d.z / l), sim.solids, null);
        if (r.ok && Math.abs(r.port.host.min.y - b.min.y) < 0.01 && r.port.n.y) got.add(`${name} from ${e.x},${e.y},${e.z}`);
      }
    }
    expect([...got]).toEqual([]);
  });

  it('C3. the last fling: into the pit, out of the panel as it lines up with the window, and through', () => {
    const sim = quiet();
    at(sim, 0, C.two.y, C.two.z1 + 0.8);
    expect(placed(shoot(sim, mid(PANELS.deepIn), 0), 0)).toBe(true);
    const crane = sim.movers[1].boxes[0];
    for (let i = 0; i < 1200 && Math.abs(mid(crane).x) > 0.01; i++) run(sim, DT);
    expect(placed(shoot(sim, mid(crane), 1), 1)).toBe(true);
    // Off with it; wait for the start of its next stay, less the time it takes to fall
    at(sim, 0, C.two.y, C.two.z1 + 4);
    for (let i = 0, was = 0; i < 2400; i++) { was = mid(crane).x; run(sim, DT); if (was < -5 && mid(crane).x >= -5) break; }
    const ev = leap(sim, mid(PANELS.deepIn), C.two.z1);
    expect(went(ev)).toBe(true);
    expect(fellIn(ev)).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(C.three.y, 1);
  });

  it("C. down on a deck with nothing up, you can still get back: there's a panel you can see from there", () => {
    const up = (from: Vec3, pit: Box, out: Vec3) => {
      const sim = quiet();
      at(sim, from.x, from.y, from.z);
      both(sim, mid(pit), out);
      walkTo(sim, mid(pit), 4, 0.05);
      run(sim, 2.5);
      return sim.player.pos.y;
    };
    expect(up(v3(0, C.deck.y, C.deck.z1 + 0.5), PANELS.flingIn, v3(0, 17.5, C.z0 - 0.2))).toBeCloseTo(C.gantry.y, 1);
    expect(up(v3(2, C.deep.y, C.deep.z1 + 0.5), PANELS.deepIn, mid(PANELS.deepBack))).toBeCloseTo(C.two.y, 1);
  });

  it('D. returns: a shot into a viewport comes out yours, and finds a machine', () => {
    const v = { ports: [null, null], cooldown: 0 } as never as NonNullable<Sim['viewports']>;
    expect(shotThrough(v, v3(), v3(0, 0, -20), DT)).toBeNull();
    const sim = quiet();
    at(sim, 0, D.y, -196);
    both(sim, v3(-15.9, D.y + 1.5, -213), v3(-8, D.y + 1.5, D.z0 - 0.1));
    const foe = sim.enemies.find((e) => e.kind === 'warden' && e.spawn.z < D.z0 && e.spawn.z > D.z1)!;
    foe.alive = true;
    foe.pos = v3(-8, D.y + 1.1, -224);
    foe.stagger = 9;
    sim.enemyShots.push({ pos: v3(-10, D.y + 1.6, -213), vel: v3(-22, 0, 0), ttl: 3, from: foe } as never);
    const hp = foe.hp;
    const ev = run(sim, 1);
    expect(sorter(ev, 'returned').length).toBe(1);
    expect(foe.hp).toBeLessThan(hp);
  });

  it('D. returns: a machine over a viewport in the floor drops in, out over the hole, and it is gone; when they all are, the door opens', () => {
    const sim = quiet();
    const foe = sim.enemies.find((e) => e.kind === 'hopper' && e.spawn.z < D.z0 && e.spawn.z > D.z1)!;
    foe.alive = true;
    foe.stagger = 9;
    at(sim, 0, D.y, -196);
    expect(placed(shoot(sim, mid(PANELS.floors[0]), 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(0, D.y + D.h - 0.2, -212.5), 1), 1)).toBe(true);
    expect(foe.alive).toBe(true);
    foe.pos = v3(-11, D.y + 0.7, -199);
    const ev = run(sim, 5);
    expect(sorter(ev, 'tossed').length).toBe(1);
    expect(foe.alive).toBe(false);
    expect(ev.some((e) => e.type === 'enemyKilled')).toBe(true);
    expect(ev.some((e) => e.type === 'gateOpen' && e.gate === 'gate:returns')).toBe(true);
  });

  /** Only these of the machines in there. */
  const only = (kind: string) => {
    const sim = mission();
    for (const e of sim.enemies) if (e.kind !== kind) e.alive = false;
    return sim;
  };

  it('D. returns: the posts shoot at you all over the room, not by the way in; with your back to its wall, their shots are the end of them', () => {
    const fired = (x: number, z: number) => {
      const sim = only('sentry');
      at(sim, x, D.y, z);
      return run(sim, 5, {}, () => { sim.hp = 28; }).filter((e) => e.type === 'enemyFire').length;
    };
    for (const [x, z] of [[-14, -200], [-9, -193], [-14, -213], [14, -213], [8, -222]]) expect(fired(x, z), `${x},${z}`).toBeGreaterThan(0);
    expect(fired(5, D.z0 - 2.5)).toBe(0);
    const sim = only('sentry'), wall = (x: number) => v3(x, D.y + 1.4, D.z0 - 0.1);
    at(sim, -8, D.y, -197);
    both(sim, wall(-10.5), wall(-5.5));
    at(sim, -10.5, D.y, D.z0 - 1.4);
    const ev = run(sim, 20, {}, () => {
      // Step aside of what's on its way
      const want = sim.enemyShots.some((s) => s.vel.z > 0 && s.pos.z > -208) ? -12.2 : -10.5, d = want - sim.player.pos.x;
      sim.player.pos.x += Math.sign(d) * Math.min(Math.abs(d), 6 * DT);
    });
    expect(ev.filter((e) => e.type === 'enemyKilled').length).toBe(2);
    expect(ev.some((e) => e.type === 'gateOpen' && e.gate === 'gate:returns')).toBe(true);
  });

  it('D. returns: everything on foot in there walks into a viewport in the floor, coming for you', () => {
    for (const kind of ['hopper', 'warden', 'rammer']) {
      const sim = only(kind), foe = sim.enemies.find((e) => e.alive && e.spawn.z < D.z0 && e.spawn.z > D.z1)!;
      for (const e of sim.enemies) if (e !== foe) e.alive = false;
      const f = mid(PANELS.floors[0]);
      at(sim, f.x, D.y, -196);
      both(sim, v3(f.x, D.y, f.z), mid(PANELS.holeOver));
      at(sim, f.x, D.y, f.z + 3);
      foe.pos.x = f.x;
      foe.pos.z = f.z - 6;
      const ev = run(sim, 12, {}, () => { sim.hp = 28; });
      expect(sorter(ev, 'tossed').length, kind).toBeGreaterThan(0);
      expect(foe.alive, kind).toBe(false);
    }
  });

  it('D. returns: no way round it, dropping down the hole: nothing past the room can be got at from under it', () => {
    const past = Object.values(PANELS).flat().filter((b) => b.max.z < E.z0 && b.min.z > H.z0), sim = mission(), got: string[] = [];
    for (const x of [-10, -4.7, 0, 4.7, 10]) for (let z = -206; z > -246; z -= 4) for (let y = -15.5; y > -52; y -= 4)
      for (const b of past) for (const u of [0.1, 0.5, 0.9]) for (const w of [0.1, 0.5, 0.9]) for (const k of [0.05, 0.5, 0.95]) {
        const to = v3(b.min.x + (b.max.x - b.min.x) * u - x, b.min.y + (b.max.y - b.min.y) * w - y, b.min.z + (b.max.z - b.min.z) * k - z), l = Math.hypot(to.x, to.y, to.z);
        const r = aimViewport(v3(x, y, z), v3(to.x / l, to.y / l, to.z / l), sim.solids, null);
        if (r.ok && r.port.host.max.z < E.z0) got.push(`${x},${y},${z} ${JSON.stringify(r.port.at)}`);
      }
    expect(got).toEqual([]);
  });

  it('D. returns: the door stays shut while any of them is up', () => {
    const sim = mission();
    run(sim, 1);
    expect(sim.culled.has('gate:returns')).toBe(false);
    expect(sim.openGates.size).toBe(0);
  });

  it('E. the belt: catch the cube at its end, out of the ceiling onto the plate', () => {
    const sim = quiet();
    const cube = sim.cubes.find((c) => c.home.z === CUBE_HOMES.belt.z)!;
    const start = cube.pos.z;
    let ev = run(sim, 2);
    expect(cube.pos.z).toBeLessThan(start - 3);
    ev = run(sim, 12);
    expect(ev.some((e) => e.type === 'cubeLost')).toBe(true);
    const sim2 = quiet();
    at(sim2, 5, E.y, -245);
    both(sim2, v3(-4.4, PANELS.beltEnd.max.y - 0.4, PANELS.beltEnd.max.z), mid(PANELS.beltCeiling));
    ev = run(sim2, 14);
    expect(ev.some((e) => e.type === 'cubeThrough')).toBe(true);
    expect(ev.some((e) => e.type === 'gateOpen' && e.gate === 'gate:belt')).toBe(true);
  });

  it('F. sorting light: it burns you; bent through your viewports into the eye, it opens the door for good', () => {
    const sim = quiet();
    at(sim, 0, F.y, F.beam + 5);
    both(sim, v3(6.8, F.y + 1.2, F.beam), v3(-2.5, F.y + 5, F.z0 - 0.1));
    const ev = run(sim, LIGHT.charge + 0.5);
    expect(sorter(ev, 'eye').length).toBe(1);
    expect(sim.culled.has('gate:light')).toBe(true);
    sim.clearViewports();
    run(sim, 1);
    expect(sim.culled.has('gate:light')).toBe(true);
    sim.player.pos = v3(0, F.y, F.beam);
    expect(sorter(run(sim, 0.5), 'burnt').length).toBeGreaterThan(0);
  });

  it('G. the gallery: the light, on the crane, goes along every gun post, and into the eye at the end', () => {
    const sim = mission();
    for (const e of sim.enemies) if (e.kind !== 'sentry' || e.spawn.z > G.z0) e.alive = false;
    const posts = sim.enemies.filter((e) => e.alive);
    expect(posts.length).toBe(4);
    at(sim, 4, G.y, G.z0 - 7);
    expect(placed(shoot(sim, mid(PANELS.galleryIn), 0), 0)).toBe(true);
    const crane = sim.movers[2].boxes[0];
    for (let i = 0; i < 4000 && mid(crane).z < -297.01; i++) run(sim, DT, {}, () => { sim.invuln = 9; });
    expect(placed(shoot(sim, mid(crane), 1), 1)).toBe(true);
    const ev = run(sim, 14, {}, () => { sim.invuln = 9; });
    expect(posts.filter((e) => e.alive).length).toBe(0);
    expect(sorter(ev, 'eye').length).toBe(1);
  });

  it('H. the far plane: three ways on, at a run, ahead of it', () => {
    const sim = quiet();
    at(sim, 0, H.y, H.z0 - 2);
    const t0 = sim.time;
    walkTo(sim, v3(-1, 0, -353), 4);
    both(sim, mid(PANELS.planeSlab), v3(-6.9, H.y + 1.5, -350));
    let ev = walkTo(sim, v3(-7.6, 0, -350), 4, 0.05);
    expect(went(ev)).toBe(true);
    ev = run(sim, 0.6);
    expect(sim.player.pos.z).toBeLessThan(H.two.z0);
    // Round the slab, under the beam; the pit, and the beam behind you
    walkTo(sim, v3(2.5, 0, -379), 4);
    walkTo(sim, v3(2.5, 0, H.two.z1 + 0.4), 4, 0.2);
    both(sim, mid(PANELS.planePit), mid(PANELS.planeBeam));
    walkTo(sim, v3(1, 0, -390), 2);
    ev = leap(sim, mid(PANELS.planePit), H.two.z1, 1.6);
    expect(went(ev)).toBe(true);
    expect(fellIn(ev)).toBe(false);
    expect(sim.player.pos.z).toBeLessThan(H.three.z0);
    // The floor here, the ceiling over there
    both(sim, mid(PANELS.planeFloor), mid(PANELS.planeCeiling));
    ev = walkTo(sim, mid(PANELS.planeFloor), 4, 0.05);
    run(sim, 1.2);
    expect(sim.player.pos.z).toBeLessThan(H.four);
    walkTo(sim, v3(4.75, 0, -468), 5);
    walkTo(sim, v3(4.75, 0, I.z0 - 2), 5);
    expect(sim.dying).toBe(0);
    expect(sim.player.pos.z).toBeLessThan(I.z0);
    // A bot does it in this long; the plane takes a deal longer
    expect(sim.time - t0).toBeLessThan(30);
    expect(sim.collapse!.on).toBeTruthy();
  });

  it('H. dawdle, and it has you', () => {
    const sim = quiet();
    at(sim, 0, H.y, H.z0 - 7);
    const ev = run(sim, 14);
    expect(ev.some((e) => e.type === 'caught')).toBe(true);
  });

  it('I. far: round and round till you fall as fast as you can, one on the wall behind you, and out over all of it', () => {
    const sim = quiet();
    at(sim, 0, I.y, I.lip + 5);
    both(sim, mid(PANELS.farFloor), mid(PANELS.farCeiling));
    walkTo(sim, mid(PANELS.farFloor), 4, 0.05);
    run(sim, 2.5);
    expect(sim.player.vel.y).toBeLessThan(-28);
    // Falling, focus, and the magenta one goes up on the wall
    let ok = false;
    for (let i = 0; i < 600 && !ok; i++) {
      look(sim, mid(PANELS.farWall));
      ok = placed(run(sim, DT, { aimHeld: true, blastPressed: i % 40 === 0 }), 1);
    }
    expect(ok).toBe(true);
    const ev = run(sim, 4);
    expect(went(ev)).toBe(true);
    expect(fellIn(ev)).toBe(false);
    expect(sim.player.pos.z).toBeLessThan(I.far);
    expect(sim.player.pos.y).toBeCloseTo(I.farY, 1);
  });
});

describe('REJECTED', () => {
  const met = () => {
    const l = CHAPTERS.depthworks.level, sim = new Sim(l, () => 0.5, [], { tools: BY_THEN });
    at(sim, 0, I.farY, -531);
    expect(sim.champ!.state).toBe('on');
    return sim;
  };

  it('stamps you flat if you stand there; bars the way; a viewport under it, and it is stuck through, and wrenched; enough of that and it is done for', () => {
    const still = met();
    let took = 0;
    const way = CHAPTERS.depthworks.level.champion!.way[0];
    expect(still.solids).toContainEqual(way);
    for (let i = 0; i < 20; i++) { took += run(still, 1).reduce((n, e) => n + (e.type === 'hurt' ? e.amount : e.type === 'shellHit' ? 1 : 0), 0); still.hp = 28; }
    expect(took).toBeGreaterThan(14);

    const sim = met(), c = sim.champ!, pad = mid(PANELS.stamps[0]);
    let stuck = 0, cut = 0;
    for (let n = 0; n < 12 && c.state === 'on'; n++) {
      // One in the floor, one on the wall; stand by the floor's, and when it's marked you there, off
      at(sim, pad.x + 2, I.farY, pad.z);
      both(sim, pad, v3(-I.w + 0.2, I.farY + 1.5, -535));
      for (let i = 0; i < 2000 && !(c.mode === 'mark' && c.t > 0.5); i++) { run(sim, DT, {}, () => { sim.invuln = 9; }); if (c.mode === 'hang') { sim.player.pos = v3(pad.x + 1.1, I.farY + 0.01, pad.z); sim.player.vel = v3(); } }
      sim.player.pos = v3(-I.w + 3, I.farY, -535.6);
      sim.player.yaw = Math.PI / 2;
      for (let i = 0; i < 240 && c.mode !== 'stuck' && c.mode !== 'rest' && c.state === 'on'; i++) run(sim, DT, {}, () => { sim.invuln = 9; });
      if (c.mode !== 'stuck') continue;
      stuck++;
      const hp = c.hp;
      for (let i = 0; i < 3 && c.state === 'on'; i++) { look(sim, c.parts[0].pos); run(sim, DT, { meleePressed: true }); run(sim, 0.3); }
      if (c.hp < hp) cut++;
      for (let i = 0; i < 900 && c.mode === 'stuck' && c.state === 'on'; i++) run(sim, DT, {}, () => { sim.invuln = 9; });
    }
    expect(stuck).toBeGreaterThan(1);
    expect(cut).toBeGreaterThan(0);
    expect(c.state).not.toBe('on');
    run(sim, 3);
    expect(c.state).toBe('done');
    expect(sim.solids).not.toContainEqual(way);
  });
});

describe('focus', () => {
  it('slows it all while you aim in the air, for so long; it comes back on the ground', () => {
    const sim = quiet();
    run(sim, 0.3);
    run(sim, 0.5, { aimHeld: true });
    expect(sim.focus.on).toBe(false);
    run(sim, DT, { jumpPressed: true, jumpHeld: true });
    const t = sim.time;
    run(sim, 0.5, { aimHeld: true });
    expect(sim.focus.on).toBe(true);
    expect(sim.time - t).toBeCloseTo(0.5 * FOCUS.slow, 1);
    expect(sim.focus.left).toBeLessThan(FOCUS.time - 0.4);
    run(sim, 3);
    expect(sim.focus).toEqual({ left: FOCUS.time, on: false });
  });
});

describe('DEPTH', () => {
  /** Through the door (it locks); its intro (the cinematic, the first time: run it through unless `watch`). */
  function hall(watch = false): Sim {
    const sim = mission();
    sim.player.pos = v3(4.75, HALL.y, HALL.z0 + 1.5);
    sim.player.yaw = 0;
    let ev = run(sim, 1.2, { moveZ: 1 });
    ev = [...ev, ...run(sim, 0.6)];
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    if (!watch) run(sim, DEPTH.cine.end + 0.1);
    return sim;
  }

  it('the first time in, a cinematic: it stacks itself up out of the floor, shuts its armour, opens its eye, and sorts you', () => {
    const sim = hall(true);
    expect(sim.cinema).toBe(true);
    const b = sim.boss!;
    const hp = sim.hp + sim.shell;
    const ev = run(sim, DEPTH.cine.end + 0.1);
    expect(ev.filter((e) => e.type === 'depthPlate').map((e) => (e as { i: number }).i)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const order = ev.map((e) => e.type).filter((t) => t === 'depthLid' || t === 'depthEye' || t === 'depthSorted');
    expect(order).toEqual(['depthLid', 'depthEye', 'depthSorted']);
    // The column was beside you, and nothing hurt you
    expect(sim.hp + sim.shell).toBe(hp);
    expect(sim.cinema).toBe(false);
    expect(b.mode).not.toBe('intro');
    expect(Math.hypot(sim.player.pos.x - b.pos.x, sim.player.pos.z - b.pos.z)).toBeGreaterThan(8);
  });

  it('tried again: no cinematic', () => {
    const sim = hall();
    sim.shell = 0;
    sim.hp = 1;
    sim.invuln = 0;
    sim.hurt(50, null, true);
    run(sim, 4);
    sim.player.pos = v3(4.75, HALL.y, HALL.z0 + 1.5);
    sim.player.yaw = 0;
    const ev = [...run(sim, 1.2, { moveZ: 1 }), ...run(sim, 0.6)];
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(false);
  });

  /** A cube dropped through a viewport on the ceiling over its open hatch. */
  function drop(sim: Sim): SimEvent[] {
    const b = sim.boss!;
    const q = QUARTERS[b.depth!.hatch];
    sim.player.pos = v3(-6, HALL.y, HALL.z0 - 6);
    sim.invuln = 100;
    run(sim, 0.3);
    expect(placed(shoot(sim, v3(DEPTH_POS.x + q.x, HALL.y + HALL.h - 0.2, DEPTH_POS.z + q.z), 0), 0)).toBe(true);
    expect(placed(shoot(sim, mid(HALL_FLOOR[0]), 1), 1)).toBe(true);
    const c = sim.cubes.find((k) => k.home.x === CHUTES[0].x && k.home.z === CHUTES[0].z)!;
    c.held = false;
    c.pos = v3(-11, HALL.y + 2, HALL.z0 - 6);
    c.vel = v3();
    return run(sim, 3, {}, () => { sim.invuln = 100; });
  }

  it("can't be hurt by anything you have; a cube on its armour, or on a shut hatch, is thrown off", () => {
    const sim = hall();
    const b = sim.boss!;
    expect(b.mode).not.toBe('stuck');
    const hp = b.hp;
    const ev = drop(sim);
    expect(ev.some((e) => e.type === 'depthClang')).toBe(true);
    expect(b.hp).toBe(hp);
  });

  it('a cube through the ceiling onto its open hatch is a hit; the hatch moves on', () => {
    const sim = hall();
    const b = sim.boss!;
    for (let i = 0; i < 2; i++) {
      // Wait for it to attack and open up
      for (let k = 0; k < 40 && !hatchOpen(b); k++) run(sim, 0.25, {}, () => { sim.invuln = 100; });
      expect(hatchOpen(b)).toBe(true);
      const was = b.depth!.hatch;
      const ev = drop(sim);
      expect(ev.some((e) => e.type === 'depthHit')).toBe(true);
      expect(b.depth!.hatch).toBe((was + 1) % 4);
    }
    expect(b.hp).toBe(4);
    expect(depthAct(b)).toBe(2);
  });

  it("its ceiling's steel but for a panel over each quarter of its top: a viewport anywhere in one drops a cube on that quarter", () => {
    const sim = hall();
    sim.invuln = 100;
    // Off the panels, the ceiling won't take one
    const e0 = shoot(sim, v3(-12, HALL.y + HALL.h - 0.1, HALL.z0 - 10), 0);
    expect(e0.some((e) => e.type === 'viewportFizzle')).toBe(true);
    CEILING_TILES.forEach((t, i) => {
      const q = QUARTERS[i];
      // Each panel's right over its quarter, and smaller than it
      expect((t.min.x + t.max.x) / 2).toBeCloseTo(DEPTH_POS.x + q.x);
      expect((t.min.z + t.max.z) / 2).toBeCloseTo(DEPTH_POS.z + q.z);
      // Aimed at its corner, the viewport still sits within the quarter, a cube's width in
      sim.player.pos = v3(-6, HALL.y, HALL.z0 - 6);
      run(sim, 0.3, {}, () => { sim.invuln = 100; });
      const ev = shoot(sim, v3(t.min.x + 0.05, t.min.y, t.min.z + 0.05), 0);
      expect(placed(ev, 0)).toBe(true);
      const at = sim.viewports!.ports[0]!.at;
      expect(Math.abs(at.x - (DEPTH_POS.x + q.x))).toBeLessThan(DEPTH.half / 2 - 0.4);
      expect(Math.abs(at.z - (DEPTH_POS.z + q.z))).toBeLessThan(DEPTH.half / 2 - 0.4);
    });
  });


  const act2 = (sim: Sim, hp: number) => { const b = sim.boss!; b.hp = hp; b.mode = 'idle'; b.t = 0; b.depth!.attacks = 0; return b; };

  it('act two: it shuts its hatch for good; its own light, sent round behind it, is a hit; two and it opens right up', () => {
    const sim = hall();
    const b = act2(sim, 4);
    for (let n = 0; n < 2; n++) {
      let hit = false;
      for (let tries = 0; tries < 6 && !hit; tries++) {
        for (let i = 0; i < 4000 && b.mode !== 'gaze'; i++) run(sim, DT, {}, () => { sim.invuln = 9; });
        expect(b.mode).toBe('gaze');
        // Your back to a panel on the west wall, one of them behind you, the other across the hall behind it
        const mine = mid(HALL_WALLS[0]), far = mid(HALL_WALLS[3]);
        at(sim, 8, HALL.y, HALL.z0 - 4);
        expect(placed(shoot(sim, v3(HALL.x1 - 0.2, HALL.y + 2, far.z), 1), 1)).toBe(true);
        at(sim, mine.x + 1.6, HALL.y, mine.z);
        expect(placed(shoot(sim, v3(HALL.x0 + 0.2, HALL.y + 1.2, mine.z), 0), 0)).toBe(true);
        const ev = run(sim, 5, {}, () => { sim.invuln = 9; });
        hit = ev.some((e) => e.type === 'depthHit');
      }
      expect(hit, `hit ${n}`).toBe(true);
    }
    expect(b.hp).toBe(2);
    expect(depthAct(b)).toBe(3);
  });

  it('its light burns you, if you stand there; without your viewports it never finds its own lens', () => {
    const sim = hall();
    const b = act2(sim, 4);
    at(sim, -10, HALL.y, HALL.z0 - 10);
    sim.clearViewports();
    const ev = run(sim, 25);
    expect(ev.some((e) => e.type === 'depthLight' && e.what === 'lit')).toBe(true);
    expect(sorter(ev, 'burnt').length).toBeGreaterThan(0);
    expect(b.hp).toBe(4);
    void eyeAt; void lensAt;
  });

  it("act three: you're the heaviest thing there: a drop from the ceiling won't do it, round and round first will", () => {
    const sim = hall();
    const b = act2(sim, 2);
    const wait = () => { for (let i = 0; i < 6000 && !(hatchOpen(b) && b.t < 0.5); i++) run(sim, DT, {}, () => { sim.invuln = 9; }); expect(hatchOpen(b)).toBe(true); };
    /** In by the first corner's floor, `loops` seconds round, then the ceiling one over the tower. */
    const dive = (loops: number): SimEvent[] => {
      wait();
      at(sim, HALL_FLOOR[0].min.x + 5.5, HALL.y, mid(HALL_FLOOR[0]).z - 2.5);
      expect(placed(shoot(sim, mid(HALL_FLOOR[0]), 0), 0)).toBe(true);
      const over = loops ? mid(HALL_OVER[0]) : mid(CEILING_TILES[0]);
      expect(placed(shoot(sim, v3(over.x, over.y - 0.1, over.z), 1), 1)).toBe(true);
      const ev = walkTo(sim, mid(HALL_FLOOR[0]), 3, 0.05);
      if (loops) {
        ev.push(...run(sim, loops, {}, () => { sim.invuln = 9; }));
        for (let i = 0, ok = false; i < 600 && !ok; i++) {
          look(sim, v3(mid(CEILING_TILES[0]).x, HALL.y + HALL.h - 0.2, mid(CEILING_TILES[0]).z));
          const e2 = run(sim, DT, { aimHeld: true, blastPressed: i % 40 === 0 });
          ev.push(...e2);
          ok = placed(e2, 1);
        }
      }
      ev.push(...run(sim, 2.5, {}, () => { sim.invuln = 9; }));
      return ev;
    };
    const slow = dive(0);
    expect(slow.some((e) => e.type === 'depthShrug')).toBe(true);
    expect(b.hp).toBe(2);
    b.mode = 'idle';
    b.t = 0;
    expect(dive(2).some((e) => e.type === 'depthDived')).toBe(true);
    expect(b.hp).toBe(1);
    const last = dive(2);
    expect(last.some((e) => e.type === 'bossDefeated')).toBe(true);
    const ev = [...last, ...run(sim, DEPTH.dyingTime + 0.2)];
    expect(ev.filter((e) => e.type === 'depthShed').map((e) => (e as { i: number }).i)).toEqual([7, 6, 5, 4, 3, 2, 1, 0]);
    expect(ev.some((e) => e.type === 'depthDown')).toBe(true);
    expect(b.mode).toBe('dead');
  });

  it('up on its top while its hatch is shut, it shrugs you off, back down to the floor (and it hurts)', () => {
    const sim = hall();
    const b = sim.boss!;
    sim.invuln = 0;
    const hp = sim.hp + sim.shell;
    sim.player.pos = v3(b.pos.x + 0.5, depthTop(b) + 0.5, b.pos.z + 0.3);
    sim.player.vel = v3();
    const ev = run(sim, 2.5);
    expect(ev.some((e) => e.type === 'depthShrug')).toBe(true);
    expect(sim.hp + sim.shell).toBeLessThan(hp);
    expect(sim.player.pos.y).toBeCloseTo(HALL.y, 1);
  });
});

describe('the level', () => {
  const blocks = MISSION8_DEPTH.blocks;
  const solidAt = (p: Vec3) => blocks.some((b) => !b.glass && p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);

  it('every checkpoint is on solid ground, in the clear', () => {
    for (const cp of MISSION8_DEPTH.checkpoints) {
      expect(solidAt(v3(cp.spawn.x, cp.spawn.y - 0.5, cp.spawn.z)), `under ${cp.spawn.z}`).toBe(true);
      expect(solidAt(v3(cp.spawn.x, cp.spawn.y + 1, cp.spawn.z)), `at ${cp.spawn.z}`).toBe(false);
    }
  });

  it('every machine and pick-up is in the clear, over a floor', () => {
    for (const e of [...MISSION8_DEPTH.enemies, ...MISSION8_DEPTH.pickups]) {
      expect(solidAt(e.pos), `in ${e.pos.x},${e.pos.z}`).toBe(false);
      if (!('kind' in e) || e.kind !== 'drone') expect(solidAt(v3(e.pos.x, e.pos.y - 1.2, e.pos.z)), `under ${e.pos.x},${e.pos.z}`).toBe(true);
    }
  });

  it('every doorway has a floor, joined to the floors either side', () => {
    const doorways = blocks.filter((b) => b.kind === 'floor' && b.max.x - b.min.x === 2.5 && b.max.z - b.min.z === 1);
    expect(doorways.length).toBe(9);
    for (const d of doorways) for (const x of [3.6, 4.75, 5.9]) for (const z of [d.max.z + 0.2, d.min.z - 0.2]) expect(solidAt(v3(x, d.max.y - 0.1, z)), `${x}, ${d.max.y}, ${z}`).toBe(true);
  });

  it('everything said has its lines', () => {
    for (const t of MISSION8_DEPTH.triggers!) if (t.id !== 'plane') expect(DEPTHWORKS[t.id]?.length, t.id).toBeGreaterThan(0);
  });

  it('a panel is only ever a thin sheet on a wall, a floor or a ceiling', () => {
    for (const b of blocks.filter((k) => k.screen)) expect(Math.min(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)).toBeLessThan(0.35);
    expect(CHUTES.length).toBe(4);
    expect(QUARTERS.length).toBe(4);
    expect(Object.keys(CRANES).length).toBe(3);
    // The light, left alone, finds neither eye
    for (const l of SORTER.lights) expect(castLight(l.from, l.dir, blocks, null, SORTER.eyes).eye).toBe(-1);
  });
});
