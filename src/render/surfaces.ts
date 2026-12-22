// What the world's made of. Every surface in the game (paving, planks, marble, rust, coral...) is worked out here, as a
// height map: grooves, grain, chips, pits, rivets. From its height come its bumps (a normal map) and the dirt in its low
// places; and alongside, its colour, how shiny each bit of it is, and how much of it's bare metal. So the light catches the
// edge of a slab, a puddle of polish shows on worn marble, and a rusted plate is dull where it's rusted.
// Two metres square each, and they wrap. So you don't see them repeat, the shader stains the whole world with slow, big
// patches of its own (`weather`), which have nothing to do with the tiles.
// They're made once each and kept (as numbers: a stage's textures are thrown away with it, these aren't).
import * as THREE from 'three';

export type Surface =
  | 'sand' | 'rock' | 'coral' | 'rust' | 'asphalt' | 'paving' | 'marble' | 'gravel' | 'boxcar' | 'girder' | 'planks' | 'mud' | 'bark' | 'reeds'
  | 'cobbles' | 'carpet' | 'fabric' | 'wood' | 'rack' | 'leaves' | 'concrete' | 'lab' | 'plate' | 'hazard'
  // (What a block with no look of its own gets, by its kind: src/render/world.ts materials)
  | 'tile' | 'blockwork' | 'panel' | 'stripes'
  // (What machines are plated with: `armourMaps`)
  | 'armour';

/** Pixels across one. */
const N = 512;
/** Metres across one. */
const SPAN = 2;
const PX = N / SPAN;

// --- Noise (all of it wraps) ---

/** A small seeded random, so a surface is the same every time. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fields = new Map<string, Float32Array>();
/** Cloudy noise, 0..1 about 0.5: `px` by `py` lumps across at its coarsest, then finer and fainter. */
function cloud(px: number, py = px, octaves = 4, seed = 1): Float32Array {
  const key = `${px}/${py}/${octaves}/${seed}`;
  let f = fields.get(key);
  if (f) return f;
  f = new Float32Array(N * N);
  let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++) {
    const w = Math.min(N, px << o), h = Math.min(N, py << o), r = rng(seed * 977 + o * 131 + px * 7 + py), grid = Float32Array.from({ length: w * h }, r);
    const xi = new Int32Array(N), xj = new Int32Array(N), xt = new Float32Array(N);
    for (let x = 0; x < N; x++) {
      const q = (x * w) / N, i = Math.floor(q), t = q - i;
      xi[x] = i; xj[x] = (i + 1) % w; xt[x] = t * t * (3 - 2 * t);
    }
    for (let y = 0; y < N; y++) {
      const q = (y * h) / N, i = Math.floor(q), t0 = q - i, t = t0 * t0 * (3 - 2 * t0), a = i * w, b = ((i + 1) % h) * w;
      for (let x = 0; x < N; x++) {
        const p = grid[a + xi[x]], s = grid[b + xi[x]], u = p + (grid[a + xj[x]] - p) * xt[x], v = s + (grid[b + xj[x]] - s) * xt[x];
        f[y * N + x] += (u + (v - u) * t) * amp;
      }
    }
    sum += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < f.length; i++) f[i] = f[i] / sum;
  fields.set(key, f);
  return f;
}

interface Cells { /** How far to the join with the next one (0 at it), in cells. */ edge: Float32Array; /** How far from its middle, in cells. */ mid: Float32Array; /** A number of its own, 0..1. */ id: Float32Array }
const cellSets = new Map<string, Cells>();
/** Stones, scales, pebbles: the square cut into `n` by `n` cells, each to its own middle. */
function cells(n: number, seed = 1, jitter = 0.9): Cells {
  const key = `${n}/${seed}/${jitter}`;
  let c = cellSets.get(key);
  if (c) return c;
  const r = rng(seed * 7919 + n), cx = new Float32Array(n * n), cy = new Float32Array(n * n), id = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { cx[i] = 0.5 + (r() - 0.5) * jitter; cy[i] = 0.5 + (r() - 0.5) * jitter; id[i] = r(); }
  c = { edge: new Float32Array(N * N), mid: new Float32Array(N * N), id: new Float32Array(N * N) };
  for (let y = 0; y < N; y++) {
    const v = (y * n) / N, j = Math.floor(v);
    for (let x = 0; x < N; x++) {
      const u = (x * n) / N, i = Math.floor(u);
      let a = 9, b = 9, who = 0;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
        const k = ((j + q + n) % n) * n + ((i + p + n) % n), dx = i + p + cx[k] - u, dy = j + q + cy[k] - v, d = dx * dx + dy * dy;
        if (d < a) { b = a; a = d; who = k; } else if (d < b) b = d;
      }
      const o = y * N + x, m = Math.sqrt(a);
      c.edge[o] = Math.sqrt(b) - m;
      c.mid[o] = m;
      c.id[o] = id[who];
    }
  }
  cellSets.set(key, c);
  return c;
}

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** 0 below `a`, 1 above `b`, smooth between. */
const ramp = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const wrap = (v: number, m: number) => ((v % m) + m) % m;
const hash = (a: number, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
/** How far to the nearest edge of the box of `w` by `h` that (u, v) is in; and which box it is. */
const box = { d: 0, i: 0, j: 0, x: 0, y: 0 };
function inBox(u: number, v: number, w: number, h: number, stagger = 0): typeof box {
  const j = Math.floor(v / h), s = u + (j & 1 ? stagger * w : 0), i = Math.floor(s / w);
  box.x = s - i * w;
  box.y = v - j * h;
  box.i = wrap(i, Math.round(SPAN / w));
  box.j = j;
  box.d = Math.min(box.x, w - box.x, box.y, h - box.y);
  return box;
}

/** A line, `w` pixels wide, wherever cloud `f` is just at `level`: a vein, a crack. 1 on it, 0 off it. */
function vein(f: Float32Array, o: number, level: number, w: number): number {
  const n = N * N, dx = f[(o + 2) % n] - f[(o - 2 + n) % n], dy = f[(o + 2 * N) % n] - f[(o - 2 * N + n) % n], g = Math.sqrt(dx * dx + dy * dy) / 4 + 0.0006;
  return 1 - ramp(0, w, Math.abs(f[o] - level) / g);
}

/** One pixel of a surface. */
interface Px {
  /** Height, in millimetres. */
  h: number;
  /** Lighter or darker than its colour: 0 is its colour, -1 black, 1 half as bright again. */
  k: number;
  /** How rough, 0..1. */
  r: number;
  /** How much of it's bare metal, 0..1. */
  m: number;
  /** Some other colour, and how much of it. */
  c: readonly [number, number, number] | null;
  a: number;
  /** Light of its own, 0..1 (a rack's lamps). */
  e: number;
}
type Paint = (p: Px, u: number, v: number, o: number) => void;

const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const RUST = rgb('#8a4420'), RUST2 = rgb('#b0602a'), STEEL = rgb('#a8adb4'), MOSS = rgb('#5e7a38'), MOSS2 = rgb('#86a048'), INK = rgb('#17171a'), LIME = rgb('#cfd2bc'), DRY = rgb('#9a8f6a');

// Bolts and scratches, for anything steel
/** A round-headed bolt at (x, y), `r` metres across: how high it stands here, in mm (0: not on it). */
const bolt = (u: number, v: number, x: number, y: number, r: number) => { const d = Math.hypot(u - x, v - y) / r; return d < 1 ? Math.sqrt(1 - d * d) * r * 420 : 0; };

/** Each surface: what it's like at (u, v) metres. Built when it's first wanted (its noise with it). */
const PAINT: Record<Surface, () => Paint> = {
  // A machine's plating: cut into panels of every size, some with their corners off, some with a hatch or a slot in them;
  // bolts in the corners; paint chipped at the seams and scratched by things going past. (`a` is how much paint's gone.)
  armour: () => {
    const r = rng(77), panels: { x: number; y: number; w: number; h: number; c: number; id: number; kind: number }[] = [];
    const split = (x: number, y: number, w: number, h: number, deep: number) => {
      const long = Math.max(w, h);
      if (deep > 1 && (long < 0.34 || (long < 0.7 && r() < 0.28))) { panels.push({ x, y, w, h, c: r() < 0.4 ? 0.03 + r() * 0.05 : 0, id: r(), kind: r() }); return; }
      const k = 0.3 + r() * 0.4;
      if (w > h) { split(x, y, w * k, h, deep + 1); split(x + w * k, y, w * (1 - k), h, deep + 1); } else { split(x, y, w, h * k, deep + 1); split(x, y + h * k, w, h * (1 - k), deep + 1); }
    };
    split(0, 0, SPAN, SPAN, 0);
    const which = new Int16Array(N * N);
    panels.forEach((q, i) => { for (let y = Math.floor(q.y * PX); y < (q.y + q.h) * PX && y < N; y++) for (let x = Math.floor(q.x * PX); x < (q.x + q.w) * PX && x < N; x++) which[y * N + x] = i; });
    const big = cloud(5, 5, 5, 71), fine = cloud(40, 40, 3, 72), hair = cloud(6, 150, 3, 73), chip = cloud(26, 26, 4, 74), streak = cloud(60, 5, 3, 75);
    return (p, u, v, o) => {
      const q = panels[which[o]], x = u - q.x, y = v - q.y, ex = Math.min(x, q.w - x), ey = Math.min(y, q.h - y);
      let d = Math.min(ex, ey);
      if (q.c) d = Math.min(d, (ex + ey - q.c) * 0.707);
      const groove = 1 - ramp(0.003, 0.0105, d);
      let h = -groove * 5 + (q.id - 0.5) * 2, dark = groove * 0.55;
      const mx = Math.abs(x - q.w / 2), my = Math.abs(y - q.h / 2);
      if (q.kind < 0.22 && q.w > 0.2 && q.h > 0.2) { // a hatch
        const e = Math.max(mx - q.w * 0.28, my - q.h * 0.28), l = 1 - ramp(0.002, 0.008, Math.abs(e));
        h -= l * 3; dark += l * 0.35;
      } else if (q.kind < 0.38 && mx < q.w * 0.3 && my < q.h * 0.3) { // slots
        const t = wrap(y, 0.034) / 0.034, l = ramp(0.3, 0.45, t) * (1 - ramp(0.8, 0.95, t)) * ramp(q.w * 0.3, q.w * 0.3 - 0.01, mx);
        h -= l * 6; dark += l * 0.6;
      } else if (q.kind > 0.6) { // bolted
        const b = bolt(Math.min(x, q.w - x), Math.min(y, q.h - y), 0.03, 0.03, 0.009);
        if (b) { h += b * 0.6; dark -= 0.12; }
      }
      const near = ramp(0.05, 0.006, d), flake = ramp(0.775, 0.8, chip[o] + near * 0.17), scratch = ramp(0.75, 0.8, hair[o] * 0.85 + big[o] * 0.15);
      const gone = clamp(Math.max(flake, scratch * 0.7) * (1 - groove));
      p.h = h + (fine[o] - 0.5) * 0.5 - gone * 0.7;
      p.k = -dark + (q.id - 0.5) * 0.12 + (big[o] - 0.5) * 0.3 - near * 0.22 * big[o] - ramp(0.55, 0.8, streak[o]) * 0.16;
      p.r = 0.44 + (fine[o] - 0.5) * 0.25 + (big[o] - 0.5) * 0.3 + groove * 0.3;
      p.m = 0; p.c = STEEL; p.a = gone; p.e = 0;
    };
  },
  // The world's plain floor: metre slabs, close set, worn smooth in the middle
  tile: () => {
    const big = cloud(3, 3, 5, 2), fine = cloud(48, 48, 3, 3), pit = cloud(96, 96, 2, 4), chip = cloud(20, 20, 3, 5);
    return (p, u, v, o) => {
      const b = inBox(u, v, 1, 1), t = hash(b.i, b.j, 3) - 0.5, d = b.d - Math.max(0, chip[o] - 0.6) * 0.07, up = ramp(0.004, 0.017, d);
      p.h = up * 7 + big[o] * 2.4 + fine[o] * 0.9 - ramp(0.72, 0.85, pit[o]) * 1.4;
      p.k = (up - 1) * 0.5 + t * 0.1 + (big[o] - 0.5) * 0.3 + (fine[o] - 0.5) * 0.14 + ramp(0.017, 0.02, d) * (1 - ramp(0.02, 0.034, d)) * 0.13 - ramp(0.72, 0.85, pit[o]) * 0.18;
      p.r = 0.9 - ramp(0.45, 0.7, big[o]) * 0.32 * ramp(0.05, 0.3, d);
    };
  },
  // The world's plain wall: big squared blocks, half a metre to a course, streaked by the rain
  blockwork: () => {
    const big = cloud(4, 4, 5, 12), fine = cloud(56, 56, 3, 13), run = cloud(40, 3, 3, 14), pit = cloud(70, 70, 2, 15), chip = cloud(24, 24, 3, 16);
    return (p, u, v, o) => {
      const b = inBox(u, v, 1, 0.5, 0.5), t = hash(b.i, b.j, 9) - 0.5, d = b.d - Math.max(0, chip[o] - 0.56) * 0.09, up = ramp(0.004, 0.02, d);
      const hole = ramp(0.7, 0.82, pit[o]);
      p.h = up * (9 + t * 4) + big[o] * 3.2 + fine[o] * 1.3 - hole * 2.4;
      p.k = (up - 1) * 0.42 + t * 0.15 + (big[o] - 0.5) * 0.26 + (fine[o] - 0.5) * 0.16 - ramp(0.55, 0.8, run[o]) * 0.17 - hole * 0.2;
      p.r = 0.93 - ramp(0.55, 0.8, run[o]) * 0.12;
    };
  },
  // The world's plain block: a pressed steel panel a metre square, a bolt at each corner, its edges rubbed bright
  panel: () => {
    const big = cloud(3, 3, 4, 22), brush = cloud(3, 200, 2, 23), wear = cloud(18, 18, 4, 24), scr = cloud(90, 5, 2, 25);
    return (p, u, v, o) => {
      const b = inBox(u, v, 1, 1), up = ramp(0.006, 0.02, b.d), tray = ramp(0.11, 0.135, b.d), x = Math.min(b.x, 1 - b.x), y = Math.min(b.y, 1 - b.y), s = bolt(x, y, 0.062, 0.062, 0.02);
      const rub = ramp(0.55, 0.72, wear[o] + (1 - ramp(0.02, 0.05, b.d)) * 0.16 + (tray > 0 && tray < 1 ? 0.14 : 0));
      p.h = up * 7 - tray * 5 + s + brush[o] * 0.35 + big[o] * 1.2;
      p.k = (up - 1) * 0.6 + (big[o] - 0.5) * 0.18 + (brush[o] - 0.5) * 0.08 - tray * 0.05 + (s ? 0.1 : 0) - ramp(0.74, 0.8, scr[o]) * 0.1;
      p.r = 0.52 + (wear[o] - 0.5) * 0.3 - rub * 0.12;
      p.m = 0.25 + rub * 0.45;
      if (rub > 0) { p.c = STEEL; p.a = rub * 0.5 * up; }
    };
  },
  // The edge of things to stand on: paint over steel, black stripes, worn off where feet go
  stripes: () => {
    const wear = cloud(9, 9, 5, 32), fine = cloud(70, 70, 2, 33), big = cloud(3, 3, 3, 34);
    return (p, u, v, o) => {
      const s = wrap(u + v, 0.5) / 0.5, black = ramp(0, 0.018, s) * (1 - ramp(0.5, 0.518, s)), b = inBox(u, v, 1, 1), up = ramp(0.004, 0.014, b.d);
      const off = ramp(0.6, 0.66, wear[o] + (1 - ramp(0.01, 0.06, b.d)) * 0.1);
      p.h = up * 5 + (1 - off) * 0.7 + fine[o] * 0.5;
      p.k = (up - 1) * 0.6 + (big[o] - 0.5) * 0.16 + (fine[o] - 0.5) * 0.08;
      p.r = 0.55 + off * 0.1 + (wear[o] - 0.5) * 0.25;
      p.m = off * 0.5;
      if (off > 0.5) { p.c = STEEL; p.a = 0.55; p.k -= 0.25; } else if (black > 0) { p.c = INK; p.a = black * 0.86; }
    };
  },
  sand: () => {
    const big = cloud(3, 3, 3, 41), warp = cloud(4, 4, 3, 42), grain = cloud(256, 256, 1, 43), peb = cells(22, 44);
    return (p, u, v, o) => {
      const w = Math.sin((v * 7 + u * 1 + (warp[o] - 0.5) * 3.4) * Math.PI * 2), rip = (w * 0.5 + 0.5) ** 1.6 * ramp(0.35, 0.6, big[o]), stone = peb.id[o] > 0.975 ? Math.max(0, 0.26 - peb.mid[o]) / 0.26 : 0;
      p.h = rip * 6 + big[o] * 9 + grain[o] * 1.1 + Math.sqrt(stone) * 9;
      p.k = (rip - 0.4) * 0.13 + (big[o] - 0.5) * 0.18 + (grain[o] - 0.5) * 0.24 + (stone ? 0.2 : 0);
      p.r = 0.96 - (stone ? 0.4 : 0);
    };
  },
  asphalt: () => {
    const agg = cells(80, 51), big = cloud(3, 3, 4, 52), fine = cloud(120, 120, 2, 53), crk = cloud(3, 3, 6, 54), wob = cloud(4, 4, 4, 55);
    return (p, _u, _v, o) => {
      const stone = ramp(0.0, 0.35, agg.edge[o]), pale = agg.id[o] > 0.86 ? 0.22 : 0, cut = vein(crk, o, 0.5, 2.4) * ramp(0.5, 0.6, wob[o]) * 0.8;
      p.h = stone * 1.9 + fine[o] * 1.2 + big[o] * 4 - cut * 5;
      p.k = (stone - 0.7) * 0.16 + pale * stone + (agg.id[o] - 0.5) * 0.14 + (big[o] - 0.5) * 0.34 - cut * 0.5;
      p.r = 0.95 - ramp(0.55, 0.75, big[o]) * 0.25;
    };
  },
  gravel: () => {
    const a = cells(26, 61), b = cells(44, 62), big = cloud(3, 3, 3, 63), fine = cloud(110, 110, 2, 64);
    return (p, _u, _v, o) => {
      const top = Math.sqrt(clamp(1 - a.mid[o] * a.mid[o] * 2.2)) * ramp(0, 0.16, a.edge[o]), low = ramp(0, 0.2, b.edge[o]) * 0.4, on = a.id[o] > 0.3, h = on ? Math.max(top, low) : low, id = on && top > low ? a.id[o] : b.id[o];
      p.h = h * 22 + fine[o] * 1.6;
      p.k = (h - 0.7) * 0.6 + (hash(id * 90) - 0.5) * 0.42 + (big[o] - 0.5) * 0.15 + (fine[o] - 0.5) * 0.12;
      p.r = 0.88;
      if (hash(id * 51) > 0.8) { p.c = RUST; p.a = 0.24; }
    };
  },
  boxcar: () => {
    const big = cloud(3, 3, 4, 71), run = cloud(30, 2, 4, 72), wear = cloud(12, 12, 4, 73), fine = cloud(90, 90, 2, 74);
    return (p, u, v, o) => {
      const x = wrap(u, 0.5) / 0.5, rib = ramp(0.06, 0.16, x) * (1 - ramp(0.42, 0.52, x)), seam = 1 - ramp(0.004, 0.014, Math.min(wrap(v, 1), 1 - wrap(v, 1)));
      const rust = ramp(0.58, 0.72, wear[o] * 0.55 + run[o] * 0.5 + seam * 0.1), s = bolt(wrap(u, 0.125), wrap(v, 1), 0.0625, 0.035, 0.012);
      p.h = rib * 26 - seam * 4 + s + fine[o] * (0.4 + rust * 1.5) + rust * 0.6;
      p.k = (big[o] - 0.5) * 0.22 + (fine[o] - 0.5) * 0.1 - seam * 0.4 - ramp(0.5, 0.75, run[o]) * 0.12;
      p.r = 0.52 + rust * 0.4 + (big[o] - 0.5) * 0.2;
      p.m = 0.12 * (1 - rust);
      if (Math.abs(wrap(v, 2) - 1.24) < 0.028 && wear[o] < 0.6) { p.c = LIME; p.a = 0.72; } // (a painted line along it)
      if (rust > 0) { p.c = fine[o] > 0.5 ? RUST2 : RUST; p.a = rust * 0.85; }
    };
  },
  girder: () => {
    const big = cloud(3, 3, 4, 81), wear = cloud(14, 14, 4, 82), fine = cloud(80, 80, 2, 83), run = cloud(36, 3, 3, 84);
    return (p, u, v, o) => {
      const y = wrap(v, 1), fl = 1 - ramp(0.15, 0.17, Math.min(y, 1 - y)), s = bolt(wrap(u, 0.25), Math.min(y, 1 - y), 0.125, 0.085, 0.019);
      const bare = ramp(0.62, 0.68, wear[o] + (s ? 0.05 : 0)), rust = ramp(0.6, 0.76, run[o] * 0.6 + wear[o] * 0.4);
      p.h = fl * 11 + s * 1.2 + (1 - bare) * 0.8 + fine[o] * 0.9;
      p.k = (big[o] - 0.5) * 0.24 + (fine[o] - 0.5) * 0.12 - (1 - ramp(0.17, 0.2, Math.min(y, 1 - y))) * (1 - fl) * 0.3;
      p.r = 0.6 + rust * 0.3 - bare * 0.1;
      p.m = bare * 0.55;
      if (bare > 0) { p.c = STEEL; p.a = bare * 0.6; p.k -= bare * 0.2; } else if (rust > 0) { p.c = RUST; p.a = rust * 0.6; }
    };
  },
  planks: () => {
    const grain = cloud(64, 4, 4, 91), warp = cloud(4, 2, 3, 92), big = cloud(4, 4, 3, 93), fine = cloud(180, 24, 2, 94);
    return (p, u, v, o) => {
      const i = Math.floor(u / 0.25), x = u - i * 0.25, id = hash(i, 5), end = wrap(v + id * 2, 2), d = Math.min(x, 0.25 - x, end, 2 - end), up = ramp(0.003, 0.012, d);
      // (A knot: the grain goes round it)
      const kx = 0.07 + hash(i, 6) * 0.11, ky = hash(i, 7) * 2, dy = wrap(v - ky + 1, 2) - 1, kd = Math.hypot((x - kx) * 2.2, dy), knot = Math.exp(-kd * kd * 260);
      const g = Math.sin((x * 34 + (warp[o] - 0.5) * 9 + knot * 6 + id * 7) * 4) * 0.5 + 0.5, split = ramp(0.8, 0.88, grain[o]), nail = Math.min(Math.hypot(x - 0.045, wrap(end - 0.05, 2)), Math.hypot(x - 0.205, wrap(end - 0.05, 2)));
      p.h = up * 9 + g * 1.5 + fine[o] * 0.9 - split * 3.5 - knot * 1.2 + (nail < 0.009 ? -1.5 : 0) + hash(i, 8) * 3;
      p.k = (up - 1) * 0.65 + (id - 0.5) * 0.24 + (g - 0.5) * 0.15 + (fine[o] - 0.5) * 0.16 + (big[o] - 0.5) * 0.16 - split * 0.3 - knot * 0.34;
      p.r = 0.9 - (nail < 0.009 ? 0.3 : 0);
      if (nail < 0.009) { p.c = INK; p.a = 0.6; }
    };
  },
  wood: () => {
    const warp = cloud(2, 3, 4, 101), fine = cloud(12, 220, 2, 102), big = cloud(3, 3, 3, 103);
    return (p, _u, v, o) => {
      const j = Math.floor(v / 0.5), y = v - j * 0.5, d = Math.min(y, 0.5 - y), up = ramp(0.002, 0.008, d), id = hash(j, 11), g = Math.sin((y * 9 + (warp[o] - 0.5) * 7 + id * 5) * 5.5) * 0.5 + 0.5;
      p.h = up * 3 + g * 0.35 + fine[o] * 0.35;
      p.k = (up - 1) * 0.55 + (id - 0.5) * 0.14 + (g - 0.5) * 0.26 + (fine[o] - 0.5) * 0.18 + (big[o] - 0.5) * 0.1;
      p.r = 0.34 + g * 0.08 + (big[o] - 0.5) * 0.3;
    };
  },
  mud: () => {
    const big = cloud(4, 4, 5, 111), lump = cloud(14, 14, 4, 112), fine = cloud(120, 120, 2, 113), tuft = cloud(30, 30, 3, 114);
    return (p, _u, _v, o) => {
      const wet = 1 - ramp(0.36, 0.44, big[o] * 0.75 + lump[o] * 0.25), moss = ramp(0.55, 0.63, tuft[o] * 0.5 + big[o] * 0.5) * (1 - wet);
      p.h = (1 - wet) * (big[o] * 12 + lump[o] * 12 + fine[o] * 2) + wet * 9.5 + moss * (3 + fine[o] * 5);
      p.k = (lump[o] - 0.5) * 0.44 + (fine[o] - 0.5) * 0.2 - wet * 0.36;
      p.r = 0.95 - wet * 0.83;
      if (moss > 0) { p.c = fine[o] > 0.54 ? MOSS2 : MOSS; p.a = moss * 0.72; }
    };
  },
  bark: () => {
    const ridge = cloud(18, 3, 4, 121), warp = cloud(5, 3, 3, 122), fine = cloud(140, 40, 2, 123), lich = cloud(9, 9, 5, 124);
    return (p, u, _v, o) => {
      const g = Math.abs(Math.sin((u * 7 + (warp[o] - 0.5) * 5 + ridge[o] * 1.6) * Math.PI)), up = ramp(0.06, 0.55, g), li = ramp(0.6, 0.66, lich[o]) * up;
      p.h = up * 16 + ridge[o] * 7 + fine[o] * 2 + li * 1.5;
      p.k = (up - 0.75) * 0.75 + (ridge[o] - 0.5) * 0.3 + (fine[o] - 0.5) * 0.24;
      p.r = 0.95;
      if (li > 0) { p.c = LIME; p.a = li * 0.4; }
    };
  },
  reeds: () => {
    const wob = cloud(3, 2, 3, 131), fine = cloud(160, 20, 2, 132);
    return (p, u, v, o) => {
      const q = (u + (wob[o] - 0.5) * 0.08) * 32, i = Math.floor(q), x = (q - i) * 2 - 1, id = hash(wrap(i, 64), 13), stalk = Math.sqrt(clamp(1 - x * x)), joint = 1 - ramp(0.006, 0.02, Math.abs(wrap(v + id * 2, 0.5) - 0.25));
      p.h = stalk * 24 + id * 14 + joint * 3 * stalk;
      p.k = (stalk - 0.75) * 0.95 + (id - 0.5) * 0.4 + (fine[o] - 0.5) * 0.2 - joint * 0.2;
      p.r = 0.72;
      if (id > 0.7) { p.c = DRY; p.a = 0.6; }
    };
  },
  cobbles: () => {
    const big = cloud(3, 3, 3, 141), fine = cloud(70, 70, 3, 142), wob = cloud(14, 14, 3, 143);
    return (p, u, v, o) => {
      const b = inBox(u, v, 0.25, 2 / 12, 0.5), id = hash(b.i, b.j, 15), e = b.d + (wob[o] - 0.5) * 0.03, dome = ramp(0.006, 0.05, e), joint = 1 - ramp(0.004, 0.014, e);
      p.h = dome * 15 + ramp(0.02, 0.09, e) * 4 + id * 4 + fine[o] * 2.2;
      p.k = (dome - 0.85) * 0.5 + (id - 0.5) * 0.3 + (fine[o] - 0.5) * 0.24 + (big[o] - 0.5) * 0.14 - joint * 0.25;
      p.r = 0.9 - dome * (0.24 + big[o] * 0.4);
      if (joint > 0.3 && big[o] > 0.52) { p.c = MOSS; p.a = 0.5; }
    };
  },
  carpet: () => {
    const pile = cloud(170, 170, 1, 151), pile2 = cloud(256, 90, 1, 152), pile3 = cloud(90, 256, 1, 153), big = cloud(3, 3, 4, 154);
    return (p, u, v, o) => {
      const b = inBox(u, v, 0.5, 0.5), turned = (b.i + b.j) & 1, loop = turned ? pile2[o] : pile3[o], join = 1 - ramp(0.002, 0.006, b.d), rows = Math.sin((turned ? u : v) * PX * 0.42) * 0.5 + 0.5;
      p.h = loop * 2.6 + pile[o] * 1.6 + rows * 1 - join * 2.5;
      p.k = (loop - 0.5) * 0.34 + (rows - 0.5) * 0.12 + (turned ? 0.03 : -0.03) + (big[o] - 0.5) * 0.18 - join * 0.24;
      p.r = 1;
    };
  },
  fabric: () => {
    const fleck = cloud(200, 200, 1, 161), big = cloud(4, 4, 3, 162);
    return (p, u, v, o) => {
      const y = wrap(v, 2), rail = y < 0.05 || y > 1.94, a = Math.sin(u * 157.08 * 2), b = Math.sin(v * 157.08 * 2), w = Math.max(a, b);
      if (rail) { p.c = STEEL; p.a = 1; p.h = 14; p.r = 0.38; p.m = 0.6; p.k = 0; return; }
      p.h = w * 0.7 + fleck[o] * 0.8;
      p.k = (a > b ? 0.04 : -0.04) + (fleck[o] - 0.5) * 0.3 + (big[o] - 0.5) * 0.08;
      p.r = 0.97;
    };
  },
  rack: () => {
    const big = cloud(4, 4, 3, 171);
    return (p, u, v, o) => {
      const y = wrap(v, 0.25), j = Math.floor(v / 0.25), x = wrap(u, 1), i = Math.floor(u), d = Math.min(y, 0.25 - y, x, 1 - x), up = ramp(0.004, 0.012, d);
      const inVent = x > 0.36 && x < 0.9 && y > 0.05 && y < 0.2, hole = inVent && Math.hypot(wrap(x, 0.025) - 0.0125, wrap(y + (Math.floor(x / 0.025) & 1 ? 0.0125 : 0), 0.025) - 0.0125) < 0.0085;
      p.h = up * 9 + (hole ? -5 : 0) + bolt(Math.min(x, 1 - x), Math.min(y, 0.25 - y), 0.03, 0.03, 0.009);
      p.k = (up - 1) * 0.7 + (hash(i, j, 17) - 0.5) * 0.4 + (big[o] - 0.5) * 0.2 + (hole ? -0.7 : 0);
      p.r = 0.42 + (big[o] - 0.5) * 0.3;
      p.m = 0.3;
      // Its lamps: two rows of six
      if (x > 0.08 && x < 0.32) {
        const lx = Math.floor((x - 0.08) / 0.04), ly = y < 0.125 ? 0 : 1, r = Math.hypot(wrap(x - 0.08, 0.04) - 0.02, y - (ly ? 0.165 : 0.085)), n = hash(lx + i * 7, j * 2 + ly, 19);
        if (r < 0.0085 && n > 0.2) { p.c = n < 0.74 ? LAMP[0] : n < 0.93 ? LAMP[1] : LAMP[2]; p.a = 1; p.e = 1; p.k = 0; p.m = 0; }
      }
    };
  },
  leaves: () => {
    const a = cells(24, 181), b = cells(36, 182), big = cloud(4, 4, 4, 183), fine = cloud(120, 120, 2, 184);
    return (p, _u, _v, o) => {
      const t = ramp(0, 0.5, a.edge[o]), l = ramp(0, 0.45, b.edge[o]) * 0.6, on = a.id[o] > 0.35 && t > l, h = on ? t : l, id = on ? a.id[o] : b.id[o];
      p.h = h * 24 + id * 14 + fine[o] * 2;
      p.k = (h - 0.55) * 0.8 + (hash(id * 77) - 0.5) * 0.5 + (big[o] - 0.5) * 0.4 + (fine[o] - 0.5) * 0.1;
      p.r = 0.66;
      if (hash(id * 31) > 0.72) { p.c = MOSS2; p.a = 0.45; }
    };
  },
  lab: () => {
    const big = cloud(3, 3, 4, 191), wear = cloud(16, 16, 4, 192), fine = cloud(140, 140, 1, 193), run = cloud(40, 3, 3, 194);
    return (p, u, v, o) => {
      const b = inBox(u, v, 1, 1), up = ramp(0.005, 0.016, b.d), id = hash(b.i, b.j, 21), x = Math.min(b.x, 1 - b.x), y = Math.min(b.y, 1 - b.y), s = bolt(x, y, 0.06, 0.06, 0.016);
      const vent = b.i === 1 && b.j === 0 && b.x > 0.25 && b.x < 0.75 && b.y > 0.3 && b.y < 0.62 ? (wrap(b.y, 0.05) < 0.024 ? 1 : 0.2) : 0;
      const rub = ramp(0.62, 0.7, wear[o] + (1 - ramp(0.012, 0.03, b.d)) * 0.13);
      p.h = up * 8 + s - (vent === 1 ? 12 : 0) + fine[o] * 0.35 + big[o] * 1.3;
      p.k = (up - 1) * 0.65 + (id - 0.5) * 0.1 + (big[o] - 0.5) * 0.18 - ramp(0.55, 0.8, run[o]) * 0.12 - (vent === 1 ? 0.6 : 0) + rub * 0.22;
      p.r = 0.5 + (wear[o] - 0.5) * 0.35;
      p.m = 0.3 + rub * 0.3;
    };
  },
  plate: () => {
    const big = cloud(3, 3, 4, 201), wear = cloud(12, 12, 4, 202), fine = cloud(140, 140, 1, 203);
    return (p, u, v, o) => {
      // Lozenges, leaning one way then the other
      const s = 0.0625, i = Math.floor(u / s), j = Math.floor(v / s), x = u - (i + 0.5) * s, y = v - (j + 0.5) * s, f = (i + j) & 1 ? 1 : -1, a = (x + y * f) * 0.7071, b = (x - y * f) * 0.7071;
      const loz = clamp(1.15 - Math.hypot(a / 0.026, b / 0.0085)), up = ramp(0, 0.45, loz), q = inBox(u, v, 2, 2), seam = 1 - ramp(0.004, 0.012, q.d), dirt = ramp(0.45, 0.65, wear[o]);
      p.h = up * 3.2 - seam * 5 + fine[o] * 0.3;
      p.k = up * 0.2 - 0.06 + (big[o] - 0.5) * 0.24 - seam * 0.5 - dirt * (1 - up) * 0.24;
      p.r = 0.5 - up * 0.14 + dirt * (1 - up) * 0.3;
      p.m = 0.45 + up * 0.25 - dirt * (1 - up) * 0.3;
    };
  },
  hazard: () => {
    const wear = cloud(10, 10, 5, 211), fine = cloud(90, 90, 2, 212), big = cloud(3, 3, 3, 213);
    return (p, u, v, o) => {
      const s = wrap(u + v, 1), black = ramp(0, 0.012, s) * (1 - ramp(0.5, 0.512, s)), off = ramp(0.61, 0.66, wear[o]);
      p.h = (1 - off) * 0.9 + fine[o] * 0.9;
      p.k = (big[o] - 0.5) * 0.24 + (fine[o] - 0.5) * 0.14;
      p.r = 0.6 + off * 0.3;
      if (off > 0.5) { p.c = LIME; p.a = 0.6; p.k -= 0.45; } else if (black > 0) { p.c = INK; p.a = black * 0.92; }
    };
  },
  concrete: () => {
    const big = cloud(3, 3, 5, 221), pit = cloud(60, 60, 2, 222), fine = cloud(110, 110, 2, 223), run = cloud(30, 2, 4, 224), wob = cloud(3, 3, 5, 226);
    return (p, u, v, o) => {
      // Cast in boards a metre by two, a tie hole at each corner
      const b = inBox(u, v, 2, 1), seam = 1 - ramp(0.003, 0.01, b.d), x = Math.min(b.x, 2 - b.x), y = Math.min(b.y, 1 - b.y), tie = Math.hypot(x - 0.25, y - 0.2), hole = ramp(0.77, 0.86, pit[o]);
      const crack = vein(wob, o, 0.5, 2.2) * ramp(0.54, 0.62, big[o]);
      p.h = -seam * 4 + big[o] * 3 + fine[o] * 0.9 - hole * 3 - crack * 6 - (tie < 0.022 ? 10 : 0);
      p.k = (big[o] - 0.5) * 0.36 + (fine[o] - 0.5) * 0.12 - hole * 0.13 - crack * 0.4 - seam * 0.24 - ramp(0.52, 0.8, run[o]) * 0.2 - (tie < 0.022 ? 0.5 : tie < 0.03 ? 0.12 : 0);
      p.r = 0.92 - ramp(0.55, 0.75, big[o]) * 0.14;
    };
  },
  paving: () => {
    const big = cloud(3, 3, 4, 231), fine = cloud(80, 80, 3, 232), chip = cloud(26, 26, 3, 233), pit = cloud(100, 100, 2, 234);
    return (p, u, v, o) => {
      const b = inBox(u, v, 0.5, 0.5), id = hash(b.i, b.j, 23), d = b.d - Math.max(0, chip[o] - 0.6) * 0.07, up = ramp(0.004, 0.013, d);
      // (One in eight is cracked across)
      const crack = id > 0.87 ? 1 - ramp(0.001, 0.005, Math.abs(b.x - b.y * 0.8 - 0.06 + (chip[o] - 0.5) * 0.12)) : 0, hole = ramp(0.72, 0.8, pit[o]);
      p.h = up * 7 + id * 2.2 + fine[o] * 1.1 - crack * 5 - hole * 1.2 + big[o] * 2;
      p.k = (up - 1) * 0.55 + (id - 0.5) * 0.16 + (fine[o] - 0.5) * 0.14 + (big[o] - 0.5) * 0.26 - crack * 0.45 - hole * 0.14;
      p.r = 0.9 - ramp(0.5, 0.75, big[o]) * 0.22;
      if (up < 0.3 && big[o] > 0.56) { p.c = MOSS; p.a = 0.45; }
    };
  },
  marble: () => {
    const a = cloud(3, 3, 4, 241), b = cloud(4, 4, 5, 242), fine = cloud(12, 12, 4, 243), scuff = cloud(6, 6, 5, 244);
    return (p, u, v, o) => {
      const q = inBox(u, v, 1, 1), id = hash(q.i, q.j, 25), up = ramp(0.0015, 0.005, q.d);
      // Veins: where the cloud's just at the middle (each slab cut from its own bit of it)
      const w = (o + Math.floor(id * 9) * 53 * N) % (N * N), v1 = vein(a, w, 0.5, 5) * ramp(0.36, 0.6, fine[o]), v2 = vein(b, w, 0.46, 2.4) * ramp(0.45, 0.6, scuff[w]);
      p.h = up * 2;
      p.k = (up - 1) * 0.5 - v1 * 0.3 - v2 * 0.22 + (a[w] - 0.5) * 0.2 + (id - 0.5) * 0.05;
      p.r = 0.2 + ramp(0.45, 0.7, scuff[o]) * 0.22 + (1 - up) * 0.6;
    };
  },
  coral: () => {
    const c1 = cells(20, 251), c2 = cells(40, 252), big = cloud(4, 4, 4, 253), fine = cloud(90, 90, 2, 254);
    return (p, _u, _v, o) => {
      // Polyps: a cup with a lip, all sizes
      const m = c1.mid[o] / 0.42, on = c1.id[o] > 0.35, cup = on ? ramp(0.35, 0.7, m) * (1 - ramp(0.75, 1.15, m)) : 0, pit = on ? 1 - ramp(0.2, 0.6, m) : 0, s = 1 - ramp(0.1, 0.3, c2.mid[o]);
      p.h = big[o] * 22 + cup * 9 - pit * 9 - s * 3 + fine[o] * 2;
      p.k = (big[o] - 0.5) * 0.5 + cup * 0.26 - pit * 0.42 - s * 0.16 + (fine[o] - 0.5) * 0.18;
      p.r = 0.86;
    };
  },
  rust: () => {
    const big = cloud(4, 4, 5, 261), fine = cloud(70, 70, 3, 262), run = cloud(26, 2, 4, 263), crust = cloud(14, 14, 5, 264);
    return (p, u, v, o) => {
      const b = inBox(u, v, 1, 1, 0.5), id = hash(b.i, b.j, 27), up = ramp(0.004, 0.012, b.d), s = bolt(wrap(b.x, 0.125), Math.min(b.y, 1 - b.y), 0.0625, 0.045, 0.015);
      const rust = ramp(0.42, 0.6, big[o] * 0.5 + run[o] * 0.3 + fine[o] * 0.2), scab = ramp(0.62, 0.68, crust[o]);
      p.h = up * 7 + s + rust * (1.5 + fine[o] * 3.5) + scab * (3 + fine[o] * 5) + id * 3;
      p.k = (up - 1) * 0.6 + (id - 0.5) * 0.18 + (fine[o] - 0.5) * 0.44 + (big[o] - 0.5) * 0.2;
      p.r = 0.6 + rust * 0.36;
      p.m = (1 - rust) * 0.35;
      if (scab > 0.4) { p.c = LIME; p.a = scab * 0.5; p.k *= 0.6; p.m = 0; } else if (rust > 0) { p.c = fine[o] > 0.52 ? RUST2 : RUST; p.a = rust * 0.75; }
    };
  },
  rock: () => {
    const c1 = cells(5, 271, 1), wob = cloud(10, 10, 5, 272), big = cloud(5, 5, 5, 273), fine = cloud(60, 60, 4, 274), strata = cloud(3, 26, 4, 275);
    return (p, _u, _v, o) => {
      const e = c1.edge[o] + (wob[o] - 0.5) * 0.3, up = ramp(0.0, 0.2, e), id = c1.id[o], moss = ramp(0.6, 0.68, big[o]) * (0.4 + fine[o]);
      p.h = up * 30 + id * 24 + strata[o] * 16 + fine[o] * 6 + big[o] * 12;
      p.k = (up - 0.85) * 0.6 + (id - 0.5) * 0.22 + (strata[o] - 0.5) * 0.44 + (fine[o] - 0.5) * 0.34;
      p.r = 0.93;
      if (moss > 0) { p.c = MOSS; p.a = moss * 0.5; }
    };
  },
};
const LAMP = [rgb('#3aff6a'), rgb('#ffb030'), rgb('#ff3a3a')];

// --- From numbers to textures ---

interface Made { colour: Uint8Array<ArrayBuffer>; normal: Uint8Array<ArrayBuffer>; /** Shade in its low places, how rough, how metal. */ orm: Uint8Array<ArrayBuffer>; glow: Uint8Array<ArrayBuffer> | null }
/** Its bumps and shine (the same whatever colour it is), and how each pixel's coloured. */
interface Shape { normal: Uint8Array<ArrayBuffer>; orm: Uint8Array<ArrayBuffer>; k: Float32Array; tint: Uint8Array; glows: boolean; glow: Uint8Array<ArrayBuffer> | null }
const shapes = new Map<Surface, Shape>();
const made = new Map<string, Made>();

function shapeOf(kind: Surface): Shape {
  let s = shapes.get(kind);
  if (s) return s;
  const paint = PAINT[kind](), n = N * N, h = new Float32Array(n), k = new Float32Array(n), tint = new Uint8Array(n * 4), orm = new Uint8Array(n * 4), normal = new Uint8Array(n * 4), glow = kind === 'rack' ? new Uint8Array(n * 4) : null;
  const p: Px = { h: 0, k: 0, r: 0.9, m: 0, c: null, a: 0, e: 0 };
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
    p.h = p.k = p.m = p.a = p.e = 0;
    p.r = 0.9;
    p.c = null;
    paint(p, x / PX, y / PX, o);
    h[o] = p.h;
    k[o] = p.k;
    const q = o * 4;
    if (p.c) { tint[q] = p.c[0]; tint[q + 1] = p.c[1]; tint[q + 2] = p.c[2]; tint[q + 3] = clamp(p.a) * 255; }
    orm[q + 1] = clamp(p.r, 0.06) * 255;
    orm[q + 2] = clamp(p.m) * 255;
    orm[q + 3] = 255;
    if (glow) { for (let i = 0; i < 3; i++) glow[q + i] = p.e && p.c ? p.c[i] : 0; glow[q + 3] = 255; }
  }
  // Its bumps, from the slope of it; and shade where it's lower than what's round it
  const m = N - 1, slope = (PX / 1000) * 0.5, R = 5;
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
    const l = h[y * N + ((x - 1) & m)], r = h[y * N + ((x + 1) & m)], d = h[((y - 1) & m) * N + x], u = h[((y + 1) & m) * N + x], q = o * 4;
    const dx = (l - r) * slope, dy = (d - u) * slope, s2 = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
    normal[q] = 127.5 + dx * s2;
    normal[q + 1] = 127.5 + dy * s2;
    normal[q + 2] = 127.5 + s2;
    normal[q + 3] = 255;
    const round = (h[y * N + ((x - R) & m)] + h[y * N + ((x + R) & m)] + h[((y - R) & m) * N + x] + h[((y + R) & m) * N + x]) / 4;
    orm[q] = clamp(1 - Math.max(0, round - h[o]) * 0.07, 0.3) * 255;
  }
  s = { normal, orm, k, tint, glows: !!glow, glow };
  shapes.set(kind, s);
  return s;
}

function make(kind: Surface, base: string): Made {
  const key = `${kind}|${base}`;
  let got = made.get(key);
  if (got) return got;
  const s = shapeOf(kind), c = new THREE.Color(base).getHex(), col = [(c >> 16) & 255, (c >> 8) & 255, c & 255], out = new Uint8Array(N * N * 4);
  for (let o = 0; o < N * N; o++) {
    const q = o * 4, a = s.tint[q + 3] / 255, k = 1 + s.k[o], ao = 0.55 + 0.45 * (s.orm[q] / 255), lum = s.glow && s.glow[q] + s.glow[q + 1] > 0 ? 1 : k * ao;
    for (let i = 0; i < 3; i++) { const v = (col[i] + (s.tint[q + i] - col[i]) * a) * lum; out[q + i] = v < 0 ? 0 : v > 255 ? 255 : v; }
    out[q + 3] = 255;
  }
  got = { colour: out, normal: s.normal, orm: s.orm, glow: s.glow };
  made.set(key, got);
  return got;
}

function texture(data: Uint8Array<ArrayBuffer>, colour: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / SPAN, 1 / SPAN); // (uvs are in metres)
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Just its colours, as a texture (a new one each time: yours to throw away). */
export function surfaceTexture(kind: Surface, base: string): THREE.Texture {
  return texture(make(kind, base).colour, true);
}

/** How strongly its bumps show. */
const BUMP: Partial<Record<Surface, number>> = { carpet: 0.6, fabric: 0.7, sand: 0.9, gravel: 0.9, leaves: 0.8, wood: 0.7, marble: 0.6 };

/**
 * A surface as a material: its colours, its bumps, its shine, and the weather on it. `extra` goes on top. UVs are in metres
 * (src/render/world.ts blockMesh).
 */
export function surfaceMaterial(kind: Surface, base: string, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const m = make(kind, base), orm = texture(m.orm, false), b = BUMP[kind] ?? 1;
  const mat = new THREE.MeshStandardMaterial({ map: texture(m.colour, true), normalMap: texture(m.normal, false), normalScale: new THREE.Vector2(b, b), aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, ...extra });
  if (m.glow) Object.assign(mat, { emissive: new THREE.Color('#ffffff'), emissiveMap: texture(m.glow, true), emissiveIntensity: 1.1 });
  weather(mat, kind === 'marble' || kind === 'wood' || kind === 'carpet' || kind === 'fabric' || kind === 'rack' ? 0.5 : 1);
  return mat;
}

/**
 * Weather: big slow patches, lighter, darker, warmer, cooler, over metres of the world, whatever tiles are on it (so you
 * can't count the tiles); and a little dirt where it's low on a wall.
 */
export function weather(mat: THREE.MeshStandardMaterial, much = 1): void {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGround;').replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGround;
float wHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wHash(i), wHash(i + vec3(1, 0, 0)), f.x), mix(wHash(i + vec3(0, 1, 0)), wHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(wHash(i + vec3(0, 0, 1)), wHash(i + vec3(1, 0, 1)), f.x), mix(wHash(i + vec3(0, 1, 1)), wHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  float wBig = wNoise(vGround * 0.17), wMid = wNoise(vGround * 0.61 + 7.3);
  float wAll = (wBig * 0.65 + wMid * 0.35 - 0.5) * ${much.toFixed(2)};
  diffuseColor.rgb *= 1.0 + wAll * 0.42;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.05, 1.0, 0.94), clamp(wAll * 1.6, -1.0, 1.0));`);
  };
  mat.customProgramCacheKey = () => `weather${much}`;
}

let plating: { map: THREE.DataTexture; normal: THREE.DataTexture; rough: THREE.DataTexture } | null = null;
/**
 * A machine's plating (`armour`), as the paint uses it (src/render/armour.ts): no colour of its own, only light and dark (it's
 * laid over any), and in its alpha, where there's no paint left. One set, for every machine there is. Laid a metre to the
 * square, not two: machines are looked at closer than floors.
 */
export function armourMaps(): { map: THREE.DataTexture; normal: THREE.DataTexture; rough: THREE.DataTexture } {
  if (plating) return plating;
  const s = shapeOf('armour'), grey = new Uint8Array(N * N * 4);
  for (let o = 0; o < N * N; o++) {
    const q = o * 4, l = clamp(0.8 * (1 + s.k[o]) * (0.6 + 0.4 * (s.orm[q] / 255))) * 255;
    grey[q] = grey[q + 1] = grey[q + 2] = l;
    grey[q + 3] = s.tint[q + 3];
  }
  plating = { map: texture(grey, false), normal: texture(s.normal, false), rough: texture(s.orm, false) };
  for (const t of Object.values(plating)) { t.repeat.set(1, 1); t.userData.keep = true; }
  return plating;
}
