// What's said over FLIPSIDE (src/game/flipside.ts): Dot showing you how it goes, and what each of them's like to play. Short:
// there's a game on. In the same voices as src/story/home.ts.
import type { PlayerId } from '../game/players';
import type { Rule, Trade } from '../game/flipside';
import type { Line } from './script';

const D = (text: string): Line => ({ who: 'DOT', text });
/** The first time you go up to it. */
export const FIRST_CARDS: Line[] = [
  D("Ooh, you've found my table! It's called FLIPSIDE. I used to run a league, back of the shop. Tuesdays."),
  D("Everybody's on a card. Four numbers each. You put yours down next to theirs, and if your number's bigger, you turn them over. That's it. That's the whole thing."),
  D("Here, have these. They're only little ones. Everything out there's got a card on it somewhere, if you knock it down hard enough."),
];
/** You've run out. */
export const TOPPED_UP = 'DOT FOUND YOU A FEW MORE';

export interface Patter { blurb: string; hello: string[]; good: string[]; ouch: string[]; won: string[]; lost: string[]; drew: string[] }
/** `won` and `lost` are how you did, not them. */
export const PATTER: Record<PlayerId, Patter> = {
  dot: {
    blurb: 'Goes easy on you. Says she doesn’t.',
    hello: ['Shuffled them myself, love. Twice.', 'Mind the crisps, they’re not part of it.'],
    good: ['There we are!', 'Oh, I do like that one.'],
    ouch: ['Well I never saw that.', 'Cheeky.'],
    won: ['Go on then, take your pick. You’ve earned it.'],
    lost: ['Never mind! I’ll look after this one for you.'],
    drew: ['All square. That’s nice, isn’t it? Nobody’s cross.'],
  },
  pip: {
    blurb: 'You both play whatever comes out of the box.',
    hello: ['Bwee! (it has shuffled by shaking the box)', 'Bip bip. (it is sitting on its own cards)'],
    good: ['BWEEE!', 'Bip! (it did that on purpose) (it did not)'],
    ouch: ['Bwoooo.', '...bip?'],
    won: ['Bwee! (it is pleased for you) (it wants a rematch)'],
    lost: ['Bweebweebwee! (it is doing laps of the table)'],
    drew: ['Bip. (it has eaten the score card)'],
  },
  coral: {
    blurb: 'Watch what the squares are made of.',
    hello: ['Eleven days I had with a pack of cards. I’m quite good now.', 'Mind the wet ones.'],
    good: ['And down it goes.', 'Tide’s turned.'],
    ouch: ['Ooh. I’ll need a breath after that.', 'Rude!'],
    won: ['Fair and square. Mostly square.'],
    lost: ['Finders keepers. Rule of the sea.'],
    drew: ['Slack water. Neither in nor out.'],
  },
  wick: {
    blurb: 'Forty years of quiet nights. He notices when two things match.',
    hello: ['A quiet night, a pack of cards. That was most of the job.', 'I’ll be watching the numbers, mind.'],
    good: ['Same, and same again.', 'I saw that one coming from a long way off.'],
    ouch: ['Didn’t see that. I DO usually see things.', 'Hm. Underlined.'],
    won: ['I’ll put it in the log. ‘Lost.’ Underlined.'],
    lost: ['A light in the window for this one. It’ll be safe here.'],
    drew: ['Nothing to report.'],
  },
  miles: {
    blurb: 'Adds up everything. Collects by the difference.',
    hello: ['All aboard. The 4:15 deal is departing on time.', 'Have your cards ready for inspection, please.'],
    good: ['That adds up!', 'Change here for all of mine.'],
    ouch: ['We apologise for any inconvenience. To me.', 'That was NOT on the timetable.'],
    won: ['Correct fare. Take what you’re owed.'],
    lost: ['That’ll be the difference, please. Thank you. Mind the gap.'],
    drew: ['Both arriving at the same time! It hardly ever happens.'],
  },
  reed: {
    blurb: 'Won’t show you a thing.',
    hello: ['Sit.', 'Cards.'],
    good: ['Mm.', 'There.'],
    ouch: ['Hm.', 'Good.'],
    won: ['Yours.'],
    lost: ['Mine.'],
    drew: ['Again.'],
  },
  plum: {
    blurb: 'Careful. If it’s a draw, you go again.',
    hello: ['I’ve checked the table. It’s level. I’ve checked it again.', 'Clip on. Just in case.'],
    good: ['And it held!', 'Slow and steady, that’s all it is.'],
    ouch: ['Whoa! Whoa. Okay. Still here.', 'I KNEW that side was loose.'],
    won: ['Well climbed. Take one, you’ve earned the view.'],
    lost: ['Got one! I’m going to laminate it.'],
    drew: ['Nobody fell. I count that.'],
  },
  mayor: {
    blurb: 'Winner takes the lot. All five.',
    hello: ['The office of Mayor plays for the TOP PRIZE. All of them. Every one.', 'Photographs afterwards, please. Of me.'],
    good: ['A LANDSLIDE!', 'The people have spoken!'],
    ouch: ['I demand a recount.', 'That one was undecided!'],
    won: ['A dignified defeat. I shall name a bench after it.'],
    lost: ['ALL FIVE! I’ll have them framed. I’ll have the frames framed.'],
    drew: ['A coalition! Wonderful. Terrible. Wonderful.'],
  },
  percy: {
    blurb: 'Keep whatever’s your colour at the end. Even the edges count.',
    hello: ['I’m only here for the colours.', 'Do keep to the edges. The edges are where it HAPPENS.'],
    good: ['Look at that composition!', 'A touch more red, I think.'],
    ouch: ['Oh, that’s ruined the whole left side.', 'Bold. Horrible, but bold.'],
    won: ['Take it, take it. It never went with the others.'],
    lost: ['This one’s going over the fireplace. When I have a fireplace.'],
    drew: ['Perfect balance. I hate it.'],
  },
  rivet: {
    blurb: 'Built his own deck. Fixed the rules while he was at it.',
    hello: ['I had a look inside the table. It’s a table.', 'Best out of one. I’ve got a truck to see to.'],
    good: ['Now THAT’S engineering.', 'Two birds, one spanner.'],
    ouch: ['Hey! That was load-bearing!', 'All right. All RIGHT. I see how it is.'],
    won: ['Yeah, yeah. Take it before I weld it down.'],
    lost: ['HA! Don’t sulk, kid. I’ll keep it oiled.'],
    drew: ['Even. We’ll call it calibrated.'],
  },
  cull: {
    blurb: 'It has seen every card there is. All the rules, all at once.',
    hello: ['I DREW ALL OF THESE. I DID NOT KNOW THEY HAD BACKS.', 'I WILL NOT LOOK AT YOUR HAND. IT IS DIFFICULT.'],
    good: ['OH. THEY ALL TURNED OVER. I LIKE THAT.', 'I SAW THAT.'],
    ouch: ['I DID NOT SEE THAT. HOW NICE.', 'IT WAS BEHIND ME THE WHOLE TIME.'],
    won: ['PLEASE LOOK AFTER IT. LOOK AT IT SOMETIMES.'],
    lost: ['MAY I KEEP IT? I WILL LOOK AT BOTH SIDES.'],
    drew: ['NOBODY LEFT OUT. GOOD.'],
  },
};

export const RULE_WORDS: Record<Rule, [name: string, what: string]> = {
  open: ['OPEN', 'Everybody’s cards are on show.'],
  random: ['RANDOM', 'Any five of your cards: you don’t get to choose.'],
  same: ['SAME', 'Put a card down so that two or more of its sides match the numbers they touch: those all turn over.'],
  edges: ['EDGES', 'With SAME: the edge of the table counts as an A.'],
  plus: ['PLUS', 'Two or more sides where yours and theirs add up to the same: those all turn over.'],
  elements: ['ELEMENTS', 'Some squares have an element. A card that matches is 1 up on every side; any other is 1 down.'],
  sudden: ['SUDDEN DEATH', 'A draw? Go again, each with the cards that were your colour.'],
};
export const TRADE_WORDS: Record<Trade, [name: string, what: string]> = {
  one: ['TAKE ONE', 'The winner picks one card.'],
  diff: ['BY THE DIFFERENCE', 'The winner picks as many as they won by.'],
  direct: ['AS IT LIES', 'You each keep whatever’s your colour at the end.'],
  all: ['THE LOT', 'The winner takes all five.'],
};
export const HOW_TO: string[] = [
  'Take turns to put a card on the table. There are nine squares, and five cards each.',
  'Where your card touches one of theirs, look at the two numbers. If yours is <b>bigger</b>, theirs turns over, and it’s yours. <b>A</b> is ten.',
  'When the table’s full, whoever has the <b>most cards in their colour</b> wins. (The one left in a hand counts, too.)',
  '<b>COMBO:</b> cards turned by SAME or PLUS go on to turn the ones next to them, if they’re bigger.',
  'Cards of <b>level 7 and up</b> are one of a kind. If somebody takes yours, they’ve got it, and you can win it back.',
  'Now and then a machine leaves its card behind when it goes. The big ones, that stand in your way, always do.',
];
