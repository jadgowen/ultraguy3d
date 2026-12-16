// SPLINE (the rail yard's boss, docs/story.md): CULL's lieutenant for curves. A long serpent of a curve, its head
// a control point with its two handles sticking out either side, its body the line it's drawn. It lays rails:
// it flies a long loop over its yard, low at one end and up high round the middle, and the line it flies stays
// behind it as a rail, with three of its control nodes on it (glowing). Shots glance off it. What it can't stand is
// being ridden: get on its rail (at the low end), grind it, and each node you go through breaks, and that's a
// piece of it gone. Then the rail goes, and it lays another somewhere else.
//  - While its rail's up, it circles over the yard and fires at you; now and then it dives at you.
//  - Half beaten, its rails are faster to go and it fires more.
// Pure logic: the sim keeps it (src/game/sim.ts), src/render/spline.ts draws it.
import { type Boss, type BossContext, setMode } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import type { Rail } from './grind';

export const SPLINE = {
  hp: 24,
  contactDamage: 12,
  /** Each node you grind through takes this off it (straight off: no toughness). */
  nodeDamage: 2,
  /** Nodes on a rail, and where (shares of the way along). */
  nodes: [0.32, 0.56, 0.8],
  /** How fast it flies, laying. */
  laySpeed: 16,
  /** Its loops: how far out from the middle they start and end, how high they go, how far round. */
  loop: { r0: 19, r1: 11, rise: 9, start: 0.9, end: 3.2, turn: Math.PI * 1.35, step: 2 },
  /** How long a rail stays (phase 1, phase 2), and the warning before it goes. */
  railLife: [15, 11] as const,
  fadeWarn: 2.5,
  /** Over the yard: how high it circles, how far out; its volleys. */
  hover: { y: 13, r: 9, speed: 0.5 },
  every: [2.2, 1.5] as const,
  shotSpeed: 17,
  shotDamage: 9,
  /** Its dive: how fast, how long it takes. */
  dive: { time: 1.6, every: 3 },
  radius: 1.3,
  introTime: 4.5,
  dyingTime: 2.6,
};

export interface SplineNode {
  /** Distance along its rail. */
  s: number;
  pos: Vec3;
  alive: boolean;
}

export interface SplineState {
  floorY: number;
  centre: Vec3;
  /** Which loop it's on next (they go round the yard). */
  which: number;
  /** The loop it's laying (all of it), and how far it's got. */
  path: Vec3[];
  laid: number;
  /** Its rail (the part laid), with its nodes. */
  rail: Rail | null;
  nodes: SplineNode[];
  /** Seconds the rail has left. */
  life: number;
  head: Vec3;
  /** Where its head's been (its body follows), newest first. */
  trail: Vec3[];
  next: number;
  volleys: number;
  /** A dive: from, to (where you were), how far. */
  dive: { from: Vec3; to: Vec3; t: number } | null;
  angle: number;
  cinematic: boolean;
}

export interface SplineOut {
  shots: EnemyShot[];
  laid: boolean;
  faded: boolean;
  dived: boolean;
}

/** Loop `k` of the yard: low at its start (you can hop on), up high round the middle, back down at its end. */
export function splineLoop(centre: Vec3, floorY: number, k: number): Vec3[] {
  const L = SPLINE.loop;
  const dir = k % 2 === 0 ? 1 : -1;
  const a0 = (k * Math.PI) / 2 + 0.3;
  const pts: Vec3[] = [];
  const n = Math.round((L.turn * (L.r0 + L.r1)) / 2 / L.step);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = a0 + dir * L.turn * u;
    const r = L.r0 + (L.r1 - L.r0) * Math.sin(Math.PI * u) * 0.9;
    const h = L.start + L.rise * Math.sin(Math.PI * Math.min(1, u * 1.15));
    // Its end kicks up (a ramp off it: you fly off up into the yard, never down into its floor)
    const k = Math.max(0, Math.min(1, (u - 0.8) / 0.2));
    const kick = L.start + (L.end - L.start) * k * k * (3 - 2 * k);
    pts.push({ x: centre.x + Math.sin(a) * r, y: floorY + Math.max(L.start, h, kick), z: centre.z + Math.cos(a) * r });
  }
  return pts;
}

export function createSpline(spawn: Vec3): SplineState {
  const centre = { ...spawn };
  return {
    floorY: spawn.y, centre, which: 0, path: [], laid: 0, rail: null, nodes: [], life: 0,
    head: { x: spawn.x, y: spawn.y + SPLINE.hover.y, z: spawn.z }, trail: [], next: 1, volleys: 0, dive: null, angle: 0, cinematic: false,
  };
}

export const splineCentre = (b: Boss): Vec3 => ({ ...b.spline!.head });

export const splineTangible = (b: Boss): boolean => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

export function splineTouches(b: Boss, box: Box): boolean {
  if (!splineTangible(b)) return false;
  const c = b.spline!.head, r = SPLINE.radius;
  const x = Math.max(box.min.x, Math.min(c.x, box.max.x)), y = Math.max(box.min.y, Math.min(c.y, box.max.y)), z = Math.max(box.min.z, Math.min(c.z, box.max.z));
  return Math.hypot(x - c.x, y - c.y, z - c.z) < r;
}

const lenTo = (pts: Vec3[], i: number) => {
  let l = 0;
  for (let k = 0; k < i && k + 1 < pts.length; k++) l += Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].y - pts[k].y, pts[k + 1].z - pts[k].z);
  return l;
};

function moveHead(s: SplineState, to: Vec3): void {
  s.head = { ...to };
  const last = s.trail[0];
  if (!last || Math.hypot(last.x - to.x, last.y - to.y, last.z - to.z) > 0.7) {
    s.trail.unshift({ ...to });
    if (s.trail.length > 36) s.trail.pop();
  }
}

/** Grinding its rail from `s0` to `s1`: the nodes passed break (true for each). */
export function grindNodes(b: Boss, s0: number, s1: number): SplineNode[] {
  const sp = b.spline!;
  const lo = Math.min(s0, s1) - 0.3, hi = Math.max(s0, s1) + 0.3;
  const broke: SplineNode[] = [];
  for (const n of sp.nodes) {
    if (!n.alive || n.s < lo || n.s > hi) continue;
    n.alive = false;
    broke.push(n);
  }
  return broke;
}

/** A node broken: a piece of it gone. */
export function splineHurt(b: Boss): boolean {
  b.hp = Math.max(0, b.hp - SPLINE.nodeDamage);
  b.flash = 0.25;
  if (b.hp > 0) return false;
  setMode(b, 'dying');
  return true;
}

export function stepSpline(b: Boss, dt: number, ctx: BossContext): SplineOut {
  const s = b.spline!;
  const out: SplineOut = { shots: [], laid: false, faded: false, dived: false };
  const half = b.hp <= SPLINE.hp / 2 ? 1 : 0;
  const hoverAt = (a: number) => ({ x: s.centre.x + Math.sin(a) * SPLINE.hover.r, y: s.floorY + SPLINE.hover.y + Math.sin(a * 2) * 1.5, z: s.centre.z + Math.cos(a) * SPLINE.hover.r });
  // Its rail goes, in time (not while it's being laid)
  if (s.rail && b.mode !== 'rain') {
    s.life -= dt;
    if (s.life <= 0) {
      s.rail = null;
      s.nodes = [];
      out.faded = true;
    }
  }
  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      // It draws itself in: round and round over the yard
      s.angle += dt * 1.4;
      moveHead(s, hoverAt(s.angle));
      if (b.t >= SPLINE.introTime) {
        s.cinematic = false;
        s.next = 0.5;
        setMode(b, 'idle');
      }
      break;
    case 'idle': {
      s.angle += dt * SPLINE.hover.speed;
      const to = hoverAt(s.angle);
      moveHead(s, { x: s.head.x + (to.x - s.head.x) * Math.min(1, dt * 2), y: s.head.y + (to.y - s.head.y) * Math.min(1, dt * 2), z: s.head.z + (to.z - s.head.z) * Math.min(1, dt * 2) });
      // No rail up: off to lay one
      if (!s.rail) {
        s.path = splineLoop(s.centre, s.floorY, s.which++);
        s.laid = 0;
        s.rail = { points: [{ ...s.path[0] }], laid: true };
        s.nodes = SPLINE.nodes.map((k) => {
          const i = Math.round(k * (s.path.length - 1));
          return { s: lenTo(s.path, i), pos: { ...s.path[i] }, alive: true };
        });
        setMode(b, 'rain'); // (laying)
        break;
      }
      s.next -= dt;
      if (s.next <= 0) {
        s.volleys++;
        if (s.volleys % SPLINE.dive.every === 0) {
          s.dive = { from: { ...s.head }, to: { ...ctx.chest }, t: 0 };
          out.dived = true;
          setMode(b, 'dive');
        } else {
          // A fan of three at you
          const dx = ctx.chest.x - s.head.x, dy = ctx.chest.y - s.head.y, dz = ctx.chest.z - s.head.z, d = Math.hypot(dx, dy, dz) || 1;
          for (const off of [-0.16, 0, 0.16]) {
            const c = Math.cos(off), sn = Math.sin(off);
            const vx = (dx / d) * c - (dz / d) * sn, vz = (dx / d) * sn + (dz / d) * c;
            out.shots.push({ pos: { ...s.head }, vel: { x: vx * SPLINE.shotSpeed, y: (dy / d) * SPLINE.shotSpeed, z: vz * SPLINE.shotSpeed }, life: ENEMY_SHOT.life * 2.5, look: 'orb', damage: SPLINE.shotDamage });
          }
        }
        s.next = SPLINE.every[half];
      }
      break;
    }
    case 'rain': {
      // Laying: along its loop, the rail growing behind it
      s.laid += SPLINE.laySpeed * dt;
      let at = 0, i = 0;
      while (i + 1 < s.path.length) {
        const a = s.path[i], c = s.path[i + 1];
        const l = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z);
        if (at + l > s.laid) break;
        at += l;
        i++;
      }
      const done = i + 1 >= s.path.length;
      const a = s.path[i], c = s.path[Math.min(i + 1, s.path.length - 1)];
      const l = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z) || 1;
      const k = done ? 0 : Math.min(1, (s.laid - at) / l);
      const head = { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, z: a.z + (c.z - a.z) * k };
      moveHead(s, { ...head, y: head.y + 0.9 });
      s.rail!.points = [...s.path.slice(0, i + 1).map((p) => ({ ...p })), head];
      if (done) {
        s.rail!.points = s.path.map((p) => ({ ...p }));
        s.life = SPLINE.railLife[half];
        s.next = 1.2;
        out.laid = true;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dive': {
      // At where you were, and back up
      const d = s.dive!;
      d.t += dt;
      const k = d.t / SPLINE.dive.time;
      const up = hoverAt(s.angle);
      const p = k < 0.5 ? lerp(d.from, d.to, ease(k * 2)) : lerp(d.to, up, ease((k - 0.5) * 2));
      moveHead(s, p);
      if (k >= 1) {
        s.dive = null;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dying':
      s.angle += dt * 3;
      moveHead(s, { ...s.head, y: s.head.y - dt * 3 });
      s.rail = null;
      s.nodes = [];
      if (b.t >= SPLINE.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}

const ease = (k: number) => {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
};
const lerp = (a: Vec3, b: Vec3, k: number): Vec3 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });

/** Is the rail about to go (for the renderer's flicker)? */
export const railFading = (s: SplineState): boolean => !!s.rail && s.life > 0 && s.life < SPLINE.fadeWarn;
