// The words: every line of the Prologue and the workshop, in one place so the writing is easy to find
// and change (docs/story.md has the story they tell). Who says what, when: the triggers are named in
// the level maps (src/levels/prologue.ts, workshop.ts).

export type Speaker = 'RIVET' | 'PIP' | 'JARED' | 'CULL' | 'NOTE' | 'TABLE' | 'WALL' | '';

export interface Line {
  who: Speaker;
  text: string;
}

const R = (text: string): Line => ({ who: 'RIVET', text });
const P = (text: string): Line => ({ who: 'PIP', text });
const J = (text: string): Line => ({ who: 'JARED', text });
const C = (text: string): Line => ({ who: 'CULL', text });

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
  table: [
    { who: 'TABLE', text: 'MISSION 1: SPRING LOADED. Downtown rooftops. VERTEX is culling them as it goes.' },
    { who: 'TABLE', text: 'Not built yet: it\'s the next round of work. The Prologue and the workshop are all there is so far.' },
  ] as Line[],
  wall: [{ who: 'WALL', text: 'THE TROPHY WALL. A piece of every boss you beat goes here. It\'s empty. For now.' }] as Line[],
  notesNone: [{ who: 'NOTE', text: 'THE NOTES BOARD. The Creator left notes around the world. You haven\'t found any yet.' }] as Line[],
};

/** The Creator's developer notes: the collectibles. */
export const NOTES: Record<string, { title: string; text: string }> = {
  fronts: {
    title: 'DEV NOTE #1',
    text: 'Fronts first. Make everything look right from where the player stands. We\'ll come back for the backs later. Nobody looks at the backs. -C',
  },
};
