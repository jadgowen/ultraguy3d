// FACE, CULL's third lieutenant (docs/story.md): a force-field fortress. A small core hovers inside a shell
// of glowing hexagonal panels, built from the reef's shield cores (each one it salvaged before you did
// adds two more panels). The shell turns. It's pumped its dome dry: you fight it on the floor, not in the sea.
//  - panels: shots break them (2 hits; a charged shot or a blade cut does it at once), leaving a gap.
//    Shoot through a gap and you hit the core. Gaps grow back after a few seconds.
//  - pods: it launches little turret pods that latch onto the walls and pylons and shoot at you. One shot
//    pops one, but it sends more. Each one still up is wired to it and speeds up its repairs: leave them,
//    and its gaps close faster and faster.
//  - volley: the panels facing you glow, then fly at you as shards. They leave gaps behind: an opening.
//  - pulse: the shell flares, then a ring runs out along the floor. Jump it.
//  - scan: its eyes draw a beam along the floor, out to the walls, and it sweeps round the room. Jump it as
//    it comes, or get a pylon between you and it. At half health, two beams.
//  - roll (once it's hurt): its shell shuts tight, drops to the floor and comes at you like a ball, straight, off the
//    walls and at you again. It can't turn. Stand in front of a pylon, and don't be there when it comes: it cracks open.
//  - fortify (at half health): its shell locks solid (nothing breaks a panel), and
//    it tethers itself to anchors, big pods high on the walls. Shoot every anchor down and the shell bursts:
//    it sags, open all round, for a few seconds.
//  - THE MASK (its last stand): no more shell. Its panels fly up to the end of the hall and make a face, as tall as
//    the hall, with its core behind the mouth. It PRESSES: a wall of panels as wide as the room comes down the hall,
//    with one mouth-shaped way through. Then it SHOUTS: its mouth opens, shards come out of it, and shots go in.
// Its intro, the first time you walk in, is a cinematic: the hall dark, its bare core hanging in the middle;
// the pylons light one by one and the force field rolls on overhead; its panels fly in from the walls and
// lock together round it; the shell seals with a flash, its eyes open, and it says its piece.
// At half health the shell spins faster, grows back faster, and throws more.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import type { Wave } from './vertex';

export const FACE = {
  hp: 28,
  /** The shell's radius, and the core's inside it. */
  shell: 3.2,
  core: 1.1,
  /** It hovers this high above the floor (its middle). */
  hover: 4.4,
  /** Panels: how many to start, and how many more for each core it salvaged. */
  panels: 16,
  perCore: 2,
  panelHp: 2,
  regrow: [6, 4.5],
  /** Radians a second the shell turns: [normal, half health]; fortified, faster. */
  spin: [0.35, 0.7],
  fortifiedSpin: 1.3,
  introTime: 2.4,
  /** The cinematic (seconds in): the pylons light and the field comes on; the panels fly in; it seals. */
  cine: { end: 11, powerFrom: 2.6, powerTo: 4.8, buildFrom: 5.2, buildTo: 8.2, fly: 0.6, sealAt: 8.4 },
  idleTime: [1.6, 1.1],
  volleyWarn: [0.9, 0.7],
  volleyCount: [3, 5],
  shardSpeed: 11,
  shardDamage: 3,
  pulseWarn: [0.8, 0.6],
  pulses: [1, 2],
  pulseSpeed: 9,
  pulseReach: 18,
  pulseDamage: 4,
  /** Pods: most up at once, seconds between launches, how many a launch, the flight, the warm-up once latched. */
  pods: {
    cap: [3, 5],
    every: [7, 5.5],
    perLaunch: [2, 2],
    launchWarn: 0.6,
    fly: 0.9,
    warm: 1.2,
    /** Seconds between shots (a glow first), shot speed and damage. */
    fireEvery: [3.0, 2.4],
    telegraph: 0.55,
    shotSpeed: 13,
    damage: 2,
    radius: 0.45,
    /** Each one up makes its gaps grow back this much faster. */
    boost: 0.35,
  },
  /** Fortify: at these health (each once), this many anchors; the burst after: open this long, sagging this far. */
  fortifyAt: [14],
  anchors: [3],
  anchorRadius: 0.7,
  exposedTime: 4.5,
  sag: 2.0,
  /** Scan: the line shows this long, then it sweeps this fast (rad/s), this far round; beams by phase. */
  scanWarn: 0.9,
  scanSpeed: [1.5, 1.9],
  scanSweep: Math.PI * 1.7,
  scanBeams: [1, 2],
  /** It catches you within this of the floor (jump!), out to the walls; this much. */
  scanClear: 0.75,
  scanReach: 18,
  scanDamage: 4,
  contactDamage: 4,
  /** The roll: from this health; it shuts and drops (`tuck`), comes at you this fast, off this many walls, then goes home.
   *  Into a pylon, and it's open this long. */
  roll: { from: 20, tuck: 1.1, radius: 2.3, speed: [11.5, 13.5], bounces: [3, 4], pause: 0.35, open: 3.4, home: 7 },
  /** The mask: at this health. Its panels take this long to get there. */
  mask: {
    at: 8,
    form: 2.6,
    /** Its mouth: this high over the floor, this far off the end wall. */
    high: 3.6,
    off: 3.4,
    radius: 1.7,
    /** A press: the way through lit up this long, then it comes, this fast. The way through is this wide and this high. */
    warn: 1.15,
    speed: 8.5,
    gap: { half: 2.3, high: 3.4 },
    damage: 4,
    /** This many, then it shouts: this long, this many shards at a time, this often. */
    presses: 2,
    shout: 4.2,
    fan: 5,
    every: 1.15,
    shardSpeed: 9,
  },
  dyingTime: 2.8,
};

export interface Panel {
  /** Which way it faces from the middle, in the shell's own frame (unit). */
  dir: Vec3;
  hp: number;
  /** Seconds until it grows back (0 while it's there). */
  regrow: number;
  /** Glowing, about to fly (a volley). */
  primed: boolean;
}

/** A place a pod can latch: on a wall or a pylon, and which way that faces (flat, unit). */
export interface PodSite {
  pos: Vec3;
  normal: Vec3;
  /** High up (anchors go to these). */
  high?: boolean;
}

export interface Pod {
  /** Where it is (flying there, then latched). */
  pos: Vec3;
  from: Vec3;
  site: number;
  state: 'flying' | 'warm' | 'live';
  t: number;
  /** Seconds to its next shot; >0 while it glows before one. */
  timer: number;
  telegraph: number;
  /** An anchor (fortify): bigger, tethered, doesn't shoot. */
  anchor: boolean;
  alive: boolean;
}

/** What it's up to, for the sounds and the lines. */
export type FaceCue = 'tuck' | 'roll' | 'bounce' | 'crack' | 'mask' | 'made' | 'aim' | 'press' | 'pressed' | 'shout' | 'fan' | 'shut';

export interface FaceState {
  /** The middle of its hall, its pylons and its floor. */
  base: Vec3;
  pillars: Vec3[];
  hall: Box;
  /** The roll: which way (flat, unit), walls so far, the pause after one; how far it's rolled; seconds it's had. */
  roll: { dir: { x: number; z: number }; bounces: number; wait: number; far: number; axis: { x: number; z: number } };
  rolls: number;
  /** How far it's drawn in to a ball (0 .. 1). */
  tucked: number;
  /** The mask: how far it's made (0: there isn't one), and how far its mouth's open. */
  mask: number;
  mouth: number;
  presses: number;
  /** The wall coming down the hall: how far it's got, where the way through is, and whether it's been past you. */
  press: { z: number; x: number; hit: boolean } | null;
  /** How long this burst lasts. */
  openFor: number;
  panels: Panel[];
  /** How far the shell has turned. */
  turn: number;
  /** Where it hovers (its middle). */
  home: Vec3;
  floorY: number;
  waves: Wave[];
  pulsesSent: number;
  sites: PodSite[];
  pods: Pod[];
  /** Seconds till it can launch pods again. */
  launchIn: number;
  /** Shell locked solid, anchored (fortify). */
  fortified: boolean;
  /** How many times it's fortified. */
  fortifies: number;
  /** 0..1: how far it's sagged (burst open). */
  sag: number;
  /** The scan: where each beam points (radians round it, 0 is +x), which way it turns, how far it's gone. */
  scan: { angle: number; dir: number; gone: number; beams: number } | null;
  /** Its intro is the cinematic (the first time you walk in). */
  cinematic: boolean;
}

export interface FaceOut {
  shots: EnemyShot[];
  /** A pulse set off from here. */
  pulse: Vec3 | null;
  /** Gaps that grew back this step. */
  regrown: number;
  /** Pods launched (from its middle, to here), latched (here). */
  launched: Vec3[];
  latched: Vec3[];
  /** A pod about to fire (it glows): here. */
  podAim: Vec3 | null;
  /** It fortified; its shell burst (the anchors are down); the scan's line went down, it started sweeping. */
  fortify: boolean;
  burst: boolean;
  scanAim: boolean;
  scanGo: boolean;
  /** The scan caught you. */
  scanHit: boolean;
  /** A press did. */
  pressHit: boolean;
  cues: { what: FaceCue; at: Vec3 }[];
}

const half = (b: Boss) => b.hp <= FACE.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

/** Panel directions spread over the shell (a golden spiral), leaving the very bottom open over the floor. */
export function panelDirs(n: number): Vec3[] {
  const out: Vec3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    // y from the top down to -0.75: none straight underneath
    const y = 1 - (i + 0.5) / n * 1.75;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * golden;
    out.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r });
  }
  return out;
}

/** `lost`: cores it got to before you did. */
export function createFace(spawn: BossSpawn, lost = 0): FaceState {
  const n = FACE.panels + FACE.perCore * lost;
  const p = spawn.pos;
  return {
    base: { x: p.x, y: p.y + FACE.hover, z: p.z },
    pillars: spawn.pillars ?? [],
    hall: spawn.hall ?? { min: { x: p.x - 11, y: p.y, z: p.z - 9 }, max: { x: p.x + 11, y: p.y + 14, z: p.z + 9 } },
    roll: { dir: { x: 0, z: 1 }, bounces: 0, wait: 0, far: 0, axis: { x: 1, z: 0 } },
    rolls: 0,
    tucked: 0,
    mask: 0,
    mouth: 0,
    presses: 0,
    press: null,
    openFor: FACE.exposedTime,
    panels: panelDirs(n).map((dir) => ({ dir, hp: FACE.panelHp, regrow: 0, primed: false })),
    turn: 0,
    home: { x: spawn.pos.x, y: spawn.pos.y + FACE.hover, z: spawn.pos.z },
    floorY: spawn.pos.y,
    waves: [],
    pulsesSent: 0,
    sites: spawn.sites ?? [],
    pods: [],
    launchIn: 2,
    fortified: false,
    fortifies: 0,
    sag: 0,
    scan: null,
    cinematic: false,
  };
}

/** A panel's direction in the world right now (the shell turns about Y). */
export function panelWorld(f: FaceState, p: Panel): Vec3 {
  const c = Math.cos(f.turn), s = Math.sin(f.turn);
  return { x: p.dir.x * c + p.dir.z * s, y: p.dir.y, z: -p.dir.x * s + p.dir.z * c };
}

/** How wide a panel is (the angle from its middle to its edge), for this many. */
const panelReach = (n: number) => Math.acos(1 - 2 / n) * 1.15;

/** The panel covering the shell at world direction `d` (unit), if there's one there at all. */
export function panelAt(f: FaceState, d: Vec3): Panel | null {
  let best: Panel | null = null;
  let bestDot = Math.cos(panelReach(f.panels.length));
  for (const p of f.panels) {
    const w = panelWorld(f, p);
    const dot = w.x * d.x + w.y * d.y + w.z * d.z;
    if (dot > bestDot) {
      bestDot = dot;
      best = p;
    }
  }
  return best;
}

/**
 * The cinematic: how far panel `i` (of `n`) has flown in, 0 (not yet) to 1 (in place); 1 outside it.
 * They come in one after another, the spiral's order (top first).
 */
export function panelBuilt(f: FaceState, t: number, i: number, n: number): number {
  if (!f.cinematic) return 1;
  const c = FACE.cine;
  const start = c.buildFrom + (i / n) * (c.buildTo - c.fly - c.buildFrom);
  return Math.max(0, Math.min(1, (t - start) / c.fly));
}

/** The cinematic: how far the hall has powered up (pylons, field), 0 to 1; 1 outside it. */
export function domePower(b: Boss | null): number {
  const f = b?.face;
  if (!b || !f?.cinematic || b.mode !== 'intro') return 1;
  const c = FACE.cine;
  return Math.max(0, Math.min(1, (b.t - c.powerFrom) / (c.powerTo - c.powerFrom)));
}

/** Its middle (sagging, burst open). */
export const faceCentre = (b: Boss): Vec3 => {
  const f = b.face!;
  return { x: f.home.x, y: Math.max(Math.min(f.home.y, f.floorY + 1.7), f.home.y - FACE.sag * f.sag), z: f.home.z };
};

/** How big it is to shoot: its shell; drawn in to a ball; or just its mouth. */
export const faceRadius = (b: Boss): number => {
  const f = b.face!;
  return f.mask > 0 ? FACE.mask.radius : FACE.shell + (FACE.roll.radius - FACE.shell) * f.tucked;
};

export const faceTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

/** The pods up (or on their way). */
export const livePods = (f: FaceState) => f.pods.filter((p) => p.alive);

/**
 * Something hit the shell at `at` (on its surface), travelling along `dir` (if it's a shot: blades and
 * blasts have none). A panel there takes it (fortified, nothing breaks it); through a gap, a shot hits the
 * core if it's lined up with it.
 */
export function hitShell(b: Boss, damage: number, at: Vec3, dir?: Vec3): 'panel' | 'broke' | 'core' | 'missed' | 'guarded' {
  const f = b.face!;
  if (f.mask > 0) return b.mode === 'shout' && f.mouth > 0.4 ? 'core' : 'guarded';
  const c = faceCentre(b);
  const dx = at.x - c.x, dy = at.y - c.y, dz = at.z - c.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  const p = panelAt(f, { x: dx / l, y: dy / l, z: dz / l });
  if (p && p.regrow === 0) {
    if (f.fortified || f.tucked > 0.5) return 'guarded';
    p.hp -= damage;
    if (p.hp > 0) return 'panel';
    p.hp = 0;
    p.primed = false;
    p.regrow = pick(b, FACE.regrow);
    return 'broke';
  }
  // Through a gap: does the shot's line pass the core?
  if (!dir) return 'core'; // a blade through the gap, or a blast
  const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const ux = dir.x / dl, uy = dir.y / dl, uz = dir.z / dl;
  const along = -(dx * ux + dy * uy + dz * uz);
  const px = dx + ux * along, py = dy + uy * along, pz = dz + uz * along;
  return along > 0 && Math.hypot(px, py, pz) < FACE.core + 0.3 ? 'core' : 'missed';
}

export function faceTouches(b: Boss, box: Box): boolean {
  if (!faceTangible(b)) return false;
  const c = faceCentre(b);
  const x = Math.max(box.min.x, Math.min(c.x, box.max.x));
  const y = Math.max(box.min.y, Math.min(c.y, box.max.y));
  const z = Math.max(box.min.z, Math.min(c.z, box.max.z));
  return Math.hypot(x - c.x, y - c.y, z - c.z) < (b.mode === 'dazed' ? FACE.core + 0.3 : faceRadius(b) - 0.2);
}

/** A pod was shot: it pops. */
export function popPod(pod: Pod): void {
  pod.alive = false;
}

/** The intact panels most nearly facing a point, best first. */
function facing(f: FaceState, to: Vec3): Panel[] {
  const c = f.home;
  const dx = to.x - c.x, dy = to.y - c.y, dz = to.z - c.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  const score = (p: Panel) => {
    const w = panelWorld(f, p);
    return (w.x * dx + w.y * dy + w.z * dz) / l;
  };
  return f.panels.filter((p) => p.regrow === 0).sort((a, b) => score(b) - score(a));
}

/** Free sites for new pods, the ones you can see from where you are first-ish (a shuffle by rng). */
function freeSites(f: FaceState, rng: () => number, high: boolean): number[] {
  const taken = new Set(f.pods.filter((p) => p.alive).map((p) => p.site));
  const free = f.sites.map((_, i) => i).filter((i) => !taken.has(i) && (!high || f.sites[i].high));
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  return free;
}

function launch(f: FaceState, site: number, anchor: boolean, out: FaceOut): void {
  const s = f.sites[site];
  const from = { ...f.home };
  f.pods.push({ pos: { ...from }, from, site, state: 'flying', t: 0, timer: 0, telegraph: 0, anchor, alive: true });
  out.launched.push({ ...s.pos });
}

/** Spreads anchors out: each the farthest free high site from the ones already chosen. */
function anchorSites(f: FaceState, n: number, rng: () => number): number[] {
  const free = freeSites(f, rng, true);
  const pool = free.length >= n ? free : freeSites(f, rng, false);
  const chosen: number[] = [];
  while (chosen.length < n && pool.length) {
    let best = 0, bestD = -1;
    pool.forEach((s, i) => {
      const d = chosen.length ? Math.min(...chosen.map((c) => Math.hypot(f.sites[c].pos.x - f.sites[s].pos.x, f.sites[c].pos.z - f.sites[s].pos.z))) : rng();
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    });
    chosen.push(pool.splice(best, 1)[0]);
  }
  return chosen;
}

/** Is the angle `a` between `from` and `to` (going the short way, as a sweep does in a step)? */
function crossed(from: number, to: number, a: number): boolean {
  const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
  const d = wrap(to - from);
  const k = wrap(a - from);
  return d >= 0 ? k >= 0 && k <= d : k <= 0 && k >= d;
}

export function stepFace(b: Boss, dt: number, ctx: BossContext): FaceOut {
  const f = b.face!;
  const out: FaceOut = { shots: [], pulse: null, regrown: 0, launched: [], latched: [], podAim: null, fortify: false, burst: false, scanAim: false, scanGo: false, scanHit: false, pressHit: false, cues: [] };
  const cue = (what: FaceCue, at: Vec3 = f.home) => out.cues.push({ what, at: { ...at } });
  const P = FACE.pods;
  f.turn += (f.fortified ? FACE.fortifiedSpin : pick(b, FACE.spin)) * dt * (b.mode === 'dormant' ? 0.3 : 1);
  b.pos = { x: f.home.x, y: f.floorY, z: f.home.z };
  b.yaw = Math.atan2(-(ctx.feet.x - f.home.x), -(ctx.feet.z - f.home.z));
  // Drawn in to roll; back out, and home to the middle of its hall, when it isn't
  f.tucked += ((b.mode === 'roll' ? 1 : 0) - f.tucked) * Math.min(1, dt * 7);
  if (b.mode !== 'roll' && b.mode !== 'dazed' && f.mask === 0) {
    const dx = f.base.x - f.home.x, dy = f.base.y - f.home.y, dz = f.base.z - f.home.z, l = Math.hypot(dx, dy, dz), m = Math.min(1, (FACE.roll.home * dt) / (l || 1));
    f.home = { x: f.home.x + dx * m, y: f.home.y + dy * m, z: f.home.z + dz * m };
  }
  f.sag += ((b.mode === 'dazed' ? 1 : 0) - f.sag) * Math.min(1, dt * (b.mode === 'dazed' ? 6 : 2));
  const live = livePods(f);
  // Its pods speed its repairs (the turrets, not the anchors)
  const boost = 1 + P.boost * live.filter((p) => !p.anchor && p.state !== 'flying').length;
  for (const p of f.panels) {
    if (p.regrow > 0 && p.regrow < 90) {
      p.regrow = Math.max(0, p.regrow - dt * (b.mode === 'dazed' ? 0 : boost));
      if (p.regrow === 0) {
        p.hp = FACE.panelHp;
        out.regrown++;
      }
    }
  }
  for (let i = f.waves.length - 1; i >= 0; i--) {
    const w = f.waves[i];
    w.r += w.speed * dt;
    if (w.r > FACE.pulseReach) f.waves.splice(i, 1);
  }

  // The pods: flying out, latching on, warming up, then firing at you
  const fighting = b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
  for (const pod of f.pods) {
    if (!pod.alive) continue;
    if (!fighting && b.mode !== 'intro') {
      pod.alive = false;
      continue;
    }
    pod.t += dt;
    const site = f.sites[pod.site];
    if (pod.state === 'flying') {
      const k = Math.min(1, pod.t / P.fly);
      const e = 1 - (1 - k) * (1 - k);
      pod.pos = { x: pod.from.x + (site.pos.x - pod.from.x) * e, y: pod.from.y + (site.pos.y - pod.from.y) * e + Math.sin(k * Math.PI) * 2.5, z: pod.from.z + (site.pos.z - pod.from.z) * e };
      if (k >= 1) {
        pod.pos = { ...site.pos };
        pod.state = pod.anchor ? 'live' : 'warm';
        pod.t = 0;
        out.latched.push({ ...site.pos });
      }
      continue;
    }
    if (pod.state === 'warm') {
      if (pod.t >= P.warm) {
        pod.state = 'live';
        pod.timer = pick(b, P.fireEvery) * (0.4 + 0.6 * ctx.rng());
      }
      continue;
    }
    if (pod.anchor) continue;
    if (pod.telegraph > 0) {
      pod.telegraph -= dt;
      if (pod.telegraph <= 0) {
        pod.telegraph = 0;
        const dx = ctx.chest.x - pod.pos.x, dy = ctx.chest.y - pod.pos.y, dz = ctx.chest.z - pod.pos.z;
        const l = Math.hypot(dx, dy, dz) || 1;
        const from = { x: pod.pos.x + site.normal.x * 0.5, y: pod.pos.y + site.normal.y * 0.5, z: pod.pos.z + site.normal.z * 0.5 };
        out.shots.push({ pos: from, vel: { x: (dx / l) * P.shotSpeed, y: (dy / l) * P.shotSpeed, z: (dz / l) * P.shotSpeed }, life: ENEMY_SHOT.life, look: 'shard', damage: P.damage });
        pod.timer = pick(b, P.fireEvery);
      }
      continue;
    }
    pod.timer -= dt;
    if (pod.timer <= 0) {
      pod.telegraph = P.telegraph;
      out.podAim = { ...pod.pos };
    }
  }
  f.pods = f.pods.filter((p) => p.alive);

  // Fortified, and its anchors all down: the shell bursts
  if (f.fortified && fighting && b.mode !== 'fortify' && !f.pods.some((p) => p.anchor)) {
    f.fortified = false;
    out.burst = true;
    for (const p of f.panels) {
      p.primed = false;
      p.hp = 0;
      p.regrow = FACE.exposedTime + 0.5 + ctx.rng() * 1.5;
    }
    f.scan = null;
    f.openFor = FACE.exposedTime;
    setMode(b, 'dazed');
  }
  // Nearly done for: no more shell. THE MASK
  if (fighting && f.mask === 0 && b.hp <= FACE.mask.at && b.mode !== 'fortify' && !f.fortified) {
    f.scan = null;
    f.waves = [];
    f.mask = 0.001;
    f.turn %= Math.PI * 2;
    for (const p of f.pods) p.alive = false;
    for (const p of f.panels) {
      p.primed = false;
      p.hp = FACE.panelHp;
      p.regrow = 0;
    }
    cue('mask');
    setMode(b, 'mask');
  }
  // Down to the next mark: it fortifies (unless it's already burst open)
  const mark = FACE.fortifyAt[f.fortifies];
  if (fighting && mark !== undefined && b.hp <= mark && b.mode !== 'fortify' && b.mode !== 'dazed' && b.mode !== 'roll' && f.mask === 0 && !f.fortified) {
    f.fortifies++;
    f.fortified = true;
    f.scan = null;
    f.waves = [];
    for (const p of f.panels) {
      p.primed = false;
      p.hp = FACE.panelHp;
      p.regrow = 0;
    }
    for (const s of anchorSites(f, FACE.anchors[f.fortifies - 1], ctx.rng)) launch(f, s, true, out);
    out.fortify = true;
    setMode(b, 'fortify');
  }
  f.launchIn = Math.max(0, f.launchIn - dt);

  f.mouth += ((b.mode === 'shout' ? 1 : 0) - f.mouth) * Math.min(1, dt * 8);
  if (f.mask > 0) b.yaw = Math.PI;

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro': {
      // The cinematic runs longer: its health fills as its shell seals
      const c = FACE.cine;
      const [from, to] = f.cinematic ? [c.sealAt - 1.5, c.end - 0.4] : [0.4, FACE.introTime];
      b.introFill = Math.max(0, Math.min(1, (b.t - from) / (to - from)));
      if (b.t >= (f.cinematic ? c.end : FACE.introTime)) {
        f.cinematic = false;
        setMode(b, 'idle');
      }
      break;
    }
    case 'idle':
      if (b.t >= pick(b, FACE.idleTime)) {
        const intact = f.panels.filter((p) => p.regrow === 0).length;
        const turrets = live.filter((p) => !p.anchor).length;
        // Pods, if there's room for more and it's been long enough; else a volley (it needs panels to
        // throw, and it can't spare them fortified), a pulse or a scan, seldom the same twice
        if (f.launchIn <= 0 && turrets < pick(b, P.cap) && b.last !== 'deploy') {
          setMode(b, 'deploy');
          break;
        }
        const options: BossMode[] = [];
        if (intact > 4 && !f.fortified) options.push('volley');
        options.push('pulse', 'scan');
        if (b.hp <= FACE.roll.from && !f.fortified) options.push('roll');
        const fresh = options.filter((m) => m !== b.last);
        const pickd = (fresh.length ? fresh : options)[Math.floor(ctx.rng() * (fresh.length ? fresh : options).length)];
        // (The first time it can, it does)
        const choice = b.hp <= FACE.roll.from && !f.fortified && f.rolls === 0 ? 'roll' : pickd;
        setMode(b, choice);
        if (choice === 'roll') {
          f.rolls++;
          f.roll = { dir: { x: 0, z: 1 }, bounces: 0, wait: 0, far: 0, axis: { x: 1, z: 0 } };
          cue('tuck');
        }
        f.pulsesSent = 0;
        if (choice === 'volley') for (const p of facing(f, ctx.chest).slice(0, pick(b, FACE.volleyCount))) p.primed = true;
        if (choice === 'scan') {
          // The beam starts off to one side of you, and comes round
          const at = Math.atan2(ctx.feet.z - f.home.z, ctx.feet.x - f.home.x);
          const dir = ctx.rng() < 0.5 ? 1 : -1;
          f.scan = { angle: at - dir * Math.PI * 0.55, dir, gone: 0, beams: pick(b, FACE.scanBeams) };
          out.scanAim = true;
        }
      }
      break;
    case 'deploy':
      // Its core flares, and out they go
      if (b.t >= P.launchWarn) {
        const turrets = live.filter((p) => !p.anchor).length;
        const n = Math.min(pick(b, P.perLaunch), pick(b, P.cap) - turrets);
        for (const s of freeSites(f, ctx.rng, false).slice(0, Math.max(0, n))) launch(f, s, false, out);
        f.launchIn = pick(b, P.every);
        setMode(b, 'idle');
      }
      break;
    case 'fortify':
      // Locking up: the anchors fly out, the shell closes; then on with the fight
      if (b.t >= 1.4) setMode(b, 'idle');
      break;
    case 'dazed':
      // Burst open: sagging, every panel gone. Hit the core!
      if (b.t >= f.openFor) setMode(b, 'idle');
      break;
    case 'roll': {
      const R = FACE.roll, r = f.roll, low = f.floorY + R.radius;
      const aim = () => {
        const x = ctx.feet.x - f.home.x, z = ctx.feet.z - f.home.z, l = Math.hypot(x, z) || 1;
        r.dir = { x: x / l, z: z / l };
        r.axis = { x: r.dir.z, z: -r.dir.x };
      };
      if (b.t < R.tuck) {
        // Shut, and down
        const k = Math.min(1, b.t / (R.tuck * 0.7));
        f.home = { ...f.home, y: f.home.y + (low - f.home.y) * k * k };
        break;
      }
      if (b.t - dt < R.tuck) {
        f.home = { ...f.home, y: low };
        aim();
        cue('roll');
      }
      if (r.wait > 0) {
        // Off a wall: a breath, and at you again
        r.wait -= dt;
        if (r.wait <= 0) {
          aim();
          cue('roll');
        }
        break;
      }
      const m = pick(b, R.speed) * dt, to = { x: f.home.x + r.dir.x * m, y: low, z: f.home.z + r.dir.z * m };
      r.far += m;
      const post = f.pillars.find((p) => Math.hypot(Math.max(0, Math.abs(p.x - to.x) - 1), Math.max(0, Math.abs(p.z - to.z) - 1)) < R.radius && (p.x - to.x) * r.dir.x + (p.z - to.z) * r.dir.z > 0);
      if (post) {
        // Into a pylon: open like an egg
        cue('crack', { x: (post.x + to.x) / 2, y: low, z: (post.z + to.z) / 2 });
        for (const p of f.panels) {
          p.primed = false;
          p.hp = 0;
          p.regrow = R.open + 0.4 + ctx.rng() * 1.4;
        }
        f.openFor = R.open;
        setMode(b, 'dazed');
        break;
      }
      const h = f.hall, off = (Math.abs(to.x - f.base.x) + Math.abs(to.z - f.base.z)) > (h.max.x - h.min.x) / 2 + 2;
      if (to.x < h.min.x + R.radius || to.x > h.max.x - R.radius || to.z < h.min.z + R.radius || to.z > h.max.z - R.radius || off) {
        r.bounces++;
        cue('bounce', to);
        if (r.bounces >= pick(b, R.bounces)) setMode(b, 'idle');
        else r.wait = R.pause;
        break;
      }
      f.home = to;
      break;
    }
    case 'mask': {
      const M = FACE.mask, k = Math.min(1, b.t / M.form), e = k * k * (3 - 2 * k), at = { x: f.base.x, y: f.floorY + M.high, z: f.hall.min.z - 4 + M.off };
      const m = Math.min(1, dt * 3.5);
      f.home = { x: f.home.x + (at.x - f.home.x) * m, y: f.home.y + (at.y - f.home.y) * m, z: f.home.z + (at.z - f.home.z) * m };
      f.mask = Math.max(0.001, e);
      if (k >= 1) {
        f.mask = 1;
        f.home = at;
        f.presses = 0;
        cue('made');
        setMode(b, 'press');
      }
      break;
    }
    case 'press': {
      const M = FACE.mask;
      if (!f.press) {
        // A way through (never behind a pylon), not where you are, but not so far you can't get there
        const spots = [-9, -2.5, 0, 2.5, 9].map((x) => f.base.x + x).filter((x) => Math.abs(x - ctx.feet.x) > 3 && Math.abs(x - ctx.feet.x) < 11);
        f.press = { z: f.home.z + 1, x: spots[Math.floor(ctx.rng() * spots.length)] ?? f.base.x, hit: false };
        b.t = 0;
        cue('aim');
        break;
      }
      if (b.t < M.warn) break;
      if (b.t - dt < M.warn) cue('press');
      const w = f.press, was = w.z;
      w.z += M.speed * dt;
      if (!w.hit && ctx.feet.z > was - 0.3 && ctx.feet.z <= w.z + 0.3) {
        w.hit = true;
        if (Math.abs(ctx.feet.x - w.x) > M.gap.half - 0.25 || ctx.feet.y > f.floorY + M.gap.high - 0.6) out.pressHit = true;
        else cue('pressed', ctx.feet);
      }
      if (w.z > f.hall.max.z + 4) {
        f.press = null;
        f.presses++;
        if (f.presses >= M.presses) {
          f.presses = 0;
          cue('shout');
          setMode(b, 'shout');
        } else b.t = 0;
      }
      break;
    }
    case 'shout': {
      const M = FACE.mask;
      if (b.t >= 0.7 && b.t < M.shout - 0.5 && Math.floor((b.t - 0.7) / M.every) !== Math.floor((b.t - dt - 0.7) / M.every)) {
        // Shards, in a fan, at you
        const dx = ctx.chest.x - f.home.x, dy = ctx.chest.y - f.home.y, dz = ctx.chest.z - f.home.z, l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz);
        for (let i = 0; i < M.fan; i++) {
          const q = a + (i - (M.fan - 1) / 2) * 0.24;
          out.shots.push({ pos: { x: f.home.x, y: f.home.y, z: f.home.z + 1.4 }, vel: { x: Math.sin(q) * M.shardSpeed, y: (dy / l) * M.shardSpeed, z: Math.cos(q) * M.shardSpeed }, life: ENEMY_SHOT.life, look: 'shard', damage: FACE.shardDamage });
        }
        cue('fan');
      }
      if (b.t >= M.shout) {
        cue('shut');
        setMode(b, 'press');
      }
      break;
    }
    case 'volley': {
      if (b.t >= pick(b, FACE.volleyWarn)) {
        // The glowing panels fly at you as shards, leaving gaps
        for (const p of f.panels) {
          if (!p.primed) continue;
          p.primed = false;
          if (p.regrow > 0) continue; // broken while it glowed
          const w = panelWorld(f, p);
          const from = { x: f.home.x + w.x * FACE.shell, y: f.home.y + w.y * FACE.shell, z: f.home.z + w.z * FACE.shell };
          const dx = ctx.chest.x - from.x, dy = ctx.chest.y - from.y, dz = ctx.chest.z - from.z;
          const l = Math.hypot(dx, dy, dz) || 1;
          out.shots.push({
            pos: from,
            vel: { x: (dx / l) * FACE.shardSpeed, y: (dy / l) * FACE.shardSpeed, z: (dz / l) * FACE.shardSpeed },
            life: ENEMY_SHOT.life,
            look: 'shard',
            damage: FACE.shardDamage,
          });
          p.hp = 0;
          p.regrow = pick(b, FACE.regrow);
        }
        setMode(b, 'idle');
      }
      break;
    }
    case 'pulse': {
      const warn = pick(b, FACE.pulseWarn);
      const n = pick(b, FACE.pulses);
      if (f.pulsesSent < n && b.t >= warn + f.pulsesSent * 0.7) {
        const at = { x: f.home.x, y: f.floorY, z: f.home.z };
        f.waves.push({ centre: at, r: FACE.shell * 0.6, speed: FACE.pulseSpeed, hit: false });
        f.pulsesSent++;
        out.pulse = at;
      }
      if (f.pulsesSent >= n && b.t >= warn + (n - 1) * 0.7 + 0.6) setMode(b, 'idle');
      break;
    }
    case 'scan': {
      const s = f.scan;
      if (!s) {
        setMode(b, 'idle');
        break;
      }
      if (b.t < FACE.scanWarn) break;
      if (b.t - dt < FACE.scanWarn) out.scanGo = true;
      const step = pick(b, FACE.scanSpeed) * dt;
      const before = s.angle;
      s.angle += s.dir * step;
      s.gone += step;
      // Does a beam pass over you, on the floor, with nothing in the way?
      const at = Math.atan2(ctx.feet.z - f.home.z, ctx.feet.x - f.home.x);
      const d = Math.hypot(ctx.feet.x - f.home.x, ctx.feet.z - f.home.z);
      const low = ctx.feet.y < f.floorY + FACE.scanClear;
      if (low && d > 0.5 && d < FACE.scanReach) {
        for (let k = 0; k < s.beams; k++) {
          const off = (k * Math.PI * 2) / s.beams;
          if (!crossed(before + off, s.angle + off, at)) continue;
          const from = { x: f.home.x, y: f.floorY + 0.5, z: f.home.z };
          const to = { x: ctx.feet.x, y: f.floorY + 0.5, z: ctx.feet.z };
          if (ctx.sight && !ctx.sight(from, to).clear) continue; // a pylon in the way
          out.scanHit = true;
        }
      }
      if (s.gone >= FACE.scanSweep / s.beams + (s.beams > 1 ? 0.4 : 0)) {
        f.scan = null;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dying':
      f.press = null;
      f.waves = [];
      f.scan = null;
      for (const p of f.pods) p.alive = false;
      for (const p of f.panels) {
        p.primed = false;
        // The shell comes apart, panel by panel
        if (p.regrow === 0 && ctx.rng() < dt * 4) p.regrow = 99;
      }
      if (b.t >= FACE.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'idle');
  }
  return out;
}
