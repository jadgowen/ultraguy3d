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

## FOG (Mission 5): ☐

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

## NORMAL (Mission 6): ☐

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

---

## CLIP (Mission 7): ☐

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

---

## MESH (Mission 8): ☐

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

---

## CULL (Mission 9): ☐

**What's wrong**
- A great, great fight. It just needs more reason to keep moving.

**Plan**
- **Area-of-effect attacks on the platforms:**
  - tiles or zones marked a moment ahead that then hurt, collapse or are deleted;
  - more of them as the fight goes on, so you're always moving.
- **Check** how they combine with the floor changing under you, so there's always somewhere safe to get to.
- Keep everything else.

---

## Next

<!-- Add notes here as you play. -->
