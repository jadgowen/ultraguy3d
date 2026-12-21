// Round 177: locking onto a hook is easier: a much wider cone for hooks, a little further, sticky once locked,
// and a press with nothing locked waits a moment and fires as soon as a hook locks.
import { describe, expect, it } from 'vitest';
import { LINE, hookLock } from '../src/game/line';
import { type SimInput, Sim } from '../src/game/sim';
import { HOOKS, NIGHTLINE_LEVEL } from '../src/levels/nightline';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const eye = { x: 0, y: 0, z: 0 };
const fwd = { x: 0, y: 0, z: -1 };
/** A hook `deg` off straight ahead (up), `dist` away. */
const at = (deg: number, dist: number) => ({ x: 0, y: Math.sin((deg * Math.PI) / 180) * dist, z: -Math.cos((deg * Math.PI) / 180) * dist });

describe('locking onto a hook', () => {
  it('a hook locks from well off your aim (much wider than a machine), and a little past the line\'s reach', () => {
    expect(LINE.hookCone).toBeGreaterThan(LINE.cone * 2);
    expect(hookLock(eye, fwd, [at(28, 15)], [], LINE.range, null)).toBe(0);
    expect(hookLock(eye, fwd, [at(40, 15)], [], LINE.range, null)).toBe(-1);
    expect(hookLock(eye, fwd, [at(5, LINE.range + 4)], [], LINE.range, null)).toBe(0);
  });

  it('the nearest your aim wins', () => {
    expect(hookLock(eye, fwd, [at(25, 12), at(8, 18)], [], LINE.range, null)).toBe(1);
  });

  it("once locked it stays locked, even when another's nearer your aim, till you look well away", () => {
    const hooks = [at(25, 12), at(8, 18)];
    expect(hookLock(eye, fwd, hooks, [], LINE.range, hooks[0])).toBe(0);
    expect(hookLock(eye, fwd, [at(50, 12)], [], LINE.range, null)).toBe(-1);
    const held = at(50, 12);
    expect(hookLock(eye, fwd, [held], [], LINE.range, held)).toBe(0); // (sticky past the cone)
    const gone = at(60, 12);
    expect(hookLock(eye, fwd, [gone], [], LINE.range, gone)).toBe(-1);
  });

  it('press early (nothing locked yet) and it fires as the hook comes into reach', () => {
    const sim = new Sim({ ...NIGHTLINE_LEVEL, enemies: [] }, () => 0.5, [], { tools: ['rayLine'] as never });
    const h = HOOKS[1];
    // Flying at the hook from out of reach, looking at it
    const p = sim.player;
    p.pos = { x: h.x, y: h.y - 6, z: h.z + LINE.range + LINE.hookReach + 4 };
    p.vel = { x: 0, y: 0, z: -24 };
    p.grounded = false;
    p.yaw = 0;
    p.pitch = 0.2;
    sim.step({ ...idle, linePressed: true }, DT);
    let fired = sim.drain().some((e) => e.type === 'lineFired');
    expect(fired).toBe(false);
    for (let i = 0; i < Math.round(LINE.buffer / DT) && !fired; i++) {
      p.vel.y = 0;
      sim.step(idle, DT);
      fired = sim.drain().some((e) => e.type === 'lineFired' && !e.miss);
    }
    expect(fired).toBe(true);
    expect(sim.line?.swing).toBeTruthy();
  });
});
