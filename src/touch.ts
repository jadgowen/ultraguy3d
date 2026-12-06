// Phone and tablet controls, like the 2D game's arena layout: a floating stick under the left thumb
// (appears where you touch), drag anywhere on the right to look, and FIRE (hold: automatic; drag on
// it to aim), BLAST (the Ultra Blast), JUMP, SLIDE, WPN and pause buttons. TouchState is plain logic (unit tested);
// mountTouch() wires up the DOM.

export type TouchButton = 'fire' | 'blast' | 'jump' | 'slide' | 'weapon' | 'pause' | 'blade' | 'line';

/** The stick for a thumb at (dx, dy) from where it landed: each axis -1..1, length capped at 1, small dead zone. */
export function stickAxes(dx: number, dy: number, r: number): { x: number; y: number } {
  const len = Math.hypot(dx, dy);
  if (len < r * 0.12) return { x: 0, y: 0 };
  const k = Math.min(1, len / r) / len;
  return { x: dx * k, y: dy * k };
}

export class TouchState {
  /** Analog stick, -1..1 per axis (y down = back); `on` while a thumb is on it. */
  stick = { x: 0, y: 0, on: false };
  private lookX = 0;
  private lookY = 0;
  private readonly held = new Set<TouchButton>();
  private readonly pressed = new Set<TouchButton>();
  /** True once anyone has touched the screen. */
  used = false;

  down(b: TouchButton): void {
    this.used = true;
    if (!this.held.has(b)) this.pressed.add(b);
    this.held.add(b);
  }

  up(b: TouchButton): void {
    this.held.delete(b);
  }

  look(dx: number, dy: number): void {
    this.lookX += dx;
    this.lookY += dy;
  }

  isHeld(b: TouchButton): boolean {
    return this.held.has(b);
  }

  /** What happened since the last read: presses (each once) and the look drag. */
  read(): { pressed: Set<TouchButton>; lookX: number; lookY: number } {
    const out = { pressed: new Set(this.pressed), lookX: this.lookX, lookY: this.lookY };
    this.pressed.clear();
    this.lookX = this.lookY = 0;
    return out;
  }

  /** Lets go of everything (pause, lost focus). */
  reset(): void {
    this.held.clear();
    this.pressed.clear();
    this.stick = { x: 0, y: 0, on: false };
    this.lookX = this.lookY = 0;
  }
}

const STICK_RADIUS = 60; // CSS px a thumb moves for full speed

/** Builds the on-screen controls inside `root` and feeds `state`. */
export function mountTouch(root: HTMLElement, state: TouchState): void {
  root.innerHTML = `
    <div class="zone move"></div>
    <div class="zone look"></div>
    <div class="stick"><div class="knob"></div></div>
    <button class="tb fire" data-b="fire">FIRE</button>
    <button class="tb blast" data-b="blast">BLAST</button>
    <button class="tb jump" data-b="jump">JUMP</button>
    <button class="tb slide" data-b="slide">SLIDE</button>
    <button class="tb weapon" data-b="weapon">WPN</button>
    <button class="tb blade" data-b="blade">CUT</button>
    <button class="tb line" data-b="line">LINE</button>
    <button class="tb pause" data-b="pause">II</button>`;
  const stick = root.querySelector<HTMLDivElement>('.stick')!;
  const knob = root.querySelector<HTMLDivElement>('.knob')!;

  // What each finger is doing, by pointer id.
  type Finger = { kind: 'stick'; x0: number; y0: number } | { kind: 'look'; x: number; y: number } | { kind: 'button'; b: TouchButton; x: number; y: number };
  const fingers = new Map<number, Finger>();

  const release = (id: number) => {
    const f = fingers.get(id);
    if (!f) return;
    fingers.delete(id);
    if (f.kind === 'stick') {
      state.stick = { x: 0, y: 0, on: false };
      stick.classList.remove('on');
    }
    if (f.kind === 'button') {
      state.up(f.b);
      root.querySelector(`[data-b="${f.b}"]`)?.classList.remove('held');
    }
  };

  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    state.used = true;
    const el = e.target as HTMLElement;
    const b = el.dataset.b as TouchButton | undefined;
    if (b) {
      fingers.set(e.pointerId, { kind: 'button', b, x: e.clientX, y: e.clientY });
      state.down(b);
      el.classList.add('held');
    } else if (el.classList.contains('move')) {
      fingers.set(e.pointerId, { kind: 'stick', x0: e.clientX, y0: e.clientY });
      state.stick = { x: 0, y: 0, on: true };
      stick.style.left = `${e.clientX}px`;
      stick.style.top = `${e.clientY}px`;
      knob.style.transform = 'translate(-50%, -50%)';
      stick.classList.add('on');
    } else {
      fingers.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY });
    }
    // Keep getting this finger's moves even if it slides off its button (can throw if the
    // browser has already dropped the pointer; the finger still works without it).
    try {
      root.setPointerCapture?.(e.pointerId);
    } catch {
      /* fine */
    }
  });

  root.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (f.kind === 'stick') {
      const a = stickAxes(e.clientX - f.x0, e.clientY - f.y0, STICK_RADIUS);
      state.stick = { x: a.x, y: a.y, on: true };
      knob.style.transform = `translate(calc(-50% + ${a.x * STICK_RADIUS}px), calc(-50% + ${a.y * STICK_RADIUS}px))`;
    } else {
      // Looking: the right side, and dragging on FIRE (aim while you shoot) or JUMP.
      if (f.kind === 'button' && f.b !== 'fire' && f.b !== 'jump') return;
      state.look(e.clientX - f.x, e.clientY - f.y);
      f.x = e.clientX;
      f.y = e.clientY;
    }
  });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    root.addEventListener(type, (e) => release(e.pointerId));
  }
  root.addEventListener('contextmenu', (e) => e.preventDefault());
}
