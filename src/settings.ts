// Player settings (the OPTIONS menu), kept in localStorage. Pure apart from load/store.
import { type Bindings, type PadBindings, cleanKeys, cleanPad, defaultKeys, defaultPad } from './keys';
import { COLOUR_HELP, type ColourHelp } from './render/colours';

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
  /** Fewer pixels when it can't keep up (src/render/sharp.ts). */
  autoRes: boolean;
  /** How much the view shakes, 0 (not at all) to 10 (as made). */
  shake: number;
  /** Nothing blinks fast, and what flashes is dimmer (src/render/calm.ts). */
  calm: boolean;
  /** Colours moved to where they can be told apart (src/render/colours.ts). */
  colours: ColourHelp;
  /** Frames a second at most (0: as fast as the screen goes). 60 divides the game's 120 steps a second evenly
   *  (two a frame), so everything moves evenly; an uneven rate (100) moves the world in uneven jumps. */
  frameCap: FrameCap;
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
  autoRes: true,
  shake: 10,
  calm: false,
  colours: 'off',
  frameCap: 60,
  keys: defaultKeys(),
  pad: defaultPad(),
  v: 2,
};

/** The frame-rate caps OPTIONS offers, in the order it cycles through them (0: off). */
export const FRAME_CAPS = [60, 30, 0] as const;
export type FrameCap = (typeof FRAME_CAPS)[number];

/** The on/off settings (shown as toggles). */
export type ToggleKey = 'invertY' | 'aimAssist' | 'thirdPerson' | 'leftShoulder' | 'damageNumbers' | 'vibration' | 'bloom' | 'outlines' | 'speedLines' | 'calm' | 'autoRes';

/** What each setting's range is, for the menu's sliders. */
export const RANGES = {
  music: [0, 10, 1],
  sfx: [0, 10, 1],
  mouseSpeed: [1, 10, 1],
  padSpeed: [1, 10, 1],
  fov: [60, 100, 5],
  shake: [0, 10, 1],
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
    autoRes: bool('autoRes'),
    shake: num('shake'),
    calm: bool('calm'),
    colours: COLOUR_HELP.includes(r.colours as ColourHelp) ? (r.colours as ColourHelp) : DEFAULTS.colours,
    frameCap: (FRAME_CAPS as readonly unknown[]).includes(r.frameCap) ? (r.frameCap as FrameCap) : DEFAULTS.frameCap,
    keys: cleanKeys(r.keys),
    pad: cleanPad(r.pad),
    v: 2,
  };
}

/**
 * Frame pacing: whether a display refresh at `now` (ms) should draw a frame, given when the last one was drawn.
 * Draws once a whole interval has (nearly) gone by: a quarter of an interval's slack, so a 120 Hz screen capped at
 * 60 draws every second refresh, and a 60 Hz screen every one, however the refreshes jitter.
 */
export function frameDue(cap: number, now: number, lastDrawn: number): boolean {
  if (!cap) return true;
  const interval = 1000 / cap;
  return now - lastDrawn >= interval * 0.75;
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
