// CULL's ambush (the end of the sortie, docs/story.md): SKYBOX is down, MISSION COMPLETE, the way is open...
// and then CULL is there, ahead of you in the open sky, and the sky behind him fills with his machines.
//  - CULL hangs ahead of you, but he's never where you shoot: a hit (or a moment's look) and he's gone, and back
//    somewhere else. He can't be hurt here. He fires on you too.
//  - His army: as many as you shoot down come back, from behind you and ahead, more than you can keep up with.
//  - However well you fly, it ends the same: his viewfinder closes round the glider, and he cuts it out of the
//    sky. The glider goes down, and the game's own cinematic takes over (src/main.ts, src/render/fall.ts).
// Pure: the flight sim keeps it (src/flight/flight.ts), src/render/flight/view.ts draws it.

export const AMBUSH = {
  /** Seconds of quiet after SKYBOX goes (you think it's over) before he comes. */
  calm: 4.5,
  /** How many of his machines in the sky at once, and how soon a lost one is replaced. */
  army: 18,
  refill: 0.5,
  /** His machines fire this much more often than they would. */
  armyFire: 0.35,
  /** How far ahead he hangs (and wanders), and how big he is (a hit sphere). */
  lead: 75,
  radius: 9,
  /** How big he's drawn (times his size on foot). */
  size: 9,
  /** Seconds between his blinks (by himself; a hit makes him go at once), and how long he's gone each time. */
  blink: [2.2, 1.2] as const,
  gone: 0.35,
  /** His shots: a fan of this many, every so often. */
  fire: { every: 0.8, fan: 5, spread: 0.07 },
  /** His viewfinder: when it starts closing round you (seconds after he comes), and how long it takes. */
  select: { at: 17, time: 2.8 },
  /** Down: seconds of the glider going down before the cinematic. */
  down: 2.6,
};

export interface AmbushState {
  /** Seconds since SKYBOX went. */
  t: number;
  /** He's here. */
  arrived: boolean;
  /** CULL: where (rail d ahead of you, across, up), how shown (0..1), till his next blink, how long gone. */
  cull: { lead: number; ox: number; oy: number; shown: number; blink: number; gone: number; fireWait: number };
  /** His viewfinder round you: -1 not yet, then 0..1 closing. */
  select: number;
  /** Seconds since the glider went down (0: still flying). */
  down: number;
  /** The cinematic's been called for. */
  fallen: boolean;
  /** Till the next of his machines comes. */
  spawnWait: number;
}

export function createAmbush(): AmbushState {
  return {
    t: 0,
    arrived: false,
    cull: { lead: AMBUSH.lead, ox: 0, oy: 14, shown: 0, blink: AMBUSH.blink[0], gone: 0, fireWait: 1.5 },
    select: -1,
    down: 0,
    fallen: false,
    spawnWait: 0,
  };
}
