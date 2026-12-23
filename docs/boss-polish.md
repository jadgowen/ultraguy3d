# Boss polish plan

Notes from playing through, in the order to build them: the weapon first, then one section per boss. Each section has what's wrong (in your words, tidied up), then
the plan for fixing it. New notes go at the end of the list as they come in.

**Status:** ☐ not started · ◐ in progress · ☑ shipped

---

## Step 1: the blaster becomes an automatic laser rifle (a game-wide change): ☑

**Do this first,** before any of the boss changes below. It changes how much damage everything takes, so every
boss gets tuned against the new weapon rather than tuned twice.

**What's wrong**
- The three-pellet blaster has you mashing the fire button. It doesn't feel like a shooter.

**Plan**
- **Primary fire, automatic:** hold the button and the blaster fires individual laser bolts in rapid succession.
  It's not a continuous beam. It replaces tapping to fire and the three-on-screen limit.
- **Heat:** sustained fire heats the blaster. At the limit it overheats and locks out until it cools. A heat gauge
  goes on the HUD, with sounds for heating, overheating and venting.
- **Secondary fire, the ultra blast:** a blast like today's full charge, fired on its own button with a cooldown
  instead of being charged by holding fire. The cooldown starts at **3 s**. (A full charge takes 1.4 s today; try
  that if 3 s feels slow.) It needs its own cooldown indicator on the HUD.
- **Faster shots:** today a plain shot moves at 34 m/s and a full charge at 26 m/s. Both the laser bolts and the
  ultra blast get faster, enough to feel hitscan-ish but still visible in flight. To tune by feel.
- **No invulnerability after a hit** for enemies and bosses. Raise their health to make up for it, so
  time-to-kill feels right under automatic fire.
- **Things this touches, to check one by one:**
  - everything a full charge does today: EDGE's guard break, MESH's rip, VERTEX knocked out of the air, FOG's
    flush, barricades, FACE's pods, the Edge Blade's sword dash;
  - weapon energy and the other weapons;
  - upgrades and the shop;
  - auto-aim and assist;
  - the viewmodel, muzzle flash, bolt visuals and sounds;
  - keyboard and gamepad bindings, and the controls screen;
  - the tests.
- **Then** a balance pass on every boss's health and openings before moving on to the fights below.

**Built (round 75):** automatic bolts (0.5 damage, 75 m/s, about 11 a second); heat that overheats after about 1.8 s
and vents in about 1.7 s; the Ultra Blast on right click / F / pad X / BLAST, on a 3 s cooldown (4 damage, 55 m/s);
no invulnerability after a hit, with bosses taking 0.4 of the player's weapon damage (`BOSS_TOUGHNESS`) instead
of every boss's health being raised. The Edge Blade moved to the mouse side buttons (R stays). Shipped as
0138545. **Still to do:** the per-boss balance pass, as each boss is reworked.

---

## VERTEX (Mission 1): ◐

**What's wrong**
- At two thirds health it smashes the tower floor and the fight drops to the water tank. From then on you can sit
  in one spot and still beat it. The crack takes away the reason to move.

**Plan**
- **Keep the floor.** Drop the "crack" phase. The tower floor stays all fight, so the tank, the deleted floor and
  skipping off the water all go.
- **Make the edges its playground.** It bounces off the tower's walls and ledge as well as the floor: it springs
  off a wall, comes back across the room at a new angle, and can chain wall-to-wall bounces before it lands. Its
  hops can come at you from the side or above as well as straight down.
- **Something new for two thirds,** so the fight still turns there. Ideas:
  - wall-running laps round the ledge that you have to jump over;
  - bounces that leave short-lived hazard lines on the walls and floor;
  - a fast pinball phase off all four walls, its line shown first.
- **Make standing still lose:** its landings and shockwaves should follow you, so camping in one spot gets you hit.
- **Keep:** the dive, the open spring, the ricochet line, flaring at a third, and the cinematic, reworked where it
  shows the floor giving way.

**Built (round 76):**
- The floor stays: the crack, the tank and the water are gone.
- **Bank,** a new big move in its rotation (slam, ricochet, bank). It squats, and its springs show as red beams in
  the air (with their shadows on the floor), wall to wall, each passing close by your spot, so they cross there.
  Then it goes off each wall, clinging a beat to each, and off the last one down at where you're heading, with a
  shockwave. It lands open. One wall at first, three from two thirds, four from a third.
- **The pinball** replaces the crack at two thirds: round all four walls, five springs, with its own lines.
- **Standing still loses:** its hops lead you, and stand in one spot (2.5 m) for 1.8 s and it cuts its hops
  short for its next big move, and its hops land with shockwaves. From a third every hop does. Rivet says so.
- The cinematic: on the way down through the hatch it springs off two walls before it lands.
- **Still to do:** your playtest, and its health and openings against the rifle.

---

## RAY (Mission 4): ◐

**What's wrong**
- The roof arena is too small, so even with the mirrors and the focused sun it's the least satisfying fight now.
  The snipers on the way up are good.

**Plan: a vertical level inside a skyscraper**
- **The whole mission is a tower,** many floors tall rather than wide. You climb up through it on real stairs:
  - stairwells, landings and fire doors;
  - each floor a different space (lobby, offices, server floor, atrium, a gutted floor open to the sky);
  - snipers kept, firing across atriums, through windows, and down stairwells and light wells.
- **The rest of the level:**
  - the old canyon approach and the cramped roof are replaced;
  - checkpoints come every few floors, and CULL deletes floors under you where that fits;
  - the Ray Line and Spring Boots get vertical uses.
- **RAY's arena is the top floor,** much bigger:
  - a wide penthouse or observatory floor with glass walls (or no walls) and sun pouring in;
  - room to move, layers of cover, height differences (a mezzanine, catwalks), and mirrors placed across a
    space where they matter;
  - maybe RAY moves between levels of the top floor, or fires down through a skylight.
- **Its mirrors and the sun mechanics carry over,** retuned for the bigger space: more mirrors, longer sight
  lines, and a focused-sun spot that has room to chase you.
- **The cinematic gets redone** for the new arena.
- **Story:** the mission's lines and `docs/story.md` need rewriting to match.

**Built (round 77):**
- **The mission is a seven-floor skyscraper downtown,** climbed on real stairs (two flights of eight 0.375 m
  steps a floor, a landing between; you step up them now). Each floor's stairs come up in a different corner,
  so you cross every floor:
  - the street and the lobby (a spotter on the roof across the street);
  - the offices: cubicles, meeting rooms, a spotter across the alley looking in the east windows;
  - the server floor: racks, mines, a spotter hung from the ceiling down the aisles;
  - the atrium's garden, open up through the next floor;
  - the balcony round it (broken: jump the gaps; a spotter on it looking down into the garden);
  - the gutted floor, open to the sky, split wall to wall: planks across it you have to watch, or a double jump;
    a spotter on a crane outside.
- A checkpoint at the top of every flight. CULL deletes the floors two and more below you at the balcony and
  the gutted floor. Off the tower (or down two floors) is a fall back to the checkpoint.
- Ceiling lights on every floor, and the tower's real windows from outside.
- **RAY's floor** is the whole top of the tower (30 m across), open to the sky with a parapet: a mezzanine on
  the north side with a wall behind it and the brass sun on it (RAY starts up there, and can't see right under
  it), a stepped dais in the middle with the sundial, gantries east and west, six breakable pillars, planters,
  and **eight mirrors**. Five perches at four heights; its hops take longer and arc higher across the floor;
  its shots carry 60 m; the sun's spot follows you up onto the dais.
- **The cinematic** opens high over the head of the stairs on the whole floor, with you out on the floor
  facing it; eight mirrors swing up.
- The old canyon, bridge, gorge and plaza are gone (and the bridge shot with them). New lines for every floor.
- **Still to do:** your playtest (the climb's pacing, the spotters' sweeps, RAY's health on the big floor), and
  maybe fire doors and a skylight.

---

## FOG (Mission 5): ◐

**What's wrong**
- Holding primary fire knocks FOG out of the mist again and again: every shot flushes it, so it never gets to do
  anything. What would be an engaging fight becomes trivial.

**Plan**
- **Immunity after it's hurt or flushed:** a window where shots pass through it or glance off, with a clear tell
  (a shimmer, or Pip's light going dim).
- **It teleports when it sinks back in:** it reappears somewhere new in the grove, maybe at a lantern or a far
  standing stone, so you have to find it again.
- **Flushing it needs more than a stray shot:** for example, a near-miss only counts once immunity is over, or
  it needs a charged shot or a lit lantern nearby.
- **Keep:** lanterns burning off the mist, it snuffing them, the whiteouts, Pip fighting back.
- **Tune** the flushed and dazed times so each opening is worth taking, not just frequent.

**Done (round 80)**
- **On guard after it sinks:** 4.5 s (3.5 from half health) where shots pass straight through it. The tell is
  Pip's light and beeps going dim and its rings fainter; a bright beep says it's back. Its stalk to the next lunge
  only starts then.
- **It moves when it sinks:** it comes up at least 7 m away, somewhere in the pond round you, and lurks there
  (no drifting) while it's on guard.
- **A stray shot isn't enough:** a bolt only stirs it (a swirl where it hit). Three close together flush it; it
  settles if you stop. A blast does it at once, and in a lantern's light (or with Pip fighting) one bolt does. The
  flush radius is down from 1.8 to 1.5 m.
- **Longer openings:** flushed 3.4 s (was 2.6), after a lunge 2 s (was 1.5).
- **Still to do:** your playtest. Things to judge: the on-guard time, whether the dim tell reads in the fog, the
  three-bolt flush, and whether it should hop to a lantern or a standing stone instead of anywhere in the pond.

---

## EDGE (Mission 2): ◐

**What's wrong**
- The escort and the bridge (the convoy, holding the bridge, and now the drawbridge) don't play well in this kind
  of game.

**Plan: a race, not an escort. A level overhaul.**
- **The new mission:** EDGE has kidnapped Black Jared's hot dog stand, and UltraGuy fights through the district
  to get to them.
- **What goes:** the convoy, the escort, holding the bridge and the drawbridge.
- **What stays:** CULL deleting the level behind you (now the pressure that makes it a race), the breakable
  barricades, the district's look.
- **Bigger:** a longer level with more enemies and more routes through the barricades.
- **Story:** rewrite the Mission 2 lines (Rivet, Jared, EDGE) and `docs/story.md`. The opening, the hot dog stand's
  part in it and where Jared is during the mission need to fit the overhaul.
- **A new arena for EDGE,** to be designed. It should suit a duellist and give him something in the environment
  that you can turn on him, like the other fights. Ideas:
  - his hideout, wherever he's holding the stand;
  - a rooftop;
  - a foundry, with its cranes and conveyors.
- **A bigger moveset,** to make him harder. Ideas:
  - feints;
  - a counter stance that punishes shooting into his guard;
  - a dash-cut through you;
  - mirrored afterimage cuts;
  - aerial cuts that make you move rather than jump;
  - a grab or throw;
  - a dash that closes the gap fast;
  - combo strings that change at half health.
- **A new cinematic** for the new arena.
- **Old code:** the drawbridge pieces (`src/render/drawbridge.ts` and the leaves, winches and gears in
  `src/game/edge.ts`) get removed or replaced. The convoy code goes if nothing else uses it.

**Built (round 78):**
- **The story:** EDGE has walked off with Black Jared's hot dog truck and taken it to the old foundry. Jared
  calls Rivet; he's hiding behind the bins at the depot when you beam in, and follows you on foot ("way behind,
  safely behind"). At the end he gets his truck back and drives you both home.
- **A race:** CULL's sweep deletes the district behind you a leg at a time, on the clock (`src/game/sweep.ts`):
  five legs, 30, 24, 24, 24 and 20 s, each after the one before. DELETING IN … counts down in the corner; the
  last 6 s it flashes, the street shakes, and Rivet warns you once. Be on a leg when it goes and you fall:
  back at your checkpoint, with its leg and the ones after it put back and the clock restarted on it.
- **The district, about a quarter longer, 40-odd enemies, six barricades, a way round each:**
  - the depot street (its barricade, or through the side yard's gates);
  - the rail yard (a barricade in a string of freight cars: shoot it, or off a drum and over the cars);
  - twin alleys (each barricaded at a different height, a mined cut-through between that skips both; sentries
    on the roofs);
  - the market square (rammers, splitters, stalls; out by its barricade or a passage through a warehouse);
  - the canal (the road bridge, barricaded at the far end, or the pipe bridge, a step wide);
  - the foundry yard (nothing's deleted from here), and the gate, which shuts behind you.
- **The foundry:** EDGE's floor (32 by 20 m), the casting pit behind a rail at the back with Jared's truck
  hanging over it from the gantry crane on chains, roof trusses, conveyors along the walls, sparks.
  **Two drop hammers:** shoot a lit lamp and its hammer comes down. On its bed mid-attack (or staggered) he's
  flattened: 7, pinned and open about 2 s, then he heaves it off and leaps out. On guard he steps off. Under it
  yourself, it hurts. Then its lamp is dark 4 s.
- **A bigger moveset** (40 health):
  - **feints:** some combos open with a flash of a cut, pulled back, and the real one a beat later;
  - **a counter stance:** keep shooting into his guard and he goes still, blade level, guard blazing all round.
    Shoot him in it and he goes straight through you. Hold off and he's open a moment; an Ultra Blast breaks it;
  - **the dash in:** stand off past 9 m and he closes at once and cuts;
  - **afterimages (half health):** each lunge leaves a line across it, through where you were, that cuts a
    moment later;
  - **combos change at half health:** the last cut of a three-cut combo flings a low wave.
- **The cinematic (11 s):** you come in the gate; he's up on the truck's roof over the pit; leaps down; draws his
  blade down out of the air; a hammer comes down right beside him and he doesn't look; salutes.
- **Gone:** the convoy, the escort, the bridge and the drawbridge (`src/game/convoy.ts`, `src/render/convoy.ts`,
  `src/render/drawbridge.ts`, the road's path points and spawners).
- **Still to do:** your playtest (the sweep's times, which are a guess: a straight sprint is about 26 s of the
  122; the counter's trigger; whether the hammers come up often enough). The aerial cuts and the grab or throw
  from the ideas aren't in. He's hidden under the hammer head while pinned (you see his gem glow).

---

## NORMAL (Mission 6): ◐

**What's wrong**
- The gimbal chamber is too small. Flipping him to make him vulnerable is interesting and fun, but inside the tiny
  box there isn't enough to it.

**Plan**
- **A much bigger arena,** with the flip at the heart of the fight. Two ways to go (or both together):
  - **Keep the wells,** but in a far larger space: several wells round a big chamber, so you have to get to the
    right one, with routes and cover between them.
  - **Flippable platforms:** NORMAL fights from platforms or panels across a wide space. Shoot or trigger a
    platform to flip it and he's knocked over, open; or he's flipped off onto spikes, or into the void.
- **Keep:** the room turning (gravity changing which wall is the floor) in some form, the rings and spike banks if
  they still fit, his bracing from half health, and turns that interrupt him.
- **Use the bigger space:** he moves between platforms, and some only flip at certain moments (when he's committed
  to an attack, or while they're primed).
- **The cinematic gets redone** for the new arena.

**Done (round 81): the wells, in a far larger hall** (the flippable platforms aren't in)
- **The hall:** a 24 m cube (was 14 m), turning about X as before. Plinths on the floor for cover, and the same on
  every face a turn brings down, so whichever way up, the floor has two (up on the walls, they're ledges). Four
  switches, two a side wall, one each way.
- **Four wells,** two on each side wall, one low and one high, each in its spike bank, with a ring locking each
  (NORMAL has four now). **They turn with the hall:** a turn swings each round its wall's middle, low to the side
  to high to the side.
- **Reach:** a well only pulls NORMAL if it's within 14 m. A low well reaches most of its half of the floor, one
  to the side only the corner under it, a high one nothing. Shot out of reach, it strains (OUT OF REACH) and stays
  primed. A primed well shows its reach as a disc on the floor, gold when NORMAL's in it. So: prime a well that
  can reach, or turn the hall to bring one down, and lead NORMAL to it (it keeps 5 to 10 m from you now).
- **Tuning:** 32 health (was 30), wells primed 10 s (was 8), its ring back 6 s after a pull (from the pull, not the
  rest of the prime), its floor wave reaches 18 m.
- **The cinematic (12 s, plus the turns):** the lights, the spikes, four rings flung to the wells, then it turns
  the hall a quarter turn round you and back (shot from inside, the walls and wells going round), and points.
- **Still to do:** your playtest. Things to judge: the hall's size, the 14 m reach and whether the disc reads,
  how often it turns the hall, and the long fall when a turn carries you up from a far corner (up to about 20 m
  now). The flippable platforms from the plan could go on top if the wells aren't enough.

---

## CLIP (Mission 7): ◐

**What's wrong**
- The island is too small. Boss arenas across the game have stayed very small, and it's limiting.

**Plan**
- **A much wider island:** more ground, more places to go, and room for its copies to spread out and flank you.
- **Retune what scales with space:**
  - the checkerboard blink-out (more tiles, or bigger tiles);
  - the echo markers that replay your path;
  - the copies' shots (walls between them);
  - how far the slam-back shockwave reaches.
- **Possibly:** several islands, or a big one with outlying platforms, with gaps you dash across using the Clip
  Dash. The edge of the world still crumbling in.
- **The cinematic gets reframed** for the larger island.

**Done (round 82)**
- **A wider island:** 8 by 8 tiles, 24 m across (was 6 by 6, 18 m), with ten walls about it (was four).
- **Three islets** off it, west, east and north, 2 by 2 tiles each, 5 m out: a running double jump, or a Ray Line
  anchor over each gap. (Not the Clip Dash: you only get it for beating CLIP.) They're the outermost ring, so they
  crumble first. The walls on the island's edges stay off the lanes out to them.
- **It stays over the island:** it and its copies keep to tiles still there (a dash toward a gap stops at the edge).
- **Retuned for the space:** copies 4, 5, then 6 (were 3, 4, 5), flying out faster; the echo 14, 18, then 22
  markers (were 12, 16, 20) from a longer trail; its dash runs further (0.75 s); the slam-back shockwave goes 22 m
  at 12 m/s (was 14 m at 10); the island crumbles a tile every 4, 3.4, then 2.8 s down to a core of 24 tiles (was
  14). The checkerboard covers the islets too.
- **The cinematic:** the opening shot is higher and further back, and the wide shot of its copies round you is up
  high enough to take in the whole island and the islets; its ring of copies is wider. The debris drifts out past
  the islets.
- A new line from Rivet about the islets.
- **Still to do:** your playtest. Things to judge: the 5 m gaps, whether the islets are worth going to (copies end
  up on them, and their walls are cover), six copies at the end, and how fast it crumbles now.

---

## MESH (Mission 9): ◐

**What's wrong**
- The idea is good, but the arena needs much more detail and MESH itself isn't dangerous enough.

**Plan**
- **Dress the arena much more:**
  - the trophy hall as a real place: a gallery of CULL's collection, plinths, cases and banners;
  - the six lieutenants' marks round it, lighting and some height;
  - possibly room to manoeuvre round the wall.
- **Make MESH more dangerous:**
  - each form it takes borrows a lieutenant's signature attack at full threat: VERTEX's bounces, EDGE's
    cuts, FACE's pulses, FOG's mist, NORMAL's gravity, CLIP's copies;
  - faster changes between forms, and attacks that overlap;
  - less downtime between attacks;
  - punish standing still or ripping too slowly.
- **Keep:** breaking its shape, then ripping the shard out with the Ray Line; the trophy wall; the bare rows.

**Done (round 83)**
- **Faster:** it keeps a shape 8 s down to 4.5 s (was 11 to 6), changes in 0.6 s (was 0.7), and waits 0.7 s down
  to 0.4 s between attacks (was 1 to 0.55). Its open windows after an attack are as they were.
- **Each shape at full threat:**
  - VERTEX hops two, then three, times in a row, a shockwave from every landing;
  - EDGE lunges two, then three, times: after each, a new line back through you on a short wind-up;
  - FACE fires 5, then 7, shots (was 3, 4), faster;
  - RAY aims for 1.2 s down to 0.85 s (was 1.4 to 1.05);
  - NORMAL marks 4, then 6, spikes (was 3, 4), quicker;
  - CLIP phases faster and bursts 6, then 9, glitch shots (was 4, 6).
- **Overlapping attacks:** as it leaves a shape, that one takes a parting shot: VERTEX a shockwave, EDGE a cut
  of three spikes along the floor to you, FACE a ring of ten orbs, RAY a fast sun bolt, NORMAL a spike under
  you, CLIP three glitch shots through anything. Rivet warns you the first time.
- **Punished for standing still:** stay within 2.5 m of a spot for 2.4 s (1.6 s late on) and a spike comes up
  under you (galleries too), with a MOVE! callout and a line from Rivet. **And for ripping too slowly:**
  stitching itself back up throws off a shockwave.
- **The hall:** 6 m wider, with **CULL's gallery** down each side: a raised walk (2.2 m, a 1.1 m step up at each
  end) that MESH can't get onto, out of reach of its rows and shockwaves but not its shots or the standing-still
  spikes. On it, a glass case for each lieutenant with a token inside (VERTEX's ball, EDGE's blade, FACE's hex,
  RAY's lens, NORMAL's arrow, CLIP's slices) and a banner in their colour with their glyph on the wall over it;
  the case of the shape MESH is in flares, and dims once its shard is back on the trophy wall. The galleries'
  edges glow, and a cool light hangs over each.
- **Still to do:** your playtest. Things to judge: whether the galleries are too safe a place to wait (only its
  shots and the spikes reach you there), the parting shots on top of the faster changes, and whether the
  standing-still spike fires too often while you're aiming the Ray Line at a torn shard.

---

## CULL (Mission 11): ◐

**What's wrong**
- A great, great fight. It just needs more reason to keep moving.

**Plan**
- **Area-of-effect attacks on the platforms:**
  - tiles or zones marked a moment ahead that then hurt, collapse or are deleted;
  - more of them as the fight goes on, so you're always moving.
- **Check** how they combine with the floor changing under you, so there's always somewhere safe to get to.
- Keep everything else.

**Done (round 84)**
- **Zaps:** CULL selects tiles round you and zaps them. An amber selection box comes up round each (red stays
  CULL's cull), filling in from the middle over 1.25 s, its edges blinking faster; then a column of light comes
  up off it for 0.35 s, and if you're on it (or just over it) that's 4 damage. The tile itself goes nowhere.
- **Yours first,** then the nearest others within 12 m.
- **More as the fight goes on:** 1 every 5.5 s while the tiles drift, 2 every 4.2 s once they shuffle, 3 every
  3.4 s on the ring (the first comes 3 s in; none while the ring's forming).
- **Always somewhere safe:** it never selects so many that no tile is left within 9 m of you that's there, not
  selected and not about to be culled. A tile it's culling can't be selected and a selected one can't be culled,
  so the two never stack on one tile. The near row and the way in still never get culled.
- CULL says "SELECTED." the first time, Rivet explains it, and he has a line the first time one catches you.
- **Still to do:** your playtest. Things to judge: the 1.25 s fill (enough to see and step off?), three at once
  on the ring (where there are only eleven tiles), and whether the zaps and Pip's net (keep your eyes off CULL)
  pull you in too many directions at once.

---

## SKYBOX (Mission 10, the sortie): ◐

**New (round 79):** an on-rails flight before CULL, a nod to the old rail shooters (src/flight/,
src/render/flight/). The course, the UltraGlider, four machines (darts, kites, spinners, pylons) and SKYBOX,
in its own sim and scene; the HUD (src/flightHud.ts). See docs/story.md, 9.
- **Still to do:** your playtest. Its balance is a guess: a pilot bot that never misses gets through in about
  3 minutes with no crashes and 125 damage taken (out of 100 shield plus the rings), 130 hits. Things to judge:
  the steering's feel (keys, mouse, pad), the reticle, how readable the darts are at range, SKYBOX's health
  (25 in tiles plus a 50 sun), the horizons' speed. No music of its own yet (the shooter track, then the boss).
  Phones fly it with the stick, FIRE, BLAST, JUMP (roll), SLIDE (boost) and CUT (brake).
- **☑ Longer, harder, smoother (round 88).** After "it plays wonderfully; make it longer, the boss harder, smoother,
  more enemies, better models":
  - **A new leg, THE PIPELINE** (d 4000–5400, the void and SKYBOX moved on 1400 m; about 3.8 min to the boss): a
    square tunnel under the backface, its stages painted on its walls (VERTEX, RASTER, FRAGMENT, OUTPUT). Moving
    solids: pistons out of the walls and floor, a sliding gate, raster bars sweeping the lane, crushers above and
    below by turns, a rising gate. There's always a way through (tested at every moment), and rings.
  - **Three new machines:** *strips* (a snake of eight to ten triangles winding past; all of them is a bonus,
    none if one got by), *seekers* (mines that arm, then home in; a roll swats them), *carriers* (a big ship that
    paces you 70 m ahead, lets out darts and fires fans; 16 hp). Kill chains: kills close together count up
    (CHAIN xN on the HUD), and three or more pay half again in bonus hits.
  - **SKYBOX's third phase, the net:** its sun out, it unfolds flat into its net (five faces, a cross), drawn in
    small and turning. A star hops between its faces: shoot the star (90). Every few seconds it flares white, an
    edge of light round it, and rushes you: be in a corner between its arms. Then it goes back ahead. At half the
    horizons come back and it rushes more often. Beaten, it comes apart.
  - **Smoother:** what moves is drawn where it'll be between the sim's steps (the glider, the camera, the
    machines, the shots, SKYBOX, its horizons, the moving solids), so the 120 Hz sim and the screen's rate don't
    beat; every shader is made before take-off; no allocating per frame (the drift, the lock-on, the sky blend).
  - **Models and juice:** the new machines' models; darts with a ridge and an engine flame, kites with a halo,
    spinners' blades with lit edges; engine trails off the glider and speed lines when boosting; the HUD's way
    along the top (each leg, and you on it).
  - **To judge in a playtest:** the pipeline's timing (pistons, bars, crushers), whether the net's rush reads in
    time (the white flare, 1.3 s), the net's 90 hp, the carrier's 16.

---

## A portal mission (Mission 8: the Viewport Gun and DEPTH): ☑

**Your idea**
- A puzzle level, a nod to the old portal puzzle games: thinking your way through instead of shooting. Either a
  new mission or one replacing a level.
- **The gimmick:** UltraGuy's blaster is damaged in the boss fight before it. Rivet can't fix it without a
  missing part, but he hands over a portal gun (our own design and name) to get through the area and find it.
- **The boss:** stationary. You beat it by dropping things on it through portals.

**Decided (round 85)**
- **Where:** a new Mission 8, after CLIP. MESH becomes Mission 9, the flight 10, CULL 11. A save that's already
  past MESH skips it.
- **The gimmick:** CLIP's last glitch burst corrupts the Ultra Gun's focus as it dies. Rivet can't make a new one,
  but CULL keeps spares at the Depth Works, where its lieutenants are sorted. Until then he lends you his
  prototype, the **Viewport Gun**.
- **The Viewport Gun:**
  - Fire puts up the green viewport and the blast button the magenta one: framed screens that show the other
    side. Walk into one and you come out of the other.
  - They only go on pale, gridded **screen panels**: not on dark metal, glass or anything that moves. On a wall
    a viewport is 1.2 by 2 m; on a floor or ceiling, 1.6 m square. It's nudged to fit the panel, and refused if
    it can't fit.
  - **Momentum is kept,** turned to point out of the exit (fall into a floor viewport fast and you fly out of a
    wall one). Your view turns with you.
  - **Cubes:** pick one up with the use button and put it down with it again. They go through viewports too.
  - **Plates** on the floor, held down by you or a cube, open **gates**.
  - The Edge Blade, Ray Line, boots and Clip Dash still work. Only the blaster is out.
- **The way in, five chambers:** wall to wall past glass; up to a ledge; a cube behind glass, fetched to a plate;
  a fling across a chasm (drop into a floor viewport at the bottom of a shaft); a cube dropped through a ceiling
  viewport onto a plate.
- **DEPTH,** a new lieutenant, named for the depth buffer: a tower of sorting plates in a pit in the middle of a
  round hall, with one great eye. It can't be shot. Its armoured top has one hatch.
  - **Beating it:** chutes in the walls drop cubes. Put one viewport on the floor where a cube will land (or carry
    one to it) and the other on the ceiling panels over DEPTH. A cube falling onto its open hatch is a hit. Four
    hits.
  - **Fighting back:** a sorting sweep, a plane of light across the hall that you jump. After an attack its
    hatch opens a while. After each hit, the hatch moves round to another quarter of its top, so the ceiling
    viewport has to move too. From half health it **flushes** your viewports ("Z-FIGHT").
  - At the end it breaks open, the focus drops out, and the Ultra Gun works again. No new tool; Rivet takes his
    gun back.

**Built (round 85)**
- ☑ The Viewport Gun (src/game/viewport.ts): placing, nudging and refusing; through with your speed turned and
  kept (in the air you keep a fling's speed till you land); a wall viewport near its panel's foot settles onto it
  so you can walk in; glass lets the shot through, not you.
- ☑ Cubes, plates (a plate is a flat marking, not a step a cube would snag on; the last one takes only a cube
  and stays down), gates.
- ☑ The Depth Works (src/levels/depthworks.ts): the arrival and the five chambers. The fling room changed in the
  building: steps up to a 12 m perch, a glass wall along the lip under it, and the exit on the far face of a pillar
  standing out in the chasm, shot from a glassed-in balcony beside it (from anywhere else you can't see that face).
- ☑ DEPTH (src/game/depth.ts): four hits through its hatch; rings across the floor and columns of light where you
  stand, by turns; the hatch opens after each; Z-FIGHT every other attack from half health. It's square, in a
  square hall (36 m), not round; no pit.
- ☑ Drawn (src/render/depth.ts): live views through the viewports, cubes, plates, chutes, DEPTH and its attacks.
- ☑ Story: CLIP's last line, the Hauler's table and Rivet's welcome back, the chamber hints, DEPTH's lines; MESH,
  the flight and CULL renumbered 9 to 11.
- ☑ **Round 86:** DEPTH's cinematic, the first time in (11.5 s): over your shoulder at a square seam of light in
  the empty floor; its eight plates rise out of it one by one and stack, black first, pale last; its armour slides
  in over the top; its eye opens and goes round to you; a column of light comes down just beside you (it's
  measuring you up). Three lines from it, a beat each; Rivet's plan after. A retry stacks it quickly, no cinematic.
- ☑ **Round 86:** the views through the viewports were darker than the world (drawn into a target, they missed the
  screen's tone mapping and sRGB): now they match. The Depth Works are a shade lighter, and the panels glow more.
- ☐ Play it through by hand: the fling and the drop by feel, and whether the cubes are easy to carry and aim.
- ☑ **Round 87:** a sign under the reticle for the Viewport Gun: a green and a magenta oval, filled while that
  viewport's up, brighter while what you're aiming at would take one.
- ☑ **Round 87:** its death: it shudders, its eye flickering out; its armour bursts off the top; its plates are
  thrown off one by one from the top, tumbling out across the floor, where they lie; a last crash, and the tower's
  block goes (nothing invisible left to walk into).
- ☑ **Round 87:** the Ultra Gun smokes (and now and then sparks) from CLIP's end till the Depth Works, aboard
  the Hauler too. (First person only: the third-person model doesn't show it.)
- ☐ No trophy for DEPTH: the trophies are MESH's (it tears six off the workshop's wall and becomes each), so a
  seventh means a DEPTH form for MESH too. Bigger than it looks; left for now.

---

## The Prologue's street (Downtown, THE UNFOLDING): ◐

**Round 89:** "the very first start area, heading to Rivet's, is very plain and outdated." It was bare brick
walls and a grey tiled floor.
- **☑ The city round it:** shop and flat fronts up both sides (windows, shutters, awnings, balconies), wires
  and washing over the street, the skyline past the roofs, pigeons, morning dust (the same scenery as the
  other city missions; the fronts go with the street when it's culled).
- **☑ Street furniture** (src/render/downtown.ts): lampposts with banners, hydrants, bins, a newsbox, a bench,
  planters by Rivet's door, scaffolding by the beam you slide under (SIDEWALK CLOSED), shop signs (DONUTS,
  BOOKS, ARCADE, LAUNDRY), a dumpster in the alley; a parked car by the start you can climb on; the jump's
  crates as wooden shipping crates; the centre line, a crosswalk and a traffic light at the cull line. All of
  it south of the cull line is culled with the street.
- **☑ The eaten street's edges:** both cut faces show the road's layers (asphalt, base, soil, stones, a pipe and
  a cable cut through) and under them its unfinished wireframe, ragged and fading; pixels glitch along both
  edges and some break off and fall; cables hang off, swaying.
- **☑ More street:** steam out of two manholes, a café table under a striped umbrella by DONUTS, a bus stop
  (glass, a bench, a lit FIZZ advert, the stop's sign).
- **☑ The QUIK MART's front:** two shop windows and a glass door with the shop painted behind (shelves of goods,
  a fridge's glow), OPEN in neon, a HOT DOGS poster, a scalloped awning, an ice chest, a newspaper rack, a mat.
- **☑ Morning:** a stage can set its own sun and sky light (Theme.sun, Theme.ambient); the Prologue's is low
  and gold from the east, over the roofs, so the street is half in their long shadows and the fronts catch it.
- **To judge:** whether the street's too dark in the morning shadow (the sun's height is one number).

---

## The homecoming (the end of Act 1: the Hauler picks you up): ☑

**Round 90:** "the area when Rivet comes to pick up Black Jared and UltraGuy is very plain." It was bare brick
walls, a grey floor and an empty sky where the workshop had been.
- **☑ Dusk on the street:** the city's fronts with their windows lit (a new scenery option, litWindows), wires
  and washing, the skyline, birds going home, warm dust; the sun going down red behind where the workshop
  was, the sky's light violet (Theme.sun, Theme.ambient).
- **☑ The street furnished:** its lampposts on, each with a pool of light; a parked car to climb on, shop signs
  (PIZZA, TAILOR, HARDWARE, CINEMA), hydrant, bin, newsbox, steam out of a manhole, planters at the edge.
- **☑ The cut:** where CULL cut the workshop out, the street's cut face is clean as glass, a line of light
  along it and a glow on the street, motes rising off it; on the street, what was left: half the RIVET'S
  sign, half the red tool chest, slats of the garage door, tools.
- **☑ The Hauler coming in:** the street's lamps flicker as it comes over; its jets kick up dust once it's low,
  and a ring of dust blows out from under it as it sets down. Black Jared's truck has its lights on (headlamps
  with beams and a light out ahead, tail lamps).

---

## Mission 3's beach (SURFACE TENSION's start): ◐

**Round 91:** the plainest place left on a look round the chapters: a strip of tiled sand three metres deep,
walled in like a pool, the reef's walls the same tiles as a building's.
- **☑ Natural surfaces** (Theme.surfaces): sand underfoot and rock for the walls, in the tiles' pixel art (16
  pixels a metre) but not tiles: grain, ripples, a shell; stones packed together, shaded, weed and barnacles.
  For the whole reef (the seabed is sand, the reef walls and the old sea wall are rock).
- **☑ The beach:** twice as deep; palms (wide, drooping fronds, swaying), a striped umbrella over a towel with
  a bucket and spade, crabs scuttling, boulders, driftwood, the surf washing in and out along the shoreline.
- **☑ Behind it:** a low bank of rock (the stage's edge over it is unseen, a new block flag) and past it the sand
  going on, dunes with grass, palms, boulders; and the Hauler, set down on it, its back open toward the sea.
- **To judge:** whether the rock reads too dark underwater. (The reef's coral: round 93.)

---

## FACE's shield cores, broken not collected (Mission 3): ☑

**Round 92:** the cores aren't picked up any more: you shoot them (3 hits; the Edge Blade works too) and they're
in pieces, no use to FACE. Optional: nothing needs them, but any left can be taken by the collectors, and each
taken adds to FACE's shell. Each hit flashes the core white, cracks it (lines of light), dims it and sets it
shaking; broken, it bursts in crystal with a crack of glass. HUD: CORES BROKEN n/7; Rivet's lines changed to
match (the briefing says it's your call).
- **To judge:** whether 3 hits is right (CORE.hp in src/game/sim.ts), and whether the bubble's splash should
  count (it does: it's a hit like any other).

---

## The reef (Mission 3, SURFACE TENSION): ☑

**Round 93:** the reef under the water was bare sand and tiles: the coral pillars, the high ledge and the
stepping-stones over the trench were striped platform tiles, the wreck the reef's rock.
- **☑ Looks of their own** (BlockSpec.look): coral (pink, pitted with polyps) for the pillars, the high ledge and
  the stepping-stones (coral tables now); rock for the sea wall's tower and the rubble in its breach; rusted
  hull plates (seams, rivets, rust running down) for the wreck. FACE's dome keeps its tiles.
- **☑ Life on the sea floor** (SceneryPlan.reef, src/render/reef.ts): branching coral with bright tips, fan
  coral swaying, brain coral, tube sponges, anemones (tentacles waving), starfish, urchins; schools of fish
  circling, tails beating; shafts of light down from the surface. None of it solid. Not in the trench.
- **To judge:** how busy it is (one patch of coral per 9 m² of floor), and the fish over the narrow rows.

---

## RAY's street and lobby (Mission 4, LINE OF SIGHT's start): ☑

**Round 94:** the street up to RAY's tower was one tiled floor with grey boxes for cars; the lobby the same
tiles, grey columns, grey boxes for planters.
- **☑ The street:** an asphalt road with a centre line, paving either side and along the tower's front; the
  cars are cars now (src/render/downtown.ts), solid the shape they're drawn (a bonnet to 1.1 m, the cabin to
  1.9: the boxes were 1.4 all over), parked every which way; lamps down both pavements, a hydrant, bins, a
  news box; a canopy over the lobby's doors, LUMEN TOWER lit along its front, a steel frame round the doorway.
- **☑ The lobby:** marble (floor, columns, the reception desk); stone planters with a tree and ferns in each.
- New: props can sit off their cell's centre (`shift`), and more block looks (asphalt, paving, marble).
- **To judge:** whether hiding behind a car's bonnet (now lower) still works against the street's spotter.

---

## The industrial district (Mission 2, CUTTING EDGE's race): ☑

**Round 95:** the district was one tiled grid floor all the way; its drums, pallets and market stalls grey
boxes; its freight cars grey blocks.
- **☑ The ground:** asphalt on the depot street, the alleys and the near bank; paving in the market square and
  the foundry yard; ballast in the rail yard. (The foundry floor and the barricades keep their tiles: the hazard
  yellow is what says "shoot this".)
- **☑ The drums:** steel drums on a pallet, three or four, a colour each (they wrap the same 1.2 m blocks).
- **☑ The market:** fruit stalls, striped awnings on poles, crates of fruit on the counters (the same blocks).
- **☑ The freight cars:** ribbed boxcar steel, rusty red, a stencilled band.
- The props go with their leg when CULL deletes it (they're inside its boxes).
- **To judge:** whether a stall's awning gets in the way of a jump off its counter.

---

## The rooftops (Mission 1, SPRING LOADED's chase): ☑

**Round 96:** the roofs were the tiled grid; the air conditioners grey boxes; the billboard, the girders and the
planks hazard-yellow tiles; the water tower brick.
- **☑ The roofs:** tar and gravel (the steps up the tall roof too).
- **☑ The air conditioners:** louvred units, a fan turning on top, a pipe down into the roof (same 1.2 m blocks).
- **☑ The billboard:** a FIZZ advert in a steel frame with lamps along its top (same block: slide under it).
- **☑ The girders:** red-oxide primer steel, rivets, chips. **The planks** (the ones you watch): weathered
  boards. **The water tower:** old planks, as its theme always said.
- **☑ Clutter:** vents, satellite dishes, aerials and hatches by the roofs' edges (not solid, off the way).
- **To judge:** whether the hazard yellow was helping anyone see the girders' edges (they're red now).

---

## FOG's marsh (Mission 5, DRAW DISTANCE): ☑

**Round 97:** the marsh's scenery (reed stalks, branches, the huts' fronts) stood on grid-tiled blocks: the ground,
the trees, the huts, the reed beds, the boardwalk, all tiles in the fog.
- **☑** Mud with moss and grass tufts underfoot (and under the water); bark on the dead trees, the marsh's
  edge and the old posts; planks for the huts and the boardwalks; packed stalks for the reed beds; stone for
  the grove's standing stones (rock that isn't a level's own wall rock is a stone grey now).
- **To judge:** whether the bark's too busy close up in the fog.

---

## The last town (Mission 7, NEAR PLANE's start): ☑

**Round 98:** the town had fronts on its houses but the tiled grid underfoot, and its fountain, cart and crates
were plain blocks.
- **☑** The square paved, the street cobbled; the low wall across it stone.
- **☑** A fountain (a stone basin with water in it, a column and bowl, water falling round its lip), a market
  cart (big wheels, shafts, sacks on its bed), crates stacked two high (the same blocks, unseen).
- The props are cut away by the world's edge like everything else (the collapse's clipping plane).

---

## RAY's tower inside (Mission 4: the offices, the server floor, the atrium): ☑

**Round 99:** the floors above the lobby were the grey tiles and grey concrete blocks throughout.
- **☑ The offices:** carpet tiles; the cubicles' partitions fabric on aluminium; the meeting tables wood.
- **☑ The server floor:** the racks are racks: dark units, vents, rows of lights glowing green, amber, a red one.
- **☑ The atrium:** paving; the trees' trunks bark and their canopies leaves; the benches wood; the beds clipped hedges.
- Bark's a shade lighter everywhere (it read black indoors).
- **To judge:** whether the offices are too dark now (the carpet's a deep blue-grey).

---

## RAY's tower, the top (Mission 4: the balcony, the gutted floor, RAY's roof): ☑

**Round 100:** the last three floors, the same grey tiles and blocks.
- **☑ The balcony:** carpet, like the offices.
- **☑ The gutted floor:** bare concrete (cracked, stained, rebar showing); the girders standing round its open
  sides red-primer steel; the planks over the split planks; the rubble rock; the crane outside steel.
- **☑ RAY's roof:** paving; the mezzanine, its steps and the dais marble; the pillars marble; the gantries steel;
  the planters clipped hedges. (RAY, its mirrors and its dial keep their own looks.)

---

## Mission 6's outer works (the islands before NORMAL's fortress): ☑

**Round 101:** "islands hanging in the sky" were flat tiled slabs.
- **☑ The islands:** rock, each with the rock it was torn up with hanging under it, narrowing to a point.
- **☑ The drop ship's pad:** cracked concrete, with rock under it too.
- **☑ The buoy and the gun post's footing:** rusted steel.
- Left alone on purpose: the landing pad, walkways and rooms (NORMAL's violet fortress), Mission 9 (the
  camera's own view, untextured by design), EDGE's foundry and FACE's dome (dressed already).

---

## Mission 6 reworked: gravity pads, then NORMAL (the rooms ☑, the fight ☑)

**Round 102.** Playtest: turning the rooms was the most annoying part of the game: too much motion for too
little payoff. You shot a switch, lost control while the whole room swung round its middle for over a second,
then worked out where you were; and NORMAL's fight stacked the same on top of a long chain before a hit
(break a ring's node, prime a well, lure it into reach, shoot the well). Decided: a full rework, and the
level's mechanic is **gravity pads** (your own "up" changes, by walking, not the room by switches).

**☑ The pads (src/game/turn.ts, sim.ts, render/turn.ts).**
- A gold panel on a room's face. While its face is a wall, walk into it and that wall's the floor: in 0.45 s
  (a switch's turn took 1.1), the room tipping round where you stand, not its middle. You're held still for
  it and come out facing the way you were going, on across what was the wall. Pads on the floor or ceiling
  are dim and do nothing.
- Under the hood it's the same quarter turn of the room's boxes about its middle (so doors still line up
  with the walkways), with you set down where the tip leaves you; only the drawing turns about you.
- The camera cuts away the room's faces as they swing between it and you (worked out against the room as it
  is mid-tip), like any wall.
- A light lurch for the sound and the shake (not the old long grind).
- **To judge:** whether 0.45 s is quick enough (or too quick to follow); whether the gold reads as "walk
  into me" without the HUD note.

**☑ The four rooms (src/levels/mission6.ts),** 10 m cubes, each with no way across its floor:
- **A:** a wall across the middle, too tall to jump. Up the east wall and it's a wall you walk round; down
  onto the floor's far half. (2 pads.)
- **B:** the same wall, and the east wall's north half gone. Up the east wall, onto the ceiling (the wall
  hangs down from it and you walk under), down the west wall, onto the floor. (4 pads, round the room.)
- **C:** round it end over end the other way: the south wall (the door you came in by is a hole in it), the
  ceiling (a hole in it), the north wall (the way out's a hole in it), the floor by the door. (4 pads.)
- **D:** a whole floor, but its door's in the west wall, over nothing. Walk round the north-east corner (east
  wall, north wall, floor) and the room comes round a quarter turn under you: the door's at your feet.
- The tests walk every room by its pads, checking there's floor to walk from each landing to the next pad,
  that the far door's open at the end, and that it isn't reachable without them.
- **Mission 8's echo of NORMAL** is a pad room now too (room A's puzzle), not a switch.
- Rivet's lines for the rooms rewritten.

**☑ NORMAL's fight, rebuilt** (src/game/normal.ts, src/render/normal.ts, src/render/chamber.ts; the hall in
src/levels/mission6.ts `hallBlocks`). Rings, wells, spikes and turning the hall are gone. Two phases, one loop
each:
- **On the floor.** It keeps its distance and, in turn: **points** (its head swings to point along a strip
  through you; the strip lights, chevrons creeping; a second later down is that way in the strip, and you're
  dragged along it into the wall unless you've stepped out); **fires a fan of arrows**; and every third move
  **slams** (its base glows hot and it crouches, hops, comes down; the floor ripples out: jump it). The slam
  cracks its base: its six plates fold right back and the core blazes for 2.6 s. Shoot the core and it's
  knocked off its base: it lies on its side, open to anything, for 4.5 s. Otherwise its armour turns
  everything.
- **Half beaten.** It rises up the east wall and clamps on, standing straight out of it, and the **Gravity
  Boots** fall out of it into the middle of the floor. Walk over them; walk into a striped pillar and climb
  it to the balconies round the other three walls (11 m up). Its front's armour; from above, its back splits
  open, glowing. It points its bands along your balcony now (off it, into the hall) or along the floor, and
  keeps firing. Beaten, it falls.
- **The hall** doesn't turn and has no switches or pads: a 24 m cube, balconies on three sides, six striped
  pillars up to them, edge lights (gold while it's open).
- **Its model:** a huge arrow (10.8 m, its head up by the balconies; drawn at twice its model's size, `NORMAL.scale`) on a heavy hex base; its head on a hinge (it swings to point at
  what it means, eye and tip heating violet to gold before it fires); armour down its back that splits open.
- **The cinematic:** the hall lights up edge by edge; it points at each wall in turn, and each wall's lane
  lights up; then at you.
- Rivet's lines for every step (the band, the slam, the core, too slow, half, the Boots, get above it).

The plan it was built to, from the playtest talk:
- **One short loop a phase:** something you do, then a window to hurt it (at most two steps).
- **Gravity, read clearly:** it points its arrow and a lit band of floor or wall becomes "down" for a moment;
  loose things slide along it, and you too if you're in it. Dodge by reading the arrow.
- **The Boots mid-fight:** in phase two it tears the floor away or goes up a wall; you get the Gravity Boots
  (dropped by it, or from Rivet) and climb the striped walls to its exposed back. The reward, learned by
  using it.
- **Its model:** still the arrow, bigger, with clear tells: the head swings to aim, the base glows before a
  slam, its plates open on the weak spot; the hex base the piece you knock out from under it.
- **Its hall:** pads, not switches (or none: the fight's about its gravity, not yours).
- The room-turning code stays (SKYBOX's flight uses it).

---

## The Depth Works, polished and moved (round 103) ☑

Playtest: "it plays fun, but it's short." Longer, with more puzzle mechanics, before RAY in the story; the holes
in the floor between rooms; carried boxes catching on the floor; no firing animation; and a carried box should
look held by the gun.

- ☑ **Before RAY:** Mission 4 now (src/levels/index.ts, the Hauler's table in src/main.ts). FACE's last flash
  cooks the Ultra Gun's focus (MISSION3.won; the arm smokes from FACE's end till the Works). RAY to CLIP are
  5 to 8. A save already past RAY skips it (it's on the missions list). Solvable with the first three tools only.
- ☑ **The floor holes:** each doorway's metre had no floor. `across()` lays one.
- ☑ **Carried boxes catching:** looking down put the hold point under the floor, so the cube dragged over the
  panels' lips. The hold point stays 0.3 m clear of your feet, and the carried cube moves up or down first, then
  across, lifting over anything low in the way (src/game/viewport.ts `stepCube`).
- ☑ **New mechanics:** sorting belts (`Block.belt`: carry you and cubes), scrub fields (`Level.fields`: wipe your
  viewports, send a cube home), gates that open only while every plate naming them is down.
- ☑ **Three new chambers:** 6 belt (catch the cube off the belt's end), 7 scrub (back round the field through two
  viewports), 8 the line (two plates, a ledge and a shelf). DEPTH's hall moved back to suit. Radio lines for each.
- ☑ **Firing:** the arm kicks and flashes the viewport's colour (he does too, in third person); a bolt and a
  spiral from the muzzle to the panel, a ring opening there (grey, no ring, if it fizzles) (src/render/depth.ts).
- ☑ **The hold:** a carried cube is wrapped in the gun's yellow: a pulsing shell, an outline, sparks running over
  it, a wavering beam back to the muzzle; it turns a little in the grip.
- ☑ **Assets:** new looks (lab panels, diamond plate, hazard stripes) and src/render/works.ts: light strips,
  pipes, striped door frames with the chamber's number and lamps (red while the gate's shut), bezels round the
  screen panels, framed glass, ribbed belts with running chevrons, the fields' red curtain.

---

## Mission 8's run to the edge and CLIP's island (NEAR PLANE past the town) (round 104) ☑

Past the town it was yellow-green checker slabs floating in the void.
- ☑ **The scraps of the world:** the old road on out of town, torn off in pieces, each with the rock it came
  away with hanging under it: a plank bridge over the ravine (its pillar rock), a paved pad, cobbled causeway
  slabs, the cliff's top in rock, boulders for stepping stones, a ruined building's concrete floors either side
  of the hanging crossing, a car park's last corner (paving, asphalt), rusted gun posts, a steel girder bridge,
  a paved landing.
- ☑ **CLIP's island:** paving on its tiles, broken stone walls, a shard of rock under each tile (it goes when
  the tile does).
- ☑ **Bug:** dressed surfaces (looks) were never cut by the edge of the world: the town's paving and cobbles
  hung on after everything round them was gone. Look materials now take the collapse's clipping plane.

---

## DEPTH's hall: its ceiling, dressed (round 105) ☑

Playtest: "make large roof tiles for the spots above DEPTH's vulnerable areas... this prevents a player from
having to teleport up or guess where the weak spots will be. It also keeps the player on the ground... from
above on top of DEPTH there's no danger at all."
- ☑ **Four panels, not a ceiling of them:** the ceiling's steel but for one panel over each quarter of DEPTH's
  top (`CEILING_TILES`), a little smaller than the quarter, so a viewport anywhere in one drops a cube on that
  quarter. The one over the next hatch glows gold round its edge, bright while the hatch is open.
- ☑ **Off its top:** land on DEPTH (out of a ceiling viewport) and it shrugs you off, back down to the floor,
  with a hit (`DEPTH.shrug`). Rivet: stay down, send the cubes up.
- ☑ **The hall dressed** (src/render/works.ts): steel ribs up the walls, gantries of sorting crates over your
  head, DEPTH's bands of grey along the walls, a lit sorting pad round its footing, SORTING over the door.
- ☑ **The broken Ultra Gun smokes in third person too** (from FACE's end till the Works): puffs and the odd spark
  off his muzzle.

---

## The Hauler's beach and the range; NORMAL's walkways (round 106) ☑

From playtests: the range was "crammed together", its clock easy to miss, the beach plain; and Mission 7 (NORMAL's
fortress) felt "short and limited" between its gravity-pad rooms.

- ☑ The beach twice as wide (62 m), the hold in the middle: dunes and a rock nook closed by CLIP's wall to the west;
  open sand and the board down the middle; a tidal inlet (anchors over it, a striped ceiling to hang across) and the
  climbing wall to the east; Black Jared's truck beside the hold. Sand and rock textures, palms, umbrellas, boulders,
  crabs, driftwood, surf; past the banks the sand goes on (dunes, grass, palms) and the sea runs out to the horizon.
- ☑ The range: twelve targets (four armoured, where you have to go); the board, a count of three, then GO; a big clock
  top middle with the targets broken and the time to beat; bronze 80 s, silver 60 s, gold 45 s, each paying bolts the
  first time; the board shows them, and your best and its medal. Best times start again (a new save key).
- ☑ Rivet's Viewport Gun on the Hauler's bench, after the Works (on a sorting cube, its rings glowing).
- ☑ NORMAL's walkways: each 40 m and more, each its own, with gravity bands (src/game/drift.ts, drawn by
  src/render/drifts.ts): the sideways span, the lift and the high span, the stepping cubes and a Ray Line gap, the
  court. Rivet's lines for each; checkpoints along them.
- ☐ Playtest the medal times (are 45/60/80 s right?) and the bands' timing.

---

## Three new kinds of stage: Rivet's walker, an impossible stage, a rail yard (round 107) ☑

Asked for: mech piloting, an impossible-geometry stage, and skating and grinding, each a new mission in the story,
first as a playable proof of concept, then polished. In story order: the rail yard and SPLINE after RAY; Rivet's walker
and SCALE after NORMAL (rotate, then scale); VANTAGE's impossible stage after CLIP. Built in the order walker,
VANTAGE, SPLINE.

- ☑ Mission order in one place (src/story/order.ts): the briefings' "MISSION n:" and the mission titles are worked
  out from MISSIONS, and the table offers the first mission not done in story order (a save already past where a new
  one goes is offered it first). The trophy wall's lines are worked out from what's done.
- ☑ Rivet's walker (src/game/walker.ts): a level flag (`walker`). You're 4.2 m tall, slow to start and stop, a
  1.5 m hop, no kit of your own; its armour takes 65% of every hit; fire is its guns (the Ultra Gun's bolts), the
  blast button its cannon (1.1 s reload), the blade button a stomp (smashes machines round its feet, hurts a boss in
  reach, chips barricades). Drawn by src/render/walker.ts: backward-kneed legs that walk, hop and stomp, the orange
  pod with UltraGuy in it, gun pods, the cannon and its lamp; in first person, the cockpit's frame and its dash lights.
  The third-person camera sits further back and over its roof.
- ☑ OUT OF PROPORTION (src/levels/walker.ts), reworked (playtest: the robots should be the giants): SCALE's town,
  shrunk ground and all to a model railway, sat in the hole it was scooped from (rock walls round it). Drawn as
  instances (src/game/minicity.ts, src/render/minicity.ts): suburbs of little houses and trees, cars, a train and a
  station, downtown shops and office blocks, glass skyscrapers, a church, a fountain, a bandstand. Anything no taller
  than 1.5 m over her feet the walker walks straight through (it flattens to rubble, with a crunch); office blocks
  (to her chest) take a stomp or the guns; a row of skyscrapers taller than her runs wall to wall across the town
  (bring one down). CULL's machines are their usual size: giants here too. SCALE's fight in the town square.
- ☑ SCALE (src/game/scale.ts, src/render/scale.ts): a scale gizmo. Big, it's armoured all over; it slams (a ring of
  shock rolls out: hop it) and lobs cubes that grow as they fly. Its three handles (red X, green Y, blue Z) are what
  to shoot: break one and it shrinks, open (shots, the cannon, the stomp); it dashes at you, then grows back with one
  fewer. No handles left, it stays small till it breaks. Its cinematic: it grows itself up out of the plaza.
- ☑ Story: the briefing, Rivet's lines along the way, SCALE's lines, coming home, its trophy (a red handle).
- ☐ The walker in the Hauler's hold before the mission; more for the walker to smash; a playtest of SCALE's numbers.
- ☑ POINT OF VIEW (src/levels/vantage.ts): VANTAGE's world, pale stone in a pastel sky. Vantage bridges
  (src/game/vantage.ts, drawn by src/render/vantage.ts): a bridge's pieces hang scattered through the sky, each on the
  line of sight from an eye painted on the floor; stand on the eye, look along, and they slide back along your line of
  sight into place (keeping the shape you see) and are solid. The long hall: walk out of a stretch and you're at its
  start (it's drawn eleven stretches long, the same every 20 m); walk it backwards and a door opens in its wall. A
  stair to a platform high in the sky, the same way. Then VANTAGE's court.
- ☑ VANTAGE (src/game/penrose.ts, src/render/penrose.ts): an impossible triangle, three bars along x, y and z, that
  only meet seen along its diagonal. It hangs over its court, turning; its eye on the floor is where you stand to see
  it whole (and then shots go in; anywhere else they go through the gap). Hurt enough, it turns away; it fires from its
  corners and strikes its own eye; half beaten, faster. Its cinematic: it builds itself, turning.
- ☑ Grinding (src/game/grind.ts): come down on a rail (feet within 0.75 m of it, falling or level) and you lock onto
  it, whichever way you were going, at least 11 m/s; downhill speeds you up (to 24), uphill slows you (to 6); jump to
  come off it, keeping the speed; off its end you fly (and keep your speed through the air). Sparks off your boots;
  a GRIND note for a long one. Rails drawn by src/render/rails.ts.
- ☑ CONTINUITY (src/levels/railyard.ts), Mission 6 (after RAY, before FOG): an old freight yard at sundown, the ground
  between its platforms culled away. A handrail out over the first gap; tracks down the freight lines; a cable down
  into the cut that snaps off at a pole, and another climbing out the far side (fly off one, catch the other); a rail
  up onto the coal stage's gantry and a long one down off it into SPLINE's yard (or a walkway round).
- ☑ SPLINE (src/game/spline.ts, src/render/spline.ts): a serpent of a curve, its head a control point with its two
  handles out. Shots glance off. It flies a loop over its yard, low at one end and high round the middle, and the
  loop stays behind it as a rail with three gold control nodes on it (a white ring at the low end: get on here).
  Grind through a node and it breaks: a piece of SPLINE. The rail goes after 15 s (11 half beaten; it flickers
  first), and it lays another. Between, it circles and fires fans of three, and every third volley dives at you.

---

## The rail yard polished: a grinding stance, a boost, swings, twice the yard (round 108) ☑

- ☑ Grinding stance (src/render/animator.ts, src/render/hero.ts): side on to the rail, his cannon shoulder leading,
  knees bent and feet apart, leaning in, his free arm out, his head turned to look the way he's going. Eased in and
  out; the rigged model and the simple one both.
- ☑ Boost (src/game/grind.ts): the slide button on a rail kneels him lower for 0.9 s of hard push, up to 32 m/s
  (past the usual 24); it wears off slowly. A whoosh and a burst of sparks.
- ☑ Playtest: some of SPLINE's rails threw you off the map. Two of its loops ended in the boxcars in its yard, and
  one at the open gap in its wall, into the void. Now: each loop's end kicks up 3.2 m (you fly off upward); the
  yard is walled in 13 m high with a door that shuts and locks behind you (that wakes SPLINE); its props are crates
  in the corners, out of every loop's way; coming off a rail inside anything lifts you out. Tested: every loop,
  both ways, boosting or not, keeps you on its floor.
- ☑ Swinging on the Ray Line (src/game/sim.ts `swingLine`, `SWING` in src/game/line.ts): in the rail yard the
  anchors swing you on a rope instead of pulling you in (it reels in to 9 m); hold forward to swing harder, jump to
  let go with a kick (and your double jump back), or swing straight onto a rail.
- ☑ CONTINUITY twice as long (src/levels/railyard.ts): rails along the boxcars' roofs; past the gantry, a swing
  out over the drop onto a water tower's tank; an overflow pipe down into a switch yard (main line, turnouts, a
  hump, bumpers, a signal box with a gun); a girder bridge with its deck gone, its top chords rails broken in the
  middle (fly off, swing on the hook over the gap, catch the far half; boost it and you clear it); an apron; then
  the roundhouse. New lines from Rivet for the swing, the switch yard and the bridge; six checkpoints.

## Rivet's walker, kitted out for SCALE (round 109) ☑

- ☑ Playtest: no way to beat SCALE. Rivet talked about stomping, but you couldn't get up to it, and on a pad the
  stomp did nothing at all (RB only stomped if you owned the Edge Blade, and the walker leaves your kit behind).
- ☑ Boosters (src/game/walker.ts `stepBoost`): hold jump in the air and they lift it, up to 8 m/s, about 22 m on a
  full tank (over SCALE's top handle at 17). A tap is still a hop. The fuel fills back up only on the ground. Unseen
  walls over the town's rim keep it in the hole.
- ☑ BOOST gauge: amber, on the right of the reticle opposite LIFE (src/hud.ts `setFuel`); red when there's not
  enough fuel left for a dash.
- ☑ Dash (the slide button, `tryDash`): 21 m/s along the stick for 0.3 s, holding its height in the air; costs a
  quarter of the tank.
- ☑ Shoulder rockets (the blade button, pad R1): a salvo of four, one from each pod in turn; they home on what's
  nearest the crosshair (handles included) and burst (2.5 each, 3 m across); 3.6 s reload. Rocket pods drawn on
  both shoulders, their tubes lit when loaded.
- ☑ Twin cannons: fire shoots both arms' guns together (one bolt's heat for the pair).
- ☑ The stomp moves to the Ray Line's button (pad L1). In the air it's a dive, straight down: land on a handle and
  it takes 8; on SCALE's cube while it's small, a big hit; on its cube while it's big, you bounce off (toward its
  top handle). Dive to the ground and the stomp's wider and twice as hard.
- ☑ SCALE's armour to match: 64 hp (was 36), handles 15 (were 9).
- ☑ The model: boosters roar under it when boosting, back thrusters flare on a dash, legs straight down in a dive.
  Rivet's briefing and fight lines explain the new kit.

## POINT OF VIEW, longer; VANTAGE's beam melts the floor (round 110) ☑

- ☑ Watched stones (src/game/vantage.ts `GazeSpec`, `lookedAt`): stepping stones off the high platform's far
  side, there only while you're looking at them (a moment's grace when you look away). Eyes on your feet all the
  way to an island. Drawn pale blue; a faint outline where one isn't.
- ☑ The climb: an eye on the island lines up a stair (in bits all over the sky) up to a tower.
- ☑ Shy stones: off the tower, the other way round: there only while you're NOT looking at them. Cross looking
  at the sky, or walk them backwards. Drawn rose.
- ☑ The halves: from an eye on the second island, half a bridge lines up; on its last slab, another eye lines up
  the rest, and on into VANTAGE's court (moved on to the end of all this, at the tower's height).
- ☑ Three new checkpoints (island, tower, second island), enemies and pickups along the way, Rivet's lines for
  each stretch.
- ☑ Magma (src/game/penrose.ts `MagmaPool`): where VANTAGE's beam falls the stone melts into a pool 3.4 m
  across for 8 s (11 s half beaten). Stand in it and it burns (7) and throws you up out of it; its eye can drift
  into one. Drawn as glowing magma with a crust rim and shimmer, darkening as it cools.
- ☑ Half beaten, its beam falls on you as well as on its eye (so the court fills with magma faster).

## CULL's ambush, the fall, and Pip (round 111) ☑

- ☑ After SKYBOX (src/flight/ambush.ts `AMBUSH`): MISSION COMPLETE, Rivet's lines, four and a half seconds of
  quiet... then CULL, ahead of you in the open, and eighteen of his machines all round you. CULL's bar comes up
  full and stays full.
- ☑ CULL can't be hurt: a bolt or a blast that would reach him and he's gone (a white flash, an empty frame),
  back somewhere else a moment later. He blinks by himself every 2 to 3.5 s anyway, and fires fans of five.
- ☑ His army: every one you shoot is replaced within half a second, from behind you or ahead. They fire three
  times as often as usual and lead you all the way, so weaving doesn't save you.
- ☑ It can't be won: shield gone, the glider goes down for good (no respawn). Survive the army, and 17 s in his
  viewfinder closes round the glider (SELECTED) and cuts it out of the sky anyway. Tests hold this for a pilot
  who rolls, boosts and never stops shooting, and for an invulnerable one.
- ☑ The fall (src/render/fall.ts): a white flash, the glider's bits tumbling away, Pip's bubble flung off the
  other way, UltraGuy limp and dark, turning over and over. Rivet calls and nobody answers. Scraps of unfinished
  world rush up past, fewer and fewer, then only dust in the dark, and the camera pulls back till he's tiny.
- ☑ Pip: a teal light a long way off, coming closer; it finds him, holds on, Rivet locks onto its beacon, and a
  column of light takes them both.
- ☑ Home (src/main.ts `startRepair`): out of the black on the Hauler's floor by Rivet's bench, still dark. Rivet
  talks, then works (sparks, REBOOTING 1%, 23%, 71%, 100%), the suit's colours come back, ONLINE, and he's up.
  Rivet's lines send you to the table for CULL. The sortie's done; the next mission is CULL's.

## SCALE: a RECKONING of rockets, their cooldown, and no hiding from it (round 112) ☑

- ☑ In the walker the slots bottom right are the walker's own (src/game/abilities.ts): its twin cannons, the
  big gun, the ROCKET PODS (on R1 / the blade key: the sweep and seconds of the reload, out while a salvo's
  still going) and the STOMP (L1 / the line key). The suit's own tools don't show while you're in it.
- ☑ The salvo (src/game/walker.ts `WALKER.rockets`): ten rockets, not four, out of the pods one after another
  in half a second; reload 5 s. Unlocked, they're thrown off the aim point a little each, so a salvo carpets the
  ground. Each blast reaches 6.5 m, not 3.
- ☑ Each blast: a fireball, a smoke cloud and a dust ring, a flash, a heavier explosion, screen shake by how
  close it is. The pad rumbles with every rocket off the pods (a light kick) and every blast (a heavy thump,
  softer the further off it is).
- ☑ SCALE thickened to match (src/game/scale.ts): handles 20 (from 15), hp 72 (from 64). A whole salvo on one
  handle nearly takes it off.
- ☑ SCALE's ring (src/levels/walker.ts `RING`): once it's awake, unseen walls go up just inside the houses round
  the square (the game's arena seal), and the ring is SCALE's arena too. Tests hold that the walker can't walk,
  boost or dash out of any side, and that wherever it can stand, SCALE (big or small) can reach it. Go down and
  the ring comes down with you.

## The Ultra Blast's fireball; SCALE knocked flying (round 113) ☑

- ☑ The UltraGlider's Ultra Blast (src/flight/flight.ts `GLIDER.blast`): a bigger bolt (a star twice the size in
  a pulsing halo, and it goes off on anything it brushes within 2.2 m), a burst 15 m across (from 9) that does 8
  (from 6), so it takes out a whole group.
- ☑ Its fireball (`Fireball`): the burst hangs there 2.2 s, 11 m across and shrinking. Anything that flies into
  it after burns (once each, the blast's full damage), and enemy shots in it are gone. Drawn as a white-hot core
  in an orange glow, guttering out.
- ☑ CULL's army refills two at a time when a blast clears a hole in it (the ambush still can't be won).
- ☑ SCALE knocked flying (src/game/scale.ts `puntScale`): come down on it small (the walker's dive onto it, or
  the heavier stomp when the dive lands beside it) and it's knocked away from you (about 8 m), any dash it was on
  ends, and it waits 1.6 s before the next. It can't hurt you by touch while it's flying back. Big, a dive on a
  handle doesn't move it.

## Suits at Rivet's bench; the bench says what it means (round 114) ☑

- ☑ Twelve suits for UltraGuy (src/game/skins.ts), on a SUITS shelf under the upgrades at Rivet's bench: CLASSIC
  (free), MIDNIGHT, ARCTIC, ROSE GOLD, HAZARD, CAMO, CRIMSON, BUBBLEGUM, MISSING TEXTURE, WIREFRAME, CHROME and
  SOLID GOLD (30 to 120 bolts). Each has a swatch and a line of Rivet's. Bought once, then WEAR any you own; the
  save keeps them (`skins`, `skin`). Only the look.
- ☑ Drawn by src/render/skins.ts `paintSuit`: the armour and trim colours, a pattern over the armour (stripes,
  checks, camo, dots, bands, a wire grid: a tiling canvas), a metal finish (capped: full metal comes out black
  without reflections) and a glowing trim. The model came with no texture coordinates, so the armour gets
  box-projected ones on load (`boxUVs`). The suit shows with the Ultra Gun in hand, in third person and on the
  first-person arm; another weapon paints him its colours, as before.
- ☑ The bench's upgrade lines give the real numbers: the Ultra Blast back in 2 s, not 3; the double jump about
  2 m, not 1.35; the shell refilling 1.5 s after a hit, not 3, twice as fast; the Ray Line 36 m, not 24 ("half
  as far again" read as half as far); Pip's magnet 5 m. tests/skins.test.ts holds each line to its number.
- ☑ The Edge Blade's how-to said right mouse (that's the Ultra Blast): it's R, a mouse side button or pad RB.
  The Ray Line's mentions the rail yard's swings.
- ☑ The bench scrolls (upgrades, then suits) without a sideways scrollbar.
- ☑ With a controller, the bench scrolls to follow the d-pad (src/menu.ts `reveal`: any scrolling box keeps the
  focused row in sight, the first control shows the top, the last the bottom). After a buy the pad stays on that
  row: FITTED and WEARING still take focus, and pressing them does nothing.

## UltraGuy without the jitter (round 115) ☑

- ☑ The clips started a frame late: every clip in hero.glb has its first key at 1/30 s, not 0, so each time a
  loop came round he was in his rest pose for a frame (a pop at every stride: his shins and forearms jumped up
  to 40 cm and back; a hitch each time the idle looped). src/render/animator.ts `startAtFirstKey` moves each
  clip's keys back to 0 on load (each track gets its own copy of the times: the loader shares one array between
  tracks). tests/heroRig.test.ts runs and idles the real model and holds every frame smooth.
- ☑ Drawn between steps: the sim steps 120 times a second and a frame took two steps one time, three the next,
  so drawn just where the last step left him he ran in lurches (5.8 then 8.8 m/s a frame) and the camera on him
  with it. src/main.ts draws him (and places the camera) in between his last two steps by the part of a step
  left over, then puts him back where the sim has him: a steady 7.0 m/s. Not across a teleport, and not while
  the game's held.
- ☑ The Clip Dash trim no longer shakes at rest (src/render/kit.ts): all through a dash it still glitches loose;
  at rest it only flickers magenta, a blink every few seconds.

## SCALE's town, made for a rampage: the beam and CULL's drop-ships (round 116) ☑

- ☑ A longer stage: the outskirts, 70 m more before the suburbs (src/levels/walker.ts `OUTSKIRTS`). You drop
  onto the motorway into town, jammed nose to tail with the cars everybody left (walk through the lot); a farm
  to the west (ploughed fields, red barns, an orchard), a retail park to the east (big-box stores, a full car
  park, a water tower with a gun post on top), a petrol station where it meets the suburbs. A checkpoint where
  the old start was. Rivet has lines for the jam and the suburbs.
- ☑ More machines: 32, from 13 (eleven in the outskirts; more hoppers, drones, a bomber, a rammer and a warden
  down the rest). More health: 16 pickups, from 6, four of them round SCALE's square for the fight.
- ☑ The walker's guns never overheat (src/game/sim.ts `handleFire`): hold fire as long as you like.
- ☑ The shoulder cannon's shell: 2.6 times the Ultra Blast's size and faster (`WALKER.shell`), and where it
  hits it bursts, an electric explosion (`shellBurst`): everything within 7 m takes 3.5 (machines, SCALE, its
  handles), every breakable thing within reach takes a chip (a patch of cars goes at once; a house too), and
  lightning arcs into the nearest eight things it caught. Drawn as a crackling ball, then a dome of lightning
  swelling to the burst's reach, sparks, arcs (src/render/arcs.ts), a zap and a rumble.
- ☑ COLLATERAL: what the town you smash was worth, in dollars, keeps a running tally on the HUD
  (`MINI_VALUE` in src/game/minicity.ts: a car $28K, a house $420K, a skyscraper $85M). Rivet says something at
  $1M, $10M, $50M, $250M and $1B, and reads out the final bill when SCALE's beaten ("I'm sending it to CULL").
  A restart clears it.
- ☑ The walker's beam (the use button: E, pad Y; the prompt reads GRAB, then THROW). Point at a car or a tree
  within 34 m (it's outlined) and the beam tears it up off the town and pulls it in, to hold off the right
  shoulder; press again and she throws it at what's under the crosshair (lofted to land there). Where it lands:
  a fireball, 4.5 to everything within 6 m (and 4 more to what it hits square), the town round it smashed, and
  the car on the bill. src/game/sim.ts `updateBeam`, `smash`; drawn in src/render/walkerToys.ts. Rivet's line
  the first time.
- ☑ CULL's drop-ships (src/game/dropship.ts; three in src/levels/walker.ts: the retail park, the railway, before
  the towers). Walk into a place and one comes in over the rim, black with white trim and red eyes, stops
  15 m up and beams down a wave of five or six machines in a red column, one every 0.75 s, shooting orbs at you
  while it does; then it goes back the way it came. Shoot it down first (40: the guns alone take about four
  seconds, a shell or a car far less; rockets lock on): it bursts into flame, tumbles down onto the town and
  crashes (8 to the machines there, what it lands on smashed), and the rest of its wave never comes. 6 bolts.
  Dying brings them back, as the town's machines come back. Rivet has a line for each, and for the first down.
- Not built, ideas for later: ride the toy train; a high score for COLLATERAL kept on the save; throw a
  machine.

## RV-01: Rivet's walker, rebuilt (round 117) ☑

- ☑ The hull (src/render/walker.ts): a chamfered wedge (extruded side profiles, bevelled), nose sloping up to a
  real glass canopy with UltraGuy in the seat, a teal visor slit and headlamps, cheek armour with running lights,
  Rivet's orange now a worn plate texture (panel lines, rivets, scuffs to bare metal), hazard stripes, RV-01
  stencilled on its thighs and its back.
- ☑ Its guns: a six-barrel rotary cannon on each arm under an angled pauldron. The barrels spin up while fire's
  held (and wind down after), kick with every pair, flash at the mouth, and glow orange-hot through a long burst.
  The railgun along its spine: two rails, four coils that fill teal as it reloads (pulsing when it's ready), and
  it slams back with a teal flash when it fires. A missile pod on each shoulder, six tubes lit amber when
  loaded, that jolts as each missile goes. The shots now leave from the barrel tips (src/game/sim.ts `muzzle`,
  `railMuzzle`, the rockets' launch point).
- ☑ Its back (what you see most of): an engine pack with a reactor core pulsing teal in a ring (faster and
  brighter the harder it works), cooling fins, a hazard band, tail lights, glowing nozzles, exhaust stacks, an
  aerial with a blinking beacon.
- ☑ Its legs: gunmetal with orange armour on the thighs, a knee cap, a calf guard, a hazard plate down each
  shin, teal rams across the knees that telescope as they bend, three clawed toes and a spur.
- ☑ How it moves: the legs come round after the hull (turning on the spot, it steps round), it sways side to
  side as it walks, and breathes standing still.
- ☑ First person: the rotary cannons' tips in the bottom corners of the cockpit, spinning as you fire.

## SCALE's town, coming down (round 118) ☑

- ☑ Nothing just vanishes any more (src/render/minicity.ts `collapse`, src/game/minicity.ts `miniFall`). The small
  things (houses, shops, cars, trees, silos, billboards) are squashed flat, bulging as they go. The big blocks
  (offices, flats, factories, the church, the station) shudder, then sink into the ground leaning, faster and
  faster, in a billow of dust round their feet with bits coming off their tops; you feel them go. Towers and
  cranes topple: a shudder, then over, away from you, about their far edge. They land with a crash and a line of
  dust their whole length, then sink into it. Dust is soft clouds facing the camera, and rubble is lumps that
  bounce and lie there. All of it is instanced, so it costs two draws.
- ☑ What a tower lands on comes down too (src/game/sim.ts `updateFalls`, `TOPPLE`): every building along its
  length, and any of CULL's machines under it. One tower takes the next, and that takes the next: DOMINO ×n.
  Things fall away from you, so aim your demolition.
- ☑ New buildings: flats (balconies, a lift housing), factories (a saw-tooth roof and a striped chimney), fuel
  tanks, grain silos, tower cranes (a jib, a counter-jib and a hook) and billboards (RIVET'S SCRAP: WE BUY
  ANYTHING). They make a new corner east of the suburbs (src/levels/walker.ts `WORKS`): the works (two factories
  and a tank farm) and a building site (flats going up, two cranes, a gun post on the tallest flats). There are
  silos on the farm, billboards along the motorway, fuel at the petrol station, and flats among the offices
  downtown.
- ☑ Fuel tanks go up (`FUEL`): a fireball, black smoke and a ring of flame. They hurt the machines and buildings
  near them, and one sets off the next, so the tank farm goes off tank after tank and takes the factories with
  it.
- ☑ RAMPAGE: everything you bring down within a couple of seconds of the last counts up on the HUD beside the
  COLLATERAL. When it ends at eight or more, the bill for it comes up.
- ☑ The drop-ships' machines are seen: they were beamed down, real and shooting, but never drawn (main.ts never
  built their models). Fixed.
- ☑ More machines: 49 now (they were 32), and five drop-ships (they were three), the new ones by the works and
  downtown. There are three more health pickups.
- ☑ Rivet on the first topple (TIMBER), on a domino of three or more, on the first fuel tank, on a rampage of
  twenty, on reaching the works and the building site, and on drop-ships four and five.

## SCALE's town, with hills (round 119) ☑

- ☑ Longer: a new first stretch, 64 m of it (src/levels/walker.ts `HILL`). SCALE scooped the hill up with the
  town. The road climbs its south face by a stair of terraces to the old village on top (cottages, a church, a
  brewery), and goes down its far side onto the motorway. Round its foot are two lanes, each with its own way
  north: allotments, greenhouses and a silo on the west; a lorry park with trailers, a depot and a tank farm on
  the east. Stairs up both flanks join the lanes to the top. There are nine more machines, a drop-ship over the
  hilltop, three pickups, and Rivet on the view from the top.
- ☑ Not one road any more. The motorway runs on an embankment (`BANK`), 2 m up over the farm and the retail park,
  with stairs down to each side and down into the suburbs. Stay up with the jam, or drop down a side; it's a
  cliff back up, so boost if you change your mind. Each lane at the hill's foot leads to its own side. There's a
  checkpoint on the bank, and Rivet explains the choice.
- ☑ Ups and downs further in: the west suburbs stand on a terrace a step up, and the railway runs on a bank.
- ☑ SCALE's square isn't flat. There are stands round three sides, two tiers high; a churchyard up three steps
  with the church on top; two stepped monuments (2.7 m) to boost off and dive from; a dais for the bandstand;
  a low garden round the fountain; and a broad low step across the far side. SCALE's shockwaves roll along the
  ground, so on the stands they pass under you, though not on the low steps out on the square. Rivet says so
  when the first one comes. SCALE's own ground in the middle stays flat.
- ☑ Every rise is either a step the walker just walks up (half a metre, or one at most: its step is 1.05 m) or a
  cliff you boost up. The town stands on whatever ground is under it (`groundAt`), and so do the machines, the
  pickups and the drop-ships' drops. Rubble and the flattened remains land on that ground, not under it, and a
  falling tower or a fuel tank hits at its own height.

## SCALE's town, uphill all the way (round 120) ☑

- ☑ The town climbs to SCALE. After the hill, each district stands a tier above the last (src/levels/walker.ts
  `TIER`): the outskirts at the bottom (0), the suburbs at 2 m, downtown at 4, the towers at 6, and SCALE's square
  at the top, at 8.5. The square's stands, churchyard and monuments rise from there, so the top of the churchyard
  is 11.5 m up.
- ☑ The motorway's embankment runs level straight onto the suburbs' tier, with no stair down. From the farm and
  the retail park the tier's edge is a 2 m wall, with a stair up on each side.
- ☑ Each climb is a flight of steps across the whole town, half a metre a step: over the railway (its bed is level
  with the first step) into downtown, then up a street left clear between the office blocks to the towers, then
  the grand stair behind the towers to the square. The main street never goes downhill from the bank to the
  square (there's a test for it).
- ☑ The hole is deeper (its rock rim is now 14 m, up from 9), so the square still sits well down inside it. SCALE
  fights on its own floor (`SCALE_HOME.y`), so its shockwaves roll along the raised square, and the stands still
  lift you over them.
- ☑ Nothing in the town hangs off a tier's edge: anything placed across one is left out. All the landmarks are
  still there (a test checks). The checkpoints, triggers, drop-ship landings, machines and pickups all sit on
  their own tier.
- ☑ Rivet points out the climb at the railway, the hilltop square behind the towers, and the steps up to it.

## Hits that feel like hits, and OVERDRIVE (round 121) ☑

- ☑ Hitmarkers (src/feel.ts): a white X round the crosshair on a hit, a gold one on a CRIT, and a bigger red
  one on a kill. Each has its own sound: the hit, a bright ding for a CRIT, a thump and a ding for a kill.
- ☑ CRITs (src/game/overdrive.ts `CRIT`): a shot on a machine's top (its eye, its head) or in its back (the
  unfinished backface CULL's things are made with) does double. It's the game's theme as a weak spot. CRITs
  spark gold.
- ☑ Damage numbers (OPTIONS > DAMAGE NUMBERS, on by default): they pop off what you hit and float up. Hits on
  the same thing in quick succession add up into one number, and CRITs show in gold with a "!". They show the
  sim's damage times ten, so a bolt is a 5.
- ☑ Kills have weight: a freeze-frame of a few hundredths of a second (longer for a CRIT or a blast's kill,
  shorter in the walker), a kick of the camera, and a rumble. It doesn't freeze again for a moment, so a
  rampage doesn't stutter.
- ☑ Rumble (OPTIONS > VIBRATION, pads only): every bolt ticks in the hands (more as the blaster heats up), and
  hits, CRITs, kills, boss hits, OVERDRIVE, a lock-on and its end each have their own.
- ☑ OVERDRIVE, UltraGuy's ultimate (Z, pad D-pad up; rebindable). A dial bottom
  left fills as you deal damage (and a little as you take it). Full, it pulses and says so, and Rivet explains
  it the first time. On, for 6 seconds:
  - The blaster locks on to the machine nearest the crosshair that it can see (within about 50 degrees). That
    includes a boss, its pods and lanterns, the shield cores and the drop-ships.
  - Every shot goes to that target, homing in even when you aim elsewhere, until it's destroyed, and then it
    locks on to the next. It lets go of a target that's been out of sight for most of a second.
  - No heat at all and a faster rate of fire. Bolts hit three times as hard (1.6 times on a boss) and fly
    red-hot.
  - A red rim round the screen, a spinning LOCKED reticle on the target, and a roar, a kick and a big rumble to
    start. Going down ends it.

## No phone controls (round 122) ☑

- ☑ The touch controls are gone: the on-screen stick, the buttons, touch look speed, the fullscreen and
  landscape request. A first-person action game can't fairly be promised on thumbs and glass.
- ☑ On a phone or tablet (a finger and no mouse), the title screen says so plainly: PHONES AND TABLETS AREN'T
  SUPPORTED, use a keyboard and mouse or a game pad. Connect a pad and the notice goes, and the game plays
  with it.
- ☑ Fixed on the way: the pad's own options (CONTROLLER LOOK SPEED, AIM ASSIST, VIBRATION) were only ever
  shown on touch screens. They now show whenever a pad is plugged in.

## A sharper look (round 123) ☑

From the ideas list's "models and visuals" (not boss intros: the cinematics already do that).
- ☑ **The first-person cannon**, the model you look at all the time: heat fins round the barrel (dark steel to
  orange to red-hot), a heat gauge of five lights along the top (cyan, orange, red; all blinking red when it
  overheats), a window onto the core in the weapon's light colour that flares with each shot, two rings and a
  slide the barrel snaps back on, and two vent flaps.
- ☑ **Recoil** on springs: each shot knocks it back, up, a little sideways and round, and it wobbles back past
  rest and settles. A blast or a charged shot kicks much harder; OVERDRIVE rattles it lighter and faster.
- ☑ **Sway**: it trails a moment behind the view as you turn and leans as you strafe.
- ☑ **Venting** (the blaster has no reload; this is its reload): overheated, it drops and rolls over, the flaps
  lift and steam pours out; it comes back when it's cool.
- ☑ **Inspect**: T (pad D-pad down) turns it up to look it over, round to the other side and down its length;
  he does it on his own after standing still a while. Firing cancels it.
- ☑ **OVERDRIVE** on the cannon: the core, fins and gauge red-hot, and a tremble.
- ☑ Third person: his cannon glows with the heat (and OVERDRIVE) the same way, and steams when it vents.
- ☑ **Bloom** on whatever's brighter than white: shots, muzzle flashes, glowing vents, the core window, the
  rims below. The frame is drawn into an HDR target for it (src/render/post.ts).
- ☑ **Outlines**: a thin dark line where shapes end, from the depth buffer (the second difference of 1/z: zero
  across any flat surface, big at a silhouette or a crease), fading out with distance so the far city doesn't
  fizz. The cannon goes on after, so the world's depth is what's outlined.
- ☑ **Speed lines**: streaks rushing out past the edges at a slide, a dash, a lunge, a long fall, the walker's
  boost and the glider's boost; never near the middle.
- ☑ **Machine roles, at a glance**: a rim of colour round each machine's shell, by what it does. Red: it
  shoots (drone, sentry, bomber). Orange: it comes at you (hopper, rammer, burrower, splitter). Cyan: it's
  shielded (warden). Yellow: it blows up (mine). Violet: it calls the others or carries things off (spotter,
  collector).
- ☑ OPTIONS: BLOOM, OUTLINES and SPEED LINES, each on by default, each switchable.

## Mission 1, longer, and in the city (round 124) ☑

Playtest: the levels are too short; start with VERTEX's. And it felt like "a giant wide open area with some
floating assets inside of it".
- ☑ **Why it felt open:** the run is a strip of roofs 22 m wide, and the skyline started past the stage's
  edges, a quarter of it skipped at random, with the ends open. So the street 20 m down read as one flat
  floor out to the horizon, and the roofs as slabs floating over it.
- ☑ **The city, close round it** (SceneryPlan.city, src/render/scenery.ts `buildCity`): across an alley (6 m
  past the stage, about 10 m from the roofs) a row of blocks with roofs about level with the run, from a
  couple of storeys under to a storey or two over, each with a parapet and stone band, air conditioners, a
  stair hut, and often a water tank up on legs. Behind them taller blocks, behind those towers up to 60 m,
  and both ends closed off by blocks across a street and towers past them. Not solid: the alley's wide
  enough that a jump off the side can't land on a roof that isn't there.
- ☑ **Longer: three new sections** (ten in all, about 225 m; single jumps and slides only):
  - the roof garden (after roof 2): hedges a jump high in rows, a maze with ways round, two hoppers and two
    drones among them;
  - the skybridge (after roof 3): roof 3's building to the tall one's, a walkway between steel rails on
    columns down to the street, two drones and a hopper, and a span gone in the middle to jump;
  - the sign roof (before the planks to the tower): two old rooftop signs, QUIK MART (Black Jared's) and FIZZ,
    neon still lit, on rusty lattice legs too tall to hop: a slalom through the legs, cover from two hoppers
    and a drone.
- ☑ VERTEX waits on each new section too (ten marks), each section deletes the one before it, a checkpoint
  on each, radio lines for each.
- ☑ The skybridge stands on steel columns like the girders (SceneryPlan.girders takes a list now).

## Mission 2, longer, and closed in (round 125) ☑

Playtest: "now do the same for EDGE's level": longer, and the open feel gone.
- ☑ **Why it felt open:** at street level the warehouse walls (9 m) close it in, but over them the skyline
  stood well back with gaps, so the sky showed through between towers all the way along.
- ☑ **The close city** (SceneryPlan.city, now with `lift`): Mission 1's city round the district, its roofs
  lifted over the warehouse walls, and kept out of the canal. Stacks still smoke among it.
- ☑ **Three new stretches** (eight legs of the sweep, about 260 m; the double jump as before, no blade):
  - the scrapyard (after the rail yard, leg st6/bar7): scrap heaps (a double jump), burrowers in the
    gravel, a wall of containers with a barricade; round by the far end past mines, or over off a drum;
  - the sheds (after the alleys, leg st7): rammers, mines and splitters on the ground between corrugated
    sheds, or up a drum and crates onto the roofs (single jumps) and along them over the gaps, one long;
  - the gasworks (after the canal, leg st8/bar8): two gas holders in their guide frames, pipes to hop, a
    wall with a barricaded gate, or the pump house's gap at the east end.
- ☑ Each with a checkpoint and radio lines (scrap, sheds, gas). The bot's run through the whole way still
  gets to the foundry in a fifth to a third of the clock.

## Mission 3, longer, and closed in (round 126) ☑

Playtest: "now do the same for mission 3": longer, and the open feel gone.
- ☑ **Why it felt open:** from above the waterline the reef was a long stone box out in a flat sea: its
  walls a straight, even edge, nothing past them but water to the horizon.
- ☑ **A rocky coast** (SceneryPlan.coast, src/render/coast.ts): crags along both walls and across the far
  end, ragged and higher than the walls (none reaching in past a wall's thickness); islands out past them,
  green on top, palms on the low ones, sea stacks between; tall headlands far out on three sides; and the
  beach a cove, the crags going down both sides of it.
- ☑ **Three new stretches** (about 245 m instead of 162; seven checkpoints instead of four; still seven cores):
  - the sunken harbour (after the shallows): a basin deeper than one jump, sea mines over it level with a
    pier (a gap in it to jump, a jog round a sunken patrol boat, a big pickup in its open stern), or the east
    quay, with two gun posts on it;
  - the vents (after the current): a chasm with spikes, vents in it that carry you up while they're on and
    let you sink when they're off (a wave runs across them), rock ledges to rest on, drones and a hopper;
  - the drowned village (out of the tunnel, before the trench): roofless cottages (walls more than a jump,
    lofts in them with pickups), the square, hoppers, a splitter, a burrower, a drone, and a gun up the
    church tower out of the water.
- ☑ **Vents** (Current.pulse, currentOn): a current that pushes up lifts you like a lift band; one with a
  pulse is only on part of the time. Their chimneys glow at the bottom, and their bubbles rush up only while
  they're on.
- ☑ **A hole fixed:** the reef floor and the quays now go down to the pits' bottoms, so nobody walks under
  them from a vent or the basin and falls out of the world.

## Mission 4, longer, and closed in (round 127) ☑

Playtest: "now do the same for mission 4": longer, and the open feel gone.
- ☑ **Why it felt open:** from up the tower, a thin skyline well below you and a lot of sky; from outside,
  the city a little square of blocks floating over nothing.
- ☑ **The close city** (SceneryPlan.city, lifted 20 m, and a street under it all): blocks across the
  alleys, taller ones behind, towers over the top of RAY's, the ends closed off, and the ground under them
  everywhere.
- ☑ **Three new floors** (ten instead of seven, a checkpoint on each; RAY's roof at 54 m; the lobby's stairs
  moved to the north-west for them):
  - the trading floor (1, over the lobby): the lifts' core in the north half, rows of desks south of it, two
    spotters hung from the ceiling (one off the core over the desks, one down the east side);
  - the ledge (7, over the gutted floor): the ceiling's down inside, so out of a smashed window and round the
    outside of the tower on its ledge (two gaps, the window cleaner's cradle hung low in a third), past
    spotters on the roofs next door, and in at a smashed window on the north side;
  - the plant room (8): chillers, the fan's housing, pipes to hop, a spotter over the floor with mines in it,
    or up the steps onto the catwalk past a gun.
- ☑ **CULL** deletes further behind you: the balcony takes the bottom three floors, the gutted floor two
  more, the ledge the balcony (you see it go from out there), the plant room the gutted floor.
- ☑ **Things on platforms stand on them** (the catwalk's gun and pickup; Mission 3's loft pickups): a
  thing stands on its cell's first block, so the platform goes first.

## Mission 5, longer, and closed in (round 128) ☑

Playtest: "now do the same for mission 5": longer, and the open feel gone.
- ☑ **Why it felt open:** in the fog you couldn't see it, but past the bark walls there was nothing: flat
  fog over their straight top edge, and from outside, a box of marsh floating over a dark void.
- ☑ **More marsh round it** (SceneryPlan.bog, src/render/bog.ts): marsh water out to the horizon, dead
  trees crowding the walls (taller than them, leaning, so their tops aren't an edge), and out past them
  hummocks with reeds and a dead tree on some, and a dead forest thinning into the fog.
- ☑ **Three new stretches** (about 220 m instead of 136, seven checkpoints instead of four):
  - the sluice (after the dead trees): a channel across the marsh, its current running hard west into the
    mill race with mines in it; wade it and get carried, or go through the pump house over it (a roof, a
    grating over the channel, a step up at each door), past a rammer inside and a gun on its roof;
  - the peat diggings (after the village): flooded channels zig-zag between banks of cut peat, burrowers,
    rammers and a hopper down them, or a double jump up and along the bank tops, past a gun up there;
  - the ghost boardwalk (after the reed maze): out over deep water, its planks only there while you look at
    them (CULL's watched ground, in fog), solid at its ends and in the middle; look away on one and you're
    swimming with the mines.
- ☑ **A hole fixed, and a way out of the deep water:** everything solid in the marsh stopped 2 m down and
  the deep water's floor was 7 m down, so off its floor you walked under the shallows (or out under a
  wall) and fell out of the world: that was the only way out, since a double jump off that floor peaked
  just under the shore. Now everything goes down to the bed, and the deep water is 5 m deep: a double jump
  off its floor gets you up onto the shore. Falling in costs time and the mines, not a life.

## Mission 6, longer, and closed in (round 129) ☑

Playtest: "now do the same for mission 6": longer, and the open feel gone.
- ☑ **Why it felt open:** a thin chain of walkways and rooms over a sea of cloud that went on for ever,
  nothing either side of it, nothing over it; the rooms hung on nothing.
- ☑ **NORMAL's fortress round it** (SceneryPlan.fortress, src/render/fortress.ts): towers out of the cloud
  down both sides (a near row a street's width off, taller ones behind, a third row far out) and across both
  ends, gold bands and lit windows; beams over the way through; each room hung on chains from a beam.
- ☑ **Three new stretches** (about 400 m from the drop ship to NORMAL instead of 300, eleven checkpoints
  instead of eight; everything north of each moved on):
  - the long jump (out of A): the walkway breaks off over two gaps too wide for a double jump, a ledge
    between with a gun post; a band across each gap throws you over while it's lit;
  - the gallery (out of C): a covered walkway with windows down both sides, gun towers outside shooting
    in, crates to get behind, a hole in the floor with a band over it that shoves you back, a rammer;
  - the stack (out of D): two pulsing lifts (lit, up; dark, you sink till they come on), a platform on top
    of each, a band across the top one and a gun post, then down to the court.
- ☑ **The lines** on leaving rooms A, C and D are about the new stretches now; the old ones (the span, the
  cubes, the court) come where those start.

## Mission 7, longer, and closed in (round 130) ☑

Playtest: "now do the same for mission 7": longer, and the open feel gone.
- ☑ **Why it felt open:** past the town, a road of scraps across an empty violet void, a few rocks
  drifting in it, nothing else in any direction.
- ☑ **The world coming apart round it** (SceneryPlan.edge, src/render/worldedge.ts): both sides, all the
  way, scraps of the world torn off and hanging tilted (grass, earth, the rock under them; houses, trees,
  lamp posts, fences on them), bigger ones further out; and past them the world not drawn yet: houses and
  hills in violet wireframe on a wireframe ground far below.
- ☑ **Three new stretches** (about 490 m from the square to the island instead of 390, nine checkpoints
  instead of six; everything past each moved on, the edge's end and the island with it):
  - the clock tower (after the upper deck): its striped face up on the Gravity Boots, over its belfry, down
    its lower roof (a gun on it) to a ledge;
  - the pylons (after the hanging crossing): an old power line's pylons over nothing, each gap too wide to
    jump, an anchor over each pylon and the pad past them: the Ray Line, pylon to pylon, drones off both
    sides;
  - the tunnel (after the car park): through a scrap of hill torn off with the road, dark, a wreck across
    half of it, a lorry jack-knifed across all of it to slide under, a burrower and a rammer. CLIP's third
    wall goes up as you come out of it.
- ☑ **A file nearly lost:** the new backdrop was first written over src/render/edge.ts (EDGE's model); put
  back from git, and the backdrop is worldedge.ts.

## Mission 8, longer, and closed in (round 131) ☑

Playtest: "now do the same for mission 8": longer, and the open feel gone.
- ☑ **Why it felt open:** a grey path across an empty void, grey chunks adrift in it, a dark floor of nothing.
- ☑ **The back of the world round it** (SceneryPlan.backface, src/render/backface.ts), like the back of a
  stage set: both sides, ranks of flats seen from behind (plain grey boards, their frames, every edge
  showing), taller further out, each propped on a brace down to a weight on a grey ledge, the back of the
  world's floor; across both ends a last rank; overhead, the world's underside, its grid showing, and the
  upside-down copies of places hung from it on rods.
- ☑ **The water reads as water:** on the backface's grey floors the usual faint water read as dry floor;
  there (untextured levels) it's darker and thicker. FACE's flooded hall shows now too.
- ☑ **Three new stretches** (about 280 m from the crack to the workshop instead of 170, nine checkpoints
  instead of five; everything past each moved on):
  - FOG's echo (after EDGE's barricades): a grey marsh, reeds in its shallows, dead trees; wade in, then
    posts over the deep water in the middle, a jump apart (fall in: a double jump off its floor gets you back
    up onto the shallows), mines out of the murk, a bomber over;
  - the hanging places (out of NORMAL's room): the upside-down copies hang low over two drops too wide to
    jump, an island between; their roofs are striped: hand over hand under them on the Gravity Boots, drones
    off both sides;
  - the unravelling (off CLIP's deck, once its machines are cleared): CLIP's edge comes on behind you again,
    cutting the back of the world away, over five scraps of it to the last glitch wall. Caught, you're back
    at the deck's end, as in Mission 7.

## Mission 9, longer, and closed in (round 132) ☑

Playtest: "now do the same for mission 9": longer, and the open feel gone.
- ☑ **Why it felt open:** a way through the dark, chunks of everything adrift in it, nothing round it.
- ☑ **The camera's view round it, from the inside** (SceneryPlan.view, src/render/viewframe.ts): frames
  round the way every 14 m, each wider than the last (the view widening away from the eye), four lines
  from the eye behind you out through all their corners, and between the frames, down both sides and over
  the top, the depth buffer's slices, three layers deep, dark panels with their edges lit; the far plane
  across the end, past CULL's hall. The broken field's inside it too.
- ☑ **Three new stretches** (about 255 m to CULL's hall instead of 140, six checkpoints instead of three;
  everything past each moved on, the hall with it: VOID.nearZ):
  - the blind spot (off the hang's ledge): shy stones over the void, there only while you aren't looking
    at them; turn round, look back the way you came, and walk backwards across (src/render/vantage.ts
    draws them now on any level with gazes, not only ones with vantages);
  - the occluders: a walkway between four gun posts, pillars on it to hide behind (each hides you from at
    least one gun), a hopper and a splitter on it;
  - the mip chain (after the lens): seven platforms over the void, each smaller to the middle one, then
    each bigger again, to a landing at the hall's door; drones off both sides, a bomber over.
- ☑ **A bug the move turned up:** CULL's zaps leave you a safe tile within reach when they're picked, but a
  cull straight after could take the last of them. Culls now keep one too while a zap's marked.

## The rail yard (SPLINE), longer, and closed in (round 133) ☑

Playtest: "now do the same for mission 10" (the rail yard, the one asked for: the table's Mission 10 is the
flight, already lengthened in round 88): longer, and the open feel gone.
- ☑ **Why it felt open:** platforms adrift over an orange haze, nothing under the gaps but the street a long
  way down, nothing overhead.
- ☑ **The viaduct, culled, round it** (SceneryPlan.viaduct, src/render/viaduct.ts): the yard's up on a
  viaduct over the town. Both sides, its other lines: a deck on brick arches down to the street, rails, a
  parapet, wagons left standing, masts and wires, here and there a span culled out with stubs left; goods
  sheds past them. Under the way, its own line's piers and arches, some still bridged, some broken off.
  Over it, signal gantries across the whole width, signals lit red or green. It keeps out past the level's
  widest blocks (none beside the roundhouse, its walls close it in). Debris gone.
- ☑ **Three new stretches** (about 590 m from the start to SPLINE's door instead of 380, ten checkpoints
  instead of six; everything past each moved on: WIRES_LEN, CRANES_LEN, TOWER_LEN, sh()):
  - the wires (out of the cut): the substation, then no deck at all, only the overhead line on its masts.
    Up the stay onto the west wire; both wires are snapped, in different places, too far apart to jump, so
    hop across to the east one before yours ends, and back to the west one past its snap; its dropper takes
    you down onto the coal stage. (3 m apart: a hop at a crawl just makes it.)
  - the cranes (past the water tower): the overflow pipe across to a deck of stacked containers, then a
    gantry crane over the drop with two hooks under its boom. Ray Line the first, swing, let go onto a
    stack under its middle (a gun on it), then the second, into the switch yard.
  - the coaling tower (past the bridge; its end's 10 m longer, as you come off the chords fast): a rail
    off the bridge's end, round the tower twice, up (uphill: boost; about 7 s boosting, 17 at a crawl),
    and straight down the coal chute off the top onto the apron at SPLINE's door. One rail, so going fast
    over the top doesn't throw you off it. A gun on the bunker, drones round it.
- ☑ **Also fixed:** the mesas stand on a ring round the stage's middle; on a stage this long some stood
  across the way itself. Any that would now go out to the side instead (no change where none did).
- **Still to do:** your playtest. Things to judge: the wire hops (sideways in the air off a rail), the
  crawl up the spiral without boosting, the stack's size between the crane's hooks.

## The Depth Works (DEPTH), longer (round 134) ☑

Playtest: "now do the same for DEPTH's depthworks": longer, and the open feel gone.
- ☑ **No open feel to fix here:** unlike the others it's indoors all the way, every chamber walled and roofed;
  the only void is outside the building, where you never are. So no new backdrop: the round's the chambers.
- ☑ **Three new chambers** (9 to 11, between the line and DEPTH's hall: about 320 m from the start to the
  hall's door instead of 220, eleven chambers instead of eight, twelve checkpoints instead of nine; the hall
  moved on, the numbers over the doors with it):
  - 9, the well: a ledge, a pit 8 m down, the way on up in the wall over a shelf at the far end, 5 m above the
    ledge. A panel on the pit's floor below the lip, a pedestal at the shelf's foot with a panel for a top.
    You come out as fast as you go in: jump off the ledge into the pit's, and you come up out of the
    pedestal as high as you fell, over the shelf's edge. Steps up the east wall if you fall in without.
  - 10, the hold: two plates on one gate, one cube. The cube's goes by the gate; the other's up on a balcony,
    in line with the gate, for you. On it, the gate's open, and through it there's a floor panel just inside
    the next room: a viewport on that, one on the wall by the balcony, and step through (off the plate, the
    gate shuts).
  - 11, the fall: a chasm too wide to jump, the far floor 5 m down. A floor panel by the lip, a ceiling panel
    right over it: fall through one, out of the other, again and again, to full speed; then, still falling,
    put one on the wall behind you, high up, and next time down you fly out of it, across. (Out of the
    wall from just walking in, you drop short.)
- **Still to do:** your playtest. Things to judge: hitting the pit's viewport off the ledge, and whether the
  fall's wall shot (turning round while you drop) is readable without Rivet's hint.

## SCALE's town (the walker), longer, and closed in (round 135) ☑

Playtest: "now do the same for SCALE's walker": longer, and the open pit gone.
- ☑ **Closed in:** the hole was a tray of town adrift in a haze, mesas round it. Now it's set in the world it
  was scooped out of, full size, flat out to the horizon at the rim (src/render/countryside.ts): fields and
  hedgerows, oaks and poplars with their crowns well over the rim, cows by the edge; the roads that ran into
  town cut off at both ends, cars left at the edge (one with its nose over), houses along them twice her
  height; two lines of pylons striding over the hole, wires sagging across it; the next village's church
  past the square, its spire over everything. Where the land was cut, a lip of turf over the rock, a band of
  soil, roots hanging out of it. No mesas.
- ☑ **Three new stretches** before the hill (the hole 166 m longer at its south end, nothing that was there
  moved: about 430 m from the start to SCALE's square instead of 270, eight checkpoints instead of five,
  seven drop-ships instead of six, their lines moved along one):
  - The quarry: you're set down at the bottom, 18 m down. Benches up its far face, 6 m each, a cliff to
    boost up one at a time (the fuel back each time you land); or the haul road's steps up the east side,
    walked. Dump trucks, a crane, a gun post on the ledge looking down.
  - The reservoir: the street goes over on a causeway, and the swing bridge in the middle is open (swung
    round alongside on its pier), 12 m of water. Run and boost over; or fall in, wade the bed (floaty), and
    jump out the far side. Rammers down the causeway, a gun post on the valve tower, an island.
  - The football ground: stands down both sides (three tiers, a metre each: walk up them) and across both
    ends, the street through a gap; a new stand going up, so cranes at the pitch's four corners (they topple),
    guns up in the stands, and CULL's first drop-ship over the pitch.
- **Still to do:** your playtest. Things to judge: whether the quarry's a good first minute (it's the boost
  tutorial now), and whether the countryside's fields read at a glance from down in the hole.

## VANTAGE's stage, longer, and closed in (round 136) ☑

Playtest: "now do the same for the VANTAGE tower": longer, and the open sky gone.
- ☑ **Closed in:** it was pale stone in an empty pastel sky, a few chunks adrift, nothing below. Now it's the
  rest of VANTAGE's world round about, all of it the wrong way up from where you are (src/render/escher.ts): a
  sea of cloud far below (the drop's into something, still a long way down); towers standing up out of it,
  stairs winding round them and stopping in mid-air; the same towers hung upside down from nothing over them;
  arches on slabs, the right way up, on their sides, on their heads; flights of stairs going up walls and along
  ceilings that aren't there. All of it keeps 20 m off the way through, and out of every eye's line of sight
  (a bridge's pieces hang a long way out along it, and they mustn't be hidden).
- ☑ **Three new stretches** between the second island and the halves (the halves and the court moved on past
  them: about 150 m more to the court, eleven checkpoints instead of seven):
  - The painted door (a new trick: a vantage that opens instead of bridging, `VantageSpec.opens`): the
    island runs on into a gallery, a wall across its end ten metres high, no door. Bits of a door frame hang
    about in front of it. From the eye off to one side they line up into a frame on the wall, and the wall
    inside it is gone.
  - The crossing: both kinds of stone, one after the other. Blue (eyes on your feet), a resting stone, pink
    off its other side (eyes on the sky), another resting stone, blue again. Drones out over the void.
  - The endless colonnade: east, over nothing, the last island in plain sight off its side. It goes on for
    ever like the hall (and the same a stretch on); walk it backwards and a gate opens in its side.
- **Still to do:** your playtest. Things to judge: whether the painted door's eye is easy to find (it's off
  to the side, on purpose), and whether the colonnade's loop reads as the hall's trick again.

## CULL, more epic: its hollows and its final form, FULL VIEW (round 137) ☑

Playtest: "what can we do to make the cull final boss battle even more epic? maybe add another phase? add some
minions that spawn? CULL transforms into something else as like a final form". Two rounds; this is round one.
- ☑ **Its hollows** (from half health, src/game/enemies.ts `hollow`): machines CULL deleted, back as violet
  wireframes of themselves (a hopper's shape, doubled lines, a heart that beats). They float over the void and
  only move while you aren't looking at them: in your view they stop dead and burn bright; out of it they come
  straight at you. CULL calls one up every 7 s, no more than two about. So keeping your eyes off CULL for Pip
  now has a price: turn to watch them, and CULL's in front of you.
- ☑ **It doesn't fall.** Beaten, CULL rises (a cinematic, about 10 s, src/game/cullFull.ts `FULL.rise`): it
  glitches red, climbs over the middle of the ring, pulls in its lieutenants' cores (VOLT, TIDE, VERTEX, FACE,
  FOG, MESH, CLIP, NORMAL, in their colours, flying in from all round; its health bar fills back up as they
  come), unfolds to three and a half times its size, and its eye opens. Its bar reads CULL, FULL VIEW.
- ☑ **FULL VIEW** (its final form): the camera, colossal, 15 m over the middle, always there now. The rules
  turn over: it's the one looking.
  - Its view comes down on the floor as a frame, a viewfinder, turning slowly as it hunts you round the ring.
    In it and seen from the lens, its capture fills (about a second); full, it's got you (8 damage) and it
    looks away across the ring a moment.
  - Its frame's four edges are lines of light from the corners up to the lens: rails. Jump on one and it
    carries you up (they only go one way) into the lens: a third of its health. On its edge it can't see you
    (and its frame holds still). Hit, it's dazed: its edges go out for a few seconds, and you come down on the
    middle tile.
  - Shots glance off its lens. It fires down at you from it, and keeps calling up hollows (three at most).
  - Three rides and it falls: the ending as before. (Round 138 changed that: two rides, then the stare.)
  - Die against it, and you come back straight to FULL VIEW (after CULL's short intro), not the whole fight.
- ☑ Lines: CULL's for the hollows, the rise (a line to a beat), its final form; Rivet's and Pip's pointing you
  at its edges.
- **Round two (next, if you want it):** its lieutenants' echoes (in FULL VIEW, now and then it plays back one
  of them, a glitching copy of VOLT or EDGE or another doing their signature move for a few seconds); and the
  finish: once it's down to its last, not a ride but a stare: hold your gaze on its lens while it tries to look
  away, the whole screen whiting out as it's seen, all of it.
- **Still to do:** your playtest. Things to judge: whether the hollows are too much on top of Pip's net
  (they're two at most, 7 s apart), whether the frame's hunt speed (3.4 m/s, 4.6 from half) is fair on the
  ring, and whether the edges are easy enough to catch (jump across one near its foot).

## CULL, FULL VIEW: its lieutenants' echoes, and the stare (round 138) ☑

Playtest: "Start round two" (round 137's plan).
- ☑ **Its lieutenants' echoes** (src/game/cullFull.ts `ECHO`): every 12 s or so (9 from half health), FULL VIEW
  plays one of them back: a ghost of VOLT, EDGE or VERTEX (their own models, in glitching light of their
  colour) over the ring on the far side of the middle, doing their signature move, in turn:
  - VOLT: three rounds of lightning marks, one on you and two round it; a bolt comes down on each a second
    later. Jumping doesn't help: keep moving.
  - EDGE: its blade, out from the middle across the whole ring, sweeps it once round from behind you. Jump it.
  - VERTEX: it marks where you are and slams down there; its shockwave rolls out over the ring, knee high.
    Get clear, then jump the wave.
  - 6 damage each, once a pass (VOLT once a round). Not while it's dazed; none in the stare.
- ☑ **The finish: a stare** (`STARE`). Two rides now, and it's down to its last third: its edges go out for
  good, and it tries to look away, turning its lens from you and jinking about over the ring (somewhere new
  every couple of seconds). Keep your eyes on its lens, 6 s of it all told; look away and it slips back (half
  as fast). Its health goes as you see it, the screen whitening; seen, all of it, it's beaten. It still fires
  down at you, and its hollows still come (while you're staring at it, they're behind you).
- ☑ Lines: CULL's PLAYBACK for each echo and Rivet's warning for each; the stare's ("DO NOT LOOK AT ME").
- **Still to do:** your playtest. Things to judge: whether an echo and the frame hunting you at the same time
  is too much (the frame keeps hunting during an echo for now), whether 6 s is the right stare (and whether
  the jinks can be followed on a pad), and whether the white-out hides too much.

## Performance, round one: a frame-rate cap, machines past the fog, spawns (round 139) ☑

Playtest: "can you do a code base review to see if there are any performance enhancements we can make? also, i
think running at 100fps sometimes is what helps cause the nausea i experience. is there any benefit in capping it
at 50 or something like that?" A review (measured in the browser), then "Start that round" on its first three.
- ☑ **A frame-rate cap, 60 by default** (OPTIONS: FRAME RATE CAP, 60 / 30 / OFF; src/settings.ts `frameDue`).
  The game steps 120 times a second and only your own position is smoothed between steps. At 60 that's two
  steps a frame, every frame; at 100 it's 1, 1, 1, 1, 2, so the machines, bosses and moving platforms move
  in uneven jumps while your view glides, a mismatch that can bring on motion sickness. 60, not 50: 50 fits
  neither a 120 Hz screen (frames held 2 or 3 refreshes) nor the 120 steps. The cap draws on a refresh once
  three quarters of a frame's interval have gone by, so a 120 Hz screen draws every second refresh however
  they jitter.
- ☑ **Machines past the fog aren't drawn** (src/render/effects.ts `EnemyMeshes.sync`): out there they were
  only fog-coloured shapes, but they cost the same. The walker's town, from its start: 3,450 draw calls a
  frame down to 1,977, and the CPU time to draw a frame from 10.6 ms down to 7.7.
- ☑ **A spawn builds only the new machine's model** (`EnemyMeshes.build`): it used to rebuild every machine's
  model (in the walker's town, 76 of them: 5–8 ms of building, plus uploading them all to the GPU again) on
  every drop-ship, hollow or splitter, and never freed the old ones. Now the others are kept, and a machine
  gone from the list has its model taken out and freed. `sync` picks up a new list (a respawn) by itself.
- **Next, from the review (not done yet):**
  - Machine and character models are dozens of meshes each (40–90), each its own draw call: merging each
    model's parts that don't move, by material, when it's built would cut draw calls several-fold (the
    biggest gain left; a bigger job).
  - All 18 music tracks are decoded into memory at the start, about 415 MB: decode only the stage's, or
    stream them.
  - GPU: the canvas's own 4x anti-aliasing is wasted when bloom or outlines are on (they draw into their own
    anti-aliased targets); 14–19 point lights are worked out for every pixel, about 12 of them switched off.
  - About 17 textures aren't freed per trip through the stages.
- **Still to do:** your playtest: whether the 60 cap helps with the nausea.

## Ultraguy v3: a humanoid hero (round 140) ☑

Playtest: "he seems too polygonal, i'm hoping to get a bit more realism out of some model refinements. take our
beautiful, simple shaped hero and truly make him transcendent... make him the MAIN character", then, with two
reference pictures: "less bulbous and chibi and more defined/humanoid... obviously keeping the visor, blaster".
- ☑ **A new model** (`art/blender/make_v3.py`, `npm run blender:v3`): about seven heads tall instead of three.
  - **Head:** a helmet shaped like a skull with a jaw, on a ribbed mechanical neck. It has the wrap-round mint
    visor narrowing to its ends, a brow over it, cheek lines, a vented chin, a stripe over the top, a nape
    guard, and the ear pods with glowing cores and the antenna.
  - **Body:** one continuous dark under-suit (Blender's skin modifier, subdivided), skinned with smooth weights,
    so his knees, elbows and waist bend instead of being boxes on sticks.
  - **Armour over it:** smooth lofted plates (cross-sections, not boxes). A V-shaped chest with glowing lines
    down to the diamond core, a ribbed waist, a belt with the core's diamond on the buckle, a pelvis guard,
    sleek two-layer pauldrons, bicep, thigh and hamstring plates, round joint discs at the elbows, knees and
    ankles, shin guards with a ridge, boots with toe caps and soles.
  - **Hands and back:** a gloved left fist with fingers; a slim backpack with vents and two glowing thrusters.
  - **The cannon:** a cuff, a tapered barrel, cooling fins, glowing coils, a sight rail on top when he aims,
    a muzzle brake with vents, a glowing bore.
  - **Animations:** v2's clips, with the hip drops scaled for his longer legs.
- ☑ **The game follows his shape:** `THIRD_ARM` (shots leave his shoulder, now 1.40 m up and 0.22 m out) and
  `RIG_MARKS` (where the tools' armour goes). The model test allows him 40k triangles; he's about 35k.
- ☑ **A soft studio light for him to reflect** (`HeroRig.setEnvironment`: a RoomEnvironment through PMREM,
  his materials only, at 0.35): his paint and metal catch light in any stage; without it, in shade, he read
  bronze.
- **Still to do:** your playtest; the tools' armour (the forged pieces) on the new body, which hasn't been
  looked at in game yet.

## The walker's stomp: a shockwave you can see (round 141) ☑

Task: make it clear Rivet's walker's stomp (the smash-down, the Ray Line's button) landed.
- ☑ **The stomp event says how far it reaches** (`src/game/sim.ts`, `stompAt`): `{ type: 'stomp', at, radius,
  heavy }`, `radius` the stomp's own hit reach (6.5 m; 1.35 times that down out of a dive, `heavy`).
- ☑ **A shockwave ring** (`src/render/walker.ts`, `StompWaves`, `WalkerModel.shockwave`): a band of amber light
  across the ground and a low wall of it fading upward, running out from its feet to exactly the hit radius
  (fast at first, easing in) and fading out over half a second. Drawn in the world, so it shows in first person
  too; three can run at once. Out of a dive the wall is taller and brighter, and the camera shakes harder.
- ☑ **Test** (`tests/walker.test.ts`): every stomp emits one `stomp` event at its feet with the stomp's radius;
  out of a dive, a heavy one, further.
- **Still to do:** your playtest: whether amber reads well on every ground in SCALE's town.

## Ultraguy v3: a fighting stance (round 142) ☑

Playtest: "maybe it's UG's posture because he's standing straight up. he should appear to be more battle ready,
maybe slightly hunched and bent at the knees. like Wolverine, but a robot. right now he's just a crash test dummy."
- ☑ **His clips play round a stance now** (`v2_clips.py`'s `stance`, set in `make_v3.py`), not round standing
  to attention.
  - **Standing:** hips sunk 6 cm and tipped forward, knees bent, shoulders hunched over, head up watching ahead,
    feet set apart, the free fist up in a guard, the cannon arm cocked out at his side. The feet stay flat:
    thigh, shin and hips' lean add up to about nothing.
  - **Running:** a forward lean into it, knees a little more bent, the free arm pumping bent at the elbow.
  - **In the air:** hunched a touch, the fist kept up.
  - **Untouched:** the slide, the fall when beaten and the layered moves (the kick, the flinch, the charge).
- ☑ The kit test's idle fist is "in his guard, below his chest" now, not "at his side".
- **Still to do:** your playtest of how it feels in motion.

## VANGUARD, his kit refitted, and the sword made disciplined (round 143) ☑

Playtest: "go ahead and build vanguard and wire him into the game. do not remove the assets for the others in
case i change my mind." Then the kit: the blade in his open left hand, a hilt that powers on; FACE's panels on
his chestplate and back; FOG's visor gone, from the kit and the story; the double jump flashing his boots green
for VERTEX, the Clip Dash left as it is; the Ray Line on top of his left wrist; upright, with a small idle; the
grind "a casual, slight bend at the knees", not "a scooby doo cartoon"; and the sword: "two diagonal swipes (top
right to bottom left, then top left to bottom right) and then one high effort overhead swipe downward that
results in the laser blast that shoots out, a vertical slice", with "more of a blur/afterimage effect".
- ☑ **VANGUARD is the game's Ultraguy** (`art/blender/concepts/vanguard.py -- --game` →
  `art/blender/ultraguy-vanguard.blend` → `public/models/hero.glb`; `npm run blender:vanguard`). Upright, arms
  a little out from his sides, knees soft; the idle breathes. The five concepts, their .blend files and the
  gallery are all kept in `art/blender/concepts/`. `THIRD_ARM` follows his wider shoulders (0.29 m out).
- ☑ **Clipping, checked** (`art/blender/check_clipping.py`): every clip sampled at 8 frames, every armour piece
  against every other on a different bone (ray-cast parity, closed meshes): none deeper than 2.5 cm. It took
  the shoulders 4 cm wider, the tassets hung from the thighs, the thigh plates shortened, the cuirass's top
  corners slimmed and the double jump's tuck loosened.
- ☑ **The kit** (`src/render/kit.ts`):
  - **Edge Blade:** a hilt in his left fist (grip, guard, an emitter that glows), dark at rest; the blade
    lights out of it for a cut, a charge or a lunge. The cannon's blade housing is gone.
  - **Aegis Shell:** FACE's hex panels, two on the chestplate either side of the reactor and four on the back.
  - **Ray Line:** an emitter on top of his left wrist (a housing, a reel that spins as it pulls, a lens);
    the line leaves from the lens.
  - **Gravity Boots:** a thin band hugging each boot, a stripe down its outside.
  - **Spring Boots:** nothing to wear: a double jump lights his boots VERTEX's lime (bright at once, fading
    over 0.6 s; `HeroRig.bootFlash`, the model's `boots` material), with the ring on the air as before. Fitting
    them flashes the boots too.
  - **Clip Dash:** nothing to wear either; its dash and afterimages unchanged. Fitting it flickers them.
- ☑ **FOG's Scan Visor is gone** (`src/game/tools.ts`, `boss.ts`, `main.ts`, `story/script.ts`): FOG gives Pip
  back and nothing else. Beat it and you're home (like DEPTH's and MESH's stages), to Rivet's "Pip's home"
  lines (`HAULER.back5`). FOG's win line no longer asks for the mist. The fog no longer lifts for a visor.
  Rivet's fitting lines follow the new kit (the hilt, the panels, the wrist, the soles, the frame).
- ☑ **The grind** (`src/render/animator.ts`): the idle plays under it, not the run, so his legs are still; the
  knees a touch bent (more as he boosts), leaning in a little.
- ☑ **The sword, disciplined** (`src/render/kit.ts`, `CUTS`, `cutPose`): three set strokes with the left hand,
  each a short wind-up, a fast stroke and a held finish (no flailing):
  1. from high on his right down across to low on his left, his chest turning with it;
  2. from high on his left down across to low on his right;
  3. the overhead: wound up over and behind his head, then straight down in front of him with a step in, a
     forward lean, and the cannon arm back for balance.
  - **Its trail** (`SwordTrail`): a ribbon of light from hilt to tip over the last 0.13 s, so each stroke
    leaves a sweep behind it. The old flat fan of light now turns to match the cut (diagonal, diagonal,
    upright).
  - **First person** (`src/render/viewmodel.ts`): his left hand comes up into view with the hilt and makes the
    same three strokes, top right to bottom left, top left to bottom right, then down through the middle, with
    its own trail; the cannon dips out of the way.
- ☑ **The third cut's wave** (`src/game/blade.ts` `SlashWave`, `waveCuts`; `sim.ts`; `src/render/slashWave.ts`):
  0.2 s into the overhead, a vertical slice of light leaves in front of him at 24 m/s for 0.6 s. It cuts each
  thing it passes once (4 damage, enemies, a boss, range targets, cores), stops at walls (chipping a barricade),
  and sheds sparks as it flies. Drawn as a tall crescent bulging the way it flies, with a slit of white-hot
  light down its middle that faces you. A crack and a kick when it goes.
- ☑ **Tests:** `tests/kit.test.ts` (only worn tools show; the hilt in his fist; the three strokes' start and end
  points; the trail; the boot flash; the grind's still legs), `tests/slashWave.test.ts` (new: the third cut
  throws one wave, two cuts none; it cuts both hoppers in a line once each and stops at a wall; in the open it
  flies its full range; drawn one per wave), `tests/mission5.test.ts` (FOG gives no tool).
- **Still to do:** your playtest: how the strokes feel at speed, and whether the wave reads from behind (it's a
  bright vertical line there; side on you see its crescent).

## The slide, down on his hip (round 144) ☑

Playtest: "Can we work on the dash animation? It looks a little weird. It should be a full dash down on his hip
sliding forward."
- ☑ **Why it looked weird: the game never showed the slide clip properly** (`src/render/animator.ts`,
  `rewriteAll`). three.js's mixer only writes a bone when its result differs from the frame before. The kit puts
  his hips, spine, arms and thighs back to rest by hand each frame (so its moves don't pile up), so a bone a
  clip holds still, as the slide holds all of them, stayed at rest: his hips dropped but his legs hung straight
  down through the floor. Now the mixer is told to write every bone again after that reset. (This also fixes
  any other clip's still bones.)
- ☑ **A new slide** (`art/blender/v2_clips.py`, `slide`; VANGUARD's stance no longer adds to it): a baseball
  slide, hips 0.42 m up and rolled a little onto his right side, leaning back; the lead leg out straight along
  the floor, heel on it; the other knee up, its foot flat on the floor (bent no further than his run, which his
  knee armour allows); the free hand trailing low behind; the cannon held up ahead; a small judder as he skids.
  The back leg's angles were searched in Blender for a pose with both feet on the floor and no clipping.
- ☑ **Clipping:** every clip clean at 2.5 cm (`npm run blender:vanguard`).
- ☑ **Test** (`tests/kit.test.ts`): sliding, his hips stay down by the floor and his lead knee out ahead of him,
  off the ground, frame after frame (it fails without the mixer fix).
- **Still to do:** your playtest; the Clip Dash (the dash in the air) is unchanged.

## Round 145: the slide sweeps the sword

Swing mid-slide and the sword dash is now a low sweep that suits the hip slide. Before, he spun right round, which
from the seated slide was a spin on his backside.

- ☑ **The low sweep** (`src/render/kit.ts`, `LOW_SWEEP`): a sword dash started from a slide keeps him down on his
  hip and facing ahead. The lit blade sweeps flat, about half a metre off the floor, from behind his left, across in
  front of him and round to behind his right, fast then easing out. His sword arm reaches out low the way it goes
  and his chest twists into it for the last of the way round; the cannon goes up ahead, out of its way. The blade's
  trail draws the arc. A sword dash through a Clip Dash (in the air) still spins him right round.
- ☑ **The light** (`src/main.ts`): from a slide, the sweep's slash arc lies flat at blade height, left round to right.
  What it hits and parries is unchanged (the sword dash's 2.8 m all round him).
- ☑ **Tests** (`tests/kit.test.ts`): from a slide, the blade stays low, he doesn't turn, his hips stay down, and the
  tip goes from his left through ahead to his right; the spin test now runs through a Clip Dash.
- **Still to do:** your playtest.

## Round 146: the slide off the floor

The slide put his boots 5–6 cm through the floor in game, though they just touched it in Blender. The bones are
where Blender has them; the game's boots sit that much lower on them.

- ☑ **Raised** (`art/blender/v2_clips.py`, `slide`): his hips 6 cm higher through the slide. In game his lowest point
  is now 3–15 mm above the floor through the skid (measured on the skinned mesh in the hub), against 5–6 cm below
  before. Every clip still clean at 2.5 cm.
- ☑ **Test** (`tests/kit.test.ts`): sliding, the model's lowest point stays between 1 cm under and 4 cm over the
  floor (it fails on the old model).
- **Noticed, not changed:** standing (idle) his boots measure 6–7 cm under the floor in game too; the run is on it.

## Round 147: running every way

Moving sideways or backwards, he played the forward run, so he ran ahead while gliding to the side or back.

- ☑ **Three new clips** (`art/blender/v2_clips.py`; VANGUARD plays them round his run stance), each 0.6 s like the
  run so they stay in step:
  - **strafeL / strafeR:** his hips turned into the move (about 57°) and his chest turned back to face ahead, so
    his legs run at a slant, mostly along their own front, set a little apart (swung straight out to the side
    they'd pass through each other); shorter strides; the cannon held out clear of his knee.
  - **backpedal:** each foot planted behind and pushed out in front as he goes back, then lifted heel-up behind
    and set down again; leaning a touch over it.
  - All clips clean at 2.5 cm; feet within about 1.5 cm of the floor in game going any one way, 4 cm at worst
    for a moment on a back diagonal (two clips blended).
- ☑ **Blended by direction** (`src/render/animator.ts`, `directionWeights`): the angle between the way he's moving
  and the way he faces shares the run among the four (cos² and sin²: ahead all run, square to a side all strafe,
  straight back all backpedal, a diagonal half and half), eased so a change of direction blends over about a
  tenth of a second. They play in step with the run, crossfade in and out with it, and a model without them runs
  every way as before (`docs/models.md`). The aim, the blade and the rest of the kit go over the top as before.
- ☑ **Tests** (`tests/kit.test.ts`): the weights by direction; on the game model, to his left the strafe plays,
  his hips turned over 0.6 rad while his shoulders stay within 0.4 of square; to his right the other strafe,
  backwards the backpedal, ahead the run, and stopping they all fade.
- **Still to do:** your playtest.

## Round 148: standing on the floor

Standing still, his boots sat 6–7 cm into the floor in game.

- ☑ **Raised** (`art/blender/concepts/vanguard.py`, the idle's stance: hips 3.3 cm higher, set by measuring in game
  rather than in Blender, where the two don't agree on his lower legs). In game his lowest point is now within a
  centimetre of the floor through the idle (−0.9 to +0.7 cm), against 5.8–7.4 cm under it before. Every clip still
  clean at 2.5 cm.
- ☑ **Test** (`tests/kit.test.ts`): standing, the model's lowest point stays between 1.5 cm under and 2 cm over the
  floor through the idle (it fails on the old model).
- **Noticed:** raising his hips 6.5 cm lifted his boots 12.7 cm in game, so the game draws his lower legs a little
  differently from Blender; set by measurement for now.
- **Still to do:** your playtest.

## Round 149: why the game and Blender disagreed on his legs

**The cause:** the export (`art/blender/export_hero.py`) bakes each armour piece where it sits in the scene and
skins it to its bone's *rest* place. The .blend is saved on the idle's first frame, not at rest, so every piece
was baked already posed (knees bent, arms out, hips shifted) and the game then posed it again on top: in game he
wore the idle's pose twice. That's why raising the idle's hips 6.5 cm lifted his boots 12.7 cm, why the slide sat
5–6 cm lower than in Blender, and why the idle sank. It also had his forearms bent and arms out a little further
than designed in every pose.

- ☑ **The fix:** the export takes the pieces with the rig at rest (`pose_position = "REST"`), then puts the file
  back as it was.
- ☑ **Checked:** every clip's lowest point, frame by frame, now matches between Blender and three.js to the
  centimetre (idle, run, slide, both strafes, backpedal).
- ☑ **The workarounds undone:** the slide's 6 cm lift (round 146) and the strafes' 2 cm lift (round 147) are out:
  they were making up for the double pose. The idle's lift is now 4 cm, measured in Blender (his soft knees put
  his boots that far into the floor there too); in game it stands at 0 cm.
- ☑ Every clip clean at 2.5 cm; the kit (hilt in his fist, wrist emitter, FACE panels, boot bands) checked by
  camera in game; the floor tests (slide, idle) pass.
- **Still to do:** your playtest; his arms hang a touch closer in and his forearms a touch straighter than
  before, as designed.

## Round 150: a more powerful jump

The jump was a small hop pose (one knee up, the other leg back), blended in over an eighth of a second.

- ☑ **A leap** (`art/blender/v2_clips.py`, `jump`, 0.4 s, held while he rises): a snap of a crouch (knees bent,
  leaning in, arms swung back), then in an eighth of a second he drives off: the push leg straight down behind
  him with the toe pointed, the other knee driven up high ahead, his chest up, his free fist thrust straight up
  over his helmet, the cannon up ahead. Clean at 2.5 cm.
- ☑ **Snaps in** (`src/render/animator.ts`, `JUMP_FADE`): the jump blends in over 0.05 s, not 0.12, so the leap
  comes off the ground at once.
- ☑ **The floor kicks** (`src/main.ts`, the `jump` event): a burst of dust out round his boots, a low thump under
  the jump's whoosh, and a short rumble on a pad.
- ☑ **Test** (`tests/kit.test.ts`): within 0.12 s of leaving the ground his free arm is up, and held, his knee is
  up ahead of him and his elbow above his head.
- **Still to do:** your playtest.

## Round 151: a more powerful landing

Landing, his body did nothing in third person (the first-person arm dipped, a thud over 6 m/s).

- ☑ **A landing crouch** (`art/blender/v2_clips.py`, `land`, 0.45 s, layered over whatever he lands into, like the
  hurt flinch): down in a fifteenth of a second into a deep crouch, knees bent and hips dropped so his boots stay
  where they hit, leaning in over them, his free fist thrown down and out to the side, the cannon out for balance;
  then back up. Clean at 2.5 cm; boots within 5 cm of the floor through it.
- ☑ **By how hard** (`src/render/animator.ts`, `landWeight`): nothing for a step down, three quarters for a full
  jump (10 m/s), all of it from a double jump or a drop (12 m/s and more).
- ☑ **The floor takes it** (`src/main.ts`, the `land` event, from 6 m/s): dust out round his boots (more, faster and
  bigger the harder), a thud (louder and deeper the harder), a heavy low knock on a big landing, the view jolts,
  and a rumble on a pad.
- ☑ **Tests** (`tests/kit.test.ts`): how deep by speed; landing hard his hips drop 10 cm and more at once with his
  knees out ahead, his boots on the floor, and he's back up within 0.6 s.
- **Still to do:** your playtest.

## Round 152: a more powerful double jump

The double jump was a tuck and open-out, with a small blue puff and his boots flashing lime.

- ☑ **Kicking off the air** (`art/blender/v2_clips.py`, `doubleJump`, 0.55 s): a snap of a tuck, then he drives
  both legs straight down together, toes pointed, flings his arms out wide and down, chest and head up; held as
  he rises, then loose into the fall. VANGUARD now plays it on his plain air stance (the looser-tuck offsets
  went: the new tuck is that loose already). Clean at 2.5 cm.
- ☑ **A ring of light** (`src/render/airBurst.ts`, new): where he kicks off, in the Spring Boots' lime, a bright
  thin ring races out flat to 2.4 m with a softer wide one behind it, and a short jet of light fires straight
  down; 0.4 s, fading.
- ☑ **The kick** (`src/main.ts`, the `airJump` event): lime and white sparks instead of the blue puff, a deep
  thump under the whoosh, the view jolts, a rumble on a pad. His boots still flash lime.
- ☑ **Tests** (`tests/kit.test.ts`): at the kick his knees are straight under his hips and his free arm out wide;
  the ring shows, then goes.
- **Still to do:** your playtest.

## Round 153: more powerful sword swings

- ☑ **His body in the cuts** (`src/render/kit.ts`, `CUTS`, `CUT_DROP`): a bigger wind-up turn of his shoulders
  (about half as much again) and a harder turn through, leaning in further as each lands (the overhead from leaning
  back to well over it); the stroke itself a hundredth of a second quicker (each cut as long as before overall);
  a step in with his left foot on every cut now, not just the overhead (a long one for it); and his hips dropped
  into the cut as far as the step lets his boots stay on the floor (about 1 cm on a diagonal, 4 on the overhead).
- ☑ **The swing** (`src/main.ts`, `swing`): a heavy low whoosh under the sharp one, the view jolts (twice as hard
  for the overhead), a buzz on a pad. The blade's trail lasts 0.17 s, not 0.13, so the sweep is longer.
- ☑ **The hit** (`bladeHit`): everything stops for 0.045 s as the blade bites, a bigger spray of sparks, a crack over
  the punch, the view jolts, a rumble.
- ☑ **Test** (`tests/kit.test.ts`): each cut lands with his hips down, the overhead most, and his boots on the floor.
- **Still to do:** your playtest.

## Round 154: more powerful cannon shots

**Found:** in third person the cannon didn't kick at all. Each shot played the small `shoot` recoil clip, but the
aim (which raises the arm onto where you're aiming every frame) went over the top of it and held the arm dead still.

- ☑ **The recoil, over the aim** (`src/render/animator.ts`, `RECOIL`, `kickBack`): each shot throws the muzzle up,
  knocks his chest back and his right shoulder round, and shoves him back a touch, settling in about a tenth of a
  second. A plain bolt kicks a little (so a stream of them judders), a charged shot twice as hard, a full charge
  hardest: the muzzle up about 0.38 rad.
- ☑ **Each bolt** (`src/main.ts`, `fire`): a spit of sparks off the muzzle, a stronger tick in the hands, a nudge of
  the view.
- ☑ **A charged shot** (`chargeShot`): a blast of sparks off the muzzle, a deep punch under the charge sound, and a
  jolt of the view; a full charge, a bigger blast, a boom and a hard knock.
- ☑ **Tests** (`tests/heroRig.test.ts`): a shot kicks the cannon off the aim and it settles back onto it; a full
  charge kicks it more than 0.2 rad.
- **Still to do:** your playtest.

## Round 155: a more powerful slide

- ☑ **He drops into it** (`src/render/animator.ts`, `SNAP_FADE`): the slide clip comes in over 0.05 s, as the jump
  does, not the usual crossfade, so he hits the floor at once instead of easing down.
- ☑ **The drop** (`src/main.ts`, `slide`): a burst of dust off the floor, a thump as his hip hits under the whoosh,
  the view jolts, the speed lines kick, a rumble.
- ☑ **The skid** (`SLIDE_SPARKS`, `Particles.spray` in `src/render/effects.ts`): while he slides on the ground,
  orange and white sparks spray up off the floor behind him, about 70 a second, flung back the way he came (none
  in water).
- ☑ Checked in game with a slowed camera shot from in front of him; all tests pass.
- **Still to do:** your playtest.

## Round 156: a more powerful sword dash

- ☑ **A ring of red** (`src/render/airBurst.ts`, `BurstLook`; `src/main.ts`, `SWORD_DASH_BURST`): the double jump's
  ring of light, borrowed: in the blade's red, reaching 3 m (not 2.4), no jet, bursting out flat round him at the
  height the blade cuts (waist height in the air, just off the floor from a slide).
- ☑ **The rest** (`swordDash`): a spray of red and white sparks flung out all round him, a heavy low whoosh and a
  punch under the sharp one, a jolt of the view, a kick of the speed lines, a harder rumble.
- ☑ **Test** (`tests/kit.test.ts`): the ring is red, wider than the double jump's, with no jet; the double jump's
  after it is lime again, with its jet.
- ☑ Checked in game with a slowed camera shot of a sword dash out of a slide.
- **Still to do:** your playtest.

## Round 157: a more powerful clip dash

- ☑ **Rings he bursts through** (`src/render/airBurst.ts`, `BurstLook.facing`; `src/main.ts`, `CLIP_DASH_BURST`): two
  rings of light, CLIP's mint and a smaller magenta one inside it, burst out upright across his path where he
  left, at chest height.
- ☑ **More afterimages** (`src/render/kit.ts`, `GHOSTS`, `GHOST_GAP`): five copies of him trailing the dash, not
  three, closer together and brighter, so they string out in a line behind him.
- ☑ **The view** (`CLIP_DASH_FOV`): thrown 12° wider as he goes, easing back over about 0.4 s, and jolted; the speed
  lines thrown out in full.
- ☑ **Sound and feel**: a deep whoosh and a crack under the glitch and the sharp whoosh, more sparks, a harder
  rumble.
- ☑ **Test** (`tests/kit.test.ts`): the rings stand upright, facing along the dash; the double jump's after them
  lie flat again.
- ☑ Checked in game with a slowed camera shot from the side of a clip dash out of a jump.
- **Still to do:** your playtest.

## Round 158: a more powerful Ray Line

- ☑ **The cord** (`src/render/ray.ts`, `LINE_CORD`, `cordWidth`): it shoots out thick (about two and a half times as
  wide) and settles to a taut cord over 0.15 s, thrumming a little while it pulls.
- ☑ **The bite** (`src/main.ts`, `lineFired`, `LINE_BITE`): where it strikes an anchor or a machine, a ring of gold
  bursts out upright facing back along the line (the double jump's ring, borrowed), with gold sparks, a crack and a
  punch.
- ☑ **The pull**: the view widens 8° and eases back, the speed lines kick, a jolt and a rumble.
- ☑ **The yank**: everything hitches for 0.05 s as it rips the machine to you, a harder punch, a jolt and a hard
  rumble.
- ☑ **Test** (`tests/rayLine.test.ts`): the cord shoots out thick, settles, and only thrums a hair while it pulls.
- ☑ Checked in game with a slowed camera shot of the line biting an anchor (put in the hub for it).
- **Still to do:** your playtest.

## Round 159: a more powerful Aegis Shell

- ☑ **The flash** (`src/render/kit.ts`, `SHELL_FLASH`): as it takes a hit, the shell slams out round him at once,
  overshooting by about a third, and rings back in over 0.45 s (it used to swell gently); its cage now has a
  glowing skin filling it. Broken, it bursts outward further, flickering red.
- ☑ **Held** (`src/main.ts`, `shellHit`): a ring of the shell's light bursts out round him, sparks thrown off it, a
  deep clang under the deflect, a jolt and a rumble.
- ☑ **Broken** (`SHELL_BREAK_STOP`): shards of it fly, a crash and a glitch, a 0.06 s hitch in time, a harder jolt
  and rumble.
- ☑ **Whole again** (`shellFull`): a ring of its light sweeps out round his boots, a chime with a hum under it, a
  soft buzz.
- ☑ **Test** (`tests/kit.test.ts`): it slams out past its size and rings back in; broken, it bursts outward.
- ☑ Checked in game with a slowed camera shot of a held hit.
- **Still to do:** your playtest.

## Round 160: OVERDRIVE on the reticle

**Found:** OVERDRIVE's meter was a dial on its own in the bottom-left corner, in the hit-feel overlay
(`src/feel.ts`), which sits on its own layer above everything, the pause menu included; full, its key went in
the middle of a 72 px dial, so a long one (a pad's D-pad) broke onto two lines.

- ☑ **On the gauge** (`src/hud.ts`, `ULTRA_ARC`, `setUltra`; `index.html`): the meter is now a third arc across the
  top of the reticle's ring, between the life (left) and the shell (right), filling left to right in gold. Over it,
  one line each: OVERDRIVE, and how full it is.
- ☑ **Ready**: the arc goes red and pulses, and the line over it reads READY and the key (READY · D-PAD ↑), on one
  line; the gauge doesn't fade back while it's ready.
- ☑ **On**: OVERDRIVE! over a red arc draining away (the red rim round the screen and the lock-on stay as they were).
- ☑ It's part of the HUD now, so it sits under the pause menu like the rest; the corner dial is gone.
- ☑ Checked in game: the arc and its lines sit clear of the life and its labels, the pad's key fits on one line,
  and the pause menu's dim covers it.
- **Still to do:** your playtest.

## Round 161: a more powerful OVERDRIVE

- ☑ **The burst** (`src/main.ts`, `overdrive`, `OD_BURST`): everything stops for 0.14 s (not 0.08); a red shockwave
  tears out flat round his boots, 6 m, and a gold ring round his chest with a pillar of light fired down through
  him; sparks every way and dust kicked up off the floor; a boom and a deep punch under the roar; the view thrown
  14° wider and settling; the speed lines thrown out; a longer, harder jolt and rumble.
- ☑ **His stance**: he drops into the braced crouch of a hard landing, his fist thrown down, as it goes off (third
  person; the first-person arm already did).
- ☑ **The screen** (`src/feel.ts`, `overdriveBurst`): a flash of white-hot gold and red from the middle, and the red
  rim slams in deep and settles to its usual glow.
- ☑ Checked in game with a slowed shot of it going off in Mission 1; all tests pass.
- **Still to do:** your playtest.

## Round 162: more powerful boss hits

- ☑ **Every hit** (`src/main.ts`, `bossHit`, `BOSS_HIT`): a flash and a ring of light on the boss where it lands,
  facing back the way the hit came; more sparks; a nudge of the view.
- ☑ **A heavy hit** (2 damage or more: a charged shot, a cut, a full charge): everything stops for 0.04 s, a deep
  punch under the hit, a jolt of the view and a firmer rumble. (A plain bolt doesn't freeze anything, so a stream
  of them never stutters.)
- ☑ **A weakness hit**: as before (the 0.1 s freeze, the big sound), plus a second flash, a gold ring bursting out
  of it facing you, a deep punch, the view kicked 5° wider, more sparks and a harder, longer rumble.
- ☑ **The boss's bar** (`src/hud.ts`, `bossHit`; `index.html`): it jolts and its fill flashes white on each hit,
  harder for a heavy one; a weakness hit throws it about and flashes it gold. A light hit doesn't cut short a
  bigger one's jolt.
- ☑ Checked in game with a weakness hit on VERTEX in Mission 1: the flash and the ring at the hit, the bar's class
  set; all tests pass.
- **Still to do:** your playtest.

## Round 163: more powerful kills

- ☑ **It goes up** (`src/main.ts`, `enemyKilled`, `KILL_BLAST`): on top of the red X, the freeze-frame, the sparks
  and its parts breaking off (as before): a fireball's flash and ring of orange light, a shockwave ring out flat
  from it, embers rising, a boom under the crack.
- ☑ **Its parts thrown away from you** (`src/render/debris.ts`, `shatter`'s `push`): they fly off the way the kill
  sent them, not just out every way, 4 m/s (7 for a big or critical kill).
- ☑ **A big or critical kill**: a bigger ring (2.6 m, not 1.6), twice the embers, a louder boom, a white flash too,
  and the view kicked 3° wider.
- ☑ More rings at once (`src/render/airBurst.ts`: six, not three), so a cluster of kills doesn't steal the double
  jump's.
- ☑ **Test** (`tests/debris.test.ts`): a kill throws the parts away from what killed it.
- ☑ Checked in game with a kill on a hopper in Mission 1, slowed; all tests pass.
- **Still to do:** your playtest.

## Round 164: getting hit, harder

- ☑ **The hit** (`src/main.ts`, `hurt`, `HURT_FEEL`): everything stops for an instant (0.06 s, up to 0.1 for a big
  hit); sparks and a red flash off him; a deep punch under the hurt sound; the view jolted harder; a longer, harder
  rumble. All of it scales with how much it took (4 damage or more gets the most).
- ☑ **Thrown back harder** (`src/render/animator.ts`, `hurt(by)`): his flinch is played at 1.4 times (up to 1.8 for
  a big hit), not as made.
- ☑ **Where it came from** (`src/hud.ts`, `hitFrom`, `hitAngle`; `index.html`, `#hurtdir`): a red crescent round
  the reticle on the side the hit came from (ahead, behind, either side, as you're facing), fading over 0.9 s; and
  the gauge round the reticle shakes. The sim's hurt event now says where it came from (`src/game/sim.ts`).
- ☑ **Test** (`tests/hitAngle.test.ts`): ahead, right, left and behind read right, and turn with him.
- ☑ Checked in game with a hit from his right in Mission 1: the crescent on the right, the gauge shaking.
- **Still to do:** your playtest.

## Round 165: the bosses' blows land harder

- ☑ **One weight for all of them** (`src/main.ts`, `BOSS_BLOWS`, `bossBlow`): every boss's heavy blows get the same
  layer on top of their own effects: a shockwave ring tearing out flat over the floor in the boss's colour (3 to
  7 m), dust thrown up, a deep boom and, close by, a thump; the closer you are and the heavier the blow, the harder
  the view jolts and kicks wide and the longer the rumble; right by you, a heavy one freezes things for 0.05 s.
- ☑ **Which blows**: VERTEX's landing and wave; EDGE's slam, lunge and slashes (lightly); FACE's burst; RAY's
  burst; FOG's lunge; NORMAL's slam; CLIP merging; MESH's dive and landing; DEPTH's burst and columns; SCALE's
  slam; SPLINE's dive; CULL's strikes, its echoes and the floor cracking. The table is typed by the sim's event
  names, so a misspelt one doesn't build.
- ☑ Checked in game with VERTEX landing six metres off in Mission 1; all tests pass.
- **Still to do:** your playtest (the powers are a first guess: say which feel too much or too little).

## Round 166: EDGE's gate, SPLINE's door, DEPTH's pedestal

- ☑ **EDGE's foundry gate, cleaned up** (`src/levels/mission2.ts`, `src/render/downtown.ts` `gateFrame`,
  `src/render/scenery.ts`): the opening was crowded with the warehouse fronts' doors, awnings and shutters
  hanging into it and a washing line strung across it. Now the wall either side is kept plain (a new
  `scenery.clear` area: no facade, no wires across), a tall wall's short ends (the sides of a way through) get no
  facade anywhere, and the gate has a frame: steel posts, a hazard-striped lintel with a lamp under each end, and
  a FOUNDRY plate over it.
- ☑ **SPLINE's door: no gap** (`src/levels/railyard.ts`): the yard's floor stopped a metre short of the apron,
  right under the door, so you could drop into the slot and wedge under the yard, out of the fight. A threshold
  now floors it through; a test walks the floor from the apron into the yard and finds no hole.
- ☑ **DEPTH's well: the pedestal makes sense** (`src/levels/depthworks.ts`): it was one solid block of screen, so
  the panels' dark bezel (drawn for a thin sheet) covered its top and two sides, a black obelisk, and a viewport
  went on any side of it (no use: out sideways, nowhere near the shelf). Now it's a steel block with a screen
  panel on its top only: it reads like every other panel, and the only way out of it is up, over the shelf's
  edge. Tests: its sides refuse a viewport, its top takes one, every screen in the Works is a thin sheet.
- ☑ Checked in game (camera shots of the gate, the pedestal); 868 tests pass.
- **Still to do:** your playtest.

## Round 167: the glider's lock-on and near misses

- ☑ **Lock-on** (`src/flight/flight.ts` `LOCK`, `paint`, `lockedAt`; `src/input.ts` `blastHeld`): hold the Ultra
  Blast's button and, after a beat (0.22 s), the reticle paints whatever comes into it (a 0.36 rad cone, out to
  230 m), one every 0.11 s, up to six; each machine once, SKYBOX's core or star as often as you like. Let go and a
  missile goes for each, fanned out across and up, turning in hard; each bursts small (5 m) for 4, enough for a
  kite or a pylon, 2 to SKYBOX, no fireball. Then the Blast's cooldown. A tap is still the Ultra Blast, and so is
  a hold that painted nothing, so holding never wastes it.
- ☑ **Seen and heard** (`src/render/flight/view.ts`, `craft.ts`, `src/main.ts`): red corner brackets on each
  painted target, snapping in from wide and the same size on screen at any range (the Blast's diamond hides
  while you paint); a rising tick per lock; the volley a rush of launches, a kick and a rumble; small missiles
  trailing smoke; small bursts.
- ☑ **Near misses** (`NEAR`): skim past a solid (a sea stack, an arch, a tower, a walkway, a piston, a gate's
  hole) within 2.6 m of its face without touching it and, once you're past, the boost meter fills back 0.3 (and
  it's not spent any more); not more than once each 0.45 s (an arch is three solids). Touch it and you get the
  scrape, no reward. A whoosh, NEAR MISS +BOOST, the speed lines flash, sparks off it, a rumble.
- ☑ Rivet says both: holding the Blast in the opening lines, shaving past things at the arches.
- ☑ Tests (`tests/flight.test.ts`): five kites painted and all shot down by the volley, no fireball; no more than
  six, each once; a tap (and an empty hold) is still the Blast; skimming a stack gives one near miss and the
  meter back; touching one gives none. Checked in game: five brackets, the volley fanning out, all five down;
  NEAR MISS past a sea stack. 873 tests pass.
- **Still to do:** your playtest (how fast it paints, how hard the volley hits, the near miss's band and refill).

## Round 168: music of its own for every stage and every boss, in two phases

- ☑ **Six new stage tracks** (`scripts/music.mjs`, ElevenLabs): SCALE's walker (stomping mech rock), SPLINE's rail
  yard (surf rock and synthwave on a train beat), VANTAGE (music box, dreamy), the Depth Works (clockwork
  marimba), the sortie (soaring orchestral synthwave), CULL's lead-up (slow dread). No two missions share a
  track now (only home: the workshop and the Hauler).
- ☑ **Thirteen boss themes, each in two phases** (`BOSS_THEMES` in `src/levels/index.ts`): VERTEX, EDGE, FACE,
  DEPTH, RAY, SPLINE, FOG, NORMAL, SCALE, CLIP, VANTAGE, MESH and SKYBOX, each in a style of its own and on a motif
  of its own. Every track's laid out the same (`scripts/music-phases.json`, `PHASED` in `src/audio.ts`): the fight
  (0–64 s) loops; when the boss is down to its last phase (half its health, `phase2`; SKYBOX: unfolded into its
  net) it crossfades into the turn (64–72 s: a break, a riser, the motif low, a hit) and on into the last stand
  (72–128 s: the same motif, faster and harder), which loops. A retry starts it from the fight again. CULL keeps
  its own (the cinematic and the final battle).
- ☑ **Music loads when it's wanted** (`Sound.prefetch`): it used to decode every track at startup; with thirty-odd
  tracks that's hundreds of MB. Now a track's fetched when it's wanted (the stage's boss theme as the stage
  starts, so it's ready for the fight) and only the last five are kept.
- ☑ Tests (`tests/music.test.ts`): the layout matches the generator's; every boss but CULL has its own, two-phase
  theme and its file; every mission's music is its own and there.
- **Still to do:** your listen. The music model doesn't always land a section exactly on its mark, so if a loop
  or the turn jumps somewhere odd in one track, say which and I'll regenerate it (`node scripts/music.mjs --force
  boss_<name>`) or shift its marks.

## Round 169: the weapon wheel's gone; LT aims

- ☑ **The weapon wheel, removed** (`src/main.ts`, `src/hud.ts`, `index.html`, `src/input.ts`, `src/keys.ts`,
  `src/gamepad.ts`): a leftover of the Robot Master prototype (eight slots for the 2D bosses' weapons, none of which
  the story gives you), it opened empty on the pad's LT and on Tab. Gone with it: weapon switching (Q / E, the
  mouse wheel, 1–9, the pad's D-pad left and right, LB / RB before you had the Line and the Blade), and E's
  "else next weapon". Saved bindings from before drop the old actions; the number keys can be bound now. (The
  prototype stages' boss weapons are still in the sim, unreachable from the story.)
- ☑ **LT (Tab) aims** (`AIM` in `src/main.ts`; `placeBoom`'s `pull` in `src/game/camera.ts`): held, the view
  closes in: the field of view to 0.72 of itself, the third-person camera in to half its distance over the same
  shoulder (still far enough out to show him), turning slowed to 0.55 (mouse and stick), on a pad the aim assist
  reaching 1.6 times as far, the crosshair drawing in tight. In and out in about a tenth of a second. Not while
  talking, in a cinematic or down.
- ☑ Tests: aim's bindings and old saves (`tests/keys.test.ts`), LT held on the pad (`tests/gamepad.test.ts`), the
  camera pulled in (`tests/round8.test.ts`). Checked in game: no wheel; aiming in the workshop pulls in over his
  shoulder. 878 tests pass.
- **Still to do:** your playtest (how far in, how much steadier).

## Round 170: machines that fight back, and take a hit

The common machines were built for the 2D prototype's pace: slow shots, nothing to react to. This round (the
first of three on them; next, a heavy; then minibosses) makes their attacks meet your tools, and your hits move them.

- ☑ **Quicker shots that lead you** (`src/game/enemies.ts`, `leadAim`): a drone's bolt 12 → 20 m/s, every 1.9 s (was
  2.3), leading you half way; a sentry's burst 15 → 24 m/s, each of its three leading you more (at you, half, all the
  way: run straight and the third has you; change direction and none do); a burrower's ring 9 → 12 m/s. Dodge on the
  glow (the telegraph's unchanged), not on the shot. Leading takes a run's speed at most: a dash isn't followed.
- ☑ **Return to sender** (`PARRY` in `src/game/blade.ts`): a parried shot goes back at the machine that fired it
  (straight back if it's gone), as an Ultra Blast twice over (8: any common machine breaks). "PARRY! RETURN TO SENDER",
  a freeze, a rumble.
- ☑ **Hit reactions** (new `src/game/react.ts`):
  - *Poise:* hits add up, ebbing away; past a machine's poise it staggers and loses what it was winding up (a drone's
    glowing eye, a sentry's burst, a rammer's charge, a warden's bash). A drone's breaks in about half a second of
    fire; a warden's takes far longer.
  - *Knockback:* an Ultra Blast, a parried shot, the blade and the lunge knock it back (heavies less far).
  - *Pinned:* knocked into a wall hard, it takes 2 more and is stuck reeling. "PINNED!"
  - *Launch and juggle:* the blade's second cut launches what's on the ground (not a warden); in the air every hit
    holds it up (held fire, it hangs; slower hits, it sinks), for 2.5 s at most.
  - *Spike:* the third cut, the overhead, on something in the air drives it into the floor: a ring, a boom, 3 more.
    "SPIKED!"
  - Sentries and spotters are bolted down (they reel, but don't move); burrowers and hollows don't react.
  - Drawn: reeling, it rocks back and shudders; in the air, it tumbles.
- ☑ Tests: `tests/enemyfeel.test.ts` (12: leading, the burst, return to sender in the sim, stagger, ebb, pin, launch,
  juggle, spike, the hang, heavies). Mission 1's traversal tests run without machines now (faster bolts knocked the
  test runs off their jumps). Checked in game: a hopper launched in Mission 1 hangs at about 3 m under held fire and
  drops when its time's up. 890 tests pass.
- **Still to do:** your playtest: shot speeds and how much leading, poise values, juggle hang.

## Round 171: the heavy, and a miniboss on every stage with machines

- ☑ **The HEAVY** (`HEAVY` in `src/game/enemies.ts`; model `heavyModel` in `src/render/enemyModels.ts`; its beam and
  rings `src/render/heavy.ts`): CULL's siege machine, 2.7 m of gunmetal (1.5 times Ultraguy), one big eye, huge fists,
  a hip cannon, and a caged core glowing on its back. 24 life; armoured, so body hits do half; its head and its back
  are CRITs (double). It plods at you and:
  - *Sweep:* far off, its eye burns white for a second (a thin sight line flickers), then a beam from its hip sweeps
    across you at knee height: jump it.
  - *Slam:* close in, fists up over its head, then down: a shockwave ring runs out over the floor (jump it), and it's
    OPEN for 1.5 s (its core vented, every hit a CRIT).
  - It can't be knocked about, but enough damage staggers it and costs it its beam. It goes down like a boss's blow.
  - Its own role rim (orange), its own tip from Rivet the first time you meet one.
- ☑ **Minibosses** (`src/game/miniboss.ts`, the twelve in `src/levels/minibosses.ts`, the field
  `src/render/miniboss.ts`): on every stage with machines (Missions 1–9, the walker, VANTAGE, the rail yard), an open
  stretch of the way before the boss (the spots found by script: the most open floor near the boss). Walk onto it
  and a force field slams up round it (posts all round: nothing in or out); its waves warp in one after another (the
  stage's own machines, then its heavies; two at a time from the Citadel on); everything inside has to go down. Then the
  field sinks: "<NAME>: CLEARED", your life back, 25 bolts. Go down in it and it's all as it was (field down, its
  machines gone); start the stage again and it's back. Each wave's machines warp in across from you, on its floor.
  The stage files are untouched: the chapters carry a copy with its miniboss.
- ☑ Tests: `tests/heavy.test.ts` (5: the sweep, jumping it, the slam and ring, staggered off its beam, armour and
  CRITs), `tests/miniboss.test.ts` (15: every stage's, start to clear; the walls go up and come down; every wave inside
  and on its floor; reset when you go down; placement). Checked in game: a heavy aiming, sweeping, slamming (a jump over
  the ring left you unhurt); Mission 1's ROOFTOP AMBUSH from walking in to CLEARED. 910 tests pass.
- Not done: making the warden, rammer and splitter bigger (their bodies would need every stage's placements checked).
- **Still to do:** your playtest: where each field sits, how long the waves take, the heavy's beam and slam timing.

## Round 172: smarter machines, bigger heavies, minibosses you can't skip

- ☑ **Smarter machines** (`DODGE`, `FLANK`, `TURNS` in `src/game/enemies.ts`):
  - *Drones dodge:* in the line of your fire, a drone now and then (60%, at most every 2.4 s) jinks 3 m aside on its
    thrusters (a puff, a whoosh): the first shot may land, the rest you have to track.
  - *Chasers flank:* hoppers and splitters each pick a side and swing round you (4.5 m out), straightening up over the
    last 4 m: a pack surrounds you instead of queueing in a line.
  - *Shooters take turns:* only 3 drones, sentries or heavies' beams wind up at once; the rest wait a beat. A crowd is
    a rhythm to read, not a wall of shots.
- ☑ **Wardens and rammers 1.3 times bigger** (`GROWN`): a warden's now about 2 m, nearer Ultraguy's size. Stages place
  them as they were: they're lifted so their feet stay put; every placed one checked clear of its walls (two of the
  walker's rammers had been put inside the motorway's deck: now on it).
- ☑ **Minibosses:** the boss bar shows the field's name and wave, and what's left of that wave. Mission 2's moved to
  right in front of the foundry gate (THE FOUNDRY GATE), and its doorway starts it too; Mission 1's starts anywhere
  along the roof's north edge, where you jump off. You can't slip past either. Starting it at the edge pulls you inside.
- ☑ Tests: `tests/smarter.test.ts` (4), `tests/grown.test.ts` (3), one more in `tests/miniboss.test.ts`. Checked in
  game: the CITADEL GATE's bar, a grown warden beside Ultraguy, a drone jinking out of fire. 919 tests pass.
- **Still to do:** your playtest: whether the dodge reads (or just annoys), whether the flank feels like a pack.

## Round 173: THE BULWARK, a wall machine for Mission 6's miniboss

Most of what you fight is smaller than Ultraguy. This one's a wall.
- ☑ **THE BULWARK** (`WallSpec`, `WALL` in `src/game/miniboss.ts`; its eyes `EYE` in `src/game/enemies.ts`; drawn by
  `WallFx` in `src/render/miniboss.ts`, its eyes by `eyeModel`): across the far end of the Citadel court's corridor,
  wall to wall, 11 m high (six times Ultraguy), between you and the boss. It's there before you are; walk into the
  corridor and the field closes behind you.
  - *Three eyes*, low left, high in the middle, halfway up on the right, behind hazard-striped blast shutters. They
    open one at a time, in turn. Shut, a hit glances off. Opening, its shutters part and it flickers (0.9 s, it can
    be shot already); open, it's white-hot, fires at you, and its **lane burns**: the third of the corridor in front
    of it, a sheet of red from the floor to 6 m (a pillar's top is no way out). Get into another lane, and aim up.
  - Each eye out: two hoppers warp in, and the rest open quicker; the last stays open longer.
  - All three out: it sinks into the floor (a rumble, the camera shaking); the way on is open.
  - The boss bar: THE BULWARK · 3 EYES (its eyes' life, all of it).
- ☑ Fields can be rectangles now (`box`), so a fight can be a corridor wall to wall. A wall fight waits only on its
  eyes and what it warped in (the stage's own burrower dug in under the corridor doesn't hold it up).
- ☑ Tests: `tests/bulwark.test.ts` (10: it stands as a solid before you arrive; one eye open at a time, in turn;
  shut, they take nothing; a burning lane hurts, the others don't; every eye can be shot from the floor; adds; it
  comes down and you walk through; reset on going down). Checked in game: the shuttered eyes, one open and burning
  its lane, the last eye with the other sockets empty, CLEARED. 929 tests pass.
- **Still to do:** your playtest: the eyes' life (14) and timings, whether 6 m of burn is too much, whether it wants
  a second wall (another stage) or variations (two eyes open at once on the last one).

## Round 174: FACE's reef, sealed and deeper; its power pylons

- ☑ **Sealed** (`src/levels/mission3.ts`): the reef's walls go on up, unseen, to 40 m (nothing gets over them to
  the open sea); every pit has spikes on its floor, the vents' chasm included, under the vents too (`spikeBeds`:
  the trench, the sinkhole, the vents, the grotto's chasm); the kill line's under every floor. A test walks every
  cell: no hole, no bare pit, no wall you could clear.
- ☑ **The deep grotto** (replacing the tunnel through the ridge): down from the deep reef a 1.5 m step at a time to
  15 m under it, a ceiling over every cell. A cavern 10 m high, a spiked chasm down its middle with rock columns
  standing in it, a low cave off its west side (a pylon hanging from its ceiling), a drone and a hopper; then up a
  step at a time into the drowned village. It's the only way on. (A bot walks down into it and climbs out.)
- ☑ **Power pylons** (were shield cores; `PYLON_CORE` in `src/game/gridLevel.ts`, drawn by `CoreMeshes` in
  `src/render/face.ts`): FACE's power, bolted to the reef (one hanging from a ceiling). A hex plinth clamped down,
  a column with strips of light, a caged crystal at the top (rings turning round it, arcs crackling from the cage's
  claws), and five thick armoured cables arcing out of its base and down into the rock through clamps, pulses of
  light running down them. A solid column you can't walk through. 8 hits on its crystal (was 3), and it's down: the
  crystal gone, a stump, its strips a dying red, its cables dark.
  - Not stealable: no collectors any more. Each pylon still standing gives FACE two more panels (16, up to 30 with
    all seven); bring one down while FACE sleeps and its shell's two thinner. The HUD: PYLONS DOWN n/7 · FACE
    POWERED BY n.
  - Rivet's lines reworded (pylons, FACE's power; the vents' spikes; the caves).
- ☑ Tests: `tests/mission3.test.ts` (the seal; the grotto enclosed, its steps, walked both ways; pylons fixed, a
  column each, one hanging; no collectors; panels by pylons standing). Checked in game: the HUD, the wreck's pylon
  (crystal, rings, claws, arcs), the hanging one in the dark grotto, its chasm's spikes. 931 tests pass.
- **Still to do:** your playtest: the vents with spikes under them (no more resting on the bottom), whether 30 panels
  is too thick for skipping every pylon, the grotto's lighting.

## Round 175: grinding, forgiving; bigger Ray Line anchors

- ☑ **Rails, bigger and forgiving** (`GRIND` in `src/game/grind.ts`): a rail catches your feet 1.3 m off to the side
  (was 0.75), from 1.5 m over its top (was 1.0) or 0.8 m under it (was 0.45), and while you're still rising at up to
  5 m/s (was 3), so at full speed a rail's easy to land on. Caught off to one side, you're drawn onto it over about
  a fifth of a second (`GRIND.ease`), not snapped. Drawn more than twice as thick (`GRIND.radius` 0.2, was 0.09), its
  top the line you ride, its polished stripe wider: the yard's rails and SPLINE's.
- ☑ **Ray Line anchors, bigger, everywhere** (`AnchorMeshes` in `src/render/ray.ts`): a gold ring twice the size, a
  second ring turning inside it, a core twice as big, a soft breathing glow round it all, and a brighter light that
  reaches further. Its aim's a touch more forgiving (`LINE.cone` .24, was .2).
- ☑ Tests: `tests/grindfeel.test.ts` (the wide catch; caught from above, below and rising; drawn on, never away;
  at 32 m/s falling across it a step at a time it still catches). The wires' test now checks their catches can't
  overlap. Checked in game: the thick rail, a drop 1.15 m to one side caught and eased on, an anchor from 16 m.
  935 tests pass.
- **Still to do:** your playtest on the feel at speed; then the level's restructure.

## Round 176: the night line (CONTINUITY, rebuilt as a grind run)

- ☑ **A new level from scratch** (`src/levels/nightline.ts`; the old rail yard, `src/levels/railyard.ts`, is gone):
  SPLINE's line at night, about 1.8 km of three rails side by side high over the city, ridden the whole way from a
  platform to SPLINE's roundhouse. No ground between the two, ever. In order: the warm-up (downhill, crates), the
  breaks (a gap in one rail, or two: be on another), the heights (the rails part, one up and one down, round a
  freight train on the middle one), the first drop (one row of hooks), the chase (bombers), the tiers (three
  rails at three heights), the grand drop (three rows of hooks over the river), the last dash (up, then down
  onto the apron). Seven checkpoints, over the middle rail: you come back dropping onto it, riding.
- ☑ **A grind run** (`Level.grindRun`, `RUN` in `src/game/sim.ts`): never slower than 14 m/s on a rail (you catch
  one at 17); the camera swings round behind you as you ride; falling, you're drawn toward the rail under you;
  checkpoints count while you grind. Off once the boss is up (its fight is as it was).
- ☑ **Lane hops** (`planHop`, `HOP` in `src/game/grind.ts`): flick the stick left or right, or jump with it to a
  side, and you hop onto the next rail that way, up or down to it (up to 4.6 m up, 7.5 down), landing on it.
- ☑ **Barriers** (`Block.crash`): crates on a rail (hop round them), a freight train, low beams across all three
  (jump), high beams (kneel and boost under). Not solid: ride into one and you crash through it, hurt (6) and
  slowed to the floor speed. Lit at night: a glowing stripe, red lights blinking on top (`src/render/nightline.ts`).
- ☑ **Chasers** (`CHASER` in `src/game/enemies.ts`; a bomber with `chase`): wake as you pass, keep up with you over
  one side, and lob a bomb at where you'll be on your rail in a second; a red ring there; it bursts there. Hop off.
  Seven of them, in the breaks, the chase, the last dash. Fair only (`fairMark`): a bomb's held unless there's a
  rail beside it to hop to, running on clear of its ends and of any barrier.
- ☑ **Swinging the drops**: a hook of light over every rail (so you swing straight on down your own); on a grind
  run the Ray Line takes the nearest hook ahead of you without aiming. The grand drop chains three.
- ☑ Night: a dark sky, the moon, the city's windows lit, lamps on the line's bents. Rivet's lines rewritten for
  every stretch, the table's brief too. No miniboss on this one (no floor to fight it on); the miniboss test
  allows for a grind run.
- ☑ Tests: `tests/nightline.test.ts` (the line; a rail to be on everywhere; hops; each move; bombs; checkpoints;
  and a bot that rides all of it, with and without chasers, no falls, no crashes); `tests/railyard.test.ts` keeps
  grinding's basics and SPLINE's fight, now at the night line's end. Checked in game: the line at night, a crate's
  lights, the chasers and a bomb's ring, swinging in the grand drop. 932 tests pass.
- **Still to do:** your playtest (the flick's feel, the chasers' pace, how dense the crates are); SPLINE's fight
  (to be redone); the old viaduct scenery (`src/render/viaduct.ts`) is unused now.

## Round 177: an easier lock on the Ray Line's hooks; the night line's music

- ☑ **Locking onto a hook** (everywhere; `hookLock`, `LINE.hookCone`, `hookReach`, `stickCone`, `buffer` in
  `src/game/line.ts`): a hook locks from up to about 31° off your aim (a machine still needs about 14°), and from 6 m
  further than the line reaches. Once locked it stays locked till you look about 54° away, even if another comes
  nearer your aim. Press with nothing locked and it waits a third of a second, firing the moment a hook locks (or
  then flicking out and missing, as before). Machines (and MESH's shard) right in your sights still come first.
- ☑ **You can see it**: a gold reticle snaps onto the locked hook, and its glow swells (`AnchorMeshes.sync`).
- ☑ **The night line's music** (`scripts/music.mjs` railyard, `public/audio/music_railyard.mp3`): new, covert and
  fast. Dark minimal drum and bass at 174 bpm, muted plucks and sub bass, a low spy-theme motif, a hushed
  breakdown back into the loop. (Was sunset surf rock.)
- ☑ Tests: `tests/hooklock.test.ts` (the wide cone, the reach, the nearest wins, sticky, the early press). The
  mission 4 miss test waits out the buffer. Checked in game: the reticle on the grand drop's middle hook, locked
  from 18 m before the rails end; the new track loads. 935 tests pass.
- **Still to do:** your ears on the track; whether the lock's too generous anywhere else (Mission 4's anchors).

## Round 178: no flick; no knockback on the run; a deeper grind crouch

- ☑ **The flick's gone** (`rideRail` in `src/game/sim.ts`, `HOP` in `src/game/grind.ts`): a sideways stick alone
  does nothing on a rail now. Only a jump with the stick to a side hops you across (a straight jump is a jump).
  The mission's hint and Rivet's line say so.
- ☑ **Nothing turns you round** (a grind run): hits don't shove you at all (`hurt`: no knockback, no stun), so a
  bomb or a chaser can't knock you back down the line or off it mid-hop; and landing on a rail you always go on
  along the line (north), however you came down on it.
- ☑ **Down low like a skater** (`grindPose` in `src/render/animator.ts`): knees bent about three times as far,
  bent over them at the hips, the free arm further out; deeper still boosting.
- ☑ Tests (`tests/nightline.test.ts`): the stick alone doesn't hop; jump with it does; a hit mid-hop leaves your
  speed alone and you land riding on; coming down on a rail going backwards still takes you on along the line.
  938 tests pass. Checked in game: the crouch on a rail.

## Round 179: the night line, bigger: a route that turns, a fork, a spiral, and new hazards

- ☑ **A route, not a straight line** (`Route` in `src/game/runHazards.ts`; `src/levels/nightline.ts`, now placed by
  how far along it things are): 2.64 km, up from 1.8. North off the platform; a long S through the breaks; a hard
  right, east down the boulevard; the fork; a hard left, north, climbing to the tower; a full turn spiralling down
  round it (20 m down, passing well under its own start); the grand drop; the tiers on an S; the last dash north to
  SPLINE's door. The yard's where the route ends (now well east of the start).
- ☑ **The fork**: the left rail climbs away on its own to the high line over the rooftops (gaps to jump, a low and
  a high beam, its own two-hook swing, big pickups), and meets the others again. The other two stay low: lasers,
  a second train. Not all three rails all the way any more.
- ☑ **New hazards** (`src/game/runHazards.ts`, drawn in `src/render/nightline.ts`):
  - Oncoming trains: wait on a rail till you come near, then come down it at you, headlights first, horn
    blowing. Hop off its rail (it hits you once, then it's past).
  - Sweepers: a gate on a gantry sliding across the rails; one rail wide, so one's always clear.
  - Lasers: a red beam across one rail, on and off (flickering before it comes on). Each one leaves a rail open.
  - Culled rails (round the tower): a piece flickers out as you come within 55 m and is gone before you get there.
    Back when you come back to a checkpoint.
- ☑ **More hooks**: four drops now (the boulevard's two-hook swing, the high line's two, the grand drop's three,
  a last one before SPLINE's door), up from two.
- ☑ **Swinging, steadier** (all swinging hooks): the rope takes up its own slack as you fly toward a hook, so it
  catches you at your closest pass, not after a free fall (`SWING.take`). And a hook to swing from locks only
  once it's 2 m over your chest (`LINE.swingAbove`): no more grabbing one level with you and being yanked to a stop.
- ☑ **The city**: about 700 towers drawn along the line with lit windows (kept clear of the rails: well below them
  close in, taller further off); the tower in the spiral with a red light on top; the steel's lamps lower and
  smaller (they were glaring as you passed). The night line's rails can be shown and hidden one by one.
- ☑ **Fixed in passing**: on a grind run you now always ride on along the line whichever way it's going (was
  "north"); the bombers' fairness check works at any heading.
- ☑ Rivet: lines for the turn, the train, the sweepers, the fork, the lasers, the high line, the tower, the culling.
- ☑ Tests (`tests/nightline.test.ts`, rewritten): the route's length and turns; it never comes within 12 m of
  itself; the city stays clear; a rail to be on everywhere; every laser and sweeper leaves one open; hops on
  curves; the train (hits once; hop off and it goes by); a laser and a sweeper (some timings hit, some don't);
  culling; landing backwards on a bend; checkpoints facing on along the line. A bot rides it end to end on the low
  line and over the high line with no falls, crashes or damage, and with the chasers taking 15. 946 tests pass.
  Checked in game: the city and curves, the sweeper, the train on its rail, the lasers, the high line, the
  spiral's approach, the grand drop; no console errors.
- **Still to do:** how it plays by hand: the high line's pace (you crest it at about 14 m/s), whether the lasers'
  timing reads well at speed, and whether the train's warning is long enough.

## Round 180: SPLINE, rebuilt: INFINITY

- ☑ **The fight's on the rails now** (`src/game/spline.ts`, rewritten; `src/render/spline.ts`, rewritten). It was a
  walled yard, on foot, after 2.6 km of never touching the ground. Now its roundhouse opens on the night, and in the
  cinematic SPLINE draws an infinity over the city: three rails in a figure of eight (617 m a lap) that passes 16 m
  over itself. You run off the end onto it, and you're on it till one of you is done.
- ☑ **What it draws at you is what the line taught you**: knots (hop round them, or shoot them undone), lashes (jump
  the low, kneel under the high), its handles burning two rails of the three, the charge (it comes back down your rail
  like a train; from phase 3, again from behind), erased rails (two of three; later all three, to jump).
- ☑ **Hurting it**: shoot off its two gold handles (or outlast it) and it has to draw its own line, a gold rail up off
  the side and over the top. Ride it through its three nodes and it KINKS: right ahead of you, open to shots for 5.5 s
  (boost and you close on it). You can win without firing: it's just slower.
- ☑ **Three phases, then the last line**: 285 m of gold rail climbing 23 m off the circuit and diving back, with
  lashes on it, and SPLINE's head at the end. Ride through it. Miss it and it draws another, half a lap on.
- ☑ **Forgiving where it should be**: a straight jump goes round the bend with your rail; fall and you're back over
  the circuit where you fell (7 damage), the fight still going; go down and you're back in the roundhouse, no
  cinematic. A big capsule on your rail each phase. Your view turns with the bends but leaves your aim alone, and tips
  with the gold line's climb and dive.
- ☑ **The view's smooth** (playtest: shaky, jittery). It wasn't performance: a bend's rail is short straight pieces, and
  your view snapped round up to 2.9° at each joint, 13 times a second. It turns with `railHeading` now (smooth over the
  joints), UltraGuy too; and your view and SPLINE are drawn in between the sim's steps, as he already was.
- ☑ **Rails** (`src/game/grind.ts`): closed ones (no end), and ones with pieces erased.
- ☑ **Faster to draw**: the night line's rails (thousands of meshes) are out of the scene during the fight.
- ☑ In any boss fight, a hint card now sits clear above a three-line radio box (it was half hidden behind it). SPLINE's
  headshot is its new head (`SplineMesh.portrait`).
- ☑ Tests: `tests/spline.test.ts` (its pieces), `tests/splineFight.test.ts` (a bot beats it unhurt, shooting in about
  2:15, never shooting and seeing things late in about 4:00). The night line's tests no longer write logs to an old
  scratch folder (they'd have failed once it was cleared), and slow tests get 30 s (some went over 5 with all running).
- CLIP's missing headshot on the radio: done in round 186.
- **Still to do:** your hands on it: how hard it is (hits are 6; `SPLINE.spacing`, `beam.warn`, `phrases`), how
  long the kink lasts (`kink.time`), whether the camera's right in the bends (`RUN.followFight`). Its music's still
  the old yard's western synthwave.

## Round 181: CUTTING EDGE, rebuilt: the city, cut out from behind you, and EDGE on Grid Square

- ☑ **A new mission from the start** (`src/levels/mission2.ts`): Meridian City, 540 m, one way through. No foundry, no
  hot dog truck, no Black Jared. The avenue, Market Street, the rooftops, a tower lying on its side, the underpass,
  Meridian Plaza (the miniboss), the last avenue, Grid Square.
- ☑ **The cut** (`src/game/sweep.ts`, rewritten; `src/render/cutcity.ts`): a curtain of red light coming up the way after
  you, slower than a run. It hurries when you're far ahead, hangs back when it's on your heels, waits for the plaza,
  and rushes the last avenue. Each section trembles, then slides apart in slabs; scraps hang where it was.
- ☑ **Things in the way** (`src/game/slices.ts`): cuts across the road, blades running down it (low: jump; high: slide),
  cut-through slabs that hold you a second. They cut CULL's machines too.
- ☑ **Life's the budget** (no shield yet): small capsules, vending machines to shoot open, a big one up a side ledge,
  a full patch-up at the plaza, more at the square's gate.
- ☑ **EDGE, two fights in one** (`src/game/edge.ts`, rewritten). First half: get his blade into a live pylon and he's
  SHORTED. He learns the side you dodge to. An Ultra Blast only opens his guard once every 11 s. Half health: he shuts
  down, and cuts the whole city away. Second half: four islands, breakers to throw under him, his fins hunting you,
  double lunges, grids both ways, and mending himself at a pylon.
- ☑ **Bots play it** (`tests/cityBot.ts`, `tests/edgeBot.ts`): the city in 100 to 140 s with a death or so; the fight in
  about a minute using the pylons, half as long again and lost half the time without.

## Round 182: LINE OF SIGHT, rebuilt: RAY's lighthouse, climbed in the dark, and RAY as the great eye in the top

- ☑ **A new mission from the start** (`src/levels/mission4.ts`): the office tower's gone, and its spotters, planks and
  mirrors with it. A lighthouse at the end of a causeway: the well, the gallery, the archive, the reading room (the
  miniboss), the lens room, round the outside, the shaft, the lantern room.
- ☑ **Being seen, done properly** (`src/game/watch.ts`; `src/render/lightcone.ts`, `src/render/lighthouse.ts`,
  `src/seenHud.ts`): what you see lit is what's lit (the light's drawn stopping at cover), an eye under the crosshair
  fills while you're in it, and being caught goes through the shell: 6 life, and an alarm.
- ☑ **Things to do about it:** watchers to break from behind, a fuse to shoot out, a loose beam to turn home on four
  mirrors (one way round does it), a great eye that ticks before it opens, booths to be in.
- ☑ **RAY, three acts and an ending** (`src/game/ray.ts`, `src/render/ray.ts`, both rewritten): stare back when its lid
  opens; hunt it in the dark while it hunts you; everything on; then its last sun, sent back three times.
- ☑ **Bots play it** (`tests/towerBot.ts`, `tests/rayBot.ts`): minding the light, up in 3 min 15 s, caught 8 times, no
  deaths; not minding it, caught 15 times and a death. The fight's about two minutes: played well, won 6 of 6; badly, 3 of 6.
- ☐ **Played by hand**: how dark it is, how fast the eye fills, and whether the mirrors read, all want a person.

## Round 183: the title screen, and the prototype stages gone

Asked for: "let's get rid of the prototype stages and let's make a new animation for the main menu. the whole thing
could use some polish tbh".

- ☑ **The prototype stages are gone** from the game: no PROTOTYPE STAGES, no stage select. Their two levels moved to
  `tests/fixtures/`, as the engine's tests run on them. (Volt's and Tide's own code is still in the sim: CULL uses it.)
- ☑ **A new title scene** (`src/render/title.ts`): UltraGuy on a rooftop, Meridian City at sunset. Every 32 s shutters
  close over the sun and it's CULL's eye: its look crosses the city, taking it down to bare lines, till he puts a
  charged shot in it and the city draws itself back in. Its own scene: about 10 ms a frame where the game takes 18.
- ☑ **Every menu restyled** (`index.html`, `src/menu.ts`): a big slanted logo, plain type with one gold slab on what
  you're on (mouse, keys and pad share it), CONTINUE says where you are, OPTIONS in three groups with proper sliders
  and switches, the pause menu to the side so you can see past it, screens sliding in, sounds, key hints.
- ☑ **The arrow keys and Esc work** in the menus, and PLAY AGAIN's grid goes up and down by rows.
- ☐ **Heard by hand**: whether the menu's two sounds are the right ones, and the right loudness.

## Round 184: DRAW DISTANCE, rebuilt: only what's in the light is real, and FOG forty feet tall

Asked for: "i want you to do revamps for NORMAL, FOG, and CLIP next. power through all three".

- ☑ **A new mission from the start** (`src/levels/mission5.ts`, `src/game/glow.ts`, `src/render/marsh.ts`): shoot a lantern
  and the ground in its glow is drawn; it burns down, and the ground goes with it. The causeway, the drowned village
  (with lights that aren't lanterns: they bite), the ferry, the bell tower out of the top of the fog, the dive, and a run
  with an ember in your hands and FOG behind you. Too long in the dark and it comes for you.
- ☑ **FOG, three acts and an ending** (`src/game/fog.ts`, `src/render/fog.ts`): in the dark, shots go through it; get it into
  a lantern's light. Then it stands up, forty feet of it, over the grove. Then a whiteout, with Pip biting it from inside.
  Then it runs: catch it.
- ☑ **Bots play it** (`tests/marshBot.ts`, `tests/fogBot.ts`), and it's been looked at in the browser.
- ☐ **Played by hand**: how long lanterns burn (`src/game/glow.ts`), and how dark it is.

## Round 185: WHICH WAY IS UP, rebuilt: everything falls with you, and THE PLUMB

- ☑ **A new mission from the start** (`src/levels/mission6.ts`, `src/game/weights.ts`, `src/render/weights.ts`): NORMAL's
  weights lie loose, and when you turn a room they fall too: onto plates, through armoured glass, onto machines (and you).
  THE PLATE, the glass bridge, THE LAP, the long fall down a hall on its end, the lift, and THE HOUSE.
- ☑ **NORMAL, four acts** (`src/game/normal.ts`, `src/render/normal.ts`, `chamber.ts`, `plunge.ts`): turn its hall and drop
  its own weights on it; it turns it on you; climb out and shoot THE PLUMB off its four locks; then the floor goes, and
  you fight it falling.
- ☑ **Bots play it** (`tests/roomBot.ts`, `tests/normalBot.ts`): the fight won 12 of 12.
- ☐ **Played by hand**: whether the turns sit right with your stomach, and how clear it is what'll fall where.

## Round 186: NEAR PLANE, rebuilt: which side of the sheet you're on, and CLIP brought into the world

- ☑ **A new mission from the start** (`src/levels/mission7.ts`, `src/game/sheets.ts`, `src/render/sheets.ts`): sheets that cut
  the world: solid this side (filled in magenta where it's cut), only lines that side, and some of the lines you can stand
  on. Some sweep to and fro; some have a handle: shoot it, and the road (or the tower) draws itself out. Then the edge
  comes on behind you, all the way to the island.
- ☑ **CLIP, four acts** (`src/game/clip.ts`, `src/render/clip.ts`, `island.ts`): a tug of war over one sheet; two sheets and its
  copies (magenta; it's the mint one); it slams the lot in on you and you come out with the CLIP DASH, there and then;
  walls and a cage to dash through; and a last run north over scraps it pastes down as it goes, the edge behind you.
  A big health pickup when the dash comes, and another on the first scrap.
- ☑ **Its cinematic** ends with the sheet coming down between you. **Its headshot** on the radio's there at last.
- ☑ **Bots play it** (`tests/planeBot.ts`, `tests/clipBot.ts`): the level in about 2 min 30 s, no deaths, the edge
  about 20 m behind at its closest; the fight won 6 of 6 in about two minutes. One that won't shoot a handle
  never gets past the road, and one that only shoots at CLIP never gets out of act 1.
- ☐ **Played by hand**: how hard the tug of war pulls (`CLIP.creep`, `CLIP.shove`), how close the edge runs
  (`CLIP.run.edge`; `speed` in the level's `collapse`), and whether the dash explains itself.

## Round 187: SPRING LOADED, rebuilt: he can't jump, so the city throws him; and one ring that always means jump

Mission 1, first roof to tower door, for an UltraGuy with nothing on him but a blaster. VERTEX's fight is as it was.

- ☑ **The rings.** Every hop VERTEX made put out the same lime ring as its shockwave. Now an ordinary landing is a puff
  of dust, no ring at all; and the shockwave that hurts is a low wall of fire, red and white hot, as wide as what
  catches you (`src/render/shockring.ts`). The tower floor's painted rings were lime too: old white paint now. CULL's
  copy of VERTEX (Mission 9) has the red one as well.
- ☑ **Coils** (`src/game/springs.ts`): springs VERTEX sheds. Step on one and it throws you up and over to where it's aimed,
  its way through the air dotted out ahead of you. Lime is always good for you; red never is.
- ☑ **The way** (`src/levels/mission1.ts`, drawn by `src/render/springtown.ts`), about 420 m of it, from 14 m down to 32 m
  up: over the avenue in one bound; the FIZZ sign, that VERTEX knocks down for a bridge; the long roof, with VERTEX
  stomping at the far end and its shockwaves coming down the length of it (what the fight will ask of you, taught
  first); the skylight, that it comes down through with you on it, into the atrium (THE ATRIUM, the miniboss) and up
  again by coils; the site, its girders, a load on a crane's hook, planks that give; and the beam: you on the low end,
  VERTEX down on the high one, and 70 m over downtown to the water tower.
- ☑ **A bot with no tools plays it** (`tests/springBot.ts`): first roof to tower door in about 1 min 40 s, 4 seeds of 4, now and
  then going down once to the atrium's ambush. Every coil lands you where it's aimed however you lean on it.
- ☐ **Played by hand**: how often it stomps on the long roof (`every` in the level's `STANDS`; `SPRINGS.wave`), how hard the
  atrium's ambush is this early, and whether the green ring on the beam explains itself.

## Round 188: SURFACE TENSION, rebuilt: a dive, all of it under water, and THE MASK

You: a fun level whose ideas could be done better; more cavernous; a water level, all but the fight.

- ☑ **Caves** (`src/game/cave.ts`, drawn by `src/render/cavern.ts`): the level says where the hollows are, and the
rock round them's worked out, with nothing left open.
- ☑ **He swims** (`src/game/player.ts`): jump held kicks him up, let go he sinks, slide off the bottom and he jets the
way he looks. Out at the surface a kick's a leap. Only down here.
- ☑ **The way** (`src/levels/mission3.ts`, `src/game/deep.ts`, `src/render/undersea.ts`): the blue hole, straight
down; the Cathedral, a cavern with a submarine in it; the slipstream; the Dry Well, a hall FACE holds the sea out of,
till you shoot its pylon and ride the flood up; the Black, and LURE, whose light looks like a pylon; and FACE's gate,
that only LURE is heavy enough to break.
- ☑ **The fight** (`src/game/face.ts`): two new things. THE ROLL: it shuts tight and comes at you like a ball; get a
pylon in the way and it cracks open. THE MASK: at the end its panels make a face as tall as the hall. It presses a
wall of them down the room with one way through, then shouts, and its mouth's where you shoot. One fortify now, not
two.
- ☑ **A bot dives it** (`tests/diveBot.ts`): 5 seeds of 5, about 2 min 35 s, no deaths.
- ☐ **Played by hand**: how swimming feels (`SWIM` in player.ts), how close LURE keeps, whether the mask's way through
is easy enough to read.

## Round 189: BEHIND EVERYTHING, rebuilt from nothing: the back of the world is wire, and MESH is the floor

You: scrap the whole thing and reimagine it. The echoes, the workshop and the trophy wall are gone.

- ☑ **The wire** (`src/game/web.ts`, drawn by `src/render/web.ts`): sheets you walk on, that roll under you; points to
light, three to a face, and then there's a face to stand on; a knitted wall with one loose thread (Ray Line it, and it
all comes undone).
- ☑ **The way** (`src/levels/mission8.ts`): the crack; the sheet; three walls too tall to jump but off the top of a
swell; a stair up round an upside-down tower, a face at a time; one that comes undone behind you; the knitted wall and
LOOSE ENDS (the miniboss); a sheet with something under it, held up by three pins: shoot them out and it all goes
down, and you with it; and the remake, streets of wire going up either side as you run and undone behind you.
- ☑ **MESH** (`src/game/meshboss.ts`, `src/render/meshboss.ts`), in three acts. THE FLOOR: you're stood on it. It
dips, then comes up where you were as VERTEX, EDGE or RAY; and the middle goes down like a plughole. YOU: thirty-five
feet of wire UltraGuy with your buster, your boots and your blade, that can only be hurt while it's out of breath. A
NET: closing in all round you, with one end loose. Ray Line it, three times.
- ☑ **Bots** (`tests/wireBot.ts`): the way in about 2 min 20 s with no deaths; the fight in about 1 min 50 s, and with
nothing but the buster in 1 min 56 s.
- ☐ **Played by hand**: the timing off the swells, how long a basted face lasts (`basted` in the level), and the net's
speed (`MESH.net`).

## Round 190: OUT OF PROPORTION, bigger (and smaller): SCALE's handles are on everything, and one of them's on you

You: take a crack at expanding the SCALE level, stay in the mech, modernise the level and the fight, and drop the
damages. The dollar tally's gone (the rampage count stays).

- ☑ **Handles** (`src/game/proportion.ts`, `src/render/proportion.ts`): blue's long, red's wide, green's tall, and
anything with one on it can be shot. The swing bridge stretches over the gap; rams on the pitch and down the shops
flatten whatever's in the way; SCALE pulls the end stand up across the football ground, and you let it down flat; the
shops on the main street slam shut across it (time them, or jam them); a lift goes up over the towers.
- ☑ **The express**: the toy train, grown. It whistles, the line lights up, get off it. Enough in the engine and it
comes off the rails.
- ☑ **Small**: SCALE has you in the suburbs. A fifth of the size: the same street, with the houses over your head and
SCALE over the end of it, bringing its own handles down on you. The green one at the far end grows you back.
- ☑ **SCALE watching**: over the rim of the hole, one side then the other, the whole way in.
- ☑ **SCALE** (`src/game/scale.ts`), in four acts. ITS SQUARE: each arm's its own attack (green slams, red sweeps
round, blue's a lance), and break the arm and that attack's gone. TOO SMALL: it shrinks you, and its handles are
hammers; break each while it's stuck. TOO BIG: you both grow till the mountains are at your knees; it falls on you like
a tree and comes at you as a wall, and gets stuck. TREAD ON IT: it can't stop shrinking. Go down and you come back at
the act you'd got to.
- ☑ A bot plays the fight through on one life, all four acts; another that just stands there goes down
(`tests/proportion.test.ts`).

## Round 191: POINT OF VIEW, twice as long: five new ways of seeing, and VANTAGE in four acts

Asked for: more fun, excitement, challenge and puzzles, in a stage that's already loved. So nothing's gone: every bridge,
hall, stone and door is where it was, up to the last island of the colonnade. The new half goes there, before the halves
and the court (src/levels/vantage2.ts; rules: src/game/illusion.ts; drawn: src/render/illusion.ts).

- **The Studio.** Toy blocks that are as big as they look. Pick one up and it never changes to your eye, however far off
  you hold it; let go, and that's how big it is. A little one against a cliff is a step. A great one jammed in a doorway,
  picked up from right across the room and put down at your feet, is a pebble. And a mark on an island you can't get to
  wants something big on it. (Lose one, or leave it where you can't get it, and it comes home.)
- **The Life Class.** Three wooden mannequins that only move when you're not looking, and two marks for them to pose on:
  let them come, and hold them there with your eyes. Then an avenue of six more, faster than you, that wake as you pass.
- **The endless stair.** Up goes on for ever. Down one flight, and you're out at the top.
- **The glass.** A picture frame going ahead of you over the void. Stones are there once you've seen them through it, for
  a couple of seconds.
- **The fold.** A road down out of the sky, folding up behind you, VANTAGE over it: gaps, strikes, a beam to slide under,
  bridges that come together at a glance, and a painted door in a wall you're running at.
- **VANTAGE.** Act 1 is the fight as it was. Then: in bits, with three eyes on the floor and only one that lines it up
  (it snaps together, stunned, and can be hit from anywhere); its court's floor gone to tiles, blue ones that need looking
  at and pink ones that need not, its eye always on a pink one; and last it backs off to the horizon, where it looks
  tiny. So it is. Pick it up, and throw it down. A fresh go starts at the act you got to. It has its own opening shots.
- Bots do every new room, and fail the ones they should fail; one beats the fight on foot in about a minute and a half.

To watch for in play: whether the tile act is too hard (`PENROSE.tiles`), and the fold too fast (`FOLD.speed`).

## Round 192: STRUCK: CULL's level and CULL, rebuilt among the stars

Asked for: the moving panels and the deleted walls, made into a fight out in space that wants spatial awareness, in three
engaging phases; the stare gone; and the level redone. (src/levels/mission9.ts, src/game/cosmos.ts, src/game/panels.ts,
src/game/cull.ts, src/game/cullFull.ts; drawn: src/render/cosmos.ts, src/render/panels.ts, src/render/cull.ts.)

- **The set.** A living room. Walk into the middle of it, and the walls, the ceiling and the sofa are deleted round you.
  There's a ringed planet out there.
- **The panels.** Mint: be in the gap (its strip's on the floor). Amber: jump. Violet: slide. Then a court, from two sides.
- **The picture.** CULL's viewfinder goes on ahead, and the road's only there inside it.
- **The shutter.** An eye the size of a house. It warns, it opens, it burns what it sees. Get behind what's sliding about.
- **The drift.** A street, a belfry, a roof, a boxcar, a jetty, a stair and a bit of reef, with hardly any gravity.
- **CULL, 1: THE PANELS.** It wears six. Nothing gets through them. It throws them: one, then two, then three at once, from
  different sides. When they're all gone it's open.
- **CULL, 2: THE PICTURES.** A ring of it, all round you, and only one's real: the rest are flat. Shoot the right one and
  it's caught. Shoot a wrong one and it goes off. Take too long and it flashes: get behind one of its own pictures.
- **CULL, 3: FULL VIEW.** Its frame hunts you, its edges are rails up to its lens, and the third ride goes in: a glass
  floor over the stars, its iris closing (be in the middle), its panels crossing, and its heart.
- Die, and you're back at the act you'd got to. The stare, Pip's lock and Pip's net are all gone.
- A bot walks the level end to end; another gets CULL to rise; another finishes it in there.

To watch for in play: whether two panels at once read clearly (`CULL.gap`), and how long you get to find it
(`CULL.look`).

## Round 193: champions: a miniboss of its own for every stage

Asked for: the ringed waves were tedious; keep THE BULWARK, and rethink the rest so each is unique to its level, and
isn't a small circle. (src/game/champion.ts and src/game/champs/, src/levels/champions.ts, src/render/champion.ts;
tests/champions.test.ts, tests/champBot.ts.) No ring, no waves. Each has the whole of its ground, bars the way on (not
you in), and settles down again if you walk off. Each has one soft part, and one way of getting it to show.

- **THE WRECKER** (SPRING LOADED, under the skylight): a wrecking ball. Get off its line; it buries itself in the wall.
- **SNIPS** (CUTTING EDGE): scissors as tall as a house, on their points. Jump the blades; its screw works loose.
- **THE INDEX** (VANISHING POINT): what's drawn on its page is what happens next. It claps shut on you, and its clasp's undone.
- **THE RINGER** (DRAW DISTANCE): a bell, tolling rings to jump. Shoot up into its mouth when it swings your way.
- **Z-FIGHT** (the edge): two things after one place. Stand half way between them, and then don't.
- **WINDUP** (OUT OF PROPORTION): a tin robot. Tin in front, a key in its back, and it runs down.
- **TESSELLATE** (POINT OF VIEW): the floor's birds. Half of it flies off; stand on the half that's asleep; hit the gold one.
- **BOBBIN** (BEHIND EVERYTHING): a ball of live wire that can't roll over its own. Lead it across.
- **THE CURSOR** (STRUCK): it clicks, it selects, it deletes, it throws windows; then it isn't responding.
- SURFACE TENSION has none now: LURE's the one. (The Dry Well's waves are gone.)

## Round 194: surfaces: what the world's made of

Asked for: more realism and polish in the surfaces. (src/render/surfaces.ts; src/render/world.ts uses it.)

- Every surface (28 of them) is now worked out from a height map of its own: grooves, grain, pits, bolts, polyps. Out of that come
  its bumps, the dirt in its low places, how shiny each bit of it is and how much of it's bare metal. 256 pixels a metre (it was 16).
- The world's plain floor, wall, block and platform edge are slabs, squared stone, pressed steel and worn paint.
- Big slow stains lie over all of it, so you can't count the tiles.
- Metal and polish reflect the stage's own sky and sun (`skyLight`).
- They're made once and kept: a stage's first load is a tenth to half a second longer, and after that not at all.

## Round 195: a machine or two of its own for every stage

"fighting the same enemies in each level is more an exercise in redundancy than anything." Eleven new ones
(`src/game/kin.ts`, drawn in `src/render/kinModels.ts`), each out of what its stage is made of. All of them show what
they're about to do, do it, and are open for a moment after.

- **JACK** (SPRING LOADED; also POINT OF VIEW, STRUCK): a toy box that hops. Shut, shots bounce off it. Its crank winds,
  the lid flies up and out he comes on a spring; then he's hanging there, and that's when.
- **RIPSAW** (CUTTING EDGE; STRUCK): rolls round you, revs, and cuts straight through where you were. In a wall, it's stuck.
- **PUFFER** (SURFACE TENSION): blows up, then lets every spine go. Between two spines is a place to be.
- **MOTH** (LINE OF SIGHT): comes for your light: flutters, folds, dives.
- **WISP** (DRAW DISTANCE; STRUCK): a flame with no lantern. Goes out, and lights somewhere else.
- **THUMPER** (WHICH WAY IS UP): hangs over your head, then doesn't. A ring where it'll land; a wave to jump after.
- **STUTTER** (NEAR PLANE; STRUCK): only there now and then. It draws where it'll be next before it is.
- **TANK** (OUT OF PROPORTION): clockwork. Lobs shells; a ring shows where each will land.
- **CRANE** (POINT OF VIEW; STRUCK): folds itself into a dart, and sticks in what it hits.
- **NEEDLE** (BEHIND EVERYTHING): sews past you, and leaves its red thread across the way.
- **MOON** (STRUCK): plates go round it. Shoot between them; it throws them, and then it's bare.
- `src/levels/cast.ts` says who's where: every stage has its own mix, and none of the old machines has gone (burrowers
  have moved into DRAW DISTANCE's mud, and there are fewer of the plain drones and hoppers everywhere).
- MESH's picture on the radio had been missing since its rebuild; drawn again.

## Round 196: what the bolts are for

"should we be allowing UG to level up his armor/shield/damage?" Yes: at Rivet's bench, over the upgrades there were.

- **LEVELS** (`src/game/upgrades.ts` TRACKS): ARMOUR (+4 life a level: 28 to 48), SHIELD (+2 bars of the Aegis Shell a
  level: 8 to 18, full again in the same time) and BLASTER (+15% to everything you hit with: up to 1.75 times). Five
  levels of each, 25, 40, 60, 85 and 115 bolts. The gauges round the crosshair draw as many bars as there are.
- **Room to grow**: the price and what a level gives carry on by themselves, so harder bosses later means raising `most`.
  A boss's acts still stop where they stop, however hard you hit.
- **What pays**: a boss 45 bolts (was 20); a champion 25 (was 40, more than the boss after it). Once through is about
  half of everything: you choose; going back to a stage pays again.
- The six upgrades and the suits are as they were.

## Round 197: how the bosses go

"let's consider better boss death cinematics where we can afford them." Twelve of them now end on a film of their own
(`src/game/finale.ts` how long and when; `src/render/finale.ts` what it looks like): in close as it takes the last hit,
round it as it goes wrong, then behind you, watching. Nothing can hurt you; JUMP or fire cuts it short after a second.

- `src/render/takeApart.ts`: whatever a boss is made of, as it stands that moment, cut into pieces and sent off by the
  shader. So it's really the thing you were fighting that comes apart, not a puff of smoke.
- VERTEX winds itself up like a spring, and goes off. EDGE: one white line; he doesn't know yet; then he's in two, and
  then on the wind. FACE goes in, and in, and out. RAY goes up as light. FOG blows away, and it's morning. NORMAL comes
  down on the ground after you, and every face goes the way it faces. CLIP drops out of the world in slices. DEPTH sheds
  its plates. MESH tries to be all of them at once, and is drawn out along one thread. SCALE is every size, then none.
  VANTAGE is a line, then a dot.
- CULL: no more fading to grey. Its light grows, the room you're in breaks up round you, and there are the stars.
- SPLINE's is as it was: its last line, straight through its head, and you're the one riding it.

## Round 198: the story, straightened out

"Take Black Jared out… Rivet mentioning adding springs to the boots… You get the clip dash while fighting CLIP… I just
want consistency and coherence." `docs/story.md` section 1 has the whole thing, start to finish; `src/story/script.ts`
the words.

- Black Jared's gone: his lines, his truck, his portrait. The homecoming's quiet now: Rivet on the radio, cut off in the
  middle of a word, and then a hole. Out on the beach it's Rivet's old tow truck.
- The Spring Boots are the VERTEX BOOTS: it's VERTEX's one point he brings home, and there's something to kick off
  wherever that is. The SPRING COILS upgrade is HIGH KICK.
- Rivet doesn't "fit" what he's been wearing since the fight. The Gravity Boots get their straps taken in; the Clip Dash
  gets a catch put on it. Both work all the while (they used to stop working till the bench).
- A thread from each mission to the next: CULL's parts list; RAY was its eye; blind, it takes Pip; Pip was listening.
- CULL plays back DEPTH, not VOLT (who isn't in this game); the cores it calls in are the ones you've met.
- Rivet says how he knows its name.

## Round 199: machines, built as machines

- A kit for armour (src/render/armour.ts): bevelled plate, worn paint, pistons, hoses, bolts, glass. Every machine of
  CULL's is made with it, with legs that step and joints that bend.
- FOG is a drowned thing in a hood, Pip caged in its ribs, forty feet of it over the grove. CULL is a camera with a
  real lens, an iris, barn doors it scowls with, and two hands to frame you in.
- VERTEX, EDGE, FACE, DEPTH, RAY, SPLINE, NORMAL, SCALE and CLIP the same: plate over frame, and what works them showing.

## Round 200: the long way round, again

- The world runs out of paint (src/render/flight/unmade.ts): square by square, sea, cliff and sky, along the end of the
  coast. The sky was always a box with pictures on.
- A sea, cliffs, clouds; the Collector to fly through and bring down (src/render/flight/ship.ts); two whales.
- The backface is a city painted at the bottom and only lines at the top; blocks drop into the lane.
- The pipeline is eight-sided, each stage in its own way. The void is full of places you've been.
- Every third ring makes the guns better: both wings, then hyper. A crash costs a step.
- The glider, the machines and SKYBOX rebuilt.

## Round 201: OUT OF PROPORTION, at speed

- It was slow: half a kilometre at 5 m/s, past machines that came up to your ankles. The walker runs at 10.5 now, quick
  boosts eight metres any way you like (slide), skates while you keep it held, and boosts up faster on fuel that's back
  almost as soon as you land. Boosting into a machine runs it down.
- Guns: the cannon reloads quicker; twelve rockets every three seconds, shared out among up to six marks (brackets).
- The machines are your size (`Level.grown`): two to two and a half times what they were, fewer, tougher. CULL's built
  walkers too (STRIDER, src/game/kin.ts): it boosts out of your sights, and it's open while its vents are.
- SCALE's hammers: the shadow stops sooner, the ring waits a beat and rolls slower. A test plays it at a run, no boosts.
- The green place above the sky: the countryside's ground, going on over the street you're small in. It's gone while
  you're off in the other places, and the boosters have a ceiling.

## Round 202: DEPTH OF FIELD, rebuilt

Asked for: push the portals further, and make it more fun. Out: the scrub fields, the two-plate rooms, most of the
carrying. In (`src/game/sorter.ts`; the level's in `src/levels/depthworks.ts`, room by room):

- **Flying.** Flung along faster than 12 m/s you're half as heavy, so a fling goes 50 m. Falling at a viewport in the
  floor you're drawn in to the middle of it. In the air, hold aim: everything slows (2.6 s of it, back on the ground).
- **What else goes through:** machines' shots (they come out yours, and turn for a machine), machines on foot (they come
  down hard, on whatever's there), sorting light, and panels that move take what's on them along.
- **Gates:** by a beam on an eye, or by the room being empty. They stay open.
- **The far plane:** the collapse from the edge of the world, at 4 m/s, with three ways on to put up at a run.
- **REJECTED**, its champion: a rubber stamp. Get it to stamp on a viewport.
- **DEPTH** in three acts (6 hits): cubes; its own light into the lens on its back; you, at 25 m/s or better.
- It goes from pale to black as you go in (`Block.tone`).
- Dead ends looked for: from either deck in the Sort, with nothing up, there's a panel you can see to get back by.
- Tests: `tests/depthworks.test.ts` solves every room, REJECTED and all three acts with the controls you have. 997 pass.
- **Still to do:** your playtest: whether each panel's easy to find; the far plane's speed; how long DEPTH's line follows
  you; whether 25 m/s takes too many times round. It has none of its own machines (`src/levels/cast.ts`), just plain ones.

## Round 203: THE UNFOLDING, unfolded

The Prologue, rebuilt (`src/levels/prologue.ts`, `src/game/unfold.ts`, `src/render/unfold.ts`). What happens, and why, is in
`docs/story.md`. What's new underneath:

- **The page:** seen from 67 m off through a 9 degree lens at 216 rows of pixels, so it's flat; the fold widens the lens, comes
  in and sharpens. It teaches going, jumping, firing and sliding before there's a camera to think about.
- **Sections** come up when you reach a line; machines in them wait till they do.
- **A shy collapse** (`CollapseSpec.shy`): the world's edge only comes on while you're not looking at it.
- `tests/prologue.test.ts` plays it, first step to Rivet's door, with the controls you have.
- **Still to do:** your playtest: how fast it comes up the street (5.4 m/s), how long the shutters take (5 and 6.5 s).

## Round 204: how hard, how bright, and whose

- **EASY, NORMAL, HARD** (`src/game/difficulty.ts`): picked when you start a file, changed whenever you like in OPTIONS. It
  leaves the fights as made: what changes is what a hit takes (half, or half as much again), how fast their shots fly, how
  fast the world's edge comes after you, and, on EASY, how hard you hit. HARD's machines take no more shooting.
- **COMFORT**, in OPTIONS: SCREEN SHAKE, 0 to 10. REDUCE FLASHING: every light that blinks goes through
  `src/render/calm.ts`, so nothing blinks more than two and a half times a second; the glow and the flashes over the whole view
  are dimmer. COLOUR HELP: RED, GREEN or BLUE, whichever's weak; it moves the whole picture's colours, and the HUD's.
- **Three files** (`src/save.ts`): NEW GAME asks which; LOAD GAME shows once another has a story in it. Old saves are FILE 1.
- `tests/comfort.test.ts`.
- **Still to do:** your playtest, on NORMAL; then a look at whether EASY's easy enough and HARD's worth it.

## Round 205: every level, quicker

Each level measured at up to eight places (1600x900; the time the machine spends on a frame, not counting the graphics
chip), before and after:

| | before | after | things drawn, before | after |
|---|---|---|---|---|
| The night line | 10.8 ms | 3.6 ms | 2977 | 284 |
| OUT OF PROPORTION | 10.3 | 7.5 | 2092 | 1589 |
| SURFACE TENSION | 9.2 | 5.5 | 2125 | 913 |
| DEPTH OF FIELD | 7.9 | 4.4 | 2040 | 1140 |
| EDGE's street | 7.4 | 3.7 | 1699 | 920 |
| SPRING LOADED | 7.3 | 4.0 | 1863 | 907 |
| The Hauler | 6.8 | 3.4 | 1412 | 880 |

At a quarter of this Mac's speed, all but OUT OF PROPORTION (30 ms at its busiest) and SURFACE TENSION's first cave (19) are
inside the 16.7 ms that 60 a second needs. What did it:

- **`src/render/stills.ts`:** what stands still is gathered into a few big meshes when a level's settled, and let go again if
  it ever moves, hides or changes. Checked against the old way, pixel for pixel, at up to four places in every level.
- **`src/render/quick.ts`:** what's hidden isn't worked out; and there are always eight lamps, whichever matter most, so a
  light going on doesn't make every shader again (that was a 0.1 to 1 s stall), and a pixel's never lit by 25.
- Shaders are made ready as a level loads. Shadows are drawn once a frame, not once for each view. In third person the
  first-person arm's pass isn't drawn at all. Machines leave off the rivets too small to see from there.
- **AUTO RESOLUTION** (`src/render/sharp.ts`), in OPTIONS, on: fewer pixels if the graphics chip can't keep up, back when it can.
- **Not measured:** a real weak machine. The numbers are this Mac, slowed down; its graphics chip can't be.

## Round 206: home changes as you win

Before, home was the same after CULL as after EDGE: eight blank circles for a trophy wall, an empty beach, and Rivet's same
six lines. Now (`src/game/home.ts`; words in `src/story/home.ts`):

- **The trophy wall** is real: a piece of all fourteen, that you hang up yourself. The last one up has the light on it.
- **Eight neighbours** come to the beach, one for each place you sort out: DOT from the QUIK MART (she's in HOMECOMING first),
  CORAL, WICK, MILES, REED, PLUM, the MAYOR (still settling) and PERCY. Each has a first conversation, more after, and an ending.
  The camp grows with them: a stall, a fire, a tent each, a telescope, an easel.
- **The time goes on:** bright, gold once Pip's back, night once you've been to the edge, and the morning after CULL, with
  bunting and everybody there.
- **Rivet and Pip** talk about what's just happened: one thing each time, after every mission.
- **Things to do:** hide and seek with Pip (ring the bell; it's found by looking at it; medals and bolts), a beach ball to
  keep up (x10 and x25 pay), and a radio that gets the music of everywhere you've been.
- **HOMECOMING:** what's left of the street is out, with torches, looking at the rest of it so that it stays.

## Round 207: THE BACKS OF THINGS (the ending, and the credits)

- **The desk** (`src/levels/finish.ts`, `src/play/ending.ts`): out of CULL's lens and into the white place where it was all
  drawn. A desk, seen from behind; a page, *the backs of things: not needed*; and CULL, a lot smaller, who did what it said.
  Turn it over: *...yet!* A lamp comes on, and the chair turns, and there's nobody in it.
- **The credits are played** (`src/game/credits.ts`, `src/render/credits.ts`): on the Hauler's back ramp with Rivet, Pip and
  CULL, sixteen places go by behind you, blank as paper. Look at a thing (or shoot it) and the colour runs out over it; keep
  going and it's a tune. What you miss goes by, till CULL, from FOG on, starts looking too. The sky comes in as you go. About
  two minutes; TAKE US HOME, behind you, skips it.
- **The photograph**: Pip takes it, and it's yours: what was on screen, with who was where. (It's the one on the trophy wall.)
- **After**: CULL sits on a log at the edge of the water on the Hauler's beach, looking at it. You can sit with it.
- Gone: the old crawl over the backface, and `src/render/finish.ts`.

## Round 208: twelve tunes for twelve champions, and what places sound like

- **Every champion has a theme** (`src/game/score.ts`), played live by a synth band in the game (`src/band.ts`), no files:
  the WRECKER's clanks, SNIPS's tango with blades in it, THE INDEX at a harpsichord, THE RINGER tolling once a bar, Z-FIGHT's
  one tune twice, WINDUP's march that runs down, and so on; THE BULWARK and LURE too. Half beaten, it speeds up by a tenth and
  piles on; beaten, it stops on one big major chord, and the stage's own music comes back. Measured against the recorded
  tracks: -10 to -14 LUFS, as they are. (Tests: whole bars, on the chord at the front of each.)
- **Places** (`src/ambience.ts`): wind on the roofs, frogs in the marsh, a clock in the lighthouse's library, the sea and the
  odd gull at home. Quiet, and pushed down in a fight.
- **The mix** (`src/play/soundscape.ts`): music goes behind a door under water, paused, in FOCUS and with his hands over his
  eyes, and steps back when somebody's talking.
- **Still to be made:** nine stages have been rebuilt since their recorded tracks were made. Briefs for new ones are in
  `scripts/music.mjs` (`new_mission1` to `new_mission8`, `new_ending`); it needs the ElevenLabs key. Each is switched to as it's
  made (`src/newMusic.json`); till then the old ones play.

## Round 209: HATCH, the Depth Works' own machine

- Every stage had a machine of its own but DEPTH OF FIELD. **HATCH** is a hole that flies: whatever goes in the front of it is
  gone. It opens another hole beside you, its fist comes out of that (its ring and its line show where; it's aiming till just
  before), and then its arm's stuck through for two seconds: hit it then, from anywhere. Or go round it, or put something of
  its friends' through its back with your viewports.
- Its fist hits whatever's there: stand so that's one of the others. One in Returns, one down on the gallery's floor. It comes
  down to your level: there's no blaster in there, so EDGE's blade has to reach.

## Round 210: main.ts and sim.ts in pieces

- `src/main.ts` was 7,600 lines; it's about 500: it starts things and runs a frame. The rest is in `src/play/`, a file for each
  thing it did, and what every event looks and sounds like is in `src/play/cues/`, by where it happens.
- `src/game/sim.ts` was 6,500; it's about 1,900. The parts of a step are in `src/game/sim/`, as functions of the sim.
- Moved whole, by a script, not rewritten. Checked: every test; every chapter loaded and run on screen; and the old sim and the
  new run side by side with the same random play in every chapter but the sortie (which has its own), the same all the way.
- Something that several files change (`shake`, `hitStop`...) is on `view` (`src/play/stage.ts`); anything else has one owner,
  and a `set...` beside it for the odd change from elsewhere.

## Round 211: solid furniture, and stairs you walk up

- **Nothing to walk through:** the shelves, lockers, crates, console and truck at home, the lampposts, dumpsters, cafe tables
  and planters in the streets, the shop's furniture, braziers, gravestones, boulders, palms... about 200 of them, and anybody
  standing about (not Pip). They stop *you* only: shots, machines and bosses go by as they did, so no fight's changed. If
  you're ever in one, it lets you out. `src/game/dressing.ts`; the boxes are `src/levels/dressing.json` (move a prop, move its box).
- **Stairs:** RAY's shaft (all the way to the lantern room), FOG's bell tower, CLIP's clock tower, EDGE's underpass, FACE's
  tunnel and the corners of its dome, VANTAGE's two stairs, NORMAL's folly, the dunes at home: all walked, no jump in them.
  Still jumps, on purpose: anything with a drop between (the ledges round the outside of the lighthouse, FOG's boards, CLIP's roofs).
- He keeps his feet on them going down too, and the view goes up and down them smoothly, not a step at a time.
- A map can ask for its steps to be eased: `ease` in a grid level (`src/game/gridLevel.ts`).
- The rest, gone over after: the submarine's stern and the rocks round FACE's pylons, the ribs up DEPTH's hall, the chains and
  the wall machine's ribs in MISSION 6, the railway tunnel's posts in the toy town. Nothing on the night line, or in
  BEHIND EVERYTHING or POINT OF VIEW, needed it.
- Soft on purpose: coral and weed (they're growing), the toy town's trees, cars and fences (you're a walker: you tread on
  them), the rails you grind, VANTAGE's bits of stair before they line up.

## Round 212: THE SKETCHBOOK (after the ending)

- Once CULL's done there's an easel by it on the beach. In the book: every boss you've beaten, to fight again as it was or
  **EX**, and **SURVIVAL**. Times are kept, with a star for not being hit. None of it touches the story's save.
- **EX** is new. The same fight, 8% quicker (16% near the end), hits take 15% more and yours do 20% less, and three patterns
  of its own drawn on top (`src/game/ex.ts`): the first at once, the second soon after, the last under 60%. SPLINE has three
  new phrases on the rails instead (zip, crossfire, hopscotch); SKYBOX opens three tiles at once, its horizons come in
  blinds and its net rushes twice. EX FACE has three pylons up.
- **SURVIVAL** (`src/game/survival.ts`): machines, machines, a boss, and round again, on one life, in a ring CULL's drawn
  (`src/levels/sketchbook.ts`). Bosses in their own places, any you've beaten but SCALE and SKYBOX; EX from the fourth on at
  a toss-up, from the seventh always. One of three things to pick after the first round of each set, and after a boss.
- **Pays:** bolts, and two suits that aren't for sale: INKED (everybody EX) and PAPER (round 12).
- **To tune by playing:** all the numbers are in `EX` and `SURVIVAL` at the top of those two files. Bots proved every pattern
  can be dodged and every round cleared; how hard it *feels* wants a person.
- Jacks go round what's in their way now (they used to hop at it for ever), in the campaign too.

## Round 213: the crane, the hatches, LURE behind you, and LOADING

- **DEPTH OF FIELD, the panel on the crane** (the Sort's second crossing): the panel you walk into stands at the far end of the
  island now, next to the crane, facing you: so what's in the viewport on it is what the crane's over. Lamps on both go green (and
  an arrow comes down) once it's over the next island, and where you'll land lights up. It stays there longer. Rivet says it
  plainer, and again if you've been stood there a while (`src/play/nudge.ts`).
- **No way round it:** you could put a viewport on the panels for the pit past it from there. There's a hood round the one over
  the second island, and that island goes down as far as the pit.
- **Belts:** every one goes in and out of the walls by a hatch, dark inside, rubber strips in the top. What's on them fits (square
  to the belt, no bigger than the hatch), none of them cross, and nothing hangs down through one.
- **LURE** goes as far up the tunnels as you've got, never past you, and leaves its line for you when you're near. Over a bite, it
  drops back. It's out in the last hall only once you are.
- **LOADING** (`src/play/loading.ts`, `src/render/ready.ts`): over everything, whenever you go anywhere. Behind it the place is built,
  its pictures, shapes and shaders sent to the graphics card, all of it drawn once (bosses too), and it's off when frames run evenly.

## Round 214: the machine room (DEPTH OF FIELD, the door marked 04)

- It couldn't be done as meant. The two gun posts stood too far back on their ledges to see you, so they hardly ever fired, and
  sending their shots back is the only way to be rid of them. They're at the front now, and see the whole room (`sees` on a
  spawn), but not the way in, which has something to stand behind.
- The pale panels stand 2 cm out of the floor, and machines on foot stopped dead at the edge: only hoppers could ever go down a
  viewport. To a machine they're flush now (`flush`), here and in every room, and a viewport in the floor draws one in (`DRAW`).
- It says what it wants: a lamp over the door for each machine, "8 MACHINES LEFT", arrows from the ceiling panel down to the hole
  (green once there's a viewport on it), Rivet plainer, and a reminder for whichever's left. One for the cube's belt, too.
- **No way round it:** falling down that hole you could see the panel at the end of the cube's belt from underneath. Walled in.

## Round 215: twice as quick to draw (CLIP and MESH stuttered; everywhere gains)

- Most of a frame wasn't the game: at a sharp screen's size, 27 ms of 33 went on the outlines and the glow, which went back into a
  smoothed picture twice. Now (`src/render/post.ts`) the world's drawn into one, once, and the outline, the glow and COLOUR HELP go
  on in one pass on the way out. The cannon (first person) still has a second. Two samples rather than four on sharp screens; the
  canvas itself isn't smoothed as well. CLIP's and MESH's fights at 2880x1800: 35 ms a frame, now 16.

## Round 216: FLIPSIDE, a card game (Triple Triad, with everybody in it)

- **What it is.** Dot's card table, out from her stall on the beach by the Hauler: press USE. Nine squares, five cards each, a
  number on each side; the bigger number turns the other card over. Rules in `src/game/flipside.ts` (the usual ones, and SAME,
  EDGES, PLUS, COMBO, ELEMENTS, RANDOM, SUDDEN DEATH), no drawing or DOM in it.
- **66 cards** (`src/game/cards.ts`): every machine, miniboss, boss and neighbour, Pip, Rivet, CULL, UltraGuy. Levels 1 to 10;
  level 7 and up are one of a kind: whoever wins yours has it, and it can be won back.
- **Eleven to play** (`src/game/players.ts`): Dot from the start, the rest as they turn up. Each has house rules, a way of
  settling up (one card, by the difference, as it lies, all five), and thinks so far ahead (`mind`: `ahead` turns, `slip` how
  often it plays its second choice). To make one easier: more `slip`.
- **Cards from the field**, once you've sat down at the table: one machine in 14 leaves its own (`DROP`); minibosses and the
  LURE always do. Bolts for a win: 10 the first time, then 2. All 66 found: a suit, DEALT.
- **The arena** (`src/render/cardTable.ts`), pages and words over it (`src/cardPages.ts`), playing it (`src/play/cards.ts`),
  what they say (`src/story/flipside.ts`). Mouse, keys or a controller. Leaving part way counts as a loss (it asks).
- **Making the pictures again** (when a model changes): they're drawn from the game's own models. With the dev server on and
  a level loaded, in the browser's console:
  `const A = await import('/src/render/cardArt.ts'); (await A.cardSheet(__ug.renderer)).toBlob((b) => open(URL.createObjectURL(b)), 'image/webp', 0.9)`
  and save what opens as `public/cards.webp`. A new card goes on the end of `CARDS`, so the others keep their places.

## Round 217: BOSS RUSH, the TUESDAY CUP, PHOTO MODE; FLIPSIDE evened out

- **BOSS RUSH** (`src/game/gauntlet.ts`), in the Sketchbook once you've beaten three: everybody you've beaten, in the order you met
  them, on one life. You get back 40% of a full life between them. Gold's 75 seconds a boss, silver 120 (`MEDALS`). 6 bolts a boss, 60
  for all of them.
- **THE TUESDAY CUP** (`src/game/cup.ts`), at Dot's card table once seven of them are about: eight of you, knocked out. Nobody
  keeps anybody's cards, and no draws. The games you're not in are really played. Win it: 40 bolts, a good card you haven't got,
  and the cup stands on the table.
- **PHOTO MODE** (`src/play/photo.ts`), off the pause menu (not in the glider, nor on the page): fly the camera, zoom, tip it, him in
  or out, six ways to print it, and save the picture. Keys, mouse, a controller, or buttons to press on a phone.
- **FLIPSIDE:** RIVET and WICK beat a sensible player far more than they lost. They slip more now, and CULL a little more. Over 120
  games each against a hand of about their level (won/lost/drew): Wick 28/29/43, Rivet 33/38/29, CULL 36/64/0.
- **A film** (`art/film`): the game's own places and bosses, lit and shot again in Blender. `art/film/README.md` says how.

## Round 218: somebody daft at the keys

- `tests/monkey.test.ts`: random input from checkpoints on every level. Never a crash, never in a wall, out of the world, or anywhere there's no
  way out of. Left running for hours of play it found one: slide under something low with no way on, and you were pushed at the wall for good.
  Now, up against something, a slide goes whichever way you push.
- The same at every boss, plain and EX: nothing breaks.
- LOADING waited for 90 frames before it gave up on a place running smoothly: up to 40 seconds on a slow machine. Four seconds of trying
  now (`LOADING.longest`).

## Next

<!-- Add notes here as you play. -->
