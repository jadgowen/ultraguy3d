// The deep (Mission 3, SURFACE TENSION): what's down in the caves between the beach and FACE's dome.
//  - slipstreams: the sea rushing down a tunnel. In one, you're carried along it; the stick only leans you about in it.
//  - skins: FACE's surfaces, stretched across the way. Shoot down the pylon that feeds one and it lets go.
//  - the flood: a hall FACE holds dry with the sea standing up all round it. Bring its pylon down and in it all comes,
//    and up you go on top of it.
//  - LURE: something very big with a light on the end of its nose. It lies in the dark holding that light out, and it
//    looks just like a pylon. Go near, and it's awake: it comes after you, all the way down the tunnels. Out in the last
//    hall it goes for you in a straight line, and it can't stop: be in front of FACE's gate when it does, and then don't
//    be. Three times, and the gate goes, with LURE stuck in it.
// Pure logic: src/game/sim.ts runs it, src/render/undersea.ts draws it.
import type { Box, Vec3 } from './collision';

export const DEEP = {
  /** A slipstream draws you in to its middle this hard (per second, by how far out you are; m/s at most). */
  draw: 1.1,
  drawMost: 3,
  /** The flood comes up this fast. */
  flood: 3.4,
  lure: {
    radius: 3,
    /** It wakes: its eye opens, its jaw drops. */
    wake: 1.7,
    /** After you: this fast; far behind, faster; right on you, slower (it's always just there). */
    speed: 8,
    far: { gap: 17, speed: 15 },
    near: { gap: 7, speed: 6.4 },
    /** Over a bite, it drops back this far behind you, this fast; and it never swims faster than this much over its speed. */
    hang: 10,
    drop: 5,
    dart: 5,
    /** This near, it bites; then it hangs back. */
    bite: 3.4,
    damage: 5,
    sulk: 2.4,
    /** The last hall: it circles, takes aim (its last look at you `lock` before it goes), and goes. */
    circle: [2.6, 1.4],
    aim: 1.35,
    lock: 0.3,
    charge: 27,
    stun: 1.7,
    back: 2.2,
    /** The gate goes after this many; a charge this near its edges still counts. */
    gate: 3,
    slack: 2.5,
  },
};

export interface StreamSpec { path: Vec3[]; r: number; speed: number }
export interface SkinSpec {
  /** The pylon (its place in the level's `cores`) that feeds it, and the cable between. */
  core: number;
  group: string;
  box: Box;
  cable: Vec3[];
}
export interface LureSpec {
  /** Where it lies, and where it holds its light. */
  lair: Vec3;
  bait: Vec3;
  /** The trigger that wakes it. */
  wakes: string;
  path: Vec3[];
  hall: Box;
  /** Where in the hall it turns to come at you from. */
  perch: Vec3;
  gate: { group: string; box: Box };
}
export interface DeepSpec {
  streams: StreamSpec[];
  skins: SkinSpec[];
  flood?: { core: number; room: Box };
  /** Water standing on its own (drawn by src/render/undersea.ts). */
  columns: Box[];
  lure?: LureSpec;
}

/** A path, sampled every so often along it, smoothly round its corners. */
export interface Track { pts: Vec3[]; at: number[]; length: number }

export function track(path: readonly Vec3[], step = 1): Track {
  const pts: Vec3[] = [], at: number[] = [];
  let length = 0;
  const n = path.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = path[Math.max(0, i - 1)], p1 = path[i], p2 = path[i + 1], p3 = path[Math.min(n - 1, i + 2)];
    const m = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z) / step));
    for (let k = i ? 1 : 0; k <= m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t;
      const c = (a: number, b: number, d: number, e: number) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (3 * b - a - 3 * d + e) * t3);
      const q = { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y), z: c(p0.z, p1.z, p2.z, p3.z) };
      const last = pts[pts.length - 1];
      if (last) length += Math.hypot(q.x - last.x, q.y - last.y, q.z - last.z);
      pts.push(q);
      at.push(length);
    }
  }
  return { pts, at, length };
}

/** Where `s` metres along is, and which way it runs there. */
export function alongTrack(t: Track, s: number): { pos: Vec3; dir: Vec3 } {
  const k = Math.max(0, Math.min(t.length, s));
  let i = 1;
  while (i < t.pts.length - 1 && t.at[i] < k) i++;
  const a = t.pts[i - 1], b = t.pts[i], l = t.at[i] - t.at[i - 1] || 1, u = (k - t.at[i - 1]) / l;
  return { pos: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }, dir: { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l } };
}

/** The nearest place on it to `p`: how far along, and how far off. */
export function nearTrack(t: Track, p: Vec3): { s: number; d: number } {
  let s = 0, d = Infinity;
  for (let i = 1; i < t.pts.length; i++) {
    const a = t.pts[i - 1], b = t.pts[i], vx = b.x - a.x, vy = b.y - a.y, vz = b.z - a.z, l = vx * vx + vy * vy + vz * vz || 1;
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy + (p.z - a.z) * vz) / l));
    const q = Math.hypot(p.x - a.x - vx * u, p.y - a.y - vy * u, p.z - a.z - vz * u);
    if (q < d) {
      d = q;
      s = t.at[i - 1] + (t.at[i] - t.at[i - 1]) * u;
    }
  }
  return { s, d };
}

export type LureMode = 'sleep' | 'wake' | 'chase' | 'circle' | 'aim' | 'charge' | 'stun' | 'back' | 'stuck';
export interface LureState {
  mode: LureMode;
  t: number;
  pos: Vec3;
  /** Which way its nose points. */
  dir: Vec3;
  /** Chasing: how far along the tunnels it is; how long till it's over a bite. */
  s: number;
  sulk: number;
  /** Charging: where from and where to; whether it's had you this time. */
  from: Vec3;
  to: Vec3;
  bit: boolean;
  /** How many times it's hit the gate. */
  hits: number;
  track: Track;
}
export interface DeepState {
  spec: DeepSpec;
  streams: Track[];
  /** Which skins have gone. */
  open: boolean[];
  /** How high the flood's come (null: it hasn't), and the water it is. */
  flood: number | null;
  water: Box | null;
  lure: LureState | null;
  /** The stream you're in, or -1. */
  riding: number;
  /** ...and how it's carrying you. */
  push: Vec3 | null;
}

export function createDeep(spec: DeepSpec): DeepState {
  const l = spec.lure;
  return {
    spec,
    streams: spec.streams.map((s) => track(s.path)),
    open: spec.skins.map(() => false),
    flood: null,
    water: null,
    riding: -1,
    push: null,
    lure: l ? { mode: 'sleep', t: 0, pos: { ...l.lair }, dir: toward(l.lair, l.bait), s: 0, sulk: 0, from: { ...l.lair }, to: { ...l.lair }, bit: false, hits: 0, track: track([l.lair, ...l.path]) } : null,
  };
}

function toward(a: Vec3, b: Vec3): Vec3 {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
}
function setLure(l: LureState, mode: LureMode): void {
  l.mode = mode;
  l.t = 0;
}

/** You're back at a checkpoint (`feet`): LURE's back a little way behind you. */
export function resetDeep(d: DeepState, feet: Vec3): void {
  const l = d.lure;
  if (!l) return;
  if (l.mode === 'wake' || l.mode === 'chase') {
    setLure(l, 'chase');
    l.s = Math.max(0, nearTrack(l.track, feet).s - 20);
    l.sulk = 2;
    const a = alongTrack(l.track, l.s);
    l.pos = a.pos;
    l.dir = a.dir;
  } else if (l.mode !== 'sleep' && l.mode !== 'stuck') setLure(l, 'circle');
}

export type DeepCue = 'wake' | 'bite' | 'hall' | 'aim' | 'charge' | 'miss' | 'gate' | 'stuck' | 'flood' | 'full';
export interface DeepOut {
  /** Carried along by this much (m/s). */
  push: Vec3 | null;
  /** On the flood: at least this fast up. */
  lift: number;
  /** Skins that let go this step. */
  opened: string[];
  cues: { what: DeepCue; at: Vec3 }[];
  /** LURE's caught you: from here. */
  hurt: Vec3 | null;
  /** The gate's gone. */
  broke: string | null;
}
export interface DeepCtx { feet: Vec3; chest: Vec3; wet: boolean; safe: boolean; down: (core: number) => boolean; fired: (id: string) => boolean; rng: () => number }

export function stepDeep(d: DeepState, dt: number, c: DeepCtx): DeepOut {
  const out: DeepOut = { push: null, lift: 0, opened: [], cues: [], hurt: null, broke: null };
  d.spec.skins.forEach((k, i) => {
    if (d.open[i] || !c.down(k.core)) return;
    d.open[i] = true;
    out.opened.push(k.group);
  });

  // The flood
  const f = d.spec.flood;
  if (f && d.flood === null && c.down(f.core)) {
    d.flood = f.room.min.y;
    d.water = { min: { ...f.room.min }, max: { ...f.room.max, y: f.room.min.y } };
    out.cues.push({ what: 'flood', at: { x: (f.room.min.x + f.room.max.x) / 2, y: f.room.min.y, z: (f.room.min.z + f.room.max.z) / 2 } });
  }
  if (f && d.flood !== null && d.flood < f.room.max.y) {
    d.flood = Math.min(f.room.max.y, d.flood + DEEP.flood * dt);
    d.water!.max.y = d.flood;
    const r = f.room, p = c.feet;
    if (p.x > r.min.x && p.x < r.max.x && p.z > r.min.z && p.z < r.max.z && p.y + 0.9 < d.flood && p.y + 1.6 > d.flood - 4) out.lift = DEEP.flood;
    if (d.flood === f.room.max.y) out.cues.push({ what: 'full', at: { ...p } });
  }

  // The slipstreams
  d.riding = -1;
  if (c.wet) for (const [i, t] of d.streams.entries()) {
    const spec = d.spec.streams[i], n = nearTrack(t, c.chest);
    if (n.d > spec.r || n.s <= 0.01 || n.s >= t.length - 0.01) continue;
    const a = alongTrack(t, n.s), k = Math.min(DEEP.drawMost, n.d * DEEP.draw) / (n.d || 1);
    d.riding = i;
    out.push = { x: a.dir.x * spec.speed + (a.pos.x - c.chest.x) * k, y: a.dir.y * spec.speed + (a.pos.y - c.chest.y) * k, z: a.dir.z * spec.speed + (a.pos.z - c.chest.z) * k };
    break;
  }
  if (d.lure) stepLure(d, d.lure, dt, c, out);
  return out;
}

function stepLure(d: DeepState, l: LureState, dt: number, c: DeepCtx, out: DeepOut): void {
  const L = DEEP.lure, spec = d.spec.lure!;
  l.t += dt;
  const cue = (what: DeepCue, at: Vec3 = l.pos) => out.cues.push({ what, at: { ...at } });
  const gap = Math.hypot(c.chest.x - l.pos.x, c.chest.y - l.pos.y, c.chest.z - l.pos.z);
  const turn = (to: Vec3, rate: number) => {
    const k = Math.min(1, dt * rate);
    l.dir = toward({ x: 0, y: 0, z: 0 }, { x: l.dir.x + (to.x - l.dir.x) * k, y: l.dir.y + (to.y - l.dir.y) * k, z: l.dir.z + (to.z - l.dir.z) * k });
  };
  const swim = (to: Vec3, speed: number) => {
    const u = toward(l.pos, to), far = Math.hypot(to.x - l.pos.x, to.y - l.pos.y, to.z - l.pos.z), m = Math.min(far, speed * dt);
    l.pos = { x: l.pos.x + u.x * m, y: l.pos.y + u.y * m, z: l.pos.z + u.z * m };
    if (far > 0.5) turn(u, 3);
    return far < 1;
  };
  const inHall = (p: Vec3) => p.x > spec.hall.min.x && p.x < spec.hall.max.x && p.y > spec.hall.min.y && p.y < spec.hall.max.y && p.z > spec.hall.min.z && p.z < spec.hall.max.z;
  switch (l.mode) {
    case 'sleep':
      if (!c.fired(spec.wakes)) break;
      setLure(l, 'wake');
      cue('wake');
      break;
    case 'wake':
      turn(toward(l.pos, c.chest), 2);
      if (l.t >= L.wake) {
        setLure(l, 'chase');
        l.s = 0;
      }
      break;
    case 'chase': {
      // It's you it's after: up the tunnels as far as you've got and never past you (go back, and it comes back)
      const you = nearTrack(l.track, c.chest).s;
      l.sulk = Math.max(0, l.sulk - dt);
      const lead = (l.sulk > 0 ? Math.max(0, you - L.hang) : you) - l.s;
      const v = l.sulk > 0 ? L.drop : lead > L.far.gap ? L.far.speed : Math.abs(lead) < L.near.gap ? L.near.speed : L.speed;
      l.s += Math.max(-v * dt, Math.min(v * dt, lead));
      const a = alongTrack(l.track, l.s);
      // (Out of its lair and onto the line smoothly; the nearer you are along it, the more it leaves the line for you)
      const k = Math.min(1, dt * 5), aim = l.sulk > 0 ? 0 : 0.9 * Math.max(0, 1 - Math.abs(lead) / 9), at = { ...l.pos };
      for (const ax of ['x', 'y', 'z'] as const) at[ax] += (a.pos[ax] + (c.chest[ax] - a.pos[ax]) * aim - l.pos[ax]) * k;
      const far = Math.hypot(at.x - l.pos.x, at.y - l.pos.y, at.z - l.pos.z), slow = Math.min(1, ((v + L.dart) * dt) / (far || 1));
      for (const ax of ['x', 'y', 'z'] as const) l.pos[ax] += (at[ax] - l.pos[ax]) * slow;
      turn(gap < 14 || lead < 0 ? toward(l.pos, c.chest) : a.dir, 5);
      if (gap < L.bite && l.sulk === 0 && !c.safe) {
        out.hurt = { ...l.pos };
        l.sulk = L.sulk;
        cue('bite', c.chest);
      }
      // (You're out in the last hall, and here it is behind you)
      if (l.s >= l.track.length - 0.5) {
        setLure(l, 'circle');
        cue('hall');
      }
      break;
    }
    case 'circle': {
      // Round and round the back of the hall, looking at you
      const a = l.t * 1.1, p = spec.perch;
      swim({ x: p.x + Math.sin(a) * 9, y: p.y + Math.sin(a * 2) * 2, z: p.z }, 12);
      turn(toward(l.pos, c.chest), 4);
      if (l.t >= L.circle[Math.min(1, l.hits)] && inHall(c.chest) && c.chest.z < p.z - 14) {
        setLure(l, 'aim');
        cue('aim');
      }
      break;
    }
    case 'aim': {
      const lock = l.t >= L.aim - L.lock;
      if (!lock) {
        const u = toward(l.pos, c.chest);
        turn(u, 12);
        // On past you, to the far wall
        const far = spec.gate.box.max.z + 2.4, k = (far - l.pos.z) / Math.min(-0.2, u.z);
        const h = spec.hall, r = 2;
        l.from = { ...l.pos };
        l.to = { x: Math.max(h.min.x + r, Math.min(h.max.x - r, l.pos.x + u.x * k)), y: Math.max(h.min.y + r, Math.min(h.max.y - r, l.pos.y + u.y * k)), z: far };
      }
      if (l.t >= L.aim) {
        l.dir = toward(l.from, l.to);
        l.bit = false;
        setLure(l, 'charge');
        cue('charge');
      }
      break;
    }
    case 'charge': {
      const len = Math.hypot(l.to.x - l.from.x, l.to.y - l.from.y, l.to.z - l.from.z) || 1, k = Math.min(1, (l.t * L.charge) / len);
      l.pos = { x: l.from.x + (l.to.x - l.from.x) * k, y: l.from.y + (l.to.y - l.from.y) * k, z: l.from.z + (l.to.z - l.from.z) * k };
      if (!l.bit && gap < L.radius + 0.5 && !c.safe) {
        l.bit = true;
        out.hurt = { ...l.pos };
        cue('bite', c.chest);
      }
      if (k < 1) break;
      const g = spec.gate.box, s = L.slack;
      if (l.pos.x > g.min.x - s && l.pos.x < g.max.x + s && l.pos.y > g.min.y - s && l.pos.y < g.max.y + s) {
        l.hits++;
        if (l.hits >= L.gate) {
          out.broke = spec.gate.group;
          setLure(l, 'stuck');
          cue('stuck');
          break;
        }
        cue('gate');
      } else cue('miss');
      setLure(l, 'stun');
      break;
    }
    case 'stun':
      if (l.t >= L.stun) setLure(l, 'back');
      break;
    case 'back':
      if (swim(spec.perch, 26) || l.t > L.back + 2) setLure(l, 'circle');
      break;
    case 'stuck': {
      // Its head through where the gate was, right up at the top of it (you go by underneath)
      const g = spec.gate.box, to = { x: (g.min.x + g.max.x) / 2, y: g.max.y - 1.2, z: g.max.z + 1 }, k = Math.min(1, dt * 6);
      for (const ax of ['x', 'y', 'z'] as const) l.pos[ax] += (to[ax] - l.pos[ax]) * k;
      turn({ x: 0, y: 0, z: -1 }, 6);
      break;
    }
  }
}
