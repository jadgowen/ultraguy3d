// FACE, CULL's third lieutenant (docs/story.md): a force-field fortress. A small core hovers inside a shell
// of glowing hexagonal panels, built from the reef's shield cores (each one it salvaged before you did
// adds two more panels). The shell turns.
//  - panels: shots break them (2 hits; a charged shot or a blade cut does it at once), leaving a gap.
//    Shoot through a gap and you hit the core. Gaps grow back after a few seconds.
//  - volley: the panels facing you glow, then fly at you as shards. They leave gaps behind: an opening.
//  - pulse: the shell flares, then a ring runs out along the floor. Jump it.
// At half health the shell spins faster, grows back faster, and throws more.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import type { Wave } from './vertex';

export const FACE = {
  /** The shell's radius, and the core's inside it. */
  shell: 3.2,
  core: 1.1,
  /** It hovers this high above the floor (its middle). */
  hover: 3.6,
  /** Panels: how many to start, and how many more for each core it salvaged. */
  panels: 16,
  perCore: 2,
  panelHp: 2,
  regrow: [6, 4.5],
  /** Radians a second the shell turns: [normal, half health]. */
  spin: [0.35, 0.7],
  introTime: 2.4,
  idleTime: [1.6, 1.1],
  volleyWarn: [0.9, 0.7],
  volleyCount: [3, 5],
  shardSpeed: 11,
  shardDamage: 3,
  pulseWarn: [0.8, 0.6],
  pulses: [1, 2],
  pulseSpeed: 9,
  pulseReach: 14,
  pulseDamage: 4,
  contactDamage: 4,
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

export interface FaceState {
  panels: Panel[];
  /** How far the shell has turned. */
  turn: number;
  /** Where it hovers (its middle). */
  home: Vec3;
  waves: Wave[];
  pulsesSent: number;
}

export interface FaceOut {
  shots: EnemyShot[];
  /** A pulse set off from here. */
  pulse: Vec3 | null;
  /** Gaps that grew back this step. */
  regrown: number;
}

const half = (b: Boss) => b.hp <= 14;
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
  return {
    panels: panelDirs(n).map((dir) => ({ dir, hp: FACE.panelHp, regrow: 0, primed: false })),
    turn: 0,
    home: { x: spawn.pos.x, y: spawn.pos.y + FACE.hover, z: spawn.pos.z },
    waves: [],
    pulsesSent: 0,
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

export const faceCentre = (b: Boss): Vec3 => ({ ...b.face!.home });

export const faceTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

/**
 * Something hit the shell at `at` (on its surface), travelling along `dir` (if it's a shot: blades and
 * blasts have none). A panel there takes it; through a gap, a shot hits the core if it's lined up with it.
 */
export function hitShell(b: Boss, damage: number, at: Vec3, dir?: Vec3): 'panel' | 'broke' | 'core' | 'missed' {
  const f = b.face!;
  const c = f.home;
  const dx = at.x - c.x, dy = at.y - c.y, dz = at.z - c.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  const p = panelAt(f, { x: dx / l, y: dy / l, z: dz / l });
  if (p && p.regrow === 0) {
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
  const c = b.face!.home;
  const x = Math.max(box.min.x, Math.min(c.x, box.max.x));
  const y = Math.max(box.min.y, Math.min(c.y, box.max.y));
  const z = Math.max(box.min.z, Math.min(c.z, box.max.z));
  return Math.hypot(x - c.x, y - c.y, z - c.z) < FACE.shell - 0.2;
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

export function stepFace(b: Boss, dt: number, ctx: BossContext): FaceOut {
  const f = b.face!;
  const out: FaceOut = { shots: [], pulse: null, regrown: 0 };
  f.turn += pick(b, FACE.spin) * dt * (b.mode === 'dormant' ? 0.3 : 1);
  b.pos = { x: f.home.x, y: f.home.y - FACE.hover, z: f.home.z };
  b.yaw = Math.atan2(-(ctx.feet.x - f.home.x), -(ctx.feet.z - f.home.z));
  for (const p of f.panels) {
    if (p.regrow > 0) {
      p.regrow = Math.max(0, p.regrow - dt);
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

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (FACE.introTime - 0.4)));
      if (b.t >= FACE.introTime) setMode(b, 'idle');
      break;
    case 'idle':
      if (b.t >= pick(b, FACE.idleTime)) {
        const intact = f.panels.filter((p) => p.regrow === 0).length;
        // A volley needs panels to throw; it seldom throws two in a row
        const volley = intact > 4 && (b.last !== 'volley' || ctx.rng() < 0.35);
        setMode(b, volley ? 'volley' : 'pulse');
        f.pulsesSent = 0;
        if (volley) for (const p of facing(f, ctx.chest).slice(0, pick(b, FACE.volleyCount))) p.primed = true;
      }
      break;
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
        const at = { x: f.home.x, y: b.pos.y, z: f.home.z };
        f.waves.push({ centre: at, r: FACE.shell * 0.6, speed: FACE.pulseSpeed, hit: false });
        f.pulsesSent++;
        out.pulse = at;
      }
      if (f.pulsesSent >= n && b.t >= warn + (n - 1) * 0.7 + 0.6) setMode(b, 'idle');
      break;
    }
    case 'dying':
      f.waves = [];
      for (const p of f.panels) {
        p.primed = false;
        // The shell comes apart, panel by panel
        if (p.regrow === 0 && ctx.rng() < dt * 4) p.regrow = 99;
      }
      if (b.t >= FACE.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}
