// Round 171: the HEAVY, CULL's siege machine.
import { describe, expect, it } from 'vitest';
import { bodyBox, v3 } from '../src/game/collision';
import { HEAVY, createEnemy, heavyBeamHits, ringHits, stepEnemy } from '../src/game/enemies';
import { PLAYER_BODY } from '../src/game/player';
import { takeBlow } from '../src/game/react';

const DT = 1 / 120;
const flat = [{ min: v3(-60, -1, -60), max: v3(60, 0, 60) }];
const heavy = () => {
  const e = createEnemy({ kind: 'heavy', pos: v3(0, 1.4, 0) });
  e.grounded = true;
  return e;
};
const ctx = (target: ReturnType<typeof v3>) => ({ target, solids: flat, time: 0, killY: -50, rng: () => 0.3 });

describe('the heavy', () => {
  it('far off: its eye burns, then the beam sweeps right across you at knee height', () => {
    const e = heavy();
    const you = v3(0, 0, -12);
    const box = bodyBox(you, PLAYER_BODY);
    const seen: string[] = [];
    let hit = false;
    for (let t = 0; t < 4 && !hit; t += DT) {
      stepEnemy(e, DT, ctx(v3(0, 1.2, -12)));
      if (e.did) seen.push(e.did);
      if (heavyBeamHits(e, box)) hit = true;
    }
    expect(seen.slice(0, 2)).toEqual(['aim', 'sweep']);
    expect(hit).toBe(true);
  });

  it('jump it: the beam passes under you', () => {
    const e = heavy();
    const box = bodyBox(v3(0, HEAVY.beam.height + 0.4, -12), PLAYER_BODY); // (your feet over it)
    let hit = false;
    for (let t = 0; t < 4; t += DT) {
      stepEnemy(e, DT, ctx(v3(0, 1.2, -12)));
      if (heavyBeamHits(e, box)) hit = true;
    }
    expect(hit).toBe(false);
  });

  it('close in: fists up, the slam, a ring out over the floor (jump it); then it is open', () => {
    const e = heavy();
    let slammed = false;
    for (let t = 0; t < 3 && !slammed; t += DT) {
      stepEnemy(e, DT, ctx(v3(0, 1.2, -3.5)));
      if (e.did === 'slam') slammed = true;
    }
    expect(slammed).toBe(true);
    expect(e.state).toBe('open');
    for (let t = 0; t < 0.15; t += DT) stepEnemy(e, DT, ctx(v3(0, 1.2, -3.5)));
    const r = e.rings![0];
    // Where the ring is now: on the floor it has you; in the air over it, it doesn't
    const at = { x: r.x, y: 0, z: r.z - r.r };
    expect(ringHits(r, at)).toBe(true);
    expect(ringHits(r, { ...at, y: HEAVY.slam.height + 0.1 })).toBe(false);
  });

  it("won't be knocked about, but enough hits stagger it and cost it its beam", () => {
    const e = heavy();
    for (let t = 0; t < HEAVY.rest + HEAVY.beam.aim + 0.1; t += DT) stepEnemy(e, DT, ctx(v3(0, 1.2, -12)));
    expect(e.state).toBe('sweep');
    takeBlow(e, 'blast', v3(0, 0, -1), 4);
    expect(e.pos.x).toBe(0);
    takeBlow(e, 'blast', v3(0, 0, -1), 6);
    expect(e.state).toBe('idle');
    expect(e.beamYaw).toBeUndefined();
  });
});

describe('the heavy in the sim', () => {
  it("armoured: body hits do half; its back (a CRIT) all of it and double; open after a slam, every hit's a CRIT", async () => {
    const { Sim } = await import('../src/game/sim');
    const { MISSION2 } = await import('../src/levels/mission2');
    const sim = new Sim(MISSION2, () => 0.5, [], { tools: [] });
    const e = heavy();
    sim.enemies = [e];
    const hit = (sim as unknown as { hitEnemy: (e: unknown, d: number, at: unknown, dir?: unknown, crit?: boolean) => void }).hitEnemy.bind(sim);
    let hp = e.hp;
    hit(e, 2, e.pos, v3(0, 0, 1));
    expect(hp - e.hp).toBeCloseTo(2 * HEAVY.armour, 5);
    hp = e.hp;
    hit(e, 2, e.pos, v3(0, 0, -1), true);
    expect(hp - e.hp).toBeCloseTo(4, 5);
    e.state = 'open';
    hp = e.hp;
    hit(e, 1, e.pos, v3(0, 0, 1));
    expect(hp - e.hp).toBeCloseTo(2, 5);
  });
});
