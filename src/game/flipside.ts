// FLIPSIDE: the card game at home. Three by three, five cards each, a number on every side of a card. Put one down next to
// one of theirs, and if your side's the bigger, theirs is turned over: it's yours. Most cards when the table's full wins.
// (The game is Triple Triad's, from Final Fantasy VIII; the cards are everybody you've met: src/game/cards.ts.)
//   - SAME: two or more sides touching cards with the very same number: those are turned.
//   - EDGES (with SAME): the table's edge counts as an A.
//   - PLUS: two or more sides where yours and theirs add up to the same: those are turned.
//   - COMBO (with SAME or PLUS, always): whatever those two turned has a go at the cards round it, just by being bigger;
//     and whatever that turns, too.
//   - ELEMENTS: some squares have one. A card of that element's a point up on every side there; any other's a point down.
//     (Only for being bigger. SAME and PLUS go by what's printed.)
// Pure logic: no pictures, no saving, and dice only where they're handed in.
import { type CardId, CARDS, type Element, ELEMENTS } from './cards';

/** Yours, or theirs. */
export type Side = 0 | 1;
export interface Placed { id: CardId; owner: Side }
export type Rule = 'open' | 'random' | 'same' | 'edges' | 'plus' | 'elements' | 'sudden';
export type Trade = 'one' | 'diff' | 'direct' | 'all';

export interface Table {
  /** Left to right, top to bottom. */
  cells: (Placed | null)[];
  squares: (Element | null)[];
  hands: [CardId[], CardId[]];
  turn: Side;
  rules: readonly Rule[];
}

/** The numbers on a card go round it: top, right, bottom, left. */
const UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3;
/** What's on that side of a square: the next one, or -1, the edge. */
export function beside(cell: number, side: number): number {
  const c = cell % 3, r = Math.floor(cell / 3);
  if (side === UP) return r > 0 ? cell - 3 : -1;
  if (side === RIGHT) return c < 2 ? cell + 1 : -1;
  if (side === DOWN) return r < 2 ? cell + 3 : -1;
  return side === LEFT && c > 0 ? cell - 1 : -1;
}
const across = (side: number): number => (side + 2) % 4;

/** What the square does to a card on it. */
export function lift(t: Pick<Table, 'squares'>, cell: number, id: CardId): number {
  const e = t.squares[cell];
  return !e ? 0 : CARDS[id].element === e ? 1 : -1;
}

/** A card being turned over: why, and in which go (0: by the card just played; 1 and on: a COMBO, spreading). */
export interface Turned { cell: number; why: 'more' | 'same' | 'plus' | 'combo'; wave: number; from: number }

/** What a card would turn over, put there by `side`. */
export function turns(t: Pick<Table, 'cells' | 'squares' | 'rules'>, cell: number, id: CardId, side: Side): Turned[] {
  const cells = t.cells.slice();
  cells[cell] = { id, owner: side };
  const has = (r: Rule) => t.rules.includes(r);
  const printed = CARDS[id].sides;
  const near = [0, 1, 2, 3].map((s) => ({ s, at: beside(cell, s) }));
  const out: Turned[] = [], done = new Set<number>();
  const turn = (at: number, why: Turned['why'], wave: number, from: number) => {
    if (done.has(at) || cells[at]!.owner === side) return false;
    done.add(at);
    cells[at] = { ...cells[at]!, owner: side };
    out.push({ cell: at, why, wave, from });
    return true;
  };
  const their = (at: number, s: number) => CARDS[cells[at]!.id].sides[across(s)];

  // SAME and PLUS first: they're worked out on the table as it was, and it's what they turn that goes on to a COMBO
  let wave: number[] = [];
  if (has('same')) {
    const same = near.filter(({ s, at }) => (at < 0 ? has('edges') && printed[s] === 10 : cells[at] && their(at, s) === printed[s]));
    // (Nothing to turn, and it isn't anything)
    if (same.length > 1) for (const { at } of same) if (at >= 0 && turn(at, 'same', 0, cell)) wave.push(at);
  }
  if (has('plus')) {
    const sums = new Map<number, number[]>();
    for (const { s, at } of near) if (at >= 0 && cells[at]) { const n = their(at, s) + printed[s]; sums.set(n, [...(sums.get(n) ?? []), at]); }
    for (const ats of sums.values()) if (ats.length > 1) for (const at of ats) if (turn(at, 'plus', 0, cell)) wave.push(at);
  }
  // Bigger: from one square to those round it
  const beats = (from: number, why: 'more' | 'combo', n: number): number[] => {
    const me = cells[from]!, up = lift(t, from, me.id), got: number[] = [];
    for (let s = 0; s < 4; s++) {
      const at = beside(from, s), it = at >= 0 ? cells[at] : null;
      if (!it || it.owner === side) continue;
      if (CARDS[me.id].sides[s] + up > CARDS[it.id].sides[across(s)] + lift(t, at, it.id) && turn(at, why, n, from)) got.push(at);
    }
    return got;
  };
  beats(cell, 'more', 0);
  for (let n = 1; wave.length; n++) wave = wave.flatMap((at) => beats(at, 'combo', n));
  return out;
}

/** Plays a card out of the hand of whoever's turn it is: a new table, and what it turned over. */
export function put(t: Table, card: number, cell: number): { table: Table; turned: Turned[] } {
  const side = t.turn, id = t.hands[side][card];
  if (id === undefined || t.cells[cell] || cell < 0 || cell > 8) throw new Error(`no such move: ${card} at ${cell}`);
  const turned = turns(t, cell, id, side), cells = t.cells.slice();
  cells[cell] = { id, owner: side };
  for (const q of turned) cells[q.cell] = { ...cells[q.cell]!, owner: side };
  const hands: Table['hands'] = [t.hands[0].slice(), t.hands[1].slice()];
  hands[side].splice(card, 1);
  return { table: { ...t, cells, hands, turn: side === 0 ? 1 : 0 }, turned };
}

export const over = (t: Table): boolean => t.cells.every((c) => c);
/** Cards of your colour: on the table, and the one still in somebody's hand. */
export function score(t: Table): [number, number] {
  const n: [number, number] = [t.hands[0].length, t.hands[1].length];
  for (const c of t.cells) if (c) n[c.owner]++;
  return n;
}
export type Result = 'won' | 'lost' | 'drew';
export function result(t: Table): Result {
  const [a, b] = score(t);
  return a > b ? 'won' : a < b ? 'lost' : 'drew';
}

export function deal(yours: readonly CardId[], theirs: readonly CardId[], rules: readonly Rule[], rng: () => number): Table {
  const squares: Table['squares'] = Array(9).fill(null);
  if (rules.includes('elements')) {
    // Two to four of them, anywhere
    const n = 2 + Math.floor(rng() * 3), left = squares.map((_, i) => i);
    for (let i = 0; i < n; i++) squares[left.splice(Math.floor(rng() * left.length), 1)[0]] = ELEMENTS[Math.floor(rng() * ELEMENTS.length)];
  }
  return { cells: Array(9).fill(null), squares, hands: [[...yours], [...theirs]], turn: rng() < 0.5 ? 0 : 1, rules };
}
/** SUDDEN DEATH: a draw, and it's played again, each with whatever was their colour at the end. */
export function again(t: Table, rng: () => number): Table {
  const hands: Table['hands'] = [[...t.hands[0]], [...t.hands[1]]];
  for (const c of t.cells) if (c) hands[c.owner].push(c.id);
  return deal(hands[0], hands[1], t.rules, rng);
}

// --- What changes hands ---

/** How many cards the winner picks. (`direct` isn't a pick: everybody keeps what's their colour.) */
export function picks(trade: Trade, t: Table): number {
  if (trade === 'direct') return 0;
  if (trade === 'all') return 5;
  if (trade === 'one') return 1;
  return Math.min(5, Math.abs(score(t)[0] - 5)); // diff: as many as you won by
}
/** DIRECT: what each ends up with that wasn't theirs. `from`: the two hands as they were dealt. */
export function direct(t: Table, from: readonly [readonly CardId[], readonly CardId[]]): { yours: CardId[]; theirs: CardId[] } {
  const now: [CardId[], CardId[]] = [[...t.hands[0]], [...t.hands[1]]];
  for (const c of t.cells) if (c) now[c.owner].push(c.id);
  const less = (a: CardId[], b: readonly CardId[]) => { const left = [...b]; return a.filter((id) => { const i = left.indexOf(id); if (i < 0) return true; left.splice(i, 1); return false; }); };
  return { yours: less(now[0], from[0]), theirs: less(now[1], from[1]) };
}
/** What a card's worth having, to them. */
export const worth = (id: CardId): number => CARDS[id].level * 100 + CARDS[id].sides.reduce((a, b) => a + b, 0);

// --- Somebody to play ---

export interface Mind {
  /** How many goes ahead it looks (0: just this one). */
  ahead: number;
  /** How often it doesn't, and plays any old thing (0..1). */
  slip: number;
}
export interface Move { card: number; cell: number }

const moves = (t: Table): Move[] => {
  const out: Move[] = [], hand = t.hands[t.turn], had = new Set<CardId>();
  hand.forEach((id, card) => { if (had.has(id)) return; had.add(id); for (let cell = 0; cell < 9; cell++) if (!t.cells[cell]) out.push({ card, cell }); });
  return out;
};
/** How it looks to whoever `me` is: cards, and a little for how hard the ones on the table are to take back. */
function looks(t: Table, me: Side): number {
  const n = score(t);
  let v = (n[me] - n[me ? 0 : 1]) * 10;
  if (over(t)) return v * 10;
  t.cells.forEach((c, cell) => {
    if (!c) return;
    let open = 0;
    for (let s = 0; s < 4; s++) { const at = beside(cell, s); if (at >= 0 && !t.cells[at]) open += 10 - Math.min(10, CARDS[c.id].sides[s] + lift(t, cell, c.id)); }
    v -= (c.owner === me ? 1 : -1) * open * EXPOSED;
  });
  return v;
}
/** What a point short of an A on a side somebody can get at is worth, next to a card (which is 20, one way or the other). */
const EXPOSED = 0.15;
/** Tables it'll look at before it stops looking further. */
const PATIENCE = 90000;
/** What they play. They go by the cards on show: with yours face down, they reckon on middling ones. */
export function think(t: Table, mind: Mind, rng: () => number): Move {
  const all = moves(t), me = t.turn;
  if (rng() < mind.slip) return all[Math.floor(rng() * all.length)];
  const sees = t.rules.includes('open');
  // (A guess at your hand: as many as you've got, as good as theirs are, but not looked at)
  const guess: Table = sees ? t : { ...t, hands: me ? [t.hands[0].map((_, i) => MIDDLING[i % MIDDLING.length]), t.hands[1]] : [t.hands[0], t.hands[1].map((_, i) => MIDDLING[i % MIDDLING.length])] };
  let left = PATIENCE;
  const search = (s: Table, deep: number, a: number, b: number): number => {
    if (over(s) || deep <= 0 || left <= 0) return looks(s, me);
    const mine = s.turn === me;
    let best = mine ? -Infinity : Infinity;
    for (const m of moves(s)) {
      left--;
      const v = search(put(s, m.card, m.cell).table, deep - 1, a, b);
      if (mine) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); b = Math.min(b, v); }
      if (b <= a) break;
    }
    return best;
  };
  const free = t.cells.filter((c) => !c).length;
  // Near the end there's little enough of it to see all the way
  const deep = mind.ahead > 1 && free <= 5 ? free - 1 : Math.min(mind.ahead, free - 1);
  let order = all.map((m) => { const next = put(guess, m.card, m.cell).table; return { m, next, v: looks(next, me) + rng() * 0.01 }; }).sort((x, y) => y.v - x.v);
  // A go further each time, the likeliest first (from the time before); out of patience half way through one, that one's not
  // worth having: it goes by the one before
  for (let d = 1; d <= deep; d++) {
    let top = -Infinity;
    const seen: typeof order = [];
    for (const o of order) {
      const v = search(o.next, d, top, Infinity);
      if (left <= 0) return order[0].m;
      top = Math.max(top, v);
      seen.push({ ...o, v });
    }
    order = seen.map((o, i) => ({ o, i })).sort((x, y) => y.o.v - x.o.v || x.i - y.i).map((x) => x.o);
  }
  return order[0].m;
}
const MIDDLING: readonly CardId[] = ['warden', 'thumper', 'bomber', 'puffer', 'strider'];
