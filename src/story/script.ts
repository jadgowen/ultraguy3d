// The words: every line of the Prologue and the workshop, in one place so the writing is easy to find
// and change (docs/story.md has the story they tell). Who says what, when: the triggers are named in
// the level maps (src/levels/prologue.ts, workshop.ts).

export type Speaker = 'RIVET' | 'PIP' | 'JARED' | 'CULL' | 'VERTEX' | 'NOTE' | 'TABLE' | 'WALL' | '';

export interface Line {
  who: Speaker;
  text: string;
}

const R = (text: string): Line => ({ who: 'RIVET', text });
const P = (text: string): Line => ({ who: 'PIP', text });
const J = (text: string): Line => ({ who: 'JARED', text });
const C = (text: string): Line => ({ who: 'CULL', text });
const V = (text: string): Line => ({ who: 'VERTEX', text });

/** The opening, typed out on black before the Prologue. */
export const CRAWL = [
  'THE CREATOR FELL.',
  'ULTRAGUY HAD CROSSED EVERY STAGE,',
  'AND BEATEN THE ONE WHO MADE HIM.',
  'THAT NIGHT, THE WORLD WAS QUIET.',
  'THE NEXT MORNING,',
  'IT UNFOLDED.',
];

/** Control hints shown while you play the Prologue (by trigger). */
export const HINTS: Record<string, [string, string]> = {
  start: ['LOOK AROUND', 'mouse or right stick · move with WASD or the left stick'],
  jump: ['JUMP', 'Space or A · hold for higher'],
  shoot: ['FIRE', 'click, J or RT · hold to charge, let go to blast'],
  slide: ['SLIDE', 'Shift, C or B · under low gaps'],
};

/** The Prologue's radio and street lines, by trigger. */
export const PROLOGUE: Record<string, Line[]> = {
  start: [
    R('UltraGuy? You there? Good. Now look around. No, really. LOOK AROUND.'),
    R("Everything's got sides. Backs! The sky goes on and on. Pip's hiding under the workbench."),
    R("Come on over to the workshop. Take it slow: you've got a whole new direction to get used to."),
  ],
  shoot: [
    R("Those machines aren't ours. Something's pouring them out from... behind things."),
    R("Don't ask me what that means. I'm a mechanic."),
  ],
  truck: [
    J('YO! ULTRAGUY! Hot dogs! THREE-DIMENSIONAL hot dogs!'),
    J('You can see the OTHER SIDE OF THE BUN, man.'),
  ],
  truckGo: [J("Uh. UltraGuy? The street's doing something WEIRD back here. I'm moving the truck!")],
  cull: [
    R('...UltraGuy. Did you see that? The street behind you.'),
    R('Turn around.'),
  ],
  culled: [
    J('WHOA WHOA WHOA. NOPE. NOPE!'),
    R("It's gone. Not broken. Gone. Like it was never drawn at all."),
    C('IF IT IS NOT SEEN, IT IS NOT NEEDED.'),
    R('...Okay. Workshop. Now. Please.'),
  ],
  bridge: [
    R("Something's wrong with that bridge. It's only there while you're looking at it."),
    R('Keep your eyes on it the whole way across. Do NOT look back.'),
  ],
  workshop: [R("There's the door! In you come.")],
};

/** In the workshop. */
export const HUB = {
  arrive: [P('BWEE!'), R('There he is!')],
  rivetFirst: [
    R('Welcome to the workshop. Bigger on the inside now. Everything is.'),
    R('You saw it, didn\'t you. The street. One minute there, then... not.'),
    R("I've been picking up a signal from behind things. Flat. Cold. The same words, over and over:"),
    C('IF IT IS NOT SEEN, IT IS NOT NEEDED.'),
    R("Whatever it is, it's got machines out there deleting the world one unwatched corner at a time."),
    R("And one of them's bouncing around the rooftops downtown right now. Big springy thing. Calls itself VERTEX."),
    R("Check the mission table when you're ready. And take Pip. Pip needs to get used to stairs."),
    P('...bwee.'),
  ],
  rivetAgain: [
    [R("Mission table's over there when you're ready.")],
    [R('Mind the backs of things. Nobody ever looks at them. That\'s the trouble.')],
    [R("When you take VERTEX apart, bring me the springs. I've got ideas.")],
  ],
  pip: [[P('Bwee!')], [P('bweee... (it glances at the stairs)')], [P('BWEE BWEE!')]],
  /** The mission table, before Mission 1 (it starts when the lines end). */
  table: [
    { who: 'TABLE', text: 'MISSION 1: SPRING LOADED. Downtown rooftops. VERTEX is culling them as it goes.' },
    R("Keep it in sight and it'll lead you to wherever it's hiding. Off you go!"),
  ] as Line[],
  /** ...and after. */
  tableDone: [
    { who: 'TABLE', text: 'MISSION 1: SPRING LOADED. Complete. VERTEX: beaten. SPRING BOOTS: yours.' },
    { who: 'TABLE', text: "MISSION 2: not built yet. The next of CULL's machines is out there somewhere." },
  ] as Line[],
  /** Back from Mission 1. */
  back: [R("You're back! And you've got... springs. In your boots. Let's see you jump."), P('BWEE!')],
  rivetAfter: [
    [R('Spring Boots! Jump, then jump again in mid-air. Go on, try it in here. Mind the lamps.')],
    [R("VERTEX was just the first. There's more of CULL's lot out there, deleting as they go.")],
    [R("A single point, holding a whole tower up. Takes all sorts.")],
  ],
  wall: [{ who: 'WALL', text: 'THE TROPHY WALL. A piece of every boss you beat goes here. It\'s empty. For now.' }] as Line[],
  notesNone: [{ who: 'NOTE', text: 'THE NOTES BOARD. The Creator left notes around the world. You haven\'t found any yet.' }] as Line[],
};

/** MISSION 1: SPRING LOADED, by trigger (src/levels/mission1.ts). */
export const MISSION1: Record<string, Line[]> = {
  start: [
    R("Okay. Downtown rooftops. VERTEX was last seen bouncing around up here."),
    R("There! On the edge of the roof! Don't let it out of your sight."),
  ],
  hop1: [R("It's leading you somewhere. After it!")],
  roof2: [
    R("The roof you were just on... gone. Same as the street. It's deleting everything you leave behind."),
    R('Planks over the next gap. Same trick as the bridge: eyes on them the whole way.'),
  ],
  roof3: [R("There's a billboard across this roof. Slide under it!")],
  roof4: [R("It's slowing down. I think we've got it cornered.")],
  tower: [R("It went into the old water tower! The door's open..."), R('...which is never a good sign. Careful.')],
  intro: [
    V('YOU LOOKED AT ME. NOBODY LOOKS AT A VERTEX.'),
    V('ONE POINT. THAT IS ALL I AM. AND THIS WHOLE TOWER HANGS ON ME.'),
  ],
  crack: [V('WATCH THIS.'), R("The floor's going! Get up on the ledge!")],
  won: [R("You did it! ...Are those its springs? Bring them home!")],
};

/** The Creator's developer notes: the collectibles. */
export const NOTES: Record<string, { title: string; text: string }> = {
  fronts: {
    title: 'DEV NOTE #1',
    text: 'Fronts first. Make everything look right from where the player stands. We\'ll come back for the backs later. Nobody looks at the backs. -C',
  },
  points: {
    title: 'DEV NOTE #2',
    text: 'Everything starts as points. Join three and you have a face. Points on their own don\'t know what they\'re for. -C',
  },
};
