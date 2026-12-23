// The title screen, the pause menu, OPTIONS, Rivet's bench and PLAY AGAIN: DOM screens over the game (their look's
// in index.html; what's behind the title is src/render/title.ts).
import { MAX_HP, SHELL } from './game/sim';
import { CHAPTERS, MISSIONS } from './levels';
import { ACTIONS, type Action, MAX_KEYS, PAD_ACTIONS, type PadAction, type PadKind, bind, bindPad, defaultKeys, defaultPad, keyName, padName, padReserved, reserved, unbind } from './keys';
import { FRAME_CAPS, RANGES, type Settings, type ToggleKey } from './settings';
import type { ToolId } from './game/tools';
import { TOOLS } from './game/tools';
import { type Levels, TRACKS, TRACK_ORDER, type TrackId, UPGRADES, UPGRADE_ORDER, type UpgradeId, canBuy, canLevel, levelPrice, lifeAt, powerAt, shellAt } from './game/upgrades';
import { SKINS, SKIN_ORDER, type SkinId, skinState } from './game/skins';
import { patternTexture } from './render/skins';
import { COLOUR_HELP, COLOUR_NAMES } from './render/colours';
import { DIFFICULTIES, type Difficulty, RULES } from './game/difficulty';
import type { Slot } from './save';

export type Screen = 'title' | 'files' | 'level' | 'pause' | 'options' | 'controls' | 'missions' | 'bench' | 'sketchbook' | 'cards';

/** The Sketchbook's page: how the last one went, SURVIVAL's best, and everybody you've beaten. */
export interface BookPage {
  survival: { round: number; time: string } | null;
  /** BOSS RUSH: how many of them, and the furthest you've got (null: you've not met enough of them). */
  rush: { of: number; best: { at: number; of: number; time: string; medal: string | null } | null } | null;
  fighters: { id: string; name: string; colour: string; best: string | null; clean: boolean; ex: string | null; exClean: boolean }[];
  result: { title: string; lines: string[]; record: boolean } | null;
  /** You've just been in it: AGAIN's on it. */
  again: boolean;
}

/** A file, as it's shown. */
export interface FileCard {
  slot: Slot;
  /** Where its story's up to (null: nothing in it), missions done, and how hard. */
  where: string | null;
  done: number;
  difficulty: Difficulty;
  /** The one last played. */
  current: boolean;
}

export interface MenuHandlers {
  /** A new game (the story from the beginning), in a file, this hard. */
  start(slot: Slot, difficulty: Difficulty): void;
  /** Title CONTINUE: back to where the story's up to, in the file last played, or another. */
  continueGame(slot?: Slot): void;
  /** What's in each file; and how hard the one being played is. */
  files(): FileCard[];
  difficulty(): Difficulty;
  setDifficulty(d: Difficulty): void;
  /** A mission picked at the Hauler's table, to play again (after the ending). */
  pickMission(id: string): void;
  /** Bought an upgrade at Rivet's bench. */
  buy(id: UpgradeId): void;
  /** Took armour, shield or blaster up a level there. */
  level(id: TrackId): void;
  /** A suit at the bench: bought (and put on), or put on. */
  suit(id: SkinId): void;
  resume(): void;
  /** Pause menu: PHOTO MODE. */
  photo(): void;
  restart(): void;
  /** The Sketchbook: SURVIVAL; a boss again (as it was, or EX); the same once more; shut it; out of a fight, home. */
  survival(): void;
  bout(who: string, ex: boolean): void;
  rush(): void;
  again(): void;
  closeBook(): void;
  leave(): void;
  /** Pause menu: out to the title. */
  quit(): void;
  /** Moved to a control; pressed one. */
  sound(kind: 'move' | 'press'): void;
  settingsChanged(s: Settings): void;
  eraseSave(): void;
  /** CONTROLS is waiting for a key to bind (the game should ignore key presses meanwhile). */
  capture(on: boolean): void;
}

/**
 * Brings a control the pad (or a buy) has moved to into sight, in every scrolling box it's inside (the bench's
 * shelves, a long screen): its row, with a little room. The first control in a box shows the box's top (its
 * heading), the last its bottom.
 */
function reveal(el: HTMLElement): void {
  const row = el.closest<HTMLElement>('.item, .tile, .fighter') ?? el;
  for (let box = el.parentElement; box; box = box.parentElement) {
    const o = getComputedStyle(box).overflowY;
    if ((o !== 'auto' && o !== 'scroll') || box.scrollHeight <= box.clientHeight + 1) continue;
    const inside = [...box.querySelectorAll<HTMLElement>('button:not([disabled]), input')].filter((c) => c.offsetParent !== null);
    if (el === inside[0]) { box.scrollTop = 0; continue; }
    if (el === inside[inside.length - 1]) { box.scrollTop = box.scrollHeight; continue; }
    const b = box.getBoundingClientRect(), r = row.getBoundingClientRect(), room = 10;
    if (r.top < b.top + room) box.scrollTop -= b.top + room - r.top;
    else if (r.bottom > b.bottom - room) box.scrollTop += r.bottom - (b.bottom - room);
  }
}

/** How long the bench and PLAY AGAIN ignore presses after they open (ms). */
const GUARD_MS = 400;

const LABELS: Record<keyof typeof RANGES, string> = {
  music: 'MUSIC',
  sfx: 'EFFECTS',
  mouseSpeed: 'MOUSE SPEED',
  padSpeed: 'CONTROLLER LOOK SPEED',
  fov: 'FIELD OF VIEW',
  shake: 'SCREEN SHAKE',
};

export class Menus {
  private readonly screens = new Map<Screen, HTMLElement>();
  private current: Screen | null = null;
  /** When the current screen opened: the bench and PLAY AGAIN ignore presses for a moment after (a press
   * still coming from getting through Rivet's lines, or from the use button, mustn't buy or start anything). */
  private openedAt = 0;
  /** Where OPTIONS' BACK goes. */
  private before: Screen = 'title';
  /** Brings OPTIONS' controls up to date (settings can change in play, e.g. V for the view). */
  private readonly syncs: (() => void)[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly settings: Settings,
    private readonly on: MenuHandlers,
  ) {
    this.screens.set('title', this.title());
    this.screens.set('pause', this.pause());
    this.screens.set('options', this.options());
    this.screens.set('controls', this.controlsScreen());
    this.screens.set('files', this.panel('files'));
    this.screens.set('level', this.panel('level'));
    this.screens.set('missions', this.panel('missions'));
    this.screens.set('bench', this.panel('bench'));
    this.screens.set('sketchbook', this.panel('sketchbook'));
    this.screens.set('cards', this.panel('cards'));
    for (const el of this.screens.values()) root.append(el);
    this.hint = document.createElement('div');
    this.hint.className = 'hint';
    root.append(this.hint);
    // The mouse moves the same highlight the keys and pad do: only ever one lit
    root.addEventListener('pointerover', (e) => {
      const b = (e.target as HTMLElement).closest?.<HTMLElement>('.buttons button, .tile, .fighter button, .rival, .pick, button.buy');
      if (!b || e.pointerType === 'touch' || this.listening || b === document.activeElement || (b as HTMLButtonElement).disabled) return;
      b.focus({ preventScroll: true });
      this.on.sound('move');
    });
    addEventListener('keydown', (e) => this.keyboard(e));
  }

  // --- Game pad: move between controls, choose, go back ---

  /** What the keys do, along the bottom. */
  private readonly hint: HTMLElement;

  /** The arrows move about, as the D-pad does; Esc backs out of OPTIONS and CONTROLS (Enter presses, by itself). */
  private keyboard(e: KeyboardEvent): void {
    if (!this.current || this.listening || e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' } as const)[e.code as 'ArrowUp'];
    if (dir) {
      e.preventDefault();
      this.navigate(dir);
    } else if (e.code === 'Enter' && document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'checkbox') document.activeElement.click();
    else if (e.code === 'Escape' && !e.repeat && ['options', 'controls', 'files', 'level'].includes(this.current)) this.back();
  }

  /** The hint along the bottom, for what's being played with. */
  private setHint(): void {
    const deep = this.current !== 'title' && this.current !== null;
    const row = (keys: [string, string][]) => keys.map(([k, what]) => `<span><b>${k}</b>${what}</span>`).join('');
    this.hint.innerHTML =
      `<div class="desktop-only">${row([['\u2191 \u2193', 'MOVE'], ['ENTER', 'SELECT'], ...(deep && this.current !== 'pause' ? [['ESC', 'BACK'] as [string, string]] : [])])}</div>` +
      `<div class="pad-only">${row([['D-PAD', 'MOVE'], [padName('A', this.padKind), 'SELECT'], ...(deep ? [[padName('B', this.padKind), 'BACK'] as [string, string]] : [])])}</div>`;
  }

  /** The controls you can move between on the current screen (buttons, sliders, switches), in order. */
  private controls(): HTMLElement[] {
    const el = this.current ? this.screens.get(this.current) : null;
    if (!el) return [];
    return [...el.querySelectorAll<HTMLElement>('button:not([disabled]), input')].filter((c) => c.offsetParent !== null);
  }

  /** D-pad or left stick: up/down move between controls; left/right nudge a slider, or move between stages. */
  navigate(dir: 'up' | 'down' | 'left' | 'right'): void {
    const list = this.controls();
    if (!list.length) return;
    const at = list.indexOf(document.activeElement as HTMLElement);
    const focused = list[at];
    if ((dir === 'left' || dir === 'right') && focused instanceof HTMLInputElement && focused.type === 'range') {
      if (dir === 'left') focused.stepDown();
      else focused.stepUp();
      focused.dispatchEvent(new Event('input'));
      return;
    }
    const grid = this.current === 'missions' || this.current === 'sketchbook' || this.current === 'cards';
    if ((dir === 'left' || dir === 'right') && !grid) return;
    // A page to read, with nothing on it but BACK: up and down it
    if (this.current === 'cards' && list.length === 1) return void this.screens.get('cards')!.scrollBy({ top: dir === 'up' ? -110 : dir === 'down' ? 110 : 0 });
    if (grid && (dir === 'up' || dir === 'down') && focused) {
      // PLAY AGAIN's grid: the nearest one in the row above or below
      const a = focused.getBoundingClientRect(), way = dir === 'up' ? -1 : 1, x = a.left + a.width / 2;
      const rows = list.map((c) => ({ c, r: c.getBoundingClientRect() })).filter(({ r }) => (r.top - a.top) * way > a.height / 2);
      const score = (r: DOMRect) => Math.abs(r.top - a.top) * 10 + Math.abs(r.left + r.width / 2 - x);
      const to = rows.sort((p, q) => score(p.r) - score(q.r))[0]?.c;
      if (to) this.move(to);
      return;
    }
    // Up/left go back a control, down/right forward
    const step = dir === 'up' || dir === 'left' ? -1 : 1;
    const next = at < 0 ? 0 : at + step;
    const to = list[(next + list.length) % list.length];
    this.move(to);
  }

  private move(to: HTMLElement): void {
    if (to !== document.activeElement) this.on.sound('move');
    to.focus({ preventScroll: true });
    reveal(to);
  }

  /** A: press the focused control (or the first one, if nothing is focused yet). */
  activate(): void {
    if (this.listening?.device === 'key') {
      // A pad pressing a keyboard slot: point them at the controller's own rows
      this.status.textContent = "That's a keyboard key: press one on the keyboard, or B, then pick a CONTROLLER row below.";
      return;
    }
    const list = this.controls();
    const focused = list.find((c) => c === document.activeElement) ?? list[0];
    if (!focused) return;
    if (focused !== document.activeElement) focused.focus({ preventScroll: true });
    focused.click(); // buttons press; switches flip
  }

  /** B: back out of this screen. */
  back(): void {
    if (this.current === 'controls') {
      if (this.listening) this.stopListening();
      else this.show('options');
    } else if (this.current === 'options') {
      const el = this.screens.get('options')!;
      [...el.querySelectorAll('button')].find((b) => b.textContent === 'BACK')?.click();
    } else if (this.current === 'level') this.showFiles('new');
    else if (this.current === 'files') this.show('title');
    else if (this.current === 'pause' || this.current === 'missions' || this.current === 'bench') this.on.resume();
    else if (this.current === 'sketchbook') this.on.closeBook();
    else if (this.current === 'cards') this.pageBack?.();
  }

  /** While models load, START waits (and says so). */
  setLoading(on: boolean): void {
    for (const b of this.screens.get('title')!.querySelectorAll<HTMLButtonElement>('button[data-label]')) {
      b.disabled = on;
      b.textContent = on ? 'LOADING...' : b.dataset.label!;
    }
    if (!on && this.current === 'title') this.focusFirst(); // (a button that's off can't hold the highlight)
  }

  /** The files: one to start a new game in, or one to go on with. (Over one with a story in it, NEW GAME asks twice.) */
  showFiles(to: 'new' | 'load'): void {
    const el = this.screens.get('files')!, files = this.on.files();
    el.innerHTML = `<h2>${to === 'new' ? 'NEW GAME' : 'LOAD GAME'}</h2><div class="sub">${to === 'new' ? 'WHICH FILE?' : 'WHICH STORY?'}</div><div class="buttons"></div>`;
    const list = el.querySelector('.buttons')!, armed: { b: HTMLButtonElement; label: string }[] = [];
    let first: HTMLButtonElement | null = null;
    for (const f of files) {
      const label = `FILE ${f.slot}`, about = f.where ? `${f.where} · ${f.done} ${f.done === 1 ? 'MISSION' : 'MISSIONS'} DONE · ${RULES[f.difficulty].name}` : 'EMPTY';
      const b = this.button(label, () => {
        if (to === 'load') return this.on.continueGame(f.slot);
        if (f.where && !b.dataset.armed) {
          for (const a of armed) { delete a.b.dataset.armed; a.b.textContent = a.label; }
          b.dataset.armed = '1';
          b.textContent = `ERASE FILE ${f.slot}?`;
          return;
        }
        this.showLevel(f.slot);
      }, 'big');
      armed.push({ b, label });
      b.dataset.sub = about;
      b.disabled = to === 'load' && !f.where;
      b.classList.toggle('empty', !f.where);
      if (!first && (to === 'load' ? f.current && f.where : !f.where)) first = b;
      list.append(b);
    }
    list.append(this.button('BACK', () => this.show('title')));
    this.show('files');
    first?.focus({ preventScroll: true });
  }

  /** How hard? NORMAL's ready to press. */
  private showLevel(slot: Slot): void {
    const el = this.screens.get('level')!;
    el.innerHTML = '<h2>HOW HARD?</h2><div class="sub">CHANGE IT WHENEVER YOU LIKE, IN OPTIONS</div><div class="buttons"></div>';
    const list = el.querySelector('.buttons')!;
    for (const d of DIFFICULTIES) {
      const b = this.button(RULES[d].name, () => this.on.start(slot, d), 'big');
      b.dataset.sub = RULES[d].blurb;
      b.dataset.level = d;
      list.append(b);
    }
    list.append(this.button('BACK', () => this.showFiles('new')));
    this.show('level');
    el.querySelector<HTMLButtonElement>('[data-level="normal"]')!.focus({ preventScroll: true });
  }

  /** The title's CONTINUE shows once there's a story to continue (START becomes NEW GAME). */
  setContinue(on: boolean, where = ''): void {
    const el = this.screens.get('title')!;
    const cont = el.querySelector<HTMLElement>('[data-continue]')!;
    cont.hidden = !on;
    cont.dataset.sub = where; // (the chapter it goes back to, under it)
    const start = el.querySelector<HTMLButtonElement>('[data-start]')!;
    // (LOAD GAME: with a story in another file)
    const others = this.on.files().some((f) => f.where && !f.current);
    el.querySelector<HTMLElement>('[data-load]')!.hidden = !others;
    start.dataset.label = on || others ? 'NEW GAME' : 'START';
    if (!start.disabled) start.textContent = start.dataset.label;
    start.classList.toggle('big', !on);
  }

  /** What you're in the middle of, under PAUSED. */
  setPhoto(on: boolean): void { this.screens.get('pause')!.querySelector<HTMLButtonElement>('[data-photo]')!.hidden = !on; }
  setPlace(name: string): void {
    this.screens.get('pause')!.querySelector('.sub')!.textContent = name;
  }

  get screen(): Screen | null {
    return this.current;
  }

  show(screen: Screen | null): void {
    if (screen === 'options' && this.current && this.current !== 'options' && this.current !== 'controls') this.before = this.current;
    if (this.listening) this.stopListening();
    if (screen === 'controls') this.redrawKeys();
    if (screen === 'options') for (const sync of this.syncs) sync();
    if (screen !== this.current) this.openedAt = performance.now();
    this.current = screen;
    for (const [name, el] of this.screens) el.classList.toggle('open', name === screen);
    this.root.classList.toggle('open', screen !== null);
    this.root.dataset.screen = screen ?? '';
    this.setHint();
    // Keyboard players: Enter picks the first button.
    if (screen) this.focusFirst();
  }

  private focusFirst(): void {
    this.screens.get(this.current!)!.querySelector<HTMLButtonElement>('button:not([hidden])')?.focus({ preventScroll: true });
  }

  private panel(cls: string): HTMLElement {
    const el = document.createElement('div');
    el.className = `screen ${cls}`;
    return el;
  }

  private button(label: string, onClick: () => void, cls = ''): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    if (cls) b.className = cls;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if ((this.current === 'bench' || this.current === 'missions' || this.current === 'sketchbook' || this.current === 'cards') && performance.now() - this.openedAt < GUARD_MS) return;
      this.on.sound('press');
      onClick();
    });
    return b;
  }

  /** The Hauler's table, after the ending: every mission, to play again (four to a row). */
  showMissions(): void {
    const el = this.screens.get('missions')!;
    el.innerHTML = '<h2>PLAY AGAIN</h2><div class="grid missions"></div><div class="buttons"></div>';
    const grid = el.querySelector('.grid')!;
    MISSIONS.forEach((m, i) => {
      const b = this.button('', () => this.on.pickMission(m.id), 'tile');
      b.style.setProperty('--c', m.colour);
      b.innerHTML = `<div class="face">${i + 1}</div><b>${m.boss}</b><span>${CHAPTERS[m.id].level.name}</span>`;
      grid.append(b);
    });
    el.querySelector('.buttons')!.append(this.button('BACK', () => this.on.resume()));
    this.show('missions');
  }

  /** In a bout: PAUSED can go home from it (and RESTART's only the fight's). */
  setBout(on: boolean): void {
    const el = this.screens.get('pause')!;
    el.querySelector<HTMLElement>('[data-leave]')!.hidden = !on;
    el.querySelector<HTMLElement>('[data-restart]')!.textContent = on ? 'START AGAIN' : 'RESTART CHAPTER';
  }

  /** Where BACK goes from the card table's page that's up. */
  private pageBack: (() => void) | null = null;
  /** One of the card table's pages (src/cardPages.ts fills it in, and says which button's lit first). */
  showPage(fill: (el: HTMLElement, button: (label: string, onClick: () => void, cls?: string) => HTMLButtonElement) => HTMLElement | null, back: () => void): void {
    const el = this.screens.get('cards')!;
    el.innerHTML = '';
    this.pageBack = back;
    const first = fill(el, (label, onClick, cls) => this.button(label, onClick, cls));
    this.show('cards');
    el.scrollTop = 0;
    (first ?? el.querySelector<HTMLElement>('button:not([disabled])'))?.focus({ preventScroll: true });
  }

  /** The Sketchbook: SURVIVAL, and every boss you've beaten, as it was or EX. After a fight, how it went. */
  showBook(p: BookPage): void {
    const el = this.screens.get('sketchbook')!, r = p.result, star = '<em title="without a scratch">★</em>';
    el.innerHTML = `<h2>${r ? r.title : 'THE SKETCHBOOK'}</h2><div class="sub">${r ? [...(r.record ? ['<b>A NEW BEST</b>'] : []), ...r.lines].join(' · ') : 'EVERYBODY, AGAIN'}</div><div class="buttons top"></div><div class="grid book"></div><div class="buttons end"></div>`;
    const top = el.querySelector('.top')!;
    const again = p.again ? this.button('AGAIN', () => this.on.again(), 'big') : null;
    if (again) top.append(again);
    const s = this.button('SURVIVAL', () => this.on.survival(), 'big');
    s.dataset.sub = p.survival ? `BEST: ROUND ${p.survival.round} · ${p.survival.time}` : 'ONE LIFE · HOW FAR CAN YOU GET?';
    top.append(s);
    if (p.rush) {
      const b = this.button('BOSS RUSH', () => this.on.rush(), 'big'), q = p.rush.best;
      b.dataset.sub = q ? `BEST: ${q.medal ? `${q.medal.toUpperCase()} · ` : ''}${q.at} OF ${q.of} · ${q.time}` : `ALL ${p.rush.of}, ONE LIFE`;
      top.append(b);
    }
    const grid = el.querySelector('.grid')!;
    for (const f of p.fighters) {
      const c = document.createElement('div');
      c.className = 'fighter';
      c.style.setProperty('--c', f.colour);
      c.innerHTML = `<b>${f.name}</b>`;
      const one = (ex: boolean, best: string | null, clean: boolean) => {
        const b = this.button('', () => this.on.bout(f.id, ex), ex ? 'ex' : '');
        b.innerHTML = `<b>${ex ? 'EX' : 'FIGHT'}</b><span>${best ?? '—'}${clean ? star : ''}</span>`;
        b.setAttribute('aria-label', `${f.name}${ex ? ' EX' : ''}${best ? `, best ${best}` : ''}`);
        c.append(b);
      };
      one(false, f.best, f.clean);
      one(true, f.ex, f.exClean);
      grid.append(c);
    }
    el.querySelector('.end')!.append(this.button(p.again ? 'HOME' : 'BACK', () => this.on.closeBook()));
    this.show('sketchbook');
    (again ?? s).focus({ preventScroll: true });
    el.scrollTop = 0;
  }

  /**
   * Rivet's bench: every upgrade, what it does and costs, and a button to buy it (greyed out if it's
   * fitted, needs a tool you haven't got, or you're short). `focus`: keep the pad's place after a buy.
   */
  showBench(bolts: number, owned: readonly UpgradeId[], levels: Readonly<Levels>, tools: readonly ToolId[], suits: { owned: readonly SkinId[]; wearing: SkinId }, focus?: UpgradeId | SkinId | TrackId): void {
    const el = this.screens.get('bench')!;
    const was = el.querySelector('.shelves')?.scrollTop ?? 0;
    el.innerHTML = `<h2>RIVET'S BENCH</h2><div class="sub"><i class="nut"></i>${bolts} BOLTS</div><div class="shelves"><h3>LEVELS</h3><div class="shop tracks"></div><h3>UPGRADES</h3><div class="shop kit"></div><h3>SUITS</h3><div class="shop suits"></div></div><div class="buttons"></div>`;
    const shop = el.querySelector('.kit')!;
    let keep: HTMLButtonElement | null = null;
    // Armour, shield, blaster: how far each has got, what it gives you now and what the next one would
    const says: Record<TrackId, (at: number) => string> = { armour: (n) => `${lifeAt(n, MAX_HP)} life`, shield: (n) => `${shellAt(n, SHELL.max)} bars of shell`, damage: (n) => `${powerAt(n).toFixed(2)}× damage` };
    for (const id of TRACK_ORDER) {
      const t = TRACKS[id], at = levels[id], state = canLevel(id, at, bolts, tools);
      const row = document.createElement('div');
      row.className = `item track ${state}`;
      row.style.setProperty('--c', t.colour);
      const pips = Array.from({ length: t.most }, (_, i) => `<i class="pip${i < at ? ' on' : ''}"></i>`).join('');
      const note = state === 'needs' ? `needs the ${TOOLS[t.needs!].name}` : state === 'owned' ? `${says[id](at)}: as far as it goes` : `${says[id](at)} <em>▸ ${says[id](at + 1)}</em>`;
      row.innerHTML = `<div><b>${t.name}<u>${pips}</u></b><span>${note}</span></div>`;
      const b = this.button('', () => this.on.level(id), 'buy');
      b.innerHTML = state === 'owned' ? 'FULL' : state === 'needs' ? '—' : `<i class="nut"></i>${levelPrice(at)}`;
      b.disabled = state === 'needs' || state === 'short';
      b.classList.toggle('done', state === 'owned');
      if (id === focus) keep = b;
      row.append(b);
      el.querySelector('.tracks')!.append(row);
    }
    for (const id of UPGRADE_ORDER) {
      const u = UPGRADES[id];
      const state = canBuy(id, bolts, owned, tools);
      const row = document.createElement('div');
      row.className = `item ${state}`;
      row.style.setProperty('--c', u.colour);
      const note = state === 'needs' ? `needs the ${TOOLS[u.needs!].name}` : u.blurb;
      row.innerHTML = `<div><b>${u.name}</b><span>${note}</span></div>`;
      const b = this.button('', () => this.on.buy(id), 'buy');
      b.innerHTML = state === 'owned' ? 'FITTED' : state === 'needs' ? '—' : `<i class="nut"></i>${u.price}`;
      // (fitted, it still takes the pad's focus, so after a buy you stay where you were; pressing it does nothing)
      b.disabled = state === 'needs' || state === 'short';
      b.classList.toggle('done', state === 'owned');
      if (id === focus) keep = b;
      row.append(b);
      shop.append(row);
    }
    // The suits: a swatch of each, what it is, and buy, wear, or worn
    const rack = el.querySelector('.suits')!;
    for (const id of SKIN_ORDER) {
      const k = SKINS[id];
      const state = skinState(id, bolts, suits.owned, suits.wearing);
      const row = document.createElement('div');
      row.className = `item suit ${state}`;
      row.style.setProperty('--c', k.main === '#1c1c24' || k.main === '#0c140e' ? k.light : k.main);
      const swatch = k.pattern
        ? `url(${(patternTexture(k.pattern.kind, k.main, k.pattern.colour).image as HTMLCanvasElement).toDataURL()}) 0 0 / 28px 28px`
        : `linear-gradient(135deg, ${k.main} 0 60%, ${k.light} 60% 100%)`;
      row.innerHTML = `<i class="swatch${k.metal ? ' metal' : ''}${k.glow ? ' glow' : ''}" style="background: ${swatch}; --trim: ${k.light}"></i><div><b>${k.name}</b><span>${state === 'locked' ? k.earn : k.blurb}</span></div>`;
      const b = this.button('', () => this.on.suit(id), 'buy');
      b.innerHTML = state === 'wearing' ? 'WEARING' : state === 'owned' ? 'WEAR' : state === 'locked' ? '—' : `<i class="nut"></i>${k.price}`;
      b.disabled = state === 'short' || state === 'locked';
      b.classList.toggle('done', state === 'wearing');
      if (id === focus) keep = b;
      row.append(b);
      rack.append(row);
    }
    el.querySelector('.buttons')!.append(this.button('BACK', () => this.on.resume(), 'big'));
    el.querySelector('.shelves')!.scrollTop = was;
    const opening = this.current !== 'bench';
    if (opening) this.show('bench');
    // Opening, it's BACK that's ready to press, not a purchase; after a buy, keep your place
    const back = [...el.querySelectorAll<HTMLButtonElement>('button')].find((x) => x.textContent === 'BACK');
    const ready = !opening && keep && !keep.disabled ? keep : back;
    ready?.focus({ preventScroll: true });
    if (ready && ready !== back) reveal(ready);
  }

  private title(): HTMLElement {
    const el = this.panel('title');
    el.innerHTML = `
      <h1><b>ULTRAGUY</b><span>3D</span></h1>
      <div class="buttons"></div>
      <div class="phone-note"><b>PHONES AND TABLETS AREN'T SUPPORTED.</b> Ultraguy 3D is made for a keyboard and mouse, or a game pad: connect a controller to play here, or come back on a computer.</div>`;
    // The first time there's no file to pick: just how hard
    const start = this.button('START', () => (start.dataset.label === 'NEW GAME' ? this.showFiles('new') : this.showLevel(1)), 'big');
    const load = this.button('LOAD GAME', () => this.showFiles('load'));
    load.dataset.load = '1';
    load.hidden = true;
    start.dataset.start = '1';
    start.dataset.label = 'START';
    const cont = this.button('CONTINUE', () => this.on.continueGame(), 'big');
    cont.dataset.continue = '1';
    cont.dataset.label = 'CONTINUE';
    cont.hidden = true;
    el.querySelector('.buttons')!.append(
      cont,
      start,
      load,
      this.button('OPTIONS', () => this.show('options')),
    );
    return el;
  }

  private pause(): HTMLElement {
    const el = this.panel('pause');
    el.innerHTML = '<h2>PAUSED</h2><div class="sub"></div><div class="buttons"></div>';
    const restart = this.button('RESTART CHAPTER', () => this.on.restart()), leave = this.button('LEAVE THE PAGE', () => this.on.leave());
    restart.dataset.restart = leave.dataset.leave = '1';
    leave.hidden = true;
    const photo = this.button('PHOTO MODE', () => this.on.photo());
    photo.dataset.photo = '1';
    el.querySelector('.buttons')!.append(
      this.button('RESUME', () => this.on.resume(), 'big'),
      photo,
      this.button('OPTIONS', () => this.show('options')),
      restart,
      leave,
      this.button('TITLE SCREEN', () => this.on.quit()),
    );
    return el;
  }

  /** A row that steps through a few choices, one a press. */
  private choice<T>(label: string, all: readonly T[], get: () => T, set: (v: T) => void, say: (v: T) => string, off: T): HTMLElement {
    const row = document.createElement('label');
    row.className = 'row toggle';
    row.innerHTML = `<span>${label}</span><input type="checkbox"><output></output>`;
    const input = row.querySelector('input')!, out = row.querySelector('output')!;
    const sync = () => {
      out.textContent = say(get());
      input.checked = get() !== off;
    };
    sync();
    this.syncs.push(sync);
    input.addEventListener('change', () => {
      set(all[(all.indexOf(get()) + 1) % all.length]);
      sync();
    });
    return row;
  }

  private options(): HTMLElement {
    const el = this.panel('options');
    el.innerHTML = '<h2>OPTIONS</h2><div class="rows"></div><div class="buttons"></div>';
    const rows = el.querySelector('.rows')!;
    const s = this.settings;
    const changed = () => this.on.settingsChanged(s);

    const heading = (text: string) => {
      const h = document.createElement('h3');
      h.textContent = text;
      rows.append(h);
    };
    heading('SOUND AND LOOK');
    const slider = (key: keyof typeof RANGES) => {
      const [lo, hi, step] = RANGES[key];
      const row = document.createElement('label');
      row.className = `row${key === 'mouseSpeed' ? ' desktop-only' : key === 'padSpeed' ? ' pad-only' : ''}`;
      row.innerHTML = `<span>${LABELS[key]}</span><input type="range" min="${lo}" max="${hi}" step="${step}"><output></output>`;
      const input = row.querySelector('input')!;
      const out = row.querySelector('output')!;
      const fill = () => input.style.setProperty('--k', String((Number(input.value) - lo) / (hi - lo)));
      input.value = String(s[key]);
      fill();
      out.textContent = String(s[key]);
      input.addEventListener('input', () => {
        s[key] = Number(input.value);
        out.textContent = input.value;
        fill();
        changed();
      });
      rows.append(row);
    };
    for (const key of ['music', 'sfx', 'mouseSpeed', 'padSpeed', 'fov'] as const) slider(key);

    /** `flip`: the row reads the other way round (FIRST PERSON VIEW is on when thirdPerson is off). */
    const toggle = (key: ToggleKey, label: string, cls = '', flip = false) => {
      const row = document.createElement('label');
      row.className = `row toggle ${cls}`;
      row.innerHTML = `<span>${label}</span><input type="checkbox"><output></output>`;
      const input = row.querySelector('input')!;
      const out = row.querySelector('output')!;
      const on = () => s[key] !== flip;
      const sync = () => (out.textContent = on() ? 'ON' : 'OFF');
      input.checked = on();
      sync();
      this.syncs.push(() => {
        input.checked = on();
        sync();
      });
      input.addEventListener('change', () => {
        s[key] = input.checked !== flip;
        sync();
        changed();
      });
      rows.append(row);
    };
    heading('PLAY');
    rows.append(this.choice('DIFFICULTY', DIFFICULTIES, () => this.on.difficulty(), (d) => this.on.setDifficulty(d), (d) => RULES[d].name, 'normal'));
    toggle('thirdPerson', 'FIRST PERSON VIEW', '', true);
    toggle('leftShoulder', 'LEFT SHOULDER');
    toggle('invertY', 'INVERT LOOK');
    toggle('aimAssist', 'AIM ASSIST', 'assist-only');
    toggle('damageNumbers', 'DAMAGE NUMBERS');
    toggle('vibration', 'VIBRATION', 'pad-only');
    heading('COMFORT');
    slider('shake');
    toggle('calm', 'REDUCE FLASHING');
    rows.append(this.choice('COLOUR HELP', COLOUR_HELP, () => s.colours, (c) => { s.colours = c; changed(); }, (c) => COLOUR_NAMES[c], 'off'));
    heading('PICTURE');
    toggle('bloom', 'BLOOM');
    toggle('outlines', 'OUTLINES');
    toggle('speedLines', 'SPEED LINES');
    toggle('autoRes', 'AUTO RESOLUTION');
    // The frame-rate cap: each press steps to the next (60, 30, off)
    rows.append(this.choice('FRAME RATE CAP', FRAME_CAPS, () => s.frameCap, (c) => { s.frameCap = c; changed(); }, (c) => (c ? `${c} FPS` : 'OFF'), 0));

    // Erasing the save takes two presses.
    const erase = this.button('ERASE THIS FILE', () => {
      if (erase.dataset.armed) {
        this.on.eraseSave();
        erase.textContent = 'FILE ERASED';
        delete erase.dataset.armed;
      } else {
        erase.dataset.armed = '1';
        erase.textContent = 'PRESS AGAIN TO ERASE';
      }
    }, 'danger');
    el.querySelector('.buttons')!.append(
      this.button('CONTROLS', () => this.show('controls')),
      this.button('BACK', () => {
        erase.textContent = 'ERASE THIS FILE';
        delete erase.dataset.armed;
        this.show(this.before);
      }, 'big'),
      erase,
    );
    return el;
  }

  // --- CONTROLS: the keyboard's bindings (click a key, press the new one), and what the pad does ---

  /** The slot waiting for a key (or a pad button), if any. */
  private listening: { device: 'key' | 'pad'; action: string; slot: number; button: HTMLButtonElement } | null = null;
  private readonly keyButtons: { device: 'key' | 'pad'; action: string; slot: number; button: HTMLButtonElement }[] = [];
  private status!: HTMLElement;
  private padStatus!: HTMLElement;
  private padKind: PadKind = 'xbox';

  /** Waiting for a pad button: the pad's presses go to padButton, not to moving round the menu. */
  get listeningPad(): boolean {
    return this.listening?.device === 'pad';
  }

  /** Name the pad's buttons as printed on this kind of pad (PlayStation: ✕ ○ □ △, L1, R2...). */
  setPadKind(kind: PadKind): void {
    if (kind === this.padKind) return;
    this.padKind = kind;
    this.setHint();
    const el = this.screens.get('controls')!;
    el.querySelector('.pad-start')!.textContent = padName('START', kind);
    el.querySelector('.pad-a')!.textContent = padName('A', kind);
    el.querySelector('.pad-b')!.textContent = padName('B', kind);
    if (this.current === 'controls') this.redrawKeys();
  }

  private listFor(device: 'key' | 'pad'): Record<string, string[]> {
    return device === 'key' ? this.settings.keys : this.settings.pad;
  }

  private redrawKeys(): void {
    for (const k of this.keyButtons) {
      if (this.listening?.button === k.button) continue;
      const list = this.listFor(k.device)[k.action];
      const code = list[k.slot];
      k.button.textContent = code ? (k.device === 'key' ? keyName(code) : padName(code, this.padKind)) : '—';
      k.button.classList.toggle('empty', !code);
      // The second slot only once there's a first
      k.button.disabled = k.slot > list.length;
    }
  }

  private stopListening(): void {
    this.listening?.button.classList.remove('listening');
    this.listening = null;
    this.on.capture(false);
    this.redrawKeys();
  }

  private listen(device: 'key' | 'pad', action: string, slot: number, button: HTMLButtonElement): void {
    if (this.listening) this.stopListening();
    this.listening = { device, action, slot, button };
    button.textContent = device === 'key' ? 'PRESS A KEY' : 'PRESS A BUTTON';
    button.classList.add('listening');
    if (device === 'key') this.status.textContent = 'Press the new key. ESC: cancel · BACKSPACE: clear';
    else this.padStatus.textContent = `Press the new button on the controller. ${padName('START', this.padKind)}: cancel · BACKSPACE: clear`;
    this.on.capture(true);
  }

  /** A pad button pressed while a pad slot waits for one. */
  padButton(b: string): void {
    const l = this.listening;
    if (!l || l.device !== 'pad') return;
    const label = PAD_ACTIONS.find((a) => a.id === l.action)!.label;
    if (padReserved(b)) this.padStatus.textContent = '';
    else {
      const from = bindPad(this.settings.pad, l.action as PadAction, l.slot, b);
      const fromLabel = from ? PAD_ACTIONS.find((a) => a.id === from)!.label : null;
      const name = padName(b, this.padKind);
      this.padStatus.textContent = fromLabel ? `${name} moved here from ${fromLabel}` : `${label}: ${name}`;
      this.on.settingsChanged(this.settings);
    }
    const button = l.button;
    this.stopListening();
    button.focus({ preventScroll: true });
  }

  /** A key pressed while a binding is waiting for one. Returns true if it was used. */
  private captureKey(e: KeyboardEvent): boolean {
    const l = this.listening;
    if (!l) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (l.device === 'pad') {
      // Waiting for a pad button: the keyboard can only cancel or clear
      if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'Delete') {
        if (e.code !== 'Escape') {
          unbind(this.settings.pad, l.action as PadAction, l.slot);
          this.on.settingsChanged(this.settings);
          this.padStatus.textContent = 'Button cleared';
        } else this.padStatus.textContent = '';
        const button = l.button;
        this.stopListening();
        button.focus({ preventScroll: true });
      }
      return true;
    }
    const keys = this.settings.keys;
    const action = l.action as Action;
    const label = ACTIONS.find((a) => a.id === action)!.label;
    if (e.code === 'Escape') this.status.textContent = '';
    else if (e.code === 'Backspace' || e.code === 'Delete') {
      unbind(keys, action, l.slot);
      this.status.textContent = `${label}: key cleared`;
    } else if (reserved(e.code)) {
      this.status.textContent = `${keyName(e.code)} is kept for ${e.code === 'Escape' ? 'pause' : 'picking weapons'}. Try another key.`;
      return true; // still listening
    } else {
      const from = bind(keys, action, l.slot, e.code);
      const fromLabel = from ? ACTIONS.find((a) => a.id === from)!.label : null;
      this.status.textContent = fromLabel ? `${keyName(e.code)} moved here from ${fromLabel}` : `${label}: ${keyName(e.code)}`;
    }
    this.on.settingsChanged(this.settings);
    // Let go of the focus ring after the key's own keyup
    const button = l.button;
    this.stopListening();
    button.focus({ preventScroll: true });
    return true;
  }

  private controlsScreen(): HTMLElement {
    const el = this.panel('controls');
    el.innerHTML = `
      <h2>CONTROLS</h2>
      <div class="desktop-only bind-section">
        <h3>KEYBOARD</h3>
        <div class="bind-rows"></div>
        <div class="bind-status"></div>
        <div class="keys">
          <b>MOUSE</b><span>look (drag to look if the pointer won't lock)</span>
          <b>LEFT CLICK</b><span>fire; hold for automatic fire (it heats up: let it cool, or it overheats)</span>
          <b>RIGHT CLICK</b><span>the Ultra Blast (then a few seconds to come back)</span>
          <b>SIDE BUTTONS</b><span>the Edge Blade: swing; hold, then let go, to lunge</span>
          <b>MIDDLE CLICK</b><span>the Ray Line: at a glowing anchor (the crosshair turns gold)</span>
          <b>ESC</b><span>pause</span>
        </div>
      </div>
      <div class="bind-section">
        <h3>CONTROLLER</h3>
        <div class="bind-rows pad-rows"></div>
        <div class="bind-status pad-status"></div>
        <div class="keys">
          <b>LEFT / RIGHT STICK</b><span>move / look</span>
          <b class="pad-start">START</b><span>pause</span>
          <b>MENUS</b><span>D-pad or left stick to move, <span class="pad-a">A</span> to choose, <span class="pad-b">B</span> to go back</span>
        </div>
      </div>
      <div class="buttons"></div>`;
    this.status = el.querySelector('.bind-status')!;
    this.padStatus = el.querySelector('.pad-status')!;
    const addRows = (device: 'key' | 'pad', list: { id: string; label: string }[], rows: Element) => {
      for (const a of list) {
        const row = document.createElement('div');
        row.className = 'bind-row';
        row.innerHTML = `<span>${a.label}</span>`;
        for (let slot = 0; slot < MAX_KEYS; slot++) {
          const b = this.button('', () => this.listen(device, a.id, slot, b), 'key');
          this.keyButtons.push({ device, action: a.id, slot, button: b });
          row.append(b);
        }
        rows.append(row);
      }
    };
    addRows('key', ACTIONS, el.querySelector('.bind-rows')!);
    addRows('pad', PAD_ACTIONS, el.querySelector('.pad-rows')!);
    // Waiting for a key: catch it before anything else does (the game, the menus' own keys)
    addEventListener('keydown', (e) => this.captureKey(e), { capture: true });
    el.querySelector('.buttons')!.append(
      this.button('RESET TO DEFAULTS', () => {
        this.settings.keys = defaultKeys();
        this.settings.pad = defaultPad();
        this.on.settingsChanged(this.settings);
        this.status.textContent = 'Keys back to how they started.';
        this.padStatus.textContent = 'Buttons back to how they started.';
        this.redrawKeys();
      }),
      this.button('BACK', () => this.show('options'), 'big'),
    );
    return el;
  }
}
