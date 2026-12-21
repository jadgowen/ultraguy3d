// DOM overlay: crosshair, the gauges round it (life on the left, the Aegis Shell on the right), the
// boss's bar along the bottom, counters, banners, the weapon card and the weapon wheel.
import { MAX_HP, SHELL } from './game/sim';
import { WALKER } from './game/walker';
import type { AbilityId, AbilityView } from './game/abilities';
import { type Arsenal, MAX_ENERGY, WEAPONS, WHEEL, type WeaponId, energyOf } from './game/weapons';

const SVG = 'http://www.w3.org/2000/svg';
const RAD = Math.PI / 180;

/**
 * A slice of a ring as an SVG path: radii `r0` (inner) to `r1` (outer), from angle `a0` to `a1` in
 * degrees (0 to the right, 90 straight up, as on paper: the screen's y is flipped here).
 */
export function ringSlice(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const at = (r: number, a: number) => `${(cx + Math.cos(a * RAD) * r).toFixed(2)} ${(cy - Math.sin(a * RAD) * r).toFixed(2)}`;
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweepOut = a1 > a0 ? 0 : 1; // counterclockwise on paper is anticlockwise on screen too (y flipped)
  return `M ${at(r1, a0)} A ${r1} ${r1} 0 ${large} ${sweepOut} ${at(r1, a1)} L ${at(r0, a1)} A ${r0} ${r0} 0 ${large} ${1 - sweepOut} ${at(r0, a0)} Z`;
}

/**
 * What was just lost, shown a moment before it drains away (as in Dark Souls): it holds for `hold`
 * seconds after a hit, then falls at `rate` (a fraction of the whole per second) to the value.
 */
export class Ghost {
  ghost: number;
  private wait = 0;

  constructor(value = 0, private readonly hold = 0.6, private readonly rate = 0.6) {
    this.ghost = value;
    this.wait = hold;
  }

  /** `value` and `max` in the same units; returns where the ghost is. */
  update(value: number, max: number, dt: number): number {
    if (value >= this.ghost) {
      this.ghost = value;
      this.wait = this.hold;
    } else if (this.wait > 0) {
      this.wait -= dt;
    } else {
      this.ghost = Math.max(value, this.ghost - this.rate * max * dt);
    }
    return this.ghost;
  }

  /** A fresh hit starts the hold over (so a flurry stacks up before it drains). */
  hit(): void {
    this.wait = this.hold;
  }
}

/** A segmented arc of the gauge, filled from its `from` end. */
class Arc {
  private readonly segs: SVGPathElement[] = [];
  private readonly ghost: Ghost;
  private value = 0;
  readonly el: SVGGElement;

  constructor(svg: SVGSVGElement, className: string, readonly size: number, r0: number, r1: number, from: number, to: number, gap = 0.9) {
    this.el = document.createElementNS(SVG, 'g');
    this.el.setAttribute('class', `arc ${className}`);
    const step = (to - from) / size;
    const g = Math.sign(step) * gap / 2;
    for (let i = 0; i < size; i++) {
      const track = document.createElementNS(SVG, 'path');
      track.setAttribute('d', ringSlice(150, 150, r0, r1, from + step * i + g, from + step * (i + 1) - g));
      track.setAttribute('class', 'seg');
      this.el.append(track);
      this.segs.push(track);
    }
    svg.append(this.el);
    this.ghost = new Ghost(size);
  }

  /** Seconds left of each segment's flash as it fills back up (healing). */
  private readonly gained: number[] = [];

  set(value: number): void {
    if (value < this.value) this.ghost.hit();
    // Filling: the new segments flash bright, one after another
    for (let i = Math.max(0, Math.ceil(this.value)); i < Math.ceil(value); i++) this.gained[i] = 0.45 + (i - this.value) * 0.03;
    this.value = value;
  }

  tick(dt: number): void {
    const ghost = Math.ceil(this.ghost.update(this.value, this.size, dt) - 1e-6);
    this.segs.forEach((p, i) => {
      const g = (this.gained[i] = Math.max(0, (this.gained[i] ?? 0) - dt));
      p.setAttribute('class', i < this.value ? (g > 0 && g < 0.45 ? 'seg on gain' : 'seg on') : i < ghost ? 'seg lost' : 'seg');
    });
  }

  show(on: boolean): void {
    this.el.style.display = on ? '' : 'none';
  }
}

/** Each action's slot: its icon (24 x 24, stroked) and name. */
const ABILITY: Record<AbilityId, { name: string; icon: string }> = {
  blaster: { name: 'ULTRA BLASTER', icon: '<rect x="3" y="9" width="11" height="7" rx="2"/><path d="M14 10.5h4v4h-4"/><circle cx="20.5" cy="12.5" r="1.6"/>' },
  blast: { name: 'ULTRA BLAST', icon: '<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>' },
  rockets: { name: 'ROCKET PODS', icon: '<path d="M5 19l3-3"/><path d="M8 16l7-7 3-1-1 3-7 7z"/><path d="M3 13l3-1M11 21l1-3"/><circle cx="19" cy="5" r="1.3"/>' },
  stomp: { name: 'STOMP', icon: '<path d="M7 4h7v8l4 3v3H6v-3l1-1z"/><path d="M3 21h18"/><path d="M4 18.5l-1.5 1M20 18.5l1.5 1"/>' },
  blade: { name: 'EDGE BLADE', icon: '<path d="M5 19 19 5"/><path d="M4 16l4 4"/><path d="M15 5h4v4"/>' },
  line: { name: 'RAY LINE', icon: '<path d="M4 20 14 10"/><path d="M14 10c0-4 6-4 6 0s-4 4-4 2"/>' },
  dash: { name: 'CLIP DASH', icon: '<path d="M5 6l6 6-6 6"/><path d="M12 6l6 6-6 6"/>' },
};

interface AbilitySlot {
  el: HTMLDivElement;
  wait: HTMLDivElement;
  key: HTMLDivElement;
  ready: boolean;
}

/** Life: from low on the left of the reticle up round it. The shell: the same on the right. */
const LIFE_ARC = { from: 232, to: 128 };
const SHELL_ARC = { from: -40, to: 40 };
/** The walker's booster fuel: the life's mirror, on the right. */
const FUEL_ARC = { from: -52, to: 52 };
const FUEL_SEGS = 20;
/** OVERDRIVE's meter: across the top of the reticle, between the life and the shell (left to right as it fills). */
export const ULTRA_ARC = { from: 114, to: 66, segs: 16 };

/** Where a hit came from, as the player sees it: radians clockwise from straight ahead (facing `yaw`, standing at
 *  `at`; 0 ahead, π/2 to the right, ±π behind). */
export function hitAngle(yaw: number, at: { x: number; z: number }, from: { x: number; z: number }): number {
  const a = Math.atan2(-Math.sin(yaw), -Math.cos(yaw)) - Math.atan2(from.x - at.x, from.z - at.z);
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export class Hud {
  private readonly fps = document.getElementById('fps')!;
  private readonly score = document.getElementById('score')!;
  private readonly clock = document.getElementById('clock')!;
  private readonly clockTime = this.clock.querySelector('.t') as HTMLElement;
  private readonly clockSub = this.clock.querySelector('.sub') as HTMLElement;
  private readonly boltsEl = document.getElementById('bolts')!;
  private readonly portsEl = document.getElementById('ports')!;
  /** Seconds the bolt counter stays up after a change. */
  private boltsFor = 0;
  private boltsShown = -1;
  private readonly banner = document.getElementById('banner')!;
  private readonly card = document.getElementById('card')!;
  private readonly hurt = document.getElementById('hurt')!;
  private readonly hurtDir = document.getElementById('hurtdir')!;
  private readonly ready = document.getElementById('ready')!;
  private readonly beamFlash = document.getElementById('beamflash')!;
  private readonly wheel = document.getElementById('wheel')!;
  private readonly use = document.getElementById('use')!;
  private readonly gauge = document.getElementById('gauge')!;
  private readonly health: Arc;
  /** Boss weapons' energy: a thin arc inside the life gauge. */
  private readonly weapon: Arc;
  /** The Aegis Shell: on the right of the reticle. */
  private readonly shell: Arc;
  private readonly lifeText: SVGTextElement;
  private readonly shellText: SVGTextElement;
  /** Rivet's walker's booster fuel: on the right, where the shell would be. */
  private readonly fuel: Arc;
  private readonly fuelText: SVGTextElement;
  private lastFuel: number | null = -1;
  private readonly weaponText: SVGTextElement;
  /** OVERDRIVE: its meter across the top, its name over it, and how full (or its key, when it's ready). */
  private readonly ultra: Arc;
  private readonly ultraTag: SVGTextElement;
  private readonly ultraText: SVGTextElement;
  private ultraShown = '';
  /** The boss: its name over a long thin bar along the bottom. */
  private readonly bossEl = document.getElementById('boss')!;
  private readonly bossName: HTMLDivElement;
  private readonly bossFill: HTMLDivElement;
  private readonly bossLost: HTMLDivElement;
  /** Pip's lock on CULL: a label and a little meter by the boss's name. */
  private readonly pipEl: HTMLDivElement;
  private readonly pipText: HTMLSpanElement;
  private readonly pipFill: HTMLDivElement;
  private readonly bossGhost = new Ghost(0, 0.7, 0.35);
  private bossHp = 0;
  private bossMax = 1;
  /** Seconds since anything on the gauge changed (it dims when there's nothing to watch). */
  private quiet = 0;
  private lastLife = -1;
  private lastShell: number | null = -1;
  private readonly slots = new Map<WeaponId, HTMLDivElement>();
  /** The action slots, bottom right. */
  private readonly abilitiesEl = document.getElementById('abilities')!;
  private readonly abilities = new Map<AbilityId, AbilitySlot>();
  private frames = 0;
  private fpsTime = 0;
  private bannerTimer = 0;
  private readonly cards = new CardQueue();

  constructor() {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 300 300');
    // Hairlines along each gauge, inside and out, and ticks every four: an instrument's scale
    const scale = (from: number, to: number, r0: number, r1: number, every: number) => {
      const g = document.createElementNS(SVG, 'g');
      g.setAttribute('class', 'scale');
      for (const r of [r0, r1]) {
        const line = document.createElementNS(SVG, 'path');
        line.setAttribute('d', ringSlice(150, 150, r, r + 0.8, from, to));
        g.append(line);
      }
      const n = Math.round(Math.abs(to - from) / every);
      for (let i = 0; i <= n; i++) {
        const a = from + ((to - from) * i) / n;
        const tick = document.createElementNS(SVG, 'path');
        const long = i === 0 || i === n;
        tick.setAttribute('d', ringSlice(150, 150, r1 + 2, r1 + (long ? 9 : 5), a - 0.35, a + 0.35));
        g.append(tick);
      }
      svg.append(g);
    };
    const lifeStep = (LIFE_ARC.to - LIFE_ARC.from) / MAX_HP;
    scale(LIFE_ARC.from, LIFE_ARC.to, 83, 107, Math.abs(lifeStep) * 4);
    scale(SHELL_ARC.from, SHELL_ARC.to, 95, 107, Math.abs(SHELL_ARC.to - SHELL_ARC.from) / SHELL.max);
    this.health = new Arc(svg, 'life', MAX_HP, 96, 106, LIFE_ARC.from, LIFE_ARC.to);
    this.weapon = new Arc(svg, 'weapon', MAX_ENERGY, 86, 91, LIFE_ARC.from, LIFE_ARC.to, 0.7);
    this.shell = new Arc(svg, 'shell', SHELL.max, 96, 106, SHELL_ARC.from, SHELL_ARC.to, 1.6);
    this.fuel = new Arc(svg, 'fuel', FUEL_SEGS, 96, 106, FUEL_ARC.from, FUEL_ARC.to, 1.2);
    this.ultra = new Arc(svg, 'ultra', ULTRA_ARC.segs, 97, 105, ULTRA_ARC.from, ULTRA_ARC.to, 1.2);
    /** Text by the end of an arc (at angle `a`), `dy` below it. */
    const label = (cls: string, a: number, r: number, dy: number, anchor: string, text = '') => {
      const t = document.createElementNS(SVG, 'text');
      t.setAttribute('class', cls);
      t.setAttribute('x', (150 + Math.cos(a * RAD) * r).toFixed(1));
      t.setAttribute('y', (150 - Math.sin(a * RAD) * r + dy).toFixed(1));
      t.setAttribute('text-anchor', anchor);
      t.textContent = text;
      svg.append(t);
      return t;
    };
    this.lifeText = label('read life', LIFE_ARC.from, 102, 16, 'middle');
    label('tag life', LIFE_ARC.from, 102, 26, 'middle', 'LIFE');
    this.weaponText = label('tag weapon', LIFE_ARC.to, 100, -12, 'middle');
    this.shellText = label('read shell', SHELL_ARC.from, 102, 16, 'middle');
    label('tag shell', SHELL_ARC.from, 102, 26, 'middle', 'AEGIS');
    this.fuelText = label('read fuel', FUEL_ARC.from, 102, 16, 'middle');
    // Over the middle of its arc, one line each: its name, then how full (READY and the key, when it's full)
    this.ultraTag = label('tag ultra', 90, 102, -20, 'middle', 'OVERDRIVE');
    this.ultraText = label('read ultra', 90, 102, -8, 'middle');
    label('tag fuel', FUEL_ARC.from, 102, 26, 'middle', 'BOOST');
    this.gauge.append(svg);
    this.fuel.show(false);
    this.shell.show(false);
    this.gauge.classList.add('no-shell');
    this.weapon.show(false);
    this.setUltra(false, 0, null, '');

    this.bossEl.innerHTML = '<div class="name"></div><div class="pip"><span>PIP</span><div class="meter"><div></div></div></div><div class="track"><div class="lost"></div><div class="fill"></div></div>';
    this.pipEl = this.bossEl.querySelector('.pip')!;
    this.pipText = this.pipEl.querySelector('span')!;
    this.pipFill = this.pipEl.querySelector('.meter div')!;
    this.bossName = this.bossEl.querySelector('.name')!;
    this.bossFill = this.bossEl.querySelector('.fill')!;
    this.bossLost = this.bossEl.querySelector('.lost')!;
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
    const v = Math.max(0, Math.min(MAX_HP, hp));
    if (v !== this.lastLife) {
      // The readout jumps: red down on a hit, bright up on a heal
      const cls = v < this.lastLife ? 'hurt' : 'heal';
      this.lifeText.classList.remove('hurt', 'heal');
      void this.lifeText.getBoundingClientRect();
      if (this.lastLife >= 0) this.lifeText.classList.add(cls);
      this.lastLife = v;
      this.quiet = 0;
      this.health.set(v);
      this.lifeText.textContent = String(Math.ceil(v)).padStart(2, '0');
      this.gauge.classList.toggle('low', v <= MAX_HP / 4);
    }
  }

  /** null: no Aegis Shell (yet). */
  /** Rivet's walker's booster fuel, opposite the life (null: not in it). */
  setFuel(value: number | null): void {
    if (value === this.lastFuel) return;
    this.lastFuel = value;
    this.fuel.show(value !== null);
    this.gauge.classList.toggle('fuel', value !== null);
    if (value === null) return;
    this.quiet = 0;
    const n = (value / WALKER.boost.fuel) * FUEL_SEGS;
    this.fuel.set(n);
    this.fuelText.textContent = `${Math.round((value / WALKER.boost.fuel) * 100)}%`;
    this.gauge.classList.toggle('fuel-low', value < WALKER.dash.cost);
  }

  /** OVERDRIVE: shown or not, its meter (0..1), whether it's on (and how much of it's left, 0..1), its key. */
  setUltra(show: boolean, charge: number, on: number | null, key: string): void {
    const ready = on === null && charge >= 1;
    const k = on !== null ? on : Math.min(1, charge);
    const state = show ? `${on !== null ? 'on' : ready ? 'ready' : 'fill'}|${Math.ceil(k * ULTRA_ARC.segs)}|${Math.floor(k * 100)}|${key}` : '';
    if (state === this.ultraShown) return;
    this.ultraShown = state;
    this.gauge.classList.toggle('ultra', show);
    this.gauge.classList.toggle('ultra-ready', show && ready);
    this.gauge.classList.toggle('ultra-on', show && on !== null);
    this.ultra.show(show);
    if (!show) return;
    this.ultra.set(k * ULTRA_ARC.segs);
    this.ultraTag.textContent = on !== null ? 'OVERDRIVE!' : 'OVERDRIVE';
    this.ultraText.textContent = on !== null ? '' : ready ? (key ? `READY · ${key.toUpperCase()}` : 'READY') : `${Math.floor(charge * 100)}%`;
    if (ready) this.quiet = 0;
  }

  setShell(value: number | null): void {
    if (value === this.lastShell) return;
    this.lastShell = value;
    this.quiet = 0;
    this.shell.show(value !== null);
    this.gauge.classList.toggle('no-shell', value === null);
    if (value !== null) {
      this.shell.set(value);
      this.shellText.textContent = `${Math.round((value / SHELL.max) * 100)}%`;
    }
  }

  setWeapon(a: Arsenal): void {
    const id = a.equipped;
    const on = id !== 'buster';
    this.weapon.show(on);
    this.gauge.style.setProperty('--weapon', WEAPONS[id].light);
    this.weaponText.textContent = on ? WEAPONS[id].name.toUpperCase() : '';
    if (on) this.weapon.set(energyOf(a));
  }

  /**
   * The action slots (Overwatch-style): each one's icon and key; a dark sweep that clears as it comes
   * back, with the seconds left; a pop when it's ready; a meter under it while something charges.
   */
  setAbilities(views: readonly AbilityView[], keys: Partial<Record<AbilityId, string>>): void {
    const shown = new Set(views.map((v) => v.id));
    for (const [id, slot] of this.abilities) slot.el.style.display = shown.has(id) ? '' : 'none';
    for (const v of views) {
      let slot = this.abilities.get(v.id);
      if (!slot) {
        const el = document.createElement('div');
        el.className = `ab ${v.id}`;
        el.innerHTML = `<div class="face"><svg viewBox="0 0 24 24">${ABILITY[v.id].icon}</svg><div class="wait"></div></div><div class="meter"><div></div></div><div class="key"></div>`;
        el.title = ABILITY[v.id].name;
        this.abilitiesEl.append(el);
        slot = { el, wait: el.querySelector('.wait')!, key: el.querySelector('.key')!, ready: true };
        this.abilities.set(v.id, slot);
      }
      slot.el.style.display = '';
      const fill = Math.max(0, Math.min(1, v.fill));
      slot.el.style.setProperty('--fill', fill.toFixed(3));
      slot.el.style.setProperty('--charge', v.charge.toFixed(3));
      slot.el.classList.toggle('cooling', !v.ready);
      slot.el.classList.toggle('charging', v.charge > 0);
      slot.el.dataset.level = String(v.level);
      const wait = v.wait !== null && v.wait > 0 ? v.wait.toFixed(1) : '';
      if (slot.wait.textContent !== wait) slot.wait.textContent = wait;
      const key = keys[v.id] ?? '';
      if (slot.key.textContent !== key) slot.key.textContent = key;
      if (v.ready && !slot.ready) {
        // Back: a pop
        slot.el.classList.remove('pop');
        void slot.el.offsetWidth;
        slot.el.classList.add('pop');
      }
      slot.ready = v.ready;
    }
  }

  /** null hides the boss's bar. */
  /** A hit on the boss: its bar jolts and flashes (`how`: 0 a light hit, 1 a heavy one, 2 a weakness hit). */
  bossHit(how: 0 | 1 | 2): void {
    const cls = ['hit', 'hit-heavy', 'hit-weak'][how];
    // A light hit doesn't cut short a bigger one's jolt
    if (how === 0 && (this.bossEl.classList.contains('hit-heavy') || this.bossEl.classList.contains('hit-weak'))) return;
    this.bossEl.classList.remove('hit', 'hit-heavy', 'hit-weak');
    void this.bossEl.offsetWidth; // (restart it)
    this.bossEl.classList.add(cls);
  }

  setBoss(boss: { name: string; hp: number; max: number } | null): void {
    this.bossEl.classList.toggle('show', boss !== null);
    document.body.classList.toggle('boss-on', boss !== null);
    if (!boss) return;
    if (this.bossName.textContent !== boss.name) this.bossName.textContent = boss.name;
    if (boss.hp < this.bossHp) this.bossGhost.hit();
    this.bossHp = Math.max(0, boss.hp);
    this.bossMax = Math.max(1, boss.max);
  }

  /** Pip's lock on CULL (null: not that fight). */
  setPipLock(pip: { lock: number; netted: boolean; ready: boolean } | null): void {
    this.pipEl.classList.toggle('on', pip !== null);
    if (!pip) return;
    const text = pip.netted ? 'NETTED' : !pip.ready ? 'PIP · NET RELOADING' : pip.lock > 0.02 ? 'PIP · LOCKING' : 'PIP · WATCHING';
    if (this.pipText.textContent !== text) this.pipText.textContent = text;
    this.pipFill.style.width = `${(pip.netted ? 1 : pip.ready ? pip.lock : 0) * 100}%`;
    this.pipEl.classList.toggle('netted', pip.netted);
    this.pipEl.classList.toggle('full', pip.netted || pip.lock > 0.85);
    this.pipEl.classList.toggle('wait', !pip.ready && !pip.netted);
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

  /**
   * The Viewport Gun's viewports: which are up (green, magenta), and whether what you're aiming at would take
   * one. null hides them (no Viewport Gun).
   */
  setPorts(ports: { up: [boolean, boolean]; can: boolean } | null): void {
    this.portsEl.classList.toggle('on', ports !== null);
    if (!ports) return;
    const [g, m] = this.portsEl.children;
    g.classList.toggle('up', ports.up[0]);
    m.classList.toggle('up', ports.up[1]);
    this.portsEl.classList.toggle('can', ports.can);
  }

  /** The counter's corner, for something else (CULL's sweep's clock). */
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

  /** READY, blinking in the middle (beaming in at a mission's start). */
  setReady(on: boolean): void {
    this.ready.classList.toggle('show', on);
  }

  /** The flash as he beams in. */
  flashBeam(): void {
    this.beamFlash.classList.remove('go');
    void this.beamFlash.offsetWidth;
    this.beamFlash.classList.add('go');
  }

  flashHurt(): void {
    this.hurt.classList.remove('go');
    void this.hurt.offsetWidth; // restart the animation
    this.hurt.classList.add('go');
  }

  /** Hit hard: a red crescent at the edge of the view, round the way the hit came from (`angle`: radians clockwise
   *  from straight ahead; null: from nowhere in particular), and the gauge shakes. */
  hitFrom(angle: number | null): void {
    for (const [el, show] of [[this.hurtDir, angle !== null], [this.gauge, true]] as const) {
      el.classList.remove('go', 'jolt');
      if (!show) continue;
      void (el as HTMLElement).offsetWidth;
      el.classList.add(el === this.gauge ? 'jolt' : 'go');
    }
    if (angle !== null) this.hurtDir.style.setProperty('--a', `${angle}rad`);
  }

  /**
   * The range's clock, top middle (null hides it): the time (counting up; red in its last `late` seconds), the
   * targets broken of all of them, and the time to beat next (or the best, once gold's had).
   */
  setClock(c: { time: number; late: boolean; broken: number; total: number; beat: { name: string; time: number; colour: string } | null; best: number | null } | null): void {
    this.clock.classList.toggle('on', c !== null);
    if (!c) return;
    const t = Math.max(0, c.time);
    const text = `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
    if (this.clockTime.textContent !== text) this.clockTime.textContent = text;
    this.clockTime.classList.toggle('late', c.late);
    const aim = c.beat ? `<b style="color:${c.beat.colour}">${c.beat.name} ${c.beat.time.toFixed(0)}s</b>` : c.best !== null ? `BEST ${c.best.toFixed(2)}s` : '';
    const sub = `${c.broken} / ${c.total} TARGETS${aim ? ` · ${aim}` : ''}`;
    if (this.clockSub.innerHTML !== sub) this.clockSub.innerHTML = sub;
  }

  say(text: string, seconds = 1.6): void {
    this.banner.textContent = text;
    this.banner.classList.add('show');
    this.bannerTimer = seconds;
  }

  /**
   * The smaller card low on the screen: weapon names, tips, what you got. They don't write over each
   * other: one to read (longer than a flash) waits its turn behind the one showing; a flash (PARRY!, a
   * weapon's name) shows at once, and what it interrupted comes back after it for the rest of its time.
   */
  note(title: string, sub = '', seconds = 1.4, color = '#ffd23f'): void {
    const show = this.cards.add({ title, sub, seconds, color });
    if (show) this.showCard(show);
  }

  private showCard(c: Card): void {
    this.card.innerHTML = '<b></b><span></span>';
    this.card.querySelector('b')!.textContent = c.title;
    this.card.querySelector('span')!.textContent = c.sub;
    this.card.style.setProperty('--accent', c.color);
    this.card.classList.add('show');
  }

  /** Call once per rendered frame with real elapsed time. */
  tick(dt: number): void {
    this.ultra.tick(dt);
    this.health.tick(dt);
    this.weapon.tick(dt);
    this.shell.tick(dt);
    // Full and untouched for a while, the gauge fades back; any change brings it up again
    this.quiet += dt;
    const resting = this.quiet > 3 && this.lastLife >= MAX_HP && (this.lastShell === null || this.lastShell >= SHELL.max) && !this.gauge.classList.contains('ultra-ready') && !this.gauge.classList.contains('ultra-on');
    this.gauge.classList.toggle('resting', resting);
    const lost = this.bossGhost.update(this.bossHp, this.bossMax, dt);
    this.bossFill.style.width = `${(this.bossHp / this.bossMax) * 100}%`;
    this.bossLost.style.width = `${(lost / this.bossMax) * 100}%`;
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
    const step = this.cards.tick(dt);
    if (step === 'hide') this.card.classList.remove('show');
    else if (step) this.showCard(step);
  }
}

export interface Card {
  title: string;
  sub: string;
  seconds: number;
  color: string;
}

/** A card this short is a flash (PARRY!, a weapon's name): it can cut in. */
const isFlash = (c: Card) => c.seconds <= 1.5;
/** A card to read stays up at least this long when others are waiting. */
export const CARD_READ = 2.5;

/**
 * The cards, in turn, so they don't write over each other. One to read (longer than a flash) waits
 * behind the one showing, which then stays up just long enough to read; a flash shows at once, and what
 * it interrupted comes back after it for the rest of its time. The same title again refreshes it.
 */
export class CardQueue {
  now: Card | null = null;
  private left = 0;
  private up = 0;
  readonly waiting: Card[] = [];

  /** A card: returns it if it shows now. */
  add(card: Card): Card | null {
    const now = this.now;
    if (now && now.title === card.title) return this.show(card);
    const queued = this.waiting.findIndex((c) => c.title === card.title);
    if (queued >= 0) {
      this.waiting[queued] = card;
      return null;
    }
    if (!now || isFlash(now)) return this.show(card);
    if (isFlash(card)) {
      this.waiting.unshift({ ...now, seconds: Math.max(1.6, this.left) });
      return this.show(card);
    }
    this.waiting.push(card);
    if (this.waiting.length > 4) this.waiting.splice(0, this.waiting.length - 4);
    return null;
  }

  /** Time passes: the next card to show, 'hide' when the last one's done, or null. */
  tick(dt: number): Card | 'hide' | null {
    if (!this.now) return null;
    this.left -= dt;
    this.up += dt;
    if (this.waiting.length && !isFlash(this.now)) this.left = Math.min(this.left, CARD_READ - this.up);
    if (this.left > 0) return null;
    const next = this.waiting.shift();
    if (next) return this.show(next);
    this.now = null;
    return 'hide';
  }

  private show(c: Card): Card {
    this.now = c;
    this.left = c.seconds;
    this.up = 0;
    return c;
  }
}

