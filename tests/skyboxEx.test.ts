// SKYBOX again (src/flight/flight.ts `bout`), as it was and EX: somebody who lines up with what's open and keeps off the
// lines and the net's squares flies it to the end, in one go; and there's nobody waiting after.
import { describe, expect, it } from 'vitest';
import { BOX, railPoint } from '../src/flight/course';
import { FLIGHT_STEP as DT, FlightSim, NO_INPUT } from '../src/flight/flight';
import { coreAt, netCovers, skyboxHp, starAt, tileAt } from '../src/flight/skybox';

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fly(seed: number, ex: boolean) {
  const sim = new FlightSim(seeded(seed), 4, ex ? 'ex' : 'plain');
  let t = 0, hurt = 0, crashed = 0, rushes = 0, most = 0, blast = 0;
  const seen: string[] = [];
  for (; t < 300; t += DT) {
    const b = sim.boss, g = sim.glider;
    let want = { x: 0, y: (BOX.yLo + BOX.yHi) / 2 }, fire = false;
    if (b) {
      if (!seen.includes(b.phase)) seen.push(b.phase);
      const open = b.phase === 'tiles' ? b.tiles.map((q, i) => ({ q, i })).filter(({ q }) => q.state === 'open').map(({ i }) => tileAt(b, i)) : [];
      const at = b.phase === 'core' ? coreAt(b) : b.phase === 'net' ? starAt(b) : open.sort((p, q) => Math.hypot(p.ox - g.x, p.oy - g.y) - Math.hypot(q.ox - g.x, q.oy - g.y))[0];
      if (at) { want = { x: at.ox, y: at.oy }; fire = true; }
      most = Math.max(most, b.lines.length);
      // Everywhere there is to be: near what it's after, and off what's coming
      let best = 1e9, to = want;
      for (let x = -BOX.x; x <= BOX.x; x += 1) for (let y = BOX.yLo; y <= BOX.yHi; y += 1) {
        let bad = Math.hypot(x - want.x, y - want.y) * 0.3 + Math.hypot(x - g.x, y - g.y) * 0.12;
        for (const l of b.lines) { const s = (l.d - g.d) / 45; if (l.past || s < -0.05 || s > 1.3) continue; const off = Math.abs((l.axis === 'h' ? y : x) - l.at); if (off < 4) bad += (4 - off) * 14; }
        if (b.phase === 'net' && b.net.rush !== 'idle' && netCovers(b, x, y)) bad += 60;
        for (const s of sim.shots) { const p = railPoint(g.d, x, y), v = s.vel, rel = { x: p.x - s.pos.x, y: p.y - s.pos.y, z: p.z - s.pos.z }, vz = v.z + g.speed, when = rel.z / (vz || 1); if (when > 0 && when < 1) { const off = Math.hypot(rel.x - v.x * when, rel.y - v.y * when); if (off < 3) bad += (3 - off) * 8; } }
        if (bad < best) { best = bad; to = { x, y }; }
      }
      want = to;
    }
    blast -= DT;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    sim.step({ ...NO_INPUT, steerX: clamp((want.x - g.x - g.vx * 0.14) * 0.5), steerY: clamp((want.y - g.y - g.vy * 0.14) * 0.5), fireHeld: fire, blastPressed: fire && blast <= 0 }, DT);
    if (blast <= 0) blast = 1.5;
    for (const e of sim.drain()) { if (e.type === 'hurt') hurt++; if (e.type === 'crashed') crashed++; if (e.type === 'netRush') rushes++; if (e.type === 'won') return { won: true, t, hurt, crashed, rushes, most, ambush: !!sim.ambush, seen }; }
  }
  return { won: false, t, hurt, crashed, rushes, most, ambush: !!sim.ambush, seen, hp: sim.boss && skyboxHp(sim.boss) };
}

describe('SKYBOX, again', () => {
  it.each([[false, 1], [false, 2], [true, 1], [true, 2], [true, 3]])('EX %s, seed %i: beaten, and nobody after', (ex, seed) => {
    const r = fly(seed, ex);
    expect(r.won).toBe(true);
    expect(r.ambush).toBe(false);
    expect(r.crashed).toBe(0);
  }, 60000);
});
