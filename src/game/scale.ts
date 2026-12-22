// SCALE (the walker mission's boss, docs/story.md): a scale gizmo come to life. A pale cube with an eye, and
// three arms out of it, one along each axis (X red, out to its side; Y green, straight up; Z blue, out in
// front), each ending in a handle: a cube you'd drag to make a thing bigger. CULL's lieutenant for size, and
// the fight's about nothing else: the same two of you, at three different sizes.
//  - Act 1, in the square: it's big, and armoured all over. Each arm is an attack: the green one SLAMS (up,
//    then down, and a ring of shock to hop), the red one SWEEPS (it drops to its chin and swings that arm right
//    round, long and low: over it), the blue one's a LANCE (a line on the ground, then the arm's down it: to one
//    side; and the handle's stuck there a moment, right by you). Break a handle and that attack's gone, and it
//    loses its grip on its size: small, dashing about, open, for a few seconds. It never forgives the third.
//  - Act 2: so it shrinks YOU. It stands over the rooftops like weather, and its three handles come down as
//    hammers, wherever you are. One that's down is stuck: break it there. All three, and you're growing back...
//  - Act 3: ...and you don't stop. Two giants, the whole country round their ankles. It's let go of its own
//    proportions: it goes tall and falls on you, goes wide and comes at you like a wall, and whatever it does it's
//    stuck after it, and that's when to hit it.
//  - Act 4: nothing left, it can't hold any size at all. It's the size of a mouse, and it's running. Tread on it.
// Pure logic: the sim keeps it (src/game/sim.ts), src/render/scale.ts draws it.
import { type Boss, type BossContext, setMode } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type FightSite, HAMMER, type Hammer, aimHammer, createHammer, hammerHeight, stepHammer } from './proportion';

export const SCALE = {
  hp: 210,
  /** How far down each act can take it (of its health): the first, the second. */
  floors: [0.6, 0.36] as const,
  contactDamage: 10,
  /** Its size: 1 small, `big` at full height. */
  big: 3.6,
  /** At size 1: the cube's half-width, how high its middle floats, how long each arm is, a handle's half-width. */
  core: 1,
  float: 1.6,
  arm: 2.1,
  handle: 0.45,
  /** Each handle takes this much (the walker's bolts do 0.5, two at a time; its cannon 4; a rocket 1.6, ten to a salvo; a dive onto it 8). */
  handleHp: 34,
  /** Big: how fast it drifts after you, and how close it'll come. */
  drift: 2.2,
  keep: 17,
  /** Seconds between its attacks, big. */
  every: 1.7,
  /** Its slam: the rise, then the ring (speed, how far, its damage). */
  slam: { rise: 0.9, fall: 0.25, ringSpeed: 13, ringMax: 34, damage: 15 },
  /** Its cubes: how many, how fast, their damage. */
  volley: { count: 5, speed: 15, damage: 11, spread: 0.18, wind: 0.7, gravity: 9, blast: 2.2 },
  /** Shrinking and growing (s), and how long it stays small. */
  shrinkTime: 1.2,
  growTime: 1.6,
  smallTime: 7.5,
  /** Small: a dash at you (speed, how long), and the pause between. Faster when it can't grow any more. */
  dash: { speed: 13, time: 0.75, pause: [0.9, 0.55] as const },
  /** Come down on it small (a dive, or the stomp after): it's knocked away from you (speed, for how long), and
   *  it's a while before it dashes again; it can't hurt you while it's flying back. */
  punt: { speed: 30, time: 0.55, stun: 1.6 },
  /** The red arm: down to its chin, out it goes (how far), and right round (rad/s); what it catches: feet lower than this. */
  sweep: { wind: 1.1, speed: 2.9, from: 4, reach: 29, low: 1.45, wide: 0.9, damage: 15, back: 0.45 },
  /** The blue arm: it lines you up, holds the line, out; stuck there; back in. */
  lance: { aim: 0.7, lock: 0.45, out: 0.12, past: 5, stuck: 1.6, back: 0.35, wide: 1.9, damage: 17 },
  /** Act 2: how big it is, over the rooftops; each hammer's health, and how long one's stuck; between them. */
  huge: { size: 13, hammerHp: 44, stuck: 2.5, radius: 3.6, every: [1.9, 1.5, 1.2] as const, first: 3.2, ring: { from: 4, max: 15, damage: 12, wait: 0.42, speed: 9.5 } },
  /** Act 3: how much gets through while it isn't stuck, and while it is; between its moves. */
  giant: {
    chip: 0.06, every: 0.7,
    /** Tall: up it goes, it leans, it falls (this long, this wide), and there it lies. */
    topple: { rise: 1.0, lean: 0.45, fall: 0.4, length: 34, half: 3.4, down: 2.8, back: 0.5, damage: 20, hurt: 0.65 },
    /** Wide: back to the edge, then across at you, this wide and this high; stuck in the far side. */
    wall: { back: 0.7, wind: 0.6, speed: 17, half: 23, high: 3, thick: 2, stuck: 2.2, damage: 17, hurt: 0.45 },
  },
  /** Act 4: its size, how fast it runs, and slower once it's puffed; tread this near. */
  speck: { size: 0.26, speed: 5.6, puffed: 2.2, puff: 7, tread: 1.9 },
  introTime: 7,
  dyingTime: 5,
};

export type Axis = 'x' | 'y' | 'z';
export const AXES: Axis[] = ['x', 'y', 'z'];

/** A ring of shock rolling out from its slam. */
export interface ScaleRing {
  centre: Vec3;
  r: number;
  /** It isn't there till it's this big (a hammer's, still gathering). */
  from?: number;
  hit: boolean;
}

export interface ScaleState {
  /** Its size now (1 small .. SCALE.big). */
  size: number;
  floorY: number;
  /** Where it may go: the plaza. */
  min: Vec3;
  max: Vec3;
  /** Each handle's health (0: broken off). */
  handles: Record<Axis, number>;
  /** Seconds till the next attack (big), or the next dash (small). */
  next: number;
  attacks: number;
  rings: ScaleRing[];
  /** A dash: which way, and how long left. */
  dash: { x: number; z: number; t: number } | null;
  /** The first time: it grows itself out of a street lamp. */
  cinematic: boolean;
  /** For the renderer: the slam's lift (0..1), the volley's wind-up (0..1). */
  lift: number;
  wind: number;
  /** Seconds it's been small this time. */
  small: number;
  /** Knocked back (which way, and how long left), or null. */
  punt: { x: number; z: number; t: number } | null;
  /** Which act (1 .. 4), and the one this try starts at (you got that far last time). */
  act: 1 | 2 | 3 | 4;
  resume: 1 | 2 | 3;
  /** Down to its chin (0..1), for the sweep. */
  low: number;
  /** The red arm out (0..1); how far round it's been; whether it's caught you. */
  reach: number;
  spun: number;
  caught: boolean;
  /** The blue arm: the line it's on (from its middle), how far out along it (0..1), whether it's stuck. */
  lance: { to: Vec3; k: number; locked: boolean } | null;
  /** Act 2: its handles, as hammers. */
  hammers: Hammer[];
  /** Act 3: falling (which way, how far over, 0..1), and how tall and how wide it is (0..1). */
  topple: { x: number; z: number } | null;
  over: number;
  tall: number;
  wide: number;
  /** The wall's way across. */
  way: { x: number; z: number };
  /** Stuck: open wide. */
  stuck: boolean;
  /** The nearest of it to you, lying down (what you hit). */
  near: Vec3 | null;
  /** Where you were last step (act 2: a hammer's aimed where you're going). */
  near2?: Vec3;
  /** Act 4: trodden on. */
  trod: boolean;
}

export interface ScaleOut {
  shots: EnemyShot[];
  slam: Vec3 | null;
  shrink: boolean;
  grow: boolean;
  dashed: boolean;
  /** A handle broke off (which). */
  broke: Axis | null;
  /** It's changing your size: the sim sees to it (and then moveScale). */
  shift: 'small' | 'giant' | null;
  /** A cue: something's begun, or landed. */
  cue: { what: ScaleCue; at: Vec3; axis?: Axis } | null;
  /** The sweep, the lance, the fall or the wall's caught you: this much, from there. */
  hit: { damage: number; from: Vec3 } | null;
  /** A hammer's down here. */
  hammer: Hammer | null;
}
export type ScaleCue = 'sweep' | 'swing' | 'lance' | 'thrust' | 'tall' | 'fall' | 'fallen' | 'wide' | 'charge' | 'crash' | 'aim' | 'speck';

export function createScale(pos: Vec3, arena: Vec3[]): ScaleState {
  const xs = arena.map((p) => p.x), zs = arena.map((p) => p.z);
  return {
    size: SCALE.big,
    floorY: pos.y,
    min: { x: Math.min(...xs, pos.x - 20), y: pos.y, z: Math.min(...zs, pos.z - 20) },
    max: { x: Math.max(...xs, pos.x + 20), y: pos.y, z: Math.max(...zs, pos.z + 20) },
    handles: { x: SCALE.handleHp, y: SCALE.handleHp, z: SCALE.handleHp },
    next: SCALE.every,
    attacks: 0,
    rings: [],
    dash: null,
    cinematic: false,
    lift: 0,
    wind: 0,
    small: 0,
    punt: null,
    act: 1, resume: 1, low: 0, reach: 0, spun: 0, caught: false, lance: null, hammers: [],
    topple: null, over: 0, tall: 0, wide: 0, way: { x: 0, z: 1 }, stuck: false, near: null, trod: false,
  };
}

export const handlesLeft = (b: Boss): number => AXES.filter((a) => b.scale!.handles[a] > 0).length;

/** Its middle (where its cube is; lying down, the nearest of it to you). */
export function scaleCentre(b: Boss): Vec3 {
  const s = b.scale!;
  if (s.near) return { ...s.near };
  const up = SCALE.float * s.size * (1 - s.low) + 1 * s.low + s.lift * 3 * s.size * 0.4;
  return { x: b.pos.x, y: b.pos.y + up, z: b.pos.z };
}

export const scaleRadius = (b: Boss): number => SCALE.core * b.scale!.size;

/** Its handles' places: X out to its right, Y straight up, Z out in front (toward where it faces); in act 2, wherever each hammer is. */
export function handlePos(b: Boss, a: Axis): Vec3 {
  const s = b.scale!, c = scaleCentre(b);
  const h = s.hammers.find((q) => q.axis === a);
  if (h) return { x: h.at.x, y: h.at.y + hammerHeight(h) + HAMMER.half, z: h.at.z };
  if (a === 'z' && s.lance && s.lance.k > 0) {
    const t = s.lance.to, k = s.lance.k;
    return { x: c.x + (t.x - c.x) * k, y: c.y + (t.y - c.y) * k, z: c.z + (t.z - c.z) * k };
  }
  const k = (SCALE.arm + SCALE.core) * s.size + (a === 'x' ? s.reach * (SCALE.sweep.reach - (SCALE.arm + SCALE.core) * s.size) : 0);
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
  if (a === 'x') return { x: c.x + rx * k, y: c.y, z: c.z + rz * k };
  if (a === 'y') return { x: c.x, y: c.y + k, z: c.z };
  return { x: c.x + fx * k, y: c.y, z: c.z + fz * k };
}

export const handleRadius = (b: Boss): number => (b.scale!.act === 2 ? SCALE.huge.radius : SCALE.handle * b.scale!.size * 0.9 + 0.4);

/** Small (or on the way down, or back up), or a giant like you: it can be hurt. */
export const scaleOpen = (b: Boss): boolean => b.scale!.trod || b.scale!.act === 3 || b.mode === 'dazed' || b.mode === 'dash' || b.mode === 'sink';

export const scaleTangible = (b: Boss): boolean => b.scale!.trod || (b.scale!.act !== 4 && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'transform' && b.mode !== 'dying' && b.mode !== 'dead');

/** Big, in the square: its handles are there to shoot, on the ends of its arms. */
export const handlesUp = (b: Boss): boolean => b.scale!.act === 1 && (b.mode === 'idle' || b.mode === 'slam' || b.mode === 'volley' || b.mode === 'sweep' || b.mode === 'lunge');

/** This one's there to shoot (act 2: only while it's stuck in the ground). */
export function scaleHandleUp(b: Boss, a: Axis): boolean {
  const s = b.scale!;
  if (s.handles[a] <= 0) return false;
  if (s.act === 2) return b.mode === 'idle' && s.hammers.some((h) => h.axis === a && h.phase === 'down');
  return handlesUp(b);
}

/** As far down as this act can take it (act 1: a third of the way for each handle gone). */
export function scaleFloor(b: Boss): number {
  const s = b.scale!;
  if (s.trod) return 0;
  return s.act === 1 ? Math.round(SCALE.hp * (1 - ((1 - SCALE.floors[0]) * (3 - handlesLeft(b))) / 3)) : s.act === 2 ? Math.round(SCALE.hp * SCALE.floors[1]) : 1;
}

/** What a hit comes to: two giants, and not much gets through till it's stuck. */
export function scaleHurt(b: Boss, damage: number): number {
  const s = b.scale!, G = SCALE.giant;
  if (s.trod) return b.hp;
  if (s.act !== 3) return damage;
  return damage * (s.near ? G.topple.hurt : s.stuck ? G.wall.hurt : G.chip);
}

/** A hit on a handle: true if that broke it off (in the square, it starts to shrink). */
export function hitHandle(b: Boss, a: Axis, dmg: number): boolean {
  const s = b.scale!;
  if (!scaleHandleUp(b, a)) return false;
  s.handles[a] = Math.max(0, s.handles[a] - dmg);
  b.flash = 0.12;
  if (s.handles[a] > 0) return false;
  if (s.act === 2) {
    // A third of what this act can take off it, each
    const part = (SCALE.hp * (SCALE.floors[0] - SCALE.floors[1])) / 3;
    b.hp = Math.max(scaleFloor(b), b.hp - part);
    s.hammers = s.hammers.filter((h) => h.axis !== a);
    s.next = Math.max(s.next, 1.4);
    if (!handlesLeft(b)) { s.rings = []; b.hp = scaleFloor(b); setMode(b, 'transform'); }
    return true;
  }
  s.rings = [];
  s.lift = s.wind = s.low = s.reach = 0;
  s.lance = null;
  setMode(b, 'sink'); // shrinking
  return true;
}

export function scaleTouches(b: Boss, box: Box): boolean {
  const s = b.scale!;
  if (!scaleTangible(b) || s.act === 2 || s.act === 4 || s.near || s.wide > 0 || b.mode === 'sweep') return false;
  const c = scaleCentre(b), r = scaleRadius(b);
  const x = Math.max(box.min.x, Math.min(c.x, box.max.x)), y = Math.max(box.min.y, Math.min(c.y, box.max.y)), z = Math.max(box.min.z, Math.min(c.z, box.max.z));
  return Math.abs(x - c.x) < r && Math.abs(y - c.y) < r && Math.abs(z - c.z) < r;
}

/** The ring catches you if your feet are on the ground where it is. */
export function scaleRingHits(w: ScaleRing, feet: Vec3): boolean {
  if (w.hit || w.r <= (w.from ?? 0)) return false;
  const d = Math.hypot(feet.x - w.centre.x, feet.z - w.centre.z);
  return Math.abs(d - w.r) < 0.9 && feet.y < w.centre.y + 0.9 && feet.y > w.centre.y - 1.5;
}

/**
 * The next act, somewhere else: you're its size's no longer (src/game/sim.ts has just changed yours). Act 2, it
 * stands over a square you're a toy in; act 3, you're both giants.
 */
export function moveScale(b: Boss, act: 2 | 3, at: FightSite): void {
  const s = b.scale!;
  s.act = act;
  b.pos = { ...at.scale };
  s.floorY = at.centre.y;
  s.min = { x: at.centre.x - at.half, y: at.centre.y, z: at.centre.z - at.half };
  s.max = { x: at.centre.x + at.half, y: at.centre.y, z: at.centre.z + at.half };
  s.rings = [];
  s.dash = s.punt = s.lance = s.topple = s.near = null;
  s.lift = s.wind = s.low = s.reach = s.over = s.tall = s.wide = 0;
  s.stuck = false;
  s.attacks = 0;
  s.size = act === 2 ? SCALE.huge.size : SCALE.big;
  b.hp = Math.min(b.hp, Math.round(SCALE.hp * SCALE.floors[act - 2]));
  for (const a of AXES) s.handles[a] = act === 2 ? SCALE.huge.hammerHp : SCALE.handleHp;
  s.hammers = act === 2 ? AXES.map((a) => createHammer(a)) : [];
  s.next = act === 2 ? SCALE.huge.first : 2.2;
  setMode(b, 'idle');
}

/** Act 4: your foot's on it. */
export function treadScale(b: Boss, feet: Vec3): boolean {
  const s = b.scale!;
  if (s.act !== 4 || b.mode !== 'hunt' || s.trod) return false;
  if (Math.hypot(feet.x - b.pos.x, feet.z - b.pos.z) > SCALE.speck.tread || feet.y > s.floorY + 0.8) return false;
  s.trod = true;
  return true;
}

const clampIn = (s: ScaleState, p: Vec3, pad: number) => {
  p.x = Math.max(s.min.x + pad, Math.min(s.max.x - pad, p.x));
  p.z = Math.max(s.min.z + pad, Math.min(s.max.z - pad, p.z));
};

/**
 * Come down on it while it's small (the walker's dive, or the heavier stomp after one): it's knocked away from
 * `from`, any dash it was on is over, and it waits a while before the next. True if it was knocked back.
 */
export function puntScale(b: Boss, from: Vec3): boolean {
  const s = b.scale!;
  if (s.size > 1.5 || !(b.mode === 'dazed' || b.mode === 'dash')) return false;
  let dx = b.pos.x - from.x, dz = b.pos.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.1) [dx, dz] = [-Math.sin(b.yaw), -Math.cos(b.yaw)]; // (right on top of it: back the way it faces)
  const l = Math.hypot(dx, dz) || 1;
  s.punt = { x: dx / l, z: dz / l, t: SCALE.punt.time };
  s.dash = null;
  s.next = Math.max(s.next, SCALE.punt.stun);
  if (b.mode === 'dash') setMode(b, 'dazed');
  return true;
}

/** Act 3's moves, in turn. */
const GIANT_MOVES: Boss['mode'][] = ['drop', 'press', 'lunge', 'drop', 'sweep', 'press', 'slam'];

/** Act 2: it stands over the square, and sends its handles down one after another (the fewer, the faster). */
function stepHuge(b: Boss, dt: number, ctx: BossContext, out: ScaleOut): void {
  const s = b.scale!, H = SCALE.huge;
  b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  const vx = (ctx.feet.x - (s.near2?.x ?? ctx.feet.x)) / dt, vz = (ctx.feet.z - (s.near2?.z ?? ctx.feet.z)) / dt;
  s.near2 = { ...ctx.feet };
  const pad = HAMMER.half + 0.5;
  const you = {
    x: Math.max(s.min.x + pad, Math.min(s.max.x - pad, ctx.feet.x + vx * HAMMER.lead)),
    y: s.floorY,
    z: Math.max(s.min.z + pad, Math.min(s.max.z - pad, ctx.feet.z + vz * HAMMER.lead)),
  };
  s.next -= dt;
  if (s.next <= 0) {
    const free = s.hammers.filter((h) => h.phase === 'up');
    if (free.length) {
      const h = free[s.attacks++ % free.length];
      aimHammer(h);
      out.cue = { what: 'aim', at: { ...you }, axis: h.axis };
      s.next = H.every[Math.min(2, 3 - s.hammers.length)] + HAMMER.aim;
    }
  }
  for (const h of s.hammers) if (stepHammer(h, dt, you, H.stuck) === 'land') {
    out.hammer = h;
    // (its ring's a moment coming: a beat to get your feet off the ground)
    s.rings.push({ centre: { ...h.at }, r: H.ring.from - H.ring.wait * H.ring.speed, from: H.ring.from, hit: false });
  }
}

export function stepScale(b: Boss, dt: number, ctx: BossContext): ScaleOut {
  const s = b.scale!;
  const out: ScaleOut = { shots: [], slam: null, shrink: false, grow: false, dashed: false, broke: null, shift: null, cue: null, hit: null, hammer: null };
  // Knocked back: sliding away, slowing
  if (s.punt) {
    const P = SCALE.punt, k = s.punt.t / P.time;
    b.pos.x += s.punt.x * P.speed * k * dt;
    b.pos.z += s.punt.z * P.speed * k * dt;
    clampIn(s, b.pos, 1.5);
    s.punt.t -= dt;
    if (s.punt.t <= 0) s.punt = null;
  }
  // Act 3, and there's nothing left of it to hit: it can't hold on to its size
  if (s.act === 3 && b.hp <= 1 && b.mode !== 'transform') { s.rings = []; setMode(b, 'transform'); }
  // Its rings roll on whatever it's doing
  const far = s.act === 2 ? SCALE.huge.ring.max : SCALE.slam.ringMax;
  for (const w of s.rings) w.r += (s.act === 2 ? SCALE.huge.ring.speed : SCALE.slam.ringSpeed) * dt;
  s.rings = s.rings.filter((w) => w.r < far);
  const face = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const toward = (speed: number) => {
    const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
    if (d > SCALE.keep) {
      b.pos.x += (dx / d) * speed * dt;
      b.pos.z += (dz / d) * speed * dt;
    }
    clampIn(s, b.pos, s.size * SCALE.core + 1);
  };
  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro': {
      // It grows itself up out of nothing, then it's on you
      const k = Math.min(1, b.t / SCALE.introTime);
      s.size = 0.15 + (SCALE.big - 0.15) * k * k * (3 - 2 * k);
      b.introFill = k;
      face();
      if (b.t >= SCALE.introTime) {
        s.size = SCALE.big;
        s.cinematic = false;
        s.next = 1.2;
        setMode(b, s.resume > 1 ? 'transform' : 'idle'); // (you got further than this last time)
      }
      break;
    }
    case 'idle': {
      if (s.act === 2) { stepHuge(b, dt, ctx, out); break; }
      face();
      toward(SCALE.drift);
      s.next -= dt;
      if (s.next <= 0) {
        const n = s.attacks++;
        if (s.act === 3) setMode(b, GIANT_MOVES[n % GIANT_MOVES.length]);
        else {
          // An attack to each handle it still has, and its cubes after them
          const have: Boss['mode'][] = [];
          if (s.handles.y > 0) have.push('slam');
          if (s.handles.x > 0) have.push('sweep');
          if (s.handles.z > 0) have.push('lunge');
          have.push('volley');
          setMode(b, have[n % have.length]);
        }
        s.caught = false;
        const now = b.mode as Boss['mode'];
        if (now === 'sweep') out.cue = { what: 'sweep', at: scaleCentre(b) };
        if (now === 'lunge') out.cue = { what: 'lance', at: scaleCentre(b) };
        if (now === 'drop') out.cue = { what: 'tall', at: scaleCentre(b) };
        if (now === 'press') out.cue = { what: 'wide', at: scaleCentre(b) };
      }
      break;
    }
    case 'sweep': {
      // Down to its chin, the red arm out behind it, then right round, once
      const W = SCALE.sweep;
      if (b.t < W.wind) {
        const k = b.t / W.wind;
        s.low = Math.min(1, k * 1.6);
        s.reach = Math.max(0, (k - 0.4) / 0.6);
        s.spun = 0;
        // (its right arm away from you: half a turn's warning)
        b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z)) - Math.PI / 2;
        break;
      }
      if (s.spun === 0) out.cue = { what: 'swing', at: scaleCentre(b) };
      const all = Math.PI * 2 * (s.act === 3 ? 2 : 1);
      if (s.spun < all) {
        const step = W.speed * dt;
        s.spun += step;
        b.yaw += step;
        // Its red arm points (cos yaw, -sin yaw): how far off that line are you?
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
        const along = dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw), off = Math.abs(dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw));
        if (s.spun > Math.PI * 1.7 && s.act === 3) s.caught = s.spun < Math.PI * 1.75 ? false : s.caught; // (twice round: twice over)
        if (!s.caught && along > W.from && along < W.reach && off < W.wide + step * along * 0.5 && ctx.feet.y < s.floorY + W.low) {
          s.caught = true;
          out.hit = { damage: W.damage, from: { ...b.pos } };
        }
        s.wind = 0;
        break;
      }
      s.wind += dt / W.back;
      s.reach = Math.max(0, 1 - s.wind);
      s.low = s.reach;
      s.stuck = s.act === 3;
      if (s.wind >= (s.act === 3 ? 4 : 1)) {
        s.wind = s.reach = s.low = 0;
        s.stuck = false;
        s.next = s.act === 3 ? SCALE.giant.every : SCALE.every;
        setMode(b, 'idle');
      }
      break;
    }
    case 'lunge': {
      // The blue arm: a line to where you are, then a moment to get off it, then it's down it, and stuck
      const L = SCALE.lance, t = b.t, hold = L.aim + L.lock, c = scaleCentre(b);
      if (t < L.aim || !s.lance) {
        face();
        const dx = ctx.feet.x - c.x, dz = ctx.feet.z - c.z, d = Math.hypot(dx, dz) || 1;
        s.lance = { to: { x: ctx.feet.x + (dx / d) * L.past, y: s.floorY + 1.3, z: ctx.feet.z + (dz / d) * L.past }, k: 0, locked: false };
      } else if (t < hold) {
        s.lance.locked = true;
        s.wind = (t - L.aim) / L.lock;
      } else if (t < hold + L.out) {
        if (s.lance.k === 0) out.cue = { what: 'thrust', at: { ...s.lance.to } };
        s.wind = 0;
        s.lance.k = Math.max(0.01, (t - hold) / L.out);
      } else if (t < hold + L.out + L.stuck) {
        s.lance.k = 1;
        s.stuck = s.act === 3;
      } else {
        s.stuck = false;
        s.lance.k = 1 - (t - hold - L.out - L.stuck) / L.back;
        if (s.lance.k <= 0) {
          s.lance = null;
          s.next = s.act === 3 ? SCALE.giant.every : SCALE.every;
          setMode(b, 'idle');
          break;
        }
      }
      // On its way out, anything on the line
      const l = s.lance!;
      if (!s.caught && t >= hold && t < hold + L.out + 0.08) {
        const dx = l.to.x - c.x, dz = l.to.z - c.z, d = Math.hypot(dx, dz) || 1;
        const px = ctx.feet.x - c.x, pz = ctx.feet.z - c.z;
        const along = (px * dx + pz * dz) / d, off = Math.abs(px * dz - pz * dx) / d;
        if (along > 0 && along < d * l.k + 1 && off < L.wide && ctx.feet.y < s.floorY + 4) {
          s.caught = true;
          out.hit = { damage: L.damage, from: { x: ctx.feet.x - dx / d, y: ctx.feet.y, z: ctx.feet.z - dz / d } };
        }
      }
      break;
    }
    case 'drop': {
      // Act 3: tall as a tower, a lean toward you, and down
      const T = SCALE.giant.topple, t = b.t, up = T.rise, lean = up + T.lean, land = lean + T.fall, done = land + T.down;
      if (t < up) {
        face();
        s.tall = t / up;
      } else if (t < lean) {
        s.tall = 1;
        if (!s.topple) {
          const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
          s.topple = { x: dx / d, z: dz / d };
          out.cue = { what: 'fall', at: scaleCentre(b) };
        }
        s.over = 0.06 * ((t - up) / T.lean);
      } else if (t < land) s.over = 0.06 + 0.94 * ((t - lean) / T.fall) ** 2;
      else if (t < done) {
        const w = s.topple!;
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, along = dx * w.x + dz * w.z, off = Math.abs(dx * w.z - dz * w.x);
        if (s.over < 1) {
          s.over = 1;
          out.cue = { what: 'fallen', at: { x: b.pos.x + w.x * T.length * 0.5, y: s.floorY, z: b.pos.z + w.z * T.length * 0.5 } };
          if (along > -2 && along < T.length + 1 && off < T.half + 0.8 && ctx.feet.y < s.floorY + 6) {
            // (out from under it, to the side you were nearer)
            const side = dx * w.z - dz * w.x >= 0 ? 1 : -1;
            out.hit = { damage: T.damage, from: { x: ctx.feet.x - w.z * side, y: ctx.feet.y, z: ctx.feet.z + w.x * side } };
          }
        }
        s.stuck = true;
        const k = Math.max(3, Math.min(T.length - 3, along));
        s.near = { x: b.pos.x + w.x * k, y: s.floorY + 2.6, z: b.pos.z + w.z * k };
      } else {
        s.stuck = false;
        s.near = null;
        const k = Math.max(0, 1 - (t - done) / T.back);
        s.over = k;
        s.tall = k;
        if (k <= 0) {
          s.topple = null;
          s.next = SCALE.giant.every;
          setMode(b, 'idle');
        }
      }
      break;
    }
    case 'press': {
      // Act 3: back to the edge that's furthest from you, wide as a street, then all the way across
      const W = SCALE.giant.wall, t = b.t, cx = (s.min.x + s.max.x) / 2, cz = (s.min.z + s.max.z) / 2, half = (s.max.x - s.min.x) / 2 - 3;
      if (t < W.back) {
        if (t <= dt * 1.5) {
          const px = ctx.feet.x - cx, pz = ctx.feet.z - cz;
          s.way = Math.abs(px) > Math.abs(pz) ? { x: Math.sign(px) || 1, z: 0 } : { x: 0, z: Math.sign(pz) || 1 };
        }
        const k = 1 - Math.exp(-9 * dt);
        b.pos.x += (cx - s.way.x * half - b.pos.x) * k;
        b.pos.z += (cz - s.way.z * half - b.pos.z) * k;
        b.yaw = Math.atan2(-s.way.x, -s.way.z);
        break;
      }
      if (t < W.back + W.wind) {
        b.pos.x = s.way.x ? cx - s.way.x * half : cx;
        b.pos.z = s.way.z ? cz - s.way.z * half : cz;
        s.wide = (t - W.back) / W.wind;
        if (s.wide > 0.92 && !s.dash) { s.dash = { x: s.way.x, z: s.way.z, t: 0 }; out.cue = { what: 'charge', at: scaleCentre(b) }; }
        break;
      }
      const along = (b.pos.x - cx) * s.way.x + (b.pos.z - cz) * s.way.z;
      if (s.dash) {
        s.wide = 1;
        b.pos.x += s.way.x * W.speed * dt;
        b.pos.z += s.way.z * W.speed * dt;
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
        const ahead = dx * s.way.x + dz * s.way.z, off = Math.abs(dx * s.way.z - dz * s.way.x);
        if (!s.caught && Math.abs(ahead) < W.thick && off < W.half + 0.6 && ctx.feet.y < s.floorY + W.high - 0.3) {
          s.caught = true;
          out.hit = { damage: W.damage, from: { x: ctx.feet.x - s.way.x, y: ctx.feet.y, z: ctx.feet.z - s.way.z } };
        }
        if (along >= half) {
          s.dash = null;
          s.wind = 0;
          s.stuck = true;
          out.cue = { what: 'crash', at: scaleCentre(b) };
        }
        break;
      }
      s.wind += dt;
      s.wide = Math.max(0, 1 - Math.max(0, s.wind - W.stuck + 0.4) / 0.4);
      if (s.wind >= W.stuck) {
        s.wind = s.wide = 0;
        s.stuck = false;
        s.next = SCALE.giant.every;
        setMode(b, 'idle');
      }
      break;
    }
    case 'transform': {
      // It's about to change your size (a moment to say so), or its own's gone for good
      s.lift = Math.min(0.4, b.t * 0.6);
      face();
      if (s.act === 3) {
        // Nothing left to hold on with: down, and down, and down
        const k = Math.min(1, b.t / 1.3);
        s.lift = s.tall = s.wide = s.over = s.low = s.reach = 0;
        s.near = s.topple = s.lance = s.dash = null;
        s.stuck = false;
        s.size = SCALE.big * Math.pow(SCALE.speck.size / SCALE.big, k);
        if (k >= 1) {
          s.act = 4;
          s.small = 0;
          for (const a of AXES) s.handles[a] = 0;
          out.cue = { what: 'speck', at: { ...b.pos } };
          setMode(b, 'hunt');
        }
      } else if (b.t > 0.9 && b.t - dt <= 0.9) out.shift = s.act === 2 || s.resume === 3 ? 'giant' : 'small';
      break;
    }
    case 'hunt': {
      // Act 4: a mouse with an eye, going as fast as it can, till it's puffed
      const K = SCALE.speck;
      s.small += dt;
      const v = s.small > K.puff ? K.puffed : K.speed;
      let dx = b.pos.x - ctx.feet.x, dz = b.pos.z - ctx.feet.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d;
      dz /= d;
      // Away from you, weaving; along the edge when it gets to one; and in from it
      const cx = (s.min.x + s.max.x) / 2, cz = (s.min.z + s.max.z) / 2, half = (s.max.x - s.min.x) / 2;
      const ox = (b.pos.x - cx) / half, oz = (b.pos.z - cz) / half, edge = Math.max(0, Math.hypot(ox, oz) - 0.55) * 4;
      const weave = Math.sin(s.small * 5) * 0.7;
      let vx = dx - dz * weave - ox * edge, vz = dz + dx * weave - oz * edge;
      const l = Math.hypot(vx, vz) || 1;
      vx /= l;
      vz /= l;
      b.pos.x += vx * v * dt;
      b.pos.z += vz * v * dt;
      b.yaw = Math.atan2(-vx, -vz);
      s.lift = Math.abs(Math.sin(s.small * 14)) * 0.5;
      clampIn(s, b.pos, 2);
      break;
    }
    case 'slam': {
      // Up it goes, then down, hard: a ring rolls out from where it lands
      const { rise, fall } = SCALE.slam;
      if (b.t < rise) s.lift = b.t / rise;
      else s.lift = Math.max(0, 1 - (b.t - rise) / fall);
      if (b.t >= rise + fall && s.lift === 0 && !out.slam) {
        const at = { x: b.pos.x, y: s.floorY, z: b.pos.z };
        s.rings.push({ centre: at, r: SCALE.core * s.size, hit: false });
        if (s.act === 3 || handlesLeft(b) < 3) s.rings.push({ centre: at, r: SCALE.core * s.size - 9, hit: false }); // (and another after it)
        out.slam = at;
        s.next = s.act === 3 ? SCALE.giant.every : SCALE.every;
        setMode(b, 'idle');
      }
      break;
    }
    case 'volley': {
      // Winds back, then lobs its cubes at you, fanned (they grow as they fly: the renderer)
      face();
      s.wind = Math.min(1, b.t / SCALE.volley.wind);
      if (b.t >= SCALE.volley.wind) {
        const from = handlePos(b, 'z');
        const dx = ctx.chest.x - from.x, dy = ctx.chest.y - from.y, dz = ctx.chest.z - from.z;
        const flat = Math.hypot(dx, dz) || 1;
        const base = Math.atan2(dx, dz), pitch = Math.atan2(dy, flat);
        const n = SCALE.volley.count, v = SCALE.volley.speed;
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * SCALE.volley.spread;
          // Lobbed: up enough to come down on you (it falls), bursting where it lands
          const tFlight = flat / (v * Math.cos(pitch) || 1);
          out.shots.push({
            pos: { ...from },
            vel: { x: Math.sin(a) * Math.cos(pitch) * v, y: Math.sin(pitch) * v + 0.5 * SCALE.volley.gravity * tFlight, z: Math.cos(a) * Math.cos(pitch) * v },
            life: ENEMY_SHOT.life * 3,
            look: 'block',
            gravity: SCALE.volley.gravity,
            blast: SCALE.volley.blast,
            damage: SCALE.volley.damage,
          });
        }
        s.wind = 0;
        s.next = SCALE.every;
        setMode(b, 'idle');
      }
      break;
    }
    case 'sink': {
      // A handle's gone: it shrinks (down to a two-metre cube), and it's open
      if (b.t < dt * 1.5) out.shrink = true;
      const k = Math.min(1, b.t / SCALE.shrinkTime);
      const from = s.size;
      s.size = from + (1 - from) * Math.min(1, k * 2 + 0.05);
      if (b.t >= SCALE.shrinkTime) {
        s.size = 1;
        s.small = 0;
        s.next = 0.6;
        s.dash = null;
        setMode(b, 'dazed');
      }
      break;
    }
    case 'dazed': {
      // Small: it pauses, then dashes at you; a while of that, then it grows back (if it can)
      face();
      s.small += dt;
      s.next -= dt;
      if (s.next <= 0) {
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
        s.dash = { x: dx / d, z: dz / d, t: SCALE.dash.time };
        out.dashed = true;
        setMode(b, 'dash');
        break;
      }
      // Hurt as much as it'll stand for at this size (or it's no handles left to hold it with): then YOU can be small
      const enough = b.hp <= scaleFloor(b) && s.small > 1.5;
      if (handlesLeft(b) === 0 && (enough || s.small >= SCALE.smallTime)) {
        b.hp = scaleFloor(b);
        setMode(b, 'transform');
        break;
      }
      if (enough || s.small >= SCALE.smallTime) {
        out.grow = true;
        setMode(b, 'reorient'); // growing back
      }
      break;
    }
    case 'dash': {
      const d = s.dash!;
      b.pos.x += d.x * SCALE.dash.speed * dt;
      b.pos.z += d.z * SCALE.dash.speed * dt;
      clampIn(s, b.pos, 1.5);
      d.t -= dt;
      s.small += dt;
      if (d.t <= 0) {
        s.dash = null;
        s.next = SCALE.dash.pause[handlesLeft(b) > 0 ? 0 : 1];
        setMode(b, 'dazed');
      }
      break;
    }
    case 'reorient': {
      // Growing back
      const k = Math.min(1, b.t / SCALE.growTime);
      s.size = 1 + (SCALE.big - 1) * k * k * (3 - 2 * k);
      clampIn(s, b.pos, s.size * SCALE.core + 1);
      if (b.t >= SCALE.growTime) {
        s.size = SCALE.big;
        s.small = 0;
        s.next = 1.4;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dying': {
      // It loses hold of its size: it flickers big and small, then pops
      s.size = s.act === 4 ? SCALE.speck.size * (1 + Math.abs(Math.sin(b.t * 14)) * (1 - b.t / SCALE.dyingTime) * 3) : 1 + Math.abs(Math.sin(b.t * 9)) * (1 - b.t / SCALE.dyingTime) * 2;
      if (b.t >= SCALE.dyingTime) setMode(b, 'dead');
      break;
    }
  }
  return out;
}
