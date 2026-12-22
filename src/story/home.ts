// The words at home (src/game/home.ts): the neighbours who come to the Hauler's beach, what Rivet and Pip have to say about
// what's just happened, and the street's last watchers in HOMECOMING. In the same voice as src/story/script.ts.
import type { NeighbourId } from '../game/home';
import type { Line, Speaker } from './script';

const R = (text: string): Line => ({ who: 'RIVET', text });
const P = (text: string): Line => ({ who: 'PIP', text });
const by = (who: Speaker) => (text: string): Line => ({ who, text });
const DO = by('DOT'), CO = by('CORAL'), WI = by('WICK'), MI = by('MILES'), RE = by('REED'), PL = by('PLUM'), MA = by('MAYOR'), PE = by('PERCY');

/** What each says: the first time, then any of these, then once CULL's beaten. */
export const NEIGHBOUR_LINES: Record<NeighbourId, { name: string; first: Line[]; again: Line[][]; later?: { by: string; lines: Line[][] }; end: Line[][] }> = {
  dot: {
    name: 'DOT',
    first: [
      DO('There he is! QUIK MART, open as usual. I only popped out for milk, and when I turned round there was no shop.'),
      DO("So I've been thinking. I turned my BACK on it. Twenty-two years I looked at that shop, and the one time I didn't..."),
      DO("Well, I'm looking at this one. Anything you like, love. It's all crisps."),
    ],
    again: [
      [DO("I don't blink much these days. You get used to it.")],
      [DO("Rivet keeps paying me in bolts. I've stopped arguing. I've started pricing things in bolts.")],
      [DO("People will come, you know. You tell them there's somewhere that's staying put, and they'll come.")],
    ],
    later: { by: 'mission5', lines: [
      [DO("I said people would come. I've had to start a queue. There's nobody in it, but it's THERE.")],
      [DO("That Pip had six packets of crisps and doesn't have a mouth. I've decided not to look into it.")],
    ] },
    end: [
      [DO("It's back! The shop! I went round this morning and there it was, with the milk still out on the step."), DO("...I've left the stall up, though. I like the view.")],
      [DO('First one in for a week was a big pale fella with one eye. Very polite. Kept looking at everything. Bought a postcard.')],
    ],
  },
  coral: {
    name: 'CORAL',
    first: [
      CO("You're the one who brought the lid off! I was in that reef eleven days. FACE had tiled over the way out."),
      CO('Every time I found a gap: another hexagon. I started counting them. I started NAMING them.'),
      CO("I'll keep an eye on the water for you. Somebody ought to. It's most of what there is."),
    ],
    again: [
      [CO("Tide's in, tide's out. Nobody has to do anything. It's the best thing about it.")],
      [CO("There's a crab out here that salutes. I'm not joking. Watch the little one.")],
      [CO('You can hold your breath a surprisingly long time if you are really very cross with somebody.')],
    ],
    end: [[CO("Went all the way down this morning. There's a bottom to it now. Somebody's done the bottom!")], [CO('The fish have got other sides. I had no idea. I had only ever seen the one.')]],
  },
  wick: {
    name: 'WICK',
    first: [
      WI('Forty years I kept that light, so that ships could see. Then it turned round, and looked at US.'),
      WI("You put it out. I ought to be sore about that. I slept the whole night through."),
      WI("I've brought the good telescope. If anything's coming, I'd like it to be me that sees it, for once."),
    ],
    again: [
      [WI("Nothing out there tonight. I do like writing that down. 'Nothing.' Underlined.")],
      [WI("A light's for finding your way home by. That's all it was ever for.")],
      [WI("The stars go right the way round, do you know that? I had always assumed it was a ceiling.")],
    ],
    later: { by: 'mission7', lines: [
      [WI("See where the stars stop? That's it. That's the edge. I've been measuring. It's stopped coming.")],
      [WI("There's a crack in the sky, low down, a hand's width off the water. I don't look at it for long.")],
    ] },
    end: [[WI("Lit her again last night. Pointing OUT, this time. Three ships and a very surprised whale.")], [WI('I looked for the crack this morning, and I could not find it. Underlined.')]],
  },
  miles: {
    name: 'MILES',
    first: [
      MI("Night line, all stations! Sorry. Habit. I drove it nineteen years before that ribbon thing took it off me."),
      MI("It never stopped anywhere, you know. SPLINE. All that track, and it never once let anybody off."),
      MI("I'm giving Rivet's truck a look. She pulls to the left. I think she's just interested in the sea."),
    ],
    again: [
      [MI('You went the whole line standing UP. On your FEET. I had to sit down when I heard.')],
      [MI("A line's not for going fast on. It's so there's a next place. That's the whole trick of it.")],
      [MI("Mind the gap. There isn't one. I just think somebody should say it.")],
    ],
    end: [[MI('First train out this morning! Forty-one passengers, and every one of them got off somewhere.')], [MI("She'll be on time tomorrow, too. I don't know why, I just feel good about it.")]],
  },
  reed: {
    name: 'REED',
    first: [
      RE("Hush a moment. There. Hear it? That's the fire. Out in the marsh you couldn't hear a thing past your own hand."),
      RE('I was the guide. People would ask what was out past the grey, and I would say, more. There is always more.'),
      RE("I didn't know, though. I only hoped. Then somebody came walking out of it with a small green light."),
    ],
    again: [
      [RE("Sit as long as you like. It's not going anywhere. I'm looking right at it.")],
      [RE("Your Pip comes and hovers over the fire when it thinks nobody's watching. I'm watching. I don't say anything.")],
      [RE("The fog wasn't wicked. It was only covering for a place nobody had finished.")],
    ],
    end: [[RE("Walked out past the grey on Tuesday. There's more. There was always going to be more.")], [RE("They've asked me to guide again. I said I don't know the way. They said, nobody does, it's new.")]],
  },
  plum: {
    name: 'PLUM',
    first: [
      PL("Don't mind the rope! I build things. Built things. That fortress was a perfectly good fortress, and then NORMAL changed its mind about down."),
      PL("I fell across my own dining room. For a week. I know that carpet very well."),
      PL("It's down now. Down's down, I've checked, I dropped a biscuit. I'm just going to stay tied on till I believe it."),
    ],
    again: [
      [PL("Dropped another biscuit. Down again! That's fourteen in a row.")],
      [PL("Ooh, don't look at the stripes too long. They start having opinions.")],
      [PL("You know what's lovely? A floor. You can put a thing on it. And then it's ON it.")],
    ],
    end: [[PL("I've let go of the rope! ...I'm holding it. But I'm not tied to it.")], [PL("I'm doing the backs of the houses. All of them. Do you know nobody ever put a back door on ANYTHING?")]],
  },
  mayor: {
    name: 'MAYOR',
    first: [
      MA("Ah! The giant! Or were you the small one, and it was us that... well. I represent a grateful town of eleven centimetres."),
      MA("We are our proper size again. Nearly all of us. The council tells me I'm 'still settling'."),
      MA("I should like it noted that I have ALWAYS stood on a crate."),
    ],
    again: [
      [MA("You stepped over the school. We all saw it. There's going to be a statue. A small one.")],
      [MA("I measured myself this morning. I shan't say what I got. It was MORE.")],
      [MA('One learns who one\'s friends are when one can be put in a pocket. Rivet has very clean pockets.')],
    ],
    end: [[MA("Full size! Look at me! ...This is full size. This is what I am. I had forgotten.")], [MA('I have signed an order. Everything in town is to be finished ALL the way round. Even the town hall. ESPECIALLY the town hall.')]],
  },
  percy: {
    name: 'PERCY',
    first: [
      PE("Stop! There. No, left. No, YOUR left. Perfect. Now the whole beach works."),
      PE("I used to paint what I saw. VANTAGE had me paint what it WANTED seen. One spot, one eye, and nobody allowed to walk about."),
      PE("You walked about. It was the rudest thing I've ever watched. I wept."),
    ],
    again: [
      [PE("I'm painting this one twice. Once from here, and once from over there. They're both right! It's a scandal.")],
      [PE("Pip has asked to be drawn from the back. Nobody has EVER asked me that.")],
      [PE("Horizons are only where you happen to be standing. I ought to put that on a mug.")],
    ],
    end: [[PE("They want murals. On the BACKS. A whole world of blank backs, and me with one brush.")], [PE("I did CULL's portrait. It asked if it could see it from the side. I said: my friend, you can see it from anywhere.")]],
  },
};

/** What Rivet has to say after each one (the first time you ask; then it's in with the rest), by the last mission done. */
export const RIVET_NOW: Record<string, Line[]> = {
  homecoming: [R("Dot turned up on foot. With the till. She walked forty miles along the sand with a TILL. I gave her the good umbrella.")],
  mission3: [R("That's a diver out there on the sand. CORAL. Came up out of the reef an hour after you did and asked if there was any toast."), R("Nobody's told her to stay. She's just stood there, looking after the sea. I think that's how it starts.")],
  depthworks: [R("I've been trying the new focus on the horizon. It's a long way off, you know. I'd always thought of it as a sort of shelf.")],
  mission4: [R("Old WICK's moved in by the dunes. Won't come inside. Says he's done with being at the top of things."), R("He says when that eye came round, you could feel it leave things OUT. Whole streets. It'd just... not mention them.")],
  railyard: [R("There's a train driver under my truck. MILES. I didn't ask him to. She's running better than she has since I was new.")],
  mission5: [R("I sat up with Pip last night. It didn't want its light off. So I left it on."), R("I'm a mechanic. I fix what's broken. But somebody took my Pip, and I'd have swum there with a spanner in my teeth. I just wanted to say that to somebody.")],
  mission6: [R("That builder's tied to the climbing wall. PLUM. I've offered a chair. A chair! You'd think I'd offered a trapdoor.")],
  walker: [R("The Mayor's here. Mind your feet. I'm not being funny, really do mind your feet."), R("I kept one of their buses. It's on the console. They said I could. It does the lights and everything.")],
  mission7: [R("Dark out, isn't it? It's not late. It's that we're near the edge, and there's less to go round."), R("Everyone's come in closer to the fire. Nobody's said why. Nobody's stopped looking, either.")],
  vantage: [R("PERCY's painted me. From BEHIND. I've got a panel missing back there! Forty years, and nobody thought to mention it.")],
  mission8: [R("Pip told me about the wire. Miles of it, and nobody ever came back to finish. I keep thinking about whoever it was."), R("I don't think they stopped caring. I think they just got up from the desk one night, and meant to come back.")],
  sortie: [R("Everybody out there came up the ramp while you were under. All of them. Stood round the bench, looking at you. Very hard."), R("I'm not saying that's what did it. I'm a mechanic. But I had nothing to do with the last two lights. They just came on.")],
  mission9: [R("Look at it out there. Morning. I'd nearly forgotten it did that."), R("I went and stood where the workshop was. It's there. The door sticks, same as ever. And I thought... I'd rather park the Hauler next to it, and keep both."), R("Forty years I told people it'd be all right. First time I've ever been able to check.")],
};
export const PIP_NOW: Record<string, Line[]> = {
  mission3: [P('Bwee bwee! (it has made friends with the diver; it is wearing her spare goggles, badly)')],
  mission4: [P('bwee. (it has been taking turns on the telescope)')],
  mission5: [P('bwee... (it stays very close)'), P('BWEE! (it is fine. It would like that noted. It stays very close)')],
  walker: [P('Bwee bwee bwee! (it is, for once, not the smallest one here)')],
  mission7: [P('bwee? (it has turned its light up, for everybody)')],
  sortie: [P('BWEE. (it is not letting go of your arm)')],
  mission9: [P('BWEE BWEE BWEEEE! (it has flown all the way round everything, twice, to see the backs)')],
};

/** Hide and seek, the first time you ring the bell. */
export const SEEK_LINES = {
  first: [P('BWEE?! (it has been waiting for you to ask)'), R("Oh, you've done it now. Hide and seek. Eyes shut, count of three, and no guessing: you've got to LOOK at it."), R("It's rotten at it, mind. It can't keep quiet. Turn your sound up.")] as Line[],
  won: [P('Bwee bwee! (again! again!)')] as Line[],
};

/** HOMECOMING: the last of the street, holding on to the rest of it the only way there is. */
export const WATCHERS: Line[][] = [
  [DO("Don't mind us, love. We're looking at it. All of us, all the way round, in shifts."), DO("It took the workshop because we were all looking at the FOUNDRY. It's not having the rest."), DO("I went out for milk. That's all I did. I went out for milk.")],
  [DO("You go on. We've got this street. Nobody's blinking.")],
];
