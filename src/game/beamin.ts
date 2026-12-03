// Beaming in at the start of a mission (as in the 2D game): the world is there, and he isn't yet. READY
// blinks while you look round; then a beam drops onto the spot and he forms out of it. Nothing moves
// until he has (the sim isn't stepped), so a mission never opens with you already under fire. Pure logic.

export const BEAM_IN = {
  /** READY: the world's drawn, you can look round, nothing moves. */
  ready: 1.9,
  /** The beam falls onto the spot. */
  drop: 0.35,
  /** He forms out of it, with a flash. */
  form: 0.4,
};

export const BEAM_TOTAL = BEAM_IN.ready + BEAM_IN.drop + BEAM_IN.form;

export type BeamPhase = 'ready' | 'drop' | 'form' | 'done';

/** Where `t` seconds in is: the phase, and how far through it (0..1). */
export function beamPhase(t: number): { phase: BeamPhase; k: number } {
  if (t < BEAM_IN.ready) return { phase: 'ready', k: t / BEAM_IN.ready };
  if (t < BEAM_IN.ready + BEAM_IN.drop) return { phase: 'drop', k: (t - BEAM_IN.ready) / BEAM_IN.drop };
  if (t < BEAM_TOTAL) return { phase: 'form', k: (t - BEAM_IN.ready - BEAM_IN.drop) / BEAM_IN.form };
  return { phase: 'done', k: 1 };
}

/** Whether he's there to see yet (from the moment he forms). */
export const heroFormed = (t: number) => t >= BEAM_IN.ready + BEAM_IN.drop;

/** Whether the action's still held (nothing steps until he's fully formed). */
export const beamHolds = (t: number) => t < BEAM_TOTAL;

/** Which chapters beam in: the missions, and the prototype stages (null); not the story's walks. */
export const beamsIn = (chapter: string | null) => chapter === null || chapter.startsWith('mission');

// Beaming out, at the end of a mission (the last of the win's seconds): the column comes down round him,
// he goes up it in a flash, and it's gone after him. Then home, where he beams in again.
export const BEAM_OUT = {
  /** The column gathers round him. */
  gather: 0.9,
  /** He's gone: the light goes up after him. */
  lift: 0.5,
  /** Nothing left but the spot, a moment. */
  after: 0.3,
};

export const BEAM_OUT_TOTAL = BEAM_OUT.gather + BEAM_OUT.lift + BEAM_OUT.after;

/** Where `t` seconds into the beam-out is. */
export function beamOutPhase(t: number): { phase: 'gather' | 'lift' | 'gone'; k: number } {
  if (t < BEAM_OUT.gather) return { phase: 'gather', k: Math.max(0, t) / BEAM_OUT.gather };
  if (t < BEAM_OUT.gather + BEAM_OUT.lift) return { phase: 'lift', k: (t - BEAM_OUT.gather) / BEAM_OUT.lift };
  return { phase: 'gone', k: 1 };
}

/** Whether he's still there to see. */
export const heroStays = (t: number) => t < BEAM_OUT.gather;

/** Seconds into the beam-out, from what's left of the win (null: not yet). */
export const beamOutAt = (winLeft: number): number | null =>
  winLeft > 0 && winLeft <= BEAM_OUT_TOTAL ? BEAM_OUT_TOTAL - winLeft : null;

/** Which chapters beam out at the end, and home: the missions that go home (Mission 9 ends in the credits). */
export const beamsOut = (chapter: string | null) => chapter !== null && chapter.startsWith('mission') && chapter !== 'mission9';
