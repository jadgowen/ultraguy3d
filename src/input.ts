// Keyboard + mouse with pointer lock, merged with the touch controls. Edges (jump, fire) are
// latched until the game reads them.
import { TouchState } from './touch';

export interface FrameInput {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpPressed: boolean;
  fireHeld: boolean;
  firePressed: boolean;
  lookX: number;
  lookY: number;
  /** Q/E and the mouse wheel: weapons to step through (-1 back, +1 forward). */
  weaponStep: number;
  /** Number key pressed (1 = Ultra Gun, 2.. = wheel order), or null. */
  weaponKey: number | null;
  /** Tab held: the weapon wheel is open. */
  wheelHeld: boolean;
  slidePressed: boolean;
  /** M: sound on/off. */
  mutePressed: boolean;
  /** Finger drag to look (separate from the mouse: it turns at its own speed). */
  touchLookX: number;
  touchLookY: number;
  /** The on-screen pause button. */
  pausePressed: boolean;
  /** V: first / third person. */
  viewPressed: boolean;
  /** X: swap shoulders (third person). */
  shoulderPressed: boolean;
}

const JUMP = ['Space'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const FWD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const FIRE = ['KeyJ', 'KeyF'];
const WHEEL_KEY = 'Tab';
const SLIDE = ['ShiftLeft', 'ShiftRight', 'KeyC'];

export class Input {
  private readonly keys = new Set<string>();
  private jumpLatch = false;
  private slideLatch = false;
  private muteLatch = false;
  private viewLatch = false;
  private shoulderLatch = false;
  private fireLatch = false;
  private mouseDown = false;
  private lookX = 0;
  private lookY = 0;
  private weaponStep = 0;
  private weaponKey: number | null = null;
  private wheelTicks = 0;
  locked = false;
  readonly touch = new TouchState();
  /** The game is running (with or without pointer lock). */
  active = false;
  onLockChange: (locked: boolean) => void = () => {};
  /** Esc pressed while playing without pointer lock (with it, the browser handles Esc). */
  onPause: () => void = () => {};

  constructor(private readonly canvas: HTMLCanvasElement) {
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (JUMP.includes(e.code)) this.jumpLatch = true;
      if (FIRE.includes(e.code)) this.fireLatch = true;
      if (SLIDE.includes(e.code)) this.slideLatch = true;
      if (e.code === 'KeyM') this.muteLatch = true;
      if (e.code === 'KeyV') this.viewLatch = true;
      if (e.code === 'KeyX') this.shoulderLatch = true;
      if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === WHEEL_KEY) e.preventDefault();
      if (e.code === 'KeyQ') this.weaponStep--;
      if (e.code === 'KeyE') this.weaponStep++;
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit) this.weaponKey = Number(digit[1]);
      if (e.code === 'Escape' && this.active && !this.locked) this.onPause();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });

    addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !this.active) return;
      this.mouseDown = true;
      this.fireLatch = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; });
    addEventListener('mousemove', (e) => {
      // Locked: every movement looks. Not locked: only while a button is held (drag to look).
      if (!this.active || (!this.locked && e.buttons === 0 && !this.keys.has(WHEEL_KEY))) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    });

    addEventListener('contextmenu', (e) => { if (this.active) e.preventDefault(); });
    addEventListener('wheel', (e) => {
      if (!this.active) return;
      // One weapon per notch, however the wheel reports it.
      this.wheelTicks += e.deltaY;
      while (this.wheelTicks >= 60) { this.weaponStep++; this.wheelTicks -= 60; }
      while (this.wheelTicks <= -60) { this.weaponStep--; this.wheelTicks += 60; }
    }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      if (was && !this.locked) { this.keys.clear(); this.mouseDown = false; }
      if (was !== this.locked) this.onLockChange(this.locked);
    });
  }

  requestLock(): void {
    const p = this.canvas.requestPointerLock() as unknown;
    if (p instanceof Promise) p.catch(() => {});
  }

  private any(codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }

  /** Reads this frame's input and clears the one-shot edges and mouse movement. */
  read(): FrameInput {
    const t = this.touch.read();
    const tp = (b: Parameters<TouchState['isHeld']>[0]) => t.pressed.has(b);
    const stick = this.touch.stick;
    const f: FrameInput = {
      moveX: stick.on ? stick.x : (this.any(RIGHT) ? 1 : 0) - (this.any(LEFT) ? 1 : 0),
      moveZ: stick.on ? -stick.y : (this.any(FWD) ? 1 : 0) - (this.any(BACK) ? 1 : 0),
      jumpHeld: this.any(JUMP) || this.touch.isHeld('jump'),
      jumpPressed: this.jumpLatch || tp('jump'),
      fireHeld: this.mouseDown || this.any(FIRE) || this.touch.isHeld('fire'),
      firePressed: this.fireLatch || tp('fire'),
      lookX: this.lookX,
      lookY: this.lookY,
      weaponStep: this.weaponStep + (tp('weapon') ? 1 : 0),
      weaponKey: this.weaponKey,
      wheelHeld: this.keys.has(WHEEL_KEY),
      slidePressed: this.slideLatch || tp('slide'),
      mutePressed: this.muteLatch,
      touchLookX: t.lookX,
      touchLookY: t.lookY,
      pausePressed: tp('pause'),
      viewPressed: this.viewLatch,
      shoulderPressed: this.shoulderLatch,
    };
    this.jumpLatch = this.fireLatch = this.slideLatch = this.muteLatch = this.viewLatch = this.shoulderLatch = false;
    this.lookX = this.lookY = 0;
    this.weaponStep = 0;
    this.weaponKey = null;
    return f;
  }
}
