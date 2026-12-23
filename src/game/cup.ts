// THE TUESDAY CUP: Dot's league, back again. Eight of you at FLIPSIDE, knocked out one round at a time; nobody takes anybody's
// cards, and nothing's ever a draw. The games you're not in are really played, by the two who're in them. Pure.
import { CARDS, CARD_IDS, type CardId, oneOnly } from './cards';
import { type Rule, type Table, again, deal, over, put, result, think } from './flipside';
import { type Collection, type PlayerId, PLAYERS, handOf } from './players';

export type Entrant = PlayerId | 'you';
export const ROUNDS = ['QUARTER FINAL', 'SEMI FINAL', 'THE FINAL'] as const;
/** This many of the others have to be about. */
export const CUP_NEEDS = 7;
export const CUP_PAY = { round: 5, won: 40 };

export interface Cup {
  /** Each round's players, in pairs, down the page: eight, then four, then two, then whoever's won. */
  rounds: Entrant[][];
  /** You're out (or you've won it: `rounds[3]`). */
  out: boolean;
}

const shuffled = <T>(a: readonly T[], rng: () => number): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function startCup(about: readonly PlayerId[], rng: () => number): Cup {
  return { rounds: [shuffled(['you' as Entrant, ...shuffled(about, rng).slice(0, CUP_NEEDS)], rng)], out: false };
}
export const roundOf = (c: Cup): number => c.rounds.length - 1;
/** Who you've got next (null: nobody. It's over). */
export function yourMatch(c: Cup): PlayerId | null {
  const now = c.rounds[roundOf(c)], i = now.indexOf('you');
  return c.out || i < 0 || now.length < 2 ? null : (now[i ^ 1] as PlayerId);
}
/** What a game of it's played by: the house rules of who you're playing, and no draws. */
export const cupRules = (who: PlayerId): readonly Rule[] => [...new Set<Rule>([...PLAYERS[who].rules, 'sudden'])];

/** Two of them, playing each other. (Still level after a few goes: Dot tosses a coin.) */
export function playOut(a: PlayerId, b: PlayerId, cards: Collection, done: readonly string[], rng: () => number): PlayerId {
  let t: Table = deal(handOf(cards, a, done, rng), handOf(cards, b, done, rng), cupRules(b), rng);
  for (let go = 0; go < 4; go++) {
    while (!over(t)) { const m = think(t, PLAYERS[t.turn ? b : a].mind, rng); t = put(t, m.card, m.cell).table; }
    const r = result(t);
    if (r !== 'drew') return r === 'won' ? a : b;
    t = again(t, rng);
  }
  return rng() < 0.5 ? a : b;
}
/** You've played yours; the rest of the round's played too, and it's on to the next. */
export function nextRound(c: Cup, won: boolean, cards: Collection, done: readonly string[], rng: () => number): void {
  const now = c.rounds[roundOf(c)], next: Entrant[] = [];
  for (let i = 0; i < now.length; i += 2) {
    const [a, b] = [now[i], now[i + 1]];
    if (a === 'you' || b === 'you') next.push(won ? 'you' : a === 'you' ? b : a);
    else next.push(playOut(a, b, cards, done, rng));
  }
  c.rounds.push(next);
  if (!won) {
    c.out = true;
    // (and they get on with it without you)
    while (c.rounds[roundOf(c)].length > 1) {
      const left = c.rounds[roundOf(c)] as PlayerId[], on: Entrant[] = [];
      for (let i = 0; i < left.length; i += 2) on.push(playOut(left[i], left[i + 1], cards, done, rng));
      c.rounds.push(on);
    }
  }
}
export const cupWon = (c: Cup): boolean => c.rounds.length === 4 && c.rounds[3][0] === 'you';

/** What's in the cup: the best card anybody could have two of, and you'd sooner one you haven't got. */
export function cupPrize(cards: Collection, rng: () => number): CardId {
  const good = CARD_IDS.filter((id) => !oneOnly(id) && CARDS[id].level >= 5), fresh = good.filter((id) => !cards.have[id]);
  const from = fresh.length ? fresh : good;
  return from[Math.floor(rng() * from.length)];
}
