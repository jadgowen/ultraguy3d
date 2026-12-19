// Game pads, through the browser's Gamepad API (any pad the browser maps to the "standard" layout:
// Xbox, PlayStation, Switch Pro and most others). PadReader turns a pad's sticks and buttons into
// what the game uses; it's plain logic, so it's tested with made-up pads.
//
//   left stick: move            right stick: look          A: jump        B / L3: slide
//   RT / X: fire (hold: charge) LB / RB: weapon -/+        LT (hold): weapon wheel (aim with the right stick)
//   Start: pause                Back: first / third person R3: swap shoulders
//   menus: D-pad or left stick to move, A to choose, B to go back, Start to start or resume

/** Button numbers in the standard layout. */
export const BTN = {
  A: 0, B: 1, X: 2, Y: 3,
  LB: 4, RB: 5, LT: 6, RT: 7,
  BACK: 8, START: 9, L3: 10, R3: 11,
  UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
} as const;

export const STICK_DEAD = 0.15; // stick drift below this is ignored
const TRIGGER_ON = 0.4; // a trigger counts as held past this

/** What the browser gives for a pad (the parts we use), so tests can make their own. */
export interface PadLike {
  /** The browser's name for it (says DualSense for a PS5 pad). */
  id?: string;
  connected: boolean;
  mapping: string;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
  vibrationActuator?: { playEffect?: (type: string, params: object) => Promise<unknown> } | null;
}

/**
 * A stick's reading with the drift cut out: nothing inside the dead zone, then 0..1 from its edge, so
 * the slightest push past it is a slow creep rather than a jump.
 */
export function deadzone(x: number, y: number, dead = STICK_DEAD): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len <= dead) return { x: 0, y: 0 };
  const k = Math.min(1, (len - dead) / (1 - dead)) / len;
  return { x: x * k, y: y * k };
}

/** Look speed from the right stick: gentle near the middle for aiming, fast at the edge for turning. */
export function lookCurve(v: number): number {
  return Math.sign(v) * Math.abs(v) ** 2;
}

export interface PadFrame {
  /** -1..1 each; z is forward. */
  moveX: number;
  moveZ: number;
  /** Turn this frame, radians (already scaled by look speed and time). */
  lookX: number;
  lookY: number;
  /** The right stick itself (for the weapon wheel). */
  stickX: number;
  stickY: number;
  jumpHeld: boolean;
  fireHeld: boolean;
  wheelHeld: boolean;
  /** RB held (the Edge Blade, once you have it). */
  rbHeld: boolean;
  /** Buttons held right now. */
  held: Set<keyof typeof BTN>;
  /** Presses this frame (each once). */
  pressed: Set<keyof typeof BTN | 'fire' | 'slide' | 'menuUp' | 'menuDown' | 'menuLeft' | 'menuRight'>;
}

/** Turn speed at full tilt, radians per second, at look speed 5 (the setting scales it). */
export const PAD_TURN = 3.2;

export class PadReader {
  private prev = new Set<string>();
  private prevMenu = { x: 0, y: 0 };
  /** Index of the pad in use (the last one anyone touched). */
  private active = -1;
  connected = false;

  /** The pad to read: the one last used, else the first connected one. */
  pick(pads: readonly (PadLike | null)[]): PadLike | null {
    let found: PadLike | null = null;
    pads.forEach((p, i) => {
      if (!p?.connected) return;
      const used = p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.5);
      if (used) this.active = i;
      if (!found) found = p;
    });
    const active = this.active >= 0 ? pads[this.active] : null;
    return active?.connected ? active : found;
  }

  /** One frame of a pad. `turn` is radians per second at full tilt (the look speed setting). */
  read(pad: PadLike | null, dt: number, turn = PAD_TURN): PadFrame {
    const frame: PadFrame = { moveX: 0, moveZ: 0, lookX: 0, lookY: 0, stickX: 0, stickY: 0, jumpHeld: false, fireHeld: false, wheelHeld: false, rbHeld: false, held: new Set(), pressed: new Set() };
    this.connected = !!pad;
    if (!pad) {
      this.prev.clear();
      return frame;
    }
    const b = (i: number) => {
      const btn = pad.buttons[i];
      if (!btn) return false;
      return i === BTN.LT || i === BTN.RT ? btn.value > TRIGGER_ON || btn.pressed : btn.pressed;
    };
    const move = deadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const look = deadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    frame.moveX = move.x;
    frame.moveZ = -move.y; // stick up is negative
    frame.stickX = look.x;
    frame.stickY = look.y;
    frame.lookX = lookCurve(look.x) * turn * dt;
    frame.lookY = lookCurve(look.y) * turn * dt;
    frame.jumpHeld = b(BTN.A);
    frame.fireHeld = b(BTN.RT) || b(BTN.X);
    frame.wheelHeld = b(BTN.LT);
    frame.rbHeld = b(BTN.RB);

    // Presses: down now, not last frame
    const now = new Set<string>();
    for (const [name, i] of Object.entries(BTN)) if (b(i)) now.add(name);
    frame.held = now as Set<keyof typeof BTN>;
    for (const name of now) if (!this.prev.has(name)) frame.pressed.add(name as keyof typeof BTN);
    if (frame.pressed.has('RT') || frame.pressed.has('X')) frame.pressed.add('fire');
    if (frame.pressed.has('B') || frame.pressed.has('L3')) frame.pressed.add('slide');
    this.prev = now;

    // Menus: the D-pad, or the left stick pushed past halfway (once per push)
    const mx = Math.abs(pad.axes[0] ?? 0) > 0.6 ? Math.sign(pad.axes[0]) : 0;
    const my = Math.abs(pad.axes[1] ?? 0) > 0.6 ? Math.sign(pad.axes[1]) : 0;
    if (frame.pressed.has('UP') || (my < 0 && this.prevMenu.y >= 0)) frame.pressed.add('menuUp');
    if (frame.pressed.has('DOWN') || (my > 0 && this.prevMenu.y <= 0)) frame.pressed.add('menuDown');
    if (frame.pressed.has('LEFT') || (mx < 0 && this.prevMenu.x >= 0)) frame.pressed.add('menuLeft');
    if (frame.pressed.has('RIGHT') || (mx > 0 && this.prevMenu.x <= 0)) frame.pressed.add('menuRight');
    this.prevMenu = { x: mx, y: my };
    return frame;
  }
}

/** OPTIONS > VIBRATION (main.ts keeps it in step with the settings). */
let rumbling = true;
export function setRumble(on: boolean): void {
  rumbling = on;
}

/** A short rumble, if the pad can (strong 0..1 is the low, heavy motor; weak the high, buzzy one). */
export function rumble(pad: PadLike | null, ms: number, strong: number, weak: number): void {
  if (!rumbling) return;
  void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch(() => {});
}
