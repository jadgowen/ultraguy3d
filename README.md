# Ultraguy 3D

A first-person follow-up to Ultraguy. TypeScript + Three.js + Vite, built in rounds like the 2D game.

```bash
npm install
npm run dev      # http://localhost:5174 (5173 is left for the 2D game)
npm test         # Vitest
npm run build    # typecheck + tests + static files in dist/
```

## Controls
WASD move, mouse look (click to lock the pointer), Space jump (hold for higher), click fire, Esc pause.

## Layout
- `src/game/`: pure game logic, no Three.js, so Vitest can run it in Node.
  - `collision.ts`: box collision (axis by axis, in sub-steps so nothing tunnels), ray-vs-box, segment-vs-sphere.
  - `player.ts`: movement with a platformer feel: snappy run, air control, variable jump height, coyote time, jump buffer. All numbers in `TUNING`.
  - `shots.ts`: visible pellets, three on screen at once, aimed from the arm toward whatever is under the crosshair.
  - `enemies.ts`: drones (hover, eye glows, then fire a slow pink shot) and hoppers (chase on foot, hop, won't walk off ledges, bounce off after hitting you). All numbers in `DRONE` / `HOPPER`.
  - `pickups.ts`: health capsules, placed or dropped by enemies (small +4, big +10).
  - `sim.ts`: the whole game state and one fixed step: damage, blinking invulnerability, knockback, pits, checkpoints, death and respawn. Reports events (`fire`, `hurt`, `enemyKilled`...) for main.ts to show.
  - `level.ts`: the level as a list of boxes plus spawn, pit depth, checkpoints, enemies and pickups.
- `src/render/`: Three.js. `world.ts` builds lit, world-aligned tiled blocks, sky and sun; `viewmodel.ts` is the arm cannon (drawn in a second pass so it never clips into walls); `effects.ts` has pellets, drones and particles.
- `src/main.ts`: runs the sim at a fixed 120 Hz, turns its events into particles and banners, draws.
- `src/input.ts`, `src/hud.ts`: keyboard/mouse with pointer lock; DOM HUD (segmented health bar, crosshair, FPS, drone count).

In dev builds `window.__ug.sim` is the live game state, `__ug.start()` starts without pointer lock,
and `__ug.debug.input = { moveZ: 1, firePressed: true }` fakes input (handy for automated browser checks).

## Rounds
1. **A room to run and shoot in**: arena, steps and a ledge, a pit run over floating platforms, arm cannon, practice drones, health bar (pits cost 7 of 28).
2. **Enemies that fight back**: shooting drones and hopping chasers, damage with knockback and blinking, death and respawn at a checkpoint, health capsules (placed and dropped), AREA CLEAR when all nine are down.
