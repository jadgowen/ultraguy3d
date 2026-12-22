// Speed lines: thin white streaks rushing out past the edges of the view when he's going fast (a slide, the
// Clip Dash, a lunge, a fall, the walker's boost, the flight's boost). Drawn on a canvas over the game, under
// the HUD; nothing near the middle, so they never get in the way of aiming.

/** How fast counts as fast: lines start above `from` m/s and are full at `full`. */
export const SPEED_LINES = { from: 9, full: 20, count: 46 };

/** How strong the lines are (0..1) for a speed in m/s, plus any kick (a dash's burst). */
export function speedAmount(speed: number, kick = 0): number {
  const s = (speed - SPEED_LINES.from) / (SPEED_LINES.full - SPEED_LINES.from);
  return Math.max(0, Math.min(1, Math.max(s, kick)));
}

interface Streak {
  angle: number;
  /** Out from the middle, as a fraction of the half-diagonal. */
  r: number;
  speed: number;
  length: number;
  width: number;
}

export class SpeedLines {
  readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly streaks: Streak[] = [];
  private amount = 0;
  private kick = 0;
  private drawn = false;

  constructor(parent: HTMLElement) {
    this.canvas.id = 'speed-lines';
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    parent.appendChild(this.canvas);
    this.g = this.canvas.getContext('2d')!;
    for (let i = 0; i < SPEED_LINES.count; i++) this.streaks.push(this.fresh(Math.random()));
  }

  private fresh(r = 0.45 + Math.random() * 0.25): Streak {
    return { angle: Math.random() * Math.PI * 2, r, speed: 1.4 + Math.random() * 1.6, length: 0.12 + Math.random() * 0.2, width: 1 + Math.random() * 1.6 };
  }

  /** A burst of them (a dash): `by` 0..1, fading over a moment. */
  burst(by = 1): void {
    this.kick = Math.max(this.kick, by);
  }

  /** `speed`: m/s now; `on`: whether they show at all (playing, and the option on). */
  update(dt: number, speed: number, on: boolean): void {
    this.kick = Math.max(0, this.kick - dt * 2.5);
    const want = on ? speedAmount(speed, this.kick) : 0;
    this.amount += (want - this.amount) * Math.min(1, dt * (want > this.amount ? 14 : 6));
    if (this.amount < 0.02) {
      if (this.drawn) this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.drawn = false;
      return;
    }
    // (Asked only when there's something to draw: it makes the browser lay the page out. Half resolution is plenty for streaks)
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const cw = Math.max(1, Math.round(w / 2)), ch = Math.max(1, Math.round(h / 2));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    const g = this.g;
    g.clearRect(0, 0, cw, ch);
    const cx = cw / 2, cy = ch / 2, half = Math.hypot(cx, cy);
    g.lineCap = 'round';
    for (const s of this.streaks) {
      s.r += s.speed * dt * (0.6 + this.amount);
      if (s.r - s.length > 1.05) Object.assign(s, this.fresh());
      const a = Math.cos(s.angle), b = Math.sin(s.angle);
      const r1 = Math.max(0.42, s.r - s.length) * half, r2 = s.r * half;
      if (r2 <= r1) continue;
      // Brighter toward the edge, so the middle stays clear
      const fade = Math.min(1, (s.r - 0.42) / 0.25);
      g.strokeStyle = `rgba(255,255,255,${(0.32 * this.amount * fade).toFixed(3)})`;
      g.lineWidth = s.width * (0.6 + this.amount * 0.6);
      g.beginPath();
      g.moveTo(cx + a * r1, cy + b * r1);
      g.lineTo(cx + a * r2, cy + b * r2);
      g.stroke();
    }
    this.drawn = true;
  }
}
