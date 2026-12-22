// Drawn by lamplight (Mission 5, FOG's marsh). Past the light there's nothing: it hasn't been drawn. So:
//  - lanterns: shoot one and it lights, and whatever's in its glow is drawn: you can stand on it. It burns down (its
//    glow shrinks at the end, and the ground goes with it). A brazier, once lit, stays lit.
//  - embers: walk into one and you carry it a while: the ground draws in round you as you go.
//  - the dark: out of any light the fog has you by the ankles, and a gauge fills. Full, FOG comes out of it.
//  - lures: FOG hangs lights of its own. Paler, bobbing, and they draw nothing. Stand under one and it bites; shoot
//    one and it pops.
//  - the chase: on one stretch FOG comes up the way behind you.
// Pure logic: src/game/sim.ts steps it, src/render/glow.ts draws it. (RAY's tower was the other way about: src/game/watch.ts)
import type { Vec3 } from './collision';

export const GLOW = {
  /** A lantern: how long it burns, its last moments (shrinking), how fast its glow opens, how near a shot counts. */
  burn: 17, fade: 3, grow: 0.4, hit: 0.65,
  /** The dark's gauge: how fast it fills and drains (a second), a moment's grace, what being taken does, the wait after. */
  fill: 0.15, hold: 0.7, drain: 0.8, damage: 7, wait: 3, half: 0.5,
  ember: { reach: 1.5, radius: 8, time: 15, back: 4 },
  lure: { radius: 0.6, reach: 3.2, time: 0.9, damage: 6, back: 25 },
  /** The chase: how fast it comes, how much faster the further behind, where it has you, what that does. */
  chase: { speed: 4.5, far: 13, catchUp: 0.35, start: 17, reach: 1.6, damage: 8 },
};

export interface LampSpot {
  at: Vec3;
  radius: number;
  /** Once lit, it stays lit. */
  keeps?: boolean;
  /** Lit from the start. */
  lit?: boolean;
  /** On this mover (it goes along with it). */
  on?: number;
  /** How long this one burns (GLOW.burn if not given). */
  burn?: number;
}
export interface GlowSpec {
  lamps: LampSpot[];
  embers: Vec3[];
  lures: Vec3[];
  /** Over this, you're out of the fog: no dark up there. */
  top: number;
  /** The bell in the tower. */
  bell?: Vec3;
  /** The chase: the way it comes, from its start to where it gives up. */
  chase?: Vec3[];
}

export interface Lamp { spec: LampSpot; at: Vec3; lit: boolean; left: number; r: number }
export interface GlowState {
  spec: GlowSpec;
  lamps: Lamp[];
  /** Each ember: seconds till it's back (0: there). */
  embers: number[];
  /** Seconds left of the one you're carrying. */
  carry: number;
  /** Each lure: seconds till it's back (0: there), and how long you've been under it. */
  lures: { back: number; near: number }[];
  /** How far the dark has you (0..1); in a light now; the grace left; the wait after it took you. */
  dark: number;
  lit: boolean;
  hold: number;
  wait: number;
  /** The bell's been rung (seconds since; -1: not yet). */
  rung: number;
  chase: { on: boolean; s: number; you: number; done: boolean; at: Vec3 } | null;
}
export type GlowCue = 'lit' | 'low' | 'out' | 'ember' | 'emberOut' | 'bite' | 'pop' | 'half' | 'taken' | 'chase' | 'caught' | 'away' | 'bell';
export interface GlowOut { cues: { what: GlowCue; at: Vec3 }[]; hurt: { amount: number; from: Vec3; back?: boolean } | null }

export function createGlow(spec: GlowSpec): GlowState {
  return {
    spec,
    lamps: spec.lamps.map((l) => ({ spec: l, at: { ...l.at }, lit: !!l.lit, left: Infinity, r: l.lit ? l.radius : 0 })),
    embers: spec.embers.map(() => 0), carry: 0,
    lures: spec.lures.map(() => ({ back: 0, near: 0 })),
    dark: 0, lit: true, hold: GLOW.hold, wait: 0, rung: -1,
    chase: spec.chase ? { on: false, s: 0, you: 0, done: false, at: { ...spec.chase[0] } } : null,
  };
}

const far = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** A shot at a lantern: it lights (or burns up again, if it was getting low). */
export function lightLamp(l: Lamp): boolean {
  if (l.lit && (l.spec.keeps || l.spec.lit || l.left > (l.spec.burn ?? GLOW.burn) - 1)) return false;
  l.lit = true;
  l.left = l.spec.keeps ? Infinity : l.spec.burn ?? GLOW.burn;
  return true;
}
export function popLure(g: GlowState, i: number): boolean {
  if (g.lures[i].back > 0) return false;
  g.lures[i] = { back: GLOW.lure.back, near: 0 };
  return true;
}

/** Is this point in a light (of a lantern, or the ember you've got)? */
export function inGlow(g: GlowState, p: Vec3, you: Vec3, more = 0): boolean {
  if (g.carry > 0 && far(p, you) < emberReach(g) + more) return true;
  return g.lamps.some((l) => l.r > 0.5 && far(p, l.at) < l.r + more);
}
/** How far the ember you're carrying shows. */
export const emberReach = (g: GlowState): number => GLOW.ember.radius * Math.min(1, 0.45 + g.carry / 3);

/** Is this drawn (there to stand on)? `mid`: the middle of its top. */
export const drawnAt = (g: GlowState, mid: Vec3, you: Vec3): boolean => inGlow(g, mid, you, 0.4);

const alongAt = (path: Vec3[], s: number): Vec3 => {
  let left = s;
  for (let i = 1; i < path.length; i++) {
    const l = far(path[i - 1], path[i]);
    if (left <= l) { const k = left / l, a = path[i - 1], b = path[i]; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }; }
    left -= l;
  }
  return { ...path[path.length - 1] };
};
/** How far along the chase's way you are. */
export function chaseAlong(path: Vec3[], p: Vec3): number {
  let best = Infinity, at = 0, s = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, l = far(a, b);
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
    const d = Math.hypot(a.x + dx * k - p.x, a.z + dz * k - p.z);
    if (d < best) { best = d; at = s + l * k; }
    s += l;
  }
  return at;
}

export interface GlowCtx { feet: Vec3; chest: Vec3; movers: { by: Vec3; at: number }[]; /** Nothing takes you now (a ringed fight, the boss). */ safe: boolean }

export function stepGlow(g: GlowState, dt: number, ctx: GlowCtx): GlowOut {
  const out: GlowOut = { cues: [], hurt: null }, G = GLOW;
  const cue = (what: GlowCue, at: Vec3) => void out.cues.push({ what, at: { ...at } });
  for (const l of g.lamps) {
    if (l.spec.on !== undefined) {
      const m = ctx.movers[l.spec.on];
      l.at = { x: l.spec.at.x + m.by.x * m.at, y: l.spec.at.y + m.by.y * m.at, z: l.spec.at.z + m.by.z * m.at };
    }
    if (l.lit && l.left !== Infinity) {
      const was = l.left;
      l.left -= dt;
      if (was > G.fade && l.left <= G.fade) cue('low', l.at);
      if (l.left <= 0) { l.lit = false; l.left = 0; cue('out', l.at); }
    }
    const want = l.lit ? l.spec.radius * (l.left < G.fade ? 0.25 + 0.75 * Math.sqrt(Math.max(0, l.left / G.fade)) : 1) : 0;
    l.r = want > l.r ? Math.min(want, l.r + (l.spec.radius * dt) / G.grow) : want;
  }
  // Embers
  if (g.carry > 0) {
    g.carry = Math.max(0, g.carry - dt);
    if (g.carry === 0) cue('emberOut', ctx.chest);
  }
  g.spec.embers.forEach((e, i) => {
    if (g.embers[i] > 0) { if (g.carry === 0) g.embers[i] = Math.max(0, g.embers[i] - dt); return; }
    if (far(e, ctx.chest) < G.ember.reach) {
      g.embers[i] = G.ember.back;
      g.carry = G.ember.time;
      cue('ember', e);
    }
  });
  // Lures
  g.spec.lures.forEach((at, i) => {
    const l = g.lures[i];
    if (l.back > 0) { l.back = Math.max(0, l.back - dt); return; }
    l.near = Math.hypot(at.x - ctx.feet.x, at.z - ctx.feet.z) < G.lure.reach && Math.abs(at.y - 1.6 - ctx.feet.y) < 3 && !ctx.safe ? l.near + dt : Math.max(0, l.near - dt);
    if (l.near < G.lure.time) return;
    popLure(g, i);
    cue('bite', at);
    out.hurt = { amount: G.lure.damage, from: at };
  });
  // The dark
  if (g.rung >= 0) g.rung += dt;
  g.lit = ctx.safe || ctx.feet.y > g.spec.top || inGlow(g, ctx.chest, ctx.chest, 0.8);
  g.wait = Math.max(0, g.wait - dt);
  if (g.lit) {
    g.hold = G.hold;
    g.dark = Math.max(0, g.dark - G.drain * dt);
  } else if (g.wait <= 0) {
    g.hold -= dt;
    const was = g.dark;
    if (g.hold <= 0) g.dark = Math.min(1, g.dark + G.fill * dt);
    if (was < G.half && g.dark >= G.half) cue('half', ctx.chest);
    if (g.dark >= 1) {
      g.dark = 0.3;
      g.wait = G.wait;
      cue('taken', ctx.chest);
      out.hurt = { amount: G.damage, from: { x: ctx.feet.x, y: ctx.feet.y + 1, z: ctx.feet.z + 1 } };
    }
  }
  // The chase
  const c = g.chase, path = g.spec.chase;
  if (c && path && !c.done && !ctx.safe) {
    c.you = chaseAlong(path, ctx.feet);
    const near = Math.hypot(alongAt(path, c.you).x - ctx.feet.x, alongAt(path, c.you).z - ctx.feet.z) < 14 && ctx.feet.y < g.spec.top;
    const end = path.slice(1).reduce((s, q, i) => s + far(path[i], q), 0);
    if (!c.on) {
      if (near && c.you > 3 && c.you < end - 20 && g.carry > 0) { c.on = true; c.s = c.you - G.chase.start; cue('chase', alongAt(path, Math.max(0, c.s))); }
    } else {
      const gap = c.you - c.s;
      c.s += (G.chase.speed + Math.max(0, gap - G.chase.far) * G.chase.catchUp) * dt;
      if (c.you > end - 2) { c.on = false; c.done = true; cue('away', c.at); }
      else if (gap < G.chase.reach) {
        c.on = false;
        cue('caught', ctx.chest);
        out.hurt = { amount: G.chase.damage, from: c.at, back: true };
      }
    }
    c.at = alongAt(path, Math.max(0, c.s));
    if (c.s < 0) c.at.z -= c.s; // (coming up from before the start of it)
  }
  return out;
}

/** You're put back somewhere: nothing carried, nothing chasing, the dark off you. */
export function resetGlow(g: GlowState): void {
  g.carry = g.dark = 0;
  g.wait = 1.5;
  g.embers = g.embers.map(() => 0);
  if (g.chase) g.chase.on = false;
}
