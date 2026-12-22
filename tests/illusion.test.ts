// POINT OF VIEW's second half: toys as big as they look, mannequins, the endless stair, the glass, the fold; and
// VANTAGE's four acts (src/game/illusion.ts, src/levels/vantage2.ts, src/game/penrose.ts).
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../src/game/collision';
import { lookDir } from '../src/game/player';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { GLASS, MODEL, TOY, toyMid } from '../src/game/illusion';
import { PENROSE, penroseCentre, penroseCornersAt, penroseEye, penroseEyes, penroseInReach } from '../src/game/penrose';
import { COURT, EYES, HANG, ISLE4, SECOND, TILES_SHY, TILES_WATCHED, VANTAGE_LEVEL } from '../src/levels/vantage';
import { VANTAGE as LINES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const A = SECOND.at, X = COURT.x, Q = SECOND.illusions;

function stage(foes = false) {
  const sim = new Sim(VANTAGE_LEVEL, () => 0.5, [], { tools: ['springBoots'] as never });
  if (!foes) for (const e of sim.enemies) e.alive = false;
  return sim;
}
function put(sim: Sim, x: number, y: number, z: number, yaw = 0, pitch = 0) {
  Object.assign(sim.player, { pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, yaw, pitch, grounded: true });
}
function run(sim: Sim, seconds: number, input: Partial<SimInput> | ((i: number) => Partial<SimInput>) = {}, until = () => false): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < seconds / DT && !until(); i++) {
    sim.step({ ...idle, ...(typeof input === 'function' ? input(i) : input) }, DT);
    out.push(...sim.drain());
  }
  return out;
}
function aimAt(sim: Sim, c: Vec3) {
  const e = sim.eye();
  sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
  sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
}
/** Walk to somewhere, looking where `look` says (else ahead), jumping if told to. */
function go(sim: Sim, x: number, z: number, seconds: number, o: { near?: number; jump?: (i: number) => boolean; look?: () => void } = {}): SimEvent[] {
  return run(sim, seconds, (i) => {
    const p = sim.player.pos, dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1;
    if (o.look) o.look();
    else { sim.player.yaw = Math.atan2(-dx, -dz); sim.player.pitch = 0; }
    const y = sim.player.yaw, j = o.jump?.(i) ?? false;
    return { moveX: (dx / l) * Math.cos(y) - (dz / l) * Math.sin(y), moveZ: -(dx / l) * Math.sin(y) - (dz / l) * Math.cos(y), jumpPressed: j, jumpHeld: !!o.jump };
  }, () => Math.hypot(sim.player.pos.x - x, sim.player.pos.z - z) < (o.near ?? 0.4));
}
const use = (sim: Sim) => run(sim, DT, { usePressed: true });

describe('the Studio: as big as it looks', () => {
  it('held, a toy never changes to your eye, however far off it goes', () => {
    const sim = stage(), t = sim.toys[0];
    put(sim, X + 3, 20, A.studio - 4);
    run(sim, 0.1);
    aimAt(sim, toyMid(t));
    use(sim);
    expect(t.held).toBe(true);
    const seen = () => { const e = sim.eye(), c = toyMid(t); return t.size / Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z); };
    const was = seen(), sizes: number[] = [];
    for (const [yaw, pitch] of [[0, 0], [0.3, 0.1], [-0.4, -0.2], [0, -1]]) {
      Object.assign(sim.player, { yaw, pitch });
      run(sim, DT * 2);
      expect(seen()).toBeCloseTo(was, 2);
      sizes.push(t.size);
    }
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(4);
  });

  it('a little block, put down against the cliff, is a step up it', () => {
    const sim = stage(), t = sim.toys[0];
    put(sim, X + 6, 20, A.studio - 2.4);
    run(sim, 0.1);
    aimAt(sim, toyMid(t));
    use(sim);
    // At the foot of the cliff, from back here
    aimAt(sim, { x: X + 2.2, y: 21.6, z: A.cliff });
    run(sim, DT * 3);
    expect(t.size).toBeGreaterThan(2.3);
    use(sim);
    run(sim, 1);
    expect(t.size).toBeLessThan(4.5);
    expect(t.box.min.y).toBeCloseTo(20, 1);
    const c = toyMid(t);
    // Up on the block at the cliff's foot, onto it, and up
    go(sim, X, A.studio - 14, 4);
    go(sim, X, A.cliff + 1.2, 2, { jump: (i) => i === 0 || i === 40 });
    run(sim, 0.8);
    expect(sim.player.pos.y).toBeCloseTo(21.5, 1);
    go(sim, c.x, c.z, 2, { jump: (i) => i === 0 || i === 45, near: 0.8 });
    run(sim, 0.5);
    expect(sim.player.pos.y).toBeGreaterThan(22);
    go(sim, c.x, A.cliff - 2, 2.5, { jump: (i) => i === 0 || i === 45 });
    expect(sim.player.pos.y).toBeCloseTo(A.deck, 1);
  });

  it("the block jammed in the way: too big from up close; from right back, at your feet, it's a pebble", () => {
    const sim = stage(), t = sim.toys[1];
    put(sim, X, A.deck, A.cliff - 14.5);
    run(sim, 0.1);
    aimAt(sim, toyMid(t));
    expect(sim.illusionUse).toBe('tooBig');
    go(sim, X, A.cliff - 20, 2);
    expect(sim.player.pos.z).toBeGreaterThan(A.balcony + 5); // (no squeezing by)
    put(sim, X, A.deck, A.cliff - 2);
    run(sim, 0.1);
    aimAt(sim, toyMid(t));
    expect(sim.illusionUse).toBe('grab');
    use(sim);
    Object.assign(sim.player, { yaw: 1.2, pitch: -1.1 });
    run(sim, DT * 3);
    expect(t.size).toBeLessThan(1);
    use(sim);
    run(sim, 0.6);
    go(sim, X, A.balcony - 3, 6);
    expect(sim.player.pos.z).toBeLessThan(A.balcony - 2);
  });

  it('the mark over the void: something big enough, put there from here, and there is a bridge', () => {
    const sim = stage(), t = sim.toys[2];
    put(sim, X - 3, A.deck, A.balcony - 6);
    run(sim, 0.1);
    // From too far off, it's a little thing: too light
    aimAt(sim, toyMid(t));
    use(sim);
    expect(t.held).toBe(true);
    go(sim, X + 6, A.balcony - 11, 3, { look: () => aimAt(sim, { x: A.mark.x, y: A.mark.y + 2.6, z: A.mark.z }) });
    run(sim, DT * 3);
    expect(t.size).toBeGreaterThan(2.6);
    use(sim);
    const ev = run(sim, 2);
    expect(ev.some((e) => e.type === 'toy' && e.what === 'set')).toBe(true);
    go(sim, X, A.life - 3, 8);
    expect(sim.player.pos.z).toBeLessThan(A.life - 2);
  });

  it('left up on the cliff with you down below it, it comes home', () => {
    const sim = stage(), t = sim.toys[0];
    put(sim, X + 4, A.deck, A.cliff - 4);
    Object.assign(t.box.min, { x: X, y: A.deck, z: A.cliff - 8 });
    Object.assign(t.box.max, { x: X + 1, y: A.deck + 1, z: A.cliff - 7 });
    t.size = 1;
    run(sim, TOY.miss + 1);
    expect(t.size).toBe(1);
    put(sim, X, COURT.y, A.studio - 8);
    run(sim, TOY.miss + 1);
    expect(t.size).toBe(t.spec.size);
  });

  it('off into the void, a toy comes home', () => {
    const sim = stage(), t = sim.toys[2];
    put(sim, X - 3, A.deck, A.balcony - 6);
    run(sim, 0.1);
    aimAt(sim, toyMid(t));
    use(sim);
    Object.assign(sim.player, { yaw: 1.1, pitch: 0.03 });
    run(sim, DT * 3);
    use(sim);
    const ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'toy' && e.what === 'lost')).toBe(true);
    expect(t.size).toBe(t.spec.size);
    expect(TOY.most).toBeGreaterThan(t.size);
  });
});

describe('the Life Class', () => {
  it('watched, they stand; look away and they come; and they hurt', () => {
    const sim = stage(), m = sim.models[0];
    put(sim, X, A.deck, A.life - 5);
    run(sim, 0.1);
    const at = { ...m.pos };
    run(sim, 2, () => { aimAt(sim, { ...m.pos, y: m.pos.y + 1 }); return {}; });
    expect(Math.hypot(m.pos.x - at.x, m.pos.z - at.z)).toBeLessThan(0.5);
    sim.player.yaw = Math.PI;
    const ev = run(sim, 6);
    expect(ev.some((e) => e.type === 'model' && e.what === 'touch')).toBe(true);
    expect(ev.some((e) => e.type === 'hurt')).toBe(true);
  });

  it('let them come over their marks, hold them there with your eyes, and the gate opens', () => {
    const sim = stage();
    sim.hp = 1e6;
    put(sim, X, A.deck, A.life - 3);
    const ev: SimEvent[] = [];
    for (const [i, k] of Q.poses.entries()) {
      // Stand past the mark, back to them; turn as one steps onto it
      for (let tries = 0; tries < 12 && !sim.posed[i]; tries++) {
        const far = () => sim.models.slice(0, 3).filter((m) => !m.set);
        put(sim, k.at.x, A.deck, k.at.z + 5);
        ev.push(...run(sim, 5, () => { sim.player.yaw = Math.PI; return {}; }, () => far().some((m) => Math.hypot(m.pos.x - k.at.x, m.pos.z - k.at.z) < MODEL.mark * 0.6)));
        const on = far().find((m) => Math.hypot(m.pos.x - k.at.x, m.pos.z - k.at.z) < MODEL.mark);
        if (on) ev.push(...run(sim, 1, () => { aimAt(sim, { ...on.pos, y: on.pos.y + 1 }); return {}; }));
        else for (const m of far()) m.pos = { ...m.spec.at }; // (all come past: they'd be walked back)
      }
      expect(sim.posed[i], `mark ${i}`).toBe(true);
    }
    expect(ev.some((e) => e.type === 'model' && e.what === 'gate')).toBe(true);
    expect(sim.culled.has('lifeGate')).toBe(true);
  });

  it('the avenue: run for it and they have you; walk it backwards and they never move', () => {
    for (const back of [false, true]) {
      const sim = stage();
      sim.cullGroup('lifeGate');
      put(sim, X, A.deck, A.avenue - 1);
      const ev = run(sim, 12, () => { sim.player.yaw = back ? Math.PI : 0; return { moveZ: back ? -1 : 1 }; }, () => sim.player.pos.z < A.avenue - 34);
      expect(sim.player.pos.z).toBeLessThan(A.avenue - 33);
      expect(ev.some((e) => e.type === 'model' && e.what === 'touch')).toBe(!back);
    }
  });
});

describe('the endless stair', () => {
  /** Round it, a corner at a time (anticlockwise up, clockwise down). */
  function round(sim: Sim, up: boolean, corners: number): SimEvent[] {
    const s = A.stair, k = [[1, 1], [1, -1], [-1, -1], [-1, 1]], out: SimEvent[] = [];
    for (let i = 1; i <= corners; i++) {
      const c = k[(((up ? i : -i) % 4) + 4) % 4];
      out.push(...go(sim, s.x + c[0] * 3.8, s.z + c[1] * 3.8, 4, { near: 0.5 }));
    }
    return out;
  }
  it('up, it goes on for ever; down one turn, and you are out at the top', () => {
    const sim = stage();
    put(sim, A.stair.x + 3.8, A.deck, A.stair.z + 3.8);
    const ev = round(sim, true, 16);
    expect(ev.filter((e) => e.type === 'stair' && !e.out).length).toBeGreaterThanOrEqual(3);
    expect(sim.player.pos.y).toBeLessThan(A.deck + 13);
    put(sim, A.stair.x + 3.8, A.deck, A.stair.z + 3.8);
    const ev2 = round(sim, false, 3);
    expect(ev2.some((e) => e.type === 'stair' && e.out)).toBe(true);
    expect(sim.player.pos.y).toBeCloseTo(A.high, 0);
    go(sim, X, A.stair.z - 9, 3);
    expect(sim.player.pos.z).toBeLessThan(A.stair.z - 8);
    expect(sim.player.pos.y).toBeCloseTo(A.high, 0);
  });
});

describe('the glass', () => {
  /** Over the stones, one after the other, looking through the pane (or not). */
  function cross(looks: boolean) {
    const sim = stage(), g = Q.glass;
    put(sim, X, A.high, A.glass + 8);
    let i = 0, low = Infinity;
    run(sim, 25, (n) => {
      const p = sim.player.pos;
      while (i < g.stones.length && p.z < (g.stones[i].min.z + g.stones[i].max.z) / 2 + 0.7) i++;
      const s = g.stones[Math.min(i, g.stones.length - 1)], x = i < g.stones.length ? (s.min.x + s.max.x) / 2 : X, z = i < g.stones.length ? (s.min.z + s.max.z) / 2 : g.z1 - 12;
      const gl = sim.glass!;
      if (looks) aimAt(sim, { ...gl.pos, y: gl.pos.y - 0.8 }); else { sim.player.yaw = 0; sim.player.pitch = -1.3; }
      const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1, y = sim.player.yaw;
      if (p.z < A.glass - 0.5) low = Math.min(low, p.y);
      // Off the edge of what you're on: jump
      const edge = !sim.solids.some((b) => b.max.y <= p.y + 0.1 && b.max.y > p.y - 0.5 && p.x + (dx / l) * 0.45 > b.min.x && p.x + (dx / l) * 0.45 < b.max.x && p.z + (dz / l) * 0.45 > b.min.z && p.z + (dz / l) * 0.45 < b.max.z);
      return { moveX: (dx / l) * Math.cos(y) - (dz / l) * Math.sin(y), moveZ: -(dx / l) * Math.sin(y) - (dz / l) * Math.cos(y), jumpPressed: edge && sim.player.grounded && n % 2 === 0, jumpHeld: true };
    }, () => sim.player.pos.z < g.z1 - 6 || low < A.high - 5);
    return sim.player.pos.z < g.z1 - 5 && low > A.high - 3;
  }
  it('look through it and keep up, and you are over; do not look, and there is nothing there', () => {
    expect(cross(true)).toBe(true);
    expect(cross(false)).toBe(false);
    expect(GLASS.lasts).toBeLessThan(3);
  });
});

describe('the fold', () => {
  /** Down the road, jumping gaps, sliding the beam. */
  function down(sim: Sim, most: number) {
    const ev: SimEvent[] = [];
    let last = 0;
    ev.push(...run(sim, most, (n) => {
      const p = sim.player.pos;
      sim.player.yaw = 0;
      sim.player.pitch = -0.05;
      const under = (d: number) => sim.solids.some((b) => p.x > b.min.x - 0.3 && p.x < b.max.x + 0.3 && p.z - d > b.min.z && p.z - d < b.max.z && b.max.y <= p.y + 0.5 && b.max.y > p.y - 1.2);
      const beam = VANTAGE_LEVEL.blocks.some((b) => b.kind === 'wall' && !b.group && b.max.x - b.min.x > 8.5 && b.max.z - b.min.z < 1.1 && b.min.y > p.y + 0.6 && b.min.y < p.y + 1.7 && p.z - b.max.z < 2 && p.z > b.min.z);
      const jump = (!under(0.5) && sim.player.grounded) || (!sim.player.grounded && sim.player.vel.y < -2 && n - last > 40 && !under(1));
      if (jump) last = n;
      return { moveZ: 1, jumpPressed: jump, jumpHeld: true, slidePressed: beam };
    }, () => sim.player.pos.z < ISLE4.max.z - 3 || sim.player.pos.y < COURT.y - 6));
    return ev;
  }
  it('run it: bridges come together ahead of you, the wall has a door in it, and the road is gone behind you', () => {
    const sim = stage();
    sim.hp = 1e6;
    put(sim, X, A.high, A.fold + 6);
    const ev = down(sim, 45);
    run(sim, 2);
    expect(sim.player.pos.z).toBeLessThan(ISLE4.max.z - 2);
    expect(sim.player.pos.y).toBeCloseTo(COURT.y, 0);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(ev.filter((e) => e.type === 'vantageAligned').length).toBe(3);
    run(sim, 6);
    expect(sim.fold!.gone).toBe(Q.fold.pieces.length);
  });
  it('dawdle, and it goes from under you; you are back at the top, and so is the road', () => {
    const sim = stage();
    sim.hp = 1e6;
    put(sim, X, A.high, A.fold + 4);
    run(sim, 0.2);
    go(sim, X, A.fold - 10, 5);
    const ev = run(sim, 8, {}, () => sim.player.pos.z > A.fold + 1);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(sim.fold!.gone).toBe(0);
    expect(sim.culled.has('fold0')).toBe(false);
  });
});

/** Fights VANTAGE on foot: to its eye (the right one), looking up at it, firing; out from under its strikes; eyes on
 *  its feet over the watched tiles; and at the end, picks it up. */
function fightBot(sim: Sim, most: number) {
  const b = sim.boss!, log: { act: number; t: number }[] = [], got: SimEvent[] = [];
  let hurt = 0, act = 0, n = 0;
  for (; n < most / DT; n++) {
    const s = b.penrose!, p = sim.player, c = penroseCentre(b);
    if (s.act !== act) { act = s.act; log.push({ act, t: +(n * DT).toFixed(1) }); }
    const eyes = penroseEyes(b), goal = s.act === 4 ? { x: COURT.x, z: COURT.z + 8 } : eyes[0] ?? { x: COURT.x, z: COURT.z + 8 };
    let dx = goal.x - p.pos.x, dz = goal.z - p.pos.z;
    const m = s.marks.find((k) => !k.hit && k.warn < 0.8 && Math.hypot(k.pos.x - p.pos.x, k.pos.z - p.pos.z) < PENROSE.strike.radius + 0.6) ?? s.magma.map((k) => ({ pos: k.pos })).find((k) => Math.hypot(k.pos.x - p.pos.x, k.pos.z - p.pos.z) < PENROSE.magma.radius + 0.7);
    if (m) { dx = p.pos.x - m.pos.x + 0.01; dz = p.pos.z - m.pos.z; }
    const onShy = TILES_SHY.stones.some((k) => p.pos.x > k.min.x && p.pos.x < k.max.x && p.pos.z > k.min.z && p.pos.z < k.max.z);
    aimAt(sim, c);
    // Over the tiles: eyes on the watched ones; off a shy one (or onto one) with a jump, and change where you look in the air
    let jump = false;
    if (s.act === 3) {
      const k = TILES_SHY.stones.filter((q) => goal.x > q.min.x - 1 && goal.x < q.max.x + 1 && goal.z > q.min.z - 1 && goal.z < q.max.z + 1);
      const to = (q: { min: Vec3; max: Vec3 }) => Math.hypot(Math.max(q.min.x - p.pos.x, 0, p.pos.x - q.max.x), Math.max(q.min.z - p.pos.z, 0, p.pos.z - q.max.z));
      const gap = Math.min(...k.map(to));
      if (gap > 0 && !(gap < 2.2 && !p.grounded)) { if (p.grounded || !onShy) { if (!(onShy && p.grounded)) { p.yaw = Math.atan2(-dx, -dz); p.pitch = -1.05; } } else { p.yaw = Math.atan2(-dx, -dz); p.pitch = -1.05; } }
      jump = p.grounded && gap > 0 && (onShy || gap < 1.3) && n % 2 === 0;
    }
    const l = Math.hypot(dx, dz), v = l > 0.35 || m ? 1 : 0, y = p.yaw;
    sim.step({ ...idle, moveX: v * ((dx / l) * Math.cos(y) - (dz / l) * Math.sin(y)), moveZ: v * (-(dx / l) * Math.sin(y) - (dz / l) * Math.cos(y)), jumpPressed: jump, jumpHeld: true, fireHeld: n % 40 > 4, firePressed: n % 40 === 5, blastPressed: n % 1200 === 0, usePressed: sim.illusionUse === 'pick' }, DT);
    for (const e of sim.drain()) {  got.push(e); if (e.type === 'hurt') hurt++; }
    if (got.at(-1)?.type === 'bossDefeated' || got.some((e) => e.type === 'bossDefeated') || sim.dying > 0) break;
  }
  return { t: n * DT, hurt, log, got, hp: b.hp };
}

describe('VANTAGE, four acts', () => {
  it('on foot, with the life you have, it can be beaten, through all four acts; and a fresh go starts at the act you got to', () => {
    const sim = stage();
    put(sim, X + 3, COURT.y, COURT.z + 18);
    run(sim, PENROSE.introTime + 1);
    const r = fightBot(sim, 200);
    expect(r.log.map((k) => k.act)).toEqual([1, 2, 3, 4]);
    expect(r.got.some((e) => e.type === 'bossDefeated')).toBe(true);
    expect(r.t).toBeGreaterThan(60);
    const again = stage();
    again.vantageAct = 3;
    put(again, X, COURT.y, COURT.z + 18);
    run(again, 1);
    put(again, X, COURT.y, COURT.z + 24.4);
    run(again, PENROSE.introTime + 2);
    expect(again.boss!.penrose!.act).toBe(3);
    expect(again.tiled).toBe(true);
    // Fall through: back on the rim, a bit worse off
    put(again, X, COURT.y - 3, COURT.z);
    again.invuln = 0;
    const ev = run(again, 4, {}, () => again.player.pos.y > COURT.y - 0.5);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(again.dying).toBe(0);
  });
  it('stand about, and it has you', () => {
    const sim = stage();
    put(sim, X, COURT.y, COURT.z + 18);
    const ev = run(sim, 120, {}, () => sim.dying > 0);
    expect(ev.some((e) => e.type === 'died')).toBe(true);
  });

  it('its tiles: a shy one under its eye, whichever eighth it has turned', () => {
    expect(HANG).toBe(PENROSE.height);
    const sim = stage(), b = sim.boss!;
    b.penrose!.act = 3;
    for (let i = 0; i < 8; i++) {
      b.penrose!.yaw = (i * Math.PI) / 4;
      const e = penroseEye(b);
      expect(EYES.some((k) => Math.hypot(k.x - e.x, k.z - e.z) < 0.3)).toBe(true);
      expect(TILES_SHY.stones.some((k) => e.x > k.min.x && e.x < k.max.x && e.z > k.min.z && e.z < k.max.z)).toBe(true);
    }
    expect(TILES_WATCHED.stones.length).toBeGreaterThan(40);
  });
  it('in bits, from the right eye it is one triangle; from the wrong ones it is not', () => {
    const sim = stage(), b = sim.boss!;
    b.mode = 'transform';
    b.penrose!.shift = { to: 2, t: PENROSE.shiftTime };
    put(sim, X, COURT.y, COURT.z + 20);
    run(sim, 1.2);
    const p = b.penrose!;
    expect(p.act).toBe(2);
    const spread = (e: Vec3) => { const [a, , , d] = penroseCornersAt(b).map((c) => ({ x: c.x - e.x, y: c.y - e.y - 1.55, z: c.z - e.z })); const l = Math.hypot(a.x, a.y, a.z), m = Math.hypot(d.x, d.y, d.z); return Math.acos(Math.min(1, (a.x * d.x + a.y * d.y + a.z * d.z) / l / m)); };
    const [r, ...wrong] = penroseEyes(b);
    expect(spread(r)).toBeLessThan(0.02);
    for (const w of wrong) expect(spread(w)).toBeGreaterThan(0.12);
    put(sim, r.x, r.y, r.z);
    const ev = run(sim, 2, () => { sim.invuln = 1; put(sim, r.x, r.y, r.z); aimAt(sim, penroseCentre(b)); return {}; });
    expect(ev.some((e) => e.type === 'vantageCue' && e.what === 'snap')).toBe(true);
  });
  it('a long way off it is small enough to pick up; and that is the end of it', () => {
    const sim = stage(), b = sim.boss!;
    sim.hp = 1e6;
    b.mode = 'transform';
    b.penrose!.shift = { to: 4, t: PENROSE.shiftTime };
    put(sim, X, COURT.y, COURT.z + 10);
    run(sim, 0.5);
    aimAt(sim, penroseCentre(b));
    expect(penroseInReach(b, sim.eye(), lookDir(sim.player.yaw, sim.player.pitch))).toBe(false);
    const ev = run(sim, 20, () => { aimAt(sim, penroseCentre(b)); return { usePressed: sim.illusionUse === 'pick' }; }, () => sim.handful);
    ev.push(...run(sim, 3, (i) => ({ firePressed: i === 90 })));
    for (const what of ['small', 'taken', 'dashed']) expect(ev.some((e) => e.type === 'vantageCue' && e.what === what), what).toBe(true);
    expect(ev.some((e) => e.type === 'bossDefeated')).toBe(true);
  });
  it('there is something to say about all of it', () => {
    for (const id of ['vantageStudio', 'vantageJam', 'vantageMark', 'vantageLife', 'vantageAvenue', 'vantageStair', 'vantageGlass', 'vantageFold', 'vantageLast', 'act2', 'act3', 'act4', 'small', 'taken']) expect(LINES[id]?.length, id).toBeGreaterThan(0);
  });
});
