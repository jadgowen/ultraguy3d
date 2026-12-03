// Who's talking: radio lines that pop up while you play, conversations that pause the action until
// you press on, and the opening crawl typed out on black.
import type { Line } from './story/script';

const TYPE_SPEED = 45; // characters a second
const READ_TIME = (text: string) => 1.6 + text.length * 0.045; // seconds a radio line stays up

export class Dialogue {
  private readonly box = document.getElementById('dialogue')!;
  private readonly who = this.box.querySelector<HTMLElement>('.who')!;
  private readonly text = this.box.querySelector<HTMLElement>('.text')!;
  private readonly crawlEl = document.getElementById('crawl')!;
  private queue: Line[] = [];
  private line: Line | null = null;
  private shown = 0;
  private timer = 0;
  private blocking = false;
  private onDone: (() => void) | null = null;
  private crawlDone: (() => void) | null = null;

  /** A conversation is open (the game waits; any press moves it on). */
  get talking(): boolean {
    return this.blocking && this.line !== null;
  }

  get crawling(): boolean {
    return this.crawlDone !== null;
  }

  /** Radio lines: shown one after another while you keep playing. `now`: they cut in (what's waiting is dropped). */
  radio(lines: Line[], now = false): void {
    if (this.blocking) return;
    if (now) {
      this.queue = [...lines];
      this.next();
      return;
    }
    this.queue.push(...lines);
    if (!this.line) this.next();
  }

  /** A conversation: the game waits; press to move on. `onDone` runs after the last line. */
  talk(lines: Line[], onDone?: () => void): void {
    this.queue = [...lines];
    this.blocking = true;
    this.onDone = onDone ?? null;
    this.next();
  }

  /** A press: finish typing the line, or go on to the next one. */
  advance(): void {
    if (this.crawlDone) return this.endCrawl();
    if (!this.line) return;
    if (this.shown < this.line.text.length) this.shown = this.line.text.length;
    else this.next();
  }

  /** Stops everything (leaving the stage). */
  clear(): void {
    this.queue = [];
    this.line = null;
    this.blocking = false;
    this.onDone = null;
    this.box.classList.remove('show', 'talk');
  }

  private next(): void {
    this.line = this.queue.shift() ?? null;
    this.shown = 0;
    if (!this.line) {
      const done = this.onDone;
      this.blocking = false;
      this.onDone = null;
      this.box.classList.remove('show', 'talk');
      done?.();
      return;
    }
    this.timer = READ_TIME(this.line.text);
    this.box.dataset.who = this.line.who;
    this.who.textContent = this.line.who;
    this.box.classList.add('show');
    this.box.classList.toggle('talk', this.blocking);
  }

  /**
   * The opening: lines fading in on black, then PRESS TO BEGIN. A press shows them all at once, the
   * next one runs `onDone` (the press is what lets the game lock the pointer and start sound).
   */
  crawl(lines: string[], onDone: () => void, go = 'PRESS TO BEGIN'): void {
    this.crawlDone = onDone;
    this.crawlEl.innerHTML = `${lines.map((l) => `<div class="line">${l}</div>`).join('')}<div class="go">${go}</div>`;
    this.crawlEl.classList.remove('all');
    this.crawlEl.classList.add('show');
    const rows = [...this.crawlEl.children] as HTMLElement[];
    rows.forEach((r, i) => (r.style.animationDelay = `${0.6 + i * 1.5}s`));
  }

  private endCrawl(): void {
    const done = this.crawlDone;
    if (!done) return;
    // First press: everything at once. Second: begin.
    if (!this.crawlEl.classList.contains('all') && !this.crawlFinished()) {
      this.crawlEl.classList.add('all');
      return;
    }
    this.crawlDone = null;
    this.crawlEl.classList.remove('show', 'all');
    done();
  }

  /** Every line of the crawl is showing. */
  private crawlFinished(): boolean {
    const go = this.crawlEl.querySelector<HTMLElement>('.go');
    return !!go && getComputedStyle(go).opacity === '1';
  }

  /** Call every frame with real time. */
  tick(dt: number): void {
    if (!this.line) return;
    if (this.shown < this.line.text.length) {
      this.shown = Math.min(this.line.text.length, this.shown + TYPE_SPEED * dt);
    } else if (!this.blocking) {
      this.timer -= dt;
      if (this.timer <= 0) this.next();
    }
    if (!this.line) return; // that was the last one
    this.text.textContent = this.line.text.slice(0, Math.floor(this.shown));
  }
}
