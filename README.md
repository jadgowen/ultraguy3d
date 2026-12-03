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
12. **Mission 2: CUTTING EDGE**: the industrial district, an escort. Rivet's tow truck and Black Jared's food truck drive the road behind you; CULL's barricades stop them (shoot them down), drones go for the trucks (the CONVOY bar; wrecked, you go back to the checkpoint), and each stretch of road is deleted once the convoy's past it. At the river the convoy crawls over the bridge while drones fly in over the water. Then EDGE drops onto the bridge for a duel: his guard turns shots from the front (circle him, or hit him while he recovers), slashes up close, waves skimming the deck at waist height (jump or slide), and cuts in the bridge under your feet that grow back. Beat him for the EDGE BLADE: R, right click, pad RB or the CUT button. Three cuts in a row, hold to lunge, and swing into a shot to send it back. The 2D game's foundry theme.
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
