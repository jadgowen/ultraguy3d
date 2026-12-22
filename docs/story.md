# ULTRAGUY 2: the story (design draft v1)

A working draft to react to before anything is built, like the first game's `docs/final-boss.md`.
Everything here is a proposal. Strike through it, rename things, or tell me what doesn't land.

**Decided so far**
- A **sequel**, not a 3D remake: a new story, new bosses, new levels. The prototype we've built (the engine,
  movement, the Ultra Gun, water, third person, the Blender pipeline) is the base it's built on.
- **Linear**, like Doom: missions in a set order, and a **home base** between them, so the story controls what
  happens and when.
- **Every mission is won differently**: not "reach the door, beat the boss" each time.
- **Bosses give tools, not weaknesses.** No rock-paper-scissors loop. Each boss you beat adds something
  UltraGuy can *do* (as Doom hands you new guns and gadgets), and later levels are built around what you have.
- Three of those tools are yours: **a spring boss gives the double jump, a force-field boss gives rechargeable
  armour, a sword robot's sword becomes UltraGuy's melee.**
- **The premise:** the world unfolded into 3D one morning, and **CULL**, born in the unfinished backs of things,
  deletes whatever isn't seen. The theme: what's unseen still matters.

---

## 1. The story, start to finish

*(Reworked, round 198: one thread all the way through, standing on its own. Nothing here needs the first game.)*

**The world used to be flat.** Somebody drew it, all front, and always meant to come back and do the rest. The Creator
never came back. Then one morning, with nobody at the desk, it **unfolded**: streets got sides, the sky got distance,
and everything that had only ever had a front suddenly had a back. The backs were blank.

In a 3D game, whatever the camera can't see is thrown out every frame to save work: that's **culling**, and the far
sides of things are **backfaces**. The Creator left that rule running. With all that blank behind everything, it woke up:

> **CULL.** IF IT IS NOT SEEN, IT IS NOT NEEDED.

**The theme:** what's unseen still matters. Rivet looks after things. CULL deletes them. UltraGuy *looks*, and things
stay put when he's about, which is why it's him.

**What CULL's doing** (Rivet works it out on the Hauler): it isn't smashing the world, it's taking it to *pieces*, a
part at a time, with a machine minding each: points, edges, faces, depth, light, lines, distance, direction, size, the
near plane, the point of view. Beat the machine and that part goes back where it was.

**What leads to what:**
1. *The Prologue.* A street goes while nobody's looking. A voice on Rivet's radio signs itself CULL.
2. *VERTEX, EDGE.* While UltraGuy's in Meridian City, nobody's looking at the workshop. Home: a hole. Rivet and Pip got
   out in the Hauler. (The radio cuts off in the middle of a sentence; then CULL; then, at last, Rivet.)
3. *FACE, DEPTH.* The parts list. FACE's last flash cooks the Ultra Gun; DEPTH has the only crystals that'll mend it.
4. *RAY.* It's CULL's **eye**: how it always knows where to send things. Put out, CULL's blind.
5. *SPLINE.* Its line's how CULL moves its machines about.
6. *FOG.* Blind, CULL wants another eye, and Pip sees everything. The fog comes in the back of the Hauler and takes it.
   Bringing Pip home is the whole of the mission; and Pip's been *listening*. CULL's behind the world, past its edge.
7. *NORMAL, SCALE, CLIP, VANTAGE.* The way there. NORMAL's sat across it. SCALE's town isn't on the way: they go
   anyway, because it's somebody's street. CLIP's the edge. VANTAGE is what's between the edge and the crack in it.
8. *MESH, SKYBOX.* Behind the world: what was left of the lieutenants, woven together. Then behind the sky, where CULL
   meets them, and beats him without trying; Pip finds him in the dark and holds on.
9. *CULL.* A living room, which is a set; and it's striking it. What it was all along is a camera. Put its light out,
   and it's *seen*, for the first time, and finds that it's still there. Then they go and finish the backs of things.

**What he takes, and when it works.** What a boss leaves behind (VERTEX's point, EDGE's hilt, FACE's panels, RAY's
beam), Rivet fits at home, and it works from then on. Two he gets in the middle of the fight, and has been using ever
since: NORMAL's boots and CLIP's flicker. Rivet doesn't *give* him those: he takes in the straps, and puts a catch on it.

---

## 2. Who's in it

| Character | Who | Role |
|---|---|---|
| **UltraGuy** | The hero, orange armour and arm cannon | You |
| **Pip** | Rivet's little drone, now with somewhere to go | Your companion in every mission: lights dark places, points out things to shoot or reach, and later scouts ahead. Kidnapped by CULL in Act 3 |
| **Rivet** | Mechanic, shopkeeper, mentor | Runs the home base, builds your tools from what bosses leave behind, does most of the talking |
| **The Creator** | Gone, but not silent | Leaves **developer notes** hidden in the levels (the collectibles): his plans for the 3D world, what he never finished, and why |
| **CULL** | The villain | Lives in the space behind everything. Speaks in flat, clipped, all-caps lines. Seen first after SKYBOX, when it shoots the UltraGlider down; fought only at the very end |
| **The lieutenants** | CULL's bosses | Each named for what 3D worlds are built from (below) |

---

## 3. The bosses, and the tools they give

CULL builds its lieutenants out of the world's building blocks, so they're named for them. Every 3D world is made
of **vertices** (points), **edges** (the lines between them) and **faces** (the surfaces between those), drawn
with **rays**, **fog**, **normals** (which way a surface faces) and **clipping**. The first three are your three.

| # | Boss | What it is | The fight | You get |
|---|---|---|---|---|
| 1 | **VERTEX** | A single point given a body: a springy, ball-shaped bounder | Ricochets around a tall arena; you fight it on the way up, platform to platform | **VERTEX BOOTS**: the double jump. VERTEX's one point, put under his heels for a blink, to kick off (no springs in them) |
| 2 | **EDGE** | A sword robot: a duellist whose blade is a sharpened edge of the world | A duel among live pylons: get him to put his blade in one and he shorts out; at half health he cuts the square into four islands | **EDGE BLADE**: melee. A combo, a charged lunge, and a parry that sends shots back |
| 3 | **FACE** | A force-field fortress: a robot inside a shell of glowing hexagonal panels | Break panels to make gaps, shoot through them before they regrow | **AEGIS SHELL**: rechargeable armour. A bar over your health that soaks hits and refills after a few seconds without being hit |
| 4 | **RAY** | The great eye in the top of a lighthouse: everything its light touches, it sees | Line of sight: climb in the dark, stay out of the light, then stare it down in the lantern room | **RAY LINE**: a grapple. Pull yourself to anchor points; yank shields and small enemies to you |
| 5 | **FOG** | A creature that hides in its own mist | Only what's in the light is real: so get it into the light | Nothing but Pip back: the rescue is the reward |
| 6 | **NORMAL** | Master of "which way is up": its fortress turns | You turn its room, and its own weights fall on it; then it turns it on you | **GRAVITY BOOTS**: walk on marked walls and ceilings |
| 7 | **CLIP** | A glitch at the edge of the world: it passes through walls | It keeps to the side of a sheet where nothing's drawn; shove the world over it. Then you learn to go through things too | **CLIP DASH**: an air dash that passes through thin barriers and enemy shots |
| 8 | **CULL** | The villain | Takes the world down round you, and what's looking (below) | The ending |

You start with the **Ultra Gun** (the charge shot) and the **slide**. Everything else is earned.

**Three more lieutenants**, each its own kind of game (round 107), with nothing to take but a trophy for the wall:

| Boss | What it is | The stage, and the fight | Where |
|---|---|---|---|
| **SPLINE** | A curve: a serpent of a line, its head a control point with its handles out | **CONTINUITY**, SPLINE's line by night: three rails over the city, ridden the whole way (hop between them, round crates, over and under beams, out of the chasers' bombs, swinging the drops) to its roundhouse. There it draws an infinity over the city, three rails in an endless figure of eight, and you fight it riding round it: shoot off its handles and it has to draw its own gold line; ride that through its nodes and it kinks, open. Its last line you ride right through its head | After RAY, before FOG |
| **SCALE** | Size: a cube with three handles (red, green, blue), like the gizmo you resize things with | **OUT OF PROPORTION**, a town an hour north shrunk to a model railway, played in **Rivet's walker** (a mech: guns, a cannon, a stomp) striding through it like CULL's machines do: houses round her ankles. SCALE's handles are on everything (shoot one and it stretches), and it shrinks you too, on the way. The fight's four acts: break its handles; it shrinks you, and hammers; you both grow over the mountains; and it can't stop shrinking, so tread on it | After NORMAL, before CLIP |
| **VANTAGE** | A point of view: an impossible triangle that only meets from one place | **POINT OF VIEW**, a world that only makes sense from the right spot: bridges in bits that line up from an eye on the floor, a hall that loops till you walk it backwards. Then toys that are as big as they look, wooden people who only move when you don't look, a stair whose way up is down, and a road that folds up behind you. In the end it backs off so far it's tiny, and UltraGuy picks it up. VANTAGE is only whole (and can only be hurt) seen from its eye | After CLIP, before the edge |

The prototype's double jump moves behind VERTEX, and the Spark Ring and Bubble Bomb (from the first game's
bosses) step aside. Their code could come back as later tool upgrades, if any fit.

---

## 4. Home base: Rivet's workshop, then the Hauler

Between missions you walk around a real place, not a menu. A mission ends with him beaming out; he
beams in at home, next to Rivet, and Rivet fits what you took off the boss there and then (you watch it go
on). Until he has, it doesn't work. Mission 2's waits for the Hauler, since the workshop's gone by then.

- **Rivet's bench**: turn what bosses leave behind into tools, take your armour, shield and blaster up a level at a
  time, and buy upgrades with **bolts** (won from
  enemies, as in the first game; they go straight to you, so a machine knocked off the map still pays).
- **The mission table**: a map of the unfolded world, showing where you're going next.
- **The trophy wall**: a piece of every boss you've beaten.
- **The neighbours** (round 206): whoever you got out of each place comes to the beach and stays, and a camp grows round
  them. A thing's there as long as somebody's looking at it, so they've come to help look. The time of day goes on with
  the story: bright, gold (Pip's back), night (near the edge), and the morning after CULL.
- **Hide and seek** with Pip, a beach ball, and a radio that gets the music of everywhere you've been.
- **The range**: try every tool on targets, any time. On the Hauler's wide beach (round 106): dunes and a nook behind
  CLIP's wall one side, an inlet with the Ray Line's anchors, a striped ceiling and the climbing wall the other;
  twelve targets, a count of three, a big clock, and bronze, silver and gold times that pay bolts the first time.
- **Pip's corner**: Pip's upgrades and paint, and Pip's opinions.
- **The notes board**: the Creator's developer notes you've found, pinned up in order.
- **Conversations**: Rivet, Pip and whoever turns up between missions move the story along.

**The workshop doesn't survive Act 1.** CULL culls it while you're away. Rivet escapes in **the Hauler**, his
huge flying repair rig (four lift fans, two boosters), and from Act 2 the home base is the Hauler, travelling with you across the world. Each
act it's parked somewhere new, so the view out of the doors changes.

---

## 5. The missions

Each mission has its own way to win. Rough length: 10 to 20 minutes each.

### Prologue: THE UNFOLDING
**Downtown**, the first game's opening street, the morning it got deeper.
*As built (round 203):* it starts as the first game was: side on, flat, in big pixels, along a line. Crates to jump, a hole,
the first machines, a beam to slide under. At the end of the page the drawing lies down and becomes the road, he turns
round, and the camera comes in behind him: the world's got an in. The street comes up out of the ground as he gets to it,
like a pop-up book.
- **The painted street:** the way on's a wall with a street painted on it. Round the back of it, there's nothing holding it
  up but a couple of sticks. Shoot them, and down it comes with him stood where its window lands: a bridge.
- **The first culling:** past the square, everything behind him's gone the moment he's not looking. Then it comes up the
  street after him, but only while he's not looking at it. Two shutters that wind up slowly (stand on the plate, look
  back), planks that are only there while he looks at *them*, and the last bridge.
- Ends at Rivet's workshop: the home base, and the story so far. You walk in through its garage door, rolled up, with
  RIVET'S over it and the lights on inside.

### Act 1: THE FRONT OF THE WORLD

**1. SPRING LOADED** (Downtown rooftops). **A chase.** VERTEX is bouncing across the rooftops, culling as it goes.
Keep up with it, over what it knocks down on the way, and corner it in a water tower.
*Boss: VERTEX. You get: VERTEX BOOTS.*
*As built:* he has no tools yet, so the city throws him: the coils VERTEX sheds. Two roofs, then a coil over the
avenue; a great FIZZ sign, whose one bolt VERTEX takes out, so it falls for a bridge; a long roof with VERTEX stomping
at the end of it (jump the red shockwaves); a dead end on a skylight, which it comes down through with you on it;
the atrium, THE WRECKER let down after you, and up the balconies by coil; a tower going up (girders, a crane's load, loose planks); and
a girder over a pivot: you on one end, VERTEX down on the other, and over downtown to the water tower.
*The fight:* the water tower is a big one (its floor 24 m across, a ledge round it with crates), roofed, with a skylight hatch VERTEX drops in through, windows round it, and steel-plated walls inside. VERTEX's shell
of plates is shut while it hops, ricochets and slams, and plain shots glance off it. It opens when VERTEX is stuck
after a slam, dizzy after a ricochet (its line shows on the floor first), after it comes down off the walls,
or knocked out of the air by an Ultra Blast. It springs off the tower's walls too (a bank: its springs show
first as red lines, all crossing where you stand; then down at you off the last wall). At two thirds health it
goes round all four walls, five springs (the pinball), and its banks come three walls at a time; at a third it
flares (three shockwaves in a row) and its slams come three at a time. Stand still and it comes for you. The
floor stays all fight.

**2. CUTTING EDGE** (Meridian City). **A run with the world going behind you.** EDGE isn't deleting the city, he's
cutting it: a red line of light comes up the streets after you, and whatever it's been through comes apart along
clean slanting lines and slides off into nothing.
*Boss: EDGE, a duel on Grid Square. You get: EDGE BLADE.*
*As built:* one way through, 540 m of it, a section at a time (each a stretch of street with its buildings, gone
whole when the cut reaches its end): the avenue, Market Street, up scaffolding and over the rooftops, along the side
of a forty-floor tower lying across the gap, down through the underpass, Meridian Plaza (SNIPS: the cut waits
for you to finish it), then a last avenue with the cut at a rush. On the way: bits missing from the road, slabs he's
already cut through (they hold a second), and his cuts coming down ahead of you as well, across the road (cross
between them) or down it at you (jump the low, slide under the high). No shield yet, so life's the budget: small
capsules on the way, vending machines to shoot open, one big capsule up on a ledge if you've the time.
*The fight:* the square where the city's power comes in, at four pylons. He's a machine, the most robotic of them: he
calculates, he learns which side you dodge to, and he runs on current. **Duel protocol:** his guard turns shots from
in front (an Ultra Blast knocks it aside once, then he's braced for the next), so get a live pylon behind you, let him
lunge, step off the line, and his blade goes in it: SHORTED, down and open. **Limits removed:** at half health he
shuts down, starts again, and cuts the whole horizon away: four islands over nothing, a breaker lit on each pylon.
Shoot the breaker when he's busy on that island and it all goes live a second later (on guard, he hops off; stand on
it yourself and it's you). His fins come off his back and hunt you, he measures the square both ways and cuts it, and
he plugs himself in to mend, which is the best time there is to throw that breaker.
*The first time* you see him he's up on a roof over the square; he leaps down, draws his blade out of the air, and the
building he was standing on slides in half behind him while he salutes.

**3. SURFACE TENSION** (a sunken reef: the water we've built). **Salvage.** Dive for the shield cores FACE is
built from, before it gets them first.
*Boss: FACE, inside a dome of hexagonal force-field panels. You get: AEGIS SHELL.*
*As built (rebuilt, round 188):* a dive, under water all the way to FACE's own door. Down the blue hole; the
Cathedral, a cavern with a lost submarine in it; the slipstream, the sea rushing down a tunnel with you in it; the Dry
Well, a hall FACE has pushed the sea out of, till you shoot the pylon and it all comes back in and carries you up; the
Black, where the one light isn't a pylon but LURE's; and FACE's gate, too thick to shoot, that LURE breaks for you if
you're quick. Seven pylons: two are the way on, and each of the rest still up adds to FACE's shell. FACE's dome is
pumped dry. It fights from inside its shell of panels: pods on the walls, a beam along the floor, a roll like a ball
(put a pylon in its way), one fortify, held by anchors; and last THE MASK, its panels a face as tall as the hall,
pressing walls down it at you with one way through, and shouting, with its mouth open to your shots.

**4. DEPTH OF FIELD** (the Depth Works). **A puzzle.** FACE's last flash went back down the Ultra Gun's barrel and
cooked its focus, and only
the Depth Works make focus crystals. Rivet lends you his prototype **Viewport Gun**: fire puts up a green viewport,
the blast a magenta one, on pale screen panels only. Walk in one, out of the other, with your speed.
*Boss: DEPTH, the one that sorts. You get: the Ultra Gun back.*
*As built (round 202):* the Works sort the world by how far off it is, so the way through goes from near (pale) to
far (black), and down. Past glass; up a ledge. **The Sort:** the whole world going by on belts, houses and trees and the
bus, in one great hall, and three ways over it: a fling off the gantry; a panel on a crane; a fling out of a panel that
only lines up with the window now and then. **Returns:** a floor full of machines and no blaster; their shots come out
of a viewport yours, and one that walks over a viewport in the floor comes out over the hole. The belt (a cube, caught).
**Sorting light:** a beam, bent round into an eye; then off a crane, down a gallery of gun posts. **The far plane:**
it's coming, and past it there isn't anything. **Far:** round and round, floor to ceiling, and out over the dark, slowed
(focus) to put the last one up as you fall. REJECTED, a rubber stamp the size of a van: get it to stamp on a viewport.
*The fight:* DEPTH is a tower of turning plates, pale at the top to black at the foot, one eye going round it. Rings
over the floor, columns of light where you stand. Three acts, two hits each. *Boxes:* a hatch opens in one quarter of its
top; drop a cube on it through the ceiling. *Light:* it shuts the hatch and looks at you itself, and its look burns; it
has a lens on its back; send its own light round behind it. *You:* it opens right up to take everything at once, and
cubes aren't heavy enough. Fall round and round till you can't fall faster, then in over the top. As each act begins it
wipes your viewports ("Z-FIGHT"). The first time in, it stacks itself up out of the floor, plate by plate, shuts its
armour, opens its eye, and sorts you: a column of light, just beside you.

**5. LINE OF SIGHT** (RAY's lighthouse, out past the city on its own causeway). **Get there unseen.** It used to
bring ships in. RAY lives in the top of it now, and everything the light touches, it sees.
*Boss: RAY, the great eye in the lantern room. You get: RAY LINE.*
*As built:* one climb in the dark, 80 m up. Lamps swing across the floor and their light really stops at whatever's in
the way, so a shadow is a place to stand. In the light an eye opens under your crosshair and fills; full, RAY fires
straight through your shell and wakes whatever sleeps nearby. The causeway and its statues; the well; the gallery's
patrolling watchers (a shutter in front, nothing behind); the archive, with a fuse to shoot; the reading room (the
miniboss); the lens room, a loose beam to turn home on mirrors; round the outside on ledges and cradles; then the shaft,
eighteen steps up round the great eye itself, with booths to be in when it opens.
*The fight:* three acts and an ending. **The light:** its lid only opens to look at you, so stare back; its arms sweep the
room (jump the low, slide the high), and its flash wants you looking away. **Lights out:** the room goes dark, and it
hunts you with a searchlight, two reflections with it; get behind it unseen and hit it hard. **Everything on:** all of it
at once, and the columns you hide behind burn away. Then its last look: one sun, sent back with the Edge Blade three
times.

### Act 3: WHAT YOU CAN'T SEE

**6. DRAW DISTANCE** (FOG's marsh). **Search and rescue.** CULL's fog has swallowed Pip. Find it by its distress
beeps in a marsh where you can barely see, and fight what's in the fog without Pip's light.
*Boss: FOG. You get: Pip back (no tool: getting Pip home is the point).*
*As built (rebuilt, round 184):* past the light, the world hasn't been drawn. Shoot a lantern and what's in its glow is
there to stand on, till it burns down. A causeway of them; the roofs of a drowned village, among lights that aren't
lanterns; a raft with a lamp, over the black water; up a bell tower, out of the top of the fog into the evening, and
ring it. Then you see how big it is. Off the top into the pool, and a run with an ember in your hands and FOG behind you.
*The fight:* in the dark shots go through FOG; in a lantern's light it's solid. Then it breathes in all the mist there is
and stands up over the grove, forty feet of it: break its hands in the light. Then a whiteout, with Pip fighting back
from inside it. Beaten, it runs: catch it, and reach in.

**7. WHICH WAY IS UP** (NORMAL's turning fortress). **A puzzle fortress.** Gravity pads on the rooms' faces: walk
into one on a wall and that wall's the floor. Get to the centre.
*Boss: NORMAL, in a room that keeps turning. You get: GRAVITY BOOTS.*
*As built (rebuilt, round 185):* down is whichever wall you walk into, and NORMAL's weights, great iron cubes, fall with
you: onto plates, and through glass nothing else will break. The outer works; THE PLATE; bands that throw you over the
gaps; a glass bridge with weights let go over it; THE LAP, right round a room to drop one the whole height of it; the
long fall, a hall that's a shaft all of a sudden; a lift up the outside; THE HOUSE, four floors with a house on every
side; the court. Below, a sea of cloud; out in the dusk, more of its rooms, turning.
*The fight:* its hall turns when you walk into a wall, and three weights with it: drop one on NORMAL. Then it does it
back. Then it stands in the middle with the boots fallen out of it and THE PLUMB over its head on four locks: climb, and
shoot them off. Then the plumb goes through NORMAL and the floor, and you fall, both of you, fighting all the way down.

**8. NEAR PLANE** (the edge of the world). **Which side are you on?** The world's edge has come apart into sheets, thin
as glass. This side of one, the world; that side, only its lines. And past them CLIP, a little bit outside everything.
*Boss: CLIP, on an island at the edge. You get: CLIP DASH.*
*As built (rebuilt, round 186):* the last town, a sheet going up and down its high street (a bridge that's only there when
it isn't drawn); roofs that are drawn and not, turn about; a road that isn't there till you shoot a sheet's handle and
shove it along; a clock tower the same, lying flat; a power line down. Then Z-FIGHT, and then the edge itself comes
on behind you, and you run for the island.
*The fight:* CLIP keeps to the undrawn side of a sheet, where nothing touches it. Shove the sheet over it, and it's in the
world: solid, stuck, open. Then two sheets, closing in, and copies of it to delete. Then it slams the lot in on you, and
you come out with a piece of it in your hand: the CLIP DASH. Dash through the walls it throws to unlock its cage, and
through the cage. Then the edge comes on again and it runs, pasting scraps of world to run on, till there are no more.

### Act 4: THE BACKFACE

**9. BEHIND EVERYTHING.** Through a crack at the world's edge, into **the backface**: the unfinished inside-out
back of the world, where the Creator never finished. Unlit, untextured, upside-down copies of every place you've
been. Every tool together, and the lieutenants' last stands, rebuilt and remixed.
*As built (rebuilt, round 189):* the back of the world is only what it's hung on: wire. A dash through the crack onto
a sheet of it that rolls like the sea; walls you can only clear off the top of a swell; a stair of points, three to a
face, that's only there once you've lit it; a knitted wall with one loose thread. There's something under the sheet:
shoot out the three pins that hold it up and it all goes down, and you with it, to where MESH is trying to remember
the world, streets of wire going up as you run and coming undone behind you.
*As built:* MESH is wire that CULL wove round what was left of the six it lost, with no shape of its own. In THE LOOM
it's the floor, coming up where you stand as VERTEX, EDGE or RAY, and going down like a plughole in the middle. They
lost, and you didn't: so next it's you, thirty-five feet tall, with your buster, your boots and your blade, and open
only when it's out of breath. Last it's a net, closing in, with one end loose: Ray Line it, three times, and there's
nothing left but thread. The first time in, a cinematic: an empty hall, and then the floor gets up.

**10. THE LONG WAY ROUND** (the sortie). The middle of the backface is across the void, and there's nothing to
walk on, so Rivet builds the **UltraGlider** out of the Hauler's spare parts: orange, a mint canopy, a delta wing
with its tips bent down. Pip rides in the bubble behind you. An on-rails flight, a nod to the old rail
shooters the way the first UltraGuy game nodded to the old games:
- *The coast,* the last of the finished world: sea, cliffs, cottages, rock arches and sea stacks, a whale. A square
  of it here and there has no paint on it, then a dozen, sky and all; and where they start to spread, *the
  Collector:* CULL's ship, twin hulls full of the pieces it's taken, that you fly down the middle of. Put out
  the light at its far end and it goes down.
- *The backface:* a city nobody finished, painted at the bottom, clay above, lines at the top; gates and
  walkways, blocks that drop in front of you. *The pipeline:* where the world is drawn, each stage of it in its own
  way: VERTEX's nets, RASTER's squares, FRAGMENT's running colour, OUTPUT a picture of the sky you left. *The
  void:* pieces of the places you've been, adrift, and another whale, who only ever got her lines.
- Lasers (hold fire), the Ultra Blast as a homing bolt, a barrel roll that knocks shots back, boost and brake,
  a shield that rings top back up, guns that every third ring makes better, HITS counted (150 is an ACE). Hits
  become bolts.
- *Boss: SKYBOX,* the box the sky is painted on. A cube 26 m on a side, day outside and night inside, keeping
  ahead of you. Its near face is nine tiles of one picture: the outer ones slide open on guns (shoot them open)
  and it flings panels of sky. Break five and the face falls away: inside is its sun, drawing horizons at you
  (lines of light across the lane, through where you are). Its sun out, it unfolds flat into its net, a
  cross of skies, turning: a star hops on it (shoot the star), and when its edge lights up it rushes you (be in a
  corner). Beaten, it comes apart, and behind the sky is the middle of everything.
- *Then CULL* (src/flight/ambush.ts). MISSION COMPLETE, and a moment's quiet... and CULL is there in the open sky
  with an army. Shoot at it and it's gone before the shot lands; shoot its machines and more come. Nothing works:
  its viewfinder closes round the glider and cuts it out of the sky. The first time you see CULL, it beats you
  without trying, so you know what the last mission is.
- *The fall* (src/render/fall.ts). Thrown clear, dark, falling through nothing, while Rivet calls and nobody
  answers. A long way down, Pip's light: it finds him and holds on, and Rivet's beacon brings them home. On the
  Hauler's floor Rivet reboots the suit, and then they go in after CULL together.

**11. CULL. STRUCK.** What's behind everything is a set, and CULL is striking it: putting the world away.
- *As built:* a living room, till you're in the middle of it. Then its walls are deleted one after another, and there was
  never anything out there but stars. Panels come down a walkway at you, each with one way through. A road that's only
  there inside CULL's viewfinder. A great eye that burns whatever it sees when it opens. And pieces of everywhere you've
  been, adrift, with hardly any pull between them.
- *As built:* CULL culls its hall round you in a cinematic, and fights you out among the stars on what's left of the
  floor. First it throws its armour at you, panel by panel, from every side, till it's got nothing on. Then there are six
  of it, five of them only pictures; too slow finding it, and it takes yours. Beaten, it doesn't fall: it takes back
  everything it gave its lieutenants and it's the whole camera, over everything. Ride the edges of its view up into its
  lens; and the last time, go in through it. All there is in there is a light. Put it out.
- Its echoes are DEPTH, EDGE and VERTEX. Pip's there, watching your back. The fight's about looking round you: everything comes from somewhere.

**The ending.** Beaten, CULL doesn't explode. It's *seen*, fully, for the first time, and finds it still exists.
Out of its lens there's the white place where everything was drawn: a desk, and a page. *The backs of things: not needed.*
CULL read that first, and did what it said. UltraGuy turns it over: *...yet!* The Creator always meant to come back and
finish them. So they go and do it, and CULL comes too.

- *As built* (round 207): the credits are played. From the Hauler's back ramp the whole story goes by from behind, blank as
  paper, and whatever's looked at is finished. What's missed is missed, till CULL starts looking as well. Then Pip takes
  a picture of them all (the last space on the trophy wall), and home, where CULL sits by the water from then on.

---

## 6. What carries over from the prototype

| Prototype piece | In the sequel |
|---|---|
| Engine, movement, slide, charge shot, third person, the art pipeline, menus, pad, phones | Kept: the base |
| Text-map levels, doors, checkpoints | Kept, extended for new objectives (escort, chase, rotating rooms) |
| Water and its physics | Kept: Mission 3 |
| Double jump | Becomes the **Vertex Boots** from VERTEX |
| Stage select, weakness loop, Volt, Tide, Spark Ring, Bubble Bomb | Retired (their code can be reused for new bosses and tools) |
| Hoppers and drones | Reworked as CULL's machines |

---

## 7. Open questions for you

1. ~~**The premise**~~: decided (above).
2. **The title.**
3. **The lieutenants' names** (the 3D-term theme), and their **order**: which tools should come first is mostly
   a level design question.
4. ~~**Black Jared**~~: out (round 198). He was a nod to the first game, and this one stands on its own.
5. **Does UltraGuy talk?** The first game kept him quiet. Here, Rivet and Pip can carry the conversations.
6. **Length:** 9 missions plus the Prologue is roughly 3 to 4 hours. Shorter, longer?

## 8. A suggested first build

Rather than everything at once, a **vertical slice**: the Prologue, the home base and Mission 1, start to finish:
1. Downtown in 3D, with the first culling (ground that vanishes when you look away).
2. Rivet's workshop as a place you walk around, with the first conversation.
3. SPRING LOADED: the rooftop chase and VERTEX, ending with the Vertex Boots (moving the double jump behind them).

That proves the story, the culling idea, the hub and one boss-to-tool loop before building the rest.
