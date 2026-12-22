// The words: every line of the Prologue and the workshop, in one place so the writing is easy to find
// and change (docs/story.md has the story they tell). Who says what, when: the triggers are named in
// the level maps (src/levels/prologue.ts, workshop.ts).

export type Speaker = 'RIVET' | 'PIP' | 'CULL' | 'VERTEX' | 'EDGE' | 'FACE' | 'RAY' | 'FOG' | 'NORMAL' | 'CLIP' | 'DEPTH' | 'MESH' | 'SKYBOX' | 'SCALE' | 'VANTAGE' | 'SPLINE' | 'DOT' | 'CORAL' | 'WICK' | 'MILES' | 'REED' | 'PLUM' | 'MAYOR' | 'PERCY' | 'NOTE' | 'TABLE' | 'WALL' | '';

export interface Line {
  who: Speaker;
  text: string;
}

import type { ToolId } from '../game/tools';

const R = (text: string): Line => ({ who: 'RIVET', text });
const P = (text: string): Line => ({ who: 'PIP', text });
/** Nobody's line: what there is to see. */
const O = (text: string): Line => ({ who: '', text });
const C = (text: string): Line => ({ who: 'CULL', text });
const V = (text: string): Line => ({ who: 'VERTEX', text });
const E = (text: string): Line => ({ who: 'EDGE', text });
const F = (text: string): Line => ({ who: 'FACE', text });
const Y = (text: string): Line => ({ who: 'RAY', text });
const G = (text: string): Line => ({ who: 'FOG', text });
const N = (text: string): Line => ({ who: 'NORMAL', text });
const K = (text: string): Line => ({ who: 'CLIP', text });
const M = (text: string): Line => ({ who: 'MESH', text });
const D = (text: string): Line => ({ who: 'DEPTH', text });
const X = (text: string): Line => ({ who: 'SKYBOX', text });
const S = (text: string): Line => ({ who: 'SCALE', text });
const VA = (text: string): Line => ({ who: 'VANTAGE', text });
const SP = (text: string): Line => ({ who: 'SPLINE', text });

/** The opening, typed out on black before the Prologue. */
export const CRAWL = [
  'THE WORLD USED TO BE FLAT.',
  'SOMEBODY DREW IT THAT WAY: ALL FRONT.',
  'THE CREATOR ALWAYS MEANT TO COME BACK AND DO THE REST.',
  'THE CREATOR NEVER CAME BACK.',
  'THEN, ONE MORNING, WITH NOBODY AT THE DESK,',
  'IT UNFOLDED.',
];

/** Control hints shown while you play the Prologue (by trigger). */
export const HINTS: Record<string, [string, string]> = {
  start: ['GO', 'A and D, or the left stick'],
  jump: ['JUMP', 'Space or A · hold for higher'],
  shoot: ['FIRE', 'click, J or RT · hold for automatic fire'],
  slide: ['SLIDE', 'Shift, C or B · under low gaps'],
  street: ['LOOK AROUND', 'mouse or right stick · WASD or the left stick to go anywhere'],
  painted: ['LOOK CLOSER', 'everything has a back now'],
  behind: ['ULTRA BLAST', 'right click, F or X · for something that needs more than a shot'],
  run: ['RUN', "it only comes when you're not looking"],
  shutter: ['STAND ON THE PLATE', 'and look BACK: it stops while you look at it'],
};

/** The Prologue's radio and street lines, by trigger. */
export const PROLOGUE: Record<string, Line[]> = {
  start: [
    R("Morning, UltraGuy! Lovely flat day. Same as ever. Pop along the street to the workshop, would you? I've got the kettle on."),
  ],
  shoot: [R("Ooh, mind out. Machines. On the LINE. Go through them, there's nowhere else to go.")],
  page: [R("...Is it me, or is the kettle getting further away?")],
  fold: [R('UltraGuy? Something\'s happening. The kettle\'s got a BACK. UltraGuy, what have you DONE?')],
  street: [
    R('Okay. Okay okay okay. There\'s an IN. You can go IN. Has there always been an in?'),
    R("Pip's under the workbench. There's an UNDER. Just... look around. And come IN. Towards me!"),
  ],
  painted: [R("That street carries straight on. No it doesn't. That's PAINT! Somebody's painted a street on a wall. So what's round the side of it?")],
  behind: [R("Would you look at that. There's nothing back here! It's all just propped up with sticks. ...Is EVERYTHING just propped up with sticks?")],
  timber: [R('TIMBERRRR! ...Did it miss you? How did it MISS you?')],
  square: [
    R("Those machines aren't ours. They're coming out from... behind things."),
    R("Don't ask me what that means. I'm a mechanic."),
  ],
  cull: [
    R('...UltraGuy. The square. Behind you.'),
    R('Turn around.'),
  ],
  culled: [
    R("It's gone. Not broken. Gone. Like it was never drawn at all. ...And there's a voice on my radio."),
    C('IF IT IS NOT SEEN, IT IS NOT NEEDED.'),
  ],
  run: [
    R("It's still coming! It's coming up the STREET! Run!"),
    R("Wait. It stopped. It stopped when you LOOKED at it. ...Don't blink."),
  ],
  shutter: [R("Shutter's down! There's a plate, stand on it, it'll wind up. Slowly. Keep your eyes on that thing!")],
  planks: [R("Those planks are only there while you look at THEM. And that only stops while you look at IT. Oh, that's just RUDE.")],
  shutter2: [R('Another one. You know what to do. Machines in front, nothing at all behind!')],
  bridge: [
    R("It's stopped. I think it's stopped. Last bridge! Same as the planks: it's only there while you're looking at it."),
    R('Keep your eyes on it the whole way across. Do NOT look back.'),
  ],
  workshop: [R("There's the door! In you come. Kettle's boiled.")],
};

/** In the workshop. */
/** OVERDRIVE (src/game/overdrive.ts): the first time its meter fills, and the first time it's on. */
export const OVERDRIVE_LINES = {
  ready: [R("See that dial by your hand? It's full. That's OVERDRIVE! Hit it and the blaster locks on to whatever's nearest your sights, and every shot goes to it till it's scrap. Then the next. And it won't overheat. Go wild.")],
  first: [P('Locked on! Everything you fire finds it!')],
};

export const HUB = {
  arrive: [P('BWEE!'), R('There he is!')],
  rivetFirst: [
    R('Welcome to the workshop. Bigger on the inside now. Everything is.'),
    R('You saw it, didn\'t you. The street. One minute there, then... not.'),
    R("I've been picking up a signal from behind things. Flat. Cold. The same words, over and over:"),
    C('IF IT IS NOT SEEN, IT IS NOT NEEDED.'),
    R("It signs off the same way every time, too. One word. CULL."),
    R("It's got machines out there, deleting the world one unwatched corner at a time. And the thing about you is, you LOOK at things. Things stay put when you're about."),
    R("One of its machines is bouncing round the rooftops downtown right now. Big round thing. Calls itself VERTEX."),
    R("Check the mission table when you're ready. And take Pip. Pip needs to get used to stairs."),
    P('...bwee.'),
  ],
  rivetAgain: [
    [R("Mission table's over there when you're ready.")],
    [R('Mind the backs of things. Nobody ever looks at them. That\'s the trouble.')],
    [R("When you take VERTEX apart, bring me whatever's in the middle of it. Nothing that heavy ought to jump that high. I've got ideas.")],
  ],
  pip: [[P('Bwee!')], [P('bweee... (it glances at the stairs)')], [P('BWEE BWEE!')]],
  /** The mission table, before Mission 1 (it starts when the lines end). */
  table: [
    { who: 'TABLE', text: 'MISSION 1: SPRING LOADED. Downtown rooftops. VERTEX is culling them as it goes.' },
    R("Keep it in sight and it'll lead you to wherever it's hiding. Off you go!"),
  ] as Line[],
  /** ...and after. */
  tableDone: [
    { who: 'TABLE', text: 'MISSION 1: SPRING LOADED. Complete. VERTEX: beaten. VERTEX BOOTS: yours.' },
  ] as Line[],
  /** The mission table, before Mission 2 (it starts when the lines end). */
  table2: [
    { who: 'TABLE', text: 'MISSION 2: CUTTING EDGE. Meridian City. It is being cut out of the world, a street at a time.' },
    R("Not deleted. CUT. Clean through, like a cake. One of CULL's machines is doing it from the rooftops, and what it slices just... slides off."),
    R("There's a square in the middle where all the city's power comes in. That's where it's working towards. So that's where you're going."),
    R("It'll be cutting right behind you the whole way. So don't stop. Off you go!"),
  ] as Line[],
  rivetAfter: [
    [R('Jump, then jump again in mid-air. Go on, try it in here. Mind the lamps.')],
    [R("VERTEX was just the first. There's more of CULL's lot out there, deleting as they go.")],
    [R("A point's all you need, it turns out. One little place to push off from. I've been saying that about this workshop for years.")],
  ],
  wall: [{ who: 'WALL', text: 'THE TROPHY WALL. A piece of every boss you beat goes here. It\'s empty. For now.' }] as Line[],
  notesNone: [{ who: 'NOTE', text: 'THE NOTES BOARD. The Creator left notes around the world. You haven\'t found any yet.' }] as Line[],
};

/** MISSION 1: SPRING LOADED, by trigger (src/levels/mission1.ts). */
export const MISSION1: Record<string, Line[]> = {
  start: [
    R("Okay. Downtown. No fancy tools yet, I'm afraid. You've got a blaster and two good legs."),
    R("And there's VERTEX. The bouncy one, on the edge of the roof. Get after it!"),
  ],
  hop1: [V('OH. YOU ARE LOOKING AT ME. BOING.'), R("Did it just SAY boing?")],
  roof2: [
    R("Look where it was sitting! It's shedding springs. Huge ones."),
    R("You can't make a jump like that. But a coil that size could make it FOR you. Step on it!"),
  ],
  roof3: [P('BWEEEEE!'), R("You cleared the whole AVENUE! There's another one over there, by the old tank. Your call.")],
  sign: [V('THIS BIG SIGN. DO YOU KNOW WHAT HOLDS IT UP? ONE BOLT.')],
  topple: [R("It took out the ONE bolt! Look out! ...Oh. Oh, that's handy. That's a bridge.")],
  long: [
    V('COME ON THEN. ALL THE WAY DOWN HERE. BOING. BOING.'),
    R("Shockwaves! Those red ones HURT. Jump each one as it gets to you!"),
  ],
  corner: [R("You've got it! ...It went straight up. Where's it gone?")],
  atrium: [R("Dead end. Just walls, and a glass roof, and you're... standing on the glass roof."), R("What's that shadow? It's getting BIGGER.")],
  glass: [V('ONE PANE.'), P('BWEE BWEE BWEE!')],
  up: [R("Everybody in one piece? Good. It's left coils all the way up the balconies. Follow them out!")],
  site: [
    R("A tower going up. Well, the steel of one. Watch your feet on those beams."),
    P('bwee... (it looked down)'),
  ],
  load: [R("That crane's still running! Wait for the load to come round, and hitch a ride.")],
  planks: [R("Nobody's nailed those planks down. Don't stop on them. Do NOT stop on them.")],
  beam: [
    R("Top of the tower. That girder's just balanced there, over a... oh no. Oh, that's a seesaw."),
    R("Stand on the low end. If it comes down on the other one... just trust me. Stand on the green ring!"),
  ],
  flung: [P('BWEEEEEEEEEEEEEEEEEE!'), R("YOU'RE DOING GREAT!")],
  tower: [R("Down! In one piece! And that's the old water tower. It went in through the roof."), R("The door's open... which is never a good sign. Careful.")],
  intro: [
    V('YOU LOOKED AT ME. NOBODY LOOKS AT A VERTEX.'),
    V('ONE POINT. THAT IS ALL I AM. AND THIS WHOLE TOWER HANGS ON ME.'),
  ],
  /** Its cinematic, a line to a beat (main.ts times them). */
  cine: [
    R("It's gone quiet in there. Too quiet. ...Is that light coming through the roof?"),
    V('YOU LOOKED AT ME. NOBODY LOOKS AT A VERTEX.'),
    V('ONE POINT. THAT IS ALL I AM.'),
    V('AND THIS WHOLE TOWER HANGS ON ME. BOING.'),
  ],
  /** Tried again: straight in. */
  again: [V('BACK AGAIN? BOING.')],
  pinball: [V('OFF THE WALLS. ALL FOUR. KEEP UP.'), R("It's going round the walls! The red lines all cross where you're standing. Move!")],
  camp: [R("Don't stand still! It's homing in on you. Keep moving!")],
  shell: [R("Your shots are bouncing off its shell! Wait for it to open up... or hit it with an Ultra Blast and knock it out of the air!")],
  open: [R("It's open! Hit that bright bit in the middle!")],
  aim: [R("It's lining up! See the red line? That's where it's going. Get off it!")],
  knocked: [V('HEY. RUDE.'), R("You knocked it clean out of the air! It's open, get it!")],
  flare: [V('ONE POINT. THREE WAVES. COUNT THEM.'), R('Jump! And again! And again!')],
  won: [R("You did it! ...Hang on, there's something left. One little point of light, just hanging there on nothing. THAT'S what was doing the jumping. Bring it home!")],
};

/** MISSION 2: CUTTING EDGE, by trigger (src/levels/mission2.ts). */
export const MISSION2: Record<string, Line[]> = {
  start: [
    E('UNIT DETECTED. YOU ARE STANDING ON A LINE. I AM ABOUT TO CUT ALONG IT.'),
    R("That's him! And that's the street going, right behind you! Head for the square. RUN!"),
  ],
  /** The first stretch of it trembles. */
  warn: [R("When it shakes, it's about to go. Be somewhere else!")],
  gap: [R("He's had a bit out of the road. Take a run at it. Jump, then jump again!")],
  slices: [R("He's cutting ahead of you too! A red line on the road means a blade's coming down on it. Wait for it, then go!")],
  market: [
    R("Market Street. Health's thin out here, so spend it carefully. The drinks machines are full of the stuff. Shoot one open!"),
  ],
  loose: [R("Those yellow slabs are already cut through! They'll hold you for about a second.")],
  shop: [E('YOUR ROUTE IS INEFFICIENT. I AM SHORTENING IT.')],
  runners: [R("Now he's sending them down the street at you! Low ones, jump. High ones, slide!")],
  climb: [R("Road's gone up ahead. Up the scaffolding, planks to planks, and over the roofs!")],
  roofs: [R("Keep your speed up between the roofs. Don't look at what's happening behind you."), E('IT SHOULD LOOK. IT IS VERY PRECISE.')],
  ledge: [R("There's a big capsule up on that ledge on the right. The water tank's a step up. If you've time. Have you got time?")],
  tower: [R("That's a whole TOWER lying on its side! Run along it. Mind the windows, they won't hold you long!")],
  glass: [E('FORTY FLOORS. ONE CUT. YOU MAY APPLAUD.')],
  under: [R("Down into the underpass. He can't see you in there.")],
  dark: [E('I DO NOT NEED TO SEE YOU. I KNOW WHERE THE ROAD IS.')],
  plaza: [
    R("Meridian Plaza. The cutting's stopped! ...Oh. That's because he wants to see how you do against this lot."),
  ],
  rush: [
    E('ASSESSMENT COMPLETE. YOU ARE WORTH FINISHING. INCREASING SPEED.'),
    R("He's stopped playing! Last avenue! GO GO GO!"),
  ],
  square: [R("Grid Square. Nothing's cut past here. Fill up, get your breath. He's waiting for you.")],
  /** His cinematic, a line to a beat (main.ts times them). */
  intro: [
    E('ARRIVAL TIME: AS CALCULATED. GOOD AFTERNOON.'),
    E('I AM THE SHORTEST LINE BETWEEN TWO POINTS. EVERYTHING ELSE IS WASTE.'),
    E('DUEL PROTOCOL. EN GARDE.'),
  ],
  plan: [R("He runs on current, and those pylons carry the whole city's! Stand so there's one behind you, let him lunge, and step aside!")],
  retry: [E('REMATCH ACCEPTED. EN GARDE.'), R("Pylon behind you, let him come, step off the line!")],
  hint: [R("His guard's turning your shots! Hit him when he's open after a swing. An Ultra Blast knocks it aside, but he'll be braced for the next.")],
  shorted: [E('SURGE. SURGE. REBOO-'), R("He's put his blade in it! He's DOWN! Hit him with everything!")],
  shorted2: [R("Right through him! Get in there while he's down!")],
  counter: [R("He's gone still. That's a counter! Shoot him now and he'll go straight through you. Wait it out!")],
  riposte: [E('PATIENCE, LITTLE MACHINE.')],
  read: [E('PATTERN FOUND. YOU ALWAYS GO THAT WAY.'), R("He's learning you! Watch where the line IS, not where it was last time!")],
  grid: [R("He's measuring the whole square! Get between the lines!")],
  /** Half health: he shuts down... */
  half: [E('LIMIT REACHED. SHUTTING D-'), R("Is that it? Did you... is he OFF?")],
  /** ...and the horizon goes. */
  split: [
    E('LIMITS REMOVED.'),
    R("He's cut the WHOLE CITY away! And the covers off the pylons. Those lamps are breakers! Shoot one when he's busy on that island, and it all goes live!"),
  ],
  armed: [R("It's thrown! One second! Don't be standing on that one!")],
  onYou: [R("OW! Be off that island when it goes. Or in the air!")],
  evaded: [E('I SAW THE LAMP.'), R("He hopped off! Throw it when he's in the middle of something. He can't stop himself then!")],
  siphon: [R("He's plugged himself in! He's mending! Shoot THAT breaker, NOW!")],
  bits: [R("The fins are off his back! They go where the line goes. Shoot them down, there's health in some of them!")],
  won: [
    E('CALCULATION... ERROR. YOU WERE NOT... THE SHORTEST LINE.'),
    E('...A CLEAN CUT. WELL FOUGHT.'),
    R("You did it! He's dropped his sword! Grab it, and get yourself home before the rest of this place remembers it's not attached to anything."),
  ],
  lost: [R("It went out from under you! Back up, and keep moving this time. It won't wait!")],
};

/** Mission 3: SURFACE TENSION, the salvage dive (src/levels/mission3.ts), by trigger and event. */
export const MISSION3: Record<string, Line[]> = {
  start: [
    R("Okay, I'm on the radio from the Hauler. See the dark patch in the shallows? That's a hole, and it goes a long way down. FACE is at the other end of it."),
    R("It's put seven power pylons in the caves down there, with big cables running off them. That's its power."),
    R("Every one still standing makes its shell thicker. So shoot them down. Each one you take out, it's that much weaker."),
    R("Or leave them, if you want FACE with a shell like a bank vault. Your call."),
  ],
  reef: [R("Lovely down here, isn't it? No, you can't hold your breath. You haven't got any. That's the good news."), P('bwee? (it would like to know what the bad news is)')],
  hole: [R("That's the blue hole. It goes straight down. Let yourself sink. Hold jump and you'll kick back up. Slide, and those boots will jet you along.")],
  cathedral: [
    R("Look at the SIZE of it. Pip's sonar never even found the walls."),
    R("There's a door on the far side with one of FACE's skins across it. Follow the cable. Whatever's feeding it, break that."),
    R("Is that a SUBMARINE? Somebody lost a SUBMARINE down there?"),
  ],
  skin: [R("Shots won't do it. It's all surface, that thing. Find its pylon: up on top of the broken column.")],
  opened: [R("The skin's down! Swim through. Careful: I can hear water moving on the other side. A LOT of water.")],
  pocket: [R("Air! Well, you don't need it. But it's nice to know it's there.")],
  slip: [R("Slipstream! Don't fight it, steer. It'll take you wherever it's going."), P('bwee? (where IS it going?)'), R('...Forwards!')],
  well: [
    R("It's pushed the sea out. The whole hall, bone dry, and all that water just... standing there, waiting."),
    R("The way on's up near the roof. The pylon up there is holding the sea back. I'm not saying break it. I'm saying it's right there."),
  ],
  column: [R("Those pillars are water. Walk in and swim up. Come out of the side at the top.")],
  flood: [R("HERE IT COMES! Stay on top of it! It'll carry you up to the way out!")],
  black: [R("I've lost the picture. It's too dark. You've only got your own light down there."), R('There is something glowing. A pylon, maybe? Go and have a look.')],
  lure: [R("THAT'S NOT A PYLON. SWIM! SWIM SWIM SWIM!"), P('BWEEEEEE!')],
  hall: [R("That's FACE's front door. And that's the thickest skin I've ever seen. You haven't got anything that'll go through that. ...That fish might have.")],
  charge: [R("It's lining up on you! It can't turn once it's going. Get in front of FACE's gate... and then don't be there.")],
  miss: [R("Straight past the gate! Float right in front of it, and move when it goes.")],
  stuck: [R("It went straight THROUGH! It's stuck fast! Go on, under its chin, quick! Good fish! GOOD FISH!")],
  dome: [R("That's it. FACE's dome. Whatever's in there, it's been waiting for you.")],
  lost: [R("A collector got one! That's going to show up on FACE's shell.")],
  all: [R("That's all seven pylons down! FACE has no power left. Go and knock on its door.")],
  intro: [
    F('HALT. YOU ARE OUTSIDE.'),
    F('I HAVE DRAINED MY ROOM. WATER BENDS THINGS. NOTHING BENDS ME.'),
    F('I AM THE SURFACE. EVERYTHING HAS ONE. NOTHING GETS PAST IT.'),
    F('I WILL SHOW YOU MY GOOD SIDE. I HAVE ONLY GOOD SIDES.'),
  ],
  retry: [F('BACK AGAIN. I HAVE ALREADY BEEN REPAIRED.')],
  half: [F('A GAP? THERE ARE NO GAPS. THERE IS ONLY... REPAIR.')],
  pods: [R("It's sticking turrets on the walls! One shot pops one. Every one you leave up, it mends itself faster.")],
  anchors: [R("Its shell's gone solid. Gold! It's tied itself to those big pods up on the walls. Shoot them down!")],
  again: [F('AGAIN. I REINFORCE. I ALWAYS REINFORCE.')],
  burst: [R("That's the last one! Its shell blew. It's wide open. Hit it, hit it now!")],
  scan: [R("Beam! It's sweeping the floor. Jump over it, or get a pylon between you and it.")],
  roll: [R("It's shutting up tight... it's going to ROLL! It can't turn! Get in front of one of its own pylons, and then jump clear!")],
  cracked: [F('MY OWN FURNITURE.'), R("Cracked it right open! Hit the core!")],
  mask: [F('ENOUGH. NO MORE SIDES. ONE FACE.'), F('LOOK AT IT. LOOK. AT. IT.')],
  shout: [R("Its mouth's open! That's the core in there! Shoot it in the mouth! Sorry. That's so rude.")],
  hint: [R("Its panels break! Make a hole and shoot the core through it, before it grows back.")],
  won: [
    F('...I HAVE BEEN... SEEN THROUGH.'),
    R('Its panels! Grab one. I can make that into something.'),
    R("...Hang on. Your Ultra Gun's smoking. That last flash off its dome went straight back down the barrel. Bring it home. Carefully."),
  ],
};

/** Mission 4: LINE OF SIGHT, RAY's tower (src/levels/mission4.ts), by trigger and event. */
export const MISSION4: Record<string, Line[]> = {
  start: [
    R("There it is. A lighthouse. It used to bring ships in. Now RAY lives in the top of it, and it doesn't bring anything in."),
    R("That light isn't a light. It's RAY, LOOKING. So we go up in the dark."),
  ],
  light: [
    R("Watch how it swings. If it's on you and there's nothing between you, it's seeing you. That eye by your crosshair says how much."),
    R("Fills up, and it shoots you. Straight down the light, and your shell won't stop light. Get behind a statue!"),
  ],
  second: [R("Another one, from the other side. Wait for it to pass, then go. Shadows are your friends.")],
  door: [R("The big one over the door goes right across. Behind the statue, let it by, then straight in.")],
  well: [
    R("Whoa. It's hollow. All the way up."),
    R("There's a lamp going round that column, and something walking about at the back. Stairs are along the far wall. Keep a pillar between you and the light."),
  ],
  watcher: [R("That walking lantern's all shutter in front. Shots just bounce off, and then it knows. Get BEHIND it. One good cut.")],
  gallery: [R("Two beams up here, opposite each other. When one's just gone by, you've got half a turn. And mind the gaps.")],
  archive: [
    R("Books! Hundreds of thousands of... oh. They're all the same book. It's called LOOKING, by RAY."),
    R("Watchers in the stacks. They only look where they're going. You don't."),
  ],
  fuse: [R("Ooh. See that brass box on the wall? That's the fuse for the lamps in here. Shoot it and you'll have the dark to yourself for a bit.")],
  fuseOut: [R("Lights out! Go, go, before it comes back on!")],
  reading: [R("Nothing's looking in here. That's... nice? I don't like how nice it is.")],
  mirrors: [
    R("Careful! That one isn't for looking. It's RAY's light, loose, and it BURNS. Over it or under it."),
    R("It's bouncing off those mirrors. Shoot one and it turns. Get the light into that socket by the far wall and I bet the door opens."),
  ],
  beamHome: [R("It's in! Door's open. Remind me to never play pool with you.")],
  outside: [
    R("Outside. Okay! Don't look down. It's just clouds. I think it's just clouds."),
    R("Searchlights, on little airships. The fins on the ledges will hide you. So will the cradles, if you stay behind the screen."),
  ],
  shaft: [
    R("The shaft. Straight up the middle. And that at the top of it is... an eye. A really, really big eye."),
    R("It opens every few seconds and sees EVERYTHING in here. Hear it ticking? Third tick, be in a box."),
  ],
  halfway: [R("Halfway! Don't rush it. Tick, tick, box. Tick, tick, box.")],
  alarm: [R("That woke things up! Everything near you!")],
  spotted: [R("It sees you! Break the line! Get something in the way!")],
  unseen: [R("It lost you. Phew. Breathe.")],
  hit: [R("Ow! Okay. So THAT is what it does. Right through your shell!")],
  intro: [
    Y('I SAW YOU ON THE CAUSEWAY. I SAW YOU ON THE STAIRS.'),
    Y('I SEE EVERYTHING I LOOK AT. AND I LOOK AT EVERYTHING.'),
    Y('HOLD STILL.'),
  ],
  plan: [
    R("Lid shut, nothing gets in. But it has to OPEN it to look at you. So when it stares, stare back. With the gun!"),
    R("Get off the line when it goes red. And if it ticks, look away!"),
  ],
  retry: [R("It has to open its eye to see you. That's when you hit it. Off the line when it goes red!")],
  arms: [R("It's a lighthouse again! Jump the light. The high ones, slide!")],
  flash: [R("It's ticking! Don't look at it! LOOK AWAY!")],
  dazzled: [R("You looked. I said don't look! Everyone looks.")],
  suns: [R("Those are slow. Slow enough to hit back! Swing at one!")],
  act2: [
    Y('YOU HIDE WELL. LET US SEE HOW WELL. IN THE DARK.'),
    R("It can't see you now either, not unless its light's on you. Go round the columns, get close behind it, and hit it hard."),
    R("Two of those are just reflections. The real one's gold."),
  ],
  seen: [R("It's got you! Off the line!")],
  ambush: [R("HA! It never saw you coming!")],
  act3: [Y('ENOUGH. NO MORE DARK. NO MORE ANYWHERE TO HIDE.'), R("It's turning everything up! Hang on!")],
  last: [Y('LOOK. AT. ME.'), R("That's all of it, in one shot! Don't dodge it! SWING! Send it back!")],
  hint: [R("Its lid's shut. Nothing's getting through that. Wait for it to open up and look at you.")],
  won: [Y('...OH. SO THAT IS WHAT... I LOOK LIKE.'), R("Grab its beam! I bet I can make a line out of that.")],
};

/** Mission 5: DRAW DISTANCE, FOG's marsh (src/levels/mission5.ts), by trigger and event. */
export const MISSION5: Record<string, Line[]> = {
  start: [
    R("This is as far in as the Hauler can go. Past here the world just... isn't drawn. Fog where the world should be."),
    R("But listen. Hear that beeping? That's Pip! It's in there somewhere, and it's calling."),
    R("Keep beeping, Pip. We're coming. Just keep beeping."),
  ],
  marsh: [
    R("Can't see a thing. There's a path here, I think, it just... isn't drawn. See that spark? That's a lantern. SHOOT it!"),
    R("Stay where it's lit. Whatever that is out there, it doesn't like the light."),
  ],
  lit: [R("Look at that! The boards came in! They're only there while there's light on them. And it won't burn for ever, so go!")],
  low: [R("That one's going out! Get to the next!")],
  dark: [R("You're in the dark! It's closing in on you! Get to a light!")],
  ember: [R("An ember! You can carry that. It's your own bit of light, so the path comes with you. Not for long, though!")],
  bite: [R("That was NOT a lantern! The green ones on the strings, those are ITS lights. Shoot them, don't stand under them!")],
  causeway: [R("It's an old causeway. The lanterns go all the way along it. Light one, cross, light the next.")],
  village: [
    R("Roofs. There's a whole village under there. It went under when the fog came in."),
    R("There were people in those houses once. I hope somebody was looking when they left."),
  ],
  ferry: [R("There's a ferry! Hop on, it runs by itself. Its lamp's out, so keep shooting that, and mind the snags.")],
  tower: [R("A bell tower. It goes up... and up. I think it goes up out of the TOP of this. Pip could hear a bell from anywhere!")],
  climb: [R("The steps aren't drawn either. Lanterns, on the way up. You know what to do.")],
  above: [
    R("Oh. Oh, WOW. That's the sun. That's an actual sunset. You're standing on top of it!"),
    R("Something's moving down there. Under the cloud. It's... it's BIG. Get that bell clear and ring it!"),
  ],
  bell: [
    P('BWEEE? BWEEEEE!'),
    R("That's Pip! It heard you! It's... coming this way? No. It's IN that thing. And now that thing knows where you are."),
    R("There's water down there. Deep water. Dive. DIVE!"),
  ],
  bank: [R("You're down. Grab that ember, and when I say run...")],
  run: [R("That noise. That's not wind. Stay in your light, and keep moving.")],
  chase: [R("It's behind you! RUN! Don't look back! There's another ember on the island!")],
  away: [R("You're through. It's gone on ahead. Pip's beeping, right in front of you.")],
  pond: [R("Lanterns, in a ring. Standing stones. This is where it lives. Pip's in there with it.")],
  intro: [
    G('YOU CAME A LONG WAY TO SEE NOTHING.'),
    G('PAST HERE, THERE IS NOTHING TO DRAW. THERE IS ONLY ME.'),
    G('AND THE LITTLE LIGHT. IT IS MINE NOW.'),
    P('bwee... (its light blinks, faint, from deep in the fog)'),
  ],
  // A retry (no cinematic): FOG, from somewhere in the mist
  retry: [G('BACK AGAIN. THE MIST REMEMBERS YOU. IT DOES NOT REMEMBER ANYONE ELSE.')],
  // After the cinematic: the lanterns
  relight: [R("In the dark, you can't touch it. It's fog! But light a lantern, and whatever's in the light is REAL. Get one between you and it, and let it come!")],
  rush: [R("When its eyes light up, it's coming at you! Step aside, and get it as it crosses the light!")],
  snuff: [R("It's going to put that lantern out! It has to hold still to do it, and it's in the light. GET IT!")],
  act2: [
    G('YOU LIKE THE LIGHT. THEN SEE ME. SEE ALL OF ME.'),
    R("It's breathing it in. All of it. The whole marsh. That's... that's the fog. ALL of the fog. Standing up."),
  ],
  hands: [R("Its hand's right over you! Get it to come down by a lit lantern and it'll be solid. Break BOTH its hands!")],
  gale: [R("It's breathing in! It'll blow you clean off! Get behind one of those stones!")],
  slump: [R("It's down! It's DOWN! Pip's right there in its chest! Hit it with everything!")],
  act3: [
    G('NO MORE LANTERNS. NO MORE ANYTHING. WHICH ONE IS ME?'),
    P('BWEE! BWEE! BWEEEEE!'),
    R("That's Pip! It's holding its light on! They all look the same, but only ONE of them has a red light in it. Shoot THAT one!"),
  ],
  shape: [R("That one was just mist. Look for Pip's light!")],
  last: [G('NO. NO. IT IS MINE. IT IS THE ONLY LIGHT I HAVE.'), R("It's running! It's got Pip! Don't shoot, CATCH it! Get right up to it and grab that little guy!")],
  won: [
    G('...THE FOG... IS... LIFTING...'),
    P('BWEEEEEEE!'),
    R("PIP! Oh, come here, you. Come HOME, the both of you. I'm putting the kettle on."),
  ],
};

/**
 * The first time you meet each of CULL's newer machines, Rivet radios a tip (once a save: Save.met keeps
 * `machine:<kind>`). src/main.ts says them when one has noticed you.
 */
export const MACHINES: Partial<Record<string, Line[]>> = {
  warden: [R("That one's carrying a riot shield! Shots off the front just bounce. It turns slow: get round the side, or let it bash and hit it while it's open.")],
  bomber: [R("Bomber overhead! Watch for the red ring on the ground. That's where it lands. Keep moving!")],
  splitter: [R("Careful, that blob splits when you break it! Two little fast ones. Have your next shots ready.")],
  heavy: [R("That's a heavy! Armour all over: go for its head, or get round to the glowing core on its back. When its eye burns, a beam's coming in low: jump it. Get close and it slams the floor: jump the ring, and it's wide open!")],
  burrower: [R("Something's digging under the floor! It comes up right where you're standing. Step off the shaking ground and hit it while it's up!"), P('bwee! (it watches the ground nervously)')],
};

/** Mission 6: WHICH WAY IS UP (src/levels/mission6.ts). Keyed by trigger id, plus the fight's lines. */
export const MISSION6: Record<string, Line[]> = {
  start: [
    R("That's NORMAL's fortress. Rooms, hanging in the sky, on nothing. Don't ask me how. I think CULL stopped asking."),
    R("Pip heard about this one, in the fog. NORMAL decides which way is down in there. And whatever it decides, everything FALLS that way. You included."),
    P('bwee? (it tilts sideways to look at it)'),
  ],
  islands: [
    R("I can't get the Hauler any closer than this: she started falling sideways. You'll have to hop it: those islands, one to the next."),
    R("Double jump for the far ones. And there's a gun post on the second. Of course there is."),
  ],
  gap: [R("That gap's too wide. But see the light over that little buoy? Ray Line to it, then on to the landing pad.")],
  fortress: [R("Gun posts on those ledges. They fire in threes: count them, then move.")],
  roomA: [
    R("See the gold panel on the side wall? Walk right into it, and that wall's the floor."),
    R("And that iron cube's not bolted down. There's a plate on the wall across from it. If that wall were DOWN..."),
  ],
  outA: [
    R("Ha! Two tonnes, and you never laid a finger on it. Remember that. Everything loose falls when the room does."),
    R("Now the walkway's broken off. When that violet strip's lit, it throws you. Run, and jump while it's LIT."),
  ],
  bridge: [
    R("Is that floor GLASS? And what's that hanging over it? More of those cubes. Clamped. For now."),
    R("Glass floor. Heavy things. Whatever you do, do NOT stop."),
  ],
  roomB: [
    R("No door out. But that's a glass patch in the floor, and there's a cube. It just isn't over the glass. Yet."),
    R("Go round it: side wall, ceiling, other wall, back down. The cube goes round too. Mind it doesn't land on YOU."),
  ],
  outB: [R("Straight through! After you. Mind the edges.")],
  tipping: [
    R("Long hall. Nice pillars. Why's the door shut behind you? Oh no. Oh, I don't like the way it's leaning."),
    N('THAT END IS DOWN.'),
  ],
  outFall: [
    R("You're alive! You fell down a CORRIDOR. Sixty metres of it! There's a lift strip: step off into it, it'll take you back up."),
    P('bwee-DING! (it is being the lift)'),
  ],
  deck: [R("Shield on that one. Get round it.")],
  house: [
    R("Stairs on the walls. Doors on the ceiling. Somebody lives here. Somebody AWFUL."),
    R("Two cubes this time, and two plates, high on the far wall. The way out's behind there too. Go round it and let them fall."),
  ],
  outHouse: [R("Both plates! You're getting good at this. That should worry somebody.")],
  court: [
    R("NORMAL's front yard. Those strips push you back the way you came, and there's a gun tower each side. Use the pillars."),
    R("Then it's just the big hall. That's where it lives."),
  ],
  /** Its cinematic, a line to a beat: the lights; it points, and the hall goes over, and back; at you. (A retry: `retry`.) */
  intro: [
    N('YOU HAVE BEEN STANDING THE WRONG WAY UP.'),
    N('THAT WAY IS DOWN.'),
    N('AND NOW IT IS NOT.'),
    N('I DECIDE WHICH WAY YOU FALL.'),
  ],
  plan: [
    R("Shots bounce right off it! But those cubes won't. It's got gold pads on every wall, and three of those cubes lying about."),
    R("Get it BETWEEN a cube and a wall. The pad lights up white. Walk into THAT wall, and drop a cube on it!"),
  ],
  retry: [R("Same as before: get it between a cube and a wall, and walk into the white pad.")],
  hint: [R("Nothing gets through that armour! Don't shoot it, DROP something on it. Find a white pad, and walk into it.")],
  slam: [R("Its base is glowing. It's going to slam! Jump the ripple!")],
  crushed: [R("Right on the head! It's down, and it's wide open! Everything you've got!")],
  act2: [
    N('ENOUGH. THIS IS MY HALL. I WILL DO THE TURNING.'),
    R("When it points at a wall, that wall's about to be DOWN. Watch the cubes! You can still use the pads, if you're quick."),
  ],
  half: [
    N('NO MORE WALLS FOR YOU. YOU WILL STAY WHERE YOU ARE PUT.'),
    R("The pads are out, and the cubes are gone! But something fell out of it. Those are its BOOTS! Grab them!"),
  ],
  boots: [
    R("Gravity Boots! Push into anything striped and you walk straight up it. Get up those pillars!"),
    R("And look UP. That's the biggest plumb bob I ever saw, right over its head. Four locks, one on each balcony. Shoot them off!"),
  ],
  lockShut: [R("You can't get at that lock from down there. Up a striped pillar, onto the balcony!")],
  pulled: [R("It's pointing along your balcony! Move, or it'll pull you off!")],
  lock: [R("One gone! The plumb dropped a notch, right on its head. It's down: get some shots in! Three to go!")],
  plumb: [R("One lock left. One! That whole thing's hanging by a thread!")],
  crash: [
    N('NO. NOT THAT WAY. NOT DOWN. NOT DOWN!'),
    R("You're falling! So is IT! There's nothing under it to keep that armour shut! Shoot! Keep off those rings, there's rubble coming up!"),
  ],
  lunge: [R("It's coming up at you! Get out from over it!")],
  won: [
    N('...WHICH WAY... IS... UP...?'),
    R("Whichever way YOU say, now. And keep those boots on! They're yours. Come home and let me have a look at how they're strapped, before you fall off a ceiling."),
  ],
};

/** The walker mission: OUT OF PROPORTION. SCALE's shrunken town, in Rivet's walker (src/levels/walker.ts). SCALE talks
 *  small when it's small, and BIG when it's big. */
export const WALKER: Record<string, Line[]> = {
  start: [
    R("How's she feel? Four metres of walker, built out of the Hauler's spare everything. Mind your head on the sky."),
    R("Fire's her guns: one on each arm, and they fire together. They never overheat: hold it down as long as you like."),
    R("The blast button's her cannon. It throws a ball of lightning the size of a car, and it bursts where it lands: anything near it gets a jolt."),
    R("Rockets in both shoulders, on the blade button: aim near something and they'll find it. The Ray Line's button: STOMP."),
    R("Hold jump and her boosters lift her. Tap slide and she's GONE, whichever way you point her. Keep it held and she skates, and anything in the way of two tonnes of her had better not be. It all comes out of the same fuel, and that fills back up in no time once her feet are down."),
  ],
  /** At the bottom of the quarry, where she's set down; out of it, over the causeway, into the football ground. */
  walkerQuarry: [
    R("Sorry about the quarry. It was the only flat bit to set you down on. Up the benches with the boosters, one at a time: the fuel fills back up every time you land."),
    R("Or the haul road, up the side. Slower. Steps all the way. She takes steps."),
  ],
  walkerReservoir: [
    R("The reservoir. SCALE took that too. The road goes over on the causeway, but somebody's left the swing bridge open."),
    R("See the blue cube hung off the end of it? That's one of SCALE's handles. It's left them on EVERYTHING. Shoot it and see what happens. Or go for a paddle."),
    P('bwee! (it would like to go for a paddle)'),
  ],
  walkerStadium: [
    R("The football ground. Nobody's playing today. They were putting up a new stand: see the cranes? Push one over onto those guns in the stands."),
  ],
  walkerDrop: [
    R("Look down. LOOK DOWN. That's a whole town round your ankles. SCALE shrank it, ground and all, and left it sat in a hole. Hills and all."),
    R("Pip checked: everybody got out when it started shrinking. Nobody's home. So don't tiptoe. Anything lower than her knees, walk right through."),
    P('bwee... (it is apologising to the houses in advance)'),
  ],
  /** Up on the hill, the first look over SCALE's town; and off its far side, onto the motorway's bank. */
  walkerHill: [
    R("SCALE scooped up the hill with the town. Village and all. You can see the whole place from up here."),
    R("Road goes over the top. Lanes go round the bottom, either side, and there are stairs between. Your call."),
  ],
  walkerBank: [R("The motorway's up on its bank from here. Stay up top with the traffic, or take the stairs down to the farm or the shops. Big drop either side, mind. Boost back up if you change your mind.")],
  /** CULL's walkers, the first one you meet. */
  strider: [
    R("Hang on. That's a walker. That's MY walker! It's got my knees! CULL's copied my walker and painted it BLACK!"),
    R("It'll boost out of the way when you've got it lined up. So let it show off. When its vents pop open it's cooking: that's when you let it have everything."),
  ],
  walkerJam: [
    R("The motorway into town. Everybody left their cars when it started shrinking. Nose to tail, all the way in."),
    R("They're insured. Probably. Walk through."),
    P('bwee! (it is counting the cars, and has lost count)'),
  ],
  /** Her beam, the first time it picks something up. */
  grab: [
    R("Oh, you found the beam! I put that in for moving scrap. Use it again and she throws whatever she's holding. Hard."),
    P('bwee! (it is very excited about this)'),
  ],
  /** CULL's drop-ships, as each comes in; and the first one shot down. */
  dropship1: [
    R("Something coming in over the rim. Black, white trim, red eyes. That's CULL's. It's dropping machines on the pitch!"),
    R("Shoot it down before it drops the lot. Or throw a car at it. I'd throw a car at it."),
  ],
  dropship2: [R("Another drop-ship! CULL really doesn't want you near SCALE.")],
  dropship3: [R("One over the shops! There's a whole car park under it. Help yourself.")],
  dropship4: [R("Another one, over the works! Bring it down on the fuel tanks. Go on. For me.")],
  dropship5: [R("Drop-ship over the railway! It's a busy afternoon for CULL.")],
  dropship6: [R("Downtown, another one. I've stopped counting. Pip hasn't.")],
  dropship7: [R("Here comes the last one. A big wave in this one. Bring it down on the towers for me.")],
  shipDown: [R("DOWN IT GOES! Mind where it lands. Actually, don't. It's CULL's town now, apparently.")],
  /** A tower (or crane) toppled, the first time; then one that took three or more with it. */
  timber: [
    R("TIMBER! Look at it go! And it landed on the next one. Things fall AWAY from you, by the way. Aim your demolition."),
    P('bwee!! (it is doing the falling-tree noise. badly)'),
  ],
  domino: [R("Dominoes! One knocks the next knocks the next. I'd tell you that's not how buildings work, but it is today.")],
  /** A fuel tank going up, the first time. */
  fuel: [R("Fuel tanks! They go BANG, and they set off the next one. Lure CULL's machines over there and light one up.")],
  /** A rampage of twenty or more. */
  rampage: [
    R("Twenty in one go! That's not demolition, that's a weather event."),
    P('bwee... (it has started a second box of apology cards)'),
  ],
  walkerWorks: [R("Factory on the right. See those white tanks? Fuel. Shoot one and stand well back. Or don't. She's armoured.")],
  walkerSite: [R("A building site. Those cranes are taller than you, and they'll fall over the way you push them. Have a think about what's on the other side.")],
  /** SCALE's handles, the first time each kind goes. */
  bridge: [
    R("HA! It stretched! The whole road, like toffee! Blue's long, red's wide, green's tall. If there's a handle on it, shoot it."),
    P('bwee! (it would like to be taller, please)'),
  ],
  ram: [R("Out it goes, straight across, and it flattened the lot of them! Give it a second and it'll go again.")],
  lift: [R("Going up! Stand on it NEXT time. Or boost up onto it now. You can walk right over the towers from up there.")],
  gate: [
    S('MY TOWN. MY RULES. NO TOYS PAST HERE.'),
    R("It's pulled the whole stand up in your way! There's its green handle, halfway up. Let it down again. Hard."),
  ],
  squash: [
    S('HEY.'),
    R("FLAT as a pancake! Off you go. And that was SCALE, by the way. That hill that keeps looking at you."),
  ],
  press: [R("The shops are slamming shut across the street! Watch them shake, let them go, and dash through while they're open. Or shoot a red handle and jam it.")],
  jam: [R("Jammed! That one's shut for business. Open for business. You know what I mean.")],
  express: [
    R("That little train? It isn't little any more! SCALE's grown it! When the line lights up, get OFF the line!"),
    P('BWEE! (it is delighted. it loves trains)'),
  ],
  wreck: [R("You derailed a TRAIN! With your GUNS! Pip's gone very quiet. Say something nice about trains.")],
  /** Shrunk: as it happens, in the street, and out of it. */
  shrunk: [S('YOU KEEP TREADING ON MY THINGS. LET\'S SEE HOW YOU LIKE IT.')],
  street: [
    R("Where've you gone? You've... oh. Oh no. You're in the road. You're about as big as a cat. The HOUSES are looking down at you."),
    R("There's a green handle at the far end of the street, right down there under the light. Green's TALL. Get to it! And watch the sky!"),
  ],
  hammer: [R("Shadow! That's SCALE's hand coming down! When it stops moving, MOVE!")],
  back: [
    R("THERE she is! Up through the suburbs like a very angry daisy!"),
    P('bwee-ee! (it had been looking for you with a magnifying glass)'),
  ],
  walkerRail: [R("A train set! It used to be a real train. Careful on the line, then up the steps: the whole town climbs from here, uphill all the way to the square. And mind the rammers coming down the main street: SCALE's been at them, and they come up to her chest.")],
  walkerTown: [R("Downtown. The office blocks come up to her chest: too tall to walk through. STOMP them, shoot them, or take the streets round.")],
  walkerTowers: [R("Skyscrapers, wall to wall across the town, and the square up on the top of the hill behind them. Taller than you! Well. Just. Bring one down with the cannon, or walk up and STOMP till it goes.")],
  walkerPlaza: [R("The square's up these steps, right at the top of the town. Pip's readings are off the scale. Ha. Off the SCALE. Sorry. Go carefully.")],
  /** Its cinematic: it grows itself up out of a street lamp's worth of nothing. (A retry: `retry`.) */
  intro: [
    S('oh. you brought a bigger toy.'),
    S("THAT'S SWEET."),
    S('LET ME HELP. EVERYTHING LOOKS BETTER BIGGER.'),
  ],
  plan: [
    R("It's armoured all over at that size! But each arm's got a handle on the end. Break one off and it can't hold its size, AND it's lost that trick!"),
    R("Shoot them, or boost up over one and STOMP in the air: you'll dive. Come down on a handle with all two tonnes of you!"),
  ],
  retry: [R("Back at it. It remembers where you'd got to, and so do I. Come on.")],
  ring: [R("Shockwave! Hop it, boost over it, or get up the steps round the edge: they roll along the ground, so they go under you up there!")],
  volley: [R("It's throwing things! They get bigger as they come. Keep moving!")],
  sweep: [R("It's ducked, and that red arm's coming all the way round! Get off the ground and let it go under you!")],
  lance: [R("Blue line! That's where the arm's going! Dash off it, sideways. Then it's stuck, and the handle's right there!")],
  shrink: [
    S('no. no no no. not SMALL.'),
    R("It's shrunk! It's open! Everything you've got! Boost up and dive on it!"),
  ],
  grow: [
    S('THERE. MUCH BETTER.'),
    R("It's grown back! One handle fewer, though. Again!"),
  ],
  last: [
    S("i can't... get a grip... on anything..."),
    R("That's all three handles! It can't get big again! Hit it with everything!"),
  ],
  /** Act 2: it shrinks you. Act 3: you both grow, and go on growing. Act 4: it can't stop shrinking. */
  act2: [
    S("fine. FINE. if i can't be big..."),
    S('...YOU CAN BE SMALL.'),
    R("Not AGAIN! It's using its own handles for hammers! They stick in the ground when they land: get round behind one and break it off!"),
  ],
  act3: [
    S('BIGGER. BIGGER. BIGGER. BIGGER.'),
    R("You're growing back! That'll do. That'll DO. Why aren't you stopping? I can see you from HERE! I'm in ORBIT!"),
    R("Watch where you put your feet, that's a county. It's just as big as you are, and it's not very steady: let it miss, and hit it while it's stuck!"),
  ],
  tall: [R("It's gone all tall! It's going to come down on you like a tree! Out from under it, sideways!")],
  wide: [R("Now it's a WALL! Over the top of it! Boost!")],
  stuck: [R("It's flat on its face! NOW! Guns, rockets, the cannon, all of it!")],
  speck: [
    S('eep.'),
    R("Where'd it... oh. Oh, that's tiny. That's a MOUSE. It's too small to shoot! After it! TREAD on it!"),
  ],
  won: [
    S('...it was all... out of... proportion...'),
    R("SCALE's down! And look: the town's growing back. Every house, every tree, back to its own size. Er. Apart from the ones you walked through. We'll send a card."),
    R("Stay there while Pip works out how to get you back down to a size that fits in the hold. Then come home, and park her gently. She's held together with tape."),
  ],
};

/** The night line: CONTINUITY. SPLINE's line, at night (src/levels/nightline.ts): three rails, ridden all the way. */
export const RAILYARD: Record<string, Line[]> = {
  start: [
    R("SPLINE's line. Three rails, high over the city, right across it to its roundhouse. And not a scrap of ground between here and there."),
    R("So you don't get off. Not once. Ride them the whole way: round the corners, up the tower, all of it. It's night, so watch for the lamps."),
    P('bwee-eee! (it is sliding down the inside of the hold on its tummy)'),
  ],
  railStart: [R("Run off the end of the platform and jump onto a rail. Any of the three. You'll stick, and you won't slow down. Not on this line.")],
  nlHop: [R("Crate on your rail! Hold the stick left or right and jump: you'll hop across onto the next rail that way. Jump with the stick straight and you just jump.")],
  nlJump: [R("Low beam across all three! Jump it. You'll land back on your rail.")],
  nlBreaks: [R("The rails are broken up ahead. Not all at once, mind: one here, one there. Be on one that's still going.")],
  nlChase: [
    R("Something's coming up behind you. Bombers! They'll keep up with you and drop bombs where you're GOING."),
    R("See a red ring on your rail? Hop off it. Or shoot them, if you can do that and steer."),
  ],
  nlKneel: [R("High beam! You can't jump that one. Crouch down low, the slide button, and boost under it.")],
  nlTurn: [R("Hard right! Lean into it. The line turns down the boulevard, and there's traffic on it.")],
  nlTrain: [R("Headlights! A train on the right-hand rail, coming straight AT you. Get off its rail. Any other rail. Now!")],
  nlSweep: [R("Sweepers! Gates sliding across the rails. Watch where they're going, not where they are, and be on the rail they're not.")],
  nlFork: [
    R("The line splits ahead. The left rail climbs away on its own: the high line, over the rooftops. Gaps to jump, a drop to swing, and the good stuff up there."),
    R("Or stay low on the other two. It's lasers down there. Your call. Pick a rail."),
  ],
  nlLasers: [R("Lasers across the rails. On, off, on. When one's on, you don't want to be on that rail. Hop, or time it.")],
  nlRoof: [R("The high line! One rail, all yours. Jump the gaps, kneel the beams, swing the drop. Don't look down. Actually do, it's lovely.")],
  nlTower: [R("See the tower? SPLINE's wound its line round it, all the way down. Keep your speed through the spiral. It's a long way round.")],
  nlCull: [R("It's culling the rails! A piece flickers, then it's gone. See one flicker ahead? Get off it before you get there.")],
  nlSwing: [
    R("The line's out ahead. Nothing but a long drop, and hooks of light over it. One over every rail."),
    R("Fly off the end and Ray Line the hook: you'll SWING. Let go with jump as you come up the far side, and come down on the rails past the drop."),
  ],
  nlAlley: [R("More bombers. Keep hopping. Keep moving. Don't give them a straight line to aim at.")],
  nlTiers: [R("Three rails, three heights now. Up one, down one. Hop up to get over trouble, hop down to get under it.")],
  nlGrand: [
    R("The big drop. The river's under there, a long way down. Three rows of hooks across it."),
    R("Swing, let go, Ray Line the next, swing, let go. Don't stop and you'll fly. Pip says go like a spider. I don't know what that means."),
  ],
  nlFinal: [R("Last stretch! Uphill, then all the way down to SPLINE's door. Boost the climb. More bombers on your tail.")],
  railYard: [R("The roundhouse. End of the line. Something in there is drawing on the sky. Pip says they're very smooth lines. Too smooth. The door'll shut behind you.")],
  /** Its cinematic: it draws its infinity. (A retry: `retry`.) */
  intro: [
    SP('ah. a point. how ugly. points are where lines stop.'),
    SP('the line did not end here. my line does not END.'),
    SP('there. no start. no stop. ride it with me. forever.'),
  ],
  plan: [
    R("It's drawn a figure of eight. Over the whole city! Three rails, same as before. Run off the end and get on. Everything you've learned tonight, all at once."),
  ],
  aboard: [
    R("Shots slide off it. It's all curve! But see the two gold handles it steers with? Shoot those off and it'll have to draw a line of its own."),
  ],
  retry: [R("Back on the line! Handles first. Then ride ITS rail, the gold one, through the nodes.")],
  laid: [R("There! The gold rail, up off the side! That's a piece of SPLINE. Hop out onto it and ride it right through the nodes!")],
  missed: [R("Missed it. It'll draw another. Get out to the side early, where the arrows are.")],
  kink: [R("It's KINKED! There's a corner in it! It can't stand corners! Shoot it! Boost and get close!")],
  node: [R("Got one! Keep riding!")],
  charge: [R("It's gone on ahead. Oh. It's coming BACK. Down your rail! It's a TRAIN! Move!")],
  phase2: [SP("you're... bending me. stop it. i will RUB YOU OUT."), R("It's erasing the rails! Don't be on one that flickers!")],
  phase3: [SP('faster. faster. a perfect line has no room for you.'), R("Hold on! It'll come from in front AND behind now!")],
  last: [SP('no. no. no ends. one more. one more LINE...'), R("It's got one line left in it. When it draws it, get on it, and don't you dare get off.")],
  lastLine: [R("That's all of it! That IS it! Its head's at the end! Up and over and straight THROUGH!")],
  won: [
    SP('...oh... so that is... what an end... is...'),
    R("SPLINE is down! And every rail in the sky just went quiet. Pip wants to ride them again. Come home first."),
  ],
};

/** The impossible stage: POINT OF VIEW. VANTAGE's world (src/levels/vantage.ts): only true from one place. */
export const VANTAGE: Record<string, Line[]> = {
  start: [
    R("Pip's never seen a place like this. Neither have I. The map says it's all one piece. The map is lying."),
    P('bwee...? (it is looking at a staircase that goes up into itself)'),
  ],
  vantageGap: [
    R("The bridge is... everywhere. In bits. Some of them huge, way out in the sky. Some tiny, right in front of you."),
    R("There's an eye painted on the floor. Stand on it and look across. Trust me. Or trust the eye."),
  ],
  aligned: [R("It... lined up. And now it's just a bridge. A real one! I'm going to need a sit down.")],
  vantageHall: [R("A long hall. Nice and simple. Finally.")],
  loop1: [R("Hang on. Didn't you just walk past that pillar?")],
  loop3: [
    R("Pip says you've been round this hall three times. It goes on for ever... as long as you're looking where it goes."),
    R("So don't. Turn round, and walk it backwards."),
  ],
  through: [R("A door! In the wall! That was never there. Or it was always there, and you weren't looking.")],
  vantageLedge: [R("Another eye on the floor. And look up there: a platform, and a stair to it, in bits all over the sky.")],
  aligned2: [R("A stair! Up you go. Don't look down. Well, you can. It's all real now.")],
  vantageHigh: [
    R("Stepping stones off the end. Blue ones. Except they keep going. Every time Pip looks away from one, it isn't there."),
    R("Keep your eyes on them, all the way across. On your feet, not on where you're going. Look up and you'll have nothing to stand on."),
  ],
  vantageIsle: [R("An island, and another eye. And way up there, a tower, with its stair scattered all over the sky again. You know what to do.")],
  aligned3: [R("Up you go. I'm starting to like it here. Is that bad?")],
  vantageTower: [
    R("More stones, pink ones this time. And these are SHY. Pip looked straight at one and it just... wasn't."),
    R("So don't look. Look at the sky. Or turn round and walk them backwards, like the hall. Just don't look DOWN."),
  ],
  vantageIsle2: [
    R("Another island, and a wall right across the end of it. A big one. No door. Just bits of a door frame, hanging about in the air."),
    R("And an eye on the floor, off to one side. Go on. See what it sees."),
  ],
  aligned6: [R("A frame, on the wall. And now there's a door in it! It was painted on, and now it's real. I'm not even surprised any more. I'm a bit surprised.")],
  vantageCrossing: [R("Stones again. Blue ones first: eyes on your feet. Then a resting stone, and they're pink. Then blue again. Keep up!")],
  vantageRest: [R("Pink ones now. Chin up. Look at the sky till you're over.")],
  vantageRest2: [R("Blue again! Eyes down.")],
  vantageArcade: [
    R("A colonnade, over nothing. And that's the next island, right there off the side of it. Pip says the colonnade goes on for ever."),
    R("If you pass the same column twice, you know what to do. Don't look where you're going."),
  ],
  through2: [R("A gate in the side! Out, out, out, before it changes its mind.")],
  vantageIsle3: [R("Last island. That's VANTAGE's court, way over there. Pip says it's only there from one side. Whatever that means.")],
  aligned4: [R("Half a bridge! Half. Go and stand on its end. There's an eye painted on the last slab.")],
  aligned5: [R("And there's the other half. You're getting good at seeing things the right way.")],
  /** Its cinematic: it builds itself, a bar at a time. (A retry: `retry`.) */
  intro: [
    VA('you came the long way round. most people never see me from the right side.'),
    VA('from here, i am perfect.'),
    VA("from anywhere else... well. you'll see."),
  ],
  plan: [R("Your shots go right through the gap in it! See the eye on the floor? Stand on it, look up, and it's whole. THEN shoot!")],
  retry: [R("Find its eye on the floor, look up, and it's whole. Shoot it then.")],
  whole: [R("It's whole! NOW!")],
  turned: [R("It's turned away! Its eye's moved: find it again!")],
  strike: [R("It's dropping something on its own eye! Off it, then back on!")],
  magma: [R("Its light MELTED the floor! That's magma! Stay off it till it cools, even if its eye drifts in there!")],
  half: [VA("you keep finding the angle. that's... rude.")],
  // --- The second half
  vantageStudio: [
    R("Somebody's studio. Big, isn't it? Or we're small. And there's a cliff in it. In a room. Sure."),
    R("Pip says that little block there is exactly as big as it looks. So... what if it looked bigger?"),
  ],
  toyGrab: [R("It's not getting any bigger to LOOK at. But it's a long way off now, so it must be... oh. OH. Put it down over there!")],
  vantageJam: [
    R("There's a great big one jammed in the doorway. No shifting that."),
    R("Not from there, anyway. Things look a lot smaller from a long way off..."),
  ],
  vantageMark: [
    R("See that island out there? There's a mark on it, and a ghost of a great big block. It wants something on it."),
    R("You can't get to it. Do you need to, though?"),
  ],
  toyLight: [R("Too light! It needs something bigger. Pick it up from nearer to, so it looks bigger, then put it down from as far back as you can.")],
  toySet: [R("You just put a house down on an island from over here. With one hand! And there's a bridge. I love this place. I hate this place.")],
  vantageLife: [
    R("Oh, I don't like those. Wooden people. Why's it always wooden people?"),
    R("There's two marks on the floor, and a gate. I think it wants somebody posing on them. I don't think it means you."),
  ],
  modelWoke: [R("They MOVED! Not while you're looking. While you're NOT looking! Keep your eyes on them!")],
  modelTouch: [R("It hit you! It was over THERE! Don't turn your back on them. Unless you want them to come to you...")],
  modelSet: [R("It stopped on the mark, and you looked, and now it's... posing. For good, by the look of it. One more!")],
  modelGate: [R("That's the class posed, and the gate's open. Go, before somebody sneezes.")],
  vantageAvenue: [
    R("There's more of them. All down the walls. Pip counts six."),
    R("They're quicker than you. They only wake up once you're past them, though... You've walked out of a place backwards before."),
  ],
  vantageStair: [R("A stair, and the way out's at the top. You can see the sky up there! Up you go.")],
  stair1: [R("That's funny. That's the door you came in by. You've gone UP. Haven't you?")],
  stair3: [R("Up's not getting you up. All right. This is VANTAGE's place. If up goes on for ever... which way haven't you tried?")],
  stairOut: [R("Down one flight, and you're out at the top. I've stopped asking. Mind the edge!")],
  vantageGlass: [
    R("Nothing out there. It's a long way down, and there's nothing. Pip, is there...?"),
    P('bwip! (it is looking through the picture frame. it can see stones.)'),
    R("Through the glass! They're there, once you've seen them through it. Not for long, though. Look through it, and keep up with it!"),
  ],
  vantageFold: [
    R("That's a road. All the way down to the last island. It's just... a road. What's the catch?"),
    VA('mind how you go.'),
  ],
  foldStart: [
    VA("i'm putting this away now."),
    R("It's folding up behind you! RUN! There's eyes on the way: they'll line up as you get to them. Don't stop, just LOOK!"),
  ],
  foldEnd: [R("Down! You're down. The road's gone. The whole ROAD. Sit down a second. I'm sitting down.")],
  vantageLast: [R("That's its court, over there. Two halves of a bridge, like I said. No, I didn't say. I'm saying it now.")],
  // --- Its acts
  act2: [
    VA('fine. find me in this.'),
    R("It's flown to bits! Near ones, far ones... it's one of its bridges! There's three eyes. From ONE of them it all lines up. Get on it and look!"),
  ],
  snap: [R("That's it! It's in one piece, and it's stunned! You can hit it from anywhere, GO!")],
  act3: [
    VA("you're very sure of the floor."),
    R("It's taken the FLOOR! Blue ones: look at them, or they're gone. Pink ones: DON'T. Its eye's on a pink one. Jump onto it, and look UP!"),
  ],
  act4: [VA("i don't have to stand here. i don't have to stand anywhere."), R("It's getting away! Your shots won't reach! Don't let it out of your sight!")],
  small: [R("Hang on. Look how small it is. In this place, that's... how small it IS. Oh, please. PLEASE just pick it up.")],
  taken: [VA('put me down.'), R("You've got it! It's a KEYRING! Do what it says! Put it down! HARD!")],
  won: [
    VA('...from where you stand... i was never... there...'),
    R("VANTAGE is down! And the sky's coming together. Everything's in one piece now, from everywhere. Come home."),
  ],
};

export const MISSION7: Record<string, Line[]> = {
  start: [
    R("This is it: the last town before the edge of the world. Past it there's an island, and past THAT there's nothing. Not dark, not empty. NOTHING."),
    R("And Pip's picking up something in the static out there. Something that flickers."),
    P('bweep... bweep-bweep... (its light stutters)'),
  ],
  town: [
    R("What is THAT? There's a sheet of something going up and down the high street. This side of it, a town. That side... just the lines."),
    R("Like somebody stopped colouring in."),
    R("And the bridge over that hole is only THERE when it isn't drawn! Wait for the sheet to come past you, then go!"),
  ],
  across: [
    K("oh. you c-can walk on that? that's not for w-walking on."),
    R("Who's that? Pip! That's your flicker!"),
  ],
  climb: [R("The street's blocked! That house came down right across it. Its front's striped: up it, boots on!")],
  roofs: [R("Another sheet, and this one swings side to side. That roof's drawn, the next one's not. Jump ACROSS the sheet, every time!")],
  ravine: [R("End of the town. Way too far to jump! See the anchor over that pillar? Ray Line!")],
  road: [
    R("There's no road! There's... hang on. That sheet's got a HANDLE on it. Like you'd get on a thing you're meant to move."),
    R("Shoot the handle! Shove it! The road'll draw itself in behind! And don't stop, it's creeping back!"),
  ],
  tower: [
    R("The clock tower's lying down on the job! No, the SHEET is. It's flat. Shove it up, and climb what it draws!"),
    P('bwee? (it would like to know the time. the clock has no hands)'),
  ],
  ride: [R("Ha! What a view! There's a power line off the north side: jump on it and slide. All the way down!")],
  edge: [
    R("Uh. The world behind you is... going. Not a sheet this time. The EDGE. It's cutting everything away, and it's coming this way!"),
    R("RUN! Don't stop for anything!"),
  ],
  clipwall0: [
    K("h-hi. sorry. you c-can't come through here."),
    R("It came through the WALL! And left one behind! There's a gap under it: get low and slide!"),
  ],
  weave: [R("Swinging sheet! Drawn, not drawn, drawn! Same as the roofs, only QUICKER!")],
  clipwall1: [
    K("still here? that's a b-bug."),
    R("Too high to jump! There's an anchor up there: over it on the Ray Line!"),
  ],
  tunnel: [R("A tunnel, through a bit of hill that came off with the road. Something's jammed across it. Get low!")],
  far: [
    K("n-near plane. f-far plane. and you in the m-middle. s-squish."),
    R("Another handle! Shoot your way out! Draw us a road, NOW!"),
  ],
  island: [R("That island's the last bit of anything. The edge has stopped. I don't like that it's stopped. Something's told it to.")],
  caught: [R("The edge caught you! I've got you back at the last checkpoint. Go, go, go!")],
  /** Its cinematic, a line to a beat: rendered in; split; snapped back together. (A retry: `retry`.) */
  intro: [
    K("you're still INSIDE the world? that's c-cute."),
    K("i'm not. i'm a little bit outside everything. and there's m-more of me than there is of you."),
    K("ok. let me just... c-c-cut that."),
  ],
  plan: [
    R("Shots go straight through it! It's on the far side: nothing's drawn there, so there's nothing to HIT!"),
    R("So bring the world to IT! Shoot that handle! Shove the sheet right over it! And don't let it reach you first!"),
  ],
  retry: [R("Back on the island. Shoot the handle, shove the sheet over it, and when it's drawn, let it have it!")],
  caught1: [
    K("w-wait. why am i s-solid."),
    R("It's IN! It's in the world! Everything you've got!"),
  ],
  wiped: [R("It got the sheet all the way to you! You were nowhere for a second there! Keep on that handle!")],
  heave: [R("It's hauling on the sheet! Hammer the handle and it'll lose its grip!")],
  streak: [R("It came THROUGH! When it's this side, it's real: hit it!")],
  echo: [
    K("let me just... undo you."),
    R("It's playing back where you've BEEN! Don't double back. Keep going forward!"),
  ],
  copies: [
    K("c-copy. paste. paste. paste."),
    R("Two sheets! And it's copied itself all along the back of both! Shove the world over the lot of them. The mint one's the real one!"),
  ],
  half: [K("ok. NOW i'm annoyed. everything. on you. all at once.")],
  gift: [
    R("Are you... you've got a bit of it! In your HAND! That flicker's how it goes through things!"),
    R("Jump, then slide in the air! You'll go right THROUGH! Try it on whatever it throws next!"),
  ],
  cage: [
    K("that's m-mine. give it b-back. give it back."),
    R("It's locked itself in! And those walls are coming off its own cage! Go through them, and it'll come open!"),
  ],
  wallHit: [R("Not over it, THROUGH it! Jump, then slide in mid-air!")],
  unlock: [R("It's open! Dash in there with it!")],
  run: [
    K("n-no. no no no. ctrl z. ctrl z."),
    R("It's RUNNING! It's pasting bits of the world down to run on! And the edge is coming again! After it, GO!"),
  ],
  corner: [
    K("there's no m-more. there's no more w-world."),
    R("That's the last piece there is! Finish it! Through the cage!"),
  ],
  won: [
    K("...out of... b-bounds..."),
    R("It's coming apart! And that flicker hasn't let go of you. Through walls! You can go through WALLS! Come home and let me look at it. Use the DOOR."),
  ],
};

/** Mission 8: the Depth Works, with the Viewport Gun (src/levels/depthworks.ts), and DEPTH. */
export const DEPTHWORKS: Record<string, Line[]> = {
  start: [
    R("The Depth Works. This is where CULL's machines get sorted: nearest at the front, farthest at the back. The focus crystals are at the very back."),
    R("Till you've got one, your Ultra Gun shoots everything into the wrong place. So: the Viewport Gun. Fire makes the green one, the blast makes the magenta one."),
    R("They only go on the pale panels. Walk in one, out the other. Try those two walls."),
  ],
  glass: [R("Glass all the way across. You can't get through it, but a viewport shot can. Put one on the far wall, and one on this side.")],
  ledge: [R("Way too high to jump. But there's a pale patch of floor, and a pale wall up on the ledge. In through the floor, out of the wall. Don't think about it too hard.")],
  sort: [
    R("Whoa. That's... that's our street. That's the BUS. It's got the whole world on belts in here, going by how far away it is."),
    R("And there's no floor. Okay. What goes in fast comes out fast. There's a pale panel on that deck way down there, and one up over the door behind you. Put one in each. Then jump."),
  ],
  flung: [
    R("WHEEEE! Sorry. That was me."),
    R("Two panels! One stood in front of you, and one on that crane, and it's off across to the next bit. A viewport on each!"),
    R("Then you come out wherever the crane IS. So don't go yet. Look through this one till there's floor on the other side. The lights go green."),
  ],
  craneHelp: [R("One viewport on the crane, one on the panel next to you. When the crane's all the way over there and the lights are green, walk in!")],
  crane: [
    R("Okay, same trick, but it won't hold still. Pale floor down in that pit. And a panel over your head, going side to side."),
    R("Whatever way it's lined up when you come out, that's the way you fly. You want the window. You do NOT want the wall."),
  ],
  sorted: [R("You flew through a WINDOW! From a hole! I'm writing all of this down.")],
  returns: [
    R("The door won't open till every machine in here's gone. See the lamps over it? One each. And you haven't got a blaster. Hm."),
    R("The ones on the floor: there's a HOLE. One viewport on the pale ceiling right over it, one in the floor in front of you. Then let them come and get you."),
    R("The two up on the ledges: let them shoot! One viewport on the wall behind you, one on a wall that looks at them. Step aside, and they've shot themselves."),
  ],
  returnsFloor: [R("Still some on the floor! One viewport on the ceiling over the hole, where the arrows are. The other in the floor. Stand behind it, and they'll walk right in.")],
  returnsPosts: [R("Only the ones on the ledges now. They'll shoot at you if you come up near the hole. Have a viewport on the wall behind you, the other on a wall they can be seen from. And step aside!")],
  beltHelp: [R("One viewport on the panel across the end of the belt: you can shoot through the glass. The other on the ceiling, over the plate. The cube'll do the rest.")],
  hatch: [R("That one's a HOLE. Whatever goes in the front of it doesn't come back, and it's got another one, for its fist! Get out of the way, and while its arm's stuck, hit it. Or get round behind it.")],
  returned: [R("HA! Return to sender! It bends round to find one of them, too. All you've got to do is catch it.")],
  cleared: [R("That's all of them! Door's open. Nobody here but you and a hole.")],
  belt: [
    R("A sorting belt, behind glass. It takes that cube along to the end and drops it down the slot. Then round it comes again."),
    R("There's a pale panel across the slot. And a pale bit of ceiling over the plate on your side. Catch it."),
  ],
  light: [
    R("Don't touch that beam! It's sorting light, it's what CULL uses to see how far off things are. It'll take your eyebrows off."),
    R("There's an eye over the door, though, and it's looking for some. Light goes through viewports same as anything. Bend it round."),
  ],
  gallery: [
    R("Gun posts, all down one side, and they can all see you. Stay behind something!"),
    R("There's a beam up there, though. And a panel on a crane that goes past every single one of them. Oh, I like this one. Point it at the panel. Go on."),
  ],
  dark: [R("It's all gone quiet. This is the far end: hardly anything gets this far back. It doesn't bother to draw it.")],
  planeTwo: [R("Keep going! Under the bar, down in the pit, and out behind you!")],
  caught: [R("It got you! It's the far plane: past that there isn't anything, not even you. Quicker this time. Look where the next one goes while you're running.")],
  fall: [
    R("Too wide to jump, and nothing to stand on half way. You need speed, lots of it. And you know where speed comes from. Falling."),
    R("Pale floor by the edge, pale ceiling right over it. One in each and you'll fall forever, faster and faster."),
    R("Then, while you're falling, AIM: it'll all slow down for you a bit. Put the ceiling one on the wall behind you instead. High up."),
  ],
  hall: [
    P('bweep... (it has gone very quiet)'),
    R("The crates are in there. And something else. Something tall."),
  ],
  /** Its intro, the first time (a retry: `retry`). */
  /** Its cinematic, a line to a beat: stacking; its eye on you; it sorts you. (A retry: `retry`.) */
  intro: [
    D('SOMETHING... IS OUT OF ORDER.'),
    D('EVERYTHING HAS A PLACE. NEAR. FAR. FRONT. BACK. I DECIDE WHICH.'),
    D('YOU. ARE. TOO. CLOSE.'),
  ],
  plan: [
    R("It's DEPTH! Nothing you've got will scratch those plates. But Pip says it opens up on top after it's had a go at you. And the chutes keep dropping cubes..."),
    R("See the four pale panels in the ceiling? One over each corner of its top. The one that's glowing gold is over the next hatch."),
  ],
  retry: [R("Hatch glowing? Drop a cube on it. Lens on its back? Send its own light round behind it. Wide open? Then it's you: fall round and round, and then in.")],
  opened: [R("The hatch is OPEN! Viewport in the gold ceiling panel, the other one on the floor, and drop a cube in!")],
  shrug: [R("It won't have you up there! Stay down on the floor, and send the cubes up instead.")],
  clang: [R("It bounced off! It has to land on the open hatch. And from high up: it has to come down HARD.")],
  hit: [
    D('THAT... WAS NOT... IN FRONT OF ME.'),
    R("It felt that! But look: the hatch has moved round. Move your ceiling one to go with it."),
  ],
  actTwo: [
    D('NO MORE BOXES. I WILL LOOK AT YOU MYSELF.'),
    R("It's shut the hatch! It's shut everything! But there's a lens on its BACK now, a big gold one. Look at the walls, they've got pale panels all the way round..."),
  ],
  lit: [R("That line's where it's going to burn! Get your back to a viewport, let it follow you, then get OUT of the way. And have the other one round behind it!")],
  half: [D('YOU ARE IN THE WRONG... ORDER.'), R("Right in its own lens! One more like that!")],
  actThree: [
    D('THEN I WILL TAKE IT ALL. EVERYTHING. AT ONCE.'),
    R("Its whole top's coming open! Cubes won't do it, they're not heavy enough. So what's the heaviest thing in here? ...It's you. Sorry. It's all that armour."),
  ],
  wide: [
    R("It's WIDE open! Pale floor in the corners, pale ceiling right over each of them: round and round till you can't fall any faster."),
    R("Then aim, put the ceiling one over the middle of it instead, and go in feet first!"),
  ],
  slow: [R("Not fast enough! Round and round first, two or three times. THEN over the top of it.")],
  last: [D('TOO... NEAR...'), R("You went straight THROUGH it! Again! Do that again!")],
  flush: [
    D('Z-FIGHT.'),
    R("It wiped your viewports! Both of them! Put them back up!"),
  ],
  ring: [R("Rings, along the floor! Jump them!")],
  marked: [R("It's marking where you stand. Keep moving!")],
  won: [
    D('...EVERYTHING... AT THE SAME... DISTANCE...'),
    R("It's down! And look what's rolled out of it: a focus crystal. A good one! Bring it home and your Ultra Gun works again."),
  ],
};

/** Act 4 begins: on black, before Mission 8. */
export const ACT4_CRAWL = [
  'EVERY WORLD HAS A FRONT.',
  'THE SIDE THAT FACES YOU.',
  'THE CREATOR NEVER FINISHED THE OTHER SIDE.',
  'THAT IS WHERE CULL LIVES.',
  'ACT 4: THE BACKFACE',
];

export const MISSION8: Record<string, Line[]> = {
  start: [
    R("That crack in the edge: Pip says there's something BEHIND it. Behind the world. I didn't know the world HAD a behind."),
    R("CLIP's wall's in the way. Good thing you've got CLIP's trick now. Jump, and dash right through."),
  ],
  crack: [
    P('bweeee... (very quietly)'),
    R("Oh. Oh, wow. There's nothing back here. It's just... wire. Points and lines. This is what it's all hung on."),
  ],
  sheet: [R("It holds you! It's moving, but it holds you. It's like walking on a... Hang on. Did something just go by under there?")],
  swell: [
    R("Those walls are three times too tall for you. But look at the size of that swell! Get up on top of one, ride it in, and jump off the top."),
    P('BWEEEE! (it has always wanted to go surfing)'),
  ],
  stair: [R("No floor at all. Just points. Shoot one! ...It lights up. Get three in a triangle lit and I bet you there's a face to stand on.")],
  basted: [R("These ones are only tacked together. They'll hold a few seconds, then they come undone. Shoot, step, shoot, step, don't stop!")],
  undone: [P('bwee! (it is looking at where you just were)')],
  knit: [R("A wall. Somebody KNITTED a wall. And they've left a thread hanging. You know what I always say about loose threads? Ray Line it.")],
  hunted: [R("It's quiet. Those blocks are solid, at least. I don't love the rest of it.")],
  awake: [
    M('WHO. IS. WALKING. ON. US.'),
    R("It's not UNDER the sheet, it IS the sheet! When it dips, get off that spot! And there's three pins holding this whole thing up. Their hoods open when you're close. Shoot them out!"),
  ],
  loose: [R("That's all three! It's letting go! Get down on the sheet and hold on to your boots!")],
  down: [R("You're alive! You're, uh, a long way down. There's something ahead. It looks like... streets?")],
  remake: [
    M('WE REMEMBER. A STREET. A CANYON. A SEA. WE REMEMBER IT WRONG.'),
    R("It's making it up as you go! And it's coming undone behind you! RUN! There's one of CLIP's walls at the end, dash through it!"),
  ],
  caught: [R("Undone! I've got you back. Go again, and don't stop this time!")],
  loom: [R("There's a hall. Big one. Nobody in it. Just a floor. ...Why don't I like that floor?")],
  // The cinematic, a line to each beat: nobody there; the floor gets up; all six of them; what it is
  intro: [
    R("Hello? ...Pip says there's nobody there. Pip says it very quietly."),
    M('YOU ARE STANDING ON US.'),
    M('A POINT. A BLADE. A SHELL. A LENS. AN ARROW. A FLICKER. WHAT YOU LEFT OF THEM, CULL WOVE.'),
    M('WE HAVE NO SHAPE. SO WE WILL HAVE YOURS.'),
  ],
  // After the cinematic, and on a retry
  plan: [R("It's the FLOOR! When it dips under you, get off that spot. It comes up as one of them, and that's when it's open: let it have it!")],
  retry: [M('YOU AGAIN. WE HAVE SEWN OURSELVES BACK.'), R("When the floor dips, get off it. When it's up, hit it.")],
  under: [R("It's dipping! MOVE!")],
  vertex: [V('BOING. (it comes down like VERTEX: a ring of thorns goes out over the sheet, so jump it)')],
  edge: [E('EN GARDE. (it draws its line first, then comes down it: be somewhere else)')],
  ray: [Y('I SEE YOU. (it looks, then it fires: keep moving)')],
  drain: [R("It's pulling the floor down like a plughole! Run UPHILL! And that's its heart, right there over the hole!")],
  gather: [
    M('WE TRIED BEING THEM. THEY LOST.'),
    M('YOU DID NOT.'),
  ],
  buster: [R("It's... it's YOU. It's you, and it's thirty-five feet tall! That's your buster! Get out of the lit lane!")],
  boots: [R("Your boots! It's going up! Get out from under it, and jump the ring when it lands!")],
  blade: [R("That's your blade, and it's coming round at your ankles. All the way round. Jump!")],
  tired: [R("It's run out of puff! Ha! It got THAT off you too. Its chest's open: hit it now!")],
  net: [
    M('THEN WE WILL BE ALL ROUND YOU.'),
    R("It's come apart, it's closing in on you! But look, there's an end loose! You know what I always say! RAY LINE IT!"),
  ],
  last: [M('STOP. PULLING.'), R("One more! Pull it!")],
  won: [
    M('...NOBODY... FINISHED... US...'),
    R("All of that, off one thread. They're all down. And Pip's picking up something past that wall: a light. The middle of everything."),
    R("That's where CULL is. Come back to the Hauler first. We're not walking in there tired."),
  ],
};

/** Mission 9: CULL, at the centre of the backface (src/levels/mission9.ts). */
export const MISSION9: Record<string, Line[]> = {
  start: [
    R("This is it. The middle of everything. And it's... somebody's living room?"),
    P('BWEE. (it settles over your shoulder, facing the other way)'),
    R("Whose, though?"),
  ],
  set: [
    C('A SET. THEY ARE ALL SETS.'),
    R("The walls! It's taking the WALLS! There's nothing behind them, there never was, it's just... stars."),
    C('I ONLY EVER BUILT WHAT SOMEBODY WAS LOOKING AT.'),
  ],
  panels: [
    R("It's throwing the walls at you! Every one's got a way through. Look for the lit strip on the floor: that's where the hole's going to be."),
    R("Blue-green, be in it. Amber, jump it. Violet, slide!"),
  ],
  court: [R("From both sides now! Look left, look right, like I taught you. I did teach you that.")],
  picture: [
    R("Pip says that's its viewfinder. And look: the road's only there INSIDE it."),
    C('OUT OF FRAME IS OUT OF EXISTENCE.'),
    R("Then get in the picture, and stay in it!"),
  ],
  arrived: [R("And CUT. You're out of its picture. On you go.")],
  shutter: [
    R("That eye. When it opens, whatever it sees gets burned right off. Get behind something before it does!"),
    R("It blinks, though. Red and quick means it's about to. Get to its foot, and Pip can put it out."),
  ],
  shutterOut: [P('BWEE-bwee. (something goes click)'), R("Lights out! Ha! On you go.")],
  drift: [
    R("Oh. Oh, that's... that's Maple Street. That's the belfry. It's everywhere you've been. It never put any of it back."),
    R("There's hardly any pull out there. Jump and you'll go for miles. So look where you're jumping!"),
  ],
  door: [
    R("That's it, through there. No tricks left from me. Look round you, all the time. It'll come from everywhere."),
    P('Bwee. (it means it)'),
  ],
  /** Its cinematic (the first time you walk into its hall), one line to a beat (src/main.ts times them). */
  cine: [
    C('YOU CAME ALL THIS WAY TO LOOK AT ME.'),
    C('THEN LOOK. THESE WALLS. THIS FLOOR. IT IS ONLY THERE BECAUSE SOMETHING IS LOOKING.'),
    C('AND WHAT IS NOT SEEN IS NOT NEEDED.'),
    C('I HAVE CULLED STREETS. CITIES. THE WHOLE BACK OF THE WORLD.'),
    C('NOW I CULL THE LAST THING THAT IS STILL LOOKING.'),
  ],
  /** Straight after it. */
  afterCine: [R("It's wearing its panels! Nothing's getting through that. But every one it throws at you is one it's not wearing!")],
  /** Trying again: no speech this time. */
  again: [C('STILL LOOKING.')],
  cross: [R("Two at once, from two sides! Stand where the strips CROSS!")],
  bare: [R("It's thrown the lot! It's got nothing on! Hit it, hit it!")],
  armour: [R("It's called them all back. Round it goes again.")],
  /** Half of it gone: THE PICTURES. */
  second: [C('ENOUGH. FIND ME, THEN.')],
  split: [
    R("There's a whole ring of it! But they're flat: they're just PICTURES of it. Step to one side, they go thin as paper. One doesn't."),
  ],
  wrong: [C('A PICTURE.'), R("Not that one! And don't shoot the wrong one, they go off!")],
  caught: [R("THAT'S the one! It's caught! Let it have it!")],
  flashWarn: [
    C('HOLD STILL.'),
    R("It's taking yours! Get something between you and it! Its own pictures'll do!"),
  ],
  sheltered: [R("Ha! It took a picture of itself! It's spent, go on!")],
  burnt: [R("Ow. Next time get BEHIND one of them!")],
  shuffle: [R("The rows are moving! Watch where you land!")],
  zap: [C('SELECTED.'), R("That box round your tile: that's CULL selecting it! Get off before it fills in!")],
  zapHit: [R("Don't stand in its selection! When the box comes up round you, MOVE: there's always a tile near you it hasn't picked.")],
  ring: [
    C('ENOUGH. THERE IS ONLY THIS LEFT.'),
    R("It's culled everything but a ring! Get on it and ride it round. Pip, stay with him!"),
  ],
  /** The first of its hollows. */
  hollows: [
    C('WHAT I DELETE DOES NOT STAY DELETED. NOT FOR YOU.'),
    R("Things it's deleted, back as wireframes! They only move while you're NOT looking at them. Look round you!"),
  ],
  /** Beaten the first time: it doesn't fall. (Its transformation, src/game/cullFull.ts, a line to a beat.) */
  rise: [C('NO.'), C('NOT LIKE THIS. NOT SEEN.')],
  cores: [
    C('VERTEX. EDGE. FACE. DEPTH. RAY. FOG. NORMAL. CLIP.'),
    C('EVERYTHING I GAVE THEM. GIVE IT BACK.'),
  ],
  unfold: [R("It's pulling in all their cores... it's getting BIGGER!")],
  open: [
    C('I WAS NEVER THE BACK OF EVERYTHING.'),
    C('I AM THE CAMERA. I AM FULL VIEW.'),
  ],
  fullView: [
    R("Its view's on the floor: that frame! Don't let it settle on you!"),
    P('BWEEP! (pointing, hard, at the lines of light from the frame\'s corners up to the lens)'),
    R("Pip's right: its EDGES! They go straight up into its lens. Jump on one and grind it all the way up!"),
  ],
  fullAgain: [C('STILL. IN. VIEW.')],
  framed: [R("You're in its frame! Get out before it fills, or get on an edge!")],
  captured: [C('CAPTURED.'), R("Keep out of that frame! Off it, or up its edge: on its edge it can't see you!")],
  glance: [R("Shots just glance off that lens! Ride its edges up into it!")],
  lens1: [C('MY LENS.'), R("That's it! Again! Ride it up again!")],
  echoDepth: [C('PLAYBACK. DEPTH.'), R("That's DEPTH, or a copy of it! The columns come down where you're standing: keep moving!")],
  echoEdge: [C('PLAYBACK. EDGE.'), R("EDGE's blade, right round the ring! Jump it!")],
  echoVertex: [C('PLAYBACK. VERTEX.'), R("VERTEX! It's coming down where you were: get clear, then jump the shockwave!")],
  /** Two rides, and the third one goes in. */
  lens2: [C('THERE IS NOTHING IN HERE.'), R("That lens is cracked right through. Once more, and you're not hitting it, you're going IN.")],
  inside: [
    C('GET OUT. GET OUT OF MY EYE.'),
    R("You're INSIDE it! That light, that's all it is, that's all it ever was! Put it out! And when that iris shuts, be in the middle!"),
  ],
  insideHalf: [C('IF YOU PUT ME OUT, WHO WILL LOOK AT YOU.'), R("Me. I will. Go on.")],
  won: [
    C('...'),
    C('IT IS SO BIG OUT THERE.'),
    C('I NEVER LOOKED.'),
    R("It's not going anywhere. It's just... there. All of it. Nobody's ever looked at IT before, have they?"),
    P('bwee...'),
  ],
};

/** The ending: the Creator's last note, then the credits, typed out on black. */
/**
 * The sortie (between MESH and CULL): THE LONG WAY ROUND. The middle of the backface is across the void,
 * with nothing to walk on, so Rivet built the UltraGlider out of the Hauler's spare parts. Pip rides along
 * in the bubble behind you. Keys: the course's cues (src/flight/course.ts CUES), then SKYBOX's fight.
 */
export const SORTIE: Record<string, Line[]> = {
  start: [
    R("Bay doors open! The UltraGlider's all yours. Steer with the stick, hold fire for the lasers, and the Ultra Blast homes in on whatever's in the diamond."),
    R("Hold the Blast instead and it marks everything you sweep across: let go and they all get one. Six at a time, I'm not made of missiles."),
    R("Roll with jump: shots bounce right off you. Don't ask me why. It's just one of those things everybody knows."),
    P('BWEE! (from the bubble behind you: it has its seatbelt on)'),
  ],
  launch: [R("Along the coast first: the last of the world that's finished. Then it's backface, then nothing at all.")],
  arches: [R('Arches! Through the middle, or over the top. Not into the side. I just painted that. Close is fine, though: shave past anything and the boost tops itself up.')],
  behind: [P('BWEE BWEE! (behind! behind!)'), R("Darts on your tail! Let them past, then shoot them. Or roll if they shoot first.")],
  kite: [R("That's a kite. It gets in front and fires back three at a time. Roll through it, or don't be there.")],
  whale: [P('BWEE! (look! LOOK!)'), R("What? What is it? ...Oh. Oh, she's lovely. Don't shoot the whale.")],
  collector: [
    R("Hold on. The squares are going. The sea's got holes in it! And there's something parked right in the middle of it..."),
    R("That's how they shift it all! Every piece CULL's lot ever took goes home in that. It's got HOUSES in it. Go down the middle: there's a big light hanging at the far end. Go in high, and put it out!"),
  ],
  shipDown: [R("YES! Down she goes! Whatever's still in one piece, we'll come back for. That's a promise.")],
  guns: [R("Feel that? Rings top your shield up, and every third one goes to the guns. Keep threading them.")],
  backface: [R("There's the edge. Past here nobody finished anything: a bit of paint at the bottom, if you're lucky, and lines at the top. And the pink checks are where a picture didn't load.")],
  pylons: [R('Guns on the towers! They follow you. Keep moving and they never catch up.')],
  gate: [R('A gate. Find the hole. There is a hole, the walls just think there isn\'t.')],
  blocks: [P('bwee? (it is looking up)'), R("Up! Look UP! It's dropping blocks in front of you! Find the gap they leave!")],
  spinners: [R('Spinners! They just hang there. Shoot a gap, or go round.')],
  pipeline: [R("Into the pipeline! Under the backface. This is where the world gets drawn, every single frame. Everything goes through here, in order."), P('bwee? (it is reading the walls)')],
  strips: [R("Strips! A string of triangles, all one after another. Get every one of them and I'll count it extra.")],
  pistons: [R("Pistons! They come out of the walls and go back. Watch the stripes, then go where they aren't.")],
  raster: [R("Raster bars! They sweep the whole lane, top to bottom and back. Time it.")],
  carrier: [R("That's a carrier. It sits in front of you and lets out darts. It's tough. Blast it, then keep shooting.")],
  crushers: [P('BWEE! (up AND down!)'), R("Crushers, above and below, by turns. There's always a gap in the middle somewhere. Find it.")],
  seeker: [R("Seekers! Little mines that follow you. Shoot them, or roll right into them: a roll knocks them away.")],
  void: [R('Out of the pipe! And now: nothing. Real nothing. No floor, no sky. Watch the slabs.')],
  pieces: [R("Those aren't just rocks. That's somebody's front step. That's... that's a clock tower. This is where it all goes, isn't it? He just lets it drift.")],
  deep: [P('bwee... (it is waving at something very big)'), R("There's another one. They only ever drew her lines. She doesn't seem to mind.")],
  ahead: [R("Something's coming up ahead. Something big. It's... is that the sky?")],
  intro: [
    X("TURN BACK. Nobody looks behind the sky. That is the whole point of the sky."),
    X("I AM EVERY HORIZON YOU EVER SAW. YOU WILL NOT GO PAST THE HORIZON."),
  ],
  tiles: [R("Its face is tiles! When one slides open, there's a gun behind it. Shoot the gun while it's open. Shut, they bounce your shots.")],
  falls: [X('NO. NO, MY FACE.'), R("The face is off! There's a sun in there. Shoot the sun!")],
  core: [R("Those lines it draws are horizons. They come straight for you. Don't be on one when it gets there.")],
  half: [X('IF I CANNOT BE THE SKY, NOTHING WILL BE.'), R("Crossed lines now! Up AND across. Get in a corner of them.")],
  sunOut: [X('MY SUN. YOU PUT OUT MY SUN.'), X('THEN I WILL LIE FLAT. I WILL BE A MAP OF EVERY SKY, AND YOU WILL BE FOLDED INTO IT.')],
  net: [R("It's unfolded into its net! See the star on it? Shoot the star. And when it lights up round the edge, it's coming for you. Get in a corner!")],
  netWind: [P('BWEE BWEE! (it is glowing!)')],
  netHit: [R('Ow! Not on the arms! The corners, the corners!')],
  netHalf: [X('STAY STILL. LET ME FOLD YOU.'), R("It's faster now, and the horizons are back! Keep at the star!")],
  crash: [R("Easy, easy! I've got another one ready. Go again from the start of that bit.")],
  ace: [R("That's a lot of hits! I'm putting it on the wall. An ACE, they used to call that.")],
  down: [X('...oh. There is something behind me. There always was.')],
  won: [R("It's open! Behind the sky... there it is. The middle of everything. CULL's in there."), R("Bring her home. We'll go in together, on foot, when you're ready."), P('BWEE!')],
  // CULL's ambush (src/flight/ambush.ts): it can't be won
  cull: [
    R("...Hang on. Something's in front of you. Something that wasn't there a second ago."),
    C('YOU LOOKED BEHIND THE SKY.'),
    C('NOBODY LOOKS BEHIND THE SKY.'),
    R("That's CULL. That's... all of them. UltraGuy, turn round! Get out of there!"),
  ],
  cullBlink: [R("It's not there when you shoot! It's never where you're looking!")],
  cullArmy: [R("They just keep coming! You knock one down and there's two more!"), P('BWEE BWEE BWEE! (it is very frightened)')],
  cullShield: [R("Your shield's going! I can't... there's too many of them!")],
  cullSelect: [C('SELECTED.'), R("What's that round you? A box? It's got you in a box! Roll! Boost! ANYTHING!")],
  shotDown: [C('DELETE.'), R('ULTRAGUY!')],
};

/** The fall, after CULL's ambush (src/render/fall.ts): Rivet calling, and nobody answering. Then Pip. */
export const FALL_LINES: Record<string, Line[]> = {
  call: [R('UltraGuy? ...UltraGuy, come in.')],
  nothing: [R("Your suit's not sending anything. Not a beep. Not a light.")],
  pip: [R('Pip? Pip, are you there? Anyone?')],
  floor: [R("I can't come out after you. There's no out there. There's nothing to put the Hauler down on.")],
  please: [R("Please. Just one beep. I'll know it's you.")],
  bwee: [P('...bwee?')],
  found: [P('BWEE! BWEE BWEE! (it has found him!)')],
  hold: [R("Pip? PIP! You've got him?!"), R("Hold on to him! I'm locking onto your beacon. Don't you let go!")],
};

/** Mission 3: a shield core shot to pieces. */
export const CORE_BROKEN: Line[][] = [[R('Smashed it!')], [R("That's one less feeding FACE.")], [P('BWEE!')], [R('Nice. FACE is going to feel that one.')]];

/** The end of Act 1: home, to find the workshop gone (src/levels/homecoming.ts). */
export const HOMECOMING = {
  start: [
    R("Is that you at the end of the street? Good! Kettle's on. Pip's got its nose against the window. Come in and tell us all ab"),
    O('...'),
  ] as Line[],
  look: [O('The radio hisses. There was a light on at the end of the street. There was an end of the street.')] as Line[],
  /** At the edge of the hole: a conversation (the Hauler flies in when it ends). */
  edge: [
    O("The workshop is gone. The door, the bench, the lamps. Cut out, cleanly, along the lines."),
    C('IT WAS NOT SEEN. IT WAS NOT NEEDED.'),
    O('...'),
    O('...'),
    R('...ltraGuy? UltraGuy! Can you hear me? Oh, thank goodness.'),
    R("We're fine! Pip's fine! I saw it coming. Bits of the roof kept going missing whenever I wasn't looking."),
    R("So I got everything that mattered out, and we left in the one thing I'd built that CULL hadn't seen yet."),
    R("Look up. No, further. Over the rooftops."),
  ] as Line[],
  arrive: [R('Meet the Hauler! Mind the jets.'), P('BWEE!')] as Line[],
  ramp: [R("Ramp's down. Come aboard. We're not staying anywhere CULL knows about.")] as Line[],
  notYet: [R('Hang on, hang on! Let me get her parked first.')] as Line[],
};

/** Between Act 1 and Act 2, on black. */
export const ACT2_CRAWL = [
  'THE WORKSHOP WAS GONE.',
  'BUT RIVET HAD BUILT SOMETHING THAT COULD FLY.',
  'AND WHATEVER CULL TOOK,',
  'THEY WOULD CARRY THE REST WITH THEM.',
  'ACT 2: SURFACES',
];

/** Between Act 2 and Act 3, on black (after the fog takes Pip). */
export const ACT3_CRAWL = [
  'NOTHING IS DRAWN PAST A CERTAIN DISTANCE.',
  'CULL HAD LEARNED TO PULL THAT DISTANCE IN.',
  'AND SOMEWHERE IN THE GREY,',
  'PIP WAS STILL BEEPING.',
  "ACT 3: WHAT YOU CAN'T SEE",
];

/** In the Hauler: the home base from Act 2 on (src/levels/hauler.ts). */
export const HAULER = {
  arrive: [
    R("Welcome to the Hauler! It's a bit of a squeeze. The old tow truck's out on the sand. I went back for her. Of course I went back for her."),
    R("She flies wherever we need. And since CULL never saw her coming, she's not on its list."),
  ] as Line[],
  rivetFirst: [
    R("I saved the important stuff. The mission table. The trophy wall. Your notes. Pip."),
    R("The workshop, though... forty years of bolts. Gone in a blink."),
    R("No. You know what? It's not gone. It's just not here. That's different. I'll remember where everything was."),
    R("And I've been thinking about that voice. VERTEX had points. EDGE had edges. That's not a gang, that's a parts list. CULL's not smashing the world up. It's taking it to PIECES, and it's got a machine minding each one."),
    R("So we get them back. One at a time. Starting here: there's a reef down there, and something's stealing from it. Check the table."),
  ] as Line[],
  rivet: [
    [R("Mind the cables. And the walls. And the floor, sometimes. She's still settling.")],
    [R("Lovely spot, this. Nobody ever comes here, so I look at it extra hard, every morning. Keeps it where it is.")],
    [R('CULL deletes what nobody looks at. So we look after it. All of it. Every bolt.')],
    [R('The Edge Blade! Press R or a mouse side button to swing. Three in a row and the last one really bites.')],
    [R("Hold the blade button, then let go: you'll lunge. Swing just as a shot reaches you and it goes right back where it came from.")],
    [R("EDGE was a show-off. But he knew his business. That blade'll cut through anything CULL can build.")],
  ] as Line[][],
  pip: [[P('BWEE!')], [P('bwee... (it peers out of the open back at the sea)')], [P('BWEE BWEE! (it has found a crab)')]] as Line[][],
  /** Rivet's tow truck, out on the sand. */
  truck: [
    [O("Rivet's tow truck. Older than the workshop. There's a flask on the seat, and it's still warm.")],
    [O("RIVET'S, it says on the door, in paint somebody mixed by hand. The keys are in it. The keys are always in it.")],
    [O('Somebody has drawn a small round face in the dust on the windscreen. It looks a lot like Pip.')],
  ] as Line[][],
  table: [
    { who: 'TABLE', text: 'ACT 2: SURFACES. MISSION 3: SURFACE TENSION. The sea caves, just off this beach.' },
    { who: 'TABLE', text: "Something called FACE has bolted power pylons all through the caves under it. Bring them down first." },
    R("Seven pylons. Shoot them down if you can. Every one still standing is another layer between you and FACE. Off you go, and don't track sand in when you're back!"),
  ] as Line[],
  table4: [
    { who: 'TABLE', text: 'MISSION 5: LINE OF SIGHT. A lighthouse, above the clouds, and something in the top of it. Watching.' },
    R("And it can see US, whenever it comes round. That's how CULL always knows where to send things. That's its EYE. We're not going anywhere till it's out."),
    R("I'll drop you at the end of the causeway. After that it's you, a lot of stairs, and the dark. Stay in the dark."),
  ] as Line[],
  /** Mission 5's briefing: it starts, and then the fog comes in and takes Pip. */
  table5: [
    { who: 'TABLE', text: 'MISSION 6: DRAW DISTANCE. A marsh, a day east. The map just... stops there. It goes grey.' },
    R("Grey isn't a place. Pip, give us some light on that, would you?"),
    P('Bwee!'),
  ] as Line[],
  taken: [
    C('YOU PUT OUT MY EYE. THAT LITTLE LIGHT SEES EVERYTHING. IT WILL DO.'),
    R('PIP!'),
    R("It came in the back. It came in the BACK, and I was looking at the TABLE."),
    R("Then we follow the fog. Hold on to something. I'm flying her east, and I'm not stopping till we're there."),
  ] as Line[],
  pipBack: [[P('BWEE! (it bumps into your shoulder, on purpose)')], [P('bwee... (it is keeping an eye on the back door)')], [P('BWEE BWEE! (it would like to come next time)')]] as Line[][],
  table6: [
    { who: 'TABLE', text: "MISSION 7: WHICH WAY IS UP. NORMAL's fortress. Rooms in the sky, and all of them on their sides." },
    R("It's sat right across the way to the edge, and nothing gets past it. Things that try just fall off in whatever direction it fancies. So we go through."),
    P('bwee!'),
  ] as Line[],
  tableWalker: [
    { who: 'TABLE', text: "MISSION 9: OUT OF PROPORTION. A town an hour north. Something's shrunk it. Ground and all: it's sat in a hole like a model railway." },
    R("It's not on our way. We're going anyway. That's somebody's street."),
    R("CULL's machines are stomping about in it like giants, mind. Not a job for a man in a suit. So I built you something bigger. Rivet's walker! She's in the hold."),
    P('bwee! (it is very excited about the hold)'),
  ] as Line[],
  backWalker: [
    R("You brought her back! Most of her. And the town's its own size again. They're rebuilding the bits you walked through. I'll get her legs straight. Someday."),
    R("SCALE's handle's on the wall. Still a bit too big for its hook. The table, when you're ready."),
  ] as Line[],
  tableRail: [
    { who: 'TABLE', text: "MISSION 6: CONTINUITY. SPLINE's line, by night. Three rails across the city, and nothing else at all." },
    R("That line's how CULL gets its machines about. Every one you've met came in on it. Take out SPLINE and the rest of them are walking."),
    R("I put grind plates on your boots. Don't ask how. Land on a rail and you'll stick to it, and you won't get off it till SPLINE's door. Pip's been practising on the banister."),
    P('bwee! (it slides past, on the banister)'),
  ] as Line[],
  backRail: [
    R("Back! Pip says you went faster than anything it's ever seen. It's been trying to grind the table since."),
    R("A bit of SPLINE's on the wall. It won't sit straight: it keeps curling up. The table, when you're ready."),
  ] as Line[],
  tableVantage: [
    { who: 'TABLE', text: "MISSION 11: POINT OF VIEW. Past the edge, a piece of the world that only makes sense from one place." },
    R("That's what's between us and the crack. We can see it. We just can't see it from HERE."),
    R("Pip went up for a look and came back dizzy. Go and see it from the right side."),
    P('bwee... (it is still a bit dizzy)'),
  ] as Line[],
  backVantage: [
    R("Back! Pip says the sky's all in one piece again. I asked it what that means and it drew me a triangle."),
    R("VANTAGE's corner's on the wall. It doesn't meet. It never will. The table, when you're ready."),
  ] as Line[],
  table7: [
    { who: 'TABLE', text: "MISSION 8: NEAR PLANE. The edge of the world. It's closer than it was yesterday." },
    R("Pip saw something out there. A flicker, it says, that goes through walls. Don't let it go through you."),
    P('bwee. (it does not look happy about it)'),
  ] as Line[],
  tableDepth: [
    { who: 'TABLE', text: "MISSION 4: DEPTH OF FIELD. The Depth Works, where CULL's machines are sorted. And where focus crystals come from." },
    R("FACE's flash cooked your Ultra Gun's focus. It still fires, but everything lands in the wrong place. I need a new focus, and only the Depth Works make them."),
    R("Till then, take this. My Viewport Gun! Prototype. Two holes in the world, one in, one out. Don't put your head through one first. Or do. It's fine. Probably."),
    P('bwee! (it has read the manual; there is no manual)'),
  ] as Line[],
  /** Back from FOG's marsh, with Pip. */
  back5: [
    R("Pip's home. Pip's HOME. Nobody takes their eyes OFF that back door for a week."),
    P('bwee bwee bwee bwee!'),
    R("And you. Thank you. I mean it. ...Right! Kettle."),
    R("Now, listen. Pip was inside that thing for a day and a night, and it was LISTENING. CULL's not out here at all. It's behind. There's an edge to the world, and a crack in it, and CULL's round the back."),
    R("So that's where we're going. All the way. The table, when you're ready."),
  ] as Line[],
  backDepth: [
    R("A focus crystal! A proper one! In it goes... and there. Your Ultra Gun's back. Try not to point it at any more mirrors."),
    R("I'll keep the Viewport Gun on the bench. In case the world ever needs a hole in it."),
  ] as Line[],
  /** Home, and what it means: a thread from each one to the next (after Rivet's fitted whatever there is to fit). */
  back3: [
    R("The whole coast's stopped peeling, by the way. Surfaces are staying on. That's three of CULL's parts we've put back. Points, edges, faces."),
    R("The gun, though. Oh dear. That's cooked right through. Have a look at the table, I've got an idea."),
  ] as Line[],
  back4: [
    R("And listen to that. Nothing! No signal. CULL's stopped looking for us, because it CAN'T. You put its eye out."),
    P('bwee! (it has put its own light on, in case anybody needs one)'),
    R("Mind you. If I'd just lost an eye... I'd want another one."),
  ] as Line[],
  back6: [
    R("And down's down again, all the way to the horizon. I put a spanner on the deck this morning and it STAYED there."),
  ] as Line[],
  back7: [
    R("So that's the edge. Or it was. It's stopped coming in, at least. And Pip says there's a crack in it, a long way out."),
  ] as Line[],
  table8: [
    { who: 'TABLE', text: 'MISSION 9: BEHIND EVERYTHING. The crack at the edge of the world, and whatever is behind it.' },
    R("I'll park the Hauler right at the edge. You go in. Every tool you've got, you'll need. I've a feeling."),
    P('bwee! (it bumps your arm: good luck)'),
  ] as Line[],
  back8: [
    R("You're back! From BEHIND the world! It's all wire back there, isn't it? Pip showed me. Nobody ever finished it."),
    R("CULL's in the middle of it. Inside the camera's own view, Pip says. When you're ready, the table."),
  ] as Line[],
  tableSortie: [
    { who: 'TABLE', text: 'MISSION 10: THE LONG WAY ROUND. The middle of the backface is across the void. There is nothing to walk on.' },
    R("So I built you something to fly. The UltraGlider! Out of the Hauler's spare parts. Mostly spare. Don't pull the orange lever."),
    R("Pip's going with you. There's a bubble behind the seat. It's the right size for Pip, nearly."),
    P('BWEE! (it is already in the bubble)'),
  ] as Line[],
  /** Home after CULL's ambush: Rivet brings him back (main.ts's repair), then this. */
  repair: [
    R("Easy... easy. Lie still. You're home. You're on the Hauler."),
    R('Pip brought you back. Held on to you all the way across nothing. The little hero.'),
    P('bwee. (it has not left your side)'),
    R("Your suit's dark. Every light's out. Hold still. I'm going in."),
  ] as Line[],
  repaired: [
    R('...There. THERE you are! Lights on. Eyes open. Welcome back.'),
    P('BWEEEEEEE!'),
    R("It didn't even fight you. CULL just... picked you out of the sky. Like a thing on a screen."),
    R("So now we know what we're walking into. And we're still walking into it."),
    R("I've patched the suit, better than before. And Pip's not leaving your side again. The table, whenever you're ready. We finish this."),
  ] as Line[],
  table9: [
    { who: 'TABLE', text: 'MISSION 11: CULL. The centre of the backface, inside the camera\'s own view.' },
    R("This is the last one. Whatever happens, come back. The Hauler's not the same without you clanking about."),
    P('BWEE! (it is coming with you; it has decided)'),
  ] as Line[],
  back9: [
    R("Home! Look at it out there. It's got a back and everything."),
    R("CULL's gone to sit by the water. Go and sit with it, if you like. It's not going to say much. It's got a lot to look at."),
    P('BWEE!'),
  ] as Line[],
  wall9: [
    { who: 'WALL', text: 'THE TROPHY WALL. Every space is full. In the middle: a photo Pip took of CULL,' },
    { who: 'WALL', text: "the first picture of it anyone ever took. It's looking straight at the camera." },
  ] as Line[],
  /** Rivet's bench, the first time: bolts into upgrades. */
  bench: [
    { who: 'RIVET', text: 'My bench! Got it out of the workshop before CULL got it. Most of it.' },
    { who: 'RIVET', text: "CULL's machines are held together with good bolts. Bring me what they drop, bosses especially, and I'll make your kit better." },
    { who: 'RIVET', text: "Your armour, your shell, your blaster: I can keep on at those. Every level's dearer than the last. So's my time." },
    { who: 'RIVET', text: "The clever stuff: one of each, mind. I'm a mechanic, not a miracle." },
  ] as Line[],
  tableDone: [
    { who: 'TABLE', text: 'MISSION 11: CULL. Done. Nothing is deleted any more.' },
    { who: 'TABLE', text: 'NEXT: finish the backs of things. Every mission is still out there, to play again: pick one.' },
  ] as Line[],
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
  edges: {
    title: 'DEV NOTE #3',
    text: 'Edges are where two faces agree to meet. Get them wrong and you can see straight through the world. -C',
  },
  faces: {
    title: 'DEV NOTE #5',
    text: "Every surface only has one side that counts: the side facing the camera. Turn it round and you can see straight through. Keep the player facing the right way. -C",
  },
  rays: {
    title: 'DEV NOTE #6',
    text: "To draw a thing, follow a line from the eye until it hits something. If it hits nothing, there's nothing there. Simple. Faster if you only check the things in front. -C",
  },
  normals: {
    title: 'DEV NOTE #8',
    text: "Every surface has a normal: an arrow straight out of it that says which way it faces. Flip one and the light goes wrong. Flip them all and up is down. Don't flip them all. -C",
  },
  nearplane: {
    title: 'DEV NOTE #9',
    text: "Near plane: anything closer to the camera than this gets cut away. Nobody stands that close to anything. If they do, they see the inside, and the inside isn't finished. -C",
  },
  backface: {
    title: 'DEV NOTE #10',
    text: "Backface culling: don't draw the side of anything that faces away. Halves the work. The player never goes round the back. If they do, there's nothing there. That's fine. That's FINE. -C",
  },
  distance: {
    title: 'DEV NOTE #7',
    text: "Draw distance: past a certain point, don't draw anything. Hide the edge with fog and nobody notices. Things out there don't stop existing. They just stop being drawn. -C",
  },
  frustum: {
    title: 'DEV NOTE #11',
    text: "The view frustum: the shape of what the camera sees, a pyramid with its point cut off. Anything outside it isn't drawn. I keep thinking something is living just outside it. Tired. Need sleep. -C",
  },
  finish: {
    title: 'DEV NOTE #12',
    text: 'I always meant to come back and finish the backs of things. They were never empty. They were just waiting. -C',
  },
  backs: {
    title: 'DEV NOTE #4',
    text: "Ran out of time again. Left the backs of the buildings blank. I'll finish them in the next version. Promise. -C",
  },
};

/**
 * Back home with what you took off a boss, Rivet fits it: `before`, then it forges onto you (you see it
 * go on), then `after`, how it works. Where Rivet is: the workshop, then the Hauler (Mission 2's waits for
 * the Hauler; the workshop's gone by then).
 */
export const FIT: Record<ToolId, { before: Line[]; after: Line[] }> = {
  springBoots: {
    before: [
      R("You're back! And you've got it. Look at that. VERTEX was never a ball at all, that was just what it wore. It was THIS. One point."),
      R("It stays where you put it, see? Even on nothing. Even in mid-air. And if there's a point there... there's something to kick off. Feet up."),
    ],
    after: [R('The Vertex Boots! Jump, then kick again in mid-air: it puts a point under your heels, just for a blink, and off you go. Try it in here. Mind the lamps.'), P('BWEE!')],
  },
  edgeBlade: {
    before: [
      R("Before anything else: that sword EDGE dropped. The hilt, anyway. Left hand, please. Open."),
      R("There. Close your fist round it. Feels like nothing, doesn't it? Wait till you swing it. Hold... still... there!"),
    ],
    after: [R("The Edge Blade! Tap to swing, three in a row, and the last one comes down so hard it throws a wave of light. Hold, then let go: you lunge. Swing as a shot reaches you and it goes back where it came from. Better yet, slide and swing in the middle of it: a sword dash. Cuts what you go through and turns back every shot round you, even while the blade's resting.")],
  },
  aegisShell: {
    before: [
      R("You're back! And dripping. On my deck. Give that panel here."),
      R("Arms up. FACE's panels: two on your chestplate, four on your back. Bolt... bolt... bolt. There."),
    ],
    after: [R("The Aegis Shell. It takes hits for you, then grows back. Just like FACE's did.")],
  },
  rayLine: {
    before: [
      R("You're back! In one piece! I was watching the whole thing through the periscope. Don't tell RAY."),
      R("Left arm out. RAY's beam's going on top of your wrist, a little reel and a lens. Point and it fires. There!"),
    ],
    after: [R("The Ray Line! Aim at anything that glows and it'll pull you over. I put a couple of anchors on the beach to practise on.")],
  },
  // (These two he's had since the middle of the fight: Rivet only sees to them.)
  gravityBoots: {
    before: [
      R("You walked home in those? Up the side of the HAULER? I heard you! Feet, please."),
      R("Look at the state of these straps. NORMAL's ankles must've been like tree trunks. Hold still, I'm taking them in."),
    ],
    after: [
      R("There. Now they'll stay on when you don't. Same as before: into anything with violet stripes and you'll walk right up it. Hold jump under a striped ceiling and you'll hang there."),
      R("I've striped a wall and a bit of ceiling out on the beach for you. Don't put a foot through anything."),
    ],
  },
  clipDash: {
    before: [
      R("There he is! No, there. No. Stand STILL. You've been in and out of that bulkhead since you got home, you're giving Pip hiccups."),
      R("It's got hold of your frame, but nobody's told it when to stop. It wants a catch on it. Hold... it keeps... got it. Got it!"),
    ],
    after: [
      R("There. Now it only goes when YOU say. Same as it was out there: in mid-air, hit slide, and for a blink you're not quite here. Shots go through you. So do glitchy walls."),
      R("I brought one of CLIP's walls back for the beach. Don't ask how I got it in the hold. Dash through it!"),
    ],
  },
};

/** The champions (src/game/champion.ts): one on each stage, on the way to its boss. On walking in; its soft part showing for the first time; done. */
export const CHAMPS: Record<string, { start: Line[]; open: Line[]; done: Line[] }> = {
  wrecker: {
    start: [R("Somebody's lowering something through the hole you made. That's... a wrecking ball. That's a WRECKING BALL. Move!")],
    open: [R("It's stuck in the wall! There's a hatch on the back of it. Quick, before the crane pulls it out!")],
    done: [R("Everybody in one piece? Good. It's left coils all the way up the balconies. Follow them out!")],
  },
  snips: {
    start: [R("Scissors. Those are scissors, and they're WALKING."), R("They lie down before they snip. When they lie down, you jump!")],
    open: [R("It's jammed! That screw's all that's holding the two halves together. Shoot the screw!")],
    done: [R("You beat scissors! That makes you... rock. Definitely rock.")],
  },
  index: {
    start: [R("It's a book. It's a very big, very cross book. Hang on, there's a picture on the page. Is that... is that YOU?")],
    open: [R("It's shut itself. And its clasp's come undone. Go on, before it finds its place again!")],
    done: [R("And that's the end of that. The lens room's through the doorway. Mind the beam.")],
  },
  ringer: {
    start: [R("Who's ringing it? There's nobody UP there. Who's RINGING it?"), R("Jump the ring every time it tolls. And look up inside it when it swings your way!")],
    open: [R("There's EYES in there! Shoot the eyes! No, the thing under the eyes!")],
    done: [R("It's gone quiet. The old bell over the way out should ring for you now. Give it a shot.")],
  },
  zfight: {
    start: [R("There's two of them, and they're... flickering? Oh! They're both trying to be in the same place. There's only room for one!"), R("So put them there. Get right between them, and when they come at you, don't be.")],
    open: [R("They're stuck in each other! Now! Get both of them!")],
    done: [R("Now there's none. The road's open. And, um. There's a bit less world behind you than there was. Go on!")],
  },
  windup: {
    start: [R("That's a toy! That's a tin toy, I had that one! It was THIS big. SCALE's got hold of it."), R("It winds up, at the back. It's tin at the front. You're quicker than it is: get round behind it!")],
    open: [R("It's run down! Look at it, winding itself up again. All that time it can't do a thing!")],
    done: [R("I'll look for the bits of that later. I always wanted the key.")],
  },
  tessellate: {
    start: [R("It's a lovely floor, that. All birds. No gaps at all. ...UltraGuy, why's it shivering?"), R("The ones that shiver are about to LEAVE. Stand on the others!")],
    open: [R("They're all following the gold one. So don't shoot at all of them. Shoot at the gold one!")],
    done: [R("There. Every bird back where it goes. Let's not walk on that floor again, eh?")],
  },
  bobbin: {
    start: [R("That's MESH's wire, all wound up, and it's live. Don't tread on what it leaves!"), R("It's in a straight line every time. It'd never get over its own... oh. OH. Lead it across one!")],
    open: [R("Ha! It tripped! It's all undone, you can see right in. Go on!")],
    done: [R("That's the last of the loose ends. ...Well. There's the big one.")],
  },
  cursor: {
    start: [R("That's a mouse pointer. That's a real one. I think that's... I think that's how CULL sees us. From out there."), R("If it draws a box round you, don't be in the box!")],
    open: [R("It's thinking! Too much open at once. Shoot the little hourglass!")],
    done: [R("Not responding. Good. Leave it like that. It's only a little way now.")],
  },
  stamp: {
    start: [R("You fell SIDEWAYS! Across a whole ROOM! Ha! Now what's... is that a rubber stamp?"), R("It says REJECTED. It's the size of the VAN. Don't let it put you in the wrong pile!"), R("Hang on. It'll stamp anything you stand on. So stand on a viewport. Then DON'T.")],
    open: [R("It's gone in one and come out of the other! It's stuck! Get round there and give that pad what for!")],
    done: [R("Returned to sender. Right. The quiet's back. I don't think I like the quiet.")],
  },
};
