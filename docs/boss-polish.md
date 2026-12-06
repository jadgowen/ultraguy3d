# Boss polish plan

Notes from playing through, in the order to build them: the weapon first, then one section per boss. Each section has what's wrong (in your words, tidied up), then
the plan for fixing it. New notes go at the end of the list as they come in.

**Status:** ☐ not started · ◐ in progress · ☑ shipped

---

## Step 1: the blaster becomes an automatic laser rifle (a game-wide change): ◐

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
of every boss's health being raised. The Edge Blade moved to the mouse side buttons (R stays). **Still to do:**
your playtest of the feel, then the per-boss balance pass.

---

## VERTEX (Mission 1): ☐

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

---

## RAY (Mission 4): ☐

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

## EDGE (Mission 2): ☐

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
