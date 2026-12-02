// Mission 4: RAY's gaze (it sweeps, locks on, fires; cover and its blind spot under the tower), the fight
// on the tower top (its lens, its perches, cover it breaks) and the Ray Line.
import { describe, expect, it } from 'vitest';
import { damageBoss } from '../src/game/boss';
import { v3 } from '../src/game/collision';
import { DRONE, createEnemy } from '../src/game/enemies';
import { LINE } from '../src/game/line';
import { RAY, rayEye } from '../src/game/ray';
import { COVER, type SimInput, Sim } from '../src/game/sim';
import { HAULER } from '../src/levels/hauler';
import { MISSION4, TOWER_TOP } from '../src/levels/mission4';
import { MISSION4 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: string[] = []) {
  const sim = new Sim(MISSION4, () => 0.5, [], { tools: tools as never });
  for (const e of sim.enemies) e.alive = false; // just RAY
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

/** Awake on its roof, past the intro, you standing on the roof too. */
function fight() {
  const sim = mission();
  sim.player.pos = v3(13, TOWER_TOP, 7);
  run(sim, RAY.introTime + 0.3);
  expect(sim.boss!.mode).toBe('idle');
  return sim;
}

describe('the canyon', () => {
  it("has RAY on its tower, a gaze route, and lines for every trigger", () => {
    expect(MISSION4.boss?.kind).toBe('ray');
    expect(MISSION4.boss!.pos.y).toBe(TOWER_TOP);
    expect(MISSION4.gaze!.length).toBe(6);
    for (const t of MISSION4.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION4.notes![0].id]).toBeDefined();
    expect(MISSION4.checkpoints.length).toBe(3);
  });

  it('every ledge up the back is out of its sight: the tower is in the way', () => {
    const sim = mission();
    const eye = rayEye(sim.boss!);
    const ledges = MISSION4.blocks.filter((b) => b.kind === 'platform');
    expect(ledges.length).toBeGreaterThan(5);
    for (const l of ledges) {
      const chest = { x: (l.min.x + l.max.x) / 2, y: l.max.y + 1.1, z: (l.min.z + l.max.z) / 2 };
      expect(sim.sight(eye, chest).clear).toBe(false);
    }
  });
});

describe("RAY's gaze", () => {
  it('sweeps to you in the open, locks on, and fires', () => {
    const sim = mission();
    const g = MISSION4.gaze![1].pos;
    sim.player.pos = v3(g.x, 0, g.z);
    expect(sim.sight(rayEye(sim.boss!), sim.chest()).clear).toBe(true);
    const hp = sim.hp;
    const ev = run(sim, 2.5 + RAY.lockTime[0] + 0.2);
    expect(ev.some((e) => e.type === 'spotted')).toBe(true);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: true });
    expect(sim.hp).toBe(hp - RAY.snipeDamage);
  });

  it('get out of its line before it fires, and it loses you', () => {
    const sim = mission();
    const g = MISSION4.gaze![1].pos;
    sim.player.pos = v3(g.x, 0, g.z);
    let ev = run(sim, 2.5);
    expect(ev.some((e) => e.type === 'spotted')).toBe(true);
    expect(sim.boss!.ray!.look).toBe('lock');
    // Under the tower: it can't see straight down
    sim.player.pos = v3(17, 0, 19);
    const hp = sim.hp;
    ev = run(sim, RAY.lose + 0.2);
    expect(ev.some((e) => e.type === 'unseen')).toBe(true);
    expect(sim.hp).toBe(hp);
  });

  it("never sees you right under its tower", () => {
    const sim = mission();
    sim.player.pos = v3(17, 0, 19);
    const ev = run(sim, 20);
    expect(ev.some((e) => e.type === 'spotted')).toBe(false);
  });
});

describe('RAY', () => {
  it('wakes when you climb onto its roof', () => {
    const sim = mission();
    sim.player.pos = v3(13, TOWER_TOP, 7);
    const ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'RAY' });
  });

  it('shots glance off its shut lens; while it aims, they hurt', () => {
    const sim = fight();
    const b = sim.boss!;
    b.ray!.look = 'sweep';
    expect(damageBoss(b, 1, 'buster', b.pos)).toBe('guarded');
    b.ray!.look = 'lock';
    expect(damageBoss(b, 1, 'buster', b.pos)).toBe('hit');
    expect(b.hp).toBe(RAY.hp - 1);
  });

  it('fires through a pillar you hide behind, and the pillar breaks', () => {
    const sim = fight();
    const b = sim.boss!;
    b.pos = { ...b.spawn };
    sim.player.pos = v3(13, TOWER_TOP, 13);
    expect(sim.sight(rayEye(b), sim.chest()).clear).toBe(false);
    const hp = sim.hp;
    b.ray!.look = 'lock';
    b.ray!.lookT = RAY.lockTime[0] - 0.05;
    b.ray!.lost = 0;
    const ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'snipe')).toMatchObject({ hit: false });
    const broke = ev.find((e) => e.type === 'broken');
    expect(broke && 'group' in broke && broke.group.startsWith(COVER)).toBe(true);
    expect(sim.hp).toBe(hp);
  });

  it('after a couple of shots it hops to another perch', () => {
    const sim = fight();
    const b = sim.boss!;
    const from = { ...b.pos };
    b.ray!.shots = RAY.shotsPerPerch[0];
    const ev = run(sim, 0.05);
    expect(ev.some((e) => e.type === 'rayHop')).toBe(true);
    run(sim, RAY.hopTime + 0.1);
    expect(b.mode).toBe('idle');
    expect(Math.hypot(b.pos.x - from.x, b.pos.z - from.z)).toBeGreaterThan(3);
    expect(b.pos.y).toBeCloseTo(TOWER_TOP);
  });

  it('beaten, it gives the Ray Line', () => {
    const sim = fight();
    const b = sim.boss!;
    b.hp = 1;
    b.ray!.look = 'lock';
    damageBoss(b, 1, 'buster', b.pos);
    const ev = run(sim, RAY.dyingTime + 0.5);
    expect(ev.find((e) => e.type === 'toolGot')).toMatchObject({ id: 'rayLine' });
  });
});

describe('the Ray Line', () => {
  it('pulls you up to an anchor you aim at, and lets go with a hop', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine', 'springBoots'] });
    const a = HAULER.anchors![0];
    sim.player.pos = v3(a.x, 0, a.z - 4);
    sim.player.yaw = Math.PI; // facing +Z
    sim.player.pitch = Math.atan2(a.y - 1.55, 4);
    let ev = run(sim, DT, { linePressed: true });
    expect(ev.some((e) => e.type === 'lineFired')).toBe(true);
    expect(sim.line).not.toBeNull();
    // Pulled in until it lets go
    let ended = false;
    for (let t = 0; t < 1 && !ended; t += DT) ended = run(sim, DT).some((e) => e.type === 'lineEnd');
    expect(ended).toBe(true);
    expect(Math.hypot(sim.chest().x - a.x, sim.chest().y - a.y, sim.chest().z - a.z)).toBeLessThan(LINE.arrive + 0.6);
    expect(sim.player.vel.y).toBeGreaterThan(0);
  });

  it("does nothing without it; with nothing to aim at it misses", () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: [] });
    const a = HAULER.anchors![0];
    sim.player.pos = v3(a.x, 0, a.z - 4);
    sim.player.yaw = Math.PI;
    sim.player.pitch = Math.atan2(a.y - 1.55, 4);
    expect(run(sim, DT, { linePressed: true }).some((e) => e.type === 'lineFired')).toBe(false);
    const other = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    other.player.pos = v3(a.x, 0, a.z - 4);
    other.player.yaw = 0; // facing away
    other.player.pitch = 0;
    // It still flicks out (so you know it's there), but grabs nothing
    const ev = run(other, DT, { linePressed: true });
    expect(ev.find((e) => e.type === 'lineFired')).toMatchObject({ miss: true });
    expect(other.line).toBeNull();
    expect(other.lineAim()).toBe(-1);
  });

  it('aimed at a small machine, it yanks it to you', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    const p = sim.player.pos;
    const drone = createEnemy({ kind: 'drone', pos: v3(p.x, p.y + 1.6, p.z - 12) });
    sim.enemies.push(drone);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    const ev = run(sim, DT, { linePressed: true });
    expect(ev.find((e) => e.type === 'lineFired')).toMatchObject({ yank: true });
    expect(drone.alive).toBe(true);
    expect(Math.hypot(drone.pos.x - p.x, drone.pos.z - p.z)).toBeLessThan(LINE.yankTo + DRONE.strafe + 0.1);
  });
});
