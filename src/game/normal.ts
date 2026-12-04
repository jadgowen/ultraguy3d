// NORMAL, CULL's sixth lieutenant (docs/story.md): the fortress's keeper, which decides which way is up. It
// fights in a room that turns (src/game/turn.ts), and it's all arrow: a surface normal, standing straight up
// off its own little hex of floor. Shots glance off it while it's sure of its footing. Two ways in:
//  - It turns the room itself (reorient): it points its head at a wall, the wall lights up, and its rings
//    spin up. Shoot a switch first and the room turns the other way under it, mid-thought: it's thrown off
//    its feet, dazed and open. Let it finish and it lands ready, and fires straight away.
//  - It dives: up to the ceiling, hangs there over you (a switch now and it falls, dazed), then drops head
//    first. Out of the way! It lands in the floor, stuck, base up, core open, and the floor ripples out
//    from it (jump that).
// Its other attacks:
//  - volley: a fan of arrows, straight at you.
//  - rain: it fires up into the ceiling, and arrows come down on marks around you. Keep moving.
//  - spikes: a line of them, running along the floor from it to you. Step sideways.
// A switch shot while it's just standing there turns the room all the same, but it rides it, on its feet
// (and it does wipe the floor of its spikes). At half health it flares up and turns the room straight away,
// then attacks faster: three lines of spikes, more arrows, a quicker turn.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type RoomSpec, type Turn, quarterDir, quarterPoint } from './turn';
import type { Wave } from './vertex';

export const NORMAL = {
  hp: 24,
  centreY: 1.6,
  radius: 1.0,
  height: 3.4,
  introTime: 2.4,
  idleTime: [1.1, 0.7],
  walk: 3.5,
  /** Volley: wind-up, then a fan of arrows at you. */
  volleyWind: [0.65, 0.45],
  arrowCount: [5, 7],
  arrowSpread: 0.15,
  arrowSpeed: 15,
  arrowDamage: 3,
  /** Rain: it fires up, then arrows fall on marks round you (one on you). */
  rainWind: 0.7,
  rainMarks: [4, 6],
  rainScatter: 3.5,
  rainWarn: 1.3,
  rainSpeed: 26,
  rainRadius: 0.8,
  rainDamage: 4,
  /** Spikes: a line from it to you, rising one after another. Three lines at half health. */
  spikeWind: 0.5,
  spikeLines: [1, 3],
  spikeFan: 0.4,
  spikeStep: 1.5,
  spikeEvery: 0.08,
  spikeWarn: 0.75,
  spikeUp: 0.55,
  spikeRadius: 0.9,
  spikeHeight: 1.6,
  spikeDamage: 5,
  /** Dive: up to the ceiling, hangs over you, then drops head first and sticks in the floor. */
  diveRise: 0.7,
  diveHang: [1.4, 1.0],
  diveTrack: 7,
  diveFall: 30,
  diveRadius: 1.6,
  diveDamage: 6,
  stuck: [2.6, 2.1],
  /** The floor ripples out from where it lands. */
  waveSpeed: [9, 11],
  waveReach: 14,
  waveDamage: 4,
  /** Reorient: points at a wall, then turns the room so that wall's the floor. Every few attacks. */
  turnWind: [1.8, 1.3],
  turnEvery: [3, 2],
  /** Knocked off its feet by your turn of the room. */
  dazed: 3.4,
  /** At half health: it flares up, then turns the room. */
  phaseTime: 1.4,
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

/** An arrow coming down out of the ceiling onto a mark. */
export interface Drop {
  pos: Vec3;
  /** Seconds until it hits the floor. */
  warn: number;
  fired: boolean;
}

export interface NormalState {
  room: RoomSpec;
  /** Where it's walking to. */
  target: Vec3;
  spikes: Spike[];
  waves: Wave[];
  drops: Drop[];
  /** Attacks since it last turned the room. */
  since: number;
  /** The turn it's winding up (the sim picks it from the room's switches). */
  turnTo: Turn | null;
  /** Hanging from the ceiling (its dive). */
  inverted: boolean;
  /** Its dive: where it'll come down; how fast it's falling (0: not yet). */
  diveAt: Vec3;
  fall: number;
  /** It's flared up at half health. */
  phased: boolean;
  /** Knocked down mid-turn or mid-dive (the last daze was your doing at the right moment). */
  thrown: boolean;
  fired: boolean;
}

export interface NormalOut {
  shots: EnemyShot[];
  /** Spike marks appeared here; spikes rose here. */
  marks: Vec3[];
  rose: Vec3[];
  /** It landed from its dive (a shockwave from here), and whether it came down on you. */
  landed: { at: Vec3; hit: boolean } | null;
  /** It started winding up a turn of the room: the sim picks which (sets `turnTo`). */
  reorient: boolean;
  /** Wound up: turn the room now. */
  turn: boolean;
  /** It fired up at the ceiling (rain), from here. */
  rain: Vec3 | null;
  /** Arrows came down here. */
  fell: Vec3[];
  /** It left the floor for its dive. */
  dived: boolean;
  /** It let go of the ceiling. */
  dropped: boolean;
  /** It flared up (half health). */
  phased: boolean;
}

const half = (b: Boss) => b.hp <= NORMAL.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
  b.charge = 0;
  if (b.normal) b.normal.fired = false;
}

export function createNormal(spawn: BossSpawn): NormalState {
  const room = spawn.room ?? { id: 'arena', centre: { x: spawn.pos.x, y: spawn.pos.y + 7, z: spawn.pos.z }, half: 7 };
  return {
    room,
    target: { ...spawn.pos },
    spikes: [],
    waves: [],
    drops: [],
    since: 1,
    turnTo: null,
    inverted: false,
    diveAt: { ...spawn.pos },
    fall: 0,
    phased: false,
    thrown: false,
    fired: false,
  };
}

/** The room's floor (whichever face is down now, it's at the same height: it's a cube). */
const floorY = (r: RoomSpec) => r.centre.y - r.half;
const ceilingY = (r: RoomSpec) => r.centre.y + r.half;

export function normalCentre(b: Boss): Vec3 {
  if (b.mode === 'dazed') {
    // Toppled over sideways (to its left, its -x): its middle's along the floor from its base
    return { x: b.pos.x - Math.cos(b.yaw) * 1.3, y: b.pos.y + 0.95, z: b.pos.z + Math.sin(b.yaw) * 1.3 };
  }
  return { x: b.pos.x, y: b.pos.y + (b.normal?.inverted ? -NORMAL.centreY : NORMAL.centreY), z: b.pos.z };
}
/** Shots reach it (and glance off, unless it's open). */
export const normalTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
/** Off its feet (dazed), or stuck in the floor after a dive: it can be hurt. */
export const normalOpen = (b: Boss) => b.mode === 'dazed' || b.mode === 'stuck';
/** Mid-turn or mid-dive: a turn of the room now throws it. */
export const normalCommitted = (b: Boss) => b.mode === 'reorient' || b.mode === 'dive' || b.mode === 'stuck';

/** The wall it's pointing at as it winds up a turn: the way that'll be down (a unit direction from the room's middle). */
export function normalTurnWall(n: NormalState): Vec3 | null {
  return n.turnTo ? quarterDir({ x: 0, y: -1, z: 0 }, n.turnTo.axis, n.turnTo.dir === 1 ? -1 : 1) : null;
}

export function normalTouches(b: Boss, box: Box): boolean {
  if (!normalTangible(b) || b.mode === 'dazed') return false;
  const n = b.normal!;
  const lo = n.inverted ? b.pos.y - NORMAL.height : b.pos.y;
  const hi = n.inverted ? b.pos.y : b.pos.y + (b.mode === 'stuck' ? 2.2 : NORMAL.height);
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < hi && box.max.y > lo && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.8;
}

/** Is the player on a spike that's up? */
export function spikeHits(s: Spike, feet: Vec3): boolean {
  return !s.hit && s.up > 0 && Math.hypot(feet.x - s.pos.x, feet.z - s.pos.z) < NORMAL.spikeRadius && feet.y < s.pos.y + NORMAL.spikeHeight;
}

/** Keeps a point on the floor, a step in from the walls. */
function onFloor(r: RoomSpec, p: Vec3, margin = 1.2): Vec3 {
  const lim = r.half - margin;
  const c = r.centre;
  return { x: Math.max(c.x - lim, Math.min(c.x + lim, p.x)), y: floorY(r), z: Math.max(c.z - lim, Math.min(c.z + lim, p.z)) };
}

const inFloor = (r: RoomSpec, p: Vec3, margin: number) => Math.abs(p.x - r.centre.x) <= r.half - margin && Math.abs(p.z - r.centre.z) <= r.half - margin;

/**
 * The room turned under it. It's carried round with it and drops to the new floor. Its spikes, waves and
 * arrows are gone (the floor they were on isn't). If you turned it (`byYou`) while it was busy turning the
 * room itself or diving, it's thrown off its feet: dazed. Otherwise it rides it, on its feet. If it was its
 * own turn, it lands ready, and fires.
 */
export function normalTurned(b: Boss, t: Turn, byYou: boolean): void {
  const n = b.normal!;
  const c = normalCentre(b);
  const q = quarterPoint(c, n.room.centre, t.axis, t.dir);
  b.pos = onFloor(n.room, q);
  n.target = { ...b.pos };
  n.spikes = [];
  n.waves = [];
  n.drops = [];
  n.turnTo = null;
  n.inverted = false;
  n.fall = 0;
  if (b.mode === 'dying' || b.mode === 'dead' || b.mode === 'dormant' || b.mode === 'intro') return;
  if (!byYou) {
    setMode(b, 'volley');
    return;
  }
  if (b.mode === 'dazed') return; // still down: the clock doesn't start again
  if (normalCommitted(b)) {
    setMode(b, 'dazed');
    n.thrown = true;
    return;
  }
  setMode(b, 'idle');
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
  const from = { x: b.pos.x, y: b.pos.y + NORMAL.height - 0.3, z: b.pos.z }; // off the tip of its head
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

/** Marks for its rain: one on you, the rest scattered round you. */
function rainMarks(b: Boss, feet: Vec3, rng: () => number): Drop[] {
  const r = b.normal!.room;
  const n = pick(b, NORMAL.rainMarks);
  const out: Drop[] = [];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = i === 0 ? 0 : 1.4 + rng() * (NORMAL.rainScatter - 1.4);
    out.push({ pos: onFloor(r, { x: feet.x + Math.cos(a) * d, y: 0, z: feet.z + Math.sin(a) * d }, 0.6), warn: NORMAL.rainWarn + i * 0.12, fired: false });
  }
  return out;
}

/** Its spike lines: from its feet toward you (and fanned out either side at half health), to the wall. */
function spikeLines(b: Boss, feet: Vec3): Spike[] {
  const r = b.normal!.room;
  const base = Math.atan2(feet.x - b.pos.x, feet.z - b.pos.z);
  const lines = pick(b, NORMAL.spikeLines);
  const out: Spike[] = [];
  for (let l = 0; l < lines; l++) {
    const a = base + (l - (lines - 1) / 2) * NORMAL.spikeFan;
    for (let k = 1; k < 20; k++) {
      const d = k * NORMAL.spikeStep;
      const p = { x: b.pos.x + Math.sin(a) * d, y: floorY(r), z: b.pos.z + Math.cos(a) * d };
      if (!inFloor(r, p, 0.4)) break;
      out.push({ pos: p, warn: NORMAL.spikeWarn + k * NORMAL.spikeEvery, up: 0, hit: false });
    }
  }
  return out;
}

function chooseNext(b: Boss, rng: () => number): void {
  const n = b.normal!;
  if (half(b) && !n.phased) {
    n.phased = true;
    setMode(b, 'phase');
    return;
  }
  n.since++;
  if (n.since >= pick(b, NORMAL.turnEvery)) {
    n.since = 0;
    setMode(b, 'reorient');
    return;
  }
  const pool = (['volley', 'rain', 'strike', 'dive'] as BossMode[]).filter((m) => m !== b.last);
  setMode(b, pool[Math.floor(rng() * pool.length)]);
}

export function stepNormal(b: Boss, dt: number, ctx: BossContext): NormalOut {
  const n = b.normal!;
  const r = n.room;
  const out: NormalOut = { shots: [], marks: [], rose: [], landed: null, reorient: false, turn: false, rain: null, fell: [], dived: false, dropped: false, phased: false };
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const idle = () => {
    setMode(b, 'idle');
    n.target = wanderTarget(b, ctx.feet, ctx.rng);
  };

  // Spikes, waves and falling arrows run on whatever it's doing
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
  const drop = ceilingY(r) - 1 - floorY(r);
  for (let i = n.drops.length - 1; i >= 0; i--) {
    const d = n.drops[i];
    d.warn -= dt;
    if (!d.fired && d.warn <= drop / NORMAL.rainSpeed) {
      // Out of the ceiling, timed to land as the warning runs out
      d.fired = true;
      out.shots.push({
        pos: { x: d.pos.x, y: d.pos.y + d.warn * NORMAL.rainSpeed, z: d.pos.z },
        vel: { x: 0, y: -NORMAL.rainSpeed, z: 0 },
        life: ENEMY_SHOT.life,
        look: 'arrow',
        damage: NORMAL.rainDamage,
      });
    }
    if (d.warn <= 0) {
      out.fell.push({ ...d.pos });
      n.drops.splice(i, 1);
    }
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (NORMAL.introTime - 0.4)));
      if (b.t >= NORMAL.introTime) idle();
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
      if (b.t >= pick(b, NORMAL.idleTime)) chooseNext(b, ctx.rng);
      break;
    }
    case 'volley': {
      facePlayer();
      const wind = pick(b, NORMAL.volleyWind);
      b.charge = Math.min(1, b.t / wind);
      if (!n.fired && b.t >= wind) {
        n.fired = true;
        out.shots.push(...volley(b, ctx.chest));
      }
      if (b.t >= wind + 0.45) idle();
      break;
    }
    case 'rain':
      facePlayer();
      b.charge = Math.min(1, b.t / NORMAL.rainWind);
      if (!n.fired && b.t >= NORMAL.rainWind) {
        n.fired = true;
        n.drops.push(...rainMarks(b, ctx.feet, ctx.rng));
        out.marks.push(...n.drops.map((d) => ({ ...d.pos })));
        out.rain = { x: b.pos.x, y: b.pos.y + NORMAL.height, z: b.pos.z };
      }
      if (b.t >= NORMAL.rainWind + 0.6) idle();
      break;
    case 'strike':
      facePlayer();
      b.charge = Math.min(1, b.t / NORMAL.spikeWind);
      if (!n.fired && b.t >= NORMAL.spikeWind) {
        n.fired = true;
        const ss = spikeLines(b, ctx.feet);
        n.spikes.push(...ss);
        out.marks.push(...ss.map((s) => ({ ...s.pos })));
      }
      if (b.t >= NORMAL.spikeWind + 0.7) idle();
      break;
    case 'dive': {
      const hang = pick(b, NORMAL.diveHang);
      const top = ceilingY(r);
      if (b.t < NORMAL.diveRise) {
        // Up, flipping over on the way
        if (!n.fired) {
          n.fired = true;
          out.dived = true;
        }
        facePlayer();
        const k = b.t / NORMAL.diveRise;
        b.pos.y = floorY(r) + (top - floorY(r)) * (1 - (1 - k) * (1 - k));
        b.charge = k;
      } else if (b.t < NORMAL.diveRise + hang) {
        // Hanging from the ceiling, sliding over to be right above you
        n.inverted = true;
        b.pos.y = top;
        b.charge = 1;
        facePlayer();
        const want = onFloor(r, ctx.feet, 1.2);
        const dx = want.x - b.pos.x, dz = want.z - b.pos.z;
        const d = Math.hypot(dx, dz), step = NORMAL.diveTrack * dt;
        if (d > step) {
          b.pos.x += (dx / d) * step;
          b.pos.z += (dz / d) * step;
        } else {
          b.pos.x = want.x;
          b.pos.z = want.z;
        }
        n.diveAt = { x: b.pos.x, y: floorY(r), z: b.pos.z };
      } else {
        // Let go: head first, down
        if (n.fall === 0) {
          n.fall = NORMAL.diveFall;
          out.dropped = true;
        }
        n.inverted = true;
        b.pos.y -= n.fall * dt;
        // Its head's at its feet now (upside down): it lands head first, a body's length below the ceiling
        if (b.pos.y - NORMAL.height <= floorY(r)) {
          n.inverted = false;
          n.fall = 0;
          b.pos = { ...n.diveAt };
          const hit = Math.hypot(ctx.feet.x - b.pos.x, ctx.feet.z - b.pos.z) < NORMAL.diveRadius && ctx.feet.y < b.pos.y + 2;
          out.landed = { at: { ...b.pos }, hit };
          n.waves.push({ centre: { ...b.pos }, r: NORMAL.radius, speed: pick(b, NORMAL.waveSpeed), hit: false });
          setMode(b, 'stuck');
        }
      }
      break;
    }
    case 'stuck':
      // Head in the floor, base up, core open
      if (b.t >= pick(b, NORMAL.stuck)) idle();
      break;
    case 'reorient': {
      facePlayer();
      const wind = pick(b, NORMAL.turnWind);
      if (!n.fired) {
        n.fired = true;
        out.reorient = true;
      }
      b.charge = Math.min(1, b.t / wind);
      if (b.t >= wind) {
        out.turn = !!n.turnTo;
        idle(); // the sim turns the room now, if it can (it lands ready, and fires); or it thinks better of it
      }
      break;
    }
    case 'phase':
      if (!n.fired) {
        n.fired = true;
        out.phased = true;
        n.spikes = [];
        n.drops = [];
      }
      b.charge = Math.min(1, b.t / NORMAL.phaseTime);
      if (b.t >= NORMAL.phaseTime) {
        n.since = 0;
        setMode(b, 'reorient');
      }
      break;
    case 'dazed':
      // On its back, rings tumbling: now it can be hurt
      if (b.t >= NORMAL.dazed) {
        n.thrown = false;
        idle();
      }
      break;
    case 'dying':
      n.spikes = [];
      n.waves = [];
      n.drops = [];
      n.inverted = false;
      if (b.pos.y > floorY(r)) b.pos.y = Math.max(floorY(r), b.pos.y - 12 * dt);
      if (b.t >= NORMAL.dyingTime) setMode(b, 'dead');
      break;
    default:
      idle();
  }
  return out;
}
