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
- **The premise:** the world unfolded into 3D the morning after the Creator fell, and **CULL**, born in the
  unfinished backs of things, deletes whatever isn't seen. The theme: what's unseen still matters.

---

## 1. The idea: the world got deeper

The first game ended with UltraGuy beating THE CREATOR, the one who made him, and the whole world lighting up
with every stage he'd crossed. It was a game about where games come from.

The sequel is about what happened next in games: **the jump to 3D**. In the story, it really happens.

> The morning after the Creator fell, the world **unfolded**.
> Streets got sides. The sky got distance. Everything that had only ever had a front suddenly had a back.

Rivet calls it **the Unfolding**, and he loves it: more room for more workshop. Pip is terrified of stairs.
UltraGuy just has to learn to look around.

But something came with the depth. Think about how a 3D world is drawn: the game only draws what the camera can
see. Whatever's behind you, behind a wall, or facing away is thrown out each frame to save work. Game makers call
that **culling**, and the hidden back sides of things are **backfaces**.

The Creator built the fronts of everything with care and never finished the backs. In those unfinished places,
behind everything, something woke up that believes what it can't see doesn't deserve to exist:

> **CULL.**
> IF IT IS NOT SEEN, IT IS NOT NEEDED.

CULL is deleting the world, one unwatched piece at a time. Streets vanish when nobody's looking. People who walk
out of sight don't come back. And CULL has built lieutenants from the world's own parts (the points, edges and
faces everything is made of) to do it faster.

**The theme:** what's unseen still matters. The backs of things, the people behind the scenes, the work nobody
notices. It's a sequel to a game that was a love letter to the people who make games, so its villain is the idea
that the parts nobody sees don't count.

**Why this honours 3D:** the story's rules *are* 3D rules (depth, line of sight, what the camera sees, the backs
of things, shadows), so the levels can play with them in ways a 2D game couldn't:
- **Culled ground:** a bridge exists only while you look at it; look away and it's gone. Cross it facing it.
- **Things that move when you don't watch them:** culled enemies close in only while they're off screen.
- **The backface:** late levels take you behind the world, into the unfinished inside-out side of it.
- **Third person as a tool:** some places are easier to read from behind UltraGuy, looking past him.

### Title ideas
- **ULTRAGUY 2: UNFOLDED** (my pick: it's the story's event)
- ULTRAGUY 2: DEPTH
- ULTRAGUY: BACKFACE

---

## 2. Who's in it

| Character | Who | Role |
|---|---|---|
| **UltraGuy** | The hero, orange armour and arm cannon | You |
| **Pip** | Rivet's little drone, now with somewhere to go | Your companion in every mission: lights dark places, points out things to shoot or reach, and later scouts ahead. Kidnapped by CULL in Act 3 |
| **Rivet** | Mechanic, shopkeeper, mentor | Runs the home base, builds your tools from what bosses leave behind, does most of the talking |
| **Black Jared** | The first game's convenience-store boss | Comic relief. In the new world he's running a hot dog **food truck**, and keeps turning up in the wrong place at the wrong time |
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
| 1 | **VERTEX** | A single point given a body: a springy, ball-shaped bounder | Ricochets around a tall arena; you fight it on the way up, platform to platform | **SPRING BOOTS**: the double jump (later upgrades: a higher second jump, a wall bounce) |
| 2 | **EDGE** | A sword robot: a duellist whose blade is a sharpened edge of the world | A duel among live pylons: get him to put his blade in one and he shorts out; at half health he cuts the square into four islands | **EDGE BLADE**: melee. A combo, a charged lunge, and a parry that sends shots back |
| 3 | **FACE** | A force-field fortress: a robot inside a shell of glowing hexagonal panels | Break panels to make gaps, shoot through them before they regrow | **AEGIS SHELL**: rechargeable armour. A bar over your health that soaks hits and refills after a few seconds without being hit |
| 4 | **RAY** | The great eye in the top of a lighthouse: everything its light touches, it sees | Line of sight: climb in the dark, stay out of the light, then stare it down in the lantern room | **RAY LINE**: a grapple. Pull yourself to anchor points; yank shields and small enemies to you |
| 5 | **FOG** | A creature that hides in its own mist | Find it by the sound and by what it disturbs; then it surfaces | Nothing but Pip back: the rescue is the reward |
| 6 | **NORMAL** | Master of "which way is up": its fortress turns | A rotating arena; walls become floors mid-fight | **GRAVITY BOOTS**: walk on marked walls and ceilings |
| 7 | **CLIP** | A glitch at the edge of the world: it passes through walls | It phases through cover; you learn to as well | **CLIP DASH**: an air dash that passes through thin barriers and enemy shots |
| 8 | **CULL** | The villain | Exists only where you aren't looking (below) | The ending |

You start with the **Ultra Gun** (the charge shot) and the **slide**. Everything else is earned.

**Three more lieutenants**, each its own kind of game (round 107), with nothing to take but a trophy for the wall:

| Boss | What it is | The stage, and the fight | Where |
|---|---|---|---|
| **SPLINE** | A curve: a serpent of a line, its head a control point with its handles out | **CONTINUITY**, SPLINE's line by night: three rails over the city, ridden the whole way (hop between them, round crates, over and under beams, out of the chasers' bombs, swinging the drops) to its roundhouse. There it draws an infinity over the city, three rails in an endless figure of eight, and you fight it riding round it: shoot off its handles and it has to draw its own gold line; ride that through its nodes and it kinks, open. Its last line you ride right through its head | After RAY, before FOG |
| **SCALE** | Size: a cube with three handles (red, green, blue), like the gizmo you resize things with | **OUT OF PROPORTION**, a town an hour north shrunk to a model railway, played in **Rivet's walker** (a mech: guns, a cannon, a stomp) striding through it like CULL's machines do: houses round her ankles. Break its handles to shrink it; then it's small and can be hurt | After NORMAL, before CLIP |
| **VANTAGE** | A point of view: an impossible triangle that only meets from one place | **POINT OF VIEW**, a world that only makes sense from the right spot: bridges in bits that line up from an eye on the floor, a hall that loops till you walk it backwards. VANTAGE is only whole (and can only be hurt) seen from its eye | After CLIP, before the edge |

The prototype's double jump moves behind VERTEX, and the Spark Ring and Bubble Bomb (from the first game's
bosses) step aside. Their code could come back as later tool upgrades, if any fit.

---

## 4. Home base: Rivet's workshop, then the Hauler

Between missions you walk around a real place, not a menu. A mission ends with him beaming out; he
beams in at home, next to Rivet, and Rivet fits what you took off the boss there and then (you watch it go
on). Until he has, it doesn't work. Mission 2's waits for the Hauler, since the workshop's gone by then.

- **Rivet's bench**: turn what bosses leave behind into tools, and buy upgrades with **bolts** (won from
  enemies, as in the first game; they go straight to you, so a machine knocked off the map still pays).
- **The mission table**: a map of the unfolded world, showing where you're going next.
- **The trophy wall**: a piece of every boss you've beaten.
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
- Teaches moving, looking, shooting, charging and sliding in a place you already know, now with sides and depth.
- **The first culling:** a street behind UltraGuy blinks out of existence when he turns away.
- Ends at Rivet's workshop: the home base, and the story so far. You walk in through its garage door, rolled up, with
  RIVET'S over it and the lights on inside.
- Black Jared's only passing through: he gets his truck out just ahead of CULL, and turns up again with it later.

### Act 1: THE FRONT OF THE WORLD

**1. SPRING LOADED** (Downtown rooftops). **A chase.** VERTEX is bouncing across the rooftops, culling as it goes.
Keep it in sight, across roofs that only exist while you look at them, and corner it in a water tower.
*Boss: VERTEX. You get: SPRING BOOTS.*
*As built:* roof 1 and roof 2; the girders of a building going up (beams a step wide, a gap to jump along one);
watched planks onto roof 3 and its billboard (slide under); the tall roof (steps up to its upper deck, then a leap
off it down onto roof 4); more planks, and the water tower. VERTEX waits a roof ahead the whole way, and each roof
is deleted behind you once you look away. All round: the rest of downtown, the street far below.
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
of a forty-floor tower lying across the gap, down through the underpass, Meridian Plaza (the miniboss: the cut waits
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
*As built:* seven cores. From the beach into the shallows and over the drop; the old sea wall (through its breach,
past gun posts that still fire, a core on its tower); a current running into a sinkhole lined with spikes (shelter behind
the rocks, a core on one out in the middle); the coral pillars, the high ledge and the wreck; a dark tunnel through
the reef ridge (a core down a side passage); the trench, and FACE's dome. Kelp, bubbles, the open sea all round.
The trench and the sinkhole have spikes at the bottom. To get into FACE's dome, a tunnel climbs out of the sea to a dry
landing and down to its door. FACE has pumped its dome dry: a hall of hex plates under a force field, with corner platforms and four pylons. Besides
the shell, it sticks turret pods on the walls (each one left up speeds its repairs), sweeps a beam along the floor
(jump it, or hide behind a pylon), and at half and a quarter health it fortifies: its shell locks gold, held by
anchor pods on the walls. Shoot them all and the shell bursts, leaving it open. The first time in, a cinematic: the pylons
light, the field comes on, and its shell builds round it panel by panel before it speaks.

**4. DEPTH OF FIELD** (the Depth Works). **A puzzle.** FACE's last flash went back down the Ultra Gun's barrel and
cooked its focus, and only
the Depth Works make focus crystals. Rivet lends you his prototype **Viewport Gun**: fire puts up a green viewport,
the blast a magenta one, on pale screen panels only. Walk in one, out of the other, with your speed.
*Boss: DEPTH, the one that sorts. You get: the Ultra Gun back.*
*As built:* five chambers. Past glass (the shot goes through, you don't); up a ledge (in through the floor, out of
the wall); a cube fetched from behind glass to a plate; a fling across a chasm (off a perch into a floor viewport,
out of a pillar's far face); a cube dropped through the ceiling onto a plate up on a pillar.
*Moved and lengthened (round 103):* it comes before RAY now (Mission 4), so it's played with only the first three
tools. Eight chambers: three more, with sorting belts (they carry you and cubes along), scrub fields (walk through
one and your viewports are wiped; a cube can't get through one, it's sent back where it came from) and gates that
want two plates. The belt: a cube rides a belt behind glass to a slot; a viewport in the slot's far side catches it,
out of the ceiling onto the plate. The scrub: the cube's past the field, so it goes back round through two walls'
viewports. The line: two plates, one up on a ledge (dropped in from this side of the field, out of the ceiling),
one by the door, its cube up on a shelf (in through the floor, out of the wall onto it); the belt down the middle
runs into the field. The rooms dressed: panelled walls, diamond-plate floors, striped gates and door frames with
the chamber's number and a lamp that goes green, light strips, pipes, framed glass.
*The fight:* DEPTH is a tower of turning plates, pale at the top to black at the foot, one eye going round it.
Nothing hurts it. It sends rings across the floor and columns of light down where you stand; after each, a hatch
opens in one quarter of its top. Chutes in the corners drop cubes: drop one through a ceiling viewport onto the
open hatch (the ceiling's only panels are four, one over each quarter of its top; the next hatch's glows
gold). Stand on it and it shrugs you off. Four hits; the hatch moves round after each; from half health it flushes your viewports ("Z-FIGHT"). The first time in, it stacks itself up out of the floor, plate by plate, shuts its armour, opens its eye, and sorts you: a column of light, just beside you.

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
*As built:* the dead trees in the shallows; a drowned village on stilts (a gunner up on a roof); a maze of reeds
taller than you; the lantern water (deep and wide: posts, a jetty with a Ray Line anchor over it, or swim it past
the mines); the old boardwalk over the deep water; FOG's grove: a hollow of dead trees round a wide pond, with
tussocks, six standing stones and six lanterns on posts. FOG is invisible in the mist; Pip, caged in its chest,
beeps and blinks to give it away. A few shots close together flush it out (one blast does it, and one bolt in a
lantern's light); when it sinks again it comes up somewhere else in the pond, on guard for a few seconds (Pip's
light dim, shots passing through it). Lit lanterns burn the mist off and show it as a dark shape,
and it comes to snuff them (holding still while it does). From half health it breathes whiteouts, and at a third
Pip fights back from inside it, its light staying on.

**7. WHICH WAY IS UP** (NORMAL's turning fortress). **A puzzle fortress.** Gravity pads on the rooms' faces: walk
into one on a wall and that wall's the floor. Get to the centre.
*Boss: NORMAL, in a room that keeps turning. You get: GRAVITY BOOTS.*
*As built:* the drop ship can't get close, so first the outer works: islands in the sky a double jump apart, gun
posts, a Ray Line gap. Then four rooms, each turned a different way, the last with a switch that turns it the wrong
way. Then NORMAL's. Below, a sea of cloud; out in the dusk, more of its rooms, turning.
*Reworked (round 102):* the switches were too much motion for too little payoff. Now each room has gravity pads:
walk into one on a wall and the room tips round you, quickly, and you walk on across what was the wall. Four rooms:
a wall too tall to jump (walk round it on the side wall), the same with half that wall gone (round over the ceiling,
under the wall hanging from it), end over end the other way past holes, and a door on the wrong wall that comes round
to you when you walk round a corner.
*Between the rooms (round 106):* the walkways were short and samey, so each stretch (40 m and more) is its own, and
NORMAL's pull leaks out onto them as gravity bands (violet chevrons; some always lit, some pulsing, with a flicker
before they come on). A to B, the sideways span: a deck with no rails, bands that shove you off it, then rammers. B to
C, the lift: the walkway stops; step off into a band that lifts you to a high span with a gun post and its own band.
C to D, NORMAL's cubes, a jump apart, a band carrying you sideways in the air over the middle ones, then a Ray Line gap
and a warden's deck. D to NORMAL, the court: bands that push you back, gun towers both sides, pillars for cover.
*The fight (reworked, round 102):* its gimbal hall is a 24 m cube that doesn't turn, with balconies round three
sides on striped pillars. NORMAL points its head along a strip of floor and, a second later, down is that way in
the strip: step out or be dragged into the wall. It fires fans of arrows, and slams down on its base (jump the
ripple); the slam cracks its base open, and a shot to the core knocks it over, open. Half beaten it climbs the east
wall and the Gravity Boots fall out of it: put them on, climb the pillars, and shoot its back from above.

**8. NEAR PLANE** (the edge of the world). **An escape.** The world's edge is collapsing toward you, and CLIP
keeps phasing through walls to cut you off. Run, climb, grapple; don't stop.
*Boss: CLIP, on a crumbling island at the edge. You get: CLIP DASH.*
*As built:* it starts in the last town before the edge: out of the square as the edge sets off up the street
behind you, up a fallen house's front, over the rooftops, Ray Line over a ravine; then the causeway, the cliff,
the swing, a hanging crossing under a striped ceiling, CLIP's walls, and its island.
*The fight:* on a wide island (8 by 8 tiles, walls about it) with three islets off it, a running double jump or a Ray Line swing away. CLIP flickers through walls and fires through them. It plays back the path you just ran as markers that go off behind you. From half health it blinks a checkerboard of the island out of the world. At three quarters, half and a quarter health it splits: it waits in a selection box while its copies fight. Pop them all and they slam back together, leaving it dazed. The first time, it renders in a slice at a time, copies itself all round you, and snaps back.

### Act 4: THE BACKFACE

**9. BEHIND EVERYTHING.** Through a crack at the world's edge, into **the backface**: the unfinished inside-out
back of the world, where the Creator never finished. Unlit, untextured, upside-down copies of every place you've
been. Every tool together, and the lieutenants' last stands, rebuilt and remixed.
*As built:* a dash through the crack, then the echoes, one after another: VERTEX's (watched planks), RAY's (a
striped cliff, a Ray Line gap), FACE's (a flooded hall with a wall across it: go under), EDGE's (barricades to cut
down), NORMAL's (a room to turn), CLIP's (a glitch wall). MESH waits in the backface of Rivet's workshop.
*As built:* MESH is a literal mesh: one body of points and edges that CULL wove round six shards, one from
each lieutenant (VERTEX, EDGE, FACE, RAY, NORMAL, CLIP), taken from Rivet's trophy wall. It reshapes itself into
whichever it likes and fights like them, shut to you except where they were open. Break the shape it's in and
it tears open with that shard hanging out: rip it out with the Ray Line (or a full charge) and that lieutenant
is gone from it for good, back on the wall. Stripped bare, it pulls the workshop's floor up at you in rows.
At full threat: it hops and lunges more than once, and every shape it leaves takes a parting shot at you;
stand still and it spikes the spot, and stitching itself back up throws off a shockwave. The hall has CULL's
gallery down each side, raised, with a case and a banner for each lieutenant (the one it's being flares).
The first time in, a cinematic: it's woven out of the trophies on the wall in front of you.

**10. THE LONG WAY ROUND** (the sortie). The middle of the backface is across the void, and there's nothing to
walk on, so Rivet builds the **UltraGlider** out of the Hauler's spare parts: orange, a mint canopy, a delta wing
with its tips bent down. Pip rides in the bubble behind you. An on-rails flight, a nod to the old rail
shooters the way the first UltraGuy game nodded to the old games:
- *The coast,* the last of the finished world: sea, cliffs, rock arches and sea stacks, darts head on, across
  and from behind. *The backface:* grey blocks, missing-texture checks, buildings that are only their edges,
  towers, walkways and gates in the lane, guns on the towers, kites. *The void:* slabs adrift, spinners sown
  like mines, lit frames across the lane. Between the backface and the void, *the pipeline:* a square tunnel where
  the world is drawn, its stages painted on its walls, with pistons, raster bars and crushers going in and out of
  the lane; strips of triangles snake through it, seekers home in, and a carrier lets out darts.
- Lasers (hold fire), the Ultra Blast as a homing bolt, a barrel roll that knocks shots back, boost and brake,
  a shield that rings top back up, HITS counted (130 is an ACE). Hits become bolts.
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

**11. CULL.** At the centre of the backface, inside the camera's own view.
- CULL **exists only where you aren't looking**. Look straight at it and it's gone; it attacks from the edges of
  the screen and from behind.
- You fight it with what you've learned: third person to see past yourself, Pip watching your back, the Scan
  Visor, and reflections in the backface's polished floors.
- **The last phase:** you stop looking for it and let it come.
- *As built:* the first time you walk into its hall, CULL culls it around you in a cinematic. The walls go, and
  the floor breaks into platforms over the void that drift, slide and vanish, ending as a turning ring.
  Through it all CULL selects tiles round you, yours first: an amber box that fills in, then a burn off the tile.
  More at once as it weakens, but always a safe tile within reach.
- *As built:* Pip watches your back. Keep your eyes off CULL and Pip locks on, then throws a net that pulls it into
  the world: held, solid, seen. That's when you turn round and hit it.
- *As built:* the near plane's planks; the depth buffer (every tool once more: dash through a glitch wall, climb to
  the next layer, Ray Line a gap, hang from a striped ceiling over a drop); the frustum, widening, full of machines;
  the lens wall up to CULL's door.

**The ending.** Beaten, CULL doesn't explode. It's *seen*, fully, for the first time, and finds it still exists.
The backs of things don't need to be deleted; they need finishing. The last developer note is the Creator's: he
always meant to come back and finish the back sides. Rivet, Pip and UltraGuy go to do it. Credits roll over the
backface being finished, room by room, into real places.

---

## 6. What carries over from the prototype

| Prototype piece | In the sequel |
|---|---|
| Engine, movement, slide, charge shot, third person, the art pipeline, menus, pad, phones | Kept: the base |
| Text-map levels, doors, checkpoints | Kept, extended for new objectives (escort, chase, rotating rooms) |
| Water and its physics | Kept: Mission 3 |
| Double jump | Becomes the **Spring Boots** from VERTEX |
| Stage select, weakness loop, Volt, Tide, Spark Ring, Bubble Bomb | Retired (their code can be reused for new bosses and tools) |
| Hoppers and drones | Reworked as CULL's machines |

---

## 7. Open questions for you

1. ~~**The premise**~~: decided (above).
2. **The title.**
3. **The lieutenants' names** (the 3D-term theme), and their **order**: which tools should come first is mostly
   a level design question.
4. **Black Jared:** comic relief only, or does he have a bigger part (does he get culled)?
5. **Does UltraGuy talk?** The first game kept him quiet. Here, Rivet and Pip can carry the conversations.
6. **Length:** 9 missions plus the Prologue is roughly 3 to 4 hours. Shorter, longer?

## 8. A suggested first build

Rather than everything at once, a **vertical slice**: the Prologue, the home base and Mission 1, start to finish:
1. Downtown in 3D, with the first culling (ground that vanishes when you look away).
2. Rivet's workshop as a place you walk around, with the first conversation.
3. SPRING LOADED: the rooftop chase and VERTEX, ending with the Spring Boots (moving the double jump behind them).

That proves the story, the culling idea, the hub and one boss-to-tool loop before building the rest.
