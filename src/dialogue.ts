// Who's talking: radio lines that pop up while you play, conversations that pause the action until
// you press on, each with a headshot of whoever's saying it; the Creator's notes, read on a page that
// pauses the action until you put it down; and the opening crawl typed out on black.
import type { Line, Speaker } from './story/script';

const TYPE_SPEED = 45; // characters a second
const READ_TIME = (text: string) => 1.6 + text.length * 0.045; // seconds a radio line stays up
/** A note can't be put down for this long after it opens (a shot or a jump just as you grab it doesn't close it unread). */
const READ_HOLD = 0.6;

export class Dialogue {
  private readonly box = document.getElementById('dialogue')!;
  private readonly who = this.box.querySelector<HTMLElement>('.who')!;
  private readonly text = this.box.querySelector<HTMLElement>('.text')!;
  private readonly face = this.box.querySelector<HTMLImageElement>('.face')!;
  private readonly reader = document.getElementById('reader')!;
  /** The note being read (the action waits), and how long it's been open. */
  private reading: { onDone: (() => void) | null; open: number } | null = null;
  /** Whoever's talking, as a headshot (src/render/portraits.ts), or null. */
  faces: ((who: Speaker) => string | null) | null = null;
  private readonly crawlEl = document.getElementById('crawl')!;
  private queue: Line[] = [];
  private line: Line | null = null;
  private shown = 0;
  private timer = 0;
  private blocking = false;
  private onDone: (() => void) | null = null;
  private crawlDone: (() => void) | null = null;

  /** A conversation is open, or a note (the game waits; any press moves it on). */
  get talking(): boolean {
    return this.reading !== null || (this.blocking && this.line !== null);
  }

  /** A note to read: a page over the action, which waits; a press (after a moment) puts it down. */
  read(title: string, text: string, foot: string, onDone?: () => void): void {
    this.reader.innerHTML = '<div class="page"><b></b><p></p><i></i></div><div class="go">PRESS TO CONTINUE</div>';
    this.reader.querySelector('b')!.textContent = title;
    this.reader.querySelector('p')!.textContent = text;
    this.reader.querySelector('i')!.textContent = foot;
    this.reader.classList.add('show');
    this.reading = { onDone: onDone ?? null, open: 0 };
  }

  /** Whoever's line is being typed out now (their mouth moves), or null. */
  get speaking(): Speaker | null {
    return this.line && this.shown < this.line.text.length ? this.line.who : null;
  }

  /** Somebody's line's up (typed out or not). */
  get up(): boolean {
    return this.line !== null;
  }

  get crawling(): boolean {
    return this.crawlDone !== null;
  }

  /** Nobody's on the radio: a boss fought again, it's all been said (src/play/bout.ts). */
  muted = false;

  /** Radio lines: shown one after another while you keep playing. `now`: they cut in (what's waiting is dropped). */
  radio(lines: Line[], now = false): void {
    if (this.blocking || this.muted) return;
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
    if (this.reading) {
      if (this.reading.open < READ_HOLD) return;
      const done = this.reading.onDone;
      this.reading = null;
      this.reader.classList.remove('show', 'ready');
      done?.();
      return;
    }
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
    this.reading = null;
    this.reader.classList.remove('show', 'ready');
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
    const face = this.faces?.(this.line.who) ?? null;
    if (face) this.face.src = face;
    this.box.classList.toggle('has-face', !!face);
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
    if (this.reading) {
      // (radio lines wait while you read)
      this.reading.open += dt;
      this.reader.classList.toggle('ready', this.reading.open >= READ_HOLD);
      return;
    }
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
