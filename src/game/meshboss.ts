// MESH, the lieutenants' last stand (Mission 8, docs/story.md): CULL stitched what was left of them into one
// body, in the backface of Rivet's old workshop. It wears one lieutenant at a time, and changes every few
// seconds (a shimmer as it does), so the fight is all of theirs again, remixed:
//  - VERTEX: hops high and comes down where you are; the landing sends a shockwave along the floor. Jump it.
//  - NORMAL: marks the floor under you, one after another; spikes come up out of each. Keep moving.
//  - RAY: locks a beam onto you, then fires. Get something solid between you first (the pillars).
//  - CLIP: flickers out (shots go through it), comes back somewhere else and fires glitch shots that go
//    through walls (so the pillars are no use against this one).
// It can be hurt whenever it's solid. At half health it changes faster and does everything quicker.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import type { Spike } from './normal';
import type { Wave } from './vertex';

export type MeshForm = 'vertex' | 'normal' | 'ray' | 'clip';
export const FORMS: readonly MeshForm[] = ['vertex', 'normal', 'ray', 'clip'];

export const MESH = {
  hp: 32,
  centreY: 1.6,
  radius: 1.2,
  height: 3.2,
  introTime: 2.6,
  /** How long it wears each lieutenant, and the shimmer as it changes. */
  formTime: [9, 6.5],
  shift: 0.7,
  idleTime: [1.1, 0.7],
  walk: 2.5,
  /** VERTEX: a hop to where you are, and the shockwave when it lands. */
  hopWind: [0.5, 0.35],
  hopTime: 0.9,
  hopHeight: 4.5,
  waveSpeed: [10, 12],
  waveReach: 16,
  waveDamage: 4,
  /** NORMAL: spike marks under you. */
  spikeMarks: [3, 4],
  spikeEvery: [0.55, 0.42],
  spikeWarn: [0.95, 0.8],
  spikeUp: 0.5,
  spikeRadius: 1.5,
  spikeHeight: 1.4,
  spikeDamage: 5,
  /** RAY: the beam finds you, follows you (a little behind), then it fires. */
  aimTime: [1.4, 1.1],
  aimFollow: 4,
  snipeDamage: 6,
  /** CLIP: flickered out this long, then a burst of glitch shots. */
  phaseTime: 1.2,
  burstCount: [4, 6],
  burstEvery: [0.16, 0.12],
  burstSpeed: 12,
  burstDamage: 3,
  contactDamage: 4,
  dyingTime: 3,
};

export interface MeshState {
  form: MeshForm;
  /** Seconds left in this form. */
  formT: number;
  min: { x: number; z: number };
  max: { x: number; z: number };
  floorY: number;
  /** A hop: from, to, how far through (seconds). */
  hop: { from: Vec3; to: Vec3; t: number } | null;
  waves: Wave[];
  spikes: Spike[];
  /** Where RAY's beam is on you (null: not aiming). */
  aim: Vec3 | null;
  marks: number;
  fired: number;
  target: Vec3;
}

export interface MeshOut {
  shots: EnemyShot[];
  /** It changed: into this. */
  shifted: MeshForm | null;
  /** It landed from a hop (a shockwave from here). */
  landed: Vec3 | null;
  marked: boolean;
  rose: Vec3[];
  /** RAY's shot: from, to, and whether it found you (nothing in the way). */
  snipe: { from: Vec3; to: Vec3; hit: boolean } | null;
  phased: boolean;
  surfaced: boolean;
}

const half = (b: Boss) => b.hp <= MESH.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

/** Its arena's floor points (the spawn's `arena`) give its edges. */
export function createMesh(spawn: BossSpawn): MeshState {
  const pts = spawn.arena.length ? spawn.arena : [spawn.pos];
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  return {
    form: 'vertex',
    formT: MESH.formTime[0],
    min: { x: Math.min(...xs), z: Math.min(...zs) },
    max: { x: Math.max(...xs), z: Math.max(...zs) },
    floorY: spawn.pos.y,
    hop: null,
    waves: [],
    spikes: [],
    aim: null,
    marks: 0,
    fired: 0,
    target: { ...spawn.pos },
  };
}

export const meshCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + MESH.centreY, z: b.pos.z });
/** Solid: shots hit it (and hurt). Flickered out (its CLIP), they go through. */
export const meshTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'phase' && b.mode !== 'dying' && b.mode !== 'dead';

export function meshTouches(b: Boss, box: Box): boolean {
  if (!meshTangible(b)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + MESH.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 1;
}

/** Is the player on a spike that's up? */
export function meshSpikeHits(s: Spike, feet: Vec3): boolean {
  return !s.hit && s.up > 0 && Math.hypot(feet.x - s.pos.x, feet.z - s.pos.z) < MESH.spikeRadius && feet.y < s.pos.y + MESH.spikeHeight;
}

function keepIn(m: MeshState, p: Vec3): Vec3 {
  return { x: Math.max(m.min.x, Math.min(m.max.x, p.x)), y: m.floorY, z: Math.max(m.min.z, Math.min(m.max.z, p.z)) };
}

/** Somewhere well away from you to come back at (CLIP), or to wander to. */
function awayFrom(m: MeshState, feet: Vec3, rng: () => number): Vec3 {
  for (let i = 0; i < 10; i++) {
    const p = { x: m.min.x + rng() * (m.max.x - m.min.x), y: m.floorY, z: m.min.z + rng() * (m.max.z - m.min.z) };
    if (Math.hypot(p.x - feet.x, p.z - feet.z) > 7) return p;
  }
  return { x: (m.min.x + m.max.x) / 2, y: m.floorY, z: (m.min.z + m.max.z) / 2 };
}

/** The attack its current form makes. */
function attack(b: Boss, ctx: BossContext): void {
  const m = b.mesh!;
  m.marks = 0;
  m.fired = 0;
  if (m.form === 'vertex') setMode(b, 'hop');
  else if (m.form === 'normal') setMode(b, 'strike');
  else if (m.form === 'ray') {
    setMode(b, 'volley');
    m.aim = { ...ctx.chest };
  } else {
    setMode(b, 'phase');
    m.target = awayFrom(m, ctx.feet, ctx.rng);
  }
}

function glitchShot(b: Boss, chest: Vec3, rng: () => number): EnemyShot {
  const from = meshCentre(b);
  const aim = { x: chest.x + (rng() - 0.5) * 0.8, y: chest.y + (rng() - 0.5) * 0.4, z: chest.z + (rng() - 0.5) * 0.8 };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  const s = MESH.burstSpeed;
  return { pos: from, vel: { x: (dx / l) * s, y: (dy / l) * s, z: (dz / l) * s }, life: ENEMY_SHOT.life, look: 'glitch', damage: MESH.burstDamage, phase: true };
}

export function stepMesh(b: Boss, dt: number, ctx: BossContext): MeshOut {
  const m = b.mesh!;
  const out: MeshOut = { shots: [], shifted: null, landed: null, marked: false, rose: [], snipe: null, phased: false, surfaced: false };
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };

  // Spikes and waves run whatever it's doing
  for (let i = m.spikes.length - 1; i >= 0; i--) {
    const s = m.spikes[i];
    if (s.warn > 0) {
      s.warn -= dt;
      if (s.warn <= 0) {
        s.up = MESH.spikeUp;
        out.rose.push({ ...s.pos });
      }
    } else {
      s.up -= dt;
      if (s.up <= 0) m.spikes.splice(i, 1);
    }
  }
  for (let i = m.waves.length - 1; i >= 0; i--) {
    const w = m.waves[i];
    w.r += w.speed * dt;
    if (w.r > MESH.waveReach) m.waves.splice(i, 1);
  }
  const fighting = b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
  if (fighting) m.formT -= dt;

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (MESH.introTime - 0.4)));
      if (b.t >= MESH.introTime) setMode(b, 'idle');
      break;
    case 'idle': {
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      b.charge = Math.max(0, b.charge - dt * 3);
      // Wanders a little toward you
      const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 4) {
        const p = keepIn(m, { x: b.pos.x + (dx / d) * MESH.walk * dt, y: 0, z: b.pos.z + (dz / d) * MESH.walk * dt });
        b.pos.x = p.x;
        b.pos.z = p.z;
      }
      if (m.formT <= 0) {
        // Time for someone else
        const next = FORMS[(FORMS.indexOf(m.form) + 1) % FORMS.length];
        m.form = next;
        m.formT = pick(b, MESH.formTime);
        out.shifted = next;
        setMode(b, 'dazed');
        break;
      }
      if (b.t >= pick(b, MESH.idleTime)) attack(b, ctx);
      break;
    }
    case 'dazed':
      // The shimmer between forms (still solid: a moment to hit it)
      if (b.t >= MESH.shift) setMode(b, 'idle');
      break;
    case 'hop': {
      // VERTEX
      const wind = pick(b, MESH.hopWind);
      if (b.t < wind) {
        facePlayer();
        b.charge = Math.min(1, b.t / wind);
        break;
      }
      if (!m.hop) m.hop = { from: { ...b.pos }, to: keepIn(m, ctx.feet), t: 0 };
      const h = m.hop;
      h.t += dt;
      const k = Math.min(1, h.t / MESH.hopTime);
      b.pos = {
        x: h.from.x + (h.to.x - h.from.x) * k,
        y: m.floorY + Math.sin(k * Math.PI) * MESH.hopHeight,
        z: h.from.z + (h.to.z - h.from.z) * k,
      };
      if (k >= 1) {
        b.pos.y = m.floorY;
        m.hop = null;
        b.charge = 0;
        m.waves.push({ centre: { ...b.pos }, r: MESH.radius, speed: pick(b, MESH.waveSpeed), hit: false });
        out.landed = { ...b.pos };
        setMode(b, 'idle');
      }
      break;
    }
    case 'strike': {
      // NORMAL
      facePlayer();
      const marks = pick(b, MESH.spikeMarks), every = pick(b, MESH.spikeEvery);
      if (m.marks < marks && b.t >= 0.3 + m.marks * every) {
        m.spikes.push({ pos: { x: ctx.feet.x, y: m.floorY, z: ctx.feet.z }, warn: pick(b, MESH.spikeWarn), up: 0, hit: false });
        m.marks++;
        out.marked = true;
      }
      if (m.marks >= marks && b.t >= 0.3 + (marks - 1) * every + 0.4) setMode(b, 'idle');
      break;
    }
    case 'volley': {
      // RAY: the beam follows you, a little behind, then it fires along it
      facePlayer();
      const aimTime = pick(b, MESH.aimTime);
      b.charge = Math.min(1, b.t / aimTime);
      const a = m.aim ?? { ...ctx.chest };
      const f = Math.min(1, MESH.aimFollow * dt);
      m.aim = { x: a.x + (ctx.chest.x - a.x) * f, y: a.y + (ctx.chest.y - a.y) * f, z: a.z + (ctx.chest.z - a.z) * f };
      if (b.t >= aimTime) {
        const from = meshCentre(b);
        // It fires where the beam is: it hits you if you're there and nothing's in the way
        const there = Math.hypot(ctx.chest.x - m.aim.x, ctx.chest.y - m.aim.y, ctx.chest.z - m.aim.z) < 1.2;
        const sight = ctx.sight ? ctx.sight(from, m.aim) : { clear: true as const };
        const to = sight.clear ? m.aim : sight.at;
        out.snipe = { from, to: { ...to }, hit: there && sight.clear };
        m.aim = null;
        b.charge = 0;
        setMode(b, 'idle');
      }
      break;
    }
    case 'phase': {
      // CLIP: flickered out, drifting through anything to somewhere else
      if (b.t < dt * 1.5) out.phased = true;
      b.fade = Math.max(0.25, b.fade - dt * 4);
      const dx = m.target.x - b.pos.x, dz = m.target.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const step = (d / Math.max(dt, MESH.phaseTime - b.t)) * dt;
      if (d > 1e-3) {
        b.pos.x += (dx / d) * Math.min(d, step);
        b.pos.z += (dz / d) * Math.min(d, step);
      }
      if (b.t >= MESH.phaseTime) {
        b.pos = { ...m.target };
        out.surfaced = true;
        setMode(b, 'burst');
      }
      break;
    }
    case 'burst': {
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      const n = pick(b, MESH.burstCount), every = pick(b, MESH.burstEvery);
      b.charge = Math.min(1, b.t / 0.5);
      if (m.fired < n && b.t >= 0.5 + m.fired * every) {
        out.shots.push(glitchShot(b, ctx.chest, ctx.rng));
        m.fired++;
      }
      if (m.fired >= n && b.t >= 0.5 + (n - 1) * every + 0.4) {
        b.charge = 0;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dying':
      m.spikes = [];
      m.waves = [];
      m.aim = null;
      b.pos.y = m.floorY;
      if (b.t >= MESH.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'idle');
  }
  return out;
}
