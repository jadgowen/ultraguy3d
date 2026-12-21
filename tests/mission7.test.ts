// Mission 7: NEAR PLANE. The world's edge collapsing behind you, CLIP's walls (and the ways past them),
// CLIP on its crumbling island, and the Clip Dash you get for beating it.
import { describe, expect, it } from 'vitest';
import { SHOT } from '../src/game/shots';
import { type Boss, damageBoss } from '../src/game/boss';
import { CLIP, type ClipCopy, clipCentre, clipTangible, copiesLeft, copyCentre, popCopy } from '../src/game/clip';
import { CLIP_DASH, createClipDash, stepClipDash, tryClipDash } from '../src/game/clipdash';
import { COLLAPSE, clipBox, createCollapse, resetCollapse, stepCollapse } from '../src/game/collapse';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { stepEnemyShot } from '../src/game/enemies';
import type { Block } from '../src/game/level';
import { LINE, clearLine } from '../src/game/line';
import { type PlayerInput, SLIDE_BODY, createPlayer, stepPlayer } from '../src/game/player';
import { CLIP_WALL, type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS, TOOLS } from '../src/game/tools';
import { CEILING, HIGH, PYLONS, PYLON_ANCHORS, TOWER, TUNNEL, EDGE_END, EDGE_START, ISLAND_MID, ISLETS, ISLET_ANCHORS, ISLET_GAP, MISSION7, PILLAR, RAVINE_ANCHOR, SWING_ANCHOR, TILES, WALLS } from '../src/levels/mission7';
import { CHAPTERS } from '../src/levels/index';
import { FIT, HAULER, MISSION7 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: readonly string[] = ALL_TOOLS.filter((t) => t !== 'clipDash')) {
  const sim = new Sim(MISSION7, () => 0.5, [], { tools: tools as never });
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

describe('the collapse', () => {
  const spec = { start: 16, end: -100, trigger: 'edge' };

  it("doesn't move until it's set off; then comes on, faster when you're far ahead, and stops at the end", () => {
    const c = createCollapse(spec);
    stepCollapse(c, 1, 0);
    expect(c.z).toBe(16);
    c.on = true;
    stepCollapse(c, 1, 10);
    expect(c.z).toBeCloseTo(16 - COLLAPSE.speed);
    const before = c.z;
    stepCollapse(c, 1, before - COLLAPSE.catchUp - 5);
    expect(before - c.z).toBeCloseTo(COLLAPSE.speed * COLLAPSE.fast);
    for (let i = 0; i < 100; i++) stepCollapse(c, 1, -200);
    expect(c.z).toBe(-100);
  });

  it('cuts boxes at the front: gone past it, cut short across it, untouched before it', () => {
    const c = { ...createCollapse(spec), z: 0, on: true };
    expect(clipBox(c, { min: v3(0, 0, 1), max: v3(1, 1, 3) })).toBeNull();
    expect(clipBox(c, { min: v3(0, 0, -2), max: v3(1, 1, 2) })!.max.z).toBe(0);
    const whole = { min: v3(0, 0, -4), max: v3(1, 1, -1) };
    expect(clipBox(c, whole)).toBe(whole);
  });

  it('back at a checkpoint, it drops back behind you and waits (never further back than it started)', () => {
    const c = { ...createCollapse(spec), z: -40, on: true };
    resetCollapse(c, -50);
    expect(c.z).toBe(-50 + COLLAPSE.lead);
    expect(c.wait).toBe(COLLAPSE.grace);
    resetCollapse(c, 10);
    expect(c.z).toBe(16);
  });

  it('in the mission: walking out of the town square sets it off, and the world behind it is cut away', () => {
    const sim = mission();
    expect(sim.collapse!.on).toBe(false);
    sim.player.pos = v3(0, 0, 163);
    const ev = run(sim, 0.1);
    expect(ev.some((e) => e.type === 'collapseStart')).toBe(true);
    expect(ev.find((e) => e.type === 'trigger' && e.id === 'edge')).toBeDefined();
    run(sim, 3); // standing still: it's coming through the square
    expect(sim.collapse!.z).toBeLessThan(EDGE_START - 10);
    expect(sim.collapse!.z).toBeGreaterThan(168);
    expect(solidAt(sim.solids, v3(0, -0.5, 198))).toBe(false); // the houses at the back of the square
    expect(solidAt(sim.solids, v3(0, -0.5, sim.collapse!.z - 1))).toBe(true);
  });

  it('caught by it: hurt, and back at the last checkpoint with it behind you again', () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, -46);
    run(sim, 0.1); // the first checkpoint
    sim.collapse!.on = true;
    sim.collapse!.z = -45.9;
    const hp = sim.hp + sim.shell;
    const ev = run(sim, 0.2);
    expect(ev.some((e) => e.type === 'caught')).toBe(true);
    expect(sim.hp + sim.shell).toBe(hp - COLLAPSE.damage);
    expect(sim.player.pos.z).toBeCloseTo(-46);
    expect(sim.collapse!.z).toBeCloseTo(-46 + COLLAPSE.lead);
    expect(solidAt(sim.solids, v3(0, -0.5, -40))).toBe(true); // the causeway's back
  });

  it("stops short of the island: the landing and the island are never cut", () => {
    for (const b of MISSION7.blocks) if (b.group?.startsWith('tile')) expect(b.max.z).toBeLessThanOrEqual(EDGE_END);
    expect(MISSION7.collapse!.end).toBe(EDGE_END);
  });
});

describe("CLIP's walls", () => {
  it("aren't there until CLIP puts them there, ahead of you", () => {
    const sim = mission();
    const mid = (b: Box) => v3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
    expect(solidAt(sim.solids, mid(WALLS.slide))).toBe(false);
    sim.player.pos = v3(0, 0, -35);
    const ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'clipWall')).toMatchObject({ group: `${CLIP_WALL}0` });
    expect(solidAt(sim.solids, mid(WALLS.slide))).toBe(true);
  });

  it('the first: too low to walk under, high enough to slide under', () => {
    expect(WALLS.slide.min.y).toBeLessThan(1.7);
    expect(WALLS.slide.min.y).toBeGreaterThan(SLIDE_BODY.hi.y);
    const p = createPlayer(v3(0, 0, -38));
    const floor: Box = { min: v3(-3, -1, -56), max: v3(3, 0, -33) };
    const wall = { ...WALLS.slide, kind: 'wall' as const };
    const fwd: PlayerInput = { moveX: 0, moveZ: 1, jumpHeld: false, jumpPressed: false };
    for (let i = 0; i < 120; i++) stepPlayer(p, fwd, DT, [floor, wall]);
    expect(p.pos.z).toBeGreaterThan(-42); // walked into it
    for (let i = 0; i < 120; i++) stepPlayer(p, { ...fwd, slidePressed: i === 0 }, DT, [floor, wall]);
    expect(p.pos.z).toBeLessThan(-42); // slid under
  });

  it('the second: too high to double jump, but the Ray Line clears it from a few steps back', () => {
    expect(WALLS.swing.max.y - WALLS.swing.min.y).toBeGreaterThan(3.1);
    const wall = [WALLS.swing];
    expect(clearLine(v3(0, 7.55, -64), SWING_ANCHOR, wall)).toBe(true);
    expect(SWING_ANCHOR.z).toBeLessThan(WALLS.swing.min.z - 2); // you let go past it
  });

  it('the third: a ledge goes round it', () => {
    const ledge = MISSION7.blocks.find((b) => b.min.x > WALLS.round.max.x && b.min.z < WALLS.round.min.z && b.max.z > WALLS.round.max.z);
    expect(ledge).toBeDefined();
  });
});

describe('the Clip Dash', () => {
  const floor: Box = { min: v3(-20, -1, -20), max: v3(20, 0, 20) };
  const glitch: Block = { kind: 'wall', glitch: true, min: v3(-3, 0, -3.2), max: v3(3, 4, -3) };
  const air = (): ReturnType<typeof createPlayer> => {
    const p = createPlayer(v3(0, 1.5, 0));
    p.vel.y = 3;
    return p;
  };

  it('only in mid-air, and once a jump', () => {
    const c = createClipDash();
    const ground = createPlayer(v3(0, 0, 0));
    ground.grounded = true;
    expect(tryClipDash(c, ground, { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, slidePressed: true })).toBe(false);
    const p = air();
    expect(tryClipDash(c, p, { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, slidePressed: true })).toBe(true);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(CLIP_DASH.speed);
    p.dash = 0;
    expect(tryClipDash(c, p, { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, slidePressed: true })).toBe(false);
    p.grounded = true;
    stepClipDash(c, p, DT, []);
    expect(c.used).toBe(false);
  });

  it('in the sim: through a glitch wall, never stopping inside it', () => {
    const level = { ...MISSION7, blocks: [{ kind: 'floor' as const, ...floor }, glitch], enemies: [], boss: null, triggers: [], collapse: undefined, checkpoints: [], pickups: [], anchors: [], notes: [], spawn: v3(0, 0, 0) };
    const sim = new Sim(level, () => 0.5, [], { tools: ['clipDash', 'springBoots'] });
    const blocked = new Sim(level, () => 0.5, [], { tools: ['springBoots'] });
    for (const s of [sim, blocked]) {
      run(s, 0.3);
      run(s, 0.05, { jumpPressed: true, jumpHeld: true });
      run(s, 1 / 120, { slidePressed: true, jumpHeld: true });
      run(s, 1);
    }
    expect(sim.player.pos.z).toBeLessThan(-3.6);
    expect(blocked.player.pos.z).toBeGreaterThan(-3);
  });

  it('shots go through you while it lasts', () => {
    const level = { ...MISSION7, blocks: [{ kind: 'floor' as const, ...floor }], enemies: [], boss: null, triggers: [], collapse: undefined, checkpoints: [], pickups: [], anchors: [], notes: [], spawn: v3(0, 0, 0) };
    const sim = new Sim(level, () => 0.5, [], { tools: ['clipDash'] });
    run(sim, 0.3);
    run(sim, 0.05, { jumpPressed: true, jumpHeld: true });
    sim.player.yaw = Math.PI / 2; // dash off sideways, across the shot
    run(sim, 1 / 120, { slidePressed: true, jumpHeld: true });
    const c = sim.chest();
    sim.enemyShots.push({ pos: v3(c.x, c.y, c.z - 0.5), vel: v3(0, 0, 10), life: 2 });
    const hp = sim.hp;
    run(sim, 0.05);
    expect(sim.hp).toBe(hp);
  });

  it("is CLIP's to give", () => {
    expect(TOOLS.clipDash.name).toBe('CLIP DASH');
    expect(ALL_TOOLS).toContain('clipDash');
  });
});

describe('CLIP', () => {
  /** On the island; the first time, its cinematic plays out first. */
  function fight(sim = mission()) {
    sim.player.pos = v3(TILES[14].x, TILES[14].y, TILES[14].z);
    let ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'CLIP' });
    ev = run(sim, sim.cinema ? CLIP.cine.end : CLIP.introTime);
    expect(sim.boss!.mode).not.toBe('intro');
    return sim;
  }
  /** Holding still (its copies, mid-split, too): it's easier to test what it does that way. */
  const still = (b: Boss) => {
    b.mode = 'idle';
    b.t = -1000;
    b.invuln = 0;
  };
  /** Aims you at a point. */
  function aimAt(sim: Sim, at: Vec3) {
    const e = sim.eye();
    const dx = at.x - e.x, dy = at.y - e.y, dz = at.z - e.z;
    sim.player.yaw = Math.atan2(-dx, -dz);
    sim.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  }
  /** Shoots a copy down (it's held still while the shot gets there). */
  function shoot(sim: Sim, k: ClipCopy) {
    const freeze = () => {
      for (const q of sim.boss!.clip!.copies) {
        q.act = 'drift';
        q.t = 0;
        q.target = { ...q.pos };
      }
    };
    freeze();
    run(sim, SHOT.cooldown + DT); // (the rifle's ready again)
    freeze();
    // A clear shot: stand a few metres off it, toward the island's middle (there are walls about now)
    const mid = sim.boss!.clip!.home;
    const dx = mid.x - k.pos.x, dz = mid.z - k.pos.z, l = Math.hypot(dx, dz) || 1;
    sim.player.pos = { x: k.pos.x + (dx / l) * 2.5, y: k.pos.y, z: k.pos.z + (dz / l) * 2.5 };
    sim.player.vel = { x: 0, y: 0, z: 0 };
    aimAt(sim, copyCentre(k));
    const ev = run(sim, DT, { firePressed: true, fireHeld: true });
    for (let i = 0; i < 60 && k.alive; i++) {
      freeze();
      ev.push(...run(sim, DT));
    }
    return ev;
  }

  it('the first time in, a cinematic: you a few steps onto the island facing it; a retry goes straight to the fight', () => {
    const sim = mission();
    sim.player.pos = v3(TILES[2].x, TILES[2].y, TILES[2].z);
    run(sim, 0.1);
    expect(sim.cinema).toBe(true);
    const b = sim.boss!;
    const h = b.clip!.home;
    expect(Math.hypot(sim.player.pos.x - h.x, sim.player.pos.z - h.z)).toBeCloseTo(7, 1);
    run(sim, CLIP.cine.build[0] - 0.2);
    expect(b.fade).toBe(0); // not rendered in yet
    run(sim, CLIP.cine.end - CLIP.cine.build[0] + 0.3);
    expect(sim.cinema).toBe(false);
    expect(b.mode).not.toBe('intro');
    sim.hurt(100, null, true);
    run(sim, 2.5);
    fight(sim);
  });

  it('flickered out, shots go straight through it; solid, they hit', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'phase';
    expect(clipTangible(b)).toBe(false);
    expect(damageBoss(b, 4, 'buster', clipCentre(b))).toBe('ignored');
    b.mode = 'idle';
    expect(damageBoss(b, 2, 'buster', clipCentre(b))).toBe('hit');
  });

  it('its glitch shots go through walls', () => {
    const wall: Box = { min: v3(-2, 0, -1), max: v3(2, 3, -0.5) };
    const target: Box = { min: v3(-0.35, 0, -4), max: v3(0.35, 1.7, -3.3) };
    const solid = { pos: v3(0, 1, 2), vel: v3(0, 0, -12), life: 2 };
    const glitch = { ...solid, pos: v3(0, 1, 2), phase: true };
    let r: string | null = null;
    for (let i = 0; i < 120 && !r; i++) r = stepEnemyShot(solid, DT, [wall], target);
    expect(r).toBe('wall');
    r = null;
    for (let i = 0; i < 120 && !r; i++) r = stepEnemyShot(glitch, DT, glitch.phase ? [] : [wall], target);
    expect(r).toBe('player');
  });

  it('a streak at you, then it stalls: open', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'dash';
    b.t = 0;
    const ev = run(sim, CLIP.dashWind[0] + CLIP.dashTime + 0.1);
    expect(ev.some((e) => e.type === 'clipStreak')).toBe(true);
    expect(b.mode).toBe('dazed');
    expect(clipTangible(b)).toBe(true);
  });

  it("won't go below its next split till it's split; then it rises into its box and copies itself, and nothing gets through", () => {
    const sim = fight();
    const b = sim.boss!;
    still(b);
    b.hp = CLIP.splits[0] + 1;
    expect(damageBoss(b, 4, 'buster', clipCentre(b))).toBe('hit');
    expect(b.hp).toBe(CLIP.splits[0]);
    b.invuln = 0;
    expect(damageBoss(b, 4, 'buster', clipCentre(b))).toBe('deflected');
    b.t = 0;
    const ev = run(sim, 0.1);
    const split = ev.find((e) => e.type === 'clipSplit');
    expect(split && 'to' in split && split.to.length).toBe(CLIP.copies[0]);
    expect(b.mode).toBe('split');
    expect(clipTangible(b)).toBe(false);
    run(sim, 1.6);
    expect(b.pos.y).toBeGreaterThan(b.clip!.floorY + CLIP.rise - 0.3);
    expect(b.clip!.copies.every((k) => k.act !== 'fly')).toBe(true);
  });

  it('one shot pops a copy; pop them all and they slam back together: a shockwave (jump it), and it falls dazed and open', () => {
    const sim = fight();
    const b = sim.boss!;
    still(b);
    b.hp = CLIP.splits[0];
    b.t = 0;
    run(sim, 1.5);
    expect(b.mode).toBe('split');
    const popped = [];
    for (const k of [...b.clip!.copies]) popped.push(...shoot(sim, k).filter((e) => e.type === 'copyPopped'));
    expect(popped.map((e) => 'left' in e && e.left)).toEqual(Array.from({ length: CLIP.copies[0] }, (_, i) => CLIP.copies[0] - 1 - i));
    expect(b.hp).toBe(CLIP.splits[0]); // the copies take nothing off it
    const ev = run(sim, CLIP.mergeDrop + 0.05);
    expect(ev.some((e) => e.type === 'clipMerged')).toBe(true);
    expect(b.pos.y).toBeCloseTo(b.clip!.floorY);
    // Its shockwave: a jump as it gets to you clears it
    const hp = sim.hp + sim.shell;
    const shock = b.clip!.shocks[0];
    const far = Math.hypot(sim.player.pos.x - shock.centre.x, sim.player.pos.z - shock.centre.z);
    while (shock.r < far - 2.5) run(sim, DT);
    run(sim, DT, { jumpPressed: true, jumpHeld: true });
    run(sim, 1.4, { jumpHeld: true });
    expect(sim.hp + sim.shell).toBe(hp);
    expect(b.mode).toBe('dazed');
    expect(clipTangible(b)).toBe(true);
    expect(b.clip!.stallFor).toBe(CLIP.merged[0]);
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster', clipCentre(b))).toBe('hit');
  });

  it('standing still, the shockwave catches you', () => {
    const sim = fight();
    const b = sim.boss!;
    still(b);
    b.mode = 'merge';
    b.t = 0;
    const hp = sim.hp + sim.shell;
    run(sim, 1.6);
    expect(sim.hp + sim.shell).toBe(hp - CLIP.shockDamage);
  });

  it("too slow, and it copies one back", () => {
    const sim = fight();
    const b = sim.boss!;
    still(b);
    b.hp = CLIP.splits[0];
    b.t = 0;
    run(sim, 1.5);
    shoot(sim, b.clip!.copies[0]);
    expect(copiesLeft(b)).toBe(CLIP.copies[0] - 1);
    const ev = run(sim, CLIP.recopy[0] + 0.2);
    expect(ev.some((e) => e.type === 'clipRecopy')).toBe(true);
    expect(copiesLeft(b)).toBe(CLIP.copies[0]);
  });

  it('three splits, more copies each time, and only then can it go down', () => {
    const sim = fight();
    const b = sim.boss!;
    for (let i = 0; i < CLIP.splits.length; i++) {
      still(b);
      b.hp = CLIP.splits[i];
      b.t = 0;
      const ev = run(sim, 0.1);
      const split = ev.find((e) => e.type === 'clipSplit');
      expect(split && 'to' in split && split.to.length).toBe(CLIP.copies[i]);
      for (const k of b.clip!.copies) popCopy(b, k);
      run(sim, CLIP.mergeTime + 0.1);
      expect(b.mode).toBe('dazed');
    }
    b.invuln = 0;
    b.hp = 0.1;
    expect(damageBoss(b, 1, 'buster', clipCentre(b))).toBe('killed');
  });

  it('its echo: markers down the path you just ran, going off oldest first; stand on one and it hurts', () => {
    const sim = fight();
    const b = sim.boss!;
    const c = b.clip!;
    still(b);
    const path = Array.from({ length: 12 }, (_, i) => v3(TILES[13].x - 3 + i * 0.5, TILES[13].y, TILES[13].z));
    const go = () => {
      run(sim, CLIP.trailEvery * 2); // (it keeps sampling: the path's laid fresh each time)
      c.trail = path.map((p) => ({ ...p }));
      c.trailT = 100;
      b.mode = 'echo';
      b.t = 0;
      const ev = run(sim, CLIP.echoWind + CLIP.echoWarn + CLIP.echoGap * 12 + 0.5);
      return ev;
    };
    sim.player.pos = v3(TILES[28].x, TILES[28].y, TILES[28].z); // well off it
    let hp = sim.hp + sim.shell;
    let ev = go();
    const pops = ev.filter((e) => e.type === 'echoPop');
    expect(pops.length).toBe(12);
    expect(pops[0]).toMatchObject({ at: path[0], hit: false });
    expect(sim.hp + sim.shell).toBe(hp);
    expect(ev.some((e) => e.type === 'clipEcho')).toBe(true);
    // On the path: caught
    sim.player.pos = { ...path[6] };
    hp = sim.hp + sim.shell;
    ev = go();
    expect(ev.some((e) => e.type === 'echoPop' && e.hit)).toBe(true);
    expect(sim.hp + sim.shell).toBeLessThan(hp);
  });

  it('the grid: half the island, a checkerboard, lights up and blinks out; the other half holds you', () => {
    const sim = fight();
    const b = sim.boss!;
    const c = b.clip!;
    still(b);
    c.splits = 2;
    b.hp = CLIP.splits[1];
    // You on one half, the other half going
    const safe = c.tiles[16], doomed = c.tiles[17]; // (row 2: no walls on them)
    expect(safe.parity).not.toBe(doomed.parity);
    sim.player.pos = { ...safe.centre };
    b.mode = 'grid';
    b.t = 0;
    c.gridLeft = 1;
    c.fired = doomed.parity;
    let ev = run(sim, 0.05);
    const lit = ev.find((e) => e.type === 'gridLit');
    expect(lit && 'groups' in lit && lit.groups).toContain(doomed.group);
    expect(lit && 'groups' in lit && lit.groups).not.toContain(safe.group);
    run(sim, CLIP.gridWarn);
    expect(sim.culled.has(doomed.group)).toBe(true);
    expect(sim.culled.has(safe.group)).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(safe.centre.y, 1);
    ev = run(sim, CLIP.gridOut + 0.1);
    expect(ev.some((e) => e.type === 'restored' && e.group === doomed.group)).toBe(true);
    expect(sim.culled.has(doomed.group)).toBe(false);
  });

  it("the grid, standing on the wrong half: down you go", () => {
    const sim = fight();
    const b = sim.boss!;
    const c = b.clip!;
    still(b);
    const doomed = c.tiles[16];
    sim.player.pos = { ...doomed.centre };
    b.mode = 'grid';
    b.t = 0;
    c.gridLeft = 1;
    c.fired = doomed.parity;
    run(sim, CLIP.gridWarn + 0.5);
    expect(sim.player.pos.y).toBeLessThan(doomed.centre.y - 1);
  });

  it('low down, the grid goes twice: one half, then the other, never both out at once', () => {
    const sim = fight();
    const b = sim.boss!;
    const c = b.clip!;
    still(b);
    c.splits = 3;
    b.hp = 5;
    b.mode = 'grid';
    b.t = 0;
    c.gridLeft = 2;
    c.fired = 0;
    const out = new Set<number>();
    for (let i = 0; i < Math.round((CLIP.gridWarn + CLIP.gridOut) * 2.5 / DT); i++) {
      run(sim, DT);
      const parities = new Set(c.tiles.filter((t) => t.out > 0).map((t) => t.parity));
      expect(parities.size).toBeLessThan(2);
      for (const p of parities) out.add(p);
    }
    expect([...out].sort()).toEqual([0, 1]);
    expect(b.mode).not.toBe('grid');
  });

  it('the island crumbles from the outside in, a tile at a time, never under you, never below its core', () => {
    const sim = fight();
    const b = sim.boss!;
    sim.hp = 1e6; // (it's busy out there)
    const ev = run(sim, 260);
    const fell = ev.filter((e) => e.type === 'culled' && e.group.startsWith('tile'));
    expect(fell.length).toBe(TILES.length - CLIP.keep);
    expect(ev.filter((e) => e.type === 'tileShake').length).toBe(fell.length);
    const left = b.clip!.tiles.filter((t) => t.state === 'here');
    expect(left.length).toBe(CLIP.keep);
    // The core's what's left: the middle tiles
    const mid = ISLAND_MID;
    for (const t of left) expect(Math.hypot(t.centre.x - mid.x, t.centre.z - mid.z)).toBeLessThan(11);
  });

  it('a wide island (8 by 8 tiles, walls about it) and three islets off it, a running double jump away, an anchor over each gap', () => {
    expect(TILES.length).toBe(64 + 12);
    const walls = MISSION7.blocks.filter((k) => k.kind === 'block' && k.group?.startsWith('tile'));
    expect(walls.length).toBeGreaterThanOrEqual(12);
    for (const [i, m] of ISLETS.entries()) {
      const a = ISLET_ANCHORS[i];
      // The anchor's over the gap, between the island and the islet
      expect(Math.min(Math.abs(a.x - m.x), Math.abs(a.z - m.z))).toBeLessThan(0.01);
      expect(Math.hypot(a.x - m.x, a.z - m.z)).toBeCloseTo(3 + ISLET_GAP / 2);
    }
    expect(MISSION7.anchors).toEqual(expect.arrayContaining(ISLET_ANCHORS));
    // Run west off the island's edge, jump, double jump: you land on the west islet
    const sim = fight();
    still(sim.boss!);
    sim.player.pos = v3(-6, TILES[0].y, ISLAND_MID.z);
    sim.player.yaw = Math.PI / 2; // facing west
    for (let i = 0; i < 240 && sim.player.pos.x > -11.4; i++) run(sim, DT, { moveZ: 1 });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 0.32, { moveZ: 1, jumpHeld: true });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 0.9, { moveZ: 1, jumpHeld: true });
    expect(sim.player.pos.x).toBeLessThan(-17);
    expect(sim.player.pos.y).toBeCloseTo(TILES[0].y, 1);
  });

  it('it stays over what is left of the island: a dash toward a gap stops at the edge', () => {
    const sim = fight();
    const b = sim.boss!;
    const c = b.clip!;
    b.pos = { x: -10.5, y: c.floorY, z: ISLAND_MID.z };
    sim.player.pos = v3(10, c.floorY, ISLAND_MID.z + 9);
    b.mode = 'dash';
    b.t = 0;
    c.dashDir = { x: -1, z: 0 };
    b.t = CLIP.dashWind[0] + 0.01;
    run(sim, CLIP.dashTime * 0.4);
    // Over a tile, not the gap
    expect(c.tiles.some((t) => t.state !== 'gone' && Math.abs(b.pos.x - t.centre.x) <= CLIP.tileHalf && Math.abs(b.pos.z - t.centre.z) <= CLIP.tileHalf)).toBe(true);
  });

  it('a fresh go gives the island back', () => {
    const sim = fight();
    run(sim, 30);
    expect([...sim.culled].some((g) => g.startsWith('tile'))).toBe(true);
    sim.hurt(100, null, true);
    const ev = run(sim, 2.5);
    expect(ev.some((e) => e.type === 'restored' && e.group.startsWith('tile'))).toBe(true);
    expect([...sim.culled].some((g) => g.startsWith('tile'))).toBe(false);
  });

  it('beaten, it gives the Clip Dash', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'idle';
    b.clip!.splits = CLIP.splits.length;
    b.hp = 0.1;
    b.invuln = 0;
    damageBoss(b, 1, 'buster', clipCentre(b));
    const ev = run(sim, CLIP.dyingTime + 0.5);
    expect(ev.find((e) => e.type === 'toolGot')).toMatchObject({ id: 'clipDash' });
  });
});

describe('the edge of the world', () => {
  it('has CLIP, lines for every trigger, a note, and a place in the story', () => {
    expect(MISSION7.boss?.kind).toBe('clip');
    for (const t of MISSION7.triggers!) expect(LINES[t.id]).toBeDefined();
    for (const k of ['start', 'intro', 'plan', 'retry', 'split', 'recopy', 'merged', 'echo', 'grid', 'half', 'last', 'won', 'caught']) expect(LINES[k]).toBeDefined();
    expect(NOTES[MISSION7.notes![0].id]).toBeDefined();
    expect(CHAPTERS.mission7.level.blocks).toBe(MISSION7.blocks); // (the chapter's is a copy, with its miniboss)
    expect(HAULER.table7 && FIT.clipDash.before.length && HAULER.wall7).toBeTruthy();
  });

  it('every checkpoint is on solid ground', () => {
    const solids = MISSION7.blocks;
    for (const cp of MISSION7.checkpoints) expect(solidAt(solids, v3(cp.spawn.x, cp.spawn.y - 0.5, cp.spawn.z))).toBe(true);
  });
});

describe('the way through', () => {
  const top = (b: Box) => b.max.y;
  it('over the rooftops: no gap more than 3 m, no roof more than a jump up', () => {
    // The houses standing up out of nothing, south to north
    const roofs = MISSION7.blocks.filter((b) => b.kind === 'block' && b.min.y < -20 && b.min.z !== PILLAR.min.z).sort((a, b) => b.max.z - a.max.z);
    expect(roofs.length).toBe(4);
    const fallen = MISSION7.blocks.find((b) => b.kind === 'block' && b.min.z === 104 && b.max.z === 110)!;
    let last = fallen;
    for (const r of roofs) {
      expect(last.min.z - r.max.z).toBeLessThanOrEqual(3);
      expect(top(r) - top(last)).toBeLessThan(1.5);
      last = r;
    }
  });

  it("the ravine's too wide to jump, but the anchor over the pillar is in the Ray Line's reach from the last roof", () => {
    const roof = MISSION7.blocks.filter((b) => b.kind === 'block' && b.min.y < -20 && b.min.z !== PILLAR.min.z).sort((a, b) => a.min.z - b.min.z)[0];
    expect(roof.min.z - PILLAR.max.z).toBeGreaterThan(12);
    const eye = v3(0, top(roof) + 1.55, roof.min.z + 1);
    expect(Math.hypot(RAVINE_ANCHOR.x - eye.x, RAVINE_ANCHOR.y - eye.y, RAVINE_ANCHOR.z - eye.z)).toBeLessThan(LINE.range);
    expect(clearLine(eye, RAVINE_ANCHOR, MISSION7.blocks)).toBe(true);
    expect(RAVINE_ANCHOR.z).toBeGreaterThan(PILLAR.min.z);
    expect(RAVINE_ANCHOR.z).toBeLessThan(PILLAR.max.z);
  });

  it('fired at it from the last roof, the Ray Line puts you down on the pillar', () => {
    const sim = mission();
    const eye = v3(0, 5.5 + 1.55, 63);
    sim.player.pos = v3(0, 5.5, 63);
    sim.player.yaw = 0;
    sim.player.pitch = Math.atan2(RAVINE_ANCHOR.y - eye.y, eye.z - RAVINE_ANCHOR.z);
    run(sim, 0.1);
    expect(run(sim, DT, { linePressed: true } as Partial<SimInput>).some((e) => e.type === 'lineFired' && !('miss' in e && e.miss))).toBe(true);
    run(sim, 3);
    expect(sim.player.pos.y).toBeCloseTo(PILLAR.max.y, 1);
    expect(sim.player.pos.z).toBeGreaterThan(PILLAR.min.z);
    expect(sim.player.pos.z).toBeLessThan(PILLAR.max.z);
  });

  it('the hanging crossing: too wide to jump, and hand over hand under the ceiling gets you over', () => {
    const before = MISSION7.blocks.find((b) => b.max.z === -136)!, after = MISSION7.blocks.find((b) => b.max.z === -160)!;
    expect(before.min.z - after.max.z).toBeGreaterThan(10);
    expect(CEILING.max.z).toBeGreaterThan(before.min.z);
    expect(CEILING.min.z).toBeLessThan(after.max.z);
    const sim = mission();
    sim.player.pos = v3(0, before.max.y, before.min.z + 1);
    sim.player.yaw = 0;
    run(sim, 0.1);
    run(sim, 0.05, { jumpPressed: true, jumpHeld: true });
    run(sim, 0.6, { jumpHeld: true });
    run(sim, 5, { jumpHeld: true, moveZ: 1 });
    run(sim, 0.5, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(after.max.z - 1);
    expect(sim.player.pos.y).toBeCloseTo(after.max.y, 1);
  });
});

describe('the longer way', () => {
  /** Fire the Ray Line from where you stand at an anchor straight ahead (north), then let it put you down. */
  const swing = (sim: Sim, anchor: Vec3) => {
    const p = sim.player.pos;
    const eye = v3(p.x, p.y + 1.55, p.z);
    expect(Math.hypot(anchor.x - eye.x, anchor.y - eye.y, anchor.z - eye.z)).toBeLessThan(LINE.range);
    expect(clearLine(eye, anchor, MISSION7.blocks)).toBe(true);
    sim.player.yaw = 0;
    sim.player.pitch = Math.atan2(anchor.y - eye.y, eye.z - anchor.z);
    run(sim, 0.05);
    expect(run(sim, DT, { linePressed: true } as Partial<SimInput>).some((e) => e.type === 'lineFired' && !('miss' in e && e.miss))).toBe(true);
    run(sim, 3);
  };

  it('the clock tower: walk into its striped face on the Boots and you climb it; over the top, down its roof, onto the ledge', () => {
    const sim = mission();
    sim.player.pos = v3(0, HIGH, TOWER.z0 + 2.5);
    sim.player.yaw = 0;
    run(sim, 0.1);
    run(sim, 4, { moveZ: 1 });
    run(sim, 0.4);
    expect(sim.player.pos.y).toBeCloseTo(TOWER.top, 1);
    expect(sim.player.pos.z).toBeLessThan(TOWER.z0);
    // On over the belfry's floor, off the far side onto the roof, off that onto the ledge
    for (let t = 0; t < 5 && !(sim.player.grounded && sim.player.pos.z < TOWER.ledge.z0 - 1); t += DT) run(sim, DT, { moveZ: 1 });
    run(sim, 0.4);
    expect(sim.player.pos.y).toBeCloseTo(HIGH, 1);
    expect(sim.player.pos.z).toBeLessThan(TOWER.ledge.z0);
    expect(sim.player.pos.z).toBeGreaterThan(TOWER.ledge.z1);
    // Without the Boots, its face is only a wall
    const s2 = mission(ALL_TOOLS.filter((t) => t !== 'clipDash' && t !== 'gravityBoots'));
    s2.player.pos = v3(0, HIGH, TOWER.z0 + 2.5);
    s2.player.yaw = 0;
    run(s2, 0.1);
    run(s2, 3, { moveZ: 1 });
    expect(s2.player.pos.y).toBeLessThan(HIGH + 3);
  });

  it("the pylons: each gap's too wide to jump; the Ray Line takes you pylon to pylon, and onto the pad past them", () => {
    const edges = [PYLONS.start.z1, ...PYLONS.tops.flatMap((t) => [t.z + 1.5, t.z - 1.5]), PYLONS.pad];
    for (let i = 0; i < edges.length; i += 2) expect(edges[i] - edges[i + 1]).toBeGreaterThanOrEqual(8.5);
    const sim = mission();
    sim.player.pos = v3(0, HIGH, PYLONS.start.z1 + 0.5);
    run(sim, 0.1);
    for (const [k, t] of PYLONS.tops.entries()) {
      swing(sim, PYLON_ANCHORS[k]);
      expect(sim.player.pos.y).toBeCloseTo(t.top, 1);
      expect(Math.abs(sim.player.pos.z - t.z)).toBeLessThan(1.5);
    }
    swing(sim, PYLON_ANCHORS[2]);
    expect(sim.player.pos.y).toBeCloseTo(HIGH, 1);
    expect(sim.player.pos.z).toBeLessThan(PYLONS.pad);
  });

  it('the tunnel: roofed all through; the lorry across it, you slide under, and walking only stops you', () => {
    for (let z = TUNNEL.z1 + 0.5; z < TUNNEL.z0; z += 2) expect(solidAt(MISSION7.blocks, v3(0, TUNNEL.roof + 1, z))).toBe(true);
    const walk = mission();
    walk.player.pos = v3(2, HIGH, TUNNEL.lorry.max.z + 3);
    walk.player.yaw = 0;
    run(walk, 0.1);
    run(walk, 1.5, { moveZ: 1 });
    expect(walk.player.pos.z).toBeGreaterThan(TUNNEL.lorry.max.z);
    const slide = mission();
    slide.player.pos = v3(2, HIGH, TUNNEL.lorry.max.z + 1.5);
    slide.player.yaw = 0;
    run(slide, 0.1);
    run(slide, DT, { moveZ: 1, slidePressed: true });
    run(slide, 0.6, { moveZ: 1 });
    expect(slide.player.pos.z).toBeLessThan(TUNNEL.lorry.min.z);
  });

  it('is longer: about 490 m from the town square to the island, nine checkpoints, lines for each new stretch', () => {
    expect(EDGE_START - EDGE_END).toBeGreaterThan(485);
    expect(MISSION7.checkpoints.length).toBe(9);
    for (const id of ['tower', 'pylons', 'tunnel']) {
      expect(LINES[id]?.length).toBeGreaterThan(0);
      expect(MISSION7.triggers!.some((t) => t.id === id)).toBe(true);
    }
  });
});
