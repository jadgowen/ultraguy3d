// Keyboard + mouse with pointer lock, merged with the game pad. Edges (jump, fire) are
// latched until the game reads them.
import { PAD_TURN, type PadFrame, type PadLike, PadReader } from './gamepad';
import { type Action, type Bindings, type PadAction, type PadBindings, type PadKind, actionOf, padKindOf } from './keys';

export interface FrameInput {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpPressed: boolean;
  fireHeld: boolean;
  firePressed: boolean;
  /** The Ultra Blast's button went down. */
  blastPressed: boolean;
  /** ...and is held (the UltraGlider: hold it to lock on). */
  blastHeld: boolean;
  lookX: number;
  lookY: number;
  /** Q/E and the mouse wheel: weapons to step through (-1 back, +1 forward). */
  weaponStep: number;
  /** Number key pressed (1 = Ultra Gun, 2.. = wheel order), or null. */
  weaponKey: number | null;
  /** Tab held: the weapon wheel is open. */
  wheelHeld: boolean;
  slidePressed: boolean;
  /** The slide's button held (the UltraGlider's boost). */
  slideHeld: boolean;
  /** M: sound on/off. */
  mutePressed: boolean;
  /** Pause (the pad's START; Esc is handled by the pointer lock). */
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
  /** E or pad Y with something in reach: talk to it, use it. */
  usePressed: boolean;
  /** The Edge Blade: R, a mouse side button or pad RB (once you have it). */
  meleePressed: boolean;
  meleeHeld: boolean;
  /** The Ray Line: G, the middle mouse button or pad LB (once you have it). */
  linePressed: boolean;
  /** OVERDRIVE: Z or pad D-pad up. */
  ultraPressed: boolean;
  /** Look over the cannon: T or pad D-pad down. */
  inspectPressed: boolean;
}


export class Input {
  private readonly keys = new Set<string>();
  private jumpLatch = false;
  private slideLatch = false;
  private muteLatch = false;
  private viewLatch = false;
  private shoulderLatch = false;
  private fireLatch = false;
  private blastLatch = false;
  private useLatch = false;
  private meleeLatch = false;
  private lineLatch = false;
  private ultraLatch = false;
  private inspectLatch = false;
  private mouseDown = false;
  private rightDown = false;
  /** The right mouse button, held. */
  private blastDown = false;
  private lookX = 0;
  private lookY = 0;
  private weaponStep = 0;
  private weaponKey: number | null = null;
  private wheelTicks = 0;
  locked = false;
  readonly pad = new PadReader();
  /** This frame's pad reading (menus read their presses from it). */
  padFrame: PadFrame | null = null;
  /** The pad in use, for rumble. */
  padDevice: PadLike | null = null;
  /** The pad was used more recently than the mouse and keyboard (aim assist is for pads). */
  padActive = false;
  /** The game is running (with or without pointer lock). */
  active = false;
  /** Something's in reach to talk to or use: E uses it instead of switching weapons. */
  useAvailable = false;
  /** He has the Edge Blade: pad RB swings it instead of stepping through weapons. */
  bladeOnPad = false;
  /** He has the Ray Line: pad LB fires it instead of stepping back through weapons. */
  lineOnPad = false;
  onLockChange: (locked: boolean) => void = () => {};
  /** Esc pressed while playing without pointer lock (with it, the browser handles Esc). */
  onPause: () => void = () => {};

  /** Menus are waiting for a key to bind: the game ignores key presses meanwhile. */
  capturing = false;

  /** Which kind of pad is in use (to name its buttons as they're printed). */
  padKind: PadKind = 'xbox';

  /** `bindings`, `padBindings`: the current bindings (they can change in OPTIONS while the game runs). */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly bindings: () => Bindings, private readonly padBindings: () => PadBindings) {
    addEventListener('keydown', (e) => {
      this.padActive = false;
      if (e.repeat || this.capturing) return;
      this.keys.add(e.code);
      const act = actionOf(this.bindings(), e.code);
      if (act === 'jump') this.jumpLatch = true;
      if (act === 'fire') this.fireLatch = true;
      if (act === 'blast') this.blastLatch = true;
      if (act === 'slide') this.slideLatch = true;
      if (act === 'mute') this.muteLatch = true;
      if (act === 'view') this.viewLatch = true;
      if (act === 'shoulder') this.shoulderLatch = true;
      if (act === 'blade') this.meleeLatch = true;
      if (act === 'line') this.lineLatch = true;
      if (act === 'ultra') this.ultraLatch = true;
      if (act === 'inspect') this.inspectLatch = true;
      // Keys the browser would use for itself (scrolling, focus), while playing
      if (act && (this.active || e.code === 'Space' || e.code.startsWith('Arrow') || act === 'wheel') && !e.metaKey && !e.ctrlKey) e.preventDefault();
      if (act === 'prevWeapon') this.weaponStep--;
      if (act === 'nextWeapon') this.weaponStep++;
      if (act === 'use') {
        if (this.useAvailable) this.useLatch = true;
        else this.weaponStep++;
      }
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit) this.weaponKey = Number(digit[1]);
      if (e.code === 'Escape' && this.active && !this.locked) this.onPause();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = this.rightDown = this.blastDown = false; });

    addEventListener('mousedown', (e) => {
      if (e.button === 1 && this.active) {
        e.preventDefault();
        this.lineLatch = true;
      }
      // Right mouse: the Ultra Blast. The thumb buttons: the Edge Blade (as R does)
      if (e.button === 2 && this.active) this.blastLatch = this.blastDown = true;
      if ((e.button === 3 || e.button === 4) && this.active) {
        e.preventDefault();
        this.rightDown = true;
        this.meleeLatch = true;
      }
      if (e.button !== 0 || !this.active) return;
      this.mouseDown = true;
      this.fireLatch = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.blastDown = false;
      if (e.button === 3 || e.button === 4) this.rightDown = false;
    });
    addEventListener('mousemove', (e) => {
      if (e.movementX || e.movementY) this.padActive = false;
      // Locked: every movement looks. Not locked: only while a button is held (drag to look).
      if (!this.active || (!this.locked && e.buttons === 0 && !this.held('wheel'))) return;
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

  /** Is any key for this action held? */
  private held(action: Action): boolean {
    return this.bindings()[action].some((c) => this.keys.has(c));
  }

  /** Reads this frame's input and clears the one-shot edges and mouse movement. */
  /** `dt`: seconds since the last read (for the pad's look speed); `padTurn`: its turn rate at full tilt. */
  read(dt = 1 / 60, padTurn = PAD_TURN): FrameInput {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()] : [];
    const gp = this.pad.pick(pads as (PadLike | null)[]);
    const pf = (this.padFrame = this.pad.read(gp, dt, padTurn));
    this.padDevice = gp;
    if (gp) this.padKind = padKindOf(gp.id);
    const pp = (k: Parameters<typeof pf.pressed.has>[0]) => pf.pressed.has(k);
    const pb = this.padBindings();
    /** A pad action pressed this frame, or held. */
    const pa = (a: PadAction) => pb[a].some((b) => pf.pressed.has(b as never));
    const ph = (a: PadAction) => pb[a].some((b) => pf.held.has(b as never));
    const padMoving = pf.moveX !== 0 || pf.moveZ !== 0;
    if (padMoving || pf.lookX || pf.lookY || pf.pressed.size || pf.fireHeld) this.padActive = true;
    const f: FrameInput = {
      moveX: padMoving ? pf.moveX : (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0),
      moveZ: padMoving ? pf.moveZ : (this.held('forward') ? 1 : 0) - (this.held('back') ? 1 : 0),
      jumpHeld: this.held('jump') || ph('jump'),
      jumpPressed: this.jumpLatch || pa('jump'),
      fireHeld: this.mouseDown || this.held('fire') || ph('fire'),
      firePressed: this.fireLatch || pa('fire'),
      blastPressed: this.blastLatch || pa('blast'),
      blastHeld: this.blastDown || this.held('blast') || ph('blast'),
      lookX: this.lookX,
      lookY: this.lookY,
      weaponStep: this.weaponStep + (pa('nextWeapon') ? 1 : 0) - (pa('prevWeapon') ? 1 : 0) + (pa('blade') && !this.bladeOnPad ? 1 : 0) - (pa('line') && !this.lineOnPad ? 1 : 0),
      weaponKey: this.weaponKey,
      wheelHeld: this.held('wheel') || ph('wheel'),
      slidePressed: this.slideLatch || pa('slide'),
      slideHeld: this.held('slide') || ph('slide'),
      mutePressed: this.muteLatch,
      pausePressed: pp('START'),
      viewPressed: this.viewLatch || pa('view'),
      shoulderPressed: this.shoulderLatch || pa('shoulder'),
      padLookX: pf.lookX,
      padLookY: pf.lookY,
      wheelStick: ph('wheel') ? { x: pf.stickX, y: pf.stickY } : null,
      usePressed: this.useLatch || pa('use'),
      linePressed: this.lineLatch || (pa('line') && this.lineOnPad),
      ultraPressed: this.ultraLatch || pa('ultra'),
      inspectPressed: this.inspectLatch || pa('inspect'),
      meleePressed: this.meleeLatch || (pa('blade') && this.bladeOnPad),
      meleeHeld: this.rightDown || this.held('blade') || (ph('blade') && this.bladeOnPad),
    };
    this.jumpLatch = this.fireLatch = this.blastLatch = this.useLatch = this.meleeLatch = this.lineLatch = this.ultraLatch = this.inspectLatch = this.slideLatch = this.muteLatch = this.viewLatch = this.shoulderLatch = false;
    this.lookX = this.lookY = 0;
    this.weaponStep = 0;
    this.weaponKey = null;
    return f;
  }
}
