// Somebody daft at the keys: random input from checkpoints on every level. Nothing breaks, you never end up in a wall
// or out of the world, and there's nowhere you can't get out of. (A few seconds of each here; for a real go, put SECS up.)
import { describe, expect, it } from 'vitest';
import { type Box, bodyBox, boxesOverlap, v3 } from '../src/game/collision';
import { SLIDE_BODY, createPlayer, stepPlayer } from '../src/game/player';
import { Sim, type SimInput } from '../src/game/sim';
import { CHAPTERS, type Chapter } from '../src/levels';
import { seeded } from './cityBot';

const DT = 1 / 120, SECS = 14;
const fine = (v: { x: number; y: number; z: number }) => Number.isFinite(v.x + v.y + v.z);
/** Well inside something solid (more than brushing it). */
const buried = (sim: Sim) => {
  const b = bodyBox(sim.player.pos, SLIDE_BODY), s = 0.12;
  const core = { min: v3(b.min.x + s, b.min.y + s, b.min.z + s), max: v3(b.max.x - s, b.max.y - s, b.max.z - s) };
  return sim.solids.some((w) => boxesOverlap(core, w));
};

function daft(id: Chapter, c: number): string {
  const { level } = CHAPTERS[id], cp = c ? level.checkpoints[c - 1] : { area: null, spawn: level.spawn, yaw: level.spawnYaw };
  const rnd = seeded(c * 17 + 5), sim = new Sim(level, rnd, ['spark'], { bolts: true }), p = sim.player;
  if (c) sim.checkpoint = cp;
  p.pos = { ...cp.spawn };
  p.yaw = cp.yaw;
  const now = (chance: number) => rnd() < chance;
  let keys: Partial<SimInput> = {}, hold = 0, turn = 0, inside = 0, below = 0, still = 0, mark = { ...p.pos };
  for (let t = 0; t < SECS && !sim.finished; t += DT) {
    if ((hold -= DT) <= 0) {
      hold = 0.1 + rnd() * 0.9;
      keys = { moveX: now(0.6) ? 0 : now(0.5) ? -1 : 1, moveZ: now(0.78) ? 1 : now(0.5) ? -1 : 0, jumpHeld: now(0.5), fireHeld: now(0.4), aimHeld: now(0.1), meleeHeld: now(0.15) };
      turn = now(0.5) ? 0 : (rnd() - 0.5) * 5;
      p.pitch = (rnd() - 0.5) * 1.6;
    }
    p.yaw += turn * DT;
    sim.step({ moveX: 0, moveZ: 0, jumpHeld: false, ...keys, jumpPressed: now(0.012), firePressed: now(0.02), blastPressed: now(0.003), usePressed: now(0.006), slidePressed: now(0.008), meleePressed: now(0.008), linePressed: now(0.012), ultraPressed: now(0.001) }, DT);
    sim.drain();
    const at = `${id}, checkpoint ${c}, ${t.toFixed(1)} s: ${JSON.stringify(p.pos)}`;
    if (!fine(p.pos) || !fine(p.vel) || !Number.isFinite(sim.hp) || sim.enemies.some((e) => !fine(e.pos))) return `not a number: ${at}`;
    if (sim.dying > 0 || sim.cinema || Math.hypot(p.pos.x - mark.x, p.pos.y - mark.y, p.pos.z - mark.z) > 0.9) { still = 0; mark = { ...p.pos }; }
    if ((still += DT) > 9) return `wedged: ${at}`;
    if ((below = p.pos.y < level.killY - 5 ? below + DT : 0) > 2) return `out of the world: ${at}`;
    if ((inside = sim.dying <= 0 && buried(sim) ? inside + DT : 0) > 1.5) return `in a wall: ${at}`;
  }
  return '';
}

describe('daft play', () => {
  it.each(Object.keys(CHAPTERS) as Chapter[])('%s', { timeout: 60000 }, (id) => {
    const n = CHAPTERS[id].level.checkpoints.length + 1;
    for (const c of new Set([0, Math.floor(n / 3), Math.floor((2 * n) / 3), n - 1])) expect(daft(id, c)).toBe('');
  });
});

it('slid under something low with no way on: you can still get out the way you came', () => {
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({ min: v3(x0, y0, z0), max: v3(x1, y1, z1) });
  const solids = [box(-9, -1, -9, 9, 0, 9), box(-9, 1.05, -4, 9, 3, -1), box(-9, 0, -4.5, 9, 3, -4)]; // (a low roof, and a wall at the back of it)
  const p = createPlayer(v3(0, 0.001, 0), 0), go = (secs: number, moveZ: number, slidePressed = false) => {
    for (let t = 0; t < secs; t += DT) stepPlayer(p, { moveX: 0, moveZ, jumpHeld: false, jumpPressed: false, slidePressed: slidePressed && t === 0 }, DT, solids);
  };
  go(0.1, 0);
  go(1, 1, true);
  expect(p.pos.z).toBeLessThan(-3); // (in there, up against the wall)
  expect(p.slide).toBeGreaterThan(0);
  go(1, -1);
  expect(p.pos.z).toBeGreaterThan(-0.7);
  expect(p.slide).toBe(0);
});
