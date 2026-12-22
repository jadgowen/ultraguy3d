// Mission 1's springs (docs/story.md: SPRING LOADED). UltraGuy has no Vertex Boots yet, so the city does his
// jumping for him:
//  - Coils: springs VERTEX sheds as it goes. Step on one and it throws you, up and over, to where it's aimed.
//    You always come down where it's meant to put you (the throw's its own, you only lean on it a little).
//  - The chase: VERTEX, going on ahead from stand to stand as you come. It waits, bobbing; or it stomps on the
//    spot, a shockwave rolling out over the roof every time (the same one as in its fight: jump it); and what it
//    lands on the way to the next can go: a sign brought down flat for a bridge, a glass roof you're stood on.
//  - The beam: a girder laid over a pivot. Stand on the low end, and it comes down on the high one.
// Pure: the sim keeps one (Sim.springs) and does the moving, hurting and deleting; src/render/springtown.ts draws it.
import type { Vec3 } from './collision';
import { VERTEX, type Wave, waveHits } from './vertex';

export const SPRINGS = {
  gravity: 30,
  maxFall: 32,
  /** How near a coil's middle your feet have to be, and how long it squashes before it throws. */
  reach: 1.05,
  squash: 0.12,
  /** Leaning on a throw: metres a second, any way. */
  lean: 1.6,
  /** And you come down off it going no faster than this. */
  land: 4,
  /** A coil's no good to you again for this long after it's thrown you. */
  rest: 0.6,
  /** Its shockwaves out on the roofs: damage, speed, and the hop it makes them with. */
  wave: { damage: 3, speed: 9.5, apex: 3.6, reach: 60 },
  /** How high over the higher end its hops go, if not said. */
  hop: 7,
  /** The beam: how high it springs to come down on it, how long it sits there before it tries again. */
  beam: { apex: 9, sit: 1.1 },
  /** The sign: how long it takes to come down. */
  topple: 1.1,
};

export interface CoilSpec {
  id: string;
  at: Vec3;
  to: Vec3;
  /** The top of the throw, over the higher of its two ends. */
  rise: number;
  /** The beam's low end: it only throws when VERTEX lands on the other. */
  beam?: boolean;
}

export interface HopSpec {
  to: Vec3;
  /** How high over the higher end (SPRINGS.hop). */
  high?: number;
  /** What landing there does: brings the sign down; or breaks what it lands on (a group). */
  topples?: boolean;
  breaks?: string;
  /** It's away up out of sight once it's there. */
  away?: boolean;
}

export interface StandSpec {
  /** The story trigger that sends it here (none: where it starts). */
  on?: string;
  hops: HopSpec[];
  /** Here it stomps, over and over: seconds between, and the roof its waves run over. */
  stomps?: { every: number; floor: { x0: number; x1: number; z0: number; z1: number } };
  /** Once it's gone on from here, this group's deleted when nobody's looking. */
  culls?: string;
}

export interface SpringSpec {
  coils: CoilSpec[];
  stands: StandSpec[];
  /** The sign: standing (a group), and lying across the gap (another). */
  sign?: { up: string; down: string };
  /** The beam's far end, up in the air, and where VERTEX waits by it. */
  beam?: { stand: number; far: Vec3; fires: string };
}

export interface SpringState {
  spec: SpringSpec;
  /** For each coil: seconds since it threw (or was stepped on: negative, about to). Infinity: at rest. */
  coils: number[];
  /** The throw you're on. */
  ride: { coil: number; t: number; time: number; vx: number; vz: number } | null;
  /** VERTEX: which stand it's at (or on its way to), and which hop of the way. */
  stand: number;
  hop: number;
  pos: Vec3;
  /** In the air: from, to, how far through, how long. */
  air: { from: Vec3; to: Vec3; t: number; time: number; top: number } | null;
  squash: number;
  away: boolean;
  stompT: number;
  waves: (Wave & { floor: { x0: number; x1: number; z0: number; z1: number } })[];
  /** The sign coming down: seconds in (-1: still up; done: past SPRINGS.topple). */
  topple: number;
  /** On the beam: springing up to come down on it, or sat on it, or (idle) waiting for you. */
  beam: 'idle' | 'up' | 'sat' | 'back';
  beamT: number;
  /** How far it's tipped: 0, your end down; 1, VERTEX's. */
  tip: number;
}

/** Up at this speed to get this high. */
const upSpeed = (h: number) => Math.sqrt(2 * SPRINGS.gravity * h);
/** Seconds to fall this far from the top of a jump (never faster than you fall). */
export function fallTime(h: number): number {
  const g = SPRINGS.gravity, m = SPRINGS.maxFall, reach = (m * m) / (2 * g);
  return h <= reach ? Math.sqrt((2 * h) / g) : m / g + (h - reach) / m;
}

/** How a coil throws you: up at `vy`, across at `vx`, `vz`, for `time` seconds. */
export function throwOf(c: Pick<CoilSpec, 'at' | 'to' | 'rise'>, from: Vec3 = c.at): { vx: number; vy: number; vz: number; time: number } {
  const top = Math.max(from.y, c.to.y) + c.rise;
  const vy = upSpeed(top - from.y);
  const time = vy / SPRINGS.gravity + fallTime(top - c.to.y);
  return { vx: (c.to.x - from.x) / time, vy, vz: (c.to.z - from.z) / time, time };
}

export function createSprings(spec: SpringSpec): SpringState {
  return {
    spec, coils: spec.coils.map(() => Infinity), ride: null, stand: 0, hop: 0, pos: { ...spec.stands[0].hops[0].to }, air: null, squash: 0, away: false,
    stompT: 0, waves: [], topple: -1, beam: 'idle', beamT: 0, tip: 0,
  };
}

/** You're back at a checkpoint: no throw, no waves, the beam as it was. */
export function resetSprings(s: SpringState): void {
  s.ride = null;
  s.waves = [];
  s.coils.fill(Infinity);
  if (s.beam !== 'idle') {
    s.beam = 'idle';
    s.air = null;
    const st = s.spec.stands[s.stand];
    s.pos = { ...st.hops[st.hops.length - 1].to };
  }
}

function leap(s: SpringState, to: Vec3, high: number): void {
  const top = Math.max(s.pos.y, to.y) + high;
  s.air = { from: { ...s.pos }, to: { ...to }, t: 0, time: upSpeed(top - s.pos.y) / SPRINGS.gravity + Math.sqrt((2 * (top - to.y)) / SPRINGS.gravity), top };
  s.away = false;
}

/** Where a hop's got to. */
function airAt(a: NonNullable<SpringState['air']>): Vec3 {
  const k = Math.min(1, a.t / a.time), vy = upSpeed(a.top - a.from.y);
  return { x: a.from.x + (a.to.x - a.from.x) * k, y: k >= 1 ? a.to.y : a.from.y + vy * a.t - 0.5 * SPRINGS.gravity * a.t * a.t, z: a.from.z + (a.to.z - a.from.z) * k };
}

export interface SpringOut {
  /** VERTEX sprang off here; landed here; stomped here (a wave); is out of sight. */
  hopped: Vec3 | null;
  landed: Vec3 | null;
  stomped: Vec3 | null;
  breaks: string | null;
  toppling: boolean;
  toppled: boolean;
  /** A coil under you gave; threw you. */
  pressed: number;
  threw: number;
  /** A wave caught you: from here. */
  hit: Vec3 | null;
  culls: string | null;
}

/** One step. `fired`: has this trigger? `you`: your feet, and whether they're on something. */
export function stepSprings(s: SpringState, dt: number, you: { feet: Vec3; grounded: boolean; safe: boolean }, fired: (id: string) => boolean): SpringOut {
  const out: SpringOut = { hopped: null, landed: null, stomped: null, breaks: null, toppling: false, toppled: false, pressed: -1, threw: -1, hit: null, culls: null };
  const { spec } = s;
  s.squash = Math.max(0, s.squash - dt * 4);
  if (s.topple >= 0 && s.topple < SPRINGS.topple) {
    s.topple += dt;
    if (s.topple >= SPRINGS.topple) out.toppled = true;
  }

  // (Down it stays once it's thrown you; missed, it tips back)
  const downed = s.beam === 'sat' || (!!spec.beam && fired(spec.beam.fires));
  s.tip += ((downed ? 1 : 0) - s.tip) * Math.min(1, dt * (downed ? 22 : 5));

  // --- Coils ---
  const over = (c: CoilSpec) => you.grounded && Math.abs(you.feet.y - c.at.y) < 0.35 && Math.hypot(you.feet.x - c.at.x, you.feet.z - c.at.z) < SPRINGS.reach;
  spec.coils.forEach((c, i) => {
    s.coils[i] += dt;
    if (c.beam || s.ride) return;
    if (s.coils[i] < 0) return;
    if (s.coils[i] < dt && s.coils[i] >= 0) { // (squashed right down: up it goes, if you're still on it)
      if (over(c)) out.threw = i;
    } else if (s.coils[i] > SPRINGS.rest && over(c)) {
      s.coils[i] = -SPRINGS.squash;
      out.pressed = i;
    }
  });

  // --- VERTEX, on its way ---
  const st = spec.stands[s.stand];
  const land = () => {
    s.pos = { ...s.air!.to };
    s.air = null;
    s.squash = 1;
  };
  if (s.air) {
    s.air.t += dt;
    s.pos = airAt(s.air);
  }
  const down = !!s.air && s.air.t >= s.air.time;
  const beam = spec.beam;
  if (s.hop === -1 && down) {
    // Down from a stomp: a wave goes out
    land();
    s.hop = st.hops.length - 1;
    s.stompT = Math.max(0.1, st.stomps!.every - 2 * Math.sqrt((2 * SPRINGS.wave.apex) / SPRINGS.gravity));
    s.waves.push({ centre: { ...s.pos }, r: VERTEX.radius, speed: SPRINGS.wave.speed, hit: false, floor: st.stomps!.floor });
    out.stomped = { ...s.pos };
  } else if (s.beam === 'up' && down) {
    // Down on the beam's high end: up goes the low one, and you with it
    land();
    s.beam = 'sat';
    s.beamT = 0;
    out.landed = { ...s.pos };
    const i = spec.coils.findIndex((c) => c.beam);
    if (i >= 0 && you.grounded && Math.abs(you.feet.y - spec.coils[i].at.y) < 0.6 && Math.hypot(you.feet.x - spec.coils[i].at.x, you.feet.z - spec.coils[i].at.z) < SPRINGS.reach * 1.5) out.threw = i;
  } else if (s.beam === 'sat') {
    s.beamT += dt;
    if (s.beamT > SPRINGS.beam.sit && !(beam && fired(beam.fires))) {
      s.beam = 'back';
      leap(s, st.hops[st.hops.length - 1].to, 2);
    }
  } else if (s.beam === 'back' && down) {
    land();
    s.beam = 'idle';
  } else if (s.beam === 'idle' && s.air && down) {
    const h = st.hops[s.hop];
    land();
    out.landed = { ...s.pos };
    if (h.breaks) out.breaks = h.breaks;
    if (h.topples && s.topple < 0) {
      s.topple = 0;
      out.toppling = true;
    }
    if (s.hop + 1 < st.hops.length) {
      s.hop++;
      leap(s, st.hops[s.hop].to, st.hops[s.hop].high ?? SPRINGS.hop);
      out.hopped = { ...s.air!.from };
    } else {
      s.away = !!h.away;
      s.stompT = 0.5; // (a breath, then it starts)
    }
  }
  // On to the next stand, once you've got to where it goes on from
  const next = spec.stands[s.stand + 1];
  // (or anywhere past it)
  if (next && !s.air && spec.stands.some((k, i) => i > s.stand && k.on && fired(k.on)) && (s.beam === 'idle' || (s.beam === 'sat' && s.beamT > 0.3))) {
    out.culls = st.culls ?? null;
    s.beam = 'idle';
    s.stand++;
    s.hop = 0;
    out.hopped = { ...s.pos };
    leap(s, next.hops[0].to, next.hops[0].high ?? SPRINGS.hop);
  } else if (st.stomps && !s.air && s.beam === 'idle') {
    // Stomping on the spot
    s.stompT -= dt;
    if (s.stompT <= 0) {
      leap(s, s.pos, SPRINGS.wave.apex);
      s.hop = -1;
    }
  }
  // You on the beam's low end: up it springs
  if (beam && s.stand === beam.stand && s.beam === 'idle' && !s.air && !s.ride && spec.coils.some((c) => c.beam && over(c))) {
    s.beam = 'up';
    out.hopped = { ...s.pos };
    leap(s, beam.far, SPRINGS.beam.apex);
  }

  // --- Its waves, over the roof ---
  for (let i = s.waves.length - 1; i >= 0; i--) {
    const w = s.waves[i];
    w.r += w.speed * dt;
    const f = w.floor, p = you.feet;
    if (w.r > SPRINGS.wave.reach) s.waves.splice(i, 1);
    else if (!you.safe && p.x > f.x0 && p.x < f.x1 && p.z > f.z0 && p.z < f.z1 && waveHits(w, p)) {
      w.hit = true;
      out.hit = { ...w.centre };
    }
  }
  return out;
}
