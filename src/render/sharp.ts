// AUTO RESOLUTION (OPTIONS): if the picture can't keep up, it's drawn with fewer pixels (and stretched), a step at a time,
// till it can; and when it's kept up a good while, a step back, to see. If fewer pixels don't help, it isn't the pixels:
// they're put back, and it's left alone for the rest of the stage.
export const SHARP = {
  /** How much of each side it draws, step by step. */
  steps: [1, 0.85, 0.72, 0.6, 0.5],
  /** Behind: this much slower than it's meant to go, over this long (s). */
  late: 1.22, over: 1.5,
  /** Fewer pixels have helped if it's this much quicker. */
  helped: 0.93, tries: 3,
  /** Keeping up this long (s), it tries a step sharper; twice as long again each time that turns out too much. */
  easy: 20,
};

export class Sharpness {
  private step = 0;
  private t = 0;
  private sum = 0;
  private frames = 0;
  private calm = 0;
  private wait = SHARP.easy;
  /** Going down: how long a frame was (s) and which step it was on, till it's known if that's helped. (A screen shows whole
   *  frames: going from 30 a second to 60 can take two steps or three before there's anything to see for it.) */
  private was: { each: number; step: number } | null = null;
  private tried = false;
  private stuck = false;

  /** A new stage: it keeps where it'd got to, but it'll look again at whether it's the pixels. */
  fresh(): void {
    this.stuck = false;
    this.was = null;
    this.t = this.sum = this.frames = this.calm = 0;
  }

  get scale(): number { return SHARP.steps[this.step]; }

  /** A frame, `dt` after the last (s), when one's meant every `aim`. Returns how much of each side to draw. */
  frame(dt: number, aim: number): number {
    if (dt > 0.25) return this.scale; // (it was away, or loading: that's no guide)
    this.sum += dt;
    this.frames++;
    this.t += dt;
    if (this.t < SHARP.over) return this.scale;
    const each = this.sum / this.frames, late = each > aim * SHARP.late;
    this.t = this.sum = this.frames = 0;
    if (this.was) {
      if (each < this.was.each * SHARP.helped) this.was = null;
      else if (this.step - this.was.step >= SHARP.tries || this.step === SHARP.steps.length - 1) {
        // Not the pixels, then
        this.step = this.was.step;
        this.stuck = true;
        this.was = null;
        return this.scale;
      }
    }
    if (late) {
      this.calm = 0;
      if (this.tried) { this.wait *= 2; this.tried = false; } // (that was too sharp)
      if (!this.stuck && this.step < SHARP.steps.length - 1) {
        this.was ??= { each, step: this.step };
        this.step++;
      }
    } else {
      this.calm += SHARP.over;
      if (this.calm >= SHARP.easy) this.tried = false;
      if (this.step > 0 && this.calm >= this.wait) {
        this.step--;
        this.calm = 0;
        this.tried = true;
      }
    }
    return this.scale;
  }
}
