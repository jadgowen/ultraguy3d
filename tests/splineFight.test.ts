// SPLINE's fight, played start to finish by a bot (tests/splineBot.ts) with the game's own controls: it can be beaten,
// and everything it draws can be got round. (Its pieces, one by one: tests/spline.test.ts.)
import { describe, expect, it } from 'vitest';
import { type SimInput, Sim } from '../src/game/sim';
import { NIGHTLINE_LEVEL, YARD } from '../src/levels/nightline';
import { type BotOptions, splineBot } from './splineBot';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function make(seed = 1) {
  const sim = new Sim(NIGHTLINE_LEVEL, dice(seed), [], { tools: ['springBoots', 'rayLine'] as never });
  for (const e of sim.enemies) e.alive = false;
  sim.player.pos = { x: YARD.x, y: 0, z: YARD.south - 4 };
  sim.player.yaw = 0;
  return sim;
}
interface Played { won: boolean; time: number; hurt: number; hits: string[]; pits: number; deaths: number; kinks: number; lines: number; missed: number; log: string[]; onRail: number; phases: number[] }
function play(seed: number, o: BotOptions = {}, limit = 400): Played {
  const sim = make(seed);
  const bot = splineBot(sim, o);
  const r: Played = { won: false, time: 0, hurt: 0, hits: [], pits: 0, deaths: 0, kinks: 0, lines: 0, missed: 0, log: [], onRail: 0, phases: [] };
  let n = 0, rode = 0;
  for (let i = 0; i < limit / DT; i++) {
    sim.hp = 100; // (counted, not felt)
    sim.step({ ...idle, ...bot(DT) }, DT);
    const s = sim.boss!.spline!, t = (i * DT).toFixed(1);
    if (sim.boss!.mode === 'idle' && s.act !== 'wait') {
      n++;
      if (sim.grind) rode++;
    }
    for (const e of sim.drain()) {
      if (e.type === 'hurt') r.hurt += e.amount;
      if (e.type === 'railCrash') {
        const near = s.hazards.filter((h) => (h.kind === 'beam' ? h.t >= h.warn : h.kind === 'gap' ? false : Math.abs(h.s - s.ps) < 2)).map((h) => h.kind);
        r.hits.push(`${t} ${s.act}/${s.charge?.stage ?? ''} ph${s.phase} s${s.ps.toFixed(0)} lane${s.lane} lat${s.lat.toFixed(1)} up${s.up.toFixed(1)} on:${s.on} ${near.join(',')}`);
      }
      if (e.type === 'pit') { r.pits++; r.log.push(`${t} PIT ${s.act} s${s.ps.toFixed(0)} lat${s.lat.toFixed(1)}`); }
      if (e.type === 'spline') {
        r.log.push(`${t} ${e.what} s${s.ps.toFixed(0)} hp${sim.boss!.hp.toFixed(1)}`);
        if (e.what === 'kink') r.kinks++;
        if (e.what === 'laid') r.lines++;
        if (e.what === 'missed') r.missed++;
        if (e.what === 'phase' || e.what === 'last') r.phases.push(i * DT);
      }
      if (e.type === 'bossDefeated') { r.won = true; r.time = i * DT; }
    }
    if (r.won) break;
  }
  r.onRail = rode / Math.max(1, n);
  return r;
}

describe('playing SPLINE', () => {
  it('no hit takes it past the end of its phase', () => {
    const r = play(3, { shoots: true });
    expect(r.phases.length).toBe(3);
    expect(r.won).toBe(true);
  }, 20000);

  it('a bot that shoots beats it, unhurt, in two to four minutes, off the rails only to hop and jump', () => {
    for (const seed of [1, 2, 4]) {
      const r = play(seed, { shoots: true });
      expect(r.won, `${seed}`).toBe(true);
      expect(r.hits, `${seed}`).toEqual([]);
      expect(r.pits, `${seed}`).toBe(0);
      expect(r.time).toBeGreaterThan(90);
      expect(r.time).toBeLessThan(240);
      expect(r.onRail).toBeGreaterThan(0.8);
    }
  }, 30000);

  it('...and one that never fires a shot, seeing things late, beats it by riding alone', () => {
    for (const seed of [5, 6]) {
      const r = play(seed, { sees: 0.9 });
      expect(r.won, `${seed}`).toBe(true);
      expect(r.hits, `${seed}`).toEqual([]);
      expect(r.pits, `${seed}`).toBe(0);
    }
  }, 30000);

  it('never ride its lines and it never falls', () => {
    const r = play(7, { shy: true }, 90);
    expect(r.won).toBe(false);
    expect(r.missed).toBeGreaterThan(1);
    expect(r.kinks).toBe(0);
  }, 20000);

  it('your view goes round the bends smoothly: no snapping round at each joint of the rails', () => {
    const sim = make(1), bot = splineBot(sim); // (it doesn't shoot: nothing but the rails turns you)
    let was = 0, snaps = 0, turned = 0;
    for (let i = 0; i < 100 / DT; i++) {
      sim.hp = 100;
      const yaw = sim.player.yaw;
      sim.step({ ...idle, ...bot(DT) }, DT);
      sim.drain();
      const d = Math.atan2(Math.sin(sim.player.yaw - yaw), Math.cos(sim.player.yaw - yaw));
      if (sim.boss!.mode === 'idle' && sim.boss!.spline!.act !== 'wait') {
        turned += Math.abs(d);
        if (Math.abs(d - was) > 0.01) snaps++; // (it was 13 a second)
      }
      was = d;
    }
    expect(turned).toBeGreaterThan(6);
    expect(snaps).toBeLessThan(12);
  }, 20000);
});
