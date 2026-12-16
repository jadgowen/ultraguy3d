// RIVET'S WALKER (the walker mission, docs/story.md): a two-legged machine Rivet built out of the Hauler's
// scrap, for a fight too big for a man in a suit. In it, UltraGuy is big (about four metres), slow and heavy,
// armoured, and hits very hard:
//  - fire (held): its twin guns, the Ultra Gun's bolts (they heat, as ever);
//  - the blast button: its cannon, a heavy shell on a short reload (the Ultra Blast's, far quicker);
//  - the blade button: a stomp, a ring of shock round its feet that smashes small machines and staggers big ones;
//  - jump: a short hop on its thrusters (no double jump: it's two tonnes);
//  - its armour takes most of every hit.
// Pure: the sim keeps it (src/game/sim.ts), src/render/walker.ts draws it.
import { type Body, v3 } from './collision';

export const WALKER = {
  /** Its box, from the feet up (a lot bigger than you). */
  body: { lo: v3(-1.1, 0, -1.1), hi: v3(1.1, 4.2, 1.1) } as Body,
  /** The cockpit: where your eye is. */
  eye: 3.6,
  /** Where enemies aim (its middle). */
  chest: 2.6,
  /** How it moves: slow to start, slow to stop, a short hop. */
  runSpeed: 5.2,
  groundAccel: 22,
  groundDecel: 26,
  airAccel: 8,
  jumpSpeed: 9.5,
  stepUp: 1.05,
  /** Its armour: of every hit, you take this share. */
  armour: 0.35,
  /** The cannon: seconds between shells. */
  reload: 1.1,
  /** The stomp: reload, how far it reaches, what it does to machines, to a boss. */
  stomp: { reload: 2.2, radius: 6.5, damage: 6, boss: 3, reachUp: 3 },
  /** Anything of SCALE's shrunken town no taller than this (over her feet) she just walks through. */
  crush: 1.5,
  /** The camera, further back to fit it in. */
  boom: 2.6,
};

export interface WalkerState {
  /** Seconds till the cannon's loaded. */
  reload: number;
  /** Seconds till it can stomp again. */
  stomp: number;
}

export function createWalker(): WalkerState {
  return { reload: 0, stomp: 0 };
}

export function stepWalker(w: WalkerState, dt: number): void {
  w.reload = Math.max(0, w.reload - dt);
  w.stomp = Math.max(0, w.stomp - dt);
}

/** What's left of a hit once the armour's had its share. */
export const walkerHit = (amount: number): number => amount * WALKER.armour;
