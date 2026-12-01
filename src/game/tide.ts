// TIDE, the Leviathan from the 2D game's Reef, now in 3D. He lives in a pool with islands in the
// middle and a walkway around it, and his coils follow his head through the water.
//  - circling: swims round the pool under the surface (only safe to stand in the water if he's far)
//  - surface: rears up out of the water, facing you, and spits a fan of slow bubbles
//  - lunge: lights glow in a line across the water through where you stand; then he bursts out and
//    charges along it at your height. Step off the line (or jump high).
// At half health he swims faster, spits more and lunges twice in a row. Weak to the Spark Ring.
// Pure logic. Only types come from boss.ts (which calls in here), so there's no import loop.
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const TIDE = {
  headRadius: 1.0,
  segmentRadius: 0.75,
  segments: 9,
  /** Seconds of the head's path between one coil and the next. */
  segmentGap: 0.12,
  depth: 1.3, // how far under the surface he swims
  swimSpeed: [0.7, 1.05], // radians per second round the pool
  circleTime: [2.4, 1.5],
  introTime: 2.2,
  riseTime: 0.6,
  surfaceHold: [2.0, 1.7],
  spitAt: [0.8, 1.4], // seconds into surfacing; the second only at half health
  bubbleCount: [3, 5],
  bubbleSpread: 0.3,
  bubbleSpeed: 7,
  bubbleDamage: 3,
  lungeWarn: [1.1, 0.8],
  lungeTime: [1.1, 0.9],
  lunges: [1, 2],
  /** He charges past you this far. */
  overshoot: 3,
  dyingTime: 2.6,
};

export interface TideState {
  /** Middle of the pool, at the water's surface. */
  centre: Vec3;
  /** He swims an oval this wide (x) and deep (z) round the middle, inside the pool's water. */
  rx: number;
  rz: number;
  angle: number;
  /** Where his head has been, newest first, one sample per HISTORY_STEP. */
  history: Vec3[];
  histTimer: number;
  /** The lunge he's lined up (shown as glowing lights while he winds up). */
  from: Vec3;
  to: Vec3;
  lungesLeft: number;
  spat: number;
}

const HISTORY_STEP = 0.03;
/** How far inside the pool's edge he stays (his head is 1 m round). */
const SWIM_MARGIN = 2;
const HISTORY_LEN = Math.ceil((TIDE.segments * TIDE.segmentGap) / HISTORY_STEP) + 2;

const isPhase2 = (b: Boss) => b.hp <= 14;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[isPhase2(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createTide(spawn: BossSpawn): TideState {
  // The middle of his pool's water, at its surface (wherever in the pool he was placed).
  const cells = spawn.arena.length ? spawn.arena : [spawn.pos];
  const c = {
    x: cells.reduce((a, p) => a + p.x, 0) / cells.length,
    y: spawn.pos.y,
    z: cells.reduce((a, p) => a + p.z, 0) / cells.length,
  };
  // An oval that keeps his head and coils inside the water: the pool's half-size (out to the edge of
  // its outer cells, a cell is 2 m) less a margin, so he never swims under the walkway.
  const half = (k: 'x' | 'z') => Math.max(...cells.map((p) => Math.abs(p[k] - c[k]))) + 1;
  const rx = Math.max(2.5, half('x') - SWIM_MARGIN);
  const rz = Math.max(2.5, half('z') - SWIM_MARGIN);
  const start = { x: c.x + rx, y: c.y - TIDE.depth, z: c.z };
  return {
    centre: { ...c },
    rx,
    rz,
    angle: 0,
    history: Array.from({ length: HISTORY_LEN }, () => ({ ...start })),
    histTimer: 0,
    from: { ...start },
    to: { ...start },
    lungesLeft: 0,
    spat: 0,
  };
}

const circlePoint = (s: TideState, angle: number, y: number): Vec3 => ({
  x: s.centre.x + Math.cos(angle) * s.rx,
  y,
  z: s.centre.z + Math.sin(angle) * s.rz,
});

/** Distance from the middle to his oval, in direction (ux, uz). */
const ovalReach = (s: TideState, ux: number, uz: number) => 1 / Math.hypot(ux / s.rx, uz / s.rz);

export const tideCentre = (b: Boss): Vec3 => ({ ...b.pos });

/** His coils, head first: where each one is along the path his head took. */
export function tideSegments(b: Boss): Vec3[] {
  const h = b.tide!.history;
  const per = Math.round(TIDE.segmentGap / HISTORY_STEP);
  return Array.from({ length: TIDE.segments }, (_, i) => h[Math.min(h.length - 1, (i + 1) * per)]);
}

const lungeWarn = (b: Boss) => pick(b, TIDE.lungeWarn);

/** His head can be shot when it's out of the water: rearing up, or mid-lunge. */
export function tideTangible(b: Boss): boolean {
  if (b.mode === 'surface') return b.t > TIDE.riseTime * 0.6;
  if (b.mode === 'lunge') return b.t >= lungeWarn(b);
  return false;
}

function sphereTouchesBox(c: Vec3, r: number, box: Box): boolean {
  const x = Math.max(box.min.x, Math.min(c.x, box.max.x));
  const y = Math.max(box.min.y, Math.min(c.y, box.max.y));
  const z = Math.max(box.min.z, Math.min(c.z, box.max.z));
  return Math.hypot(x - c.x, y - c.y, z - c.z) < r;
}

/** His head or any coil touching the player (under water too: his pool isn't safe while he's near). */
export function tideTouches(b: Boss, playerBox: Box): boolean {
  if (b.mode === 'dormant' || b.mode === 'intro' || b.mode === 'dying' || b.mode === 'dead') return false;
  if (sphereTouchesBox(b.pos, TIDE.headRadius, playerBox)) return true;
  return tideSegments(b).some((p) => sphereTouchesBox(p, TIDE.segmentRadius, playerBox));
}

/** Lines up a lunge across the pool, through where the player is, at their height. */
function aimLunge(b: Boss, ctx: BossContext): void {
  const s = b.tide!;
  let ux = ctx.feet.x - s.centre.x, uz = ctx.feet.z - s.centre.z;
  let d = Math.hypot(ux, uz);
  if (d < 0.5) {
    const a = ctx.rng() * Math.PI * 2;
    ux = Math.cos(a);
    uz = Math.sin(a);
    d = 0;
  } else {
    ux /= d;
    uz /= d;
  }
  const y = Math.max(s.centre.y + 0.8, ctx.chest.y);
  const r = ovalReach(s, ux, uz);
  const reach = Math.max(r, d) + TIDE.overshoot;
  s.from = { x: s.centre.x - ux * r, y, z: s.centre.z - uz * r };
  s.to = { x: s.centre.x + ux * reach, y, z: s.centre.z + uz * reach };
}

function spit(b: Boss, chest: Vec3): EnemyShot[] {
  const h = b.pos;
  const dx = chest.x - h.x, dy = chest.y - h.y, dz = chest.z - h.z;
  const flat = Math.hypot(dx, dz) || 1;
  const base = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, flat);
  const n = pick(b, TIDE.bubbleCount);
  const v = TIDE.bubbleSpeed;
  return Array.from({ length: n }, (_, i) => {
    const a = base + (i - (n - 1) / 2) * TIDE.bubbleSpread;
    return {
      pos: { ...h },
      vel: { x: Math.sin(a) * Math.cos(pitch) * v, y: Math.sin(pitch) * v, z: Math.cos(a) * Math.cos(pitch) * v },
      life: ENEMY_SHOT.life + 1,
      look: 'bubble' as const,
      damage: TIDE.bubbleDamage,
    };
  });
}

const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * Math.min(1, rate * dt);

/** One step of Tide. Returns any bubbles he spat. */
export function stepTide(b: Boss, dt: number, ctx: BossContext): EnemyShot[] {
  const s = b.tide!;
  const shots: EnemyShot[] = [];
  const surfaceY = s.centre.y;
  const under = surfaceY - TIDE.depth;
  const faceTo = (p: Vec3) => {
    b.yaw = Math.atan2(-(p.x - b.pos.x), -(p.z - b.pos.z));
  };
  const swim = (speed: number) => {
    const before = circlePoint(s, s.angle, 0);
    s.angle += speed * dt;
    const after = circlePoint(s, s.angle, 0);
    b.pos.x = after.x;
    b.pos.z = after.z;
    faceTo({ x: after.x + (after.x - before.x), y: 0, z: after.z + (after.z - before.z) });
  };

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro': {
      // Rises out of the water where he is, his bar filling.
      const p = circlePoint(s, s.angle, 0);
      b.pos = { x: p.x, y: under + Math.min(1, b.t / 1.2) * (TIDE.depth + 1.5), z: p.z };
      faceTo(ctx.feet);
      b.fade = 1;
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (TIDE.introTime - 0.4)));
      if (b.t >= TIDE.introTime) setMode(b, 'idle');
      break;
    }
    case 'idle':
      swim(pick(b, TIDE.swimSpeed));
      b.pos.y = ease(b.pos.y, under, 4, dt);
      if (b.t >= pick(b, TIDE.circleTime)) {
        if (b.last === 'surface') {
          setMode(b, 'lunge');
          s.lungesLeft = pick(b, TIDE.lunges);
          aimLunge(b, ctx);
        } else {
          setMode(b, 'surface');
          s.spat = 0;
        }
      }
      break;
    case 'surface': {
      swim(pick(b, TIDE.swimSpeed) * 0.15);
      faceTo(ctx.feet);
      b.pos.y = ease(b.pos.y, surfaceY + 1.6, 1 / TIDE.riseTime * 3, dt);
      const spits = isPhase2(b) ? 2 : 1;
      if (s.spat < spits && b.t >= TIDE.spitAt[s.spat]) {
        shots.push(...spit(b, ctx.chest));
        s.spat++;
      }
      if (b.t >= pick(b, TIDE.surfaceHold)) setMode(b, 'idle');
      break;
    }
    case 'lunge': {
      const warn = lungeWarn(b);
      if (b.t < warn) {
        // Wind-up: slip under to the start of the line.
        b.pos.x = ease(b.pos.x, s.from.x, 6, dt);
        b.pos.z = ease(b.pos.z, s.from.z, 6, dt);
        b.pos.y = ease(b.pos.y, under, 6, dt);
        faceTo(s.to);
        break;
      }
      const u = Math.min(1, (b.t - warn) / pick(b, TIDE.lungeTime));
      b.pos = {
        x: s.from.x + (s.to.x - s.from.x) * u,
        y: s.from.y + Math.sin(Math.PI * u) * 1.0,
        z: s.from.z + (s.to.z - s.from.z) * u,
      };
      faceTo(s.to);
      if (u >= 1) {
        s.lungesLeft--;
        // Back into the water, nearest point of his circle
        s.angle = Math.atan2((b.pos.z - s.centre.z) / s.rz, (b.pos.x - s.centre.x) / s.rx);
        const back = circlePoint(s, s.angle, under);
        b.pos = back;
        if (s.lungesLeft > 0) {
          b.t = warn * 0.4; // a shorter wind-up for the second one
          aimLunge(b, ctx);
        } else setMode(b, 'idle');
      }
      break;
    }
    case 'dying':
      b.pos.y -= dt * 0.8;
      if (b.t >= TIDE.dyingTime) setMode(b, 'dead');
      break;
    default:
      break;
  }

  // Remember where his head has been, for his coils to follow.
  s.histTimer += dt;
  while (s.histTimer >= HISTORY_STEP) {
    s.histTimer -= HISTORY_STEP;
    s.history.unshift({ ...b.pos });
    s.history.length = HISTORY_LEN;
  }
  return shots;
}

/** Lights on the water along his next lunge, while he winds up (empty otherwise). */
export function lungeLights(b: Boss, count = 12): Vec3[] {
  if (!b.tide || b.mode !== 'lunge' || b.t >= lungeWarn(b)) return [];
  const s = b.tide;
  return Array.from({ length: count }, (_, i) => {
    const u = i / (count - 1);
    // Just above the walkway, so they show over it as well as over the water
    return { x: s.from.x + (s.to.x - s.from.x) * u, y: s.centre.y + 0.45, z: s.from.z + (s.to.z - s.from.z) * u };
  });
}
