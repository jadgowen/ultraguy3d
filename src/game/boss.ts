// Bosses. VOLT, the Tesla Knight from the 2D game, now in 3D:
//  - warp: fades out (can't be hit) and reappears somewhere else in the room, away from you
//  - orbs: his battery charges, then a fan of electric orbs flies at you (two fans at half health)
//  - strike: glowing marks appear where you stand, one after another; lightning falls on each a
//    moment later. Keep moving.
// At half health he's faster and throws more. After a hit he can't be hurt for a moment: shots
// that land then glance off. Pure logic.
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import type { WeaponId } from './weapons';

export type BossKind = 'volt';

export interface BossSpawn {
  kind: BossKind;
  /** Feet. */
  pos: Vec3;
  /** Floor points he can warp to (centres of the room's open floor cells). */
  arena: Vec3[];
}

export const VOLT = {
  name: 'VOLT',
  reward: 'spark' as WeaponId,
  /** Takes nothing from his own weapon. */
  immune: ['spark'] as WeaponId[],
  hp: 28,
  radius: 1.0, // hit sphere around his middle
  centreY: 1.3,
  height: 2.6,
  introTime: 2.2, // warps in while his bar fills
  hitInvuln: 0.55,
  idleTime: [1.3, 0.8], // [normal, at half health]
  warpTime: 0.5,
  warpMinDist: 6,
  orbCharge: [0.9, 0.6],
  orbFans: [1, 2],
  orbCount: [3, 5],
  orbSpread: 0.28, // radians between orbs
  orbSpeed: 10,
  orbDamage: 3,
  strikeMarks: [2, 3],
  strikeEvery: [0.7, 0.5],
  strikeWarn: [1.0, 0.8],
  strikeRadius: 1.5,
  strikeDamage: 6,
  boltShow: 0.3,
  contactDamage: 4,
  dyingTime: 2.6,
};

export type BossMode = 'dormant' | 'intro' | 'idle' | 'warpOut' | 'warpIn' | 'orbs' | 'strike' | 'dying' | 'dead';

export interface Strike {
  pos: Vec3; // on the floor
  /** Seconds until the lightning falls. */
  warn: number;
  /** Seconds the bolt still shows after falling (0 before it falls). */
  bolt: number;
}

export interface Boss {
  kind: BossKind;
  spawn: Vec3;
  arena: Vec3[];
  pos: Vec3; // feet
  hp: number;
  mode: BossMode;
  /** Seconds in the current mode. */
  t: number;
  invuln: number;
  flash: number;
  yaw: number;
  last: BossMode;
  /** 0 invisible .. 1 solid (warping, intro). */
  fade: number;
  /** 0..1: his battery, full when he casts. */
  charge: number;
  /** 0..1: how full his health bar has filled during the intro. */
  introFill: number;
  strikes: Strike[];
  marksPlaced: number;
  fansFired: number;
}

export interface BossContext {
  feet: Vec3;
  chest: Vec3;
  rng: () => number;
}

export interface BossOut {
  shots: EnemyShot[];
  /** Strikes whose lightning fell this step. */
  bolts: Strike[];
  /** A new mark appeared. */
  marked: boolean;
}

export function createBoss(spawn: BossSpawn): Boss {
  return {
    kind: spawn.kind,
    spawn: { ...spawn.pos },
    arena: spawn.arena,
    pos: { ...spawn.pos },
    hp: VOLT.hp,
    mode: 'dormant',
    t: 0,
    invuln: 0,
    flash: 0,
    yaw: 0,
    last: 'idle',
    fade: 0,
    charge: 0,
    introFill: 0,
    strikes: [],
    marksPlaced: 0,
    fansFired: 0,
  };
}

export const bossCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + VOLT.centreY, z: b.pos.z });

/** Can be touched and shot (not warping, not in the intro, not dead). */
export function tangible(b: Boss): boolean {
  return b.mode === 'idle' || b.mode === 'orbs' || b.mode === 'strike';
}

const phase2 = (b: Boss) => b.hp <= VOLT.hp / 2;
const pick = <T,>(b: Boss, pair: readonly [T, T] | readonly T[]) => pair[phase2(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function startIntro(b: Boss): void {
  if (b.mode === 'dormant') setMode(b, 'intro');
}

export function damageBoss(b: Boss, amount: number): 'hit' | 'deflected' | 'killed' | 'ignored' {
  if (!tangible(b)) return 'ignored';
  if (b.invuln > 0 || amount <= 0) return 'deflected';
  b.hp = Math.max(0, b.hp - amount);
  b.invuln = VOLT.hitInvuln;
  b.flash = 0.12;
  if (b.hp > 0) return 'hit';
  setMode(b, 'dying');
  b.strikes = [];
  b.charge = 0;
  return 'killed';
}

/** Does his body (a standing cylinder) touch the player's box? */
export function bossTouches(b: Boss, playerBox: Box): boolean {
  if (!tangible(b)) return false;
  const cx = Math.max(playerBox.min.x, Math.min(b.pos.x, playerBox.max.x));
  const cz = Math.max(playerBox.min.z, Math.min(b.pos.z, playerBox.max.z));
  const overlapY = playerBox.min.y < b.pos.y + VOLT.height && playerBox.max.y > b.pos.y;
  return overlapY && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.7;
}

/** Somewhere to warp to: a random spot far enough from the player, or else the farthest. */
function warpTarget(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const d = (p: Vec3) => Math.hypot(p.x - feet.x, p.z - feet.z);
  const far = b.arena.filter((p) => d(p) >= VOLT.warpMinDist && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) > 2);
  if (far.length) return far[Math.floor(rng() * far.length)];
  return b.arena.reduce((a, p) => (d(p) > d(a) ? p : a), b.arena[0] ?? b.pos);
}

function chooseNext(b: Boss, rng: () => number): void {
  const pool = (['warpOut', 'orbs', 'strike', 'orbs'] as BossMode[]).filter((m) => m !== b.last);
  setMode(b, pool[Math.floor(rng() * pool.length)]);
  b.marksPlaced = 0;
  b.fansFired = 0;
}

function fan(b: Boss, chest: Vec3): EnemyShot[] {
  // From his raised right hand
  const right = { x: Math.cos(b.yaw), z: -Math.sin(b.yaw) };
  const hand = { x: b.pos.x + right.x * 0.7, y: b.pos.y + 2.1, z: b.pos.z + right.z * 0.7 };
  const dx = chest.x - hand.x, dy = chest.y - hand.y, dz = chest.z - hand.z;
  const flat = Math.hypot(dx, dz) || 1;
  const base = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, flat);
  const n = pick(b, VOLT.orbCount);
  const shots: EnemyShot[] = [];
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * VOLT.orbSpread;
    const s = VOLT.orbSpeed;
    shots.push({
      pos: { ...hand },
      vel: { x: Math.sin(a) * Math.cos(pitch) * s, y: Math.sin(pitch) * s, z: Math.cos(a) * Math.cos(pitch) * s },
      life: ENEMY_SHOT.life,
      look: 'orb',
      damage: VOLT.orbDamage,
    });
  }
  return shots;
}

export function stepBoss(b: Boss, dt: number, ctx: BossContext): BossOut {
  const out: BossOut = { shots: [], bolts: [], marked: false };
  b.t += dt;
  b.invuln = Math.max(0, b.invuln - dt);
  b.flash = Math.max(0, b.flash - dt);

  // Marks count down whatever he's doing now.
  for (let i = b.strikes.length - 1; i >= 0; i--) {
    const s = b.strikes[i];
    if (s.warn > 0) {
      s.warn -= dt;
      if (s.warn <= 0) {
        s.bolt = VOLT.boltShow;
        out.bolts.push(s);
      }
    } else {
      s.bolt -= dt;
      if (s.bolt <= 0) b.strikes.splice(i, 1);
    }
  }

  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (VOLT.introTime - 0.4)));
      if (b.t >= VOLT.introTime) setMode(b, 'idle');
      break;
    case 'idle':
      facePlayer();
      b.charge = Math.max(0, b.charge - dt * 2);
      if (b.t >= pick(b, VOLT.idleTime)) chooseNext(b, ctx.rng);
      break;
    case 'warpOut':
      b.fade = Math.max(0, 1 - b.t / VOLT.warpTime);
      if (b.t >= VOLT.warpTime) {
        const to = warpTarget(b, ctx.feet, ctx.rng);
        b.pos = { ...to };
        setMode(b, 'warpIn');
      }
      break;
    case 'warpIn':
      facePlayer();
      b.fade = Math.min(1, b.t / VOLT.warpTime);
      if (b.t >= VOLT.warpTime) setMode(b, 'idle');
      break;
    case 'orbs': {
      facePlayer();
      const charge = pick(b, VOLT.orbCharge);
      const fans = pick(b, VOLT.orbFans);
      const nextAt = charge + b.fansFired * 0.5;
      b.charge = Math.min(1, b.t / charge);
      if (b.fansFired < fans && b.t >= nextAt) {
        out.shots.push(...fan(b, ctx.chest));
        b.fansFired++;
      }
      if (b.fansFired >= fans && b.t >= charge + (fans - 1) * 0.5 + 0.4) setMode(b, 'idle');
      break;
    }
    case 'strike': {
      facePlayer();
      b.charge = 1;
      const marks = pick(b, VOLT.strikeMarks);
      const every = pick(b, VOLT.strikeEvery);
      if (b.marksPlaced < marks && b.t >= 0.3 + b.marksPlaced * every) {
        b.strikes.push({ pos: { ...ctx.feet }, warn: pick(b, VOLT.strikeWarn), bolt: 0 });
        b.marksPlaced++;
        out.marked = true;
      }
      if (b.marksPlaced >= marks && b.t >= 0.3 + (marks - 1) * every + 0.4) setMode(b, 'idle');
      break;
    }
    case 'dying':
      if (b.t >= VOLT.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}

/** Is the player under this bolt? (Jumping doesn't help: lightning is tall.) */
export function boltHits(s: Strike, feet: Vec3): boolean {
  return Math.hypot(feet.x - s.pos.x, feet.z - s.pos.z) < VOLT.strikeRadius && feet.y < s.pos.y + 4;
}
