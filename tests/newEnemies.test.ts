// CULL's four new machines (src/game/enemies.ts): the warden (a shield you have to get round), the bomber
// (drops bombs that burst where they land), the splitter (breaks into two small ones) and the burrower
// (digs at you under the floor, bursts up with a ring of shots). And where they're placed.
import { describe, expect, it } from 'vitest';
import { type Box, type Vec3, bodyBox, boxesOverlap, v3 } from '../src/game/collision';
import {
  BOMBER, BURROWER, type Enemy, type EnemyKind, SPLITTER, WARDEN,
  contactDamage, createEnemy, damageEnemy, guards, recoil, splitPieces, stepEnemy, stepEnemyShot, touches,
} from '../src/game/enemies';
import { type SimInput, Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels/index';
import { MACHINES } from '../src/story/script';

const DT = 1 / 120;
const floor: Box = { min: v3(-30, -1, -30), max: v3(30, 0, 30) };
const ctx = (target: Vec3, solids: Box[] = [floor], time = 0) => ({ target, solids, time, killY: -10, rng: () => 0.5 });
const NOWHERE: Box = { min: v3(1e4, 1e4, 1e4), max: v3(1e4 + 1, 1e4 + 1, 1e4 + 1) };

/** Runs an enemy for a while at a fixed target; returns the shots it fired (volleys too). */
function run(e: Enemy, seconds: number, target: Vec3, solids: Box[] = [floor]) {
  const shots = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const s = stepEnemy(e, DT, ctx(target, solids, i * DT));
    if (s) shots.push(s);
    if (e.volley) {
      shots.push(...e.volley);
      e.volley = undefined;
    }
  }
  return shots;
}

describe('the warden', () => {
  it('its shield takes hits from in front, not from behind', () => {
    const e = createEnemy({ kind: 'warden', pos: v3(0, 0.8, 0) });
    e.yaw = 0; // facing -Z
    // A shot coming at its front travels +Z
    expect(damageEnemy(e, 2, v3(0, 0, 1))).toBe('guarded');
    expect(e.hp).toBe(WARDEN.hp);
    // From behind (travelling -Z) and from the side it's open
    expect(damageEnemy(e, 2, v3(0, 0, -1))).toBe('hit');
    expect(damageEnemy(e, 2, v3(-1, 0, 0))).toBe('hit');
    expect(e.hp).toBe(WARDEN.hp - 4);
  });

  it('turns slowly, so you can get round it', () => {
    const e = createEnemy({ kind: 'warden', pos: v3(0, 0.8, 0) });
    e.aware = true;
    // You're straight behind it: a quarter of a second later it has barely started to turn
    run(e, 0.25, v3(0, 1.1, 6));
    expect(guards(e, v3(0, 0, -1))).toBe(false);
  });

  it('closes in, bashes, and hangs open after (hit it anywhere then)', () => {
    const e = createEnemy({ kind: 'warden', pos: v3(0, 0.8, 0) });
    const seen = new Set<string>();
    let openHit = '';
    for (let i = 0; i < Math.round(6 / DT); i++) {
      stepEnemy(e, DT, ctx(v3(0, 1.1, -2.2)));
      seen.add(e.state ?? 'idle');
      if (e.state === 'bash') expect(contactDamage(e)).toBe(WARDEN.bashDamage);
      if (e.state === 'open' && !openHit) openHit = damageEnemy(e, 1, v3(0, 0, 1)); // from in front
    }
    expect([...seen]).toEqual(expect.arrayContaining(['idle', 'wind', 'bash', 'open']));
    expect(openHit).toBe('hit');
  });

  it('in the sim, your shots glance off the shield, and land from behind', () => {
    const level = { ...CHAPTERS.mission1.level, enemies: [{ kind: 'warden' as const, pos: v3(0, -50, 0) }] };
    const sim = new Sim(level, () => 0.5, [], { tools: [] });
    const w = sim.enemies[0];
    const p = sim.player.pos;
    const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
    const shoot = (facing: number) => {
      w.pos = { x: p.x, y: p.y + 0.8, z: p.z - 6 };
      w.vel = v3();
      w.state = 'idle';
      w.timer = 99;
      sim.player.yaw = 0;
      sim.player.pitch = 0;
      const events = [];
      for (let i = 0; i < 90; i++) {
        w.yaw = facing;
        w.timer = 99;
        w.pos = { x: p.x, y: p.y + 0.8, z: p.z - 6 };
        sim.step(i === 0 ? { ...idle, firePressed: true, fireHeld: true } : idle, DT);
        events.push(...sim.drain());
      }
      return events;
    };
    const front = shoot(Math.PI); // facing you (+Z)
    expect(front.some((ev) => ev.type === 'guarded' && ev.shield)).toBe(true);
    expect(w.hp).toBe(WARDEN.hp);
    const back = shoot(0); // facing away
    expect(back.some((ev) => ev.type === 'enemyHit')).toBe(true);
    expect(w.hp).toBeLessThan(WARDEN.hp);
  });

  it('a bash that lands on you stops there, shield down', () => {
    const e = createEnemy({ kind: 'warden', pos: v3(0, 0.8, 0) });
    e.state = 'bash';
    recoil(e, v3(0, 0, -1));
    expect(e.state).toBe('open');
  });
});

describe('the bomber', () => {
  it('flies over you, and drops a bomb that falls and bursts on the floor', () => {
    const e = createEnemy({ kind: 'bomber', pos: v3(0, 6, 0) });
    const target = v3(6, 1.1, 4);
    const shots = run(e, 4, target);
    expect(Math.hypot(e.pos.x - target.x, e.pos.z - target.z)).toBeLessThan(BOMBER.over);
    expect(Math.abs(e.pos.y - 6)).toBeLessThan(BOMBER.bob + 0.01); // stays up
    expect(shots.length).toBeGreaterThan(0);
    const bomb = shots[0];
    expect(bomb.look).toBe('bomb');
    expect(bomb.blast).toBe(BOMBER.blast);
    let r = null;
    for (let i = 0; i < 300 && !r; i++) r = stepEnemyShot(bomb, DT, [floor], NOWHERE);
    expect(r).toBe('wall');
    expect(bomb.pos.y).toBeCloseTo(0, 1);
  });

  it("won't chase you further than its leash from home", () => {
    const e = createEnemy({ kind: 'bomber', pos: v3(0, 6, 0) });
    run(e, 12, v3(60, 1.1, 0), [floor, { min: v3(-200, -1, -200), max: v3(200, 0, 200) }]);
    expect(Math.hypot(e.pos.x, e.pos.z)).toBeLessThanOrEqual(BOMBER.leash + 0.01);
  });

  it('in the sim, a bomb hurts you if it lands near you', () => {
    const level = { ...CHAPTERS.mission1.level, enemies: [] };
    const sim = new Sim(level, () => 0.5, [], { tools: [] }); // (no Aegis Shell to take it)
    const c = sim.chest();
    const hp = sim.hp;
    sim.enemyShots.push({ pos: { x: c.x + 1, y: c.y + 0.2, z: c.z }, vel: v3(0, -20, 0), life: 3, look: 'bomb', damage: 5, gravity: 20, blast: 2.4 });
    const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
    const events = [];
    for (let i = 0; i < 60; i++) {
      sim.step(idle, DT);
      events.push(...sim.drain());
    }
    expect(events.some((ev) => ev.type === 'bombBoom')).toBe(true);
    expect(sim.hp).toBeLessThan(hp);
  });
});

describe('the splitter', () => {
  it('breaks into two small fast ones; they don\'t split again', () => {
    const e = createEnemy({ kind: 'splitter', pos: v3(0, 0.65, 0) });
    expect(damageEnemy(e, SPLITTER.hp)).toBe('killed');
    const pieces = splitPieces(e);
    expect(pieces).toHaveLength(SPLITTER.pieces);
    for (const p of pieces) {
      expect(p.small).toBe(true);
      expect(p.hp).toBe(SPLITTER.small.hp);
      expect(p.radius).toBe(SPLITTER.small.radius);
      expect(splitPieces(p)).toHaveLength(0);
    }
  });

  it('its pieces chase you faster than it did', () => {
    const big = createEnemy({ kind: 'splitter', pos: v3(0, 0.65, 0) });
    const small = createEnemy({ kind: 'splitter', pos: v3(0, 0.4, 0), small: true });
    big.aware = small.aware = true;
    big.timer = small.timer = 99; // no hops: just rolling
    run(big, 1, v3(0, 1.1, -20));
    run(small, 1, v3(0, 1.1, -20));
    expect(-small.pos.z).toBeGreaterThan(-big.pos.z * 1.5);
  });

  it('in the sim, the pieces join the fight (and the mission waits for them)', () => {
    const level = { ...CHAPTERS.mission1.level, enemies: [{ kind: 'splitter' as const, pos: v3(0, -50, 0) }] };
    const sim = new Sim(level, () => 0.5, []);
    const e = sim.enemies[0];
    e.pos = { ...sim.player.pos, y: sim.player.pos.y + 1, z: sim.player.pos.z - 30 }; // (over a roof, not in it)
    e.hp = 1;
    // Hit it through the sim's own path
    (sim as unknown as { hitEnemy: (e: Enemy, d: number, at: Vec3) => void }).hitEnemy(e, 5, e.pos);
    expect(sim.enemies).toHaveLength(1); // they join at the next step
    const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
    sim.step(idle, DT);
    expect(sim.drain().some((ev) => ev.type === 'split')).toBe(true);
    expect(sim.enemies.filter((x) => x.alive && x.small)).toHaveLength(2);
    expect(sim.enemiesLeft).toBe(2);
  });
});

describe('the burrower', () => {
  it("can't be hurt under the floor; digs at you, bursts up with a ring of shots, sinks again", () => {
    const e = createEnemy({ kind: 'burrower', pos: v3(0, 0.55, 0) });
    expect(e.under).toBe(true);
    expect(damageEnemy(e, 5)).toBe('ignored');
    const target = v3(0, 1.1, -8);
    let surfaced = false;
    let shots = 0;
    let hitUp = '';
    for (let i = 0; i < Math.round(8 / DT) && !surfaced; i++) {
      stepEnemy(e, DT, ctx(target));
      if (e.volley) {
        shots = e.volley.length;
        e.volley = undefined;
      }
      if (e.state === 'up') {
        surfaced = true;
        expect(contactDamage(e)).toBe(BURROWER.popDamage); // right where it comes up
        hitUp = damageEnemy(e, 1);
      }
    }
    expect(surfaced).toBe(true);
    expect(Math.hypot(e.pos.x - target.x, e.pos.z - target.z)).toBeLessThan(BURROWER.surfaceAt + 0.1);
    expect(shots).toBe(BURROWER.volley);
    expect(hitUp).toBe('hit');
    // It stays up a while, then goes back under
    run(e, BURROWER.up + BURROWER.sink + 0.05, v3(20, 1.1, 20));
    expect(e.state).toBe('under');
    expect(damageEnemy(e, 5)).toBe('ignored');
  });

  it("doesn't dig off the edge of its floor", () => {
    const e = createEnemy({ kind: 'burrower', pos: v3(0, 0.55, 0) });
    const small: Box = { min: v3(-2, -1, -2), max: v3(2, 0, 2) };
    run(e, 2, v3(0, 1.1, -8), [small]);
    expect(e.pos.z).toBeGreaterThan(-2);
  });

  it("can't touch you while it's under, only once it's up", () => {
    const e = createEnemy({ kind: 'burrower', pos: v3(0, 0.55, 0) });
    const you = bodyBox(v3(0, 0, 0), { lo: v3(-0.3, 0, -0.3), hi: v3(0.3, 1.8, 0.3) });
    expect(touches(e, you)).toBe(false);
    e.state = 'up';
    e.under = false;
    expect(touches(e, you)).toBe(true);
  });
});

describe('where the new machines are', () => {
  const NEW: EnemyKind[] = ['warden', 'bomber', 'splitter', 'burrower'];
  const found = new Map<EnemyKind, string[]>();
  for (const [id, ch] of Object.entries(CHAPTERS)) {
    const placed = ch.level.enemies.map((s, i) => ({ s, i })).filter(({ s }) => NEW.includes(s.kind));
    if (!placed.length) continue;
    for (const { s } of placed) found.set(s.kind, [...(found.get(s.kind) ?? []), id]);
    it(`${id}: each stands clear, on its floor, and stays put while it's asleep`, () => {
      const sim = new Sim(ch.level, () => 0.5, [], { tools: ['rayLine', 'edgeBlade', 'gravityBoots'] as never });
      const solids = sim.solids as Box[];
      for (const { s, i } of placed) {
        const e = sim.enemies[i];
        e.alive = true;
        e.waiting = false;
        const body = e.kind === 'warden' ? { lo: v3(-0.5, -0.75, -0.5), hi: v3(0.5, 0.75, 0.5) }
          : e.kind === 'bomber' ? BOMBER.body
          : e.kind === 'splitter' ? SPLITTER.body
          : BURROWER.body;
        const inside = solids.find((b) => boxesOverlap(bodyBox(e.pos, body), b));
        expect(inside, `${id} ${s.kind} at ${JSON.stringify(s.pos)} is inside a block`).toBeUndefined();
        const y0 = e.pos.y;
        // You're far away: it doesn't see you; it shouldn't fall either
        for (let k = 0; k < 240; k++) stepEnemy(e, DT, { target: v3(1e3, 1e3, 1e3), solids, time: k * DT, killY: ch.level.killY, rng: () => 0.5 });
        expect(e.alive, `${id} ${s.kind} fell out of the level`).toBe(true);
        if (e.kind !== 'bomber') expect(y0 - e.pos.y, `${id} ${s.kind} at ${JSON.stringify(s.pos)} has nothing under it`).toBeLessThan(0.3);
      }
    });
  }
  it('every new kind is somewhere, from Mission 2 on', () => {
    for (const k of NEW) expect(found.get(k)?.length, k).toBeGreaterThan(0);
  });
});

describe("Rivet's tips", () => {
  it('he has one for each of the new machines', () => {
    for (const k of ['warden', 'bomber', 'splitter', 'burrower']) expect(MACHINES[k]?.length, k).toBeGreaterThan(0);
  });
});
