// The title screen, the stage select, the pause menu and OPTIONS: DOM screens over the game.
import { COMING, STAGES } from './levels';
import { ACTIONS, type Action, MAX_KEYS, bind, defaultKeys, keyName, reserved, unbind } from './keys';
import { RANGES, type Settings, type ToggleKey } from './settings';

export type Screen = 'title' | 'select' | 'pause' | 'options' | 'controls';

export interface MenuHandlers {
  /** Title START: a new game (the story from the beginning). */
  start(): void;
  /** Title CONTINUE: back to where the story's up to. */
  continueGame(): void;
  /** Title PROTOTYPE STAGES: the stage select (the first rounds' Volt and Tide stages). */
  prototypes(): void;
  /** A stage picked on the stage select. */
  pickStage(id: string): void;
  resume(): void;
  restart(): void;
  /** Pause menu: back to the stage select (prototype stages) or the title (the story). */
  quitToSelect(): void;
  /** Stage select BACK: to the title. */
  quit(): void;
  settingsChanged(s: Settings): void;
  eraseSave(): void;
  /** CONTROLS is waiting for a key to bind (the game should ignore key presses meanwhile). */
  capture(on: boolean): void;
}

const LABELS: Record<keyof typeof RANGES, string> = {
  music: 'MUSIC',
  sfx: 'EFFECTS',
  mouseSpeed: 'MOUSE SPEED',
  touchSpeed: 'TOUCH LOOK SPEED',
  padSpeed: 'CONTROLLER LOOK SPEED',
  fov: 'FIELD OF VIEW',
};

export class Menus {
  private readonly screens = new Map<Screen, HTMLElement>();
  private current: Screen | null = null;
  /** Where OPTIONS' BACK goes. */
  private before: Screen = 'title';
  /** Brings OPTIONS' controls up to date (settings can change in play, e.g. V for the view). */
  private readonly syncs: (() => void)[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly settings: Settings,
    private readonly on: MenuHandlers,
    stageName: string,
  ) {
    this.screens.set('title', this.title(stageName));
    this.screens.set('select', this.panel('select'));
    this.screens.set('pause', this.pause());
    this.screens.set('options', this.options());
    this.screens.set('controls', this.controlsScreen());
    for (const el of this.screens.values()) root.append(el);
  }

  // --- Game pad: move between controls, choose, go back ---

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
    if ((dir === 'left' || dir === 'right') && this.current !== 'select') return;
    // Up/left go back a control, down/right forward (on the stage select, from stage to stage)
    const step = dir === 'up' || dir === 'left' ? -1 : 1;
    const next = at < 0 ? 0 : at + step;
    list[(next + list.length) % list.length].focus({ preventScroll: true });
  }

  /** A: press the focused control (or the first one, if nothing is focused yet). */
  activate(): void {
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
    } else if (this.current === 'select') this.on.quit();
    else if (this.current === 'pause') this.on.resume();
  }

  /** While models load, START waits (and says so). */
  setLoading(on: boolean): void {
    for (const b of this.screens.get('title')!.querySelectorAll<HTMLButtonElement>('button[data-label]')) {
      b.disabled = on;
      b.textContent = on ? 'LOADING...' : b.dataset.label!;
    }
  }

  /** The title's CONTINUE shows once there's a story to continue (START becomes NEW GAME). */
  setContinue(on: boolean): void {
    const el = this.screens.get('title')!;
    el.querySelector<HTMLElement>('[data-continue]')!.hidden = !on;
    const start = el.querySelector<HTMLButtonElement>('[data-start]')!;
    start.dataset.label = on ? 'NEW GAME' : 'START';
    if (!start.disabled) start.textContent = start.dataset.label;
    start.classList.toggle('big', !on);
  }

  /** In the story the pause menu's way out goes to the title; in a prototype stage, the stage select. */
  setStory(on: boolean): void {
    const b = this.screens.get('pause')!.querySelector<HTMLButtonElement>('[data-quit]')!;
    b.textContent = on ? 'TITLE SCREEN' : 'STAGE SELECT';
    const r = this.screens.get('pause')!.querySelector<HTMLButtonElement>('[data-restart]')!;
    r.textContent = on ? 'RESTART CHAPTER' : 'RESTART STAGE';
  }

  get screen(): Screen | null {
    return this.current;
  }

  show(screen: Screen | null): void {
    if (screen === 'options' && this.current && this.current !== 'options' && this.current !== 'controls') this.before = this.current;
    if (this.listening) this.stopListening();
    if (screen === 'controls') this.redrawKeys();
    if (screen === 'options') for (const sync of this.syncs) sync();
    this.current = screen;
    for (const [name, el] of this.screens) el.classList.toggle('open', name === screen);
    this.root.classList.toggle('open', screen !== null);
    // Keyboard players: Enter picks the first button.
    if (screen) this.screens.get(screen)!.querySelector<HTMLButtonElement>('button:not([hidden])')?.focus({ preventScroll: true });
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
      onClick();
    });
    return b;
  }

  /**
   * The stage select: a 3x3 grid like the 2D game's, you in the middle. Stages you've cleared get a
   * check; bosses not in the 3D game yet say COMING SOON.
   */
  showSelect(beaten: readonly string[], weapons: number): void {
    const el = this.screens.get('select')!;
    el.innerHTML = '<h2>STAGE SELECT</h2><div class="grid"></div><div class="buttons"></div>';
    const grid = el.querySelector('.grid')!;
    const tiles: HTMLElement[] = Array.from({ length: 9 }, () => document.createElement('div'));
    for (const st of STAGES) {
      const done = beaten.includes(st.boss);
      const b = this.button('', () => this.on.pickStage(st.id), 'tile');
      b.style.setProperty('--c', st.colour);
      b.innerHTML = `<div class="face">${st.bossName[0]}</div><b>${st.bossName}</b><span>${st.level.name}</span>${done ? '<i>CLEAR</i>' : ''}`;
      tiles[st.slot] = b;
    }
    for (const c of COMING) {
      const t = document.createElement('div');
      t.className = 'tile locked';
      t.style.setProperty('--c', c.colour);
      t.innerHTML = `<div class="face">?</div><b>${c.bossName}</b><span>COMING SOON</span>`;
      tiles[c.slot] = t;
    }
    const me = document.createElement('div');
    me.className = 'tile me';
    me.innerHTML = `<div class="face">U</div><b>ULTRAGUY</b><span>${weapons} BOSS WEAPON${weapons === 1 ? '' : 'S'}</span>`;
    tiles[4] = me;
    grid.append(...tiles);
    el.querySelector('.buttons')!.append(this.button('BACK', () => this.on.quit()));
    this.show('select');
  }

  private title(stageName: string): HTMLElement {
    const el = this.panel('title');
    el.innerHTML = `
      <h1>ULTRAGUY <span>3D</span></h1>
      <div class="sub">${stageName}</div>
      <div class="buttons"></div>
      <div class="rotate">Turn your phone sideways for a bigger view</div>`;
    const start = this.button('START', () => this.on.start(), 'big');
    start.dataset.start = '1';
    start.dataset.label = 'START';
    const cont = this.button('CONTINUE', () => this.on.continueGame(), 'big');
    cont.dataset.continue = '1';
    cont.dataset.label = 'CONTINUE';
    cont.hidden = true;
    el.querySelector('.buttons')!.append(
      cont,
      start,
      this.button('PROTOTYPE STAGES', () => this.on.prototypes()),
      this.button('OPTIONS', () => this.show('options')),
    );
    return el;
  }

  private pause(): HTMLElement {
    const el = this.panel('pause');
    el.innerHTML = '<h2>PAUSED</h2><div class="buttons"></div>';
    el.querySelector('.buttons')!.append(
      this.button('RESUME', () => this.on.resume(), 'big'),
      this.button('OPTIONS', () => this.show('options')),
      this.button('RESTART STAGE', () => this.on.restart()),
      this.button('STAGE SELECT', () => this.on.quitToSelect()),
    );
    const [, , restart, quit] = el.querySelectorAll('button');
    restart.dataset.restart = '1';
    quit.dataset.quit = '1';
    return el;
  }

  private options(): HTMLElement {
    const el = this.panel('options');
    el.innerHTML = '<h2>OPTIONS</h2><div class="rows"></div><div class="buttons"></div>';
    const rows = el.querySelector('.rows')!;
    const s = this.settings;
    const changed = () => this.on.settingsChanged(s);

    for (const key of Object.keys(RANGES) as (keyof typeof RANGES)[]) {
      const [lo, hi, step] = RANGES[key];
      const row = document.createElement('label');
      row.className = `row${key === 'touchSpeed' ? ' touch-only' : key === 'mouseSpeed' ? ' desktop-only' : key === 'padSpeed' ? ' pad-only' : ''}`;
      row.innerHTML = `<span>${LABELS[key]}</span><input type="range" min="${lo}" max="${hi}" step="${step}"><output></output>`;
      const input = row.querySelector('input')!;
      const out = row.querySelector('output')!;
      input.value = String(s[key]);
      out.textContent = String(s[key]);
      input.addEventListener('input', () => {
        s[key] = Number(input.value);
        out.textContent = input.value;
        changed();
      });
      rows.append(row);
    }

    const toggle = (key: ToggleKey, label: string, cls = '') => {
      const row = document.createElement('label');
      row.className = `row toggle ${cls}`;
      row.innerHTML = `<span>${label}</span><input type="checkbox"><output></output>`;
      const input = row.querySelector('input')!;
      const out = row.querySelector('output')!;
      const sync = () => (out.textContent = s[key] ? 'ON' : 'OFF');
      input.checked = s[key];
      sync();
      this.syncs.push(() => {
        input.checked = s[key];
        sync();
      });
      input.addEventListener('change', () => {
        s[key] = input.checked;
        sync();
        changed();
      });
      rows.append(row);
    };
    toggle('thirdPerson', 'THIRD PERSON VIEW');
    toggle('leftShoulder', 'LEFT SHOULDER');
    toggle('invertY', 'INVERT LOOK');
    toggle('aimAssist', 'AIM ASSIST', 'assist-only');

    // Erasing the save takes two presses.
    const erase = this.button('ERASE SAVE', () => {
      if (erase.dataset.armed) {
        this.on.eraseSave();
        erase.textContent = 'SAVE ERASED';
        delete erase.dataset.armed;
      } else {
        erase.dataset.armed = '1';
        erase.textContent = 'PRESS AGAIN TO ERASE';
      }
    }, 'danger');
    el.querySelector('.buttons')!.append(
      this.button('CONTROLS', () => this.show('controls')),
      this.button('BACK', () => {
        erase.textContent = 'ERASE SAVE';
        delete erase.dataset.armed;
        this.show(this.before);
      }, 'big'),
      erase,
    );
    return el;
  }

  // --- CONTROLS: the keyboard's bindings (click a key, press the new one), and what the pad and touch do ---

  /** The key button waiting for a press, if any. */
  private listening: { action: Action; slot: number; button: HTMLButtonElement } | null = null;
  private readonly keyButtons: { action: Action; slot: number; button: HTMLButtonElement }[] = [];
  private status!: HTMLElement;

  private redrawKeys(): void {
    const keys = this.settings.keys;
    for (const k of this.keyButtons) {
      const code = keys[k.action][k.slot];
      k.button.textContent = code ? keyName(code) : '—';
      k.button.classList.toggle('empty', !code);
      // The second slot only once there's a first
      k.button.disabled = k.slot > keys[k.action].length;
    }
  }

  private stopListening(): void {
    this.listening?.button.classList.remove('listening');
    this.listening = null;
    this.on.capture(false);
    this.redrawKeys();
  }

  private listen(action: Action, slot: number, button: HTMLButtonElement): void {
    if (this.listening) this.stopListening();
    this.listening = { action, slot, button };
    button.textContent = 'PRESS A KEY';
    button.classList.add('listening');
    this.status.textContent = 'Press the new key. ESC: cancel · BACKSPACE: clear';
    this.on.capture(true);
  }

  /** A key pressed while a binding is waiting for one. Returns true if it was used. */
  private captureKey(e: KeyboardEvent): boolean {
    const l = this.listening;
    if (!l) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    const keys = this.settings.keys;
    const label = ACTIONS.find((a) => a.id === l.action)!.label;
    if (e.code === 'Escape') this.status.textContent = '';
    else if (e.code === 'Backspace' || e.code === 'Delete') {
      unbind(keys, l.action, l.slot);
      this.status.textContent = `${label}: key cleared`;
    } else if (reserved(e.code)) {
      this.status.textContent = `${keyName(e.code)} is kept for ${e.code === 'Escape' ? 'pause' : 'picking weapons'}. Try another key.`;
      return true; // still listening
    } else {
      const from = bind(keys, l.action, l.slot, e.code);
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
          <b>LEFT CLICK</b><span>fire; hold to charge, let go to blast</span>
          <b>RIGHT CLICK</b><span>the Edge Blade: swing; hold, then let go, to lunge</span>
          <b>MIDDLE CLICK</b><span>the Ray Line: at a glowing anchor (the crosshair turns gold)</span>
          <b>WHEEL / 1-9</b><span>switch weapon</span>
          <b>ESC</b><span>pause</span>
        </div>
      </div>
      <div class="bind-section">
        <h3>CONTROLLER</h3>
        <div class="keys">
          <b>LEFT / RIGHT STICK</b><span>move / look</span>
          <b>A</b><span>jump (again in the air to double jump)</span>
          <b>RT or X</b><span>fire; hold to charge</span>
          <b>B or L3</b><span>slide</span>
          <b>Y</b><span>talk, use</span>
          <b>RB</b><span>the Edge Blade, once you have it (hold to lunge); next weapon before then</span>
          <b>LB</b><span>the Ray Line, once you have it; previous weapon before then</span>
          <b>LT (HOLD)</b><span>weapon wheel: point with the right stick</span>
          <b>BACK / R3</b><span>first / third person; swap shoulder</span>
          <b>START</b><span>pause</span>
        </div>
      </div>
      <div class="touch-only bind-section">
        <h3>TOUCH</h3>
        <div class="keys">
          <b>LEFT THUMB</b><span>move (the stick appears where you touch)</span>
          <b>RIGHT THUMB</b><span>drag to look</span>
          <b>FIRE</b><span>hold to charge; drag on it to aim</span>
          <b>JUMP / SLIDE / WPN</b><span>jump (again in the air), slide, switch weapon (or talk, near someone)</span>
          <b>CUT / LINE</b><span>the Edge Blade and the Ray Line, once you have them</span>
        </div>
      </div>
      <div class="buttons"></div>`;
    const rows = el.querySelector('.bind-rows')!;
    this.status = el.querySelector('.bind-status')!;
    for (const a of ACTIONS) {
      const row = document.createElement('div');
      row.className = 'bind-row';
      row.innerHTML = `<span>${a.label}</span>`;
      for (let slot = 0; slot < MAX_KEYS; slot++) {
        const b = this.button('', () => this.listen(a.id, slot, b), 'key');
        this.keyButtons.push({ action: a.id, slot, button: b });
        row.append(b);
      }
      rows.append(row);
    }
    // Waiting for a key: catch it before anything else does (the game, the menus' own keys)
    addEventListener('keydown', (e) => this.captureKey(e), { capture: true });
    el.querySelector('.buttons')!.append(
      this.button('RESET TO DEFAULTS', () => {
        this.settings.keys = defaultKeys();
        this.on.settingsChanged(this.settings);
        this.status.textContent = 'Keys back to how they started.';
        this.redrawKeys();
      }),
      this.button('BACK', () => this.show('options'), 'big'),
    );
    return el;
  }
}
