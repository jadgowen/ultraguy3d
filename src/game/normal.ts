// NORMAL, CULL's sixth lieutenant (docs/story.md): the fortress's keeper, which decides which way is up.
// It's all arrow: a surface normal, a tall shaft and a head standing straight up off a hex base. Shots
// glance off its armour. Two phases, each one short loop: something you do, then a window to hurt it.
//  - On the floor (phase 1). It keeps its distance and:
//     - points (a band): its head swings to point past you, at a wall, and a strip of floor through where
//       you stand lights up; a moment later, down is that way for whatever's in the strip: you're dragged
//       along it into the wall (it hurts) unless you've stepped out of it;
//     - fires a fan of arrows at you (a volley);
//     - slams: its base glows, it hops and comes down on it, and the floor ripples out (jump that). The slam
//       cracks its base open: it's stuck a moment, its base's core glowing. Shoot the core and it's knocked
//       off its base: it topples over, and while it's down, shots get in.
//  - Half beaten (phase 2), it gives up the floor: it rises up the east wall and clamps itself there, high
//    up, standing straight out of it, its armoured front at the floor, its back to the ceiling. Its grip
//    on which way is up slips as it goes, and the Gravity Boots fall out of it. Pick them up, climb the
//    striped pillars to the balconies, and shoot it from above, where its plates are open. It points its
//    bands along the balconies at you now (pulling you off) or along the floor, and fires its arrows.
// The first time, a cinematic (`cinematic`): the dark hall lights up; it points at each wall in turn, and
// each wall's strip of floor lights up (it decides which way is up); then it points at you.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import type { RoomSpec } from './turn';
import type { Wave } from './vertex';

export const NORMAL = {
  hp: 40,
  /** How much bigger than its model's own size it's drawn (it's huge: its head near the hall's ceiling). */
  scale: 2,
  /** Base to tip; its middle this far up its shaft; a sphere this big round its middle takes shots. */
  height: 10.8,
  centreY: 5.4,
  radius: 3,
  /** Its hex base (for touching), and the core in it you shoot when it's cracked open. */
  baseRadius: 3.4,
  coreRadius: 1.4,
  introTime: 2.4,
  idleTime: [1.0, 0.85],
  walk: 3.2,
  /** On the floor it keeps this far from you, [near, far]. */
  keep: [9, 13],
  /** A volley: wind-up, then a fan of arrows at you. */
  volleyWind: [0.6, 0.5],
  arrowCount: [5, 7],
  arrowSpread: 0.14,
  arrowSpeed: 16,
  arrowDamage: 3,
  /** A band: the warning (step out of the strip), then the pull, along a strip this wide, this fast. Pulled
   *  into the wall, you take this. */
  bandWarn: [1.0, 0.85],
  bandPull: 1.5,
  bandWidth: 5,
  bandHigh: 3.5,
  bandSpeed: 11,
  bandDamage: 4,
  /** A slam: its base glows for `slamWind`, it hops `slamHeight` up and down in `slamHop`; the floor ripples. */
  slamWind: 0.9,
  slamHop: 0.6,
  slamHeight: 2.5,
  waveSpeed: 10,
  waveReach: 22,
  waveDamage: 4,
  /** Stuck after a slam (its base's core open), and toppled once you've shot it. */
  stuck: 2.6,
  toppled: 4.5,
  /** Toppled, it lies this far up off the floor (its base's edge under it). */
  lying: 1.5,
  /** Every this many attacks (at most) on the floor, a slam. */
  slamEvery: 3,
  /** Half beaten: up the wall in this long; its base this far up the east wall, its middle this far out. */
  rise: 2.4,
  perchY: 5.5,
  /** Your chest this far over its middle: you're above it, and its back's open to you. */
  aboveBy: 1.2,
  contactDamage: 4,
  dyingTime: 2.8,
  /** Its intro, the first time: lights from `lights`; pointing at each wall in turn over `sweep`; at you from `point`. */
  cine: { end: 10, lights: [0.3, 1.8], sweep: [2.4, 6.0], point: 6.6 },
};

/** The balconies round NORMAL's hall (three sides, not the east, where it perches): their top's this far
 *  up, this deep. Striped pillars hold them up (the Gravity Boots climb them). */
export const LEDGE = { top: 11, depth: 2, thick: 0.6 };

/** A spike (MESH's, in NORMAL's form). */
export interface Spike {
  pos: Vec3;
  /** Seconds until it rises. */
  warn: number;
  /** Seconds it's still up (0 before it rises). */
  up: number;
  hit: boolean;
}

/**
 * A band: a strip of the hall where down's sideways for a moment. It runs the length of the hall along
 * `dir`'s axis, `NORMAL.bandWidth` wide, centred on `across` (the other axis), from `lo` up `bandHigh`.
 * While it pulls, whatever's in it is dragged along `dir`.
 */
export interface Band {
  dir: Vec3;
  across: number;
  lo: number;
  /** Seconds of warning left; then seconds of pulling left. */
  warn: number;
  pull: number;
  /** It's slammed you into the wall already (once a band). */
  hit: boolean;
}

export interface NormalState {
  /** Its hall (a 24 m cube). */
  room: RoomSpec;
  /** Where it's walking to (on the floor). */
  target: Vec3;
  waves: Wave[];
  bands: Band[];
  /** Its "up": straight up on the floor; out of the wall (west) on it; along the floor, toppled. */
  up: Vec3;
  /** Which way its head's pointing (a unit vector): at you, or along a band. */
  aim: Vec3;
  /** 1 on the floor, 2 on the wall. */
  phase: 1 | 2;
  /** Where it rises from, half beaten (its base). */
  riseFrom: Vec3;
  /** You're above it (its back's open to you, on the wall). */
  above: boolean;
  /** Attacks since its last slam. */
  since: number;
  fired: boolean;
  cinematic: boolean;
}

export interface NormalOut {
  shots: EnemyShot[];
  /** A band's warning started (its strip's middle, at your feet's height), and one started pulling. */
  band: Band | null;
  pulling: Band | null;
  /** A volley fired (from its tip). */
  volley: Vec3 | null;
  /** It came down from a slam (the floor ripples from here). */
  slammed: Vec3 | null;
  /** It got up again (toppled long enough), or its base's core closed again unshot. */
  righted: Vec3 | null;
  closed: boolean;
  /** Half beaten: it's going up the wall, and the Gravity Boots fell out of it here; it's clamped on. */
  phased: boolean;
  boots: Vec3 | null;
  perched: Vec3 | null;
}

const half = (b: Boss) => b.hp <= NORMAL.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[b.normal?.phase === 2 ? 1 : 0];
const floorY = (r: RoomSpec) => r.centre.y - r.half;
const UP: Vec3 = { x: 0, y: 1, z: 0 };
/** Out of the east wall, into the hall. */
const WEST: Vec3 = { x: -1, y: 0, z: 0 };

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
  b.charge = 0;
  if (b.normal) b.normal.fired = false;
}

export function createNormal(spawn: BossSpawn): NormalState {
  const room = spawn.room ?? { id: 'hall', centre: { x: spawn.pos.x, y: spawn.pos.y + 12, z: spawn.pos.z }, half: 12 };
  return {
    room,
    target: { ...spawn.pos },
    waves: [],
    bands: [],
    up: { ...UP },
    aim: { x: 0, y: 0, z: 1 },
    phase: 1,
    riseFrom: { ...spawn.pos },
    above: false,
    since: 0,
    fired: false,
    cinematic: false,
  };
}

/** Where its base clamps on, half beaten: the middle of the east wall, up `perchY`. */
export function perchSpot(r: RoomSpec): Vec3 {
  return { x: r.centre.x + r.half - 0.3, y: floorY(r) + NORMAL.perchY, z: r.centre.z };
}

export function normalCentre(b: Boss): Vec3 {
  const u = b.normal?.up ?? UP;
  const lift = b.mode === 'dazed' ? NORMAL.lying : 0; // (lying along the floor, on its side)
  return { x: b.pos.x + u.x * NORMAL.centreY, y: b.pos.y + u.y * NORMAL.centreY + lift, z: b.pos.z + u.z * NORMAL.centreY };
}

/** Its base's core: where you shoot it when a slam's cracked it open. */
export function normalCore(b: Boss): Vec3 {
  return { x: b.pos.x, y: b.pos.y + 1.1, z: b.pos.z };
}

/** Its base's core is open to a shot (stuck after a slam). */
export const coreOpen = (b: Boss): boolean => !!b.normal && b.mode === 'stuck';

export function normalTangible(b: Boss): boolean {
  return b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
}

/** Do shots get in? Toppled; or on the wall, to you above it. */
export function normalOpen(b: Boss): boolean {
  const n = b.normal;
  if (!n) return false;
  if (b.mode === 'dazed') return true;
  return n.phase === 2 && b.mode !== 'phase' && n.above;
}

/** Knock it off its base (its core shot while it's stuck): it topples, open. */
export function knockOver(b: Boss): boolean {
  const n = b.normal;
  if (!n || !coreOpen(b)) return false;
  setMode(b, 'dazed');
  // Over toward the middle of the hall (it's long: it'd go through a wall the other way)
  const dx = n.room.centre.x - b.pos.x, dz = n.room.centre.z - b.pos.z, d = Math.hypot(dx, dz);
  n.up = d > 0.5 ? { x: dx / d, y: 0, z: dz / d } : { x: Math.cos(b.yaw), y: 0, z: -Math.sin(b.yaw) };
  return true;
}

/** Does its body (base to tip, along its up) touch the player's box? */
export function normalTouches(b: Boss, box: Box): boolean {
  if (!normalTangible(b) || b.mode === 'dazed' || b.mode === 'phase') return false;
  const u = b.normal!.up;
  for (let i = 0; i <= 8; i++) {
    const k = (i / 8) * (NORMAL.height - 1.2);
    const p = { x: b.pos.x + u.x * k, y: b.pos.y + u.y * k, z: b.pos.z + u.z * k };
    const r = i === 0 ? NORMAL.baseRadius * 0.75 : i >= 6 ? 1.6 : 1.1;
    const cx = Math.max(box.min.x, Math.min(p.x, box.max.x));
    const cy = Math.max(box.min.y, Math.min(p.y, box.max.y));
    const cz = Math.max(box.min.z, Math.min(p.z, box.max.z));
    if (Math.hypot(cx - p.x, cy - p.y, cz - p.z) < r) return true;
  }
  return false;
}

/** Is a point (your feet) in a band's strip? */
export function inBand(k: Band, r: RoomSpec, feet: Vec3): boolean {
  if (feet.y < k.lo - 0.6 || feet.y > k.lo + NORMAL.bandHigh) return false;
  const along = Math.abs(k.dir.x) > 0.5 ? 'x' : 'z';
  const across = along === 'x' ? feet.z : feet.x;
  const mid = along === 'x' ? r.centre.x : r.centre.z;
  return Math.abs(across - k.across) < NORMAL.bandWidth / 2 && Math.abs((along === 'x' ? feet.x : feet.z) - mid) < r.half + 0.5;
}

/** A band at you: on a balcony, pulling you off it (into the hall); on the floor, along from it past you. */
function bandAt(b: Boss, feet: Vec3): Band {
  const r = b.normal!.room, c = r.centre, f = floorY(r);
  const up = feet.y > f + LEDGE.top - 1.5;
  let dir: Vec3;
  if (up) {
    // Off the balcony you're on: away from its wall
    const dx = feet.x - c.x, dz = feet.z - c.z;
    dir = Math.abs(dx) > Math.abs(dz) ? { x: -Math.sign(dx), y: 0, z: 0 } : { x: 0, y: 0, z: -Math.sign(dz) };
  } else {
    const dx = feet.x - b.pos.x, dz = feet.z - b.pos.z;
    dir = Math.abs(dx) > Math.abs(dz) ? { x: Math.sign(dx) || 1, y: 0, z: 0 } : { x: 0, y: 0, z: Math.sign(dz) || 1 };
  }
  return {
    dir,
    across: Math.abs(dir.x) > 0.5 ? feet.z : feet.x,
    lo: up ? f + LEDGE.top : f,
    warn: pick(b, NORMAL.bandWarn),
    pull: NORMAL.bandPull,
    hit: false,
  };
}

function volley(b: Boss, chest: Vec3): EnemyShot[] {
  const u = b.normal!.up;
  const from = { x: b.pos.x + u.x * (NORMAL.height - 0.3), y: b.pos.y + u.y * (NORMAL.height - 0.3), z: b.pos.z + u.z * (NORMAL.height - 0.3) };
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

/** Somewhere on the floor to walk to: `keep` from you, a way in from the walls (clear of the pillars). */
function walkTarget(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const r = b.normal!.room, c = r.centre, lim = r.half - 5;
  const [near, far] = NORMAL.keep;
  for (let i = 0; i < 12; i++) {
    const a = rng() * Math.PI * 2, d = near + rng() * (far - near);
    const p = { x: feet.x + Math.sin(a) * d, y: floorY(r), z: feet.z + Math.cos(a) * d };
    if (Math.abs(p.x - c.x) < lim && Math.abs(p.z - c.z) < lim) return p;
  }
  return { x: c.x, y: floorY(r), z: c.z };
}

const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const ease = (k: number) => {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
};

/** The walls it points at in its cinematic, in turn: north, east, south, west. */
export const CINE_WALLS: Vec3[] = [{ x: 0, y: 0, z: -1 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: -1, y: 0, z: 0 }];

export function stepNormal(b: Boss, dt: number, ctx: BossContext): NormalOut {
  const n = b.normal!;
  const r = n.room;
  const out: NormalOut = { shots: [], band: null, pulling: null, volley: null, slammed: null, righted: null, closed: false, phased: false, boots: null, perched: null };
  const centre = normalCentre(b);
  const atYou = () => unit({ x: ctx.chest.x - centre.x, y: ctx.chest.y - centre.y, z: ctx.chest.z - centre.z });
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const idle = () => {
    setMode(b, 'idle');
    if (n.phase === 1) n.target = walkTarget(b, ctx.feet, ctx.rng);
  };
  n.above = ctx.chest.y > centre.y + NORMAL.aboveBy;

  // Waves and bands run on whatever it's doing
  for (let i = n.waves.length - 1; i >= 0; i--) {
    const w = n.waves[i];
    w.r += w.speed * dt;
    if (w.r > NORMAL.waveReach) n.waves.splice(i, 1);
  }
  for (let i = n.bands.length - 1; i >= 0; i--) {
    const k = n.bands[i];
    if (k.warn > 0) {
      k.warn -= dt;
      if (k.warn <= 0) out.pulling = k;
    } else {
      k.pull -= dt;
      if (k.pull <= 0) n.bands.splice(i, 1);
    }
  }

  // Half beaten, off the floor: up the wall (whatever it was doing, unless it's going down for good)
  if (n.phase === 1 && half(b) && b.mode !== 'dying' && b.mode !== 'dead') {
    n.phase = 2;
    n.riseFrom = { ...b.pos };
    n.bands = [];
    setMode(b, 'phase');
    out.phased = true;
    out.boots = { x: r.centre.x, y: floorY(r), z: r.centre.z };
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro': {
      const C = NORMAL.cine;
      b.fade = 1;
      if (n.cinematic) {
        // Pointing at each wall in turn, then at you
        const s = (b.t - C.sweep[0]) / ((C.sweep[1] - C.sweep[0]) / CINE_WALLS.length);
        n.aim = b.t < C.sweep[0] ? { x: 0, y: 1, z: 0 } : b.t < C.sweep[1] ? CINE_WALLS[Math.min(3, Math.floor(s))] : atYou();
        if (b.t >= C.point) facePlayer();
        b.introFill = Math.max(0, Math.min(1, (b.t - C.point) / (C.end - 1.5 - C.point)));
        if (b.t >= C.end) {
          n.cinematic = false;
          idle();
        }
        break;
      }
      facePlayer();
      n.aim = atYou();
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (NORMAL.introTime - 0.4)));
      if (b.t >= NORMAL.introTime) idle();
      break;
    }
    case 'idle': {
      n.aim = atYou();
      if (n.phase === 1) {
        facePlayer();
        const dx = n.target.x - b.pos.x, dz = n.target.z - b.pos.z;
        const d = Math.hypot(dx, dz);
        const step = NORMAL.walk * dt;
        if (d > step) {
          b.pos.x += (dx / d) * step;
          b.pos.z += (dz / d) * step;
        }
      }
      if (b.t >= pick(b, NORMAL.idleTime)) {
        if (n.phase === 1 && n.since >= NORMAL.slamEvery - 1) {
          n.since = 0;
          setMode(b, 'slam');
        } else {
          n.since++;
          // On the wall: a band more often while you're up there shooting it
          const bandOdds = n.phase === 2 && n.above ? 0.7 : 0.5;
          setMode(b, ctx.rng() < bandOdds ? 'wave' : 'volley');
        }
      }
      break;
    }
    case 'wave': {
      // A band: it points past you, along the strip
      if (b.t === 0 || !n.fired) {
        n.fired = true;
        const k = bandAt(b, ctx.feet);
        n.bands.push(k);
        out.band = k;
        n.aim = k.dir;
      }
      b.charge = Math.min(1, b.t / pick(b, NORMAL.bandWarn));
      if (b.t >= pick(b, NORMAL.bandWarn) + NORMAL.bandPull * 0.6) idle();
      break;
    }
    case 'volley': {
      if (n.phase === 1) facePlayer();
      n.aim = atYou();
      const wind = pick(b, NORMAL.volleyWind);
      b.charge = Math.min(1, b.t / wind);
      if (!n.fired && b.t >= wind) {
        n.fired = true;
        out.shots.push(...volley(b, ctx.chest));
        out.volley = normalCentre(b);
      }
      if (b.t >= wind + 0.5) idle();
      break;
    }
    case 'slam': {
      // Its base glows; then a hop, and down on it
      facePlayer();
      n.aim = { x: 0, y: 1, z: 0 };
      const f = floorY(r);
      b.charge = Math.min(1, b.t / NORMAL.slamWind);
      const k = (b.t - NORMAL.slamWind) / NORMAL.slamHop;
      b.pos.y = k > 0 && k < 1 ? f + Math.sin(Math.PI * k) * NORMAL.slamHeight : f;
      if (k >= 1) {
        b.pos.y = f;
        n.waves.push({ centre: { x: b.pos.x, y: f, z: b.pos.z }, r: NORMAL.baseRadius, speed: NORMAL.waveSpeed, hit: false });
        out.slammed = { x: b.pos.x, y: f, z: b.pos.z };
        setMode(b, 'stuck');
      }
      break;
    }
    case 'stuck':
      // Its base cracked open: shoot the core (knockOver) before it closes
      if (b.t >= NORMAL.stuck) {
        out.closed = true;
        idle();
      }
      break;
    case 'dazed':
      // Toppled: open, till it gets back up
      if (b.t >= NORMAL.toppled) {
        n.up = { ...UP };
        out.righted = { ...b.pos };
        idle();
      }
      break;
    case 'phase': {
      // Up the wall: its base slides up to its perch, and it swings round to stand straight out of it
      const k = ease(b.t / NORMAL.rise);
      const to = perchSpot(r);
      // (up off the floor first, then across)
      const lift = Math.min(1, (b.t / NORMAL.rise) * 1.6);
      b.pos = {
        x: n.riseFrom.x + (to.x - n.riseFrom.x) * k,
        y: n.riseFrom.y + (to.y - n.riseFrom.y) * ease(lift),
        z: n.riseFrom.z + (to.z - n.riseFrom.z) * k,
      };
      n.up = unit({ x: UP.x + (WEST.x - UP.x) * k, y: UP.y + (WEST.y - UP.y) * k, z: UP.z + (WEST.z - UP.z) * k });
      n.aim = atYou();
      if (b.t >= NORMAL.rise) {
        b.pos = to;
        n.up = { ...WEST };
        out.perched = normalCentre(b);
        idle();
      }
      break;
    }
    case 'dying': {
      // Off whatever it was on, down onto the floor
      n.bands = [];
      n.waves = [];
      const f = floorY(r);
      if (b.pos.y > f) b.pos.y = Math.max(f, b.pos.y - 14 * dt);
      if (b.t >= NORMAL.dyingTime) setMode(b, 'dead');
      break;
    }
    default:
      idle();
  }
  return out;
}
