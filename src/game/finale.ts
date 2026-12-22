// How the bosses go. For a few seconds after the last hit it's a film: you stand where you are, nothing can hurt you,
// and the camera shows it come apart in its own way (src/render/finale.ts). JUMP cuts it short, once you've seen the start.
// This is only how long each lasts, and when it breaks; tested in tests/finale.test.ts.
import type { BossKind } from './boss';

export interface FinaleTime {
  /** How long it's dying, seconds (its `dyingTime`). */
  time: number;
  /** When it comes apart. */
  breakAt: number;
}

/** Those with one. (SPLINE's is its last line, straight through its head; you're still riding.) */
export const FINALE: Partial<Record<BossKind, FinaleTime>> = {
  // Its spring winds itself up, tighter, tighter; and off it goes
  vertex: { time: 5.4, breakAt: 2.3 },
  // One white line. He doesn't know yet
  edge: { time: 6, breakAt: 3.6 },
  // Its light goes in, and in, and then out
  face: { time: 5.6, breakAt: 2.4 },
  // It looks at everything at once
  ray: { time: 5.6, breakAt: 2.5 },
  // The wind takes it
  fog: { time: 5.6, breakAt: 1.6 },
  // Every face goes the way it always said it would
  normal: { time: 5.2, breakAt: 2.1 },
  // Out of bounds
  clip: { time: 5.4, breakAt: 2.2 },
  // Plate by plate
  depth: { time: 5.8, breakAt: 0.9 },
  // One loose end, pulled
  mesh: { time: 6, breakAt: 1.8 },
  // Every size at once, then none
  scale: { time: 5, breakAt: 2.4 },
  // From here, it's a line. From here, a dot
  vantage: { time: 5.4, breakAt: 2.2 },
  // The lens comes off; and there it all is
  cull: { time: 8.5, breakAt: 2.6 },
};

/** Its last second: the camera's on its way back to you. */
export const HAND_BACK = 1;
/** How far in before you can skip it. */
export const SKIP_AFTER = 1;
