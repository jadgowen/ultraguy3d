// The back of the world is wire (Mission 8, docs/story.md): points, the lines between them, and the faces they
// hold up. Here's how all of it behaves. Pure logic, drawn by src/render/web.ts.
//  - A CLOTH is a sheet of wire you walk on, that's never still: swells roll through it (stand on a crest and
//    jump, and you go a lot higher), and it humps up over whatever's under it.
//  - A STRIP is a run of points, each three of them the corners of a face. Light a point (shoot it) and every
//    face that has all three of its corners is there: solid, to stand on. Some only stay a while.
//  - A KNIT is a wall of loops with one loose thread. Ray Line the thread, and it all comes undone.
//  - What's UNDER the sheet (it's MESH, though nobody's said so) comes after you while you're on it, and comes up
//    where you stand. Shoot out the pins that hold the sheet up, and the whole of it goes down, and you with it.
// You stand on a cloth or a face the same way: the sim asks for the surface under your feet (webSurface), and puts
// a small plate there for you to stand on. They're one way: you come up through them, never down.
import type { Box, Vec3 } from './collision';

export interface Swell { height: number; length: number; speed: number; /** Which way it rolls (along z). */ dir: 1 | -1; /** Higher: narrower crests, longer flats between. */ sharp?: number }
export interface ClothSpec {
  id: string;
  x0: number;
  x1: number;
  /** z0 the far (north) edge, z1 the near one. */
  z0: number;
  z1: number;
  y: number;
  swells: Swell[];
  /** How far in from its near and far edges it takes to get going (it meets the decks flat). */
  hem: number;
  /** Held up by pins: with them all out it goes down this far. */
  drop?: number;
  /** Not there till this trigger's fired. */
  after?: string;
}
export interface StripSpec {
  id: string;
  points: Vec3[];
  /** How many of its points are lit to start with. */
  lit: number;
  /** Its faces come undone this long after they fill (the last few of it stay). */
  basted?: number;
  stays?: number;
  /** It fills itself in ahead of you, this far off (nothing to shoot, but for these points). */
  self?: number;
  shoot?: number[];
}
export interface KnitSpec { box: Box; thread: Vec3 }
export interface WebSpec {
  cloths: ClothSpec[];
  strips: StripSpec[];
  knits: KnitSpec[];
  /** Places it half remembers: only ever drawn, in wire, going up as you come. */
  sketch?: Box[];
  /** What's under a cloth: which, when it wakes, and the pins to shoot out (their heads). */
  hunter?: { cloth: string; trigger: string; pins: Vec3[]; start: { x: number; z: number } };
}

export const WEB = {
  /** How far off the surface your feet can be and still be stood on it: over (walking down a slope), and under it. */
  stick: 0.55,
  under: 1.3,
  /** Its rise, given to your jump (all of it, up to this). */
  lift: 7,
  point: 0.75,
  /** A face takes this long to fill; one that's coming undone shivers this long first. */
  fill: 0.25,
  shiver: 1.4,
  /** Undone, a basted strip's points are back to shoot after this. */
  again: 1.2,
  unravel: 1.1,
  /** Half a face's edge is a little bigger to your feet than it looks. */
  lip: 0.4,
  hunter: { speed: 5.2, circle: 9, near: 2.2, mark: 0.85, hold: 0.3, up: 0.7, down: 1.9, r: 2.3, height: 4.2, swell: 1.5, width: 3.1, damage: 4, throw: 11, rest: 1.2 },
  drop: 3.2,
  /** A pin's hood is open while you're this near. */
  hood: 15,
};

export type HunterMode = 'sleep' | 'stalk' | 'mark' | 'up' | 'down' | 'gone';
export interface Hunter { mode: HunterMode; t: number; x: number; z: number; hit: boolean; a: number }
export interface WebState {
  spec: WebSpec;
  t: number;
  /** Each strip's points: when it was lit (-1: not), and each face's: when it filled (-1: not there). */
  strips: { spec: StripSpec; lit: number[]; faces: number[] }[];
  knits: { spec: KnitSpec; pulled: number }[];
  pins: boolean[];
  hunter: Hunter | null;
  /** Since the sheet started down (-1: up). */
  dropped: number;
  /** The cloths that are there. */
  on: Set<string>;
  /** Where you are (a pin's hood opens as you come near). */
  feet: Vec3;
}

export type WebCue = 'lit' | 'filled' | 'undone' | 'pulled' | 'unravelled' | 'wake' | 'mark' | 'burst' | 'pin' | 'drop' | 'down';
export interface WebOut { cues: { what: WebCue; at: Vec3 }[]; hit: Vec3 | null; throw: number }

export function createWeb(spec: WebSpec): WebState {
  return {
    spec,
    t: 0,
    strips: spec.strips.map((s) => {
      const lit = s.points.map((_, i) => (i < s.lit ? 0 : -1));
      return { spec: s, lit, faces: s.points.slice(2).map((_, i) => (i + 2 < s.lit ? 0 : -1)) };
    }),
    knits: spec.knits.map((k) => ({ spec: k, pulled: -1 })),
    pins: (spec.hunter?.pins ?? []).map(() => false),
    hunter: spec.hunter ? { mode: 'sleep', t: 0, x: spec.hunter.start.x, z: spec.hunter.start.z, hit: false, a: 0 } : null,
    dropped: -1,
    on: new Set(spec.cloths.filter((c) => !c.after).map((c) => c.id)),
    feet: { x: 0, y: -1e4, z: 0 },
  };
}

const smooth = (k: number) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
/** How far down a dropped sheet is (0..1): a lurch, then it goes. */
export const dropK = (t: number) => (t < 0 ? 0 : Math.min(1, (t / WEB.drop) ** 2.4));

/** A swell's height, 0..1, at z. */
export function swellAt(s: Swell, z: number, t: number): number {
  const c = 0.5 + 0.5 * Math.cos(((z - s.dir * s.speed * t) / s.length) * Math.PI * 2);
  return c ** (s.sharp ?? 1);
}
/** How high a cloth is, there and then (its hump and its drop with it). */
export function clothHeight(w: WebState, c: ClothSpec, x: number, z: number): number {
  const hem = c.hem > 0 ? smooth((c.z1 - z) / c.hem) * smooth((z - c.z0) / c.hem) : 1;
  let h = 0;
  for (const s of c.swells) h += s.height * swellAt(s, z + Math.sin(x * 0.16) * 1.2, w.t);
  h = h * hem + Math.sin(x * 0.5 + w.t) * Math.sin(z * 0.45 - w.t * 0.8) * 0.12 * hem;
  const k = w.hunter;
  if (k && w.spec.hunter!.cloth === c.id && k.a > 0.01) {
    const H = WEB.hunter, d2 = ((x - k.x) ** 2 + (z - k.z) ** 2) / H.width ** 2;
    // Going about: a hump. About to come up: a dip first. Up: a spike of it
    if (k.mode === 'mark') h -= 0.9 * Math.min(1, k.t / 0.4) * Math.exp(-d2);
    else if (k.mode === 'up') h += H.height * Math.sin(Math.min(1, k.t / H.up) * Math.PI) * Math.exp(-d2 * 3.2);
    else h += H.swell * k.a * hem * Math.exp(-d2);
  }
  return c.y + h - (c.drop ?? 0) * (w.dropped >= 0 ? dropK(w.dropped) : 0);
}
export const inCloth = (c: ClothSpec, x: number, z: number) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1;

/** A face's height under (x, z), or null: off it. */
export function faceHeight(a: Vec3, b: Vec3, c: Vec3, x: number, z: number, lip = WEB.lip): number | null {
  const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (Math.abs(d) < 1e-6) return null;
  const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d, q = 1 - u - v;
  // (each of those runs 0..1 from an edge to the corner across: how far off the edge a lip is, in those)
  const size = Math.abs(d), e = (p: Vec3, r: Vec3) => (lip * Math.hypot(p.x - r.x, p.z - r.z)) / size;
  if (u < -e(b, c) || v < -e(a, c) || q < -e(a, b)) return null;
  return a.y * u + b.y * v + c.y * q;
}
/** Is a strip's face there to stand on? */
export const faceThere = (s: WebState['strips'][number], i: number) => s.faces[i] >= 0;
/** How long a basted face has left (Infinity: it stays). */
export function faceLeft(w: WebState, s: WebState['strips'][number], i: number): number {
  if (s.spec.basted === undefined || s.faces[i] < 0 || i >= s.faces.length - (s.spec.stays ?? 1) || i + 2 < s.spec.lit) return Infinity;
  return s.faces[i] + s.spec.basted - w.t;
}

export interface Surface { y: number; /** How fast it's rising there. */ vy: number; cloth: ClothSpec | null }
/** What's under your feet of it: the highest surface that isn't over you. */
export function webSurface(w: WebState, feet: Vec3): Surface | null {
  let best: Surface | null = null;
  const take = (y: number, cloth: ClothSpec | null) => {
    if (y <= feet.y + WEB.under && (!best || y > best.y)) best = { y, vy: 0, cloth };
  };
  for (const c of w.spec.cloths) if (w.on.has(c.id) && inCloth(c, feet.x, feet.z)) take(clothHeight(w, c, feet.x, feet.z), c);
  for (const s of w.strips) {
    const p = s.spec.points;
    for (let i = 0; i < s.faces.length; i++) {
      if (!faceThere(s, i)) continue;
      const y = faceHeight(p[i], p[i + 1], p[i + 2], feet.x, feet.z);
      if (y !== null && y <= feet.y + 0.7) take(y, null);
    }
  }
  return best;
}

/** The walls of it that are still there. */
export const webWalls = (w: WebState): Box[] => w.knits.filter((k) => k.pulled < 0 || k.pulled < WEB.unravel * 0.7).map((k) => k.spec.box);
/** The loose ends to Ray Line. */
export const looseThreads = (w: WebState) => w.knits.filter((k) => k.pulled < 0);

/** A pin's hood: open (you're near enough, and it's awake)? */
export const pinOpen = (w: WebState, i: number) => !w.pins[i] && w.hunter!.mode !== 'sleep' && Math.hypot(w.feet.x - w.spec.hunter!.pins[i].x, w.feet.z - w.spec.hunter!.pins[i].z) < WEB.hood;

/** The points there are to shoot: a strip's (not one that lights itself), the pins. */
export function webPoints(w: WebState): { key: unknown; pos: Vec3; radius: number; alive: boolean; hit: () => WebCue | null }[] {
  const out: ReturnType<typeof webPoints> = [];
  for (const s of w.strips) s.spec.points.forEach((pos, i) => {
    if (s.spec.self !== undefined && !s.spec.shoot?.includes(i)) return;
    out.push({ key: pos, pos, radius: WEB.point, alive: s.lit[i] < 0, hit: () => { if (s.lit[i] >= 0) return null; s.lit[i] = w.t; return 'lit'; } });
  });
  w.spec.hunter?.pins.forEach((pos, i) => out.push({ key: pos, pos, radius: 0.9, alive: pinOpen(w, i), hit: () => { w.pins[i] = true; return 'pin'; } }));
  return out;
}

export interface WebCtx { feet: Vec3; /** On a cloth (or not far over it): which. */ on: ClothSpec | null; fired: (id: string) => boolean; safe: boolean }

export function stepWeb(w: WebState, dt: number, c: WebCtx): WebOut {
  const out: WebOut = { cues: [], hit: null, throw: 0 };
  w.t += dt;
  w.feet = { ...c.feet };
  for (const k of w.spec.cloths) if (k.after && !w.on.has(k.id) && c.fired(k.after)) w.on.add(k.id);

  // Strips: points light by themselves as you come; a face with all its corners fills; a basted one comes undone
  for (const s of w.strips) {
    const p = s.spec.points;
    if (s.spec.self !== undefined) p.forEach((q, i) => {
      if (s.lit[i] < 0 && !s.spec.shoot?.includes(i) && (i === 0 || s.lit[i - 1] >= 0 || s.spec.shoot?.includes(i - 1)) && c.feet.z - q.z < s.spec.self! && c.feet.z - q.z > -4 && Math.abs(c.feet.y - q.y) < 14) s.lit[i] = w.t;
    });
    for (let i = 0; i < s.faces.length; i++) {
      const mid = { x: (p[i].x + p[i + 1].x + p[i + 2].x) / 3, y: (p[i].y + p[i + 1].y + p[i + 2].y) / 3, z: (p[i].z + p[i + 1].z + p[i + 2].z) / 3 };
      if (s.faces[i] < 0 && s.lit[i] >= 0 && s.lit[i + 1] >= 0 && s.lit[i + 2] >= 0) {
        s.faces[i] = w.t;
        out.cues.push({ what: 'filled', at: mid });
      } else if (faceLeft(w, s, i) <= 0) {
        s.faces[i] = -1;
        s.lit[i + 2] = -1;
        out.cues.push({ what: 'undone', at: mid });
      }
    }
  }
  for (const k of w.knits) if (k.pulled >= 0) {
    const was = k.pulled;
    k.pulled += dt;
    if (was < WEB.unravel && k.pulled >= WEB.unravel) out.cues.push({ what: 'unravelled', at: { ...k.spec.thread } });
  }

  // The sheet's pins all out: down it goes
  const h = w.hunter, H = WEB.hunter, spec = w.spec.hunter;
  if (w.dropped >= 0) {
    const was = w.dropped;
    w.dropped += dt;
    if (was < WEB.drop && w.dropped >= WEB.drop) out.cues.push({ what: 'down', at: { ...c.feet } });
  } else if (w.pins.length && w.pins.every(Boolean)) {
    // (once you're on it: up on a scrap, it waits for you)
    if (spec && c.on?.id === spec.cloth) {
      w.dropped = 0;
      out.cues.push({ what: 'drop', at: { ...c.feet } });
    }
  }
  if (!h || !spec) return out;
  h.t += dt;
  const to = (m: HunterMode) => { h.mode = m; h.t = 0; h.hit = false; };
  h.a += ((h.mode === 'sleep' || h.mode === 'gone' ? 0 : 1) - h.a) * Math.min(1, dt * 2);
  const cloth = w.spec.cloths.find((k) => k.id === spec.cloth)!;
  const here = c.on?.id === spec.cloth && !c.safe;
  const dx = c.feet.x - h.x, dz = c.feet.z - h.z, d = Math.hypot(dx, dz) || 1;
  if (w.dropped >= 0 && h.mode !== 'gone') to('gone');
  if (h.mode === 'sleep' && c.fired(spec.trigger)) {
    to('stalk');
    out.cues.push({ what: 'wake', at: { x: h.x, y: cloth.y, z: h.z } });
  } else if (h.mode === 'stalk') {
    // After you, while you're on it; up on a scrap, round and round
    let tx = c.feet.x, tz = c.feet.z;
    if (!here) {
      const a = Math.atan2(h.z - c.feet.z, h.x - c.feet.x) + 0.35;
      tx += Math.cos(a) * H.circle;
      tz += Math.sin(a) * H.circle;
    }
    const ex = tx - h.x, ez = tz - h.z, e = Math.hypot(ex, ez) || 1, v = Math.min(e, H.speed * dt);
    h.x = Math.min(cloth.x1 - 1.5, Math.max(cloth.x0 + 1.5, h.x + (ex / e) * v));
    h.z = Math.min(cloth.z1 - 2, Math.max(cloth.z0 + 2, h.z + (ez / e) * v));
    if (here && d < H.near && h.t > H.rest) {
      to('mark');
      out.cues.push({ what: 'mark', at: { x: h.x, y: c.feet.y, z: h.z } });
    }
  } else if (h.mode === 'mark') {
    // It gets right under you, then holds there: that's your moment
    if (h.t < H.mark - H.hold && here) {
      const v = Math.min(d, H.speed * 1.5 * dt);
      h.x += (dx / d) * v;
      h.z += (dz / d) * v;
    }
    if (h.t > H.mark) {
      to('up');
      out.cues.push({ what: 'burst', at: { x: h.x, y: clothHeight(w, cloth, h.x, h.z), z: h.z } });
    }
  } else if (h.mode === 'up') {
    if (!h.hit && h.t < 0.35 && here && d < H.r) {
      h.hit = true;
      out.hit = { x: h.x, y: c.feet.y, z: h.z };
      out.throw = H.throw;
    }
    if (h.t > H.up) to('down');
  } else if (h.mode === 'down' && h.t > H.down) to('stalk');
  return out;
}
