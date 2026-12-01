// The title screen, the pause menu and OPTIONS: DOM screens over the game.
import { RANGES, type Settings } from './settings';

export type Screen = 'title' | 'pause' | 'options';

export interface MenuHandlers {
  start(): void;
  resume(): void;
  restart(): void;
  quit(): void;
  settingsChanged(s: Settings): void;
  eraseSave(): void;
}

const LABELS: Record<keyof typeof RANGES, string> = {
  music: 'MUSIC',
  sfx: 'EFFECTS',
  mouseSpeed: 'MOUSE SPEED',
  touchSpeed: 'TOUCH LOOK SPEED',
  fov: 'FIELD OF VIEW',
};

export class Menus {
  private readonly screens = new Map<Screen, HTMLElement>();
  private current: Screen | null = null;
  /** Where OPTIONS' BACK goes. */
  private before: Screen = 'title';

  constructor(
    private readonly root: HTMLElement,
    private readonly settings: Settings,
    private readonly on: MenuHandlers,
    stageName: string,
  ) {
    this.screens.set('title', this.title(stageName));
    this.screens.set('pause', this.pause());
    this.screens.set('options', this.options());
    for (const el of this.screens.values()) root.append(el);
  }

  get screen(): Screen | null {
    return this.current;
  }

  show(screen: Screen | null): void {
    if (screen === 'options' && this.current && this.current !== 'options') this.before = this.current;
    this.current = screen;
    for (const [name, el] of this.screens) el.classList.toggle('open', name === screen);
    this.root.classList.toggle('open', screen !== null);
    // Keyboard players: Enter picks the first button.
    if (screen) this.screens.get(screen)!.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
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

  private title(stageName: string): HTMLElement {
    const el = this.panel('title');
    el.innerHTML = `
      <h1>ULTRAGUY <span>3D</span></h1>
      <div class="sub">STAGE 1: ${stageName}</div>
      <div class="buttons"></div>
      <div class="keys desktop-only">
        <b>WASD</b><span>move</span>
        <b>MOUSE</b><span>look (drag to look if the pointer won't lock)</span>
        <b>SPACE</b><span>jump (hold for higher); again in mid-air to double jump</span>
        <b>CLICK / J</b><span>fire; hold to charge, let go to blast</span>
        <b>SHIFT / C</b><span>slide (under low gaps, past shots)</span>
        <b>Q / E</b><span>switch weapon (or 1-9, mouse wheel)</span>
        <b>TAB</b><span>hold for the weapon wheel</span>
        <b>M</b><span>sound on / off</span>
        <b>ESC</b><span>pause</span>
      </div>
      <div class="keys touch-only">
        <b>LEFT THUMB</b><span>move (the stick appears where you touch)</span>
        <b>RIGHT THUMB</b><span>drag to look</span>
        <b>FIRE</b><span>hold to charge; drag on it to aim</span>
        <b>JUMP / SLIDE / WPN</b><span>jump (again in the air), slide, switch weapon</span>
      </div>
      <div class="rotate">Turn your phone sideways for a bigger view</div>`;
    el.querySelector('.buttons')!.append(this.button('START', () => this.on.start(), 'big'), this.button('OPTIONS', () => this.show('options')));
    return el;
  }

  private pause(): HTMLElement {
    const el = this.panel('pause');
    el.innerHTML = '<h2>PAUSED</h2><div class="buttons"></div>';
    el.querySelector('.buttons')!.append(
      this.button('RESUME', () => this.on.resume(), 'big'),
      this.button('OPTIONS', () => this.show('options')),
      this.button('RESTART STAGE', () => this.on.restart()),
      this.button('QUIT TO TITLE', () => this.on.quit()),
    );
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
      row.className = `row${key === 'touchSpeed' ? ' touch-only' : key === 'mouseSpeed' ? ' desktop-only' : ''}`;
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

    const toggle = (key: 'invertY' | 'aimAssist', label: string, cls = '') => {
      const row = document.createElement('label');
      row.className = `row toggle ${cls}`;
      row.innerHTML = `<span>${label}</span><input type="checkbox"><output></output>`;
      const input = row.querySelector('input')!;
      const out = row.querySelector('output')!;
      const sync = () => (out.textContent = s[key] ? 'ON' : 'OFF');
      input.checked = s[key];
      sync();
      input.addEventListener('change', () => {
        s[key] = input.checked;
        sync();
        changed();
      });
      rows.append(row);
    };
    toggle('invertY', 'INVERT LOOK');
    toggle('aimAssist', 'AIM ASSIST', 'touch-only');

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
      this.button('BACK', () => {
        erase.textContent = 'ERASE SAVE';
        delete erase.dataset.armed;
        this.show(this.before);
      }, 'big'),
      erase,
    );
    return el;
  }
}
