// What's said at the end: at the desk where it all started, on the Hauler's back step, and sat with CULL on the beach
// after. (The words that go by out of the back door are in src/game/credits.ts.)
import type { Line } from './script';

const R = (text: string): Line => ({ who: 'RIVET', text });
const P = (text: string): Line => ({ who: 'PIP', text });
const C = (text: string): Line => ({ who: 'CULL', text });

export const DESK_LINES = {
  arrive: [R("...lad? Radio's working. Where are you? There's nothing on my map. There isn't any MAP."), R("Hang on. Is that a desk?")],
  near: [C('THIS IS WHERE IT WAS DRAWN.'), C('I CAME HERE FIRST. I READ THE PAGE. I DID WHAT IT SAID.')],
  page: [
    C('THE BACKS OF THINGS. NOT NEEDED.'),
    C('IT IS QUITE CLEAR.'),
    R("...It's a bit of paper."),
    C('YES.'),
    R("Did you look at the back of it?"),
    C('...'),
  ] as Line[],
  /** The other side's up. */
  yet: [
    C('YET.'),
    C('NOT NEEDED. YET.'),
    R("It wasn't a rule, love. It was a to-do list."),
    C('I HAVE MADE A GREAT DEAL MORE TO DO.'),
    R("Aye. You have. So you'd best come and help."),
    P('bwee? (it holds out the pencil)'),
    C('I DO NOT KNOW HOW.'),
    R("Nobody does. You just look at it till it's finished. Get in, there's room on the back step."),
  ] as Line[],
};
/** The note, as it's read: the other side. */
export const LAST_NOTE = { title: 'DEV NOTE #12, THE OTHER SIDE', text: '...YET! I always meant to come back and finish the backs of things. They were never empty. They were just waiting. -C', foot: "you've got them all, now" };

/** On the ride: what's said as each place comes by (by number: src/game/credits.ts). */
export const RIDE_LINES: Record<number, Line[]> = {
  0: [R("Hold on to something! Every place you've been, from round the back. And it's all still blank."), R("Go on, then. LOOK at it.")],
  1: [R("That's Dot's! It's got a back door! It's never had a back DOOR!")],
  2: [P('BWEE! BWEE! (it is counting them)'), C('YOU MISSED ONE.')],
  4: [C('THE FISH HAVE TWO SIDES.'), R("They do, don't they? Good, that.")],
  6: [C('RAY COULD SEE FOR MILES. IT NEVER SAID WHAT IT SAW.')],
  7: [C('WHAT IF I LOOK AT IT AND IT IS NOT GOOD.'), R("Then it's not good yet.")],
  8: [C('I SAW ONE.'), C('THAT TREE. I LOOKED, AND IT STAYED.'), P('BWEE!!')],
  10: [R("Look at the size of it! You could live in that! Well. Some of us could.")],
  11: [C('THIS WAS THE EDGE. THERE IS MORE.')],
  13: [R("VERTEX, EDGE, the lot of them. They were only ever parts of things. They've gone back to being parts of things.")],
  14: [C('IT IS SO BIG OUT HERE.'), R("You said.")],
  15: [R("And there's home. Everybody's out!"), P('BWEE BWEE BWEE!')],
};
export const PHOTO_LINES = [
  R("Right, before we land. All of you, on the step. Pip, get the picture."),
  C('NOBODY HAS TAKEN ONE OF ME.'),
  R("No. You're always the wrong side of it. Look this way."),
  C('...HOLD STILL.'),
];

/** The Sketchbook, on its easel: the first time. */
export const BOOK_LINES: Line[] = [
  C('I USED TO TAKE THINGS OUT. NOW I PUT THEM IN.'),
  C('THIS IS EVERYONE YOU FOUGHT. I DREW THEM FROM MEMORY. THEY DO NOT MIND.'),
  C('SOME I DREW AGAIN. HARDER. I WAS CURIOUS.'),
  R("It's only paper, lad. You can't get hurt in it. Well. You can, but you get put back here after."),
  C('THERE IS ALSO A PAGE THAT DOES NOT END. GO AS FAR AS YOU LIKE.'),
];

/** Sat with CULL, on the beach, after. */
export const CULL_NOW: Line[][] = [
  [C('I AM LOOKING AT THE SEA.'), C('IT HAS NOT DONE ANYTHING. I AM STILL LOOKING AT IT.')],
  [C('RIVET GAVE ME A PENCIL. I DREW THE BACK OF A SHED.'), C('IT IS A GOOD SHED.')],
  [C('I USED TO THINK THAT IF I STOPPED LOOKING, IT WOULD GO.'), C('I SHUT MY EYE JUST NOW. I COULD STILL HEAR IT.')],
  [C('THE SMALL ONE WITH THE LAMP SHOWED ME A SHELL. IT HAD AN INSIDE.')],
  [C('YOU ARE FINISHED ALL THE WAY ROUND. I CHECKED.')],
  [C('I HAVE SAID SORRY TO DOT. SHE GAVE ME A SANDWICH.'), C('I DO NOT HAVE A MOUTH. I KEPT IT.')],
];
