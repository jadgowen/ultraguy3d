// Bolts and Rivet's bench: CULL's machines drop bolts (in the story), bosses leave a pile, and each upgrade
// does what it says.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { LINE } from '../src/game/line';
import type { Level } from '../src/game/level';
import { TUNING } from '../src/game/player';
import { CHARGE } from '../src/game/shots';
import { MAX_HP, SHELL, type SimInput, Sim } from '../src/game/sim';
import { BOLTS, UPGRADE, UPGRADES, type UpgradeId, canBuy, plated, rollBolt } from '../src/game/upgrades';
import { HAULER } from '../src/levels/hauler';
import { HAULER as LINES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

const FLAT: Level = {
  name: 'TEST',
  blocks: [{ kind: 'floor', min: v3(-30, -1, -30), max: v3(30, 0, 30) }],
  spawn: v3(0, 0, 0),
  spawnYaw: 0,
  killY: -20,
  checkpoints: [],
  enemies: [{ kind: 'hopper', pos: v3(0, 0.6, -6) }],
  pickups: [],
  doors: [],
  water: [],
  goal: null,
  boss: null,
};

function sim(upgrades: UpgradeId[] = [], bolts = true, rng = () => 0.5) {
  const s = new Sim(FLAT, rng, [], { upgrades, bolts });
  for (let i = 0; i < 30; i++) s.step(idle, DT); // settle onto the floor
  s.drain();
  return s;
}

function run(s: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const ev = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    s.step({ ...idle, ...input }, DT);
    ev.push(...s.drain());
  }
  return ev;
}

/** Beats the test hopper outright. */
function kill(s: Sim) {
  const e = s.enemies[0];
  (s as unknown as { hitEnemy: (e: unknown, d: number, at: unknown) => string }).hitEnemy(e, 99, e.pos);
}

describe('bolts', () => {
  it('a beaten machine mostly drops some; now and then a big handful', () => {
    expect(rollBolt(v3(), () => 0.9)).toBeNull();
    expect(rollBolt(v3(), () => 0.5)).toMatchObject({ kind: 'bolt', big: false });
    expect(rollBolt(v3(), () => 0.05)).toMatchObject({ kind: 'bolt', big: true });
  });

  it('only in the story: the prototype stages drop none', () => {
    const story = sim([], true, () => 0.01);
    kill(story);
    expect(story.pickups.some((p) => p.kind === 'bolt')).toBe(true);
    const proto = sim([], false, () => 0.01);
    kill(proto);
    expect(proto.pickups.some((p) => p.kind === 'bolt')).toBe(false);
  });

  it("walk into them and they're yours", () => {
    const s = sim([], true, () => 0.01);
    kill(s);
    const bolt = s.pickups.find((p) => p.kind === 'bolt')!;
    bolt.pos = { ...s.player.pos, y: s.player.pos.y + 0.8 };
    const ev = run(s, 0.1);
    expect(ev.find((e) => e.type === 'boltsGot')).toMatchObject({ n: BOLTS.big });
    expect(s.pickups.includes(bolt)).toBe(false);
  });
});

describe("Rivet's bench", () => {
  it('one of each; some need the tool first; and you need the bolts', () => {
    expect(canBuy('plating', 100, [], [])).toBe('ok');
    expect(canBuy('plating', 100, ['plating'], [])).toBe('owned');
    expect(canBuy('springCoils', 100, [], [])).toBe('needs');
    expect(canBuy('springCoils', 100, [], ['springBoots'])).toBe('ok');
    expect(canBuy('plating', UPGRADES.plating.price - 1, [], [])).toBe('short');
  });

  it("is in the Hauler, by Rivet, and he has something to say about it", () => {
    expect(HAULER.interacts?.some((i) => i.id === 'bench')).toBe(true);
    expect(LINES.bench.length).toBeGreaterThan(0);
  });

  it('a full playthrough earns enough for most of it, not all', () => {
    const total = Object.values(UPGRADES).reduce((a, u) => a + u.price, 0);
    expect(total).toBeGreaterThan(BOLTS.boss * 8); // the bosses alone don't buy everything
    expect(Math.max(...Object.values(UPGRADES).map((u) => u.price))).toBeLessThanOrEqual(BOLTS.boss * 3);
  });
});

describe('the upgrades', () => {
  it('CHARGE COIL: full charge sooner', () => {
    const time = (ups: UpgradeId[]) => {
      const s = sim(ups);
      s.step({ ...idle, firePressed: true, fireHeld: true }, DT);
      let t = 0;
      while (s.chargeLevel < 2 && t < 3) {
        s.step({ ...idle, fireHeld: true }, DT);
        t += DT;
      }
      return t;
    };
    expect(time([])).toBeCloseTo(CHARGE.full, 1);
    expect(time(['chargeCoil'])).toBeCloseTo(CHARGE.full / UPGRADE.chargeRate, 1);
  });

  it('SPRING COILS: a higher double jump (with the Spring Boots)', () => {
    const peak = (ups: UpgradeId[]) => {
      const s = sim(ups);
      let top = 0;
      for (let i = 0; i < 200; i++) {
        s.step({ ...idle, jumpPressed: i === 0 || i === 36, jumpHeld: true }, DT);
        top = Math.max(top, s.player.pos.y);
      }
      return top;
    };
    expect(UPGRADE.airJumpSpeed).toBeGreaterThan(TUNING.airJumpSpeed);
    expect(peak(['springCoils'])).toBeGreaterThan(peak([]) + 0.4);
  });

  it('ARMOUR PLATING: a quarter off every hit, but a fall still finishes you', () => {
    expect(plated(4, MAX_HP)).toBe(3);
    expect(plated(1, MAX_HP)).toBe(1);
    expect(plated(MAX_HP, MAX_HP)).toBe(MAX_HP);
    const s = sim(['plating']);
    s.tools.delete('aegisShell');
    s.shell = 0;
    s.hurt(8, null);
    expect(s.hp).toBe(MAX_HP - 6);
  });

  it('AEGIS CELLS: the shell comes back sooner and faster', () => {
    const refill = (ups: UpgradeId[]) => {
      const s = sim(ups);
      for (const e of s.enemies) e.alive = false; // nothing to keep hitting you
      s.hurt(SHELL.max, null);
      let t = 0;
      while (s.shell < SHELL.max && t < 10) {
        s.invuln = 0;
        s.step(idle, DT);
        t += DT;
      }
      return t;
    };
    expect(refill(['aegisCells'])).toBeLessThan(refill([]) / 1.8);
  });

  it('LONG LINE: the Ray Line reaches further', () => {
    expect(sim().lineRange).toBe(LINE.range);
    expect(sim(['longLine']).lineRange).toBe(UPGRADE.lineRange);
  });

  it("PIP'S MAGNET: pickups nearby come to you", () => {
    for (const has of [false, true]) {
      const s = sim(has ? ['pipMagnet'] : [], true, () => 0.01);
      kill(s);
      const bolt = s.pickups.find((p) => p.kind === 'bolt')!;
      bolt.pos = v3(s.player.pos.x + 3.5, 0.3, s.player.pos.z);
      bolt.grounded = true;
      const ev = run(s, 1);
      expect(ev.some((e) => e.type === 'boltsGot')).toBe(has);
    }
  });

  it('bought at the bench, it works at once', () => {
    const s = sim();
    expect(s.lineRange).toBe(LINE.range);
    s.fit('longLine');
    expect(s.lineRange).toBe(UPGRADE.lineRange);
  });
});
