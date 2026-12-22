import { describe, expect, it } from 'vitest';
import { CARDS, CARD_IDS, type CardId, oneOnly } from '../src/game/cards';
import { type Table, again, beside, deal, direct, over, picks, put, result, score, think, turns } from '../src/game/flipside';
import { haulerNow } from '../src/levels/hauler';
import { HAND, NO_CARDS, PLAYERS, PLAYER_IDS, STARTERS, about, albumFull, allYours, bestFive, gain, handOf, holds, lastFive, lose, played, readCards, topUp, whoHas } from '../src/game/players';

/** The same dice every time. */
const dice = (seed: number) => () => { let t = (seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const ALL_DONE = ['mission1', 'mission2', 'mission3', 'depthworks', 'mission4', 'railyard', 'mission5', 'mission6', 'walker', 'mission7', 'vantage', 'mission8', 'sortie', 'mission9'];
const table = (cells: Record<number, [CardId, 0 | 1]>, rules: Table['rules'] = [], o: Partial<Table> = {}): Table => ({
  cells: Array.from({ length: 9 }, (_, i) => (cells[i] ? { id: cells[i][0], owner: cells[i][1] } : null)), squares: Array(9).fill(null), hands: [[], []], turn: 0, rules, ...o,
});
/** A card with these numbers, for a test of the numbers. */
function withSides<T>(sides: Partial<Record<CardId, [number, number, number, number]>>, run: () => T): T {
  const was = Object.keys(sides).map((id) => [id, CARDS[id as CardId].sides] as const);
  for (const [id, s] of Object.entries(sides)) (CARDS[id as CardId] as { sides: unknown }).sides = s;
  try { return run(); } finally { for (const [id, s] of was) (CARDS[id as CardId] as { sides: unknown }).sides = s; }
}
const list = (q: ReturnType<typeof turns>) => q.map((x) => `${x.cell}:${x.why}:${x.wave}`).sort();

describe('the cards', () => {
  it('has everybody in it, and the better the level the better the card', () => {
    expect(CARD_IDS).toHaveLength(66);
    const mean = (l: number) => { const c = CARD_IDS.filter((id) => CARDS[id].level === l); return c.reduce((a, id) => a + CARDS[id].sides.reduce((x, y) => x + y, 0), 0) / c.length; };
    for (let l = 2; l <= 10; l++) expect(mean(l), `level ${l}`).toBeGreaterThan(mean(l - 1));
    for (const id of CARD_IDS) for (const s of CARDS[id].sides) { expect(s).toBeGreaterThanOrEqual(1); expect(s).toBeLessThanOrEqual(10); }
    // No two the same, and an A's something special
    expect(new Set(CARD_IDS.map((id) => CARDS[id].sides.join())).size).toBe(66);
    for (const id of CARD_IDS) if (CARDS[id].sides.includes(10)) expect(CARDS[id].level).toBeGreaterThanOrEqual(8);
  });
});

describe('the rules', () => {
  it('knows its way round the table', () => {
    expect([0, 1, 2, 3].map((s) => beside(4, s))).toEqual([1, 5, 7, 3]);
    expect([0, 1, 2, 3].map((s) => beside(0, s))).toEqual([-1, 1, 3, -1]);
    expect([0, 1, 2, 3].map((s) => beside(8, s))).toEqual([5, -1, -1, 7]);
  });
  it('turns over what it is bigger than, where they touch; not what it is the same as; and never your own', () => withSides({ jack: [5, 5, 5, 5], drone: [1, 1, 4, 1], mine: [9, 9, 9, 5], tank: [1, 1, 1, 1] }, () => {
    const t = table({ 1: ['drone', 1], 5: ['mine', 1], 7: ['tank', 0] });
    expect(list(turns(t, 4, 'jack', 0))).toEqual(['1:more:0']);
  }));
  it('SAME: two that match, and only if there are two', () => withSides({ jack: [5, 6, 1, 1], drone: [9, 9, 5, 9], mine: [9, 9, 9, 6] }, () => {
    const cells = { 1: ['drone', 1], 5: ['mine', 1] } as const;
    expect(turns(table({ ...cells } as never), 4, 'jack', 0)).toEqual([]);
    expect(list(turns(table({ ...cells } as never, ['same']), 4, 'jack', 0))).toEqual(['1:same:0', '5:same:0']);
    expect(turns(table({ 1: ['drone', 1] }, ['same']), 4, 'jack', 0)).toEqual([]);
    // One of the two can be yours: it counts, and stays yours
    expect(list(turns(table({ 1: ['drone', 0], 5: ['mine', 1] }, ['same']), 4, 'jack', 0))).toEqual(['5:same:0']);
  }));
  it('EDGES: the edge of the table is an A', () => withSides({ jack: [10, 6, 1, 1], mine: [9, 9, 9, 6] }, () => {
    expect(turns(table({ 2: ['mine', 1] }, ['same']), 1, 'jack', 0)).toEqual([]);
    expect(list(turns(table({ 2: ['mine', 1] }, ['same', 'edges']), 1, 'jack', 0))).toEqual(['2:same:0']);
  }));
  it('PLUS: two that add up alike', () => withSides({ jack: [2, 4, 1, 1], drone: [9, 9, 7, 9], mine: [9, 9, 9, 5] }, () => {
    expect(list(turns(table({ 1: ['drone', 1], 5: ['mine', 1] }, ['plus']), 4, 'jack', 0))).toEqual(['1:plus:0', '5:plus:0']);
  }));
  it('COMBO: what SAME turned goes on turning, by being bigger, as far as it goes', () => withSides({ jack: [5, 6, 1, 1], drone: [9, 9, 5, 9], mine: [9, 9, 9, 6], tank: [1, 1, 1, 1], sentry: [8, 1, 1, 1] }, () => {
    // drone (at 1) takes tank (at 0); mine (at 5) takes sentry (at 8)
    const t = table({ 0: ['tank', 1], 1: ['drone', 1], 5: ['mine', 1], 8: ['sentry', 1] }, ['same']);
    expect(list(turns(t, 4, 'jack', 0))).toEqual(['0:combo:1', '1:same:0', '5:same:0', '8:combo:1']);
    // ...but one that was only beaten starts nothing
    expect(list(withSides({ jack: [6, 1, 1, 1] }, () => turns(t, 4, 'jack', 0)))).toEqual(['1:more:0']);
  }));
  it('ELEMENTS: a point up on its own, a point down on another; SAME goes by what is printed', () => withSides({ mine: [5, 5, 5, 5], jack: [5, 5, 5, 5], drone: [5, 5, 5, 5] }, () => {
    const squares: Table['squares'] = Array(9).fill(null);
    squares[4] = 'fire'; // (mine's fire; jack's nothing)
    expect(list(turns(table({ 1: ['drone', 1] }, ['elements'], { squares }), 4, 'mine', 0))).toEqual(['1:more:0']);
    expect(turns(table({ 1: ['drone', 1] }, ['elements'], { squares }), 4, 'jack', 0)).toEqual([]);
    expect(list(turns(table({ 4: ['jack', 1] }, ['elements'], { squares }), 1, 'drone', 0))).toEqual(['4:more:0']);
    expect(list(turns(table({ 1: ['drone', 1], 3: ['drone', 1] }, ['elements', 'same'], { squares }), 4, 'jack', 0))).toEqual(['1:same:0', '3:same:0']);
  }));
  it('goes to a full table: ten cards between you, always; and a draw goes again with what you have', () => {
    for (let seed = 1; seed < 60; seed++) {
      const rng = dice(seed);
      let t = deal(STARTERS.slice(0, 5), ['moth', 'wisp', 'eye', 'hollow', 'puffer'], ['same', 'plus', 'elements', 'edges'], rng), n = 0;
      while (!over(t)) {
        const m = think(t, { ahead: 0, slip: 0.5 }, rng);
        t = put(t, m.card, m.cell).table;
        expect(score(t)[0] + score(t)[1]).toBe(10);
        n++;
      }
      expect(n).toBe(9);
      if (result(t) === 'drew') { const next = again(t, rng); expect(next.hands.map((h) => h.length)).toEqual([5, 5]); expect(next.cells.every((c) => !c)).toBe(true); }
    }
  });
  it('knows what changes hands', () => {
    const t = table(Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i, ['drone', i < 7 ? 0 : 1]])) as never, [], { hands: [[], ['mine']] });
    expect(score(t)).toEqual([7, 3]);
    expect([picks('one', t), picks('diff', t), picks('all', t), picks('direct', t)]).toEqual([1, 2, 5, 0]);
    const d = direct(table({ 0: ['drone', 0], 1: ['mine', 0], 2: ['jack', 1] }), [['drone', 'jack'], ['mine']]);
    expect(d).toEqual({ yours: ['mine'], theirs: ['jack'] });
  });
});

describe('somebody to play', () => {
  it('takes what is there to be taken', () => withSides({ jack: [9, 1, 1, 1], drone: [1, 1, 1, 1] }, () => {
    const t = table({ 1: ['drone', 0] }, ['open'], { hands: [['drone', 'drone', 'drone', 'drone'], ['jack', 'drone', 'drone', 'drone', 'drone']], turn: 1 });
    expect(think(t, { ahead: 0, slip: 0 }, dice(3))).toEqual({ card: 0, cell: 4 });
  }));
  it('is better for thinking, and does not take all day about it', () => {
    let n = 0, longest = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const rng = dice(seed * 77);
      let t = deal(['warden', 'thumper', 'heavy', 'rammer', 'moon'], ['warden', 'thumper', 'heavy', 'rammer', 'moon'], ['open'], rng);
      while (!over(t)) {
        const at = performance.now(), m = think(t, t.turn ? { ahead: 2, slip: 0 } : { ahead: 0, slip: 0.3 }, rng);
        longest = Math.max(longest, performance.now() - at);
        t = put(t, m.card, m.cell).table;
      }
      const r = result(t);
      n += r === 'lost' ? 1 : r === 'won' ? -1 : 0;
    }
    expect(n).toBeGreaterThan(9);
    expect(longest).toBeLessThan(700);
  });
});

describe('your cards, and theirs', () => {
  it('starts you off with a hand, and never leaves you without one', () => {
    const c = NO_CARDS();
    expect(topUp(c)).toEqual([...STARTERS]);
    expect(topUp(c)).toEqual([]);
    for (const id of STARTERS.slice(0, 5)) lose(c, id, 'dot');
    expect(topUp(c)).toHaveLength(3);
    expect(allYours(c)).toHaveLength(HAND);
    expect(bestFive(c)[0]).toBe('sentry');
  });
  it('puts every one-of-a-kind in just one place, and all of them can be won', () => {
    const c = NO_CARDS(), rare = CARD_IDS.filter(oneOnly);
    for (const who of PLAYER_IDS) c.tally[who] = { won: 9, lost: 0, drew: 0 };
    expect(about(ALL_DONE)).toEqual([...PLAYER_IDS]);
    const held = PLAYER_IDS.flatMap((who) => holds(c, who, ALL_DONE));
    expect([...held].sort()).toEqual([...rare].sort());
    // Yours: nobody else's. Lost: whoever took it has it, and it's still the only one
    gain(c, 'ray');
    expect(gain(c, 'ray')).toBe(false);
    expect(holds(c, 'wick', ALL_DONE)).not.toContain('ray');
    lose(c, 'ray', 'mayor');
    expect(whoHas(c, 'ray')).toBe('mayor');
    expect(holds(c, 'wick', ALL_DONE)).not.toContain('ray');
    expect(holds(c, 'mayor', ALL_DONE)).toContain('ray');
    // The common ones: every level's in somebody's pile
    for (const id of CARD_IDS) if (!oneOnly(id)) expect(PLAYER_IDS.some((w) => CARDS[id].level >= PLAYERS[w].pile[0] && CARDS[id].level <= PLAYERS[w].pile[1]), id).toBe(true);
  });
  it('only plays you what you have met', () => {
    expect(about([])).toEqual(['dot', 'pip']);
    expect(holds(NO_CARDS(), 'dot', [])).toEqual([]);
    expect(holds(NO_CARDS(), 'dot', ['mission1'])).toEqual(['vertex']);
    for (const who of PLAYER_IDS) for (let s = 1; s < 20; s++) { const h = handOf(NO_CARDS(), who, ALL_DONE, dice(s)); expect(h).toHaveLength(5); expect(new Set(h).size).toBe(5); }
  });
  it('keeps the last five you played, less what has gone', () => {
    const c = NO_CARDS();
    topUp(c);
    c.hand = ['tank', 'jack', 'mine', 'drone', 'hopper'];
    lose(c, 'jack', 'dot');
    expect(lastFive(c)).toEqual(['tank', 'mine', 'drone', 'hopper', 'sentry']);
  });
  it('writes down a win, pays more for the first, and reads back what it wrote', () => {
    const c = NO_CARDS();
    topUp(c);
    expect([played(c, 'dot', 'won'), played(c, 'dot', 'won'), played(c, 'dot', 'lost')]).toEqual([10, 2, 0]);
    gain(c, 'edge');
    lose(c, 'edge', 'dot');
    expect(readCards(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(readCards({ have: { edge: 7, nobody: 2, jack: -1, drone: 3 }, hand: 'x', took: { edge: 'dot' }, tally: { dot: 4 } })).toEqual({ ...NO_CARDS(), have: { edge: 1, drone: 3 }, seen: ['edge', 'drone'] });
    expect(readCards(undefined)).toEqual(NO_CARDS());
    expect(albumFull(c)).toBe(false);
    for (const id of CARD_IDS) gain(c, id);
    expect(albumFull(c)).toBe(true);
  });
  it('is winnable all the way up: decks you could have by then hold their own', () => {
    // Somebody playing sensibly with a hand of about their level wins a fair few off each of them
    const about = { dot: ['sentry', 'moth', 'wisp', 'puffer', 'jack'], miles: ['warden', 'rammer', 'needle', 'splitter', 'crane'], cull: ['spline', 'clip', 'ray', 'depth', 'rivet'] } as const;
    for (const who of ['dot', 'miles', 'cull'] as const) {
      let won = 0;
      for (let s = 1; s <= 20; s++) {
        const rng = dice(s * 31), c = NO_CARDS();
        for (const id of about[who]) gain(c, id);
        let t = deal(about[who], handOf(c, who, ALL_DONE, rng), PLAYERS[who].rules, rng);
        while (!over(t)) { const m = think(t, t.turn ? PLAYERS[who].mind : { ahead: 1, slip: 0.1 }, rng); t = put(t, m.card, m.cell).table; }
        if (result(t) === 'won') won++;
      }
      expect(won, who).toBeGreaterThan(4);
    }
  });
});

describe('FLIPSIDE in the save, and on the beach', () => {
  it('a save from before there were any cards has none; and one written comes back the same', () => {
    expect(readCards(undefined)).toEqual(NO_CARDS());
    const c = NO_CARDS();
    topUp(c);
    gain(c, 'ultraguy');
    gain(c, 'rivet');
    lose(c, 'rivet', 'coral');
    played(c, 'coral', 'lost');
    c.hand = bestFive(c);
    expect(readCards(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });
  it('rubbish in a save is left out', () => {
    const c = readCards({ begun: 'yes', have: { nobody: 3, ultraguy: 40, tank: -2 }, took: { pip: 'nobody' }, tally: { dot: { won: 'x' } } });
    expect(c.have).toEqual({ ultraguy: 1 });
    expect(c.took).toEqual({});
    expect(c.begun).toBe(false);
  });
  it('the table’s there from the start, and it’s solid', () => {
    for (const done of [[], ['mission1', 'mission9']]) {
      const level = haulerNow(done), at = level.interacts!.find((i) => i.id === 'cards')!.pos;
      expect(level.dressing!.some((b) => b.min.x < at.x && b.max.x > at.x && b.min.z < at.z && b.max.z > at.z)).toBe(true);
    }
  });
});
