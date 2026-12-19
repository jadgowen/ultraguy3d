// The bindings: which keys, and which pad buttons, do what. Changeable in OPTIONS > CONTROLS and kept with
// the settings. Each action has up to two; a key (or button) belongs to one action at a time (binding it
// somewhere takes it off wherever it was). The mouse buttons, number keys, Esc and the pad's START stay
// fixed, and so do the menus' own pad controls (D-pad, A, B). Pure.

export type Action =
  | 'forward' | 'back' | 'left' | 'right'
  | 'jump' | 'fire' | 'blast' | 'ultra' | 'inspect' | 'slide' | 'use'
  | 'blade' | 'line'
  | 'prevWeapon' | 'nextWeapon' | 'wheel'
  | 'view' | 'shoulder' | 'mute';

export type Bindings = Record<Action, string[]>;

/** In the order the CONTROLS screen lists them, with what they're called there. */
export const ACTIONS: { id: Action; label: string }[] = [
  { id: 'forward', label: 'MOVE FORWARD' },
  { id: 'back', label: 'MOVE BACK' },
  { id: 'left', label: 'MOVE LEFT' },
  { id: 'right', label: 'MOVE RIGHT' },
  { id: 'jump', label: 'JUMP' },
  { id: 'fire', label: 'FIRE (HOLD: AUTOMATIC)' },
  { id: 'blast', label: 'ULTRA BLAST' },
  { id: 'ultra', label: 'OVERDRIVE (WHEN IT\'S FULL)' },
  { id: 'inspect', label: 'LOOK OVER THE CANNON' },
  { id: 'slide', label: 'SLIDE' },
  { id: 'use', label: 'TALK / USE (ELSE NEXT WEAPON)' },
  { id: 'blade', label: 'EDGE BLADE' },
  { id: 'line', label: 'RAY LINE' },
  { id: 'prevWeapon', label: 'PREVIOUS WEAPON' },
  { id: 'nextWeapon', label: 'NEXT WEAPON' },
  { id: 'wheel', label: 'WEAPON WHEEL (HOLD)' },
  { id: 'view', label: 'FIRST / THIRD PERSON' },
  { id: 'shoulder', label: 'SWAP SHOULDER' },
  { id: 'mute', label: 'SOUND ON / OFF' },
];

export const MAX_KEYS = 2;

export const DEFAULT_KEYS: Bindings = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
  fire: ['KeyJ'],
  blast: ['KeyF'],
  ultra: ['KeyZ'],
  inspect: ['KeyT'],
  slide: ['ShiftLeft', 'KeyC'],
  use: ['KeyE'],
  blade: ['KeyR'],
  line: ['KeyG'],
  prevWeapon: ['KeyQ'],
  nextWeapon: [],
  wheel: ['Tab'],
  view: ['KeyV'],
  shoulder: ['KeyX'],
  mute: ['KeyM'],
};

/** Keys that can't be bound: Esc pauses, and the number keys pick weapons. */
export function reserved(code: string): boolean {
  return code === 'Escape' || /^Digit[0-9]$/.test(code);
}

export const defaultKeys = (): Bindings => Object.fromEntries(ACTIONS.map((a) => [a.id, [...DEFAULT_KEYS[a.id]]])) as Bindings;

function cleanAny<A extends string>(raw: unknown, order: readonly { id: A }[], defaults: Record<A, string[]>, isReserved: (c: string) => boolean, valid: (c: string) => boolean): Record<A, string[]> {
  const r = (raw && typeof raw === 'object' ? raw : null) as Partial<Record<A, unknown>> | null;
  const out = {} as Record<A, string[]>;
  const taken = new Set<string>();
  for (const { id } of order) {
    const v = r?.[id];
    const list = Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string' && valid(c) && !isReserved(c)) : [...defaults[id]];
    out[id] = list.filter((c) => !taken.has(c)).slice(0, MAX_KEYS);
    for (const c of out[id]) taken.add(c);
  }
  return out;
}

function bindAny<A extends string>(keys: Record<A, string[]>, order: readonly { id: A }[], action: A, slot: number, code: string, isReserved: (c: string) => boolean): A | null {
  if (isReserved(code)) return null;
  let from: A | null = null;
  for (const { id } of order) {
    const i = keys[id].indexOf(code);
    if (i >= 0 && !(id === action && i === slot)) {
      keys[id].splice(i, 1);
      if (id !== action) from = id;
    }
  }
  const list = keys[action];
  if (slot < list.length) list[slot] = code;
  else list.push(code);
  keys[action] = list.slice(0, MAX_KEYS);
  return from;
}

/** Fills in anything missing or broken with the defaults; drops duplicates (first action listed keeps a key). */
export function cleanKeys(raw: unknown): Bindings {
  return cleanAny(newAction(newAction(newAction(raw, 'blast', DEFAULT_KEYS.blast), 'ultra', DEFAULT_KEYS.ultra), 'inspect', DEFAULT_KEYS.inspect), ACTIONS, DEFAULT_KEYS, reserved, (c) => !!c);
}

/**
 * Bindings saved before an action existed: it gets its defaults, taken off whatever had them (F and pad X were
 * a second FIRE before the Ultra Blast had its own button).
 */
function newAction(raw: unknown, action: string, defaults: readonly string[]): unknown {
  if (!raw || typeof raw !== 'object' || action in raw) return raw;
  const r = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) out[k] = Array.isArray(v) ? v.filter((c) => !defaults.includes(c)) : v;
  out[action] = [...defaults];
  return out;
}

/**
 * Puts `code` in `action`'s slot (0 or 1), taking it off any other action that had it. Returns the action
 * it was taken from, if any (the menu says so).
 */
export function bind(keys: Bindings, action: Action, slot: number, code: string): Action | null {
  return bindAny(keys, ACTIONS, action, slot, code, reserved);
}

/** Clears an action's key (or button) in `slot`. */
export function unbind<A extends string>(keys: Record<A, string[]>, action: A, slot: number): void {
  keys[action].splice(slot, 1);
}

/** Which action this key does (or null). */
export function actionOf(keys: Bindings, code: string): Action | null {
  for (const { id } of ACTIONS) if (keys[id].includes(code)) return id;
  return null;
}

const NAMES: Record<string, string> = {
  Space: 'SPACE', Tab: 'TAB', Enter: 'ENTER', Backspace: 'BACKSPACE', CapsLock: 'CAPS LOCK',
  ShiftLeft: 'L SHIFT', ShiftRight: 'R SHIFT', ControlLeft: 'L CTRL', ControlRight: 'R CTRL',
  AltLeft: 'L ALT', AltRight: 'R ALT', MetaLeft: 'L CMD', MetaRight: 'R CMD',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
};

/** A key as the player knows it: 'KeyW' is W, 'ShiftLeft' is L SHIFT. */
export function keyName(code: string): string {
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6).toUpperCase()}`;
  return code.toUpperCase();
}

/** An action's keys, for hints: 'R', or 'W / ↑', or '—' if it has none. */
export function keysFor(keys: Bindings, action: Action): string {
  return keys[action].length ? keys[action].map(keyName).join(' / ') : '—';
}

// --- The pad ---

/** Buttons by their standard-layout names (see BTN in gamepad.ts). */
export const PAD_BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'BACK', 'START', 'L3', 'R3', 'UP', 'DOWN', 'LEFT', 'RIGHT'] as const;
export type PadButton = (typeof PAD_BUTTONS)[number];

export type PadAction = 'jump' | 'fire' | 'blast' | 'ultra' | 'inspect' | 'slide' | 'use' | 'blade' | 'line' | 'prevWeapon' | 'nextWeapon' | 'wheel' | 'view' | 'shoulder';
export type PadBindings = Record<PadAction, string[]>;

export const PAD_ACTIONS: { id: PadAction; label: string }[] = [
  { id: 'jump', label: 'JUMP' },
  { id: 'fire', label: 'FIRE (HOLD: AUTOMATIC)' },
  { id: 'blast', label: 'ULTRA BLAST' },
  { id: 'ultra', label: 'OVERDRIVE (WHEN IT\'S FULL)' },
  { id: 'inspect', label: 'LOOK OVER THE CANNON' },
  { id: 'slide', label: 'SLIDE' },
  { id: 'use', label: 'TALK / USE' },
  { id: 'blade', label: 'EDGE BLADE (NEXT WEAPON BEFORE IT)' },
  { id: 'line', label: 'RAY LINE (PREVIOUS WEAPON BEFORE IT)' },
  { id: 'prevWeapon', label: 'PREVIOUS WEAPON' },
  { id: 'nextWeapon', label: 'NEXT WEAPON' },
  { id: 'wheel', label: 'WEAPON WHEEL (HOLD)' },
  { id: 'view', label: 'FIRST / THIRD PERSON' },
  { id: 'shoulder', label: 'SWAP SHOULDER' },
];

export const DEFAULT_PAD: PadBindings = {
  jump: ['A'],
  fire: ['RT'],
  blast: ['X'],
  ultra: ['UP'],
  inspect: ['DOWN'],
  slide: ['B', 'L3'],
  use: ['Y'],
  blade: ['RB'],
  line: ['LB'],
  prevWeapon: ['LEFT'],
  nextWeapon: ['RIGHT'],
  wheel: ['LT'],
  view: ['BACK'],
  shoulder: ['R3'],
};

/** START always pauses. */
export const padReserved = (b: string) => b === 'START';

export const defaultPad = (): PadBindings => Object.fromEntries(PAD_ACTIONS.map((a) => [a.id, [...DEFAULT_PAD[a.id]]])) as PadBindings;

export function cleanPad(raw: unknown): PadBindings {
  return cleanAny(newAction(newAction(newAction(raw, 'blast', DEFAULT_PAD.blast), 'ultra', DEFAULT_PAD.ultra), 'inspect', DEFAULT_PAD.inspect), PAD_ACTIONS, DEFAULT_PAD, padReserved, (c) => (PAD_BUTTONS as readonly string[]).includes(c));
}

export function bindPad(pad: PadBindings, action: PadAction, slot: number, button: string): PadAction | null {
  return bindAny(pad, PAD_ACTIONS, action, slot, button, padReserved);
}

/** Which kind of pad, for naming its buttons the way they're printed on it. */
export type PadKind = 'xbox' | 'playstation';

/** Sony pads (DualSense, DualShock) say so in their id, or by Sony's USB vendor number. */
export function padKindOf(id: string | undefined): PadKind {
  return id && /dualsense|dualshock|playstation|054c/i.test(id) ? 'playstation' : 'xbox';
}

const PS_NAMES: Record<string, string> = {
  A: '✕ CROSS', B: '○ CIRCLE', X: '□ SQUARE', Y: '△ TRIANGLE', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2',
  BACK: 'CREATE', START: 'OPTIONS', L3: 'L3', R3: 'R3',
};
const PAD_NAMES: Record<string, string> = { UP: 'D-PAD ↑', DOWN: 'D-PAD ↓', LEFT: 'D-PAD ←', RIGHT: 'D-PAD →', BACK: 'VIEW', START: 'MENU' };

/** A pad button as printed on this kind of pad. */
export function padName(button: string, kind: PadKind = 'xbox'): string {
  return (kind === 'playstation' ? PS_NAMES[button] : undefined) ?? PAD_NAMES[button] ?? button;
}
