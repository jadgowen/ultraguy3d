// DOM overlay: crosshair, segmented bars (life, weapon energy, boss), counters, banners,
// the weapon card and the weapon wheel, and the click-to-play card.
import { MAX_HP, SHELL } from './game/sim';
import { type Arsenal, MAX_ENERGY, WEAPONS, WHEEL, type WeaponId, energyOf } from './game/weapons';

/** A Mega Man-style bar of segments, filled from the bottom. */
class Bar {
  private readonly pips: HTMLDivElement[] = [];
  readonly el: HTMLDivElement;

  constructor(parent: HTMLElement, className: string, size: number) {
    this.el = document.createElement('div');
    this.el.className = `bar ${className}`;
    for (let i = 0; i < size; i++) {
      const p = document.createElement('div');
      p.className = 'pip';
      this.el.prepend(p);
      this.pips.push(p);
    }
    parent.append(this.el);
  }

  set(value: number): void {
    this.pips.forEach((p, i) => p.classList.toggle('on', i < value));
  }

  show(on: boolean): void {
    this.el.style.display = on ? '' : 'none';
  }

  color(fill: string): void {
    this.el.style.setProperty('--fill', fill);
  }
}

export class Hud {
  private readonly fps = document.getElementById('fps')!;
  private readonly score = document.getElementById('score')!;
  private readonly boltsEl = document.getElementById('bolts')!;
  /** Seconds the bolt counter stays up after a change. */
  private boltsFor = 0;
  private boltsShown = -1;
  private readonly banner = document.getElementById('banner')!;
  private readonly card = document.getElementById('card')!;
  private readonly hurt = document.getElementById('hurt')!;
  private readonly wheel = document.getElementById('wheel')!;
  private readonly use = document.getElementById('use')!;
  private readonly health: Bar;
  /** The Aegis Shell: sits on top of the life bar. */
  private readonly shell: Bar;
  private readonly weapon: Bar;
  private readonly boss: Bar;
  private readonly slots = new Map<WeaponId, HTMLDivElement>();
  private frames = 0;
  private fpsTime = 0;
  private bannerTimer = 0;
  private cardTimer = 0;

  constructor() {
    const bars = document.getElementById('bars')!;
    const stack = document.createElement('div');
    stack.className = 'stack';
    bars.append(stack);
    this.shell = new Bar(stack, 'shell', SHELL.max);
    this.health = new Bar(stack, 'life', MAX_HP);
    this.shell.show(false);
    this.weapon = new Bar(bars, 'weapon', MAX_ENERGY);
    this.boss = new Bar(bars, 'boss', MAX_HP);
    this.weapon.show(false);
    this.boss.show(false);
    this.buildWheel();
  }

  private buildWheel(): void {
    const all: WeaponId[] = ['buster', ...WHEEL];
    all.forEach((id, i) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      if (id === 'buster') slot.classList.add('centre');
      else {
        // Clockwise from the top
        const a = ((i - 1) / WHEEL.length) * Math.PI * 2;
        slot.style.left = `calc(50% + ${Math.sin(a) * 150}px)`;
        slot.style.top = `calc(50% - ${Math.cos(a) * 150}px)`;
      }
      slot.style.setProperty('--main', WEAPONS[id].main);
      slot.style.setProperty('--light', WEAPONS[id].light);
      slot.innerHTML = `<div class="gem"></div><div class="name"></div><div class="energy"><div></div></div>`;
      this.wheel.append(slot);
      this.slots.set(id, slot);
    });
  }

  setHealth(hp: number): void {
    this.health.set(hp);
  }

  /** null: no Aegis Shell (yet). */
  setShell(value: number | null): void {
    this.shell.show(value !== null);
    if (value !== null) this.shell.set(value);
  }

  setWeapon(a: Arsenal): void {
    const id = a.equipped;
    this.weapon.show(id !== 'buster');
    this.weapon.color(WEAPONS[id].light);
    this.weapon.set(energyOf(a));
  }

  /** null hides the boss bar. */
  setBoss(value: number | null): void {
    this.boss.show(value !== null);
    if (value !== null) this.boss.set(value);
  }

  /**
   * Bolts, for Rivet's bench: `n` of them; `always` keeps the count up (aboard the Hauler), otherwise it
   * shows for a few seconds when it changes. `dt` counts that down. null hides it (not the story).
   */
  setBolts(n: number | null, always: boolean, dt: number): void {
    if (n === null) {
      this.boltsEl.classList.remove('on');
      this.boltsShown = -1;
      return;
    }
    if (n !== this.boltsShown) {
      if (this.boltsShown >= 0 && n > this.boltsShown) this.boltsFor = 3;
      this.boltsShown = n;
      this.boltsEl.innerHTML = `<i class="nut"></i>${n} BOLTS`;
    }
    this.boltsFor = Math.max(0, this.boltsFor - dt);
    this.boltsEl.classList.toggle('on', always || this.boltsFor > 0);
    this.boltsEl.classList.toggle('pop', this.boltsFor > 2.6);
  }

  /** The counter's corner, for something else (the convoy's health). */
  setScore(text: string): void {
    this.score.textContent = text;
  }

  setEnemies(left: number, total: number): void {
    this.score.textContent = total ? `ENEMIES ${left}/${total}` : '';
  }

  /** Opens the wheel with `pick` highlighted (or closes it with null). */
  showWheel(a: Arsenal | null, pick: WeaponId | null): void {
    this.wheel.classList.toggle('open', a !== null);
    if (!a) return;
    for (const [id, slot] of this.slots) {
      const owned = a.owned.includes(id);
      slot.classList.toggle('locked', !owned);
      slot.classList.toggle('picked', id === pick);
      slot.classList.toggle('equipped', id === a.equipped);
      slot.querySelector<HTMLDivElement>('.name')!.textContent = owned ? WEAPONS[id].name : '???';
      slot.querySelector<HTMLDivElement>('.energy > div')!.style.width = `${(energyOf(a, id) / MAX_ENERGY) * 100}%`;
    }
  }

  /** What the use button would do ("E  TALK TO RIVET"), or nothing. */
  setUse(key: string, label: string | null): void {
    const text = label ? `<b>${key}</b>${label}` : '';
    if (this.use.innerHTML !== text) this.use.innerHTML = text;
    this.use.classList.toggle('show', !!label);
  }

  flashHurt(): void {
    this.hurt.classList.remove('go');
    void this.hurt.offsetWidth; // restart the animation
    this.hurt.classList.add('go');
  }

  say(text: string, seconds = 1.6): void {
    this.banner.textContent = text;
    this.banner.classList.add('show');
    this.bannerTimer = seconds;
  }

  /** The smaller card low on the screen: weapon names, tips. */
  note(title: string, sub = '', seconds = 1.4, color = '#ffd23f'): void {
    this.card.innerHTML = '<b></b><span></span>';
    this.card.querySelector('b')!.textContent = title;
    this.card.querySelector('span')!.textContent = sub;
    this.card.style.setProperty('--accent', color);
    this.card.classList.add('show');
    this.cardTimer = seconds;
  }

  /** Call once per rendered frame with real elapsed time. */
  tick(dt: number): void {
    this.frames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps.textContent = `${Math.round(this.frames / this.fpsTime)} FPS`;
      this.frames = 0;
      this.fpsTime = 0;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner.classList.remove('show');
    }
    if (this.cardTimer > 0) {
      this.cardTimer -= dt;
      if (this.cardTimer <= 0) this.card.classList.remove('show');
    }
  }
}
