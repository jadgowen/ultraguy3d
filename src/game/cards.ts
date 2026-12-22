// FLIPSIDE's cards: everybody you've met, one to a card. Every machine, every one that's got a name, the ones CULL sent, and
// everybody who came home. A number on every side (10 is an A), a level (1 to 10: about how good it is), maybe an element.
// LEVEL 7 AND UP there's only one of each: somebody's got it, and if it isn't you, you know who to play (src/game/players.ts).
// How it's played is src/game/flipside.ts; their pictures are public/cards.webp, taken from the game's own models
// (src/render/cardArt.ts, docs/boss-polish.md, round 216). Pure data.

export type Element = 'spark' | 'fire' | 'water' | 'wind' | 'stone' | 'ink';
export const ELEMENTS: readonly Element[] = ['spark', 'fire', 'water', 'wind', 'stone', 'ink'];
export const ELEMENT_LOOK: Record<Element, { name: string; colour: string }> = {
  spark: { name: 'SPARK', colour: '#ffe14a' },
  fire: { name: 'FIRE', colour: '#ff6a3a' },
  water: { name: 'WATER', colour: '#4ab8ff' },
  wind: { name: 'WIND', colour: '#7df0b0' },
  stone: { name: 'STONE', colour: '#d8a868' },
  ink: { name: 'INK', colour: '#c08aff' },
};

export interface Card {
  name: string;
  level: number;
  /** Top, right, bottom, left. */
  sides: readonly [number, number, number, number];
  element?: Element;
  colour: string;
  /** What's written on the back of the album page. */
  about: string;
}
const card = (name: string, level: number, sides: Card['sides'], colour: string, about: string, element?: Element): Card => ({ name, level, sides, colour, about, element });

const DECK = {
  // --- 1: what's left lying about ---
  collector: card('COLLECTOR', 1, [1, 5, 4, 1], '#ffd23f', 'Picks things up. Has never once put anything down.'),
  hopper: card('HOPPER', 1, [5, 1, 1, 4], '#a8e05a', 'It has one idea, and the idea is up.', 'wind'),
  drone: card('DRONE', 1, [4, 3, 1, 3], '#8ad0ff', 'Flies in circles and calls it patrolling.', 'wind'),
  mine: card('MINE', 1, [2, 2, 6, 2], '#ff7a5a', 'Waiting. It is very good at it.', 'fire'),
  jack: card('JACK', 1, [6, 1, 2, 2], '#ff8ac8', 'You know what is going to happen. It works anyway.'),
  tank: card('TANK', 1, [1, 4, 2, 5], '#8aa86a', 'Batteries not included. Shells are.', 'stone'),
  // --- 2 ---
  sentry: card('SENTRY', 2, [2, 5, 2, 5], '#ffb84a', 'Looks left. Looks right. That is the whole job.', 'spark'),
  moth: card('MOTH', 2, [6, 3, 1, 4], '#ffe08a', 'Never still, until it has made its mind up about your head.', 'wind'),
  wisp: card('WISP', 2, [4, 2, 5, 3], '#ffb060', 'A light in the fog that is not a lantern.', 'fire'),
  hollow: card('HOLLOW', 2, [3, 6, 3, 2], '#b8c0d0', 'Nothing in it. It checked.'),
  eye: card('EYE', 2, [6, 2, 4, 2], '#ff5a6a', 'It is only looking. That is the bad part.', 'ink'),
  puffer: card('PUFFER', 2, [3, 3, 5, 4], '#5ae0d0', 'Takes offence. Then takes up room.', 'water'),
  // --- 3 ---
  splitter: card('SPLITTER', 3, [2, 7, 2, 5], '#c89aff', 'Two for the price of one, and you pay it.'),
  burrower: card('BURROWER', 3, [1, 4, 7, 4], '#c89868', 'Down there somewhere. Do not stand still about it.', 'stone'),
  bomber: card('BOMBER', 3, [3, 4, 7, 2], '#ff8a4a', 'Everything it owns, it drops.', 'fire'),
  crane: card('CRANE', 3, [7, 5, 1, 3], '#f4ecd8', 'Paper. It still hurts.', 'wind'),
  stutter: card('STUTTER', 3, [4, 6, 1, 5], '#40ffd0', 'Not drawn between here and there.', 'spark'),
  ripsaw: card('RIPSAW', 3, [3, 7, 3, 3], '#ff5a5a', 'Goes straight. Ask any wall.'),
  // --- 4 ---
  needle: card('NEEDLE', 4, [7, 2, 7, 2], '#ff9a40', 'Sews. Do not trip on the thread, it is hot.', 'fire'),
  rammer: card('RAMMER', 4, [7, 4, 2, 4], '#ff6a4a', 'Its brakes are whatever it hits.', 'stone'),
  warden: card('WARDEN', 4, [6, 5, 1, 5], '#6a9aff', 'Nothing gets past its front. So.'),
  hatch: card('HATCH', 4, [2, 6, 3, 7], '#9adfff', 'A hole that flies. Mind the fist.', 'ink'),
  thumper: card('THUMPER', 4, [2, 4, 7, 5], '#8ab8ff', 'Hangs over you. And then does not.', 'stone'),
  heavy: card('HEAVY', 4, [5, 5, 5, 3], '#c0a060', 'They built a wall and gave it a gun.'),
  moon: card('MOON', 4, [4, 7, 4, 3], '#d8d0ff', 'Three plates, one middle, and very good timing.', 'spark'),
  strider: card('STRIDER', 4, [7, 3, 4, 4], '#ff8a3a', 'CULL copied Rivet’s walker. Rivet has notes.', 'fire'),
  // --- 5: the ones in the way ---
  bulwark: card('THE BULWARK', 5, [8, 4, 4, 4], '#ff8a3a', 'A wall with a temper, and friends round.', 'stone'),
  wrecker: card('THE WRECKER', 5, [4, 8, 5, 3], '#ffb020', 'Gets stuck in its work.', 'stone'),
  snips: card('SNIPS', 5, [6, 7, 1, 6], '#ff5a6a', 'Keep your hands inside the vehicle.'),
  index: card('THE INDEX', 5, [5, 3, 7, 5], '#ffcf6a', 'What is on the page is what is coming.', 'ink'),
  windup: card('WINDUP', 5, [8, 5, 2, 5], '#ffb020', 'All front. The key is round the back.'),
  stamp: card('REJECTED', 5, [2, 5, 8, 5], '#ff3a4a', 'It has read your application.', 'ink'),
  hauler: card('THE HAULER', 5, [5, 6, 6, 3], '#e85a4a', 'Pulls to the left. Always gets there.', 'fire'),
  // --- 6 ---
  ringer: card('THE RINGER', 6, [4, 6, 8, 3], '#9ae0d8', 'Tolls for whoever is nearest.', 'wind'),
  zfight: card('Z-FIGHT', 6, [7, 7, 1, 7], '#ff40d0', 'Two of it, both sure they are the one in front.', 'spark'),
  tessellate: card('TESSELLATE', 6, [6, 5, 6, 5], '#c0b0ff', 'The floor. All of it. Yes, that bit too.', 'stone'),
  bobbin: card('BOBBIN', 6, [3, 8, 3, 8], '#8a90ff', 'Has lost the thread, twice, round you.', 'spark'),
  cursor: card('THE CURSOR', 6, [8, 3, 4, 7], '#4a90ff', 'Select all.'),
  lure: card('LURE', 6, [5, 4, 8, 5], '#4affc8', 'That is a nice light. What is it attached to?', 'water'),
  walker: card('THE WALKER', 6, [8, 6, 3, 5], '#ff6a5a', 'Rivet built it out of what was on the floor. There was a lot on the floor.', 'spark'),
  // --- 7: the lieutenants (one of each, from here) ---
  vertex: card('VERTEX', 7, [9, 3, 4, 6], '#c8f040', 'Went up. Came down. Took it badly.', 'wind'),
  edge: card('EDGE', 7, [5, 9, 3, 6], '#ff5a6a', 'Sharp dresser. Sharp everything.'),
  face: card('FACE', 7, [7, 4, 7, 5], '#5fe0ff', 'Puts a good one on.', 'water'),
  normal: card('NORMAL', 7, [3, 5, 9, 6], '#8ab8ff', 'Insists that it is you who is sideways.', 'stone'),
  fog: card('FOG', 7, [6, 6, 5, 6], '#b8c8d8', 'There one minute.', 'water'),
  whale: card('THE WHALE', 7, [4, 7, 9, 3], '#7ab8e0', 'Out past where the sky is drawn. It did not mind being looked at.', 'wind'),
  // --- 8 ---
  depth: card('DEPTH', 8, [4, 9, 4, 8], '#9adfff', 'Hunting for something to focus on.', 'ink'),
  ray: card('RAY', 8, [10, 4, 5, 6], '#ffcf3a', 'Saw you coming. Saw everyone coming.', 'fire'),
  spline: card('SPLINE', 8, [6, 8, 2, 9], '#7af0ff', 'Would not lie straight if you asked.', 'spark'),
  scale: card('SCALE', 8, [9, 6, 6, 4], '#ff8a3a', 'Bigger than its picture. Then smaller.'),
  clip: card('CLIP', 8, [8, 9, 4, 4], '#40ffd0', 'Walls are for other people.', 'spark'),
  vantage: card('VANTAGE', 8, [5, 7, 8, 5], '#f4b8d8', 'Makes perfect sense from exactly one place.'),
  mesh: card('MESH', 8, [7, 7, 6, 5], '#ff9a40', 'Whatever it is being. Under it, one gold heart.', 'fire'),
  skybox: card('SKYBOX', 8, [10, 5, 3, 7], '#8cc8ff', 'The sky, and it is not happy about it.', 'wind'),
  // --- 9: everybody who came home ---
  dot: card('DOT', 9, [6, 9, 3, 8], '#ff8a7a', 'Sells oranges. Knows everybody. Was here first.'),
  coral: card('CORAL', 9, [4, 6, 10, 6], '#ff9a7a', 'Ran a harbour with no harbour in it.', 'water'),
  wick: card('WICK', 9, [10, 5, 3, 8], '#f0d060', 'Keeps a light on. Somebody has to.', 'fire'),
  miles: card('MILES', 9, [5, 10, 4, 7], '#8aa8ff', 'Your train is on time. He has checked. He is checking again.', 'spark'),
  reed: card('REED', 9, [8, 3, 9, 6], '#9ad08a', 'Knows the way through. Says about four words a day.', 'water'),
  plum: card('PLUM', 9, [9, 8, 6, 3], '#c89aff', 'Roped on, to be sure.', 'stone'),
  mayor: card('THE MAYOR', 9, [7, 7, 2, 10], '#e8c060', 'Elected unanimously, by the Mayor.'),
  percy: card('PERCY', 9, [3, 8, 7, 8], '#ff8aa8', 'Has painted this card nine times. It is nearly right.', 'ink'),
  // --- 10 ---
  pip: card('PIP', 10, [10, 9, 7, 2], '#9af0e0', 'Found by looking at it. Every time.', 'spark'),
  rivet: card('RIVET', 10, [8, 4, 10, 7], '#ff6a5a', 'If it is broken, good. He likes a head start.', 'fire'),
  cull: card('CULL', 10, [10, 10, 4, 4], '#e8ecff', 'What it could not see, it did not draw. It is learning to look.', 'ink'),
  ultraguy: card('ULTRAGUY', 10, [10, 6, 5, 9], '#f28c28', 'Came off the page. Did not go back.'),
} satisfies Record<string, Card>;

export type CardId = keyof typeof DECK;
export const CARDS: Record<CardId, Card> = DECK;
export const CARD_IDS = Object.keys(DECK) as CardId[];
export const isCard = (id: unknown): id is CardId => typeof id === 'string' && Object.hasOwn(DECK, id);
/** There's only the one of it. */
export const oneOnly = (id: CardId): boolean => CARDS[id].level >= 7;
/** What's printed: 10's an A. */
export const pip = (n: number): string => (n >= 10 ? 'A' : String(n));
/** Its place in the picture (public/cards.webp): this many across, each this big (px). */
export const SHEET = { across: 11, size: 256, file: 'cards.webp' };
