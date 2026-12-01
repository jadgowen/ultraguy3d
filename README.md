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
  - `targets.ts`: practice drones (3 hits, respawn after 4 s).
  - `level.ts`: the level as a list of boxes plus spawn, pit depth and drone spots.
- `src/render/`: Three.js. `world.ts` builds lit, world-aligned tiled blocks, sky and sun; `viewmodel.ts` is the arm cannon (drawn in a second pass so it never clips into walls); `effects.ts` has pellets, drones and particles.
- `src/main.ts`: fixed 120 Hz simulation step, the frame loop, pits and health.
- `src/input.ts`, `src/hud.ts`: keyboard/mouse with pointer lock; DOM HUD (segmented health bar, crosshair, FPS, drone count).

In dev builds `window.__ug` exposes the player, drones and shots, `__ug.start()` starts without pointer lock,
and `__ug.debug.input = { moveZ: 1, firePressed: true }` fakes input (handy for automated browser checks).

## Rounds
1. **A room to run and shoot in**: arena, steps and a ledge, a pit run over floating platforms, arm cannon, practice drones, health bar (pits cost 7 of 28).
