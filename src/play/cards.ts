// FLIPSIDE, played: sat down at Dot's table on the beach, you're in its arena (src/render/cardTable.ts) till you get up. Who
// you play, which five you take, whose go it is and what they do with it, what changes hands after. The rules are
// src/game/flipside.ts, everybody's cards src/game/players.ts, the pages src/cardPages.ts.
import { CardHud, albumPage, cupPage, endPage, handPage, playersPage, quitPage, rulesPage } from '../cardPages';
import { CARDS, type CardId, oneOnly } from '../game/cards';
import { type Move, type Result, type Table, again, beside, deal, direct, over, picks, put, result, score, think, worth } from '../game/flipside';
import { CUP_NEEDS, CUP_PAY, type Cup, ROUNDS, cupPrize, cupRules, cupWon, nextRound, roundOf, startCup, yourMatch } from '../game/cup';
import { ALBUM_SUIT, HAND, PLAYERS, type PlayerId, about, albumFull, anyFive, dropped, gain, handOf, holds, lastFive, lose, played, topUp } from '../game/players';
import { SKINS } from '../game/skins';
import { neighboursHome } from '../game/home';
import { CardTable } from '../render/cardTable';
import { portraitsReady } from '../render/cardFace';
import { padName } from '../keys';
import { storeSave } from '../save';
import { PATTER, TOPPED_UP } from '../story/flipside';
import { hud, input, save, sound } from './stage';
import { mode, play, setMode } from './flow';
import { menuInput, menus } from './menus';
import { stage, storyMeshes } from './load';

let arena: CardTable | null = null, board: CardHud | null = null;
/** The game that's on: the five each sat down with, the table as it is, and what's happening. */
let game: {
  who: PlayerId;
  dealt: [CardId[], CardId[]];
  table: Table;
  step: 'busy' | 'you' | 'over';
  /** Yours: the card you're on, whether it's picked up, and the square you're over. */
  card: number;
  up: boolean;
  cell: number;
  redone: number;
} | null = null;
/** THE TUESDAY CUP, if you're in one. Get up from the table, and you're out of it. */
let cup: Cup | null = null;
let last: PlayerId | null = null;
/** Things due: in this long (s, not counting while there's a page up over the game). */
let due: { t: number; run: () => void }[] = [];
const after = (t: number, run: () => void) => void due.push({ t, run });
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const rng = Math.random;

/** Sat down. */
export function openCards(): void {
  if (document.pointerLockElement) document.exitPointerLock();
  void portraitsReady();
  const c = save.cards;
  topUp(c);
  storeSave(save);
  arena ??= new CardTable();
  if (!board) {
    board = new CardHud(document.body);
    board.quit.addEventListener('click', (e) => { e.stopPropagation(); quit(); });
  }
  setMode('cards');
  sound.music('memories');
  cup = null;
  sit(last && about(save.done).includes(last) ? last : 'dot');
  players();
}
/** ...and up again, back on the beach. */
function leave(): void {
  game = null;
  cup = null;
  due = [];
  board!.show(false);
  arena!.clear();
  sound.music(stage.music);
  play();
}

function sit(who: PlayerId): void { arena!.sit(who, neighboursHome(save.done)); }

// --- The pages ---

function players(): void {
  if (cup) return bracket();
  game = null;
  due = [];
  arena!.clear();
  board!.show(false);
  menus.showPage(playersPage({
    who: about(save.done), cards: save.cards, last, holds: (w) => holds(save.cards, w, save.done).length,
    play: (who) => { last = who; sit(who); if (PLAYERS[who].rules.includes('random')) begin(who, anyFive(save.cards, rng)); else hand(who); },
    album: () => menus.showPage(albumPage(save.cards, players), players),
    rules: () => menus.showPage(rulesPage(players), players),
    cup: { open: about(save.done).length >= CUP_NEEDS, won: save.cards.cups, go: () => { cup = startCup(about(save.done), rng); sound.play('ready', { volume: 0.6 }); bracket(); } },
    leave,
  }), leave);
}
/** The Cup's page: who's playing who, who's gone through, and you next. */
function bracket(): void {
  game = null;
  due = [];
  arena!.clear();
  board!.show(false);
  const c = cup!, who = yourMatch(c), shut = () => { cup = null; players(); };
  if (who) sit(who);
  menus.showPage(cupPage({ cup: c, who, round: who ? ROUNDS[roundOf(c)] : null, play: () => (cupRules(who!).includes('random') ? begin(who!, anyFive(save.cards, rng)) : hand(who!)), shut }), shut);
}
function hand(who: PlayerId): void {
  menus.showPage(handPage({
    who, cup: !!cup, cards: save.cards, chosen: lastFive(save.cards), back: players,
    sound: (k) => (k === 'no' ? sound.play('deflect', { volume: 0.3 }) : sound.play('whoosh', { volume: 0.35, rate: k === 'in' ? 1.7 : 1.2 })),
    play: (five) => begin(who, five),
  }), players);
}

// --- The game ---

function begin(who: PlayerId, five: CardId[]): void {
  const theirs = handOf(save.cards, who, save.done, rng);
  save.cards.hand = [...five];
  storeSave(save);
  menus.show(null);
  board!.names(who);
  board!.show(true);
  game = { who, dealt: [[...five], theirs], table: deal(five, theirs, cup ? cupRules(who) : PLAYERS[who].rules, rng), step: 'busy', card: 0, up: false, cell: 4, redone: 0 };
  say(pick(PATTER[who].hello));
  dealt();
}
function dealt(): void {
  const g = game!, t = arena!.begin(g.table);
  due = [];
  for (let i = 0; i < 10; i++) after(0.1 + i * 0.085, () => sound.play('whoosh', { volume: 0.22, rate: 1.9 }));
  marks();
  board!.turn(null);
  after(t + 0.3, () => {
    board!.shout(g.table.turn ? `${PLAYERS[g.who].name} FIRST` : 'YOU GO FIRST', g.table.turn ? 'red' : 'blue');
    sound.play('ready', { volume: 0.45 });
    after(1.1, next);
  });
}
function marks(): void {
  const [a, b] = score(game!.table);
  board!.score(a, b);
  arena!.score(a, b);
}
function say(text: string): void { arena!.talk(Math.min(2.4, board!.say(text) - 0.6)); }

function next(): void {
  const g = game!;
  if (over(g.table)) return finish();
  board!.turn(g.table.turn);
  if (g.table.turn === 0) {
    g.step = 'you';
    g.up = false;
    g.card = Math.min(g.card, g.table.hands[0].length - 1);
    if (g.table.cells[g.cell]) g.cell = g.table.cells.findIndex((c) => !c);
    show();
    return;
  }
  g.step = 'busy';
  arena!.hold(-1, -1, false);
  // (They have a think; and look at the last one or two longer than they need to)
  after(0.55 + rng() * 0.6, () => { const m = think(g.table, PLAYERS[g.who].mind, rng); go(m); });
}

/** A card goes down, whoever's it is. */
function go(m: Move): void {
  const g = game!, side = g.table.turn, id = g.table.hands[side][m.card], done = put(g.table, m.card, m.cell);
  g.step = 'busy';
  g.table = done.table;
  board!.tell('');
  board!.turn(null);
  sound.play('whoosh', { volume: 0.4, rate: 1.3 });
  arena!.put(side, m.card, m.cell, () => {
    if (game !== g) return;
    sound.play('land', { volume: 0.55, rate: 1.2 + CARDS[id].level * 0.02 });
    const list = done.turned, special = list.find((q) => q.why === 'same' || q.why === 'plus');
    const secs = arena!.turn(list, side, (wave) => {
      if (special && wave === 0) { board!.shout(special.why === 'same' ? 'SAME!' : 'PLUS!', side ? 'red' : 'blue'); sound.play('chargeShot', { volume: 0.4, rate: 1.2 }); }
      if (wave > 0) { board!.shout(wave > 1 ? `COMBO ×${wave}!` : 'COMBO!', side ? 'red' : 'blue'); sound.play('zap', { volume: 0.5, rate: 1 + wave * 0.2 }); }
      sound.play('punch', { volume: 0.4, rate: 1.4 + wave * 0.15 });
      sound.synth('pop');
    });
    if (list.length > 1) arena!.cheer(1.2 + list.length * 0.2);
    if (list.length > 1 || (list.length && rng() < 0.3)) say(pick(PATTER[g.who][side ? 'good' : 'ouch']));
    after(secs * 0.7, marks);
    after(secs + 0.25, next);
  });
}

function finish(): void {
  const g = game!;
  let r = result(g.table);
  g.step = 'over';
  board!.turn(null);
  if (r === 'drew' && g.table.rules.includes('sudden') && g.redone < 4) {
    g.redone++;
    board!.shout('SUDDEN DEATH', 'gold');
    sound.play('glitch', { volume: 0.5 });
    after(1.5, () => { g.table = again(g.table, rng); g.card = 0; g.step = 'busy'; dealt(); });
    return;
  }
  // (nothing's a draw in the Cup: still level after all that, it's a coin)
  if (r === 'drew' && cup) { r = rng() < 0.5 ? 'won' : 'lost'; say(r === 'won' ? 'Heads! That’s you, love.' : 'Tails! Oh, hard luck.'); }
  arena!.finish(r === 'drew' ? null : r === 'won' ? 0 : 1);
  arena!.cheer(r === 'lost' ? 0 : 4);
  board!.shout(r === 'won' ? 'YOU WIN!' : r === 'lost' ? 'YOU LOSE' : 'A DRAW', r === 'won' ? 'gold' : r === 'lost' ? 'red' : '');
  sound.play(r === 'won' ? 'checkpoint' : r === 'lost' ? 'die' : 'door', { volume: r === 'lost' ? 0.3 : 0.7 });
  after(2, () => settle(r, false));
}

/** What it was worth, and to whom. */
function settle(r: Result, gaveUp: boolean): void {
  if (cup) return cupSettle(r === 'won' && !gaveUp);
  const g = game!, c = save.cards, who = g.who, p = PLAYERS[who], [a, b] = score(g.table), extra: string[] = [];
  const knew = holds(c, who, save.done), pay = played(c, who, r), got: CardId[] = [], gone: CardId[] = [];
  if (pay) { save.bolts += pay; extra.push(`${pay} BOLTS`); }
  const take = (id: CardId) => { if (gain(c, id)) got.push(id); }, give = (id: CardId) => { lose(c, id, who); gone.push(id); };
  const says = gaveUp ? pick(PATTER[who].good) : pick(PATTER[who][r]);
  const title = gaveUp ? 'YOU GAVE UP' : r === 'won' ? 'YOU WIN' : r === 'lost' ? 'YOU LOSE' : 'A DRAW', sub = gaveUp ? '' : `${a} — ${b}`;
  const done = (): void => {
    // Their own card's come out, now you've beaten them often enough?
    const now = holds(c, who, save.done);
    if (r === 'won' && now.includes(p.own.id) && !knew.includes(p.own.id) && !got.includes(p.own.id)) extra.push(`${p.name} WILL PLAY <b>${CARDS[p.own.id].name}</b> FROM NOW ON`);
    if (albumFull(c) && !save.skins.includes(ALBUM_SUIT)) { save.skins.push(ALBUM_SUIT); extra.push(`THE ALBUM’S FULL! A NEW SUIT, ON RIVET’S BENCH: <b>${SKINS[ALBUM_SUIT].name}</b>`); }
    if (topUp(c).length) extra.push(TOPPED_UP);
    storeSave(save);
    if (got.length) sound.play('pickup', { volume: 0.7 });
    menus.showPage(endPage({ title, sub, who, says, got, gone, extra, again: () => (p.rules.includes('random') ? begin(who, anyFive(c, rng)) : hand(who)), others: players }), players);
  };
  board!.show(false);
  if (p.trade === 'direct' && !gaveUp) {
    const d = direct(g.table, g.dealt);
    d.yours.forEach(take);
    d.theirs.forEach(give);
    return done();
  }
  const n = gaveUp ? 1 : r === 'drew' ? 0 : picks(p.trade, g.table);
  if (r === 'won' && n < HAND) {
    // (Written down before you've picked: shut the window now and you've still won)
    storeSave(save);
    menus.showPage(endPage({ title, sub, who, says, got: [], gone: [], extra: [], pick: { from: [...g.dealt[1]].sort((x, y) => worth(y) - worth(x)), n, done: (ids) => { ids.forEach(take); done(); } } }), () => {});
    return;
  }
  if (r === 'won') g.dealt[1].forEach(take);
  else if (r === 'lost') [...g.dealt[0]].sort((x, y) => worth(y) - worth(x)).slice(0, n).forEach(give);
  done();
}

/** A game of the Cup's done: nobody's cards change hands. On, or out; or that's it, you've won it. */
function cupSettle(won: boolean): void {
  const g = game!, c = cup!, who = g.who, [a, b] = score(g.table), got: CardId[] = [], extra: string[] = [], round = roundOf(c);
  nextRound(c, won, save.cards, save.done, rng);
  if (won) { save.bolts += CUP_PAY.round; extra.push(`${CUP_PAY.round} BOLTS`); }
  const all = cupWon(c);
  if (all) {
    const card = cupPrize(save.cards, rng);
    save.cards.cups++;
    storyMeshes.setCup(true);
    save.bolts += CUP_PAY.won;
    gain(save.cards, card);
    got.push(card);
    extra[0] = `${CUP_PAY.round + CUP_PAY.won} BOLTS`;
    extra.push(save.cards.cups === 1 ? 'YOUR CUP’S ON THE CARD TABLE' : `${save.cards.cups} CUPS NOW`);
    if (albumFull(save.cards) && !save.skins.includes(ALBUM_SUIT)) { save.skins.push(ALBUM_SUIT); extra.push(`THE ALBUM’S FULL! A NEW SUIT, ON RIVET’S BENCH: <b>${SKINS[ALBUM_SUIT].name}</b>`); }
    sound.play('checkpoint', { volume: 0.9 });
  }
  storeSave(save);
  board!.show(false);
  menus.showPage(endPage({
    title: all ? 'THE TUESDAY CUP IS YOURS' : won ? 'YOU’RE THROUGH' : 'OUT OF THE CUP', sub: `${ROUNDS[round]} · ${a} — ${b}`, who, says: pick(PATTER[who][won ? 'ouch' : 'good']), got, gone: [], extra,
    on: ['THE DRAW', bracket],
  }), bracket);
}

function quit(): void {
  const g = game;
  if (!g || g.step === 'over' || menus.screen) return;
  const stay = () => { menus.show(null); board!.show(true); };
  board!.show(false);
  menus.showPage(quitPage(PLAYERS[g.who].name, !!cup, stay, () => { due = []; settle('lost', true); }), stay);
}

// --- Your go ---

/** What's lit: the card you're on, the square it'd go to, and what it is. */
function show(): void {
  const g = game!;
  arena!.hold(g.card, g.up ? g.cell : -1);
  const id = g.table.hands[0][g.card];
  board!.tell(id ? `${CARDS[id].name}${g.up ? '' : ` · LEVEL ${CARDS[id].level}${oneOnly(id) ? ' · ONE OF A KIND' : ''}`}` : '');
}
type Press = 'up' | 'down' | 'left' | 'right' | 'yes' | 'no';
function press(k: Press): void {
  const g = game;
  if (!g || mode !== 'cards' || menus.screen) return;
  if (g.step !== 'you') { if (k === 'no') quit(); return; }
  const n = g.table.hands[0].length;
  if (!g.up) {
    if (k === 'up' || k === 'down') { g.card = (g.card + (k === 'up' ? n - 1 : 1)) % n; tick(); }
    else if (k === 'yes' || k === 'left') { g.up = true; sound.play('select', { volume: 0.4, rate: 1.2 }); }
    else if (k === 'no') return quit();
  } else if (k === 'yes') return go({ card: g.card, cell: g.cell });
  else if (k === 'no') { g.up = false; tick(); }
  else {
    // The next empty one that way; or failing that, any empty one that's further that way
    const side = { up: 0, right: 1, down: 2, left: 3 }[k];
    let at = beside(g.cell, side);
    while (at >= 0 && g.table.cells[at]) at = beside(at, side);
    if (at < 0) {
      const [cx, cz] = [g.cell % 3, Math.floor(g.cell / 3)], free = g.table.cells.flatMap((c, i) => (c || i === g.cell ? [] : [i]));
      const on = free.filter((i) => { const x = (i % 3) - cx, z = Math.floor(i / 3) - cz; return side === 0 ? z < 0 : side === 1 ? x > 0 : side === 2 ? z > 0 : x < 0; });
      at = on.sort((i, j) => Math.abs((i % 3) - cx) + Math.abs(Math.floor(i / 3) - cz) - Math.abs((j % 3) - cx) - Math.abs(Math.floor(j / 3) - cz))[0] ?? -1;
      // Past the right-hand edge's your hand
      if (at < 0 && k === 'right') g.up = false;
    }
    if (at >= 0) g.cell = at;
    tick();
  }
  show();
}
const tick = () => sound.play('select', { volume: 0.18, rate: 1.7 });

const KEYS: Record<string, Press> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'yes', Space: 'yes', KeyE: 'yes', Escape: 'no', Backspace: 'no',
};
addEventListener('keydown', (e) => {
  if (mode !== 'cards' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (menus.screen) { if (e.code === 'Escape' && !e.repeat) menus.back(); return; }
  const k = KEYS[e.code];
  if (!k || (e.repeat && (k === 'yes' || k === 'no'))) return;
  e.preventDefault();
  press(k);
});
const pointed = (e: PointerEvent) => arena!.under((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
const mine = (e: PointerEvent) => mode === 'cards' && game?.step === 'you' && !menus.screen && !(e.target as HTMLElement).closest?.('button');
addEventListener('pointermove', (e) => {
  if (!mine(e)) return;
  const g = game!, at = pointed(e);
  document.body.style.cursor = at && ('card' in at || (g.up && !g.table.cells[at.cell])) ? 'pointer' : '';
  if (!at) return;
  if ('card' in at) { if (g.up || g.card === at.card) return; g.card = at.card; tick(); }
  else { if (!g.up || g.table.cells[at.cell] || g.cell === at.cell) return; g.cell = at.cell; tick(); }
  show();
});
addEventListener('pointerdown', (e) => {
  if (!mine(e) || e.button > 0) return;
  const g = game!, at = pointed(e);
  if (!at) return;
  if ('card' in at) {
    // Picked up; or, the one that's up already, put back
    g.up = !(g.up && g.card === at.card);
    g.card = at.card;
    sound.play('select', { volume: 0.4, rate: 1.2 });
    show();
  } else if (g.up && !g.table.cells[at.cell]) go({ card: g.card, cell: at.cell });
});

/** Every frame of it, instead of the game's. */
export function cardsFrame(dt: number, aspect: number): CardTable {
  if (menus.screen) menuInput(dt);
  else {
    input.read(dt); // (drop anything typed)
    const pp = input.padFrame?.pressed;
    if (pp?.size) for (const [b, k] of [['menuUp', 'up'], ['menuDown', 'down'], ['menuLeft', 'left'], ['menuRight', 'right'], ['A', 'yes'], ['B', 'no'], ['START', 'no']] as const) if (pp.has(b)) press(k);
    if (mode === 'cards' && !menus.screen) {
      const list = due;
      due = [];
      for (const d of list) if ((d.t -= dt) > 0) due.push(d); else d.run();
    }
    const up = !!game?.up;
    board!.keys(game?.step !== 'you' ? '' : document.body.classList.contains('pad')
      ? `<span><b>D-PAD</b>${up ? 'WHERE' : 'WHICH'}</span><span><b>${padName('A', input.padKind)}</b>${up ? 'PUT IT DOWN' : 'PICK IT UP'}</span><span><b>${padName('B', input.padKind)}</b>${up ? 'PUT IT BACK' : 'LEAVE'}</span>`
      : document.body.classList.contains('phone') ? `<span>${up ? 'TAP A SQUARE, OR THE CARD TO PUT IT BACK' : 'TAP A CARD, THEN A SQUARE'}</span>`
      : `<span><b>↑ ↓${up ? ' ← →' : ''}</b>${up ? 'WHERE' : 'WHICH'}</span><span><b>ENTER</b>${up ? 'PUT IT DOWN' : 'PICK IT UP'}</span><span><b>ESC</b>${up ? 'PUT IT BACK' : 'LEAVE'}</span><span>OR THE MOUSE</span>`);
  }
  board!.tick(dt);
  if (game?.step !== 'you') document.body.style.cursor = '';
  arena!.update(dt, aspect);
  return arena!;
}

/** Out in the world: something's down, and it's left its card. (`sure`: the big ones do every time.) */
export function cardFrom(kind: string, sure = false): void {
  const c = save.cards, id = sure && c.begun && kind in CARDS ? (kind as CardId) : dropped(c, kind, rng);
  if (!id) return;
  const first = !c.seen.includes(id);
  gain(c, id);
  storeSave(save);
  hud.note(`CARD: ${CARDS[id].name}`, first ? 'A NEW ONE, FOR THE ALBUM' : `LEVEL ${CARDS[id].level}`, 2.4, CARDS[id].colour);
  sound.play('pickup', { volume: 0.6, rate: 1.3 });
}
