// Home as you win (src/game/home.ts): trophies, neighbours, the light, hide and seek, the ball, the radio.
import { describe, expect, it } from 'vitest';
import { boxesOverlap, type Box, type Vec3 } from '../src/game/collision';
import { lineOfSight } from '../src/game/enemies';
import { BALL, NEIGHBOURS, NEIGHBOUR_IDS, SEEK, STATIONS, TROPHIES, createBall, createSeek, hangTrophy, hitBall, homeLight, neighboursHome, nextSeek, nextStation, seekMedal, startSeek, stepBall, stepSeek, trophiesToHang, trophiesUp } from '../src/game/home';
import { type SimInput, Sim } from '../src/game/sim';
import { MISSIONS } from '../src/levels';
import { haulerNow } from '../src/levels/hauler';
import { neighbour } from '../src/render/neighbours';
import { TrophyWall, spaceOf } from '../src/render/trophies';
import { NEIGHBOUR_LINES, PIP_NOW, RIVET_NOW } from '../src/story/home';

const createInput = (): SimInput => ({ moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false });
const ALL = MISSIONS.map((m) => m.id as string);
const at = (n: number) => ALL.slice(0, n);

describe('the trophy wall', () => {
  it('a piece of every boss, hung one at a time, each in its own space', () => {
    expect(TROPHIES.map((t) => t.by).sort()).toEqual([...ALL].sort());
    for (const t of TROPHIES) expect(MISSIONS.find((m) => m.id === t.by)!.boss).toBe(t.of);
    const save = { done: at(3), met: [] as string[] };
    expect(trophiesToHang(save).length).toBe(3);
    expect(hangTrophy(save)!.of).toBe('VERTEX');
    expect(trophiesUp(save).map((t) => t.of)).toEqual(['VERTEX']);
    hangTrophy(save);
    hangTrophy(save);
    expect(hangTrophy(save)).toBe(null);
    const spots = TROPHIES.map((_, i) => spaceOf(i));
    spots.forEach((a, i) => spots.forEach((b, k) => i < k && expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.4)));
    const w = new TrophyWall();
    w.show(trophiesUp(save), trophiesUp(save)[1]);
    for (let i = 0; i < 100; i++) w.update(i / 60, 1 / 60);
  });
});

describe('who is home', () => {
  it('they come one by one, each with plenty to say, and all of them by the end', () => {
    let n = 0;
    for (let i = 2; i <= ALL.length; i++) {
      const now = neighboursHome(at(i)).length;
      expect(now).toBeGreaterThanOrEqual(n);
      n = now;
    }
    expect(neighboursHome(ALL)).toEqual([...NEIGHBOUR_IDS]);
    expect(['mission2', 'mission5', 'mission7', 'mission9'].map((id) => homeLight(at(ALL.indexOf(id) + 1)))).toEqual(['day', 'gold', 'night', 'dawn']);
    for (const id of NEIGHBOUR_IDS) {
      const l = NEIGHBOUR_LINES[id];
      expect(l.first.length && l.again.length >= 3 && l.end.length >= 2).toBeTruthy();
      expect(neighbour(id).root.children.length).toBeGreaterThan(2);
    }
    for (const id of [...Object.keys(RIVET_NOW), ...Object.keys(PIP_NOW)]) expect([...ALL, 'homecoming']).toContain(id);
  });
  it("everybody's standing on the ground, clear of everything, where you can get to them", () => {
    const level = haulerNow(ALL), sim = new Sim(level, () => 0.5, []);
    for (const id of NEIGHBOUR_IDS) {
      const { x, z } = NEIGHBOURS[id].at, body: Box = { min: { x: x - 0.3, y: 0.05, z: z - 0.3 }, max: { x: x + 0.3, y: 1.6, z: z + 0.3 } };
      expect(sim.solids.some((b) => boxesOverlap(body, b)), id).toBe(false);
      expect(sim.solids.some((b) => Math.abs(b.max.y) < 0.01 && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z), id).toBe(true);
    }
    // (And you can talk to them, and use the radio and the bell)
    for (const it of [...level.npcs!, ...level.interacts!].filter((n) => ['dot', 'wick', 'mayor', 'radio', 'seek'].includes(n.id))) {
      Object.assign(sim.player.pos, { x: it.pos.x + (it.id === 'radio' ? 1.5 : 0), y: 0, z: it.pos.z + (it.id === 'radio' ? 0 : 1.6) });
      sim.player.yaw = it.id === 'radio' ? Math.PI / 2 : 0;
      sim.step(createInput(), 1 / 60);
      expect(sim.useTarget, it.id).toBe(it.id);
    }
  });
});

describe('hide and seek', () => {
  const level = haulerNow(ALL), solids = new Sim(level, () => 0.5, []).solids, hides = level.home!.hides;
  it("every place it hides has room for it, and can be seen from somewhere it isn't seen from everywhere", () => {
    for (const h of hides) {
      expect(solids.some((b) => boxesOverlap({ min: { x: h.x - 0.25, y: h.y - 0.25, z: h.z - 0.25 }, max: { x: h.x + 0.25, y: h.y + 0.25, z: h.z + 0.25 } }, b)), JSON.stringify(h)).toBe(false);
      const seen = Array.from({ length: 24 }, (_, i) => ({ x: h.x + Math.cos((i / 24) * Math.PI * 2) * 5, y: h.y + 0.8, z: h.z + Math.sin((i / 24) * Math.PI * 2) * 5 })).filter((e) => e.x > 1 && e.x < 61 && e.z > 1 && e.z < 56 && lineOfSight(e, h, solids));
      expect(seen.length, JSON.stringify(h)).toBeGreaterThan(2);
    }
  });
  it('shut your eyes, count, and look right at it, five times', () => {
    const s = createSeek(hides), cues: string[] = [];
    let k = 0;
    startSeek(s, { x: 37, y: 0, z: 23 }, () => (k = (k + 0.37) % 1));
    const eye = { x: 0, y: 0, z: 0 };
    // Not looking at it: never found
    for (let i = 0; i < 60 * 9; i++) { const c = stepSeek(s, 1 / 60, eye, { x: 0, y: 1, z: 0 }, () => true, () => 0.5); if (c) cues.push(c); }
    expect([cues[0], cues.includes('chirp'), s.found]).toEqual(['go', true, 0]);
    let was = s.at;
    for (let i = 0; i < 60 * 9 && s.running; i++) {
      const p = s.spots[s.at];
      const c = stepSeek(s, 1 / 60, { x: p.x + 6, y: p.y, z: p.z }, { x: -1, y: 0, z: 0 }, () => true, () => (k = (k + 0.37) % 1));
      if (c === 'found') {
        expect(Math.hypot(s.spots[s.at].x - s.spots[was].x, s.spots[s.at].z - s.spots[was].z)).toBeGreaterThanOrEqual(SEEK.apart);
        was = s.at;
      }
      if (c) cues.push(c);
    }
    expect(cues.filter((c) => c === 'found').length).toBe(SEEK.finds - 1);
    expect(cues.at(-1)).toBe('done');
    // (Something in the way: no)
    startSeek(s, eye, () => 0);
    s.t = 1;
    const p = s.spots[s.at];
    for (let i = 0; i < 60; i++) stepSeek(s, 1 / 60, { x: p.x + 6, y: p.y, z: p.z }, { x: -1, y: 0, z: 0 }, () => false, () => 0);
    expect(s.found).toBe(0);
    expect([seekMedal(30)!.id, seekMedal(70)!.id, seekMedal(140), nextSeek(null)!.id, nextSeek(50)!.id, nextSeek(20)]).toEqual(['gold', 'bronze', null, 'bronze', 'gold', null]);
  });
});

describe('the beach ball', () => {
  const floor: Box = { min: { x: -50, y: -1, z: -50 }, max: { x: 50, y: 0, z: 50 } }, bounds = { x0: -40, z0: -40, x1: 40, z1: 40 };
  const still: Vec3 = { x: 0, y: 0, z: 0 };
  it('settles, takes a kick the way you run, and stays up if you stay under it', () => {
    const b = createBall({ x: 0, y: 3, z: 0 }), w = { solids: [floor], water: () => null, bounds, player: { pos: { x: 20, y: 0, z: 0 }, h: 1.8, vel: { ...still }, yaw: 0 } };
    for (let i = 0; i < 60 * 12; i++) stepBall(b, 1 / 60, w);
    expect(b.pos.y).toBeCloseTo(BALL.radius, 1);
    expect(Math.hypot(b.vel.x, b.vel.y, b.vel.z)).toBeLessThan(0.3);
    w.player.pos = { x: -0.6, y: 0, z: 0 };
    w.player.vel = { x: 8, y: 0, z: 0 };
    expect(stepBall(b, 1 / 60, w)[0].what).toBe('touch');
    expect(b.vel.x).toBeGreaterThan(5);
    // Under it: it comes down on his head, again and again
    w.player.vel = { ...still };
    let most = 0;
    for (let i = 0; i < 60 * 20; i++) {
      w.player.pos = { x: b.pos.x - 0.02, y: 0, z: b.pos.z };
      for (const c of stepBall(b, 1 / 60, w)) most = Math.max(most, c.n);
    }
    expect(most).toBeGreaterThan(8);
  });
  it('a shot sends it off; it floats; and it comes back from over the edge', () => {
    const b = createBall({ x: 0, y: 0.5, z: 0 }), w = { solids: [floor], water: () => null as number | null, bounds, player: { pos: { x: 20, y: 0, z: 0 }, h: 1.8, vel: { ...still }, yaw: 0 } };
    hitBall(b, { x: 0, y: 0, z: -1 }, BALL.shot);
    for (let i = 0; i < 30; i++) stepBall(b, 1 / 60, w);
    expect(b.pos.z).toBeLessThan(-2);
    w.water = () => 0;
    w.solids = [];
    for (let i = 0; i < 60 * 8; i++) stepBall(b, 1 / 60, w);
    expect(Math.abs(b.pos.y)).toBeLessThan(0.6);
    b.pos.x = 99;
    expect(stepBall(b, 1 / 60, w).at(-1)!.what).toBe('back');
    expect(b.pos.x).toBe(0);
  });
  it('in the game: shot, it goes; and it never gets stuck in anything', () => {
    const sim = new Sim(haulerNow(ALL), () => 0.5, []);
    let k = 1;
    const rng = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 90 === 0) hitBall(sim.ball!, { x: rng() - 0.5, y: rng() * 0.5, z: rng() - 0.5 }, 14);
      sim.step(createInput(), 1 / 60);
      const p = sim.ball!.pos;
      expect(Number.isFinite(p.x + p.y + p.z) && p.y > -8).toBe(true);
    }
  });
});

describe('the radio', () => {
  it("gets the shop's own, and every place you've been", () => {
    expect(nextStation([], 'hub').music).toBe('hub');
    let now = 'hub';
    const heard = new Set<string>();
    for (let i = 0; i < 40; i++) heard.add((now = nextStation(ALL, now).music));
    expect(heard.size).toBe(STATIONS.length);
  });
});
