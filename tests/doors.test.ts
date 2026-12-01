import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { DOOR, createDoor, doorSolid, stepDoor } from '../src/game/doors';
import type { DoorSpec } from '../src/game/level';

const DT = 1 / 120;
// A door across X at z = 0, 4 m wide, 4 m tall.
const spec: DoorSpec = { axis: 'z', box: { min: v3(-2, 0, -0.3), max: v3(2, 4, 0.3) } };

function run(d: ReturnType<typeof createDoor>, feet: ReturnType<typeof v3>, seconds: number) {
  const events: string[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const e = stepDoor(d, DT, feet);
    if (e) events.push(e);
  }
  return events;
}

describe('doors', () => {
  it('stay shut until you walk up to them', () => {
    const d = createDoor(spec);
    run(d, v3(0, 0, 5), 1);
    expect(d.state).toBe('closed');
    expect(doorSolid(d)).not.toBeNull();
  });

  it('open as you approach, then are out of the way', () => {
    const d = createDoor(spec);
    const ev = run(d, v3(0, 0, 1), DOOR.openTime + 0.1);
    expect(ev).toEqual(['opening']);
    expect(d.state).toBe('open');
    expect(doorSolid(d)).toBeNull();
  });

  it('do not open for someone off to the side of the doorway', () => {
    const d = createDoor(spec);
    run(d, v3(6, 0, 1), 1);
    expect(d.state).toBe('closed');
  });

  it('slide up while opening: the solid part rises', () => {
    const d = createDoor(spec);
    run(d, v3(0, 0, 1), DOOR.openTime / 2);
    expect(doorSolid(d)!.min.y).toBeGreaterThan(1);
  });

  it('shut and lock behind you once you are through', () => {
    const d = createDoor(spec);
    run(d, v3(0, 0, 1), DOOR.openTime + 0.1);
    expect(run(d, v3(0, 0, 0.5), 0.5)).toEqual([]); // standing in it: stays open
    const ev = run(d, v3(0, 0, -3), DOOR.openTime + 0.1);
    expect(ev).toEqual(['closing', 'locked']);
    expect(d.state).toBe('locked');
    expect(run(d, v3(0, 0, -1), 1)).toEqual([]); // and stays shut
  });
});
