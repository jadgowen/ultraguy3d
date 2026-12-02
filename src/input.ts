// Keyboard + mouse with pointer lock, merged with the touch controls. Edges (jump, fire) are
// latched until the game reads them.
import { PAD_TURN, type PadFrame, type PadLike, PadReader } from './gamepad';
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
  /** Right stick turn this frame, radians (already scaled by look speed and time). */
  padLookX: number;
  padLookY: number;
  /** Weapon wheel open on the pad: where the right stick points (else null). */
  wheelStick: { x: number; y: number } | null;
  /** E, pad Y (or the touch WPN button) with something in reach: talk to it, use it. */
  usePressed: boolean;
  /** The Edge Blade: R, the right mouse button, pad RB (once you have it) or the touch CUT button. */
  meleePressed: boolean;
  meleeHeld: boolean;
  /** The Ray Line: G, the middle mouse button, pad LB (once you have it) or the touch LINE button. */
  linePressed: boolean;
}

const JUMP = ['Space'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const FWD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const FIRE = ['KeyJ', 'KeyF'];
const WHEEL_KEY = 'Tab';
const SLIDE = ['ShiftLeft', 'ShiftRight', 'KeyC'];
const MELEE = 'KeyR';

export class Input {
  private readonly keys = new Set<string>();
  private jumpLatch = false;
  private slideLatch = false;
  private muteLatch = false;
  private viewLatch = false;
  private shoulderLatch = false;
  private fireLatch = false;
  private useLatch = false;
  private meleeLatch = false;
  private lineLatch = false;
  private mouseDown = false;
  private rightDown = false;
  private lookX = 0;
  private lookY = 0;
  private weaponStep = 0;
  private weaponKey: number | null = null;
  private wheelTicks = 0;
  locked = false;
  readonly touch = new TouchState();
  readonly pad = new PadReader();
  /** This frame's pad reading (menus read their presses from it). */
  padFrame: PadFrame | null = null;
  /** The pad in use, for rumble. */
  padDevice: PadLike | null = null;
  /** The pad was used more recently than the mouse and keyboard (aim assist is for pads and touch). */
  padActive = false;
  /** The game is running (with or without pointer lock). */
  active = false;
  /** Something's in reach to talk to or use: E (and touch's WPN button) use it instead of switching weapons. */
  useAvailable = false;
  /** He has the Edge Blade: pad RB swings it instead of stepping through weapons. */
  bladeOnPad = false;
  /** He has the Ray Line: pad LB fires it instead of stepping back through weapons. */
  lineOnPad = false;
  onLockChange: (locked: boolean) => void = () => {};
  /** Esc pressed while playing without pointer lock (with it, the browser handles Esc). */
  onPause: () => void = () => {};

  constructor(private readonly canvas: HTMLCanvasElement) {
    addEventListener('keydown', (e) => {
      this.padActive = false;
      if (e.repeat) return;
      this.keys.add(e.code);
      if (JUMP.includes(e.code)) this.jumpLatch = true;
      if (FIRE.includes(e.code)) this.fireLatch = true;
      if (SLIDE.includes(e.code)) this.slideLatch = true;
      if (e.code === 'KeyM') this.muteLatch = true;
      if (e.code === 'KeyV') this.viewLatch = true;
      if (e.code === 'KeyX') this.shoulderLatch = true;
      if (e.code === MELEE) this.meleeLatch = true;
      if (e.code === 'KeyG') this.lineLatch = true;
      if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === WHEEL_KEY) e.preventDefault();
      if (e.code === 'KeyQ') this.weaponStep--;
      if (e.code === 'KeyE') {
        if (this.useAvailable) this.useLatch = true;
        else this.weaponStep++;
      }
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit) this.weaponKey = Number(digit[1]);
      if (e.code === 'Escape' && this.active && !this.locked) this.onPause();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = this.rightDown = false; });

    addEventListener('mousedown', (e) => {
      if (e.button === 1 && this.active) {
        e.preventDefault();
        this.lineLatch = true;
      }
      if (e.button === 2 && this.active) {
        this.rightDown = true;
        this.meleeLatch = true;
      }
      if (e.button !== 0 || !this.active) return;
      this.mouseDown = true;
      this.fireLatch = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.rightDown = false;
    });
    addEventListener('mousemove', (e) => {
      if (e.movementX || e.movementY) this.padActive = false;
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
  /** `dt`: seconds since the last read (for the pad's look speed); `padTurn`: its turn rate at full tilt. */
  read(dt = 1 / 60, padTurn = PAD_TURN): FrameInput {
    const t = this.touch.read();
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()] : [];
    const gp = this.pad.pick(pads as (PadLike | null)[]);
    const pf = (this.padFrame = this.pad.read(gp, dt, padTurn));
    this.padDevice = gp;
    const pp = (k: Parameters<typeof pf.pressed.has>[0]) => pf.pressed.has(k);
    const padMoving = pf.moveX !== 0 || pf.moveZ !== 0;
    if (padMoving || pf.lookX || pf.lookY || pf.pressed.size || pf.fireHeld) this.padActive = true;
    const tp = (b: Parameters<TouchState['isHeld']>[0]) => t.pressed.has(b);
    const stick = this.touch.stick;
    const f: FrameInput = {
      moveX: stick.on ? stick.x : padMoving ? pf.moveX : (this.any(RIGHT) ? 1 : 0) - (this.any(LEFT) ? 1 : 0),
      moveZ: stick.on ? -stick.y : padMoving ? pf.moveZ : (this.any(FWD) ? 1 : 0) - (this.any(BACK) ? 1 : 0),
      jumpHeld: this.any(JUMP) || this.touch.isHeld('jump') || pf.jumpHeld,
      jumpPressed: this.jumpLatch || tp('jump') || pp('A'),
      fireHeld: this.mouseDown || this.any(FIRE) || this.touch.isHeld('fire') || pf.fireHeld,
      firePressed: this.fireLatch || tp('fire') || pp('fire'),
      lookX: this.lookX,
      lookY: this.lookY,
      weaponStep: this.weaponStep + (tp('weapon') && !this.useAvailable ? 1 : 0) + (pp('RB') && !this.bladeOnPad ? 1 : 0) - (pp('LB') && !this.lineOnPad ? 1 : 0),
      weaponKey: this.weaponKey,
      wheelHeld: this.keys.has(WHEEL_KEY) || pf.wheelHeld,
      slidePressed: this.slideLatch || tp('slide') || pp('slide'),
      mutePressed: this.muteLatch,
      touchLookX: t.lookX,
      touchLookY: t.lookY,
      pausePressed: tp('pause') || pp('START'),
      viewPressed: this.viewLatch || pp('BACK'),
      shoulderPressed: this.shoulderLatch || pp('R3'),
      padLookX: pf.lookX,
      padLookY: pf.lookY,
      wheelStick: pf.wheelHeld ? { x: pf.stickX, y: pf.stickY } : null,
      usePressed: this.useLatch || pp('Y') || (tp('weapon') && this.useAvailable),
      linePressed: this.lineLatch || tp('line') || (pp('LB') && this.lineOnPad),
      meleePressed: this.meleeLatch || tp('blade') || (pp('RB') && this.bladeOnPad),
      meleeHeld: this.rightDown || this.keys.has(MELEE) || this.touch.isHeld('blade') || (pf.rbHeld && this.bladeOnPad),
    };
    this.jumpLatch = this.fireLatch = this.useLatch = this.meleeLatch = this.lineLatch = this.slideLatch = this.muteLatch = this.viewLatch = this.shoulderLatch = false;
    this.lookX = this.lookY = 0;
    this.weaponStep = 0;
    this.weaponKey = null;
    return f;
  }
}
