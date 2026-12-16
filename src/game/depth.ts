// DEPTH, the lieutenant that sorts (Mission 8, docs/story.md): CULL's depth buffer, a tower of sorting plates
// standing in the middle of its hall, one great eye going round it. It never moves, and nothing you have can
// hurt it: the Ultra Gun's broken, and a blade or a blast glances off its plates. What hurts it is weight.
// After it attacks it opens a hatch in one quarter of its armoured top (the glowing one), for a few seconds;
// a cube that comes down on the open hatch hard enough (dropped through a viewport on the ceiling over it) is
// a hit. Four hits. After each it reels, and the hatch moves round to the next quarter, so the viewport over it
// has to move too. Chutes in the walls keep the floor stocked with cubes.
//   It attacks by sorting: rings of light sent out across the floor (jump them), and columns of light dropped
//   where you stand (keep moving). From half health, every other time, it flushes your viewports too ("Z-FIGHT").
// The tower itself is a level block (src/levels/depthworks.ts), so you and the cubes stand on it like anything.
// Pure logic; boss.ts calls in here (types only from there), and the sim tells it when a cube lands on it.
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Vec3 } from './collision';
import type { Wave } from './vertex';

export const DEPTH = {
  hp: 4,
  /** Its footprint (half a side) and height, from the hall's floor; its eye, how high. */
  half: 2.4,
  height: 9,
  centreY: 6,
  contactDamage: 4,
  /** Up on top of it (a viewport put you there): it shrugs you off, back down to the floor, outward this
   *  fast and up this fast. */
  shrug: { out: 10, up: 7 },
  introTime: 3,
  /** Between attacks (full .. half health and below). */
  idleTime: [2.2, 1.5],
  /** Rings of light across the floor: how many, how far apart, how fast, how far, and the wind-up. */
  rings: [2, 3],
  ringEvery: 0.9,
  ringSpeed: [9, 11],
  ringReach: 24,
  ringDamage: 4,
  ringWind: 0.8,
  /** Columns of light where you stand: how many, how often, the warning, how wide, and how long one shows. */
  marks: [3, 5],
  markEvery: [0.6, 0.42],
  markWarn: 1.0,
  markRadius: 1.6,
  markDamage: 5,
  markShow: 0.35,
  /** Its hatch: how long it's open; the speed a cube must be falling to count; reeling after a hit. */
  open: [6, 5],
  hitSpeed: 6,
  reel: 1.8,
  /** A smashed cube's chute drops another after this long. */
  chute: 2.5,
  /** Broken: it shudders, its eye going out; its armour bursts off; its plates are thrown off one by one from
   *  the top, each falling a while; a last crash. */
  death: { shudder: 0.9, shedEvery: 0.3, fall: 1.1 },
  dyingTime: 4.2,
  /** The first time in, a cinematic: its plates rise out of the floor one by one and stack, black first, pale
   *  last; its armour closes over the top; its eye opens and goes round to you; it sorts you (a column of
   *  light, just beside you); then it's yours. Seconds: */
  cine: { end: 11.5, stackFrom: 1.2, stackEvery: 0.45, rise: 0.6, lidAt: 5.2, lid: 0.7, eyeAt: 6.4, sortAt: 8.2, sortOff: 2.6 },
  plates: 8,
};

/** The cinematic: how far plate `i` (0: the foot) has risen into place (0: under the floor; 1: in place). */
export function plateIn(t: number, i: number): number {
  const c = DEPTH.cine;
  return Math.min(1, Math.max(0, (t - (c.stackFrom + i * c.stackEvery)) / c.rise));
}
/** Broken: when plate `i` (0: the foot) is thrown off (the top one first). */
export const shedAt = (i: number) => DEPTH.death.shudder + (DEPTH.plates - 1 - i) * DEPTH.death.shedEvery;
/** Broken: how far plate `i` has fallen (0: still on; 1: down). */
export const shed = (t: number, i: number) => Math.min(1, Math.max(0, (t - shedAt(i)) / DEPTH.death.fall));

/** The cinematic: how far its armour's closed over the top (0: off to the sides; 1: shut). */
export const lidIn = (t: number) => Math.min(1, Math.max(0, (t - DEPTH.cine.lidAt) / DEPTH.cine.lid));
/** The cinematic: how far its eye's open. */
export const eyeIn = (t: number) => Math.min(1, Math.max(0, (t - DEPTH.cine.eyeAt) / 0.6));

export interface DepthMark {
  pos: Vec3;
  warn: number;
  /** Seconds the column still shows after it fell (0 before). */
  show: number;
  hit: boolean;
}

export interface DepthState {
  floorY: number;
  /** Which quarter of its top the hatch is in (0..3: north-west, north-east, south-east, south-west). */
  hatch: number;
  /** Attacks so far (from half health, every other one flushes your viewports). */
  attacks: number;
  rings: Wave[];
  marks: DepthMark[];
  fired: number;
  /** Where its eye looks (it turns round the tower to follow you). */
  eyeYaw: number;
  /** Its intro is the cinematic (the first time in). */
  cinematic: boolean;
}

export interface DepthOut {
  /** It wound up a ring, sent one out, marked a spot, a column fell. */
  windup: boolean;
  ring: boolean;
  marked: Vec3 | null;
  fell: Vec3[];
  /** Its hatch opened, shut; it wants your viewports gone. */
  opened: boolean;
  shut: boolean;
  flush: boolean;
  /** The cinematic: a plate stacked (its index), the armour shut, the eye open, you sorted (where). */
  plate: number | null;
  lid: boolean;
  eye: boolean;
  sorted: Vec3 | null;
  /** Broken: its armour burst off; a plate thrown off (its index); the last of it down. */
  burst: boolean;
  shed: number | null;
  down: boolean;
}

/** The quarters' middles, as offsets from its middle (north is -z). */
export const QUARTERS: readonly { x: number; z: number }[] = [
  { x: -1, z: -1 },
  { x: 1, z: -1 },
  { x: 1, z: 1 },
  { x: -1, z: 1 },
].map((q) => ({ x: (q.x * DEPTH.half) / 2, z: (q.z * DEPTH.half) / 2 }));

const pick = <T,>(b: Boss, pair: readonly T[]) => pair[b.hp <= DEPTH.hp / 2 ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createDepth(spawn: BossSpawn): DepthState {
  return { floorY: spawn.pos.y, hatch: 0, attacks: 0, rings: [], marks: [], fired: 0, eyeYaw: 0, cinematic: false };
}

export const depthCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + DEPTH.centreY, z: b.pos.z });
/** The top of the tower. */
export const depthTop = (b: Boss) => b.pos.y + DEPTH.height;
/** Where its hatch is (the middle of that quarter, on top). */
export const hatchAt = (b: Boss): Vec3 => {
  const q = QUARTERS[b.depth!.hatch];
  return { x: b.pos.x + q.x, y: depthTop(b), z: b.pos.z + q.z };
};
export const hatchOpen = (b: Boss) => b.mode === 'stuck';
/** There to be hit at all: nothing hits it but a cube (see depthImpact). */
export const depthTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

/** Which quarter of its top a point's over (-1: not over its top). */
export function quarterOf(b: Boss, at: Vec3): number {
  const dx = at.x - b.pos.x, dz = at.z - b.pos.z;
  if (Math.abs(dx) > DEPTH.half || Math.abs(dz) > DEPTH.half) return -1;
  return dz < 0 ? (dx < 0 ? 0 : 1) : dx < 0 ? 3 : 2;
}

/**
 * A cube came down on its top at `at`, this fast: 'hit' (on the open hatch, fast enough), 'shut' (on its
 * armour, or the hatch is shut), 'slow' (set down, not dropped), or null (not on its top).
 */
export function depthImpact(b: Boss, at: Vec3, speed: number): 'hit' | 'shut' | 'slow' | null {
  const d = b.depth!;
  if (!depthTangible(b) || Math.abs(at.y - depthTop(b)) > 0.7) return null;
  const q = quarterOf(b, at);
  if (q < 0) return null;
  if (speed < DEPTH.hitSpeed) return 'slow';
  if (!hatchOpen(b) || q !== d.hatch) return 'shut';
  b.hp = Math.max(0, b.hp - 1);
  b.flash = 0.4;
  d.hatch = (d.hatch + 1) % 4;
  d.marks = [];
  if (b.hp <= 0) {
    d.rings = [];
    setMode(b, 'dying');
  } else setMode(b, 'dazed');
  return 'hit';
}

export function ringHits(w: Wave, feet: Vec3): boolean {
  if (w.hit) return false;
  const d = Math.hypot(feet.x - w.centre.x, feet.z - w.centre.z);
  return Math.abs(d - w.r) < 0.6 && feet.y < w.centre.y + 0.7 && feet.y > w.centre.y - 1.5;
}

export function markHits(m: DepthMark, feet: Vec3): boolean {
  return !m.hit && m.warn <= 0 && m.show > DEPTH.markShow - 0.12 && Math.hypot(feet.x - m.pos.x, feet.z - m.pos.z) < DEPTH.markRadius && feet.y < m.pos.y + 3;
}

export function stepDepth(b: Boss, dt: number, ctx: BossContext): DepthOut {
  const d = b.depth!;
  const out: DepthOut = { windup: false, ring: false, marked: null, fell: [], opened: false, shut: false, flush: false, plate: null, lid: false, eye: false, sorted: null, burst: false, shed: null, down: false };
  // Its eye follows you round the tower (in the cinematic, not till it's open)
  const want = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  const dy = Math.atan2(Math.sin(want - d.eyeYaw), Math.cos(want - d.eyeYaw));
  const turning = !(b.mode === 'intro' && d.cinematic && b.t < DEPTH.cine.eyeAt);
  if (turning) d.eyeYaw += Math.max(-dt * 1.6, Math.min(dt * 1.6, dy));
  b.yaw = d.eyeYaw;
  // Rings and columns run whatever it's doing
  for (let i = d.rings.length - 1; i >= 0; i--) {
    const w = d.rings[i];
    w.r += w.speed * dt;
    if (w.r > DEPTH.ringReach) d.rings.splice(i, 1);
  }
  for (let i = d.marks.length - 1; i >= 0; i--) {
    const m = d.marks[i];
    if (m.warn > 0) {
      m.warn -= dt;
      if (m.warn <= 0) {
        m.show = DEPTH.markShow;
        out.fell.push({ ...m.pos });
      }
    } else {
      m.show -= dt;
      if (m.show <= 0) d.marks.splice(i, 1);
    }
  }
  /** After an attack: the hatch opens (and from half health, every other time, your viewports go). */
  const opening = () => {
    d.attacks++;
    if (b.hp <= DEPTH.hp / 2 && d.attacks % 2 === 0) out.flush = true;
    out.opened = true;
    setMode(b, 'stuck');
  };
  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      if (d.cinematic) {
        cinematic(b, dt, ctx, out);
        break;
      }
      b.fade = Math.min(1, b.t / 1);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.5) / (DEPTH.introTime - 0.5)));
      if (b.t >= DEPTH.introTime) setMode(b, 'idle');
      break;
    case 'idle':
      b.charge = Math.max(0, b.charge - dt * 2);
      if (b.t >= pick(b, DEPTH.idleTime)) {
        d.fired = 0;
        // Rings, then columns, by turns
        setMode(b, b.last === 'wave' ? 'strike' : 'wave');
      }
      break;
    case 'wave': {
      // Rings of light out across the floor, one after another
      const n = pick(b, DEPTH.rings);
      b.charge = Math.min(1, b.t / DEPTH.ringWind);
      if (b.t < 1.5 * dt) out.windup = true;
      if (d.fired < n && b.t >= DEPTH.ringWind + d.fired * DEPTH.ringEvery) {
        d.rings.push({ centre: { x: b.pos.x, y: d.floorY, z: b.pos.z }, r: DEPTH.half, speed: pick(b, DEPTH.ringSpeed), hit: false });
        d.fired++;
        out.ring = true;
      }
      if (d.fired >= n && b.t >= DEPTH.ringWind + (n - 1) * DEPTH.ringEvery + 0.5) {
        b.charge = 0;
        opening();
      }
      break;
    }
    case 'strike': {
      // Columns of light where you stand
      const n = pick(b, DEPTH.marks), every = pick(b, DEPTH.markEvery);
      b.charge = Math.min(1, b.t / 0.5);
      if (d.fired < n && b.t >= 0.4 + d.fired * every) {
        const at = { x: ctx.feet.x, y: ctx.feet.y, z: ctx.feet.z };
        d.marks.push({ pos: at, warn: DEPTH.markWarn, show: 0, hit: false });
        d.fired++;
        out.marked = at;
      }
      if (d.fired >= n && b.t >= 0.4 + (n - 1) * every + DEPTH.markWarn + 0.3) {
        b.charge = 0;
        opening();
      }
      break;
    }
    case 'stuck':
      // The hatch open: drop something on it
      if (b.t >= pick(b, DEPTH.open)) {
        out.shut = true;
        setMode(b, 'idle');
      }
      break;
    case 'dazed':
      // Hit: reeling, then on
      if (b.t >= DEPTH.reel) setMode(b, 'idle');
      break;
    case 'dying': {
      d.rings = [];
      d.marks = [];
      const now = (at: number) => b.t - dt < at && b.t >= at;
      if (now(DEPTH.death.shudder)) out.burst = true;
      for (let i = 0; i < DEPTH.plates; i++) if (now(shedAt(i))) out.shed = i;
      if (now(shedAt(0) + DEPTH.death.fall)) out.down = true;
      if (b.t >= DEPTH.dyingTime) setMode(b, 'dead');
      break;
    }
    default:
      setMode(b, 'idle');
  }
  return out;
}

/** The cinematic's beats (see DEPTH.cine). */
function cinematic(b: Boss, dt: number, ctx: BossContext, out: DepthOut): void {
  const c = DEPTH.cine, d = b.depth!, t = b.t;
  const now = (at: number) => t - dt < at && t >= at;
  b.fade = 1;
  for (let i = 0; i < DEPTH.plates; i++) if (now(c.stackFrom + i * c.stackEvery + c.rise)) out.plate = i;
  b.introFill = plateIn(t, DEPTH.plates - 1);
  if (now(c.lidAt + c.lid)) out.lid = true;
  if (now(c.eyeAt)) out.eye = true;
  if (now(c.sortAt)) {
    // A column, just beside you (it's measuring you up)
    const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
    const at = { x: ctx.feet.x - (dz / l) * c.sortOff, y: ctx.feet.y, z: ctx.feet.z + (dx / l) * c.sortOff };
    d.marks.push({ pos: at, warn: 0.6, show: 0, hit: true });
    out.sorted = at;
  }
  if (t >= c.end) {
    d.cinematic = false;
    d.marks = [];
    setMode(b, 'idle');
  }
}
