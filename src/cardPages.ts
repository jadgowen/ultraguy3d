// FLIPSIDE's pages, over its arena: who to play, which five to take, how it went, the album, and how it goes. And what's
// written over the table while you're at it. Only what they look like; what they do is src/play/cards.ts.
import { CARDS, CARD_IDS, type CardId, ELEMENT_LOOK, SHEET, oneOnly } from './game/cards';
import { type Cup, type Entrant, ROUNDS, cupRules, cupWon } from './game/cup';
import type { Rule, Trade } from './game/flipside';
import { type Collection, HAND, PLAYERS, type PlayerId, allYours, tallyOf, whoHas } from './game/players';
import { cardCanvas } from './render/cardFace';
import { HOW_TO, PATTER, RULE_WORDS, TRADE_WORDS } from './story/flipside';

export type Button = (label: string, onClick: () => void, cls?: string) => HTMLButtonElement;

const make = (cls: string, html = '', tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const head = (el: HTMLElement, title: string, sub = ''): void => { el.append(make('', title, 'h2'), make('sub', sub)); };
/** Their portrait, off the same sheet as the cards. */
function portrait(id: CardId): HTMLElement {
  const i = CARD_IDS.indexOf(id), across = SHEET.across, rows = Math.ceil(CARD_IDS.length / across), e = make('portrait');
  e.style.backgroundImage = `url(${import.meta.env.BASE_URL}${SHEET.file})`;
  e.style.backgroundSize = `${across * 100}% ${rows * 100}%`;
  e.style.backgroundPosition = `${((i % across) / (across - 1)) * 100}% ${(Math.floor(i / across) / (rows - 1)) * 100}%`;
  return e;
}
const FACE_OF: Record<PlayerId, CardId> = { dot: 'dot', pip: 'pip', coral: 'coral', wick: 'wick', miles: 'miles', reed: 'reed', plum: 'plum', mayor: 'mayor', percy: 'percy', rivet: 'rivet', cull: 'cull' };
const chips = (rules: readonly Rule[], trade: Trade | null): string => [...rules.map((r) => `<i>${RULE_WORDS[r][0]}</i>`), ...(trade ? [`<i class="trade">${TRADE_WORDS[trade][0]}</i>`] : [])].join('');

export interface PlayersPage {
  who: readonly PlayerId[];
  cards: Collection;
  /** One-of-a-kinds each might put down. */
  holds: (who: PlayerId) => number;
  last: PlayerId | null;
  play: (who: PlayerId) => void;
  album: () => void;
  rules: () => void;
  /** THE TUESDAY CUP: enough of them about for it, and how many you've won. */
  cup: { open: boolean; won: number; go: () => void };
  leave: () => void;
}
export function playersPage(p: PlayersPage) {
  return (el: HTMLElement, button: Button): HTMLElement | null => {
    head(el, 'FLIPSIDE', `WHO’S PLAYING? · ${p.cards.seen.length} OF ${CARD_IDS.length} CARDS FOUND`);
    const grid = make('grid rivals');
    let first: HTMLElement | null = null;
    for (const id of p.who) {
      const w = PLAYERS[id], t = tallyOf(p.cards, id), n = p.holds(id), b = button('', () => p.play(id), 'rival');
      b.style.setProperty('--c', CARDS[FACE_OF[id]].colour);
      b.append(portrait(FACE_OF[id]), make('about', `<b>${w.name}</b><span>${PATTER[id].blurb}</span><div class="chips">${chips(w.rules, w.trade)}</div><em>${t.won || t.lost || t.drew ? `WON ${t.won} · LOST ${t.lost}${t.drew ? ` · DREW ${t.drew}` : ''}` : 'NOT PLAYED YET'}${n ? ` <u title="one of a kind">★ ${n}</u>` : ''}</em>`));
      if (id === p.last || !first) first = b;
      grid.append(b);
    }
    const end = make('buttons across');
    if (p.cup.open) end.append(button(`THE TUESDAY CUP${p.cup.won ? ` ★ ${p.cup.won}` : ''}`, p.cup.go));
    end.append(button('THE ALBUM', p.album), button('HOW IT GOES', p.rules), button('BACK TO THE BEACH', p.leave));
    el.append(grid, end);
    return first;
  };
}

export interface HandPage {
  /** In the Cup: its rules, and nobody's cards change hands. */
  cup: boolean;
  who: PlayerId;
  cards: Collection;
  chosen: CardId[];
  sound: (kind: 'in' | 'out' | 'no') => void;
  play: (five: CardId[]) => void;
  back: () => void;
}
/** Which five? */
export function handPage(p: HandPage) {
  return (el: HTMLElement, button: Button): HTMLElement | null => {
    const w = PLAYERS[p.who], chosen = [...p.chosen];
    head(el, `AGAINST ${w.name}`, 'PICK FIVE');
    el.append(make('chips big', p.cup ? chips(cupRules(p.who), null) : chips(w.rules, w.trade)));
    const five = make('five'), grid = make('grid mine'), end = make('buttons across');
    const go = button('DEAL', () => chosen.length === HAND && p.play(chosen), 'big'), best = button('MY BEST FIVE', () => { chosen.splice(0, HAND, ...allYours(p.cards).slice(0, HAND)); p.sound('in'); show(); });
    const tiles = new Map<CardId, HTMLButtonElement>();
    const show = (): void => {
      five.innerHTML = '';
      for (let i = 0; i < HAND; i++) five.append(chosen[i] ? cardCanvas(chosen[i], 0, false, 0.5) : make('empty'));
      for (const [id, b] of tiles) {
        const n = chosen.filter((c) => c === id).length, left = (p.cards.have[id] ?? 0) - n;
        b.classList.toggle('in', n > 0);
        b.querySelector('i')!.textContent = (p.cards.have[id] ?? 0) > 1 ? `×${left}` : '';
      }
      go.disabled = chosen.length < HAND;
    };
    for (const id of new Set(allYours(p.cards))) {
      const b = button('', () => {
        const at = chosen.lastIndexOf(id), n = chosen.filter((c) => c === id).length;
        // In, if there's room and there's another; or out
        if (chosen.length < HAND && n < (p.cards.have[id] ?? 0)) { chosen.push(id); p.sound('in'); } else if (at >= 0) { while (chosen.includes(id)) chosen.splice(chosen.indexOf(id), 1); p.sound('out'); } else p.sound('no');
        show();
      }, 'pick');
      b.setAttribute('aria-label', `${CARDS[id].name}, level ${CARDS[id].level}, ${CARDS[id].sides.join(' ')}`);
      b.append(cardCanvas(id, 0, false, 0.5), make('', '', 'i'));
      tiles.set(id, b);
      grid.append(b);
    }
    end.append(go, best, button('BACK', p.back));
    el.append(five, grid, end);
    show();
    return go.disabled ? null : go;
  };
}

export interface EndPage {
  title: string;
  sub: string;
  who: PlayerId;
  says: string;
  /** Cards to pick from, and how many. */
  pick?: { from: readonly CardId[]; n: number; done: (got: CardId[]) => void };
  got: readonly CardId[];
  gone: readonly CardId[];
  extra: readonly string[];
  /** One way on, called this. */
  on?: [string, () => void];
  again?: () => void;
  others?: () => void;
}
export function endPage(p: EndPage) {
  return (el: HTMLElement, button: Button): HTMLElement | null => {
    head(el, p.title, p.sub);
    const s = make('says', `<b>${PLAYERS[p.who].name}</b><span></span>`);
    s.querySelector('span')!.textContent = p.says;
    s.prepend(portrait(FACE_OF[p.who]));
    el.append(s);
    let first: HTMLElement | null = null;
    if (p.pick) {
      const { from, n, done } = p.pick, took: number[] = [], row = make('spoils'), note = make('sub', n > 1 ? `TAKE ${n}` : 'TAKE ONE');
      from.forEach((id, i) => {
        const b = button('', () => {
          const at = took.indexOf(i);
          if (at >= 0) took.splice(at, 1); else took.push(i);
          b.classList.toggle('in', at < 0);
          note.textContent = `TAKE ${n - took.length} MORE`;
          if (took.length === n) done(took.map((k) => from[k]));
        }, 'pick');
        b.setAttribute('aria-label', `take ${CARDS[id].name}`);
        b.append(cardCanvas(id, 1, false, 0.8));
        first ??= b;
        row.append(b);
      });
      el.append(note, row);
    }
    for (const [list, side, what] of [[p.got, 0, 'YOURS NOW'], [p.gone, 1, 'GONE']] as const) if (list.length) {
      const row = make('spoils');
      for (const id of list) row.append(cardCanvas(id, side, false, 0.8));
      el.append(make('sub', what), row);
    }
    for (const x of p.extra) el.append(make('extra', x));
    if (p.on) {
      const end = make('buttons across');
      first = button(p.on[0], p.on[1], 'big');
      end.append(first);
      el.append(end);
    }
    if (p.again) {
      const end = make('buttons across'), a = button('AGAIN', p.again, 'big');
      end.append(a, button('SOMEBODY ELSE', p.others!));
      el.append(end);
      first = a;
    }
    return first;
  };
}

/** Every card there is: yours, ones you've had, and the gaps. What the one you're on's like, along the bottom. */
export function albumPage(cards: Collection, back: () => void) {
  return (el: HTMLElement, button: Button): HTMLElement | null => {
    head(el, 'THE ALBUM', `${cards.seen.length} OF ${CARD_IDS.length} FOUND`);
    const grid = make('grid album'), about = make('page-about'), end = make('buttons across');
    const tell = (id: CardId) => {
      const c = CARDS[id], seen = cards.seen.includes(id), who = whoHas(cards, id), n = cards.have[id] ?? 0;
      about.innerHTML = seen
        ? `<b style="color:${c.colour}">${c.name}</b><span>${c.about}</span><i>LEVEL ${c.level}${c.element ? ` · ${ELEMENT_LOOK[c.element].name}` : ''} · ${n ? (oneOnly(id) ? 'THE ONLY ONE, AND IT’S YOURS' : `YOU’VE GOT ${n}`) : who ? `${PLAYERS[who].name} HAS IT` : 'NONE LEFT'}</i>`
        : `<b>?</b><span>${who ? `One of a kind. They say ${PLAYERS[who].name} has it.` : c.level >= 5 && id !== 'walker' && id !== 'hauler' ? 'Somebody big leaves this one behind.' : 'It’s out there somewhere.'}</span><i>LEVEL ${c.level}</i>`;
    };
    for (const id of CARD_IDS) {
      const seen = cards.seen.includes(id), b = button('', () => tell(id), 'pick');
      b.classList.toggle('none', !cards.have[id]);
      b.setAttribute('aria-label', seen ? CARDS[id].name : 'not found yet');
      b.append(cardCanvas(id, cards.have[id] ? 0 : 2, !seen, 0.4));
      b.addEventListener('focus', () => tell(id));
      grid.append(b);
    }
    end.append(button('BACK', back));
    el.append(grid, about, end);
    return null;
  };
}

export function rulesPage(back: () => void) {
  return (el: HTMLElement, button: Button): HTMLElement | null => {
    head(el, 'HOW IT GOES');
    const list = make('how', `<ol>${HOW_TO.map((h) => `<li>${h}</li>`).join('')}</ol><h3>HOUSE RULES</h3><p>Everybody has their own.</p><dl>${[...Object.values(RULE_WORDS), ...Object.values(TRADE_WORDS)].map(([n, w]) => `<dt>${n}</dt><dd>${w}</dd>`).join('')}</dl>`);
    const end = make('buttons across'), b = button('BACK', back);
    end.append(b);
    el.append(list, end);
    return b;
  };
}

/** The Cup's draw: a column a round, whoever's through in the next one along. */
export function cupPage(p: { cup: Cup; who: PlayerId | null; round: string | null; play: () => void; shut: () => void }) {
  return (el: HTMLElement, button: Button): HTMLElement | null => {
    const c = p.cup, name = (e: Entrant | undefined) => (!e ? '' : e === 'you' ? 'YOU' : PLAYERS[e].name), top = c.rounds[3]?.[0];
    head(el, 'THE TUESDAY CUP', cupWon(c) ? 'IT’S YOURS!' : top ? `${name(top)} ${top === 'mayor' ? 'WINS IT, AND WON’T STOP SAYING SO' : 'WINS IT'}` : 'EIGHT OF YOU · NOBODY KEEPS ANYBODY’S CARDS · NO DRAWS');
    const draw = make('draw');
    for (let r = 0; r < 4; r++) {
      const col = make('col', `<h4>${ROUNDS[r] ?? 'THE CUP'}</h4>`);
      for (let i = 0; i < 8 >> r; i++) {
        const e = c.rounds[r]?.[i], through = !!e && c.rounds[r + 1]?.includes(e), b = make(`slot${!e ? ' none' : ''}${e === 'you' ? ' me' : ''}${e && c.rounds[r + 1] && !through ? ' gone' : ''}${r === 3 && e ? ' top' : ''}${i % 2 ? ' under' : ''}`, `<span>${name(e)}</span>`);
        if (e && e !== 'you') b.prepend(portrait(FACE_OF[e]));
        col.append(b);
      }
      draw.append(col);
    }
    const end = make('buttons across');
    el.append(draw);
    let first: HTMLElement;
    if (p.who) {
      el.append(make('chips big', chips(cupRules(p.who), null)));
      end.append(first = button(`PLAY ${name(p.who)}`, p.play, 'big'), button('PULL OUT', p.shut));
    } else end.append(first = button('BACK TO THE TABLE', p.shut, 'big'));
    el.append(end);
    return first;
  };
}

/** Giving up's losing: sure? */
export function quitPage(name: string, cup: boolean, stay: () => void, go: () => void) {
  return (el: HTMLElement, button: Button): HTMLElement | null => {
    head(el, 'LEAVE THE TABLE?', cup ? `${name} GOES THROUGH, AND YOU’RE OUT OF THE CUP` : `THAT’S A WIN FOR ${name}, AND THEY’LL TAKE THEIR PICK`);
    const end = make('buttons'), b = button('KEEP PLAYING', stay, 'big');
    end.append(b, button('GIVE UP', go, 'danger'));
    el.append(end);
    return b;
  };
}

/** What's written over the table. */
export class CardHud {
  readonly root = make('', '<div class="side them"><b></b><i>5</i></div><div class="side you"><b>YOU</b><i>5</i></div><div class="bubble"></div><div class="shout"></div><div class="turn"></div><div class="tell"></div><div class="keys"></div>');
  private readonly q = (c: string) => this.root.querySelector<HTMLElement>(c)!;
  readonly quit: HTMLButtonElement;
  private bubbleT = 0;

  constructor(parent: HTMLElement) {
    this.root.id = 'flipside';
    this.quit = document.createElement('button');
    this.quit.textContent = 'LEAVE';
    this.root.append(this.quit);
    parent.append(this.root);
  }
  show(on: boolean): void { this.root.classList.toggle('on', on); }
  names(who: PlayerId): void {
    this.q('.them b').textContent = PLAYERS[who].name;
    this.root.style.setProperty('--c', CARDS[FACE_OF[who]].colour);
    this.q('.bubble').classList.remove('on');
  }
  score(you: number, them: number): void {
    for (const [c, n] of [['.you i', you], ['.them i', them]] as const) {
      const e = this.q(c);
      if (e.textContent === String(n)) continue;
      e.textContent = String(n);
      e.classList.remove('bump');
      void e.offsetWidth;
      e.classList.add('bump');
    }
  }
  turn(side: 0 | 1 | null): void {
    this.q('.you').classList.toggle('now', side === 0);
    this.q('.them').classList.toggle('now', side === 1);
    this.q('.turn').textContent = side === 0 ? 'YOUR GO' : '';
  }
  /** What they're saying, for a few seconds. */
  say(text: string): number {
    const b = this.q('.bubble'), secs = 1.6 + text.length * 0.04;
    b.textContent = text;
    b.classList.add('on');
    this.bubbleT = secs;
    return secs;
  }
  tick(dt: number): void {
    if (this.bubbleT > 0 && (this.bubbleT -= dt) <= 0) this.q('.bubble').classList.remove('on');
  }
  shout(text: string, cls = ''): void {
    const e = this.q('.shout');
    e.className = 'shout';
    void e.offsetWidth;
    e.textContent = text;
    e.className = `shout on ${cls}`;
  }
  tell(text: string): void { this.q('.tell').textContent = text; }
  keys(html: string): void { if (this.q('.keys').innerHTML !== html) this.q('.keys').innerHTML = html; }
}
