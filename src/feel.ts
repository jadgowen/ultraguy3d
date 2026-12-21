// How a hit feels (the game-feel pass), and OVERDRIVE on screen. A DOM overlay over the game:
//  - The hitmarker: a white X round the crosshair on a hit, a gold one on a CRIT, a red one (bigger) on a kill.
//  - Damage numbers (OPTIONS > DAMAGE NUMBERS): they pop off what you hit and float up; hits on the same thing
//    in quick succession add up into one number. CRITs in gold.
//  - OVERDRIVE on: a red rim comes round the screen, and a lock-on reticle sits on what it's locked on to. (Its
//    meter is on the gauge round the reticle: src/hud.ts.)
// src/main.ts feeds it from the sim's events (src/game/overdrive.ts has the rules).
import * as THREE from 'three';
import type { Vec3 } from './game/collision';

const CSS = `
#feel { position: fixed; inset: 0; pointer-events: none; z-index: 4; font-family: inherit; }
body.on-title #feel, body.flying #feel { display: none; }
#feel .hitmark { position: absolute; left: 50%; top: 50%; width: 30px; height: 30px; margin: -15px 0 0 -15px; opacity: 0; }
#feel .hitmark i { position: absolute; left: 50%; top: 50%; width: 9px; height: 2px; margin: -1px 0 0 -4.5px; background: #fff; box-shadow: 0 0 2px #000c; }
#feel .hitmark i:nth-child(1) { transform: rotate(45deg) translateX(-11px); }
#feel .hitmark i:nth-child(2) { transform: rotate(135deg) translateX(-11px); }
#feel .hitmark i:nth-child(3) { transform: rotate(225deg) translateX(-11px); }
#feel .hitmark i:nth-child(4) { transform: rotate(315deg) translateX(-11px); }
#feel .hitmark.go { animation: hitmark 0.16s ease-out; }
#feel .hitmark.crit i { background: #ffd23f; box-shadow: 0 0 4px #f28c28; width: 11px; }
#feel .hitmark.crit.go { animation: hitmark 0.22s ease-out; }
#feel .hitmark.kill i { background: #ff3a3a; box-shadow: 0 0 6px #ff3a3a; width: 13px; height: 3px; }
#feel .hitmark.kill.go { animation: hitkill 0.32s ease-out; }
@keyframes hitmark { from { opacity: 1; transform: scale(0.8); } to { opacity: 0; transform: scale(1.15); } }
@keyframes hitkill { 0% { opacity: 1; transform: scale(1.5) rotate(0deg); } 30% { opacity: 1; transform: scale(1) rotate(0deg); } 100% { opacity: 0; transform: scale(1.1); } }
#feel .num { position: absolute; left: 0; top: 0; font-weight: bold; font-size: 18px; color: #fff; letter-spacing: 0.02em; white-space: nowrap;
  text-shadow: 0 0 2px #000, 0 2px 3px #000c; will-change: transform, opacity; }
#feel .num.crit { color: #ffd23f; font-size: 22px; text-shadow: 0 0 6px #f28c28, 0 2px 3px #000c; }
#feel .num.crit::after { content: ' !'; }
#feel .num.od { color: #ff6a4a; }
#feel .rim { position: absolute; inset: 0; opacity: 0; transition: opacity 0.25s;
  box-shadow: inset 0 0 120px 10px #ff2a1acc; background: repeating-linear-gradient(0deg, #ff3a2a0c 0 2px, transparent 2px 5px); }
#feel .rim.on { opacity: 1; }
#feel .rim.slam { animation: rim-slam 0.7s ease-out; }
@keyframes rim-slam { from { box-shadow: inset 0 0 320px 120px #ff2a1aee; } to { box-shadow: inset 0 0 120px 10px #ff2a1acc; } }
#feel .odflash { position: absolute; inset: 0; opacity: 0; background: radial-gradient(circle at center, #fff6e0 0%, #ffd23fcc 22%, #ff4a3a88 50%, transparent 80%); }
#feel .odflash.go { animation: odflash 0.5s ease-out; }
@keyframes odflash { from { opacity: 1; } to { opacity: 0; } }
#feel .lock { position: absolute; left: 0; top: 0; width: 64px; height: 64px; margin: -32px 0 0 -32px; display: none; }
#feel .lock.on { display: block; }
#feel .lock i { position: absolute; width: 16px; height: 16px; border: 3px solid #ff3a2a; filter: drop-shadow(0 0 4px #ff3a2a); }
#feel .lock i:nth-child(1) { left: 0; top: 0; border-right: 0; border-bottom: 0; }
#feel .lock i:nth-child(2) { right: 0; top: 0; border-left: 0; border-bottom: 0; }
#feel .lock i:nth-child(3) { left: 0; bottom: 0; border-right: 0; border-top: 0; }
#feel .lock i:nth-child(4) { right: 0; bottom: 0; border-left: 0; border-top: 0; }
#feel .lock .spin { position: absolute; inset: 0; animation: lockspin 1.2s linear infinite; }
#feel .lock .spin::before { content: ''; position: absolute; inset: 14px; border: 2px dashed #ff6a4a; border-radius: 50%; }
#feel .lock b { position: absolute; left: 50%; top: 100%; transform: translateX(-50%); margin-top: 4px; font-size: 10px; letter-spacing: 0.2em; color: #ff6a4a; text-shadow: 0 1px 2px #000; }
#feel .lock .in { position: absolute; inset: 0; }
#feel .lock.new .in { animation: locknew 0.25s ease-out; }
@keyframes lockspin { to { transform: rotate(360deg); } }
@keyframes locknew { from { transform: scale(2.2); opacity: 0.2; } to { transform: scale(1); opacity: 1; } }
`;

/** How long a number floats, and how far it rises (metres). Hits on one thing this soon after add up. */
const NUM = { life: 0.85, rise: 0.9, merge: 0.45, max: 24 };

interface Num {
  el: HTMLDivElement;
  at: Vec3;
  value: number;
  crit: boolean;
  key: unknown;
  age: number;
}

/** A number as the player sees it: the sim's damage times ten (a bolt's 0.5 is a 5), whole. */
export const shown = (dmg: number): number => Math.max(1, Math.round(dmg * 10));

export class Feel {
  private readonly el: HTMLDivElement;
  private readonly mark: HTMLDivElement;
  private readonly rim: HTMLDivElement;
  private readonly lock: HTMLDivElement;
  private readonly nums: Num[] = [];
  private readonly v = new THREE.Vector3();
  private lockAt: Vec3 | null = null;
  private killUntil = 0;

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.el = document.createElement('div');
    this.el.id = 'feel';
    this.el.innerHTML = `
      <div class="rim"></div>
      <div class="odflash"></div>
      <div class="hitmark"><i></i><i></i><i></i><i></i></div>
      <div class="lock"><div class="in"><div class="spin"></div><i></i><i></i><i></i><i></i><b>LOCKED</b></div></div>`;
    document.body.append(this.el);
    this.mark = this.el.querySelector('.hitmark')!;
    this.rim = this.el.querySelector('.rim')!;
    this.lock = this.el.querySelector('.lock')!;
  }

  /** The hitmarker: a hit, a CRIT, a kill. */
  hit(kind: 'hit' | 'crit' | 'kill'): void {
    // A kill's X outranks a hit's for its moment
    const now = performance.now();
    if (kind !== 'kill' && now < this.killUntil) return;
    if (kind === 'kill') this.killUntil = now + 300;
    this.mark.className = `hitmark ${kind}`;
    void this.mark.offsetWidth; // (restart the animation)
    this.mark.classList.add('go');
  }

  /** A damage number off what was hit (`key`: the thing, so hits on it in a row add up). */
  number(at: Vec3, dmg: number, crit: boolean, key: unknown, overdrive: boolean): void {
    const same = key !== undefined ? this.nums.find((n) => n.key === key && n.age < NUM.merge) : undefined;
    if (same) {
      same.value += dmg;
      same.crit ||= crit;
      same.age = 0;
      same.at = { ...at };
      this.paint(same, overdrive);
      return;
    }
    if (this.nums.length >= NUM.max) this.drop(0);
    const el = document.createElement('div');
    this.el.append(el);
    const n: Num = { el, at: { ...at }, value: dmg, crit, key, age: 0 };
    this.nums.push(n);
    this.paint(n, overdrive);
  }

  private paint(n: Num, overdrive: boolean): void {
    n.el.className = `num${n.crit ? ' crit' : ''}${overdrive ? ' od' : ''}`;
    n.el.textContent = String(shown(n.value));
  }

  private drop(i: number): void {
    this.nums[i].el.remove();
    this.nums.splice(i, 1);
  }

  /** Clears the numbers (a new stage, a restart). */
  clear(): void {
    while (this.nums.length) this.drop(0);
    this.setLock(null);
  }

  /** Into OVERDRIVE: a flash of white-hot gold and red from the middle of the screen, and the red rim slams in
   *  deep and settles. */
  overdriveBurst(): void {
    for (const [el, cls] of [[this.el.querySelector('.odflash')!, 'go'], [this.rim, 'slam']] as const) {
      el.classList.remove(cls);
      void (el as HTMLElement).offsetWidth; // (restart it)
      el.classList.add(cls);
    }
  }

  /** OVERDRIVE: the meter (0..1), whether it's on (and how much of it's left, 0..1). */
  setUltra(show: boolean, charge: number, on: number | null): void {
    this.rim.classList.toggle('on', on !== null);
    document.body.classList.toggle('overdrive', on !== null);
    document.body.classList.toggle('ultra-ready', show && on === null && charge >= 1);
  }

  /** Where the lock-on reticle sits (null: none). `fresh`: it's just locked on (the reticle snaps in). */
  setLock(at: Vec3 | null, fresh = false): void {
    this.lockAt = at ? { ...at } : null;
    this.lock.classList.toggle('on', !!at);
    if (fresh) {
      this.lock.classList.remove('new');
      void this.lock.offsetWidth;
      this.lock.classList.add('new');
    }
  }

  /** Each frame: numbers float up and fade, the reticle follows its target (projected through `camera`). */
  update(dt: number, camera: THREE.Camera, numbers: boolean): void {
    const w = innerWidth, h = innerHeight;
    const place = (at: Vec3, up: number): { x: number; y: number } | null => {
      this.v.set(at.x, at.y + up, at.z).project(camera);
      if (this.v.z > 1 || this.v.z < -1) return null;
      return { x: (this.v.x * 0.5 + 0.5) * w, y: (-this.v.y * 0.5 + 0.5) * h };
    };
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i];
      n.age += dt;
      if (n.age >= NUM.life || !numbers) {
        this.drop(i);
        continue;
      }
      const k = n.age / NUM.life;
      const p = place(n.at, 0.5 + NUM.rise * (1 - (1 - k) * (1 - k)));
      if (!p) {
        n.el.style.opacity = '0';
        continue;
      }
      const pop = n.age < 0.08 ? 1.45 - (n.age / 0.08) * 0.45 : 1;
      n.el.style.opacity = String(k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
      n.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${pop})`;
    }
    if (this.lockAt) {
      const p = place(this.lockAt, 0);
      this.lock.style.visibility = p ? '' : 'hidden';
      if (p) this.lock.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
  }
}
