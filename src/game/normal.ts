// NORMAL, CULL's sixth lieutenant (docs/story.md): the fortress's keeper, which decides which way is up. It
// fights in a room that turns (src/game/turn.ts). Shots glance off it, all of them, unless it's off its
// feet: shoot one of the room's switches and the room turns a quarter turn under it. You're carried round;
// it isn't ready for it, and is thrown down, dazed, open for a few seconds. Its attacks:
//  - volley: a fan of arrows (it's a surface normal: all arrow)
//  - spikes: marks on the floor under you, then spikes up out of them. Move.
//  - slam: it stamps, and a shockwave runs out along the floor. Jump it.
// At half health it turns the room itself now and then (it's ready for those), and attacks faster.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type RoomSpec, type Turn, quarterPoint } from './turn';
import type { Wave } from './vertex';

export const NORMAL = {
  hp: 24,
  centreY: 1.5,
  radius: 1.0,
  height: 3.0,
  introTime: 2.4,
  idleTime: [1.4, 0.9],
  walk: 3,
  /** Volley: wind-up, then a fan of arrows. */
  volleyWind: [0.7, 0.5],
  arrowCount: [3, 5],
  arrowSpread: 0.2,
  arrowSpeed: 13,
  arrowDamage: 3,
  /** Spikes: marks under you, one after another; each rises after its warning. */
  spikeMarks: [2, 3],
  spikeEvery: [0.6, 0.45],
  spikeWarn: [1.0, 0.8],
  spikeUp: 0.55,
  spikeRadius: 1.6,
  spikeHeight: 1.4,
  spikeDamage: 5,
  /** Slam: wind-up, then a shockwave along the floor. */
  slamWind: [0.8, 0.6],
  waveSpeed: [9, 11],
  waveReach: 14,
  waveDamage: 4,
  /** Off its feet after you turn the room under it. */
  dazed: 2.8,
  /** At half health, it turns the room itself this often. */
  selfTurn: 8,
  contactDamage: 4,
  dyingTime: 2.6,
};

export interface Spike {
  pos: Vec3;
  /** Seconds until it rises. */
  warn: number;
  /** Seconds it's still up (0 before it rises). */
  up: number;
  hit: boolean;
}

export interface NormalState {
  room: RoomSpec;
  /** Where it's walking to. */
  target: Vec3;
  spikes: Spike[];
  waves: Wave[];
  /** Seconds to its own next turn of the room (half health). */
  turnT: number;
  marks: number;
  fired: boolean;
}

export interface NormalOut {
  shots: EnemyShot[];
  /** A spike mark appeared; spikes rose. */
  marked: boolean;
  rose: Vec3[];
  /** It stamped: a shockwave from here. */
  wave: Vec3 | null;
  /** It wants the room turned (half health): the sim picks a switch. */
  turn: boolean;
}

const half = (b: Boss) => b.hp <= NORMAL.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createNormal(spawn: BossSpawn): NormalState {
  const room = spawn.room ?? { id: 'arena', centre: { x: spawn.pos.x, y: spawn.pos.y + 7, z: spawn.pos.z }, half: 7 };
  return { room, target: { ...spawn.pos }, spikes: [], waves: [], turnT: NORMAL.selfTurn, marks: 0, fired: false };
}

export const normalCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + NORMAL.centreY, z: b.pos.z });
/** Shots reach it (and glance off, unless it's dazed). */
export const normalTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
/** Off its feet: it can be hurt. */
export const normalOpen = (b: Boss) => b.mode === 'dazed';

export function normalTouches(b: Boss, box: Box): boolean {
  if (!normalTangible(b) || b.mode === 'dazed') return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + NORMAL.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.8;
}

/** Is the player on a spike that's up? */
export function spikeHits(s: Spike, feet: Vec3): boolean {
  return !s.hit && s.up > 0 && Math.hypot(feet.x - s.pos.x, feet.z - s.pos.z) < NORMAL.spikeRadius && feet.y < s.pos.y + NORMAL.spikeHeight;
}

/** The room's floor (whichever face is down now, it's at the same height: it's a cube). */
const floorY = (r: RoomSpec) => r.centre.y - r.half;

/** Keeps a point on the floor, a step in from the walls. */
function onFloor(r: RoomSpec, p: Vec3, margin = 1.2): Vec3 {
  const lim = r.half - margin;
  const c = r.centre;
  return { x: Math.max(c.x - lim, Math.min(c.x + lim, p.x)), y: floorY(r), z: Math.max(c.z - lim, Math.min(c.z + lim, p.z)) };
}

/**
 * The room turned under it. It's carried round with it and drops to the new floor. If you turned it
 * (`byYou`), it's thrown off its feet: dazed. Its spikes and waves are gone (the floor they were on isn't).
 */
export function normalTurned(b: Boss, t: Turn, byYou: boolean): void {
  const n = b.normal!;
  const c = normalCentre(b);
  const q = quarterPoint(c, n.room.centre, t.axis, t.dir);
  b.pos = onFloor(n.room, q);
  n.target = { ...b.pos };
  n.spikes = [];
  n.waves = [];
  if (b.mode === 'dying' || b.mode === 'dead' || b.mode === 'dormant' || b.mode === 'intro') return;
  setMode(b, byYou ? 'dazed' : 'idle');
}

function wanderTarget(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const r = b.normal!.room;
  for (let i = 0; i < 8; i++) {
    const p = onFloor(r, { x: r.centre.x + (rng() * 2 - 1) * r.half, y: 0, z: r.centre.z + (rng() * 2 - 1) * r.half }, 1.5);
    if (Math.hypot(p.x - feet.x, p.z - feet.z) > 4) return p;
  }
  return onFloor(r, r.centre);
}

function volley(b: Boss, chest: Vec3): EnemyShot[] {
  const from = { x: b.pos.x, y: b.pos.y + NORMAL.height - 0.2, z: b.pos.z }; // off the tip of its arrow
  const dx = chest.x - from.x, dy = chest.y - from.y, dz = chest.z - from.z;
  const base = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz) || 1);
  const n = pick(b, NORMAL.arrowCount);
  const shots: EnemyShot[] = [];
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * NORMAL.arrowSpread;
    const s = NORMAL.arrowSpeed;
    shots.push({
      pos: { ...from },
      vel: { x: Math.sin(a) * Math.cos(pitch) * s, y: Math.sin(pitch) * s, z: Math.cos(a) * Math.cos(pitch) * s },
      life: ENEMY_SHOT.life,
      look: 'arrow',
      damage: NORMAL.arrowDamage,
    });
  }
  return shots;
}

function chooseNext(b: Boss, rng: () => number): void {
  const pool = (['volley', 'strike', 'slam', 'volley'] as BossMode[]).filter((m) => m !== b.last);
  setMode(b, pool[Math.floor(rng() * pool.length)]);
  b.normal!.marks = 0;
  b.normal!.fired = false;
}

export function stepNormal(b: Boss, dt: number, ctx: BossContext): NormalOut {
  const n = b.normal!;
  const out: NormalOut = { shots: [], marked: false, rose: [], wave: null, turn: false };
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };

  // Spikes and waves run on whatever it's doing
  for (let i = n.spikes.length - 1; i >= 0; i--) {
    const s = n.spikes[i];
    if (s.warn > 0) {
      s.warn -= dt;
      if (s.warn <= 0) {
        s.up = NORMAL.spikeUp;
        out.rose.push({ ...s.pos });
      }
    } else {
      s.up -= dt;
      if (s.up <= 0) n.spikes.splice(i, 1);
    }
  }
  for (let i = n.waves.length - 1; i >= 0; i--) {
    const w = n.waves[i];
    w.r += w.speed * dt;
    if (w.r > NORMAL.waveReach) n.waves.splice(i, 1);
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (NORMAL.introTime - 0.4)));
      if (b.t >= NORMAL.introTime) {
        setMode(b, 'idle');
        n.target = wanderTarget(b, ctx.feet, ctx.rng);
      }
      break;
    case 'idle': {
      facePlayer();
      const dx = n.target.x - b.pos.x, dz = n.target.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const step = NORMAL.walk * dt;
      if (d > step) {
        b.pos.x += (dx / d) * step;
        b.pos.z += (dz / d) * step;
      }
      if (half(b)) {
        n.turnT -= dt;
        if (n.turnT <= 0) {
          n.turnT = NORMAL.selfTurn;
          out.turn = true;
          break;
        }
      }
      if (b.t >= pick(b, NORMAL.idleTime)) chooseNext(b, ctx.rng);
      break;
    }
    case 'volley':
      facePlayer();
      b.charge = Math.min(1, b.t / pick(b, NORMAL.volleyWind));
      if (!n.fired && b.t >= pick(b, NORMAL.volleyWind)) {
        n.fired = true;
        out.shots = volley(b, ctx.chest);
      }
      if (b.t >= pick(b, NORMAL.volleyWind) + 0.4) {
        b.charge = 0;
        setMode(b, 'idle');
        n.target = wanderTarget(b, ctx.feet, ctx.rng);
      }
      break;
    case 'strike': {
      facePlayer();
      const marks = pick(b, NORMAL.spikeMarks), every = pick(b, NORMAL.spikeEvery);
      if (n.marks < marks && b.t >= 0.3 + n.marks * every) {
        n.spikes.push({ pos: onFloor(n.room, ctx.feet, 0.5), warn: pick(b, NORMAL.spikeWarn), up: 0, hit: false });
        n.marks++;
        out.marked = true;
      }
      if (n.marks >= marks && b.t >= 0.3 + (marks - 1) * every + 0.4) setMode(b, 'idle');
      break;
    }
    case 'slam':
      facePlayer();
      b.charge = Math.min(1, b.t / pick(b, NORMAL.slamWind));
      if (!n.fired && b.t >= pick(b, NORMAL.slamWind)) {
        n.fired = true;
        n.waves.push({ centre: { ...b.pos }, r: NORMAL.radius, speed: pick(b, NORMAL.waveSpeed), hit: false });
        out.wave = { ...b.pos };
      }
      if (b.t >= pick(b, NORMAL.slamWind) + 0.5) {
        b.charge = 0;
        setMode(b, 'idle');
      }
      break;
    case 'dazed':
      // On its back, arrow down: now it can be hurt
      b.charge = 0;
      if (b.t >= NORMAL.dazed) {
        setMode(b, 'idle');
        n.target = wanderTarget(b, ctx.feet, ctx.rng);
      }
      break;
    case 'dying':
      n.spikes = [];
      n.waves = [];
      if (b.t >= NORMAL.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'idle');
  }
  return out;
}
