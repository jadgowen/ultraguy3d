import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import { type PlayerInput, TUNING, createPlayer, stepPlayer } from '../src/game/player';

const DT = 1 / 120;
const floor: Box = { min: v3(-50, -1, -50), max: v3(50, 0, 50) };
const still: PlayerInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false };

function standing() {
  const p = createPlayer(v3(0, 0.3, 0));
  for (let i = 0; i < 60; i++) stepPlayer(p, still, DT, [floor]);
  return p;
}

/** Jumps, then presses jump again at each of `presses` (seconds), holding throughout. Returns the peak height and events. */
function jumpWith(presses: number[]) {
  const p = standing();
  let peak = 0;
  let airJumps = 0;
  for (let i = 0; i < 240; i++) {
    const t = i * DT;
    const press = i === 0 || presses.some((s) => Math.round(s / DT) === i);
    const ev = stepPlayer(p, { ...still, jumpPressed: press, jumpHeld: true }, DT, [floor]);
    if (ev.airJumped) airJumps++;
    peak = Math.max(peak, p.pos.y);
    if (t > 0.1 && p.grounded) break;
  }
  return { peak, airJumps, p };
}

describe('double jump', () => {
  it('a second press in mid-air jumps again, higher than one jump', () => {
    const single = jumpWith([]);
    const double = jumpWith([0.3]);
    expect(double.airJumps).toBe(1);
    expect(double.peak).toBeGreaterThan(single.peak + 1);
  });

  it('only once per jump', () => {
    expect(jumpWith([0.2, 0.35, 0.5]).airJumps).toBe(TUNING.airJumps);
  });

  it('comes back when you land', () => {
    const { p } = jumpWith([0.3]);
    expect(p.grounded).toBe(true);
    expect(p.airJumps).toBe(TUNING.airJumps);
  });

  it('walking off a ledge and jumping in coyote time is a ground jump, so the double jump is still there', () => {
    const ledge: Box = { min: v3(-5, -1, -5), max: v3(5, 0, 5) };
    const p = createPlayer(v3(4.6, 0, 0), -Math.PI / 2);
    for (let i = 0; i < 12; i++) stepPlayer(p, still, DT, [ledge]);
    for (let i = 0; i < 60 && p.grounded; i++) stepPlayer(p, { ...still, moveZ: 1 }, DT, [ledge]);
    const ev = stepPlayer(p, { ...still, moveZ: 1, jumpPressed: true, jumpHeld: true }, DT, [ledge]);
    expect(ev.jumped).toBe(true);
    expect(p.airJumps).toBe(TUNING.airJumps);
  });

  it('falling off a ledge, you can still double jump once', () => {
    const p = createPlayer(v3(0, 10, 0));
    for (let i = 0; i < 30; i++) stepPlayer(p, still, DT, [floor]);
    expect(stepPlayer(p, { ...still, jumpPressed: true, jumpHeld: true }, DT, [floor]).airJumped).toBe(true);
    expect(p.vel.y).toBeGreaterThan(0);
  });
});
