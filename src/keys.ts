// The keyboard's bindings: which keys do what, changeable in OPTIONS > CONTROLS and kept with the settings.
// Each action has up to two keys; a key belongs to one action at a time (binding it somewhere takes it off
// wherever it was). The mouse buttons, number keys and Esc stay fixed. Pure.

export type Action =
  | 'forward' | 'back' | 'left' | 'right'
  | 'jump' | 'fire' | 'slide' | 'use'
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
  { id: 'fire', label: 'FIRE (HOLD TO CHARGE)' },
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
  fire: ['KeyJ', 'KeyF'],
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

/** Fills in anything missing or broken with the defaults; drops duplicates (first action listed keeps a key). */
export function cleanKeys(raw: unknown): Bindings {
  const r = (raw && typeof raw === 'object' ? raw : null) as Partial<Record<Action, unknown>> | null;
  if (!r) return defaultKeys();
  const out = {} as Bindings;
  const taken = new Set<string>();
  for (const { id } of ACTIONS) {
    const v = r[id];
    const list = Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string' && !!c && !reserved(c)) : [...DEFAULT_KEYS[id]];
    out[id] = list.filter((c) => !taken.has(c)).slice(0, MAX_KEYS);
    for (const c of out[id]) taken.add(c);
  }
  return out;
}

/**
 * Puts `code` in `action`'s slot (0 or 1), taking it off any other action that had it. Returns the action
 * it was taken from, if any (the menu says so).
 */
export function bind(keys: Bindings, action: Action, slot: number, code: string): Action | null {
  if (reserved(code)) return null;
  let from: Action | null = null;
  for (const { id } of ACTIONS) {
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

/** Clears `action`'s key in `slot`. */
export function unbind(keys: Bindings, action: Action, slot: number): void {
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
