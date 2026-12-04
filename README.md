# Ultraguy 3D

A first-person follow-up to Ultraguy. TypeScript + Three.js + Vite, built in rounds like the 2D game.

Live at https://jadgowen.github.io/ultraguy3d/. `npm run deploy` builds (typecheck, tests, Vite) and
force-pushes `dist/` to the `gh-pages` branch, which GitHub Pages serves.

```bash
npm install
npm run dev      # http://localhost:5174 (5173 is left for the 2D game)
npm test         # Vitest
npm run build    # typecheck + tests + static files in dist/
npm run deploy   # build, then publish dist/ to GitHub Pages (needs an origin remote on GitHub)
npm run models          # rebuild the placeholder hero (art/models/; add -- --use to make it the game's)
npm run blender:v2      # rebuild Ultraguy's model, art/blender/ultraguy-v2.blend, from its scripts
npm run blender:export  # export it to the game's hero model, then check it
```

## Controls
The title screen has START (a new game: the opening crawl, then the Prologue), CONTINUE (back to where the story's up to),
PROTOTYPE STAGES (the stage select with the first rounds' Volt and Tide stages) and OPTIONS (music and effects volume, mouse or touch look speed, field of view,
third person view, left shoulder, invert look, aim assist on phones, erase save, and CONTROLS: every key rebindable, two per action, with the mouse, pad and touch layouts listed). Esc (or the II button on phones) pauses: RESUME, OPTIONS,
RESTART STAGE (or CHAPTER), STAGE SELECT (or TITLE SCREEN in the story). E (Y on a pad, WPN on a phone) talks to
someone or uses something in reach; in a conversation any press moves it on.

Keyboard and mouse (the default keys; change them in OPTIONS > CONTROLS): WASD move, mouse look (click to lock the pointer; drag to look where it won't lock), Space jump (hold for
higher), click or J fire (hold to charge the Ultra Gun, let go to fire), Shift or C slide, Q / E or the mouse
wheel or 1-9 switch weapons, hold Tab for the weapon wheel (time slows; move the mouse toward a weapon and let
go), V first / third person, X swap shoulders (third person), M sound on/off, Esc pause.

Game pads (any the browser maps to the standard layout: Xbox, PlayStation, Switch Pro...): left stick
move, right stick look, A jump, RT or X fire (hold to charge), B or L3 slide, LB / RB weapons (RB swings the Edge Blade and LB fires the Ray Line once you have them; hold LT for
the wheel and point the right stick), Back first / third person, R3 swap shoulders, Start pause. In the
menus: D-pad or left stick, A, B, Start. Aim assist and rumble as on phones; CONTROLLER LOOK SPEED in
OPTIONS. (Browsers don't count a pad press as a click for starting sound: click or press a key once.)

Phones and tablets: a stick appears under your left thumb wherever you touch; drag anywhere on the right to
look; FIRE (hold to charge, drag on it to aim), JUMP (again in the air to double jump), SLIDE, WPN (next weapon)
and II (pause). Aim assist bends shots a few degrees toward an enemy near the crosshair and slows looking
over one. The game goes fullscreen and asks for landscape when you start.

## Layout
- `src/game/`: pure game logic, no Three.js, so Vitest can run it in Node.
  - `collision.ts`: box collision (axis by axis, in sub-steps so nothing tunnels), ray-vs-box, segment-vs-sphere.
  - `player.ts`: movement with a platformer feel: snappy run, air control, variable jump height, coyote time, jump buffer, and the slide (low and fast; fits through 1 m gaps, won't stand up under one). All numbers in `TUNING`.
  - `shots.ts`: visible pellets, three on screen at once, aimed from the arm toward whatever is under the crosshair; the charge shot (`CHARGE`: half charge 2 damage, full charge 4 and blasts through what it destroys).
  - `enemies.ts`: drones (hover, eye glows, then fire a slow pink shot) and hoppers (chase on foot, hop, won't walk off ledges, bounce off after hitting you). All numbers in `DRONE` / `HOPPER`.
  - `pickups.ts`: health capsules, placed or dropped by enemies (small +4, big +10).
  - `sim.ts`: the whole game state and one fixed step: damage, blinking invulnerability, knockback, pits, checkpoints, death and respawn. Reports events (`fire`, `hurt`, `enemyKilled`...) for main.ts to show.
  - `level.ts`: the level type (boxes, spawn, pit depth, checkpoints, enemies, pickups, doors, goal) and the hand-built PROVING GROUND the tests use.
  - `gridLevel.ts`: builds a level from a text map (below).
  - `doors.ts`: shutter doors: roll up as you walk up, shut and lock once you're through.
  - `boss.ts`: what bosses share (health, the intro, dying, weaknesses: as in the 2D game, a boss takes 4 from
    its weakness weapon and 1 from any other boss weapon; `BOSS_DEFS` has each one's weakness and reward), and
    VOLT, the Tesla Knight: warps around his room, throws fans of electric orbs, and marks where
    you stand for lightning that falls a moment later. Faster with more orbs at half health; shots glance off
    for a moment after each hit. Weak to the Saw Blade (not in the game yet). All numbers in `VOLT`.
  - `tide.ts`: TIDE, the Leviathan: swims an oval round his pool under the water, rears up to spit fans of
    bubbles, and lights a line across the water before he lunges along it at your height. Weak to the Spark Ring.
  - `camera.ts`: the third-person camera: over his shoulder, turning with the mouse as in first person, pulled
    in short of any wall or ceiling between it and him.
  - `bubble.ts`: BUBBLE BOMB, Tide's weapon: bounces along the floor and bursts on what it touches, splashing
    what's close by; floats up in water.
  - `weapons.ts`: the Ultra Gun and the eight boss weapons (ids and names from the 2D game), energy, switching.
  - `ring.ts`: SPARK RING, Volt's weapon: a ring of sparks circles you, blocking shots and zapping what it
    brushes; fire again to throw it.
- `src/levels/`: the stages. `stage1.ts` is CIRCUIT CLIFFS (Volt), `stage2.ts` SUNKEN REEF (Tide); `index.ts`
  lists them with their place on the stage select. Terrain can include `water` (swim in it: jumps go higher,
  falls slower); a stage can set its own colours (`theme`).
- `src/render/hero.ts`: Ultraguy in third person: the rigged model from `public/models/hero.glb` once it loads,
  or a simple one built from shapes (until then, if the file won't load, or with `?model=simple`).
- `src/render/animator.ts`: plays a rigged model: picks the clip from what he's doing, crossfades, layers
  shooting and flinching on top, and in code aims the cannon arm, recolours him and glows the barrel.
- `src/render/modelContract.ts`, `docs/models.md`: the art contract (bones, clips, materials, size, facing,
  where the cannon must be). `tests/models.test.ts` checks every model in `public/models/` against it.
- `art/hero-model.mjs` (`npm run models`): builds the placeholder hero as a real rigged model with keyframed
  clips, so the pipeline works end to end before real art arrives.
- `art/blender/`: `ultraguy-v2.blend`, Ultraguy's model, built by `make_v2.py` and `v2_clips.py` from the 2D
  sprite's look; `ultraguy.blend`, a simpler starter file (`make_starter.py`); `export_hero.py` exports to the
  game; `render_views.py` renders turnarounds and poses. See docs/models.md, "Working in Blender".
- `src/render/`: Three.js. `world.ts` builds lit, world-aligned tiled blocks, sky, a sun whose shadows follow you, shutter doors and the goal; `viewmodel.ts` is the arm cannon (drawn in a second pass so it never clips into walls); `effects.ts` has pellets, drones and particles.
- `src/main.ts`: runs the sim at a fixed 120 Hz, turns its events into particles and banners, draws.
- `src/input.ts`, `src/hud.ts`: keyboard/mouse with pointer lock; DOM HUD (life, weapon energy and boss bars, weapon card, weapon wheel, crosshair, FPS, enemy count).
- `src/audio.ts`: music and sound effects (Web Audio), plus a synthesized charge hum. M mutes (remembered).
- `public/audio/`: the 2D game's ElevenLabs-generated tracks and effects that this game uses (copied from
  `ultraguy/public/assets/audio`; make more there with its `npm run audio`, then copy them over and add the
  name to `SFX` or `MUSIC` in `src/audio.ts`). A missing file just stays silent.
- `src/gamepad.ts`: game pads (PadReader is plain logic, tested with made-up pads).
- `src/menu.ts`, `src/settings.ts`: the title, pause and OPTIONS screens; settings in localStorage (`ultraguy3d.settings`).
- `src/touch.ts`: phone controls (TouchState is plain logic; mountTouch wires the DOM).
- `scripts/deploy.mjs`: `npm run deploy`, the same GitHub Pages publish as the 2D game.
- `src/save.ts`: the weapons you've won and the bosses you've beaten, in localStorage (`ultraguy3d.save`; delete it to start fresh).

In dev builds `window.__ug.sim` is the live game state (`__ug.renderer` and `__ug.scene` too), `__ug.start()` starts without pointer lock,
and `__ug.debug.input = { moveZ: 1, firePressed: true }` fakes input (handy for automated browser checks).

## Writing a level
A stage is a top-down text map, one character per 2 m cell, north (forward from the spawn) at the top.
See `src/levels/stage1.ts`. The legend has two parts:
- `terrain`: what a cell's column holds, as boxes from `bottom` to `top` metres. The first box is what you
  stand on; an empty list is a pit. Ceilings and lintels are extra boxes higher up.
- `things`: something standing on a terrain character (`on`): `spawn`, `checkpoint`, `door`, `goal`, an
  `enemy` (`drone` floats `height` metres up, 3 by default), a `pickup`, or a `boss`. The boss sleeps until
  the door to its room locks behind you, and warps between that room's floor cells.

Matching cells are merged into as few boxes as possible. A row of door cells becomes one shutter.
Mistakes (uneven rows, unknown characters, no spawn) throw with the row and column.

## Rounds
1. **A room to run and shoot in**: arena, steps and a ledge, a pit run over floating platforms, arm cannon, practice drones, health bar (pits cost 7 of 28).
2. **Enemies that fight back**: shooting drones and hopping chasers, damage with knockback and blinking, death and respawn at a checkpoint, health capsules (placed and dropped), AREA CLEAR when all nine are down.
3. **A real stage**: the text-map level format, CIRCUIT CLIFFS (courtyard, terraces to a high walkway, a pit run under drone fire, a low corridor), checkpoints, a shutter door that seals you in, and a goal crystal (STAGE CLEAR) where the boss will go.
4. **The first boss**: VOLT behind the shutter (name card, his bar fills, then the fight), the SPARK RING for beating him (saved between visits), weapon energy and blue weapon capsules, the arm recoloured per weapon, Q/E/1-9/mouse-wheel switching and the Tab weapon wheel.
5. **Charge, slide, sound**: hold fire to charge the Ultra Gun (glowing, flashing arm and a rising hum; the full charge blasts through what it destroys), the slide (with a low duct in Stage 1's corridor to slide under), and sound: the 2D game's power-plant theme on the stage, its boss theme for Volt, the victory jingle, and effects for everything.
6. **Title, menus, phones**: a title screen over a slow camera orbit (with the 2D game's title theme), pause and OPTIONS menus with saved settings, touch controls with aim assist, and a GitHub Pages deploy script.
7. **The stage select and Tide**: a 3x3 stage select (stages you've cleared show CLEAR; the other six bosses wait as COMING SOON), SUNKEN REEF with Mega Man-style water (a flooded hall you jump higher in) and its own colours and music, TIDE in his pool, boss weaknesses from the 2D game (weakness hits freeze the action for a beat), and the BUBBLE BOMB.
8. **Third person**: an over-the-shoulder view (OPTIONS, or V in play; X swaps shoulders) with Ultraguy's body animated in code. The camera pulls in short of walls and ceilings and hides him when it's very close; shots leave his cannon and hit what's under the crosshair.
9. **The model pipeline**: the art contract for character models, a placeholder Ultraguy built by script as a rigged glTF with nine clips, a test that checks any model file against the contract, and the game loading and animating it (crossfades, layered shoot and hurt, aim in code), with the simple model as a fallback.
10. **The story begins** (docs/story.md): the sequel's opening. A crawl on black, then the PROLOGUE: Downtown, with radio lines from Rivet and Black Jared, control hints, the first of CULL's machines, Black Jared's food truck, the first of the Creator's notes, and CULL's rules: past the cull line the street behind you is deleted the moment you look away (leaving only an outline), and a bridge that's only there while you look at it. Then RIVET'S WORKSHOP, the home base: talk to Rivet and Pip, the mission table, the trophy wall and the notes board. No double jump in the story until the Spring Boots (Mission 1). Progress saves; the prototype stages stay on the title.
11. **Mission 1: SPRING LOADED**: the mission table in the workshop starts it. A rooftop chase: VERTEX bounces ahead roof by roof, each roof behind you is deleted when you look away, planks over the wide gaps are only there while you watch them, and a billboard to slide under. Then VERTEX in the old water tower: big aimed hops off the walls, slams that send shockwaves along the floor (jump them), and at two thirds health it smashes through the floor so the fight goes on over the water tank, from the ledge and crates. Beat it for the SPRING BOOTS: the double jump, from then on. The 2D game's chase theme on the rooftops.
12. **Mission 2: CUTTING EDGE**: the industrial district, an escort. Rivet's tow truck and Black Jared's food truck drive the road behind you; CULL's barricades stop them (shoot them down), drones go for the trucks (the CONVOY bar; wrecked, you go back to the checkpoint), and each stretch of road is deleted once the convoy's past it. At the river the convoy crawls over the bridge while drones fly in over the water. Then EDGE drops onto the bridge for a duel: his guard turns shots from the front (circle him, or hit him while he recovers), slashes up close, waves skimming the deck at waist height (jump or slide), and cuts in the bridge under your feet that grow back. Beat him for the EDGE BLADE: R, right click, pad RB or the CUT button. Three cuts in a row, hold to lunge, and swing into a shot to send it back (and see round 48: the sword dash). The 2D game's foundry theme.
13. **The end of Act 1**: home from Mission 2 at dusk, to find the workshop cut cleanly out of the world: only its outline, over a hole. At the edge, Rivet on the radio: he got out, with Pip, in the one thing CULL hadn't seen. The HAULER, his huge walking repair rig, strides in over the rooftops and kneels in the hole; walk up its ramp and Act 1 ends (a card on black: ACT 2: SURFACES). The Hauler is the home base from then on: Rivet, Pip, the mission table, the trophy wall and the notes board inside, and out of its open back a beach, the sea and Black Jared's truck. Saves from after Mission 2 pick up on the way home. A fourth developer note.

14. **Mission 3: SURFACE TENSION**: the mission table in the Hauler starts it. A salvage dive off the beach: the shallows, the deep reef (coral pillars, a high ledge, a sunken wreck to find the way into) and a trench to cross on stepping-stones. Five shield cores lie about the reef; FACE's collectors (little cyan fish drones with a claw) swim in from the deep and take any you haven't reached, and each one they take adds two panels to FACE's shell (CORES on the HUD). Then FACE in its dome: a core with a calm mask inside a turning shell of hexagonal panels. Shots break panels, and the gaps grow back; shoot through a gap, lined up with the core, to hurt it. It throws the panels facing you as shards (which leaves gaps), and sends pulses along the floor to jump. Beat it for the AEGIS SHELL: a bar on top of your health that takes hits first and refills after a few seconds without one. A fifth developer note.
15. **Mission 4: LINE OF SIGHT**: RAY's tower, at the head of a canyon city. Its gaze is a beam you can see, sweeping the street (stopping to stare here and there). Step into it with a clear line to its lens and it locks on: the beam turns red and follows you, and a second later it fires (hard). Get something solid between you first and the shot hits that instead. It can't see straight down, so the ground right under the tower is safe; round the back, ledges climb the tower's north face out of its sight. On the roof, RAY: its lens only opens while it aims and just after it fires (shots glance off otherwise), it hops between perches, its shots break the pillars you hide behind (they're back on a retry), and at half health it fires a fan of shots as well. Beat it for the RAY LINE: G, middle click, pad LB or the LINE button. Aim at a glowing anchor and it pulls you there (with a hop and your double jump back at the end); aim at a small machine and it yanks it to you. Two anchors on the Hauler's beach to practise on. The 2D game's climb theme. A sixth developer note.
16. **Mission 5: DRAW DISTANCE** (Act 3: WHAT YOU CAN'T SEE): at the Hauler's mission table the fog comes in the open back and takes Pip (CULL: THAT LIGHT LOOKS AT TOO MUCH), and a card on black starts Act 3. FOG's marsh: thick fog, a few metres to see; shallows to wade through, deep water to swim or cross by the old boardwalk (or two Ray Line anchors over it), dead trees, things in the fog. You go by Pip's beeps (from the left or right ear, as they are) and its red light blinking through the fog. In its pond, FOG: Pip is inside it. Hidden, it drifts round you, leaving rings on the water and spitting mist; a shot close to where it is flushes it out, dazed, and then it can be hurt. Leave it and it rises (bubbles, Pip beeping fast), lunges, and stays up a moment after. Beat it for Pip back and the SCAN VISOR (always on: fog thins a long way). A seventh developer note. The 2D game's canopy theme.
    Also: key rebinding (OPTIONS > CONTROLS, replacing the key list on the title screen); the Ray Line now always fires (it flicks out and back with nothing to grab) and the crosshair turns gold when it has something; the Edge Blade shows a slash in third person.
17. **Mission 6: WHICH WAY IS UP**: NORMAL's fortress, a chain of hollow cube rooms hanging over nothing, joined by open walkways. Each room's way out starts in the wrong place (on the ceiling, high on a side wall); shoot the switches on its walls and the room turns a quarter turn with you inside, so a wall becomes the floor. Turn it until the way out is a door at your feet on the far side: one turn, then two, then three. Fall out of one and it's back as it was. Then NORMAL, in a room that turns too: shots glance off it while it's on its feet, so turn the room under it with a switch and it's thrown down, dazed, and open. It fires fans of arrows, raises spikes under you (move) and stamps shockwaves along the floor (jump), and at half health it turns the room itself. Beat it for the GRAVITY BOOTS: walk into a violet-striped wall to climb it, and hold jump under a striped ceiling to hang from it (a practice wall and overhang on the Hauler's beach). An eighth developer note. The 2D game's fortress theme.
    Also, CULL's new machines (in the fortress, and now along the road in Mission 2, the canyon in Mission 4 and the marsh in Mission 5): SENTRIES (gun posts whose lens glows before a burst of three), RAMMERS (bull bots that wind up and charge in a straight line, stunning themselves on walls, when they take double damage) and SEEKER MINES (drift at you and blow up close in, or wherever they're shot).
    And the view: third person is now the default (OPTIONS > FIRST PERSON VIEW, or V, for first person; older saved settings switch over once). The shoulder camera keeps its distance instead of pulling in at walls (which made it pump in and out between close walls): a wall between it and you is cut away, and only floors and ceilings move it, up or down.
18. **Mission 7: NEAR PLANE**: the edge of the world, coming apart. A step off the start and the world behind you starts being cut away, a slice at a time, by a glitching wall of grid that sweeps after you (faster if you get far ahead; caught, you're back at the last checkpoint with it behind you again). Run: a causeway with gaps (one to double jump), a striped cliff to climb on the Gravity Boots, stepping stones over nothing. Three times CLIP comes through ahead of you and leaves a glitch wall across the way: slide under the first, swing over the second on the Ray Line, go round the third along a ledge. The edge stops at the last landing; past it, CLIP's island, which crumbles a tile at a time from the outside in (each one shakes first) while you fight. CLIP flickers out and drifts through anything (shots go straight through it then), fires strings of glitch shots that go through walls, so its island's cover is no use, and streaks across the island at you, then stalls, glitching in place: wide open. Beat it for the CLIP DASH: slide in mid-air for a quick flat dash where shots go through you and so do glitch walls (one per jump; it never leaves you inside a wall). One of CLIP's walls turns up on the Hauler's beach to practise on. A ninth developer note. The 2D game's shooter theme.
19. **Mission 8: BEHIND EVERYTHING** (Act 4: THE BACKFACE): from the Hauler's table, a card on black, then through the crack at the world's edge (Clip Dash through it) into the backface: the unfinished back of the world, flat grey with every edge drawn, and upside-down copies of the places you've been hanging overhead. Every tool in turn, with the lieutenants' echoes on the radio: planks that are only there while you look at them and a double jump (VERTEX's Downtown), a striped cliff and a gap to swing on the Ray Line (RAY's canyon), a room whose way out is on its ceiling (NORMAL's), machines and a last glitch wall (CLIP's). Then the backface of Rivet's old workshop, its furniture upside down on the ceiling, and MESH: what was left of the lieutenants, stitched into one. It wears each in turn, glowing in their colour: VERTEX (hops to you, and its landing's shockwave runs along the floor), NORMAL (spikes up under you), RAY (a beam that follows you, then fires: get a pillar between you) and CLIP (flickers out, then glitch shots that go through the pillars). A tenth developer note. The 2D game's dungeon theme.
20. **Ultraguy's armour, and his moves with it**: each tool he takes now shows on him, in its colour, and forges onto him when he gets it (src/render/kit.ts, on both the rigged model and the simple one). The Spring Boots put coils on his heels and caps on his toes (the coils bounce when he double jumps, with a ring under his feet); the Edge Blade makes the Ultra Blaster bigger (a housing with glowing vents round the barrel, an emitter at its mouth); the Aegis Shell is FACE's hex panels on his shoulders, chest and back, lit as the shell is full, with a flash of the shell around him when it takes a hit; the Ray Line is a reel on his left forearm and an emitter on his knuckles; the Scan Visor a lens over his right eye, an antenna, and a scan now and then across his visor; the Gravity Boots violet bands and stripes on his boots; the Clip Dash mint trim that glitches. And in third person, his moves: the Edge Blade is a plasma blade out of the blaster's muzzle, swung by the cannon arm in three different cuts, a wind-up and a lunge (first person too, replacing the old sword in his left hand); his fist points where the Ray Line goes, and the line leaves from it; he climbs grip walls hand over hand and hangs from grip ceilings with his arms up; the Clip Dash tucks him flat, flickering, with afterimages trailing.
21. **Mission 9: CULL** (the end): from the Hauler's table, the last way in, with Pip over your shoulder. Planks that are only there while you look at them, then the frustum (the camera's own view: a hall that widens as you go, CULL's machines in it), then a striped wall up to the lens and the door. Inside, the middle of everything: a wide, polished floor, and CULL, the camera's view given a body. It's only ever where you aren't looking: it stalks behind you, faint and jittery, and the moment you look at it, it's gone (to come back behind you somewhere else). Pip watches your back: its light points at CULL, and its beeping (left or right, as CULL is) speeds up as CULL winds up; and CULL's dark shine on the floor shows even when CULL doesn't. While it does something it has to be somewhere: when it fires a volley of void shots it's solid, looked at or not, so turn and hit it. From half health it comes for you from behind as well: look at it on the way in and it's gone, but let it come, turn as it winds up its strike, and hit it, and it's caught (its faces flicker grey: it's being seen), dazed and open. Near the end it only does that. Beaten, it doesn't explode: SEEN, its faces fill in warm, a last line, and the ending, the credits and a last developer note (#12), then home to the Hauler. New music for the fight and the ending.
22. **After the end**: the credits now roll over the backface being finished, as the story always meant. The camera drifts back along Mission 9, from MESH's workshop to the middle of everything, and ahead of it every grey block, one after another, takes on a real surface (bricks, tiles, stripes) with a little pop and a spark, its drawn edges go, and a warm morning comes up behind the dark sky; it ends turning slowly round UltraGuy, standing in the middle of a real place (src/render/finish.ts). And once CULL's beaten, the Hauler's mission table offers PLAY AGAIN: all nine missions on a 3x3 grid, each played from the start with everything you have, and home to the Hauler after (without the first-time lines).
23. **Bolts and Rivet's bench**: in the story, CULL's machines now drop BOLTS when they're beaten (most of the time; now and then a big handful), and every boss leaves a pile of 20. They're kept as you pick them up (a retry doesn't lose them), counted top right for a moment when they come in, and always aboard the Hauler. Rivet's bench, by Rivet, turns them into upgrades, one of each (src/game/upgrades.ts): CHARGE COIL (the Ultra Gun charges half as fast again), SPRING COILS (a higher double jump), AEGIS CELLS (the shell refills sooner and twice as fast), LONG LINE (the Ray Line reaches half as far again), ARMOUR PLATING (a quarter off every hit; a fall still finishes you) and PIP'S MAGNET (capsules and bolts nearby fly to you). The ones for a tool wait until you have it; each works the moment it's fitted, so you can try it on the beach. Rivet explains the first time. Also: ERASE SAVE now erases the tools and missions done too (it used to leave them).
24. **The range**: on the Hauler's beach, at the foot of the ramp, a board: THE RANGE, with your best time on it. Press use at it and ten red-and-white targets pop up round the beach's practice pieces (behind CLIP's wall, on top of the striped wall, under the striped ceiling, over the anchors, out in the shallows), and the clock starts (top right). Shots break the plain ones; the steel-rimmed ones only to the Edge Blade (one's on top of the striped wall: climb it). Break them all for a time; a new best goes on the board, and the first clear is worth 15 bolts. Two minutes and it's TIME. While it isn't running you can see faintly where they'll come up (src/game/range.ts, src/render/range.ts).
25. **Small fixes**: NEW GAME now really starts over (tools, missions done, bolts and upgrades all go; the prototype stages' weapons, the range's best time and the settings stay), and with a story to continue it takes a second press (PRESS AGAIN TO START OVER). The bolt symbol is drawn (a little nut) instead of a character the pixel font hasn't got. The prototype stage select no longer promises the 2D game's other bosses (they're retired): their squares are left empty. Rivet's bench opens with BACK ready rather than a purchase, and the bench and PLAY AGAIN ignore presses for a moment after they open, so getting through Rivet's lines (or a stray press) can't buy or start anything. scripts/ship.sh waits for the build it deployed, so a change that doesn't touch the code isn't reported as a failure.
26. **Mission 4, longer, and a city round it** (the first of the missions made bigger and fuller): LINE OF SIGHT is now a run through the whole canyon city to RAY's tower, about three times as long. The market, then the rail yard (lanes between freight cars), then the bridge over the gorge, then the old town's narrow streets, then the plaza under RAY's own gaze, then the climb. RAY can't see that far from its tower, so it's put up SPOTTERS: lens masts sweeping their own patch of street with a beam you can see (src/game/spotter.ts). In the beam, with a clear line, and it locks on, turns red, and RAY fires down it; get into cover first and it hits that. Right under a mast is safe, and a few shots bring one down. Being seen (by a spotter, or by RAY in the plaza) sounds the ALARM: CULL's machines sleeping nearby wake. Halfway over the bridge, RAY turns its beam on the bridge itself and shoots it out from under you: down into the gorge, and up the rock steps on its far side (it stays down if you die). A spotter on a tall mast on the rim sweeps the ledges up the tower's back. New radio lines for all of it.
    And it's a place now, not blocks in a big empty sky (src/render/scenery.ts, built from the level's own blocks, nothing of it solid): the canyon walls are the backs of houses, with rows of windows (some shuttered), stone bands, doors and awnings, balconies and banners; the houses in the street and RAY's tower get windows and cornices; wires strung across high up with washing on them, swaying; more of the city on the rims past the walls, mesas far out in the haze, birds wheeling overhead, dust in the air. The sky now follows the camera (a long stage ran out past its edge).
27. **Mission 7, longer, and a world to lose**: NEAR PLANE now starts in the last town before the edge of the world, about two and a half times as long. Out of the town square, the edge sets off and comes up the street after you, slicing the houses (and their windows, doors and awnings) away behind you. The street's end is blocked by a house fallen across it: up its striped front on the Gravity Boots, then over the rooftops (houses standing up out of nothing, a jump apart, a drone and a hopper on them). The town ends at a ravine too wide to jump: Ray Line to the anchor over a pillar, then down to the bridge and on to the causeway, the cliff, the swing and the stepping stones as before. Then a new hanging crossing: a gap too wide to jump with a striped ceiling over it; jump up, hold on, and go hand over hand while a drone shoots at you. Then the rammer, the gun posts, CLIP's third wall and the island as before. Three more checkpoints, new radio lines. Round it all, chunks of the world drift in the violet dark (src/render/scenery.ts now does debris; facades for houses standing on nothing; the edge cuts the scenery too).
28. **Mission 2, longer, through a real district**: CUTTING EDGE's road now winds through the industrial district, about twice as far, with five barricades instead of three. North out of the depot; east across the rail yard, where the trucks have to crawl over the rails between parked freight cars while drones come in off the warehouse roofs round it; north up the warehouse alleys, with sentries on the roofs either side (shoot up), rammers and mines; west along the quay; then the bridge and EDGE as before. Waves of drones now come from the spawners nearest the trucks. Two more checkpoints, new radio lines. And round it: warehouse fronts on every wall, wires and washing over the streets, the city beyond with smoking factory stacks, and a river under the bridge (src/render/scenery.ts: stacks, a river; skyline buildings now run far down, so none float, and stay out of the river; wires hang on lower walls too).

29. **Mission 5, longer, deeper into the fog**: DRAW DISTANCE is now about twice as long, with three new stretches between the dead trees and FOG's pond. The drowned village: huts on stilts with boardwalks between them, a gunner up on a roof shooting down into the fog. The reed beds: a maze of reeds taller than you, with a mine and a hopper somewhere in it. The lantern water: wide and deep, an old post off the shore, a jetty head out in the middle with a light over it (Ray Line to it), then posts to the far shore; or swim it with the mines. Two more checkpoints, new radio lines. Fixed: the Ray Line's anchors over the deep water were 3 m under the surface (their height counted from the deep water's floor); they hang 4 m over it now. Scenery for the marsh (src/render/scenery.ts): reed beds bristling with stalks, tufts in the shallows, bare branches on the dead trees, windows and shutters on the huts (houses can have a top height now, so the trees don't get windows).

30. **Mission 3, longer, a bigger dive**: SURFACE TENSION is now about twice as long, with seven shield cores instead of five, and three new stretches. The old sea wall (the defences the cores came from): through its breach, past gun posts on top that still fire, and up its tower (a jump and a double jump in the water) for the core on top. The current: it runs west across the reef, hard, into a sinkhole with no bottom; shelter in the lee of the rocks, and get the core on one of them out in the middle (new: Level.currents carry you while you're in them, in the water). The tunnel through the reef ridge: a roof over you, dark, a hopper, and a core at the end of a side passage. Collectors now come from spawners on this part of the reef, not the far end (four spawners). Two more checkpoints, new radio lines. And round it: the open sea out to the horizon past the reef's walls, kelp swaying on the deep reef, bubbles rising, and streaks in the water showing which way the current runs (src/render/scenery.ts: sea, kelp).

31. **Mission 1, longer, and downtown round it**: SPRING LOADED's chase is now seven roofs' worth instead of four, with two new stretches (and no double jump yet: that's the prize). The girders: a building going up, just its steel, beams a step wide with a turn and a gap to jump along one, a hopper and a drone on them, then the watched planks onto roof 3. The tall roof: a wall up to its upper deck with steps up one end, then a run off the top and a leap across the gap, down onto roof 4. VERTEX waits a roof ahead all the way (seven marks), and every roof but the tower's is deleted behind you; the chase's beats are a table in the level now (CHASE, src/levels/mission1.ts). Two more checkpoints, new radio lines. And round it, where there was only sky: the rest of downtown on every side, windows down the roofs' sides (deleted with their roof), a steel frame under the girders down to the street, the street far below, pigeons (src/render/scenery.ts: roofsFrom, girders, street; a deleted group takes its scenery with it).

32. **Missions 6, 8 and 9, longer, the last of the round**. WHICH WAY IS UP: the drop ship now leaves you out past the fortress, at the outer works: islands hanging in the sky a jump (and a double jump) apart, gun posts on them, then a gap too wide to jump with an anchor over a buoy for the Ray Line, onto the landing pad. And a fourth room before NORMAL's: room D, its way out high on the east wall, three switches, one of which turns it the wrong way (three turns to solve). Round it all: a sea of cloud far below, rubble drifting, and NORMAL's other rooms hanging out in the dusk, turning slowly (src/render/scenery.ts: cubes). BEHIND EVERYTHING: two more echoes after the canyon. FACE's: a flooded hall with a wall across it down into the water (go under), and steps up out of it. EDGE's: barricades across the walkway to shoot or cut down, a rammer between them, a gun post past them. CULL: the depth buffer, between the planks and the frustum, every tool once more: a glitch wall to dash through, a striped wall up to the next layer, a gap with an anchor over it, a striped ceiling to hang from over a drop, then down into the frustum. Both backface missions get grey chunks of everything adrift round them and far-off blocks turning in the dark. More checkpoints and new radio lines in all three.

33. **The Ultra Gun, polished**: charging now draws motes of light in to the cannon's mouth, swirling round it like water down a drain, more of them and faster the fuller the charge (pale blue, then blue at half charge, flickering white, blue and aqua at full), with a glow at the muzzle that swells and throbs once it's ready; in third person the same swirl, bigger, at his cannon. The shots: a plain shot is a yellow pellet with a flickering halo and a short tail; a half charge is a blue ball, bigger, with a ring spinning round it, three sparks circling and a longer tail; a full charge is a big blue ball, pulsing, with two rings spinning across each other, six sparks and a long tail. Tails only grow as a shot flies, so nothing reaches back over the camera. A charged shot flashes blue and throws a ring of light off the muzzle as it goes (src/render/blasts.ts).

34. **A new HUD, and some fairer fights**. The Mega Man pip bars are gone. Life is now a thin, see-through arc gauge curving up the left of the reticle, with a scale of ticks, a numeric readout and a LIFE tag. It turns red and pulses at a quarter. A boss weapon's energy is a thinner arc inside it, in the weapon's colour, with its name. The Aegis Shell has its own blue arc on the right, with a percentage. Whatever you just lost hangs on in red a moment before it drains, and the whole gauge fades back once you're full and nothing's happened for a few seconds. Bosses get a long, thin bar low in the middle of the screen with their name over it, Dark Souls style, its last chunk lost hanging on in gold before it drains. It sits at the top on phones, and radio lines move up out of its way. Its length follows each boss's real health, so the 32- and 40-point bosses fit now too (src/hud.ts). The Ray Line drops a yanked machine 4.5 m in front of you instead of 2.2, out past a mine's blast and a hopper's hop, and stops it short of a wall in the way. The machine is dazed for a quarter of a second: it can't move, fire or hurt you, and it shudders and flickers yellow. The Edge Blade now rests 2 seconds after a string of cuts (its third cut, a lunge, or the last cut before the combo window runs out); the cannon's vents go dark while it rests and flare when it's ready. Every cut is now a level cleave, the third one wider, and each leaves an arc of light that the blade sweeps out across, white-hot at the edge, which hangs in the air a moment after, in first person as well as third (src/render/edge.ts: SlashArc). Shots that hit a boss where they can't hurt it (armour, a shut lens, between hits) now visibly glance off, with a soft ring of a puff where they struck (src/render/blasts.ts: Ricochets).

35. **The Prologue's end, and no Black Jared yet**. Rivet's workshop has a front now. Instead of walking up to a blank brick wall, you walk into a garage bay cut into the end of the street: its roll-up door most of the way up, RIVET'S (REPAIRS · TOWING) lit over it, hazard stripes on the sill, and inside a workbench, a pegboard of tools, a red tool chest and a hanging lamp, lit warm (src/render/story.ts: garage). Black Jared's food truck is gone from the street, along with his lines there; you meet him in Mission 2, when his truck needs pulling out. The street is still culled behind you the moment you look away.

36. **Beaming in**. Every mission (and prototype stage) now opens the way the 2D game did. The world is drawn and you can look round, but nothing moves: READY blinks in the middle while you stand in a column of light, bands running down it and a ring on the ground. Then a beam drops out of the sky onto the spot, he forms out of it with a flash (the column bursting outward, the ring spreading), and only then does the action start, about 2.6 seconds in. Enemies, shots, the convoy and the sim clock all wait, so a mission never opens with you already under fire. Restarting from the pause menu beams in again. The story's walks (the Prologue, the workshop, the Hauler) don't (src/game/beamin.ts, src/render/beam.ts).

37. **Fix: the water stayed on you.** Finishing Mission 3 under water (FACE's dome is under the surface) left the blue underwater tint over the screen in the Hauler, because loading a chapter reset the game's "am I under water" flag without taking the tint off. Loading a chapter now clears it.

38. **Action slots**. Bottom right, Overwatch-style, a slanted see-through slot for each of his actions: the Ultra Blaster always, then the Edge Blade, the Ray Line and the Clip Dash once won. Each shows its icon and the key or pad button you'd press now (LMB / R / G / L SHIFT, or the pad's), and nothing on phones, where the buttons are on screen. When an action can't be used, its icon dims and a dark sweep covers the slot and clears round like a clock as it comes back, with the seconds left on the blade's rest. It pops with a glow when it's ready again. The Clip Dash goes dark once spent and comes back when you land; the Ray Line while you ride it. A meter under the slot fills while something charges: the Ultra Blaster's charge (pale, blue at half charge with the slot lit blue, flickering at full) and the Edge Blade's lunge. The slots step up out of the way of the boss bar and, on narrower screens, of the radio box. On phones they sit small, top left (src/game/abilities.ts, src/hud.ts).

39. **Parrying through the Edge Blade's rest**. The rest stopped you parrying, since a parry was part of a cut. Now a tap and a hold do different things. When the blade's ready, a tap cuts as before (the parry built in) and a hold charges the lunge. While it rests, a tap is a parry flick: a quick, faint arc that sends shots in front of you back as your own, but cuts nothing and leaves the rest running. It has its own short reset (0.35 s), so it can't be mashed into a wall. Holding while it rests does nothing (src/game/blade.ts).

40. **Bolts come straight to you**. A beaten machine's bolts used to pop out as a pickup you had to walk over, and plenty were lost: machines knocked off the map, or beaten across a gap, took theirs with them. Now they're yours the moment it's beaten (same odds, same handfuls), with a little brass sparkle where it was and the count popping up top right. PIP'S MAGNET pulls in capsules now (src/game/upgrades.ts `rollBolts`).

41. **New Spring Boots**. The springs fixed to the back of his heels are gone. VERTEX's springs are now a new pair of boots over his own: chunky soles with a lit lime edge, armoured shells with rounded lime toe caps, ankle cuffs, shin guards, and a nozzle in each heel that flares when he double jumps. The soles squash a little when he lands. The Gravity Boots' bands and stripes sit on the new shells (src/render/kit.ts).

42. **Home, and Rivet fits it**. After a boss, the win plays out, then a column of light comes down round him and he goes up it. He beams in at home (the workshop, then the Hauler) beside Rivet's bench, facing him. Rivet turns right round to face him and fits what you brought back (turning back to his bench after): his lines play over a wide shot of the two of them, then the camera closes in on the part while he welds it on, and it forges onto him (`SPRING BOOTS FITTED`). After that comes how it works, then the usual welcome home. A tool won in a mission doesn't work, or show on him, until Rivet's fitted it (the save keeps a `fitting` list, so quitting first doesn't lose it). Mission 2's Edge Blade waits for the Hauler, since the workshop's gone by then. Missions played again have nothing new to fit, so they just beam home. Rivet's old "here's your new tool" lines are now his fitting lines (`FIT` in src/story/script.ts; the beam-out in src/game/beamin.ts and src/render/beam.ts).

43. **The mission table, bigger**. It used to be a small disc with a few wireframe boxes turning over it. Now it's a console filling its bench: a dark top glowing round every edge (and down the bench's corners), lit strips down the sides, and a projector dish with rings and ticks round its rim. A cone of light comes up off it, and in it a hologram of the world about a metre tall: a city of wireframe blocks with floor lines up the tall ones, gaps where CULL's been, a grid underneath, outlined twice. Tilted rings with ticks turn round it, a scan line runs up and down it, and a gold beacon bobs over where you're going next. Same table in the workshop and the Hauler (src/render/story.ts `missionTable`).

44. **The Hauler flies**. At the end of Act 1 the Hauler no longer walks in on four legs. It flies in over the rooftops: four lift fans in ducts on arms off its corners, each with a jet of light down out of it, and two boosters at the back with flames out behind. It cruises nose-down with the fans tilted forward, flares nose-up as it brakes over the hole, then settles down on its jets (longest just before it touches), and they cut. A lit strip glows round its belly, and light from the jets washes the ground under it. The footsteps are now an engine roar, and Rivet's lines say fly, not walk ("Mind the jets", "she flies wherever we need", the Act 2 card: "something that could fly") (src/render/story.ts `HaulerRig`).

45. **Fix: flicker on the water tower's roof**. Outside VERTEX's tower, two pale stripes flickered across the roof in line with the door. The facades put a strip of stone trim on the hidden side between two roof blocks standing side by side, flush with the roof surface, and the two fought. A side with another block against it all the way up now gets no facade. Every roof's top trim now sits just outside the wall, where it used to poke 3 cm into the roof and flicker along the edges (src/render/scenery.ts).

46. **Fix: falling forever in Mission 2**. Each stretch of road is deleted once both trucks are past it. If you fell off before reaching the next checkpoint, you came back over road that wasn't there any more, fell again, and kept on falling: a soft lock. Now, if a checkpoint's ground has gone, you come back at the nearest checkpoint that's still standing, the one nearest the trucks (src/game/sim.ts `standingCheckpoint`). This works anywhere ground gets deleted behind you.


47. **Rivet's workshop, a real robotics shop**. The workshop was a bare box of teal brick with a few lamps. Now:
    - **Walls:** dark steel panels up to a yellow bumper rail, and ribbed cladding above. I-beam columns stand between tall factory windows down both sides, and those windows look out on the city at dusk.
    - **Back wall:** a strip of small windows runs along the top. RIVET'S · ROBOTICS · REPAIRS glows in neon between them, over a blueprint of Ultraguy.
    - **Ceiling:** trusses, LED panels, a duct, and cable trays along both long walls.
    - **Door:** the roll-up door has its drum, a motor and a hazard sill.
    - **The shop:**
      - a pegboard of tools and a red tool chest by Rivet's bench;
      - the bench has a wooden top with a vise, a robot head he's fixing, a soldering station, a magnifier lamp, a tablet and loose bolts;
      - parts racks of bins, spare heads, wheels and servos;
      - a desk with three monitors (diagnostics on you, readings, scrolling code);
      - a server cabinet with blinking lights, gas bottles, crates, an extractor fan, a breaker panel and an extinguisher.
    - **Maintenance bay:** a half-built robot hangs from a gantry hoist with its chest open, and an orange robot arm welds its missing arm on, with sparks. The bay is marked out in hazard paint.
    - **Floor:** sealed concrete with walkway lines, and the benches are steel.

    It's all for looking at, kept against the walls and up in the ceiling, so where you can walk hasn't changed (src/render/shop.ts, placed from src/levels/workshop.ts).

48. **Warp-ins, the sword dash, standing for Rivet**.
    - **Warp-ins:** enemies that arrive mid-fight (the drones over the convoy, the collectors on the reef) no longer pop into being. They warp in over 0.9 s, starting with a magenta column of light with bands running down it and a ring under it, plus a glitch sound. Then the enemy forms inside, a thin flickering sliver that fills out to full size, glowing, as the column fades. Until it has formed it doesn't move, shoot or touch you, though you can shoot it (src/game/enemies.ts `WARP_IN`, src/render/effects.ts `WarpFx`).
    - **The sword dash:** the Edge Blade's tap-while-it-rests parry flick is gone; it fought with hold-to-lunge on the same button. Instead, press the blade mid-slide (or mid-Clip-Dash) for a sword dash, one per slide or dash:
      - a big flat cut, and the slide carries on a moment for it;
      - for 0.4 s every enemy shot within 2.8 m goes back where it came from, from any side, not just in front;
      - anything you slide through takes a cut.

      It works while the blade rests, and holding the button on through it charges no lunge. A swing still parries a shot it meets in front of you, as before. Rivet's fitting lines and the how-to say so (src/game/blade.ts `trySweep`).
    - **Fix: standing for Rivet:** during the fitting, Ultraguy was stuck in his falling pose. He's put beside Rivet as the action pauses, before the game has stepped even once, so nothing ever said he was on the floor. He stands now.

49. **Who's talking, notes to read, cards in turn, the sword dash's spin, trimmer reeds**.
    - **Headshots:** every dialogue card now shows a headshot of whoever's speaking, framed in their colour on the left. Each speaker's own model is rendered once off screen, ahead of time on the title screen, from a three-quarter view, lit warm with a rim of their colour. That covers Rivet, Pip, Black Jared's truck, every one of CULL's lieutenants and CULL itself; the mission table, trophy wall and notes get drawn icons (src/render/portraits.ts).
    - **Creator notes:** picking one up now opens it as a page in the middle of the screen, and the action waits while you read. After a moment, any press puts it down. It no longer goes on the card and the radio at once, where it was getting written over.
    - **Cards in turn:** the cards low on the screen no longer write over each other (src/hud.ts `CardQueue`):
      - one to read waits behind the one showing, which then stays up at least 2.5 s;
      - a flash (PARRY!, a weapon's name) cuts straight in, and what it interrupted comes back after it;
      - the same title again refreshes it.
    - **Sword dash on the model:** Ultraguy now spins right round through a sword dash, the plasma blade lit and held straight out to his side so it sweeps all round him (the parry it makes works from every side), his other arm out for balance. He ends facing where he was (src/render/kit.ts).
    - **FOG's reeds:** trimmer and less cluttered. The stalks are thinner. The ones up the sides of the reed beds stand upright, where they used to lean out and cross the paths. The tops are a short fringe, half as many, and the tufts in the shallows are fewer, just breaking the surface.

50. **The Hauler's hold, dressed as a flying repair rig** (src/render/haulerInside.ts, placed by src/levels/hauler.ts `HAULER_HOLD`).
    - **Walls and ceiling:** riveted teal hull plating over steel panels, hull ribs up the walls and across the ceiling, and portholes down both sides looking out on the coast. Overhead are LED strips and three pipe runs on brackets.
    - **The cab, up front:** a wide windscreen over the sea, with the rig's name stencilled above it. Under it is a console with screens, a turning radar, blinking buttons, throttles and a grab rail.
    - **Rivet's corner:** his bench, pegboard and tool chest, brought over from the workshop (now shared pieces in src/render/shop.ts).
    - **The rest of the hold:**
      - by the mission table, a bank of monitors on arms;
      - a parts rack and crew lockers;
      - crates under a strapped cargo net;
      - gas bottles, a fire extinguisher, a breaker panel;
      - tread-plate decking.
    - **The ramp:** a striped header, hydraulic rams, hazard stripes at the lip and amber beacons turning.
    - Nothing in it is solid, and it's kept clear of where you walk.

51. **The three special walls, each with its own look** (src/render/walls.ts).
    - **Grip walls** (the Gravity Boots hold to them):
      - violet climbing panels, knurled, with the boots' stripes across them and their seams glowing;
      - studded with coloured climbing holds on every side and underneath (to hang from);
      - a lit strip up each corner.
    - **Breakable walls** (barricades):
      - cracked concrete slabs, the cracks glowing orange;
      - bound with bolted, hazard-striped steel bands, so they look nothing like the walls around them;
      - every hit makes the cracks flare, and they stay brighter and pulse faster the closer it is to coming down.
    - **Clip walls** (the Clip Dash goes through them):
      - no solid face any more: a honeycomb of mint hexagons over a faint volume, its edges outlined;
      - bands of light ripple up through it, and cells flick to magenta now and then;
      - only the sides facing you are drawn, so the far side doesn't muddle it.

52. **Cleaner under water.**
    - **One skin for the water:** every stretch of water used to be its own see-through box. Under water you looked through every face where two of them met, a stack of faint walls. Where one sat on the sea floor or against rock, its face flickered against the rock's. Now all of it is one skin, drawn only where water meets open air or empty space. On Mission 3 that's 96 pieces where there were 61 boxes (366 faces) (src/render/world.ts `waterSkin`, tests/water.test.ts).
    - **Fainter from below:** with your eyes under water, the water's surfaces fade (the fog does the work), and the fog is a deeper blue: things fade into depth, not a bright cyan wash.
    - **FACE's shell:** when the camera comes close, the panels between it and FACE's core fade to faint outlines, so they no longer wall off your view. From inside the shell, they all do (src/render/face.ts).

53. **Rivet and Pip, rebuilt in detail, and alive** (src/render/characters.ts).
    - **Rivet:**
      - a barrel body with riveted seams;
      - a grease-stained apron with a pencil in its pocket, his bolt badge;
      - a leather tool belt with pouches and a wrench hanging off it;
      - a power pack on his back, its charge glowing;
      - jointed arms with three-fingered hands, and a concertina neck;
      - a head with lens eyes in barrels, brows, a speaker-grille jaw and dials for ears;
      - his red cap with an R badge and welding goggles pushed up on it, and an antenna with a blinking tip.
    - **Pip:**
      - a lighter dome over a teal belly, a seam round its middle and a hatch with vents on top;
      - a dark glass face with two glowing eyes and a little mouth;
      - two wobbling antennae, swept fins with nav lights, and a thruster with a lit ring.
    - **Alive:**
      - Rivet tinkers at his bench (one hand tapping away, now and then a pause) and breathes;
      - when he talks, his jaw works, his brows lift and his free hand makes a point;
      - he holds his hands out to you while he fits something;
      - both blink every few seconds;
      - Pip's eyes squint happily and its mouth moves as it chatters, its antennae wobble and its nav lights blink.

      They keep moving through a conversation, while the action waits (`Dialogue.speaking` says whose line is being typed out). Their headshots on the dialogue cards are drawn from the new models.
54. **CULL's machines, rebuilt, and four new ones** (src/render/enemyModels.ts, src/game/enemies.ts).
    - **The four common machines, in detail:**
      - the drone: a steel waist band, a big eye in a dark socket whose iris glows before it fires, thruster pods glowing underneath, a blinking antenna, the gold ring spinning round it;
      - the hopper: rounded, a visor band whose red eye scans until it's seen you, a hatch and vents on top, legs of piston, coil spring and toed foot;
      - the sentry: a jointed tripod, a hazard collar, an armoured turret with a four-barrel cluster that spins up as the lens glows, kicks and flashes as it fires;
      - the rammer: armour plates, a striped ram with bolts, curved horns, exhaust stacks that glow as it winds up, four jointed legs that trot (and gallop in the charge).
    - **Four new machines:**
      - **Warden** (Missions 4, 6, 8, 9): a heavy walker behind a riot shield. Hits from in front glance off (`guards`); it turns slowly, so get round it. Close in it winds up and bashes with the shield, then hangs open a moment, shield aside and the red core in its chest showing: hit it anywhere then.
      - **Bomber** (Missions 4, 5, 8, 9): flies high, comes over you (never far from home), its bay opens and a bomb drops. The bomb falls and bursts where it lands; a red ring on the ground shows where. Keep moving.
      - **Splitter** (Missions 2, 7, 9): a big rolling ball of two halves round a glowing seam that burns brighter as it's hurt. Break it and it splits into two small, fast pieces (they join the fight the step after, and the mission waits for them).
      - **Burrower** (Missions 6, 7, 8, 9): digs at you under the floor (only its mound of broken ground shows), the ground shakes, and it bursts up spitting a ring of six shots; being right on top of it hurts. It can only be hurt while it's up, then it digs back down.
    - Each breaks into its own colours. Tests: tests/newEnemies.test.ts (behaviour, and that every placed one stands clear on its floor).
55. **Polish: tips, the last three models, wreckage, new sounds, shots, pickups.**
    - **Rivet's tips:** the first time a Warden, Bomber, Splitter or Burrower notices you, Rivet radios how to beat it (`MACHINES` in src/story/script.ts; once a save, kept in `met`).
    - **The collector, the seeker mine and the spotter rebuilt** (src/render/enemyModels.ts): a lathed fish hull with flapping fins, a shrouded prop and a clenching claw; a seamed mine with studded spikes and a ring of lights that chase faster as the fuse runs; a lattice mast on a footing, a banded head with iris blades round the lens, fins and a dish. Every enemy is now one of these detailed models.
    - **Wreckage** (src/render/debris.ts): a destroyed machine breaks into its own biggest parts, which fly off spinning, bounce, settle and shrink away; smoke rises, and a scorch mark fades on the ground.
    - **New sounds, synthesized** (`Sound.synth` in src/audio.ts): a clang off a warden's shield and the thump of its bash, a bomb's falling whistle and the bomber's doors, a wet pop when a splitter breaks, a burrower's rumble as it digs and the burst as it comes up (with a spray of dirt).
    - **Enemy shots:** stretched along the way they fly, with a short fading trail; where they hit a wall, a flash and a ring of their colour lying flat on the surface.
    - **Pickups:** capsules with steel end caps, a glowing band with a plus (health) or a zigzag (energy), a halo in their colour and a ring of light on the ground; bolts with threads, glinting now and then.
    - **The life gauge:** segments flash bright as they fill back up, and the number jumps (red and shaking on a hit, bright on a heal).
56. **EDGE, redone** (src/game/edge.ts, src/render/edge.ts): a duel with a rhythm (he attacks, then he's open) instead of circling a slow-turning guard on a narrow bridge.
    - **His guard:** on guard he keeps you in front (he turns fast now), and plain shots from the front glance off. Hit him while he's open after an attack (his blade down, the gem in his chest burning gold), or knock his guard aside with a full charge shot: he staggers, even out of a wind-up. Rivet says so after a few shots glance off.
    - **His attacks:** a combo of sweeping cuts up close (two; three at half health), each leaving an arc of light; a lunge along a line of chevrons lit on the deck from him through you (it stops following you just before he goes: step off it), out past you, his back to you after; crescent waves flung high (slide under or jump) or low (jump), three in a fan at half health; a leap that lands where a ring on the deck shows, with a shockwave rolling out along the bridge (get clear, then jump it), and his blade stuck in the deck after, the longest opening.
    - **No more cutting the bridge** out from under you.
    - **At half health** he flares up (untouchable a moment, a ring rolls out), and fights faster: shorter wind-ups, longer combos, a lunge back along a new line.
    - **His model:** jointed legs in a fencer's stance, coat-tail plates, a rounded cuirass with a white plastron and the gem, layered pauldrons, a fan of blade-fins on his back, a helm with a white mask, slit visor and swept crest, and a long curved sword with a glowing edge (an aura at half health). Every pose blends into the next: the salute on landing, a stride as he circles, each cut's wind-up and sweep, the crouch and thrust, staggered with stars round his head, down on one knee at the end.
57. **RAY, redone** (src/game/ray.ts, src/render/ray.ts): a sniper's duel on the tower top, in place of waiting behind a pillar for a random beam. (Its watch over the canyon before the fight is as it was.)
    - **It hunts you:** its beam sweeps back and forth across where you are, so in the open it finds you fast; behind a pillar it can't.
    - **Lock, commit, fire:** locked on, the beam turns red, a reticle closes on you, and it follows you only so fast (run across its line and it trails behind). Then it stops dead and flashes white, and fires straight down that line: step off it, or put a pillar in the way (the pillar breaks).
    - **It vents:** after a shot its iris opens wide and steam pours from its side vents. That's when to hit it (shots also land while it aims, if you dare stay in its line). Shut, they glance off. Rivet explains after the first few glance off.
    - **Flares:** hide too long and it lobs glowing flares where you are, a ring marking each; they burst a moment later.
    - **Too close:** its lens flares white, it blasts everything round it, and leaps to another perch (it leaps after a couple of shots too).
    - **At half health** it draws itself up taller, and fires in bursts of three; three flares at a time.
    - **Its model:** three long jointed legs that find their footing (braced to aim, drawn up at half health, tucked for a leap, buckling at the end), a hexagonal hull with a coolant tank whose coils glow hotter with each shot, a telescopic neck, and a great telescope for a head: a ribbed tube, a flared hood, an iris of bronze blades over the lens, rangefinder arms, antennae, and vents that swing open.
58. **NORMAL, redone** (src/game/normal.ts, src/render/normal.ts): a fight about timing the room's turns, in place of shooting a switch whenever you like to knock it down.
    - **It turns the room itself:** every few attacks it points its head at a wall. The wall lights up with a big hex, and a beam runs to it from its head. Shoot a switch before it finishes and it's thrown off its feet, dazed and open. Let it finish and it lands ready and fires straight away. A switch shot while it's just standing there turns the room all the same, but it rides it on its feet (that does clear its spikes off the floor).
    - **Its dive:** it flips up to the ceiling and hangs there, sliding over to be right above you, with a mark on the floor. Then it drops head first. Get out from under it once it lets go. It sticks in the floor, base up and core open, and the floor ripples out from it (jump that). Shoot a switch while it hangs and it falls, dazed.
    - **Volley:** it leans back and fires a fan of arrows at you.
    - **Rain:** it fires up into the ceiling. Targets appear round you (one under you), and arrows come down onto them as the targets close.
    - **Spikes:** a line of them runs along the floor from it to you. Step sideways.
    - **At half health** it flares up and turns the room straight away. After that it attacks faster: three lines of spikes, more arrows, and a quicker turn.
    - Rivet calls out the first turn it winds up and the first time it's stuck. Rivet also explains if your shots keep glancing off it.
    - **Its model:** a surface normal come to life, standing on its own hovering hex of floor. It has a segmented shaft with light in the joints, three fins for arms, and a four-sided arrowhead for a head, with a slit of an eye and a glowing tip. Two gyro rings turn round it, spinning up as it winds up a turn. Its core sits behind three clamps that open only when it's down or stuck. It leans, crouches, stamps, flips, topples, and buries its head in a cracked crater.
59. **CULL, redone** (src/game/cull.ts, src/render/cull.ts): Pip's net makes it something you can actually hit, in place of hoping to catch it mid-attack.
    - **Pip locks on:** while CULL is there and you keep your eyes off it, Pip's lock fills. Its beeps get faster, a ring closes in round CULL's feet, and a meter by the boss bar shows it. A proper look sends CULL away and costs Pip some of its lock. A glance past it doesn't count any more: you have to look for a moment.
    - **The net:** once the lock is full, Pip throws a cage of light round CULL, with rings pulled tight and tethers to the floor. CULL is held, solid and greyed in, and it stays put when you look at it. Turn round and hit it until it tears loose, about four seconds later. Pip then needs a couple of seconds to get its net back.
    - **From half health** it comes for you from behind. If Pip's net is ready, it's netted the moment it stops behind you. If not, it winds up as before: turn and hit it to catch it. Netted from half health, it lashes out once: it glows red, then fires a ring of shots. Back off or jump them.
    - Volleys work as before: it's solid while it shoots. It is also gone for less time after you look at it.
    - Rivet's lines explain the net at the door, and call out the first net, the first time it tears loose and the first lash.
    - **Its model:** the camera itself, hovering. It has a glossy dark housing traced in light, a lens barrel with knurled rings, a glass eye, and an eight-bladed iris that shuts to a red pinhole as it winds up. Out of the lens reaches a frustum of light lines, with a near plane sweeping along it. Viewfinder brackets and a blinking REC lamp sit round it, culled cubes orbit it, and a shroud of black slats hangs from a collar and sways. Netted, it struggles. Beaten, it fills in warm and settles.
    - Pip at your shoulder is now its proper model, turning to face CULL. Its beam brightens as the lock fills and becomes a taut tether while CULL is netted.
60. **CULL's arena, the final fight** (src/game/cullArena.ts, src/render/cullArena.ts, src/levels/mission9.ts): the last boss gets a stage of its own.
    - **The hall:** you walk through a doorway into a tall hall of wall panels with a polished floor of 7×7 tiles.
    - **The cinematic** (14.5 s, the first time only): the letterbox bars come down and the HUD goes. CULL shows itself and rises over the hall, then culls the walls panel by panel round the room, each bursting into cubes and leaving a faint outline. Behind them is the void: a grid far below, a great turning ring of light like a lens's focus scale, and pillars of light in the distance. Then the floor comes apart. The tiles shrink and spread out over the dark to different heights, and some tumble away for good. The camera goes from beside you, to high inside the hall, to low across the breaking floor, to in close on CULL's lens. CULL speaks a line at each beat, then the camera hands back to you. You can't move or be hurt while it plays. Die and try again, and the hall stays broken: CULL just says "STILL LOOKING." and the fight starts.
    - **The field:** floating platforms with jumpable gaps, every one reachable from the lens deck you came in on. Each has a keel underneath with a light at its tip. Whatever you stand on carries you with it. Fall, and you lose some life and start again on the deck.
    - **The floor fights you too,** worse as CULL weakens:
        - **To two thirds health:** the tiles bob. Every few seconds CULL culls a couple of them, mostly ones behind you and sometimes the one you're on. They flicker red first, then they're gone a while, then they rise back.
        - **Then:** as well as that, whole rows and columns slide a slot along, the end tile blinking across to the other end, and more tiles go at once.
        - **Its last phase:** everything is culled but the middle tile, the two in from the deck, and a ring of eight that lifts and turns, carrying you round.
    - CULL itself still hunts you from behind, and Pip's net still catches it. Platforming keeps your eyes ahead, which is exactly when Pip locks on.
    - **New music,** from ElevenLabs' music model (scripts/music.mjs, which reads the key from ~/.elevenlabs_api_key):
        - the cinematic's track, composed in sections timed to its beats and ending on one massive hit;
        - a new battle loop: orchestral, choir, taiko and glitching synths.
61. **CULL from above** (src/game/cull.ts, src/render/cull.ts): CULL no longer keeps to your level.
    - Each time it comes back it picks a height: level with you behind, or up over you (about 35° to nearly straight overhead). Before half health that's 40% of the time; from half health it's 60%, and higher.
    - Pip locks on and nets it up there just the same, so you look up to hit it. Its volleys fire down at you, its lunges are dives down to your level, and netted up high its lash rains down in a cone round where you stand.
    - It tips its lens down at you, and its shine stays on the floor under it, like a shadow. Rivet calls it out the first time it comes back high.
62. **VERTEX redone** (src/game/vertex.ts, src/render/vertex.ts, src/levels/mission1.ts): Mission 1's fight.
    - **A bigger tower:** its floor is 24 m across, up from 12 m, with a ledge round it and crates in the corners and along the sides.
    - **Its shell:** shut while it hops, ricochets and slams, so plain shots glance off (Rivet says so after a few).
      - It opens when it's stuck after a slam, with its spring buried in the floor.
      - It opens when it's dizzy against a wall after a ricochet.
      - It opens when it's knocked out of the air: a full charge shot hitting it mid-hop, mid-slam or mid-ricochet brings it down, stunned.
    - **Ricochet (new):** it squats, spinning and tracking you, and the line it'll take shows on the floor in red, off two to four walls. Then it goes flat out. Get off the line.
    - **Its phases:** at two thirds health it slams through the floor into the tank, as before. At a third it flares: it bounds to the middle and sends out three shockwaves one after another, and from then on its slams come three in a row.
    - **Its model, rebuilt:**
      - a shell of twenty separate plates that lift off and tilt back to open, with a light at every corner and an eye on the front plate;
      - a white-hot core inside, which blazes when the shell is open;
      - seams that glow red as it winds up;
      - a heavy coil spring with a collar and a bolted foot plate;
      - it rolls when it ricochets.
63. **VERTEX's tower, finished** (src/render/tower.ts, src/game/vertex.ts, src/render/vertex.ts):
    - **A roof:** a big wooden cone with an overhang, rafters under it, and a skylight hatch open in the middle with light falling through. VERTEX drops in through it.
    - **Windows:** three a side, lit inside and out, with sunlight slanting in.
    - **Its surfaces, inside:**
      - riveted steel plates on the walls, steel hoops (outside too) and corner posts;
      - copper pipes, a valve wheel and a pressure gauge;
      - a hazard stripe round the ledge edge and a frame round the doorway;
      - deck plates with a lime target on the floor VERTEX breaks (they go when it does);
      - four hanging work lamps.
    - **The ricochet is harder:** faster (22/25/28 m/s, up from 16/18/20) and off more walls (4/5/6, up from 2/3/4).
    - **It rolls:** it pulls its spring up inside while it ricochets, and puts it back out after.
64. **VERTEX's cinematic** (src/game/vertex.ts, src/main.ts): the first time you walk into its tower, about 10 seconds with the letterbox bars, like CULL's.
    - Over your shoulder into the quiet tower, tilting up to the light at the hatch (Rivet: "It's gone quiet in there...").
    - VERTEX hops onto the hatch's rim and peers down at you; the camera is up under the roof with it.
    - It drops through and lands in the middle like a bomb: a shockwave that can't hurt you, then the boss music.
    - In close, it opens its shell to show its core and says its piece; its seams glow as it gets ready, and the camera hands back to you.
    - A retry skips it: "BACK AGAIN? BOING."
65. **FACE redone** (src/game/face.ts, src/levels/mission3.ts, src/render/face.ts, src/render/faceDome.ts):
    - **Out of the water:** it pumped its dome dry. Through the doorway (the sea held back by a hex membrane) and down the steps into a hall of hex floor plates, with a raised platform in each corner, four pylons to hide behind, plated walls with cyan strips, and a honeycomb force field overhead. The shell/core fight is the same at heart.
    - **Pods (new):** it launches little turret pods that latch onto the walls and pylons. One shot pops one, but it sends more (up to 3, then 5 at half health). Each one still up makes its gaps grow back 35% faster, so ignoring them gets worse and worse.
    - **Fortify (new):** at half health and again at a quarter, its shell locks solid and goes gold (nothing breaks a panel), and it tethers itself to 3, then 4, anchor pods high on the walls. Shoot every anchor down and the shell bursts: it sags, wide open all round, for about 4.5 seconds.
    - **Scan (new):** its eyes open into a lens and a red line goes down on the floor; then a sheet of light sweeps round the room. Jump it, stand on a step or a platform, or get a pylon between you and it. Two beams at half health.
    - **Its model, rebuilt:**
      - each panel is a honeycomb like CLIP's walls, with light rippling through it and a bright rim, and half its cells go out after one hit;
      - an armoured core with glowing seams, a mask with a brow and slit eyes, a lens between them, fins round the back, and three gyro rings turning round it.
    - **New lines** for the pods, fortify, the anchors, the burst and the beam.
66. **FACE's cinematic** (src/game/face.ts, src/render/face.ts, src/render/faceDome.ts, src/main.ts): the first time you walk into its dome, about 11 seconds with the letterbox bars, like VERTEX's and CULL's.
    - From the landing: the hall's quiet, and FACE's bare core hangs in the middle with its gyros turning and its eyes dark ("HALT. YOU ARE OUTSIDE.").
    - Low by a pylon, looking up: the pylons light one by one, and the force field surges on overhead.
    - Circling it, close: its panels fly in from the walls one by one and swirl into place round the core, each locking in with a click.
    - The shell seals with a flash, its eyes light, the boss music comes in, and it says its piece in close-up. Then the camera hands back to you, standing in the hall facing it.
    - A retry skips it: "BACK AGAIN. I HAVE ALREADY BEEN REPAIRED."
67. **The way into FACE's dome, and spikes in the pits** (src/levels/mission3.ts, src/render/faceDome.ts, src/render/spikes.ts, src/game/sim.ts):
    - **A tunnel instead of a wall of water at the door:** it runs into the reef wall, and its floor steps up out of the sea (four steps of 1.2 m, easy hops in the water) to a dry landing just over the waterline, then down dry steps to the dome's door. There's no water face anywhere: the sea just laps at the bottom of the steps.
    - **Dressed:** plated walls with cyan strips like the hall's, a light down the ceiling, lamps over the landing and the door, and hazard stripes on every step edge. The old hex membrane in the doorway is gone.
    - **Spikes in the pits:** the trench and the current's sinkhole now have a real bottom, lined with a bed of steel spikes (about 940 of them, each a little different). Land on them and it's as bad as a fall ("SPIKES!"), back to your checkpoint.
68. **FOG redone, with a cinematic** (src/game/fog.ts, src/render/fog.ts, src/render/grove.ts, src/levels/mission5.ts, src/main.ts):
    - **Its grove:** a hollow of dead trees round a wide pond, with tussock islands, six standing stones to hide behind, and six lanterns on posts round the water.
    - **Invisible until a shot finds it.** Pip, caged in its chest, beeps and blinks red through the mist, so you can tell where it is; rings on the water show where it moves.
    - **Lanterns:** shoot one to light it. Its light burns the mist off nearby, and FOG in that light shows as a dark shape that's easier to flush out. FOG goes to lit lanterns to snuff them, and holds still while it does: that's your chance. Flush it mid-snuff and the lantern stays lit.
    - **Whiteout, from half health:** it breathes in, then the mist closes in (sky and all) until only Pip's light shows, and it comes for you.
    - **Pip fights back at a third:** Pip's light stays on, so FOG is always found, and it lunges twice in a row.
    - **Its model rebuilt:** a hooded wraith of drifting mist, with long swaying arms that reach when it lunges, pale eyes in a dark hood, and a cage of ribs with Pip curled up inside it.
    - **A cinematic, the first time in (about 11.5 s, letterboxed):** every lantern lit; a trail of rings crosses the pond at you, the lanterns going out one by one behind it; FOG rises out of the water in front of you, Pip glowing in its chest; it says its piece, Pip bweeps faintly, and it sinks back into the mist. A retry skips it.
    - **Fix: a stall picking up a core on FACE's stage.** Each core's light was hidden with it, which changes the scene's light count, so three.js recompiled every lit material at once (about half a second). Its light now stays and dims to nothing instead. FOG's Pip light avoids the same trap.
