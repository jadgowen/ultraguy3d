// REDUCE FLASHING (OPTIONS): nothing blinks faster than about two and a half times a second (three's the line for
// what can set off a seizure). Every light that blinks or throbs asks here how fast it may, so what it's telling
// you (it's about to fire, it's about to go) is still told.
export const calm = { on: false, /** How much the view shakes, 0 to 1 (OPTIONS' SCREEN SHAKE). */ shake: 1 };
/** The most changes a second (on, off: half as many blinks), and the fastest throb (radians a second). */
export const CALM = { beats: 5, throb: 14, bloom: 0.45 };

/** Counts up `hz` times a second: `beat(time, 20) % 2` blinks. */
export function beat(time: number, hz: number): number {
  return Math.floor(time * (calm.on ? Math.min(hz, CALM.beats) : hz));
}
/** A throb, -1 to 1. */
export function throb(time: number, rate: number): number {
  return Math.sin(time * (calm.on ? Math.min(rate, CALM.throb) : rate));
}
/** A flicker: now and then (one frame in 1/`p`); never, kept calm. */
export const flick = (p: number): boolean => !calm.on && Math.random() < p;
/** Noise, 0 to 1, new each frame; kept calm, its middle. */
export const noise = (): number => (calm.on ? 0.5 : Math.random());
