// Player settings (the OPTIONS menu), kept in localStorage. Pure apart from load/store.
import { type Bindings, type PadBindings, cleanKeys, cleanPad, defaultKeys, defaultPad } from './keys';

export interface Settings {
  /** 0..10 */
  music: number;
  /** 0..10 */
  sfx: number;
  /** Mouse look speed, 1..10 (5 is the default feel). */
  mouseSpeed: number;
  /** Game pad (right stick) look speed, 1..10. */
  padSpeed: number;
  invertY: boolean;
  /** Field of view in degrees. */
  fov: number;
  /** Game pads: shots bend a little toward an enemy near the crosshair, and looking slows over one. */
  aimAssist: boolean;
  /** Over-the-shoulder view instead of first person (V switches in play). */
  thirdPerson: boolean;
  /** Third person: camera over the left shoulder instead of the right (X switches in play). */
  leftShoulder: boolean;
  /** Numbers that pop off what you hit (CRITs in gold). */
  damageNumbers: boolean;
  /** The pad rumbles (hits, kills, OVERDRIVE, getting hurt). */
  vibration: boolean;
  /** Glowing things glow (src/render/post.ts). */
  bloom: boolean;
  /** A thin dark line round shapes (src/render/post.ts). */
  outlines: boolean;
  /** Streaks round the edge of the view at speed. */
  speedLines: boolean;
  /** The keyboard's bindings (OPTIONS > CONTROLS). */
  keys: Bindings;
  /** The pad's bindings (OPTIONS > CONTROLS). */
  pad: PadBindings;
  /** Which version of the defaults these were saved under (2: third person became the default). */
  v: number;
}

export const DEFAULTS: Settings = {
  music: 7,
  sfx: 8,
  mouseSpeed: 5,
  padSpeed: 5,
  invertY: false,
  fov: 75,
  aimAssist: true,
  thirdPerson: true, // over the shoulder; first person is an option
  leftShoulder: false,
  damageNumbers: true,
  vibration: true,
  bloom: true,
  outlines: true,
  speedLines: true,
  keys: defaultKeys(),
  pad: defaultPad(),
  v: 2,
};

/** The on/off settings (shown as toggles). */
export type ToggleKey = 'invertY' | 'aimAssist' | 'thirdPerson' | 'leftShoulder' | 'damageNumbers' | 'vibration' | 'bloom' | 'outlines' | 'speedLines';

/** What each setting's range is, for the menu's sliders. */
export const RANGES = {
  music: [0, 10, 1],
  sfx: [0, 10, 1],
  mouseSpeed: [1, 10, 1],
  padSpeed: [1, 10, 1],
  fov: [60, 100, 5],
} as const;

const KEY = 'ultraguy3d.settings';

/** Fills in anything missing or out of range with the defaults (old or hand-edited saves). */
export function clean(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>;
  const num = (k: keyof typeof RANGES) => {
    const v = r[k];
    const [lo, hi] = RANGES[k];
    return typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : DEFAULTS[k];
  };
  const bool = (k: ToggleKey) => (typeof r[k] === 'boolean' ? (r[k] as boolean) : DEFAULTS[k]);
  return {
    music: num('music'),
    sfx: num('sfx'),
    mouseSpeed: num('mouseSpeed'),
    padSpeed: num('padSpeed'),
    fov: num('fov'),
    invertY: bool('invertY'),
    aimAssist: bool('aimAssist'),
    // Saved before third person was the default: it is now (once; after that, what you pick stays)
    thirdPerson: r.v === 2 ? bool('thirdPerson') : true,
    leftShoulder: bool('leftShoulder'),
    damageNumbers: bool('damageNumbers'),
    vibration: bool('vibration'),
    bloom: bool('bloom'),
    outlines: bool('outlines'),
    speedLines: bool('speedLines'),
    keys: cleanKeys(r.keys),
    pad: cleanPad(r.pad),
    v: 2,
  };
}

/** Radians of turn per pixel of mouse movement. Speed 5 is the original 0.0022. */
export function mouseSensitivity(s: Settings): number {
  return 0.0022 * Math.pow(1.25, s.mouseSpeed - 5);
}

/** The right stick's turn rate at full tilt, radians per second. Speed 5 is PAD_TURN. */
export function padTurnRate(s: Settings): number {
  return 3.2 * Math.pow(1.25, s.padSpeed - 5);
}

export function loadSettings(): Settings {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return clean({});
  }
}

export function storeSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // No storage: the settings last until the page closes.
  }
}
