import { describe, expect, it } from 'vitest';
import { type GridLevelSource, buildGridLevel, mergeCells } from '../src/game/gridLevel';

function source(rows: string[]): GridLevelSource {
  return {
    name: 'T',
    cell: 2,
    killY: -10,
    spawnYaw: 0,
    doorHeight: 4,
    doorThickness: 0.6,
    terrain: {
      '.': [{ kind: 'floor', bottom: -1, top: 0 }],
      '#': [{ kind: 'wall', bottom: -1, top: 5 }],
      '2': [{ kind: 'floor', bottom: -1, top: 1.6 }],
      ' ': [],
    },
    things: {
      S: { on: '.', spawn: true },
      d: { on: '.', enemy: 'drone' },
      h: { on: '2', enemy: 'hopper' },
      k: { on: '.', pickup: 'small' },
      D: { on: '.', door: true },
      C: { on: '.', checkpoint: true },
      G: { on: '.', goal: true },
    },
    rows,
  };
}

describe('mergeCells', () => {
  it('covers a filled rectangle with one box and an L with two', () => {
    expect(mergeCells([[true, true], [true, true]])).toHaveLength(1);
    expect(mergeCells([[true, false], [true, true]])).toHaveLength(2);
  });
});

describe('buildGridLevel', () => {
  it('places cells on a 2 m grid with north at the top', () => {
    const lvl = buildGridLevel(source(['....', '.S..']));
    expect(lvl.spawn).toEqual({ x: 3, y: 0, z: 3 });
    expect(lvl.blocks).toHaveLength(1); // the whole floor, merged
    expect(lvl.blocks[0].max).toEqual({ x: 8, y: 0, z: 4 });
  });

  it('puts things on the terrain under them', () => {
    const lvl = buildGridLevel(source(['S.d', 'k2h']));
    expect(lvl.enemies.find((e) => e.kind === 'drone')!.pos.y).toBe(3);
    expect(lvl.enemies.find((e) => e.kind === 'hopper')!.pos.y).toBeCloseTo(1.6 + 0.55);
    expect(lvl.pickups[0].pos.y).toBeCloseTo(0.25);
  });

  it('leaves pits empty', () => {
    const lvl = buildGridLevel(source(['S ..']));
    expect(lvl.blocks).toHaveLength(2);
  });

  it('turns a row of D into one door you walk through along Z', () => {
    const lvl = buildGridLevel(source(['#DD#', '.S..']));
    expect(lvl.doors).toHaveLength(1);
    expect(lvl.doors[0].axis).toBe('z');
    expect(lvl.doors[0].box.max.x - lvl.doors[0].box.min.x).toBe(4);
    expect(lvl.doors[0].box.max.z - lvl.doors[0].box.min.z).toBeCloseTo(0.6);
  });

  it('finds the checkpoint and goal', () => {
    const lvl = buildGridLevel(source(['G.C.S']));
    expect(lvl.goal).not.toBeNull();
    expect(lvl.checkpoints).toHaveLength(1);
  });

  it('rejects broken maps', () => {
    expect(() => buildGridLevel(source(['S..', '..']))).toThrow(/wide/);
    expect(() => buildGridLevel(source(['S.x']))).toThrow(/unknown character 'x'/);
    expect(() => buildGridLevel(source(['...']))).toThrow(/no spawn/);
    expect(() => buildGridLevel(source(['S.S']))).toThrow(/more than one spawn/);
  });
});
