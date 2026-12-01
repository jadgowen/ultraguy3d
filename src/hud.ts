// DOM overlay: crosshair, segmented health bar, counters, the click-to-play card.

import { MAX_HP } from './game/sim';

export class Hud {
  private readonly pips: HTMLDivElement[] = [];
  private readonly fps = document.getElementById('fps')!;
  private readonly score = document.getElementById('score')!;
  private readonly overlay = document.getElementById('overlay')!;
  private readonly banner = document.getElementById('banner')!;
  private readonly hurt = document.getElementById('hurt')!;
  private frames = 0;
  private fpsTime = 0;
  private bannerTimer = 0;

  constructor() {
    const bar = document.getElementById('health')!;
    for (let i = 0; i < MAX_HP; i++) {
      const p = document.createElement('div');
      p.className = 'pip';
      bar.prepend(p); // first pip at the bottom
      this.pips.push(p);
    }
  }

  setHealth(hp: number): void {
    this.pips.forEach((p, i) => p.classList.toggle('on', i < hp));
  }

  setEnemies(left: number, total: number): void {
    this.score.textContent = `ENEMIES ${left}/${total}`;
  }

  showOverlay(show: boolean): void {
    this.overlay.classList.toggle('hidden', !show);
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
  }
}
