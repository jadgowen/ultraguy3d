// The whole game state and one fixed step of it. Pure logic: main.ts feeds it input,
// draws what it holds, and plays the events it reports.
import { ALL_TOOLS, type ToolId } from './tools';
import { VERTEX, waveHits } from './vertex';
import { type Boss, VOLT, bossCentre, bossDef, bossRadius, bossTouches, boltHits, createBoss, damageBoss, startIntro, stepBoss, tangible } from './boss';
import { type Box, type Vec3, bodyBox, v3 } from './collision';
import { type Door, createDoor, doorSolid, stepDoor } from './doors';
import { type Enemy, type EnemyShot, DRONE, HOPPER, createEnemy, damageEnemy, recoil, stepEnemy, stepEnemyShot, touches } from './enemies';
import type { Block, Checkpoint, Level } from './level';
import { type Pickup, healAmount, placedPickup, rollDrop, stepPickup, touchesPlayer } from './pickups';
import { type PlayerState, bodyOf, createPlayer, eyeHeight, lookDir, stepPlayer } from './player';
import { type WatchState, createWatch, seesBox, stepWatch } from './culling';
import { BUBBLE, type BubbleBomb, createBubble, splashed, stepBubble } from './bubble';
import { type SparkRing, RING, createRing, ringMayHit, ringTouches, stepRing, throwRing } from './ring';
import { CHARGE, type ChargeLevel, type Hittable, SHOT, type Shot, aimFromMuzzle, assistTarget, chargeLevel, createShot, stepShot } from './shots';
import { type Arsenal, MAX_ENERGY, type WeaponId, createArsenal, cycled, energyOf, neediest, spend } from './weapons';

export const MAX_HP = 28;

/** Tools bosses give in the sequel (src/game/tools.ts). */
export { ALL_TOOLS, type ToolId };
/** The use button reaches this far, and he has to be facing it within this angle (radians). */
const USE_REACH = 3.6;
const USE_ANGLE = 0.9;
/** The cull group of VERTEX's tower floor, deleted when it slams through it. */
export const VERTEX_FLOOR = 'towerFloor';
export const PIT_DAMAGE = 7;
export const INVULN_TIME = 1.2; // after a hit, like the blinking in the 2D game
export const KNOCKBACK = { speed: 6, lift: 3.5, stun: 0.3 };
export const DEATH_TIME = 1.8;
export const CLEAR_TIME = 5; // the STAGE CLEAR moment before the stage starts over
export const VICTORY_TIME = 7; // after a boss: YOU GOT ... then STAGE CLEAR
const GOAL_REACH = 1.3;
const HEAL_TICK = 0.05; // health refills a bar at a time

/**
 * Third person: his cannon arm, from the right shoulder (this far out and below his eyes) to the
 * muzzle. Matches Ultraguy's model (public/models/hero.glb, from art/blender/ultraguy-v2.blend: the
 * 2D sprite's proportions put his shoulder at 1.12 m).
 */
export const THIRD_ARM = { side: 0.33, below: 0.43, reach: 0.81 };

/** The arm's muzzle relative to the eye, in view space (x right, y up, -z forward). */
export const MUZZLE_OFFSET = v3(0.2, -0.2, -0.65);

export interface SimInput {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpPressed: boolean;
  firePressed: boolean;
  /** The use button: talk to, or use, what's in front of him. */
  usePressed?: boolean;
  /** Fire is held down (charges the Ultra Gun). */
  fireHeld?: boolean;
  /** True only on the step the slide key went down. */
  slidePressed?: boolean;
}

export type SimEvent =
  | { type: 'fire' }
  | { type: 'jump' }
  | { type: 'airJump'; at: Vec3 }
  | { type: 'land'; speed: number }
  | { type: 'shotWall'; at: Vec3 }
  | { type: 'enemyHit'; at: Vec3 }
  | { type: 'enemyKilled'; at: Vec3; kind: Enemy['kind'] }
  | { type: 'enemyFire'; at: Vec3 }
  | { type: 'enemyShotWall'; at: Vec3 }
  | { type: 'hurt'; amount: number }
  | { type: 'pit' }
  | { type: 'died'; at: Vec3 }
  | { type: 'respawned' }
  | { type: 'pickup'; at: Vec3; big: boolean; kind: Pickup['kind'] }
  | { type: 'checkpoint' }
  | { type: 'cleared' }
  | { type: 'doorOpening'; index: number }
  | { type: 'doorClosing'; index: number }
  | { type: 'doorLocked'; index: number }
  | { type: 'stageClear' }
  | { type: 'restarted' }
  /** The STAGE CLEAR moment is over (when `restartAfterClear` is off): time to leave the stage. */
  | { type: 'stageDone' }
  | { type: 'bossIntro'; name: string }
  | { type: 'bossHit'; at: Vec3; weak: boolean }
  | { type: 'deflected'; at: Vec3 }
  | { type: 'bossDefeated'; at: Vec3; name: string; boss: Boss['kind'] }
  | { type: 'strikeMarked'; at: Vec3 }
  | { type: 'bolt'; at: Vec3 }
  | { type: 'weaponGot'; id: WeaponId }
  | { type: 'toolGot'; id: ToolId }
  /** VERTEX: hit the floor; a shockwave set off; slammed through the floor (it's being deleted). */
  | { type: 'vertexLand'; at: Vec3 }
  | { type: 'vertexWave'; at: Vec3 }
  | { type: 'vertexCrack'; at: Vec3 }
  | { type: 'weaponSwitched'; id: WeaponId }
  | { type: 'noEnergy' }
  | { type: 'ringUp' }
  | { type: 'ringThrown' }
  | { type: 'ringGone'; at: Vec3 }
  | { type: 'blocked'; at: Vec3 }
  | { type: 'charged'; level: ChargeLevel }
  | { type: 'chargeShot'; level: ChargeLevel }
  | { type: 'slide' }
  | { type: 'splash'; at: Vec3 }
  | { type: 'bubbleBurst'; at: Vec3 }
  /** A story trigger fired (see src/story/). */
  | { type: 'trigger'; id: string }
  /** A cull group was deleted from the world. */
  | { type: 'culled'; group: string; boxes: Box[] }
  /** A deleted group is back (VERTEX's floor, when you try the fight again). */
  | { type: 'restored'; group: string }
  /** Picked up one of the Creator's developer notes. */
  | { type: 'note'; id: string }
  /** Used something (talked to Rivet, the mission table...). */
  | { type: 'interact'; id: string };

export class Sim {
  player: PlayerState;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  enemyShots: EnemyShot[] = [];
  pickups: Pickup[] = [];
  doors: Door[] = [];
  boss: Boss | null = null;
  ring: SparkRing | null = null;
  bubbles: BubbleBomb[] = [];
  arsenal: Arsenal;
  hp = MAX_HP;
  /** Health still to tick in from capsules. */
  healing = 0;
  invuln = 0;
  /** >0 while the death sequence plays. */
  dying = 0;
  /** >0 while STAGE CLEAR shows. */
  winning = 0;
  checkpoint: Checkpoint;
  time = 0;
  /** Reported since the last drain(). */
  events: SimEvent[] = [];
  private fireCooldown = 0;
  /** Third-person view: shots come from Ultraguy's arm and aim along the camera's line. */
  thirdPerson = false;
  /** Where the third-person camera is (set by main each frame). */
  viewOrigin: Vec3 | null = null;
  /** After STAGE CLEAR: start the stage over (true), or report 'stageDone' and stop (false). */
  restartAfterClear = true;
  /** The stage is over and the game has moved on: nothing steps any more. */
  finished = false;
  /** Aim assist (phones): radians off the crosshair a target can be and still pull your shots. 0 = off. */
  aimAssist = 0;
  /** Seconds the Ultra Gun has been charging (fire held since the last press). */
  charge = 0;
  private charging = false;
  private healTimer = 0;
  private cleared = false;
  private solidsNow: Box[] = [];
  /** Tools he has (the Spring Boots give the double jump). */
  readonly tools: Set<ToolId>;
  /** Watched ground's state, by block. */
  readonly watch = new Map<Block, WatchState>();
  /** Cull groups deleted from the world. */
  readonly culled = new Set<string>();
  /** Groups to delete the moment nobody's looking at them. */
  private readonly cullPending = new Set<string>();
  /** Story triggers already fired. */
  readonly fired = new Set<string>();
  /** Developer notes picked up (here or in an earlier play). */
  readonly notesTaken: Set<string>;
  /** What the use button would use right now (null: nothing in reach). */
  useTarget: string | null = null;

  constructor(
    readonly level: Level,
    private readonly rng: () => number = Math.random,
    /** Boss weapons already won (from the save). */
    weapons: readonly WeaponId[] = [],
    /** Tools he has (default: everything so far, for the prototype stages) and notes already found. */
    opts: { tools?: readonly ToolId[]; notes?: readonly string[] } = {},
  ) {
    this.tools = new Set(opts.tools ?? ALL_TOOLS);
    this.notesTaken = new Set(opts.notes ?? []);
    for (const b of level.blocks) if (b.watched) this.watch.set(b, createWatch());
    this.arsenal = createArsenal(weapons);
    this.checkpoint = { area: null, spawn: level.spawn, yaw: level.spawnYaw };
    this.player = createPlayer(level.spawn, level.spawnYaw);
    this.resetActors();
  }

  /** Level blocks plus whatever part of each door is shut right now. */
  get solids(): readonly Box[] {
    return this.solidsNow;
  }

  private updateSolids(): void {
    this.solidsNow = this.level.blocks.filter((b) => !(b.group && this.culled.has(b.group)) && (!b.watched || this.watch.get(b)!.solid));
    for (const d of this.doors) {
      const b = doorSolid(d);
      if (b) this.solidsNow.push(b);
    }
  }

  get enemiesLeft(): number {
    return this.enemies.filter((e) => e.alive).length;
  }

  eye(): Vec3 {
    const p = this.player.pos;
    return { x: p.x, y: p.y + eyeHeight(this.player), z: p.z };
  }

  /** Point enemies aim at (low while you slide). */
  chest(): Vec3 {
    const p = this.player.pos;
    return { x: p.x, y: p.y + (this.player.slide > 0 ? 0.5 : 1.1), z: p.z };
  }

  drain(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private emit(e: SimEvent): void {
    this.events.push(e);
  }

  private resetActors(): void {
    this.enemies = this.level.enemies.map((s, i) => createEnemy(s, i * 1.7));
    this.pickups = this.level.pickups.map((p) => placedPickup(p.pos, p.big));
    this.doors = this.level.doors.map(createDoor);
    // A fresh go at VERTEX gets its tower floor back
    if (this.culled.delete(VERTEX_FLOOR)) this.emit({ type: 'restored', group: VERTEX_FLOOR });
    // Nothing comes back on ground that's been deleted
    const gone = this.level.blocks.filter((b) => b.group && this.culled.has(b.group));
    const over = (q: Vec3) => gone.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z);
    for (const e of this.enemies) if (over(e.pos)) e.alive = false;
    this.pickups = this.pickups.filter((k) => !over(k.pos));
    this.updateSolids();
    this.boss = this.level.boss ? createBoss(this.level.boss) : null;
    this.ring = null;
    this.bubbles = [];
    this.charging = false;
    this.charge = 0;
    this.shots = [];
    this.enemyShots = [];
    this.cleared = false;
  }

  /** What player shots and the ring can hit: enemies, then the boss (last). */
  private hittables(): Hittable[] {
    const list: Hittable[] = [...this.enemies];
    const b = this.boss;
    if (b) list.push({ pos: bossCentre(b), radius: bossRadius(b), alive: tangible(b) });
    return list;
  }

  equip(id: WeaponId): void {
    const a = this.arsenal;
    if (!a.owned.includes(id) || a.equipped === id) return;
    a.equipped = id;
    this.charging = false;
    this.charge = 0;
    if (this.ring) this.emit({ type: 'ringGone', at: { ...this.ring.pos } });
    this.ring = null;
    this.emit({ type: 'weaponSwitched', id });
  }

  cycleWeapon(step: number): void {
    this.equip(cycled(this.arsenal, step));
  }

  /** Damage from the player's weapons to an enemy. */
  private hitEnemy(e: Enemy, damage: number, at: Vec3): 'hit' | 'killed' | 'ignored' {
    const r = damageEnemy(e, damage);
    if (r === 'ignored') return r;
    this.emit({ type: 'enemyHit', at });
    if (r !== 'killed') return r;
    this.emit({ type: 'enemyKilled', at: { ...e.pos }, kind: e.kind });
    const drop = rollDrop(e.pos, this.rng, this.arsenal.owned.length > 1);
    if (drop) this.pickups.push(drop);
    return r;
  }

  /** Damage from the player's weapons to the boss. */
  private hitBoss(damage: number, weapon: WeaponId, at: Vec3): void {
    const b = this.boss!;
    const r = damageBoss(b, damage, weapon);
    if (r === 'ignored') return;
    if (r === 'deflected') this.emit({ type: 'deflected', at });
    if (r === 'hit' || r === 'weak') this.emit({ type: 'bossHit', at, weak: r === 'weak' });
    if (r === 'killed') {
      this.enemyShots = [];
      this.emit({ type: 'bossDefeated', at: bossCentre(b), name: bossDef(b).name, boss: b.kind });
    }
  }

  private placeAtCheckpoint(): void {
    const cp = this.checkpoint;
    const p = this.player;
    p.pos = { ...cp.spawn };
    p.vel = v3();
    p.yaw = cp.yaw;
    p.pitch = 0;
    p.stun = 0;
  }

  /** Takes damage unless blinking. `from` is where the hit came from, for knockback. */
  hurt(amount: number, from: Vec3 | null, ignoreInvuln = false): void {
    if (this.dying > 0) return;
    if (this.invuln > 0 && !ignoreInvuln) return;
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = INVULN_TIME;
    this.healing = 0;
    this.emit({ type: 'hurt', amount });
    const p = this.player;
    if (from) {
      let dx = p.pos.x - from.x, dz = p.pos.z - from.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      p.vel.x = dx * KNOCKBACK.speed;
      p.vel.z = dz * KNOCKBACK.speed;
      p.vel.y = Math.max(p.vel.y, KNOCKBACK.lift);
      p.grounded = false;
      p.jumping = false;
      p.stun = KNOCKBACK.stun;
    }
    if (this.hp === 0) {
      this.dying = DEATH_TIME;
      this.emit({ type: 'died', at: this.chest() });
    }
  }

  private respawnAfterDeath(): void {
    this.hp = MAX_HP;
    this.healing = 0;
    this.invuln = INVULN_TIME;
    this.resetActors();
    this.placeAtCheckpoint();
    this.emit({ type: 'respawned' });
  }

  /** Deletes a cull group from the world the moment nothing of it is in view (now, if it isn't). */
  cullWhenUnseen(group: string): void {
    if (!this.culled.has(group)) this.cullPending.add(group);
  }

  /** Deletes a cull group from the world now. */
  cullGroup(group: string): void {
    if (this.culled.has(group)) return;
    this.cullPending.delete(group);
    this.culled.add(group);
    const boxes = this.level.blocks.filter((b) => b.group === group);
    // Whatever stood on it goes with it
    const over = (q: Vec3) => boxes.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z);
    for (const e of this.enemies) if (e.alive && over(e.pos)) e.alive = false;
    this.pickups = this.pickups.filter((k) => !over(k.pos));
    this.emit({ type: 'culled', group, boxes });
    this.updateSolids();
  }

  /** CULL's rules each step: watched ground comes and goes with his gaze; pending groups go when unwatched. */
  private updateCulling(dt: number): void {
    const eye = this.eye();
    const look = lookDir(this.player.yaw, this.player.pitch);
    const box = bodyBox(this.player.pos, bodyOf(this.player));
    let changed = false;
    for (const [b, w] of this.watch) {
      const inside = box.min.x < b.max.x && box.max.x > b.min.x && box.min.y < b.max.y && box.max.y > b.min.y && box.min.z < b.max.z && box.max.z > b.min.z;
      if (stepWatch(w, seesBox(eye, look, b), dt, inside)) changed = true;
    }
    if (changed) this.updateSolids();
    for (const g of this.cullPending) {
      const blocks = this.level.blocks.filter((b) => b.group === g);
      if (!blocks.some((b) => seesBox(eye, look, b))) this.cullGroup(g);
    }
  }

  /** Triggers he's walked into, notes he's touched, and what the use button would use. */
  private updateStory(input: SimInput): void {
    const p = this.player.pos;
    const inBox = (a: Box) => p.x > a.min.x && p.x < a.max.x && p.y > a.min.y && p.y < a.max.y && p.z > a.min.z && p.z < a.max.z;
    for (const t of this.level.triggers ?? []) {
      if (this.fired.has(t.id) || !t.areas.some(inBox)) continue;
      this.fired.add(t.id);
      this.emit({ type: 'trigger', id: t.id });
    }
    const chest = this.chest();
    for (const n of this.level.notes ?? []) {
      if (this.notesTaken.has(n.id)) continue;
      if (Math.hypot(n.pos.x - chest.x, n.pos.y - chest.y, n.pos.z - chest.z) < 1.1) {
        this.notesTaken.add(n.id);
        this.emit({ type: 'note', id: n.id });
      }
    }
    // The use button: the nearest thing within reach that he's facing
    const fx = -Math.sin(this.player.yaw), fz = -Math.cos(this.player.yaw);
    let best: { id: string; d: number } | null = null;
    // Things to use, and characters to talk to
    for (const it of [...(this.level.interacts ?? []), ...(this.level.npcs ?? [])]) {
      const dx = it.pos.x - p.x, dz = it.pos.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > USE_REACH || (d > 0.4 && (dx * fx + dz * fz) / d < Math.cos(USE_ANGLE))) continue;
      if (!best || d < best.d) best = { id: it.id, d };
    }
    this.useTarget = best?.id ?? null;
    if (input.usePressed && this.useTarget) this.emit({ type: 'interact', id: this.useTarget });
  }

  /** The whole stage again from the start (after STAGE CLEAR, or from the pause menu). */
  restartStage(): void {
    this.fired.clear();
    this.culled.clear();
    this.cullPending.clear();
    for (const w of this.watch.values()) Object.assign(w, createWatch());
    this.dying = 0;
    this.winning = 0;
    for (const w of this.arsenal.owned) this.arsenal.energy[w] = MAX_ENERGY;
    this.checkpoint = { area: null, spawn: this.level.spawn, yaw: this.level.spawnYaw };
    this.hp = MAX_HP;
    this.healing = 0;
    this.invuln = 0;
    this.resetActors();
    this.placeAtCheckpoint();
    this.emit({ type: 'respawned' });
    this.emit({ type: 'restarted' }); // after, so its banner wins
  }

  /**
   * Where aiming starts. First person: your eye. Third person: the point on the camera's line level
   * with Ultraguy's head, so the crosshair picks what's in front of him, never something between
   * him and the camera.
   */
  aimFrom(): Vec3 {
    const head = this.eye();
    const cam = this.viewOrigin;
    if (!this.thirdPerson || !cam) return head;
    const look = lookDir(this.player.yaw, this.player.pitch);
    const k = (head.x - cam.x) * look.x + (head.y - cam.y) * look.y + (head.z - cam.z) * look.z;
    return { x: cam.x + look.x * k, y: cam.y + look.y * k, z: cam.z + look.z * k };
  }

  private muzzle(): Vec3 {
    const { yaw, pitch } = this.player;
    if (this.thirdPerson) {
      // His arm cannon: from his right shoulder, reaching along the aim.
      const look = lookDir(yaw, pitch);
      const p = this.player.pos;
      const sh = { x: p.x + Math.cos(yaw) * THIRD_ARM.side, y: p.y + eyeHeight(this.player) - THIRD_ARM.below, z: p.z - Math.sin(yaw) * THIRD_ARM.side };
      return { x: sh.x + look.x * THIRD_ARM.reach, y: sh.y + look.y * THIRD_ARM.reach, z: sh.z + look.z * THIRD_ARM.reach };
    }
    const o = MUZZLE_OFFSET;
    // view space -> world: pitch about X, then yaw about Y (camera order YXZ)
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const y1 = o.y * cp - o.z * sp;
    const z1 = o.y * sp + o.z * cp;
    const eye = this.eye();
    return { x: eye.x + o.x * cy + z1 * sy, y: eye.y + y1, z: eye.z - o.x * sy + z1 * cy };
  }

  get chargeLevel(): ChargeLevel {
    return this.charging ? chargeLevel(this.charge) : 0;
  }

  /** The top of the water at this spot (or the spot's own height if it's dry). */
  waterSurfaceAt(at: Vec3): number {
    const w = this.level.water.find((b) => at.x > b.min.x && at.x < b.max.x && at.z > b.min.z && at.z < b.max.z);
    return w ? w.max.y : at.y;
  }

  /** Where you're aiming: straight along your view, or (with aim assist) at the target near the crosshair. */
  aim(): Vec3 {
    const look = lookDir(this.player.yaw, this.player.pitch);
    if (this.aimAssist <= 0) return look;
    return assistTarget(this.aimFrom(), look, this.aimAssist, this.solids, this.hittables()) ?? look;
  }

  /** Is a target near the crosshair? (Phones slow looking over one, so it's easier to stay on.) */
  onTarget(maxAngle: number): boolean {
    return assistTarget(this.aimFrom(), lookDir(this.player.yaw, this.player.pitch), maxAngle, this.solids, this.hittables()) !== null;
  }

  private fire(level: ChargeLevel = 0): void {
    if (this.arsenal.equipped === 'spark') return this.fireSpark();
    if (this.arsenal.equipped === 'bubble') return this.fireBubble();
    // Charged shots don't wait: letting go always fires.
    if (level === 0 && (this.fireCooldown > 0 || this.shots.length >= SHOT.maxOnScreen)) return;
    const from = this.aimFrom();
    const look = this.aim();
    let m = this.muzzle();
    // Hugging a wall? The muzzle may be inside it: fire from the head instead.
    if (this.solids.some((s) => m.x > s.min.x && m.x < s.max.x && m.y > s.min.y && m.y < s.max.y && m.z > s.min.z && m.z < s.max.z)) m = this.eye();
    this.shots.push(createShot(m, aimFromMuzzle(from, look, m, this.solids, this.hittables()), level));
    this.fireCooldown = SHOT.cooldown;
    this.emit({ type: 'fire' });
    if (level > 0) this.emit({ type: 'chargeShot', level });
  }

  /** Fire pressed, held and let go: a plain shot on the press, a charged one on release. */
  private handleFire(input: SimInput, dt: number): void {
    if (input.firePressed) {
      this.fire();
      this.charge = 0;
      this.charging = this.arsenal.equipped === 'buster';
      return;
    }
    if (!this.charging) return;
    if (input.fireHeld) {
      const before = chargeLevel(this.charge);
      this.charge += dt;
      const now = chargeLevel(this.charge);
      if (now > before) this.emit({ type: 'charged', level: now });
      return;
    }
    const level = chargeLevel(this.charge);
    this.charging = false;
    this.charge = 0;
    if (level > 0) this.fire(level);
  }

  private fireBubble(): void {
    if (this.fireCooldown > 0 || this.bubbles.length >= BUBBLE.maxOnScreen) return;
    if (!spend(this.arsenal)) {
      this.emit({ type: 'noEnergy' });
      return;
    }
    const look = this.aim();
    const c = this.chest();
    this.bubbles.push(createBubble({ x: c.x + look.x * 0.6, y: c.y, z: c.z + look.z * 0.6 }, look));
    this.fireCooldown = 0.25;
    this.emit({ type: 'fire' });
  }

  /** Bubble Bombs bounce along, and burst on what they touch: everything close by gets splashed. */
  private updateBubbles(dt: number): void {
    const targets = this.hittables();
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!stepBubble(b, dt, this.solids, targets, this.level.water)) continue;
      this.bubbles.splice(i, 1);
      this.emit({ type: 'bubbleBurst', at: { ...b.pos } });
      for (const k of splashed(b.pos, targets)) {
        if (k < this.enemies.length) this.hitEnemy(this.enemies[k], BUBBLE.damage, { ...b.pos });
        else this.hitBoss(BUBBLE.damage, 'bubble', { ...b.pos });
      }
    }
  }

  private fireSpark(): void {
    if (this.fireCooldown > 0) return;
    this.fireCooldown = 0.2;
    if (!this.ring) {
      if (!spend(this.arsenal)) {
        this.emit({ type: 'noEnergy' });
        return;
      }
      this.ring = createRing(this.chest());
      this.emit({ type: 'ringUp' });
      this.emit({ type: 'fire' });
    } else if (this.ring.mode === 'orbit') {
      const look = this.aim();
      const c = this.chest();
      throwRing(this.ring, { x: c.x + look.x * 0.5, y: c.y + look.y * 0.5, z: c.z + look.z * 0.5 }, look);
      this.emit({ type: 'ringThrown' });
      this.emit({ type: 'fire' });
    }
  }

  /** The Spark Ring: moves, zaps what it touches, eats enemy shots. */
  private updateRing(dt: number): void {
    const r = this.ring;
    if (!r) return;
    const end = stepRing(r, dt, this.chest(), this.solids);
    if (end) {
      this.ring = null;
      this.emit({ type: 'ringGone', at: { ...r.pos } });
      return;
    }
    for (const e of this.enemies) {
      if (e.alive && ringTouches(r, e.pos, e.radius) && ringMayHit(r, e)) this.hitEnemy(e, RING.damage, { ...e.pos });
    }
    const b = this.boss;
    if (b && tangible(b) && ringTouches(r, bossCentre(b), bossRadius(b)) && ringMayHit(r, b)) this.hitBoss(RING.damage, 'spark', bossCentre(b));
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      if (!ringTouches(r, s.pos, 0.2)) continue;
      this.enemyShots.splice(i, 1);
      this.emit({ type: 'blocked', at: { ...s.pos } });
    }
  }

  /** The boss is beaten: win its weapon, then STAGE CLEAR. */
  private victory(): void {
    const a = this.arsenal;
    const def = bossDef(this.boss!);
    const w = def.reward;
    if (w) {
      if (!a.owned.includes(w)) {
        a.owned.push(w);
        a.energy[w] = MAX_ENERGY;
      }
      this.emit({ type: 'weaponGot', id: w });
    }
    if (def.tool) {
      this.tools.add(def.tool);
      this.emit({ type: 'toolGot', id: def.tool });
    }
    this.emit({ type: 'stageClear' });
    this.winning = VICTORY_TIME;
    this.ring = null;
    this.player.vel = v3();
  }

  step(input: SimInput, dt: number): void {
    this.time += dt;

    if (this.dying > 0) {
      this.dying -= dt;
      if (this.dying <= 0) {
        this.dying = 0;
        this.respawnAfterDeath();
      }
      return;
    }
    if (this.finished) return;
    if (this.winning > 0) {
      this.winning -= dt;
      if (this.winning <= 0) {
        this.winning = 0;
        if (this.restartAfterClear) this.restartStage();
        else {
          this.finished = true;
          this.emit({ type: 'stageDone' });
        }
      }
      return;
    }

    this.invuln = Math.max(0, this.invuln - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    const p = this.player;
    const solids = this.solids;

    // Player
    const ev = stepPlayer(p, input, dt, solids, undefined, this.level.water);
    if (ev.splash) this.emit({ type: 'splash', at: { x: p.pos.x, y: this.waterSurfaceAt(p.pos), z: p.pos.z } });
    if (ev.slid) this.emit({ type: 'slide' });
    if (ev.jumped) this.emit({ type: 'jump' });
    if (ev.airJumped) this.emit({ type: 'airJump', at: { ...p.pos } });
    if (ev.landed) this.emit({ type: 'land', speed: ev.landSpeed });

    if (p.grounded) {
      for (const cp of this.level.checkpoints) {
        const a = cp.area;
        if (cp === this.checkpoint || !a) continue;
        if (p.pos.x > a.min.x && p.pos.x < a.max.x && p.pos.y > a.min.y && p.pos.y < a.max.y && p.pos.z > a.min.z && p.pos.z < a.max.z) {
          this.checkpoint = cp;
          this.emit({ type: 'checkpoint' });
        }
      }
    }

    this.player.maxAirJumps = this.tools.has('springBoots') ? 1 : 0;
    this.updateCulling(dt);
    this.updateStory(input);

    // Doors
    let doorsMoved = false;
    this.doors.forEach((d, index) => {
      const before = d.open;
      const ev = stepDoor(d, dt, p.pos);
      if (d.open !== before) doorsMoved = true;
      if (ev === 'opening') this.emit({ type: 'doorOpening', index });
      if (ev === 'closing') this.emit({ type: 'doorClosing', index });
      if (ev === 'locked') this.emit({ type: 'doorLocked', index });
    });
    if (doorsMoved) this.updateSolids();

    const goal = this.level.goal;
    if (goal) {
      const c = this.chest();
      if (Math.hypot(c.x - goal.x, c.y - goal.y, c.z - goal.z) < GOAL_REACH) {
        this.winning = CLEAR_TIME;
        p.vel = v3();
        this.emit({ type: 'stageClear' });
        return;
      }
    }

    if (p.pos.y < this.level.killY) {
      this.emit({ type: 'pit' });
      this.hurt(PIT_DAMAGE, null, true);
      this.placeAtCheckpoint();
      if (this.dying > 0) return;
    }

    this.handleFire(input, dt);

    // Player shots
    const targets = this.hittables();
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      const hit = stepShot(shot, dt, solids, targets);
      if (!hit) continue;
      const damage = CHARGE.damage[shot.level];
      let pierce = false;
      if (hit.kind === 'wall') this.emit({ type: 'shotWall', at: hit.point });
      if (hit.kind === 'target') {
        if (hit.index < this.enemies.length) {
          // A full charge blasts straight through anything it destroys.
          pierce = this.hitEnemy(this.enemies[hit.index], damage, hit.point) === 'killed' && shot.level === 2;
        } else this.hitBoss(damage, 'buster', hit.point);
      }
      if (!pierce) this.shots.splice(i, 1);
    }
    this.updateRing(dt);
    this.updateBubbles(dt);

    // Boss
    const b = this.boss;
    if (b) {
      if (b.mode === 'dormant' && this.doors.some((d) => d.state === 'locked')) {
        startIntro(b);
        this.emit({ type: 'bossIntro', name: bossDef(b).name });
      }
      const wasDying = b.mode === 'dying';
      const out = stepBoss(b, dt, { feet: p.pos, chest: this.chest(), rng: this.rng });
      for (const s of out.shots) {
        this.enemyShots.push(s);
        this.emit({ type: 'enemyFire', at: { ...s.pos } });
      }
      if (out.marked) this.emit({ type: 'strikeMarked', at: { ...b.strikes[b.strikes.length - 1].pos } });
      for (const bolt of out.bolts) {
        this.emit({ type: 'bolt', at: { ...bolt.pos } });
        if (boltHits(bolt, p.pos)) this.hurt(VOLT.strikeDamage, bolt.pos);
      }
      const vo = out.vertex;
      if (vo && b.vertex) {
        if (vo.landed) this.emit({ type: 'vertexLand', at: vo.landed });
        if (vo.wave) this.emit({ type: 'vertexWave', at: vo.wave });
        if (vo.crack) {
          // The floor of the tower goes, all but the ledge round it: it bounces off the water now
          this.emit({ type: 'vertexCrack', at: { ...b.pos } });
          this.cullGroup(VERTEX_FLOOR);
          // From now on it skips off the water in the tank, inside its edges
          const tank = this.level.water.find((w) => {
            const c = this.level.boss!.pos;
            return c.x > w.min.x && c.x < w.max.x && c.z > w.min.z && c.z < w.max.z;
          });
          if (tank) {
            const r = VERTEX.radius;
            b.vertex.floorY = tank.max.y;
            b.vertex.min = { x: tank.min.x + r, z: tank.min.z + r };
            b.vertex.max = { x: tank.max.x - r, z: tank.max.z - r };
          }
        }
        for (const w of b.vertex.waves) {
          if (waveHits(w, p.pos)) {
            w.hit = true;
            this.hurt(VERTEX.waveDamage, w.centre);
          }
        }
      }
      if (bossTouches(b, bodyBox(p.pos, bodyOf(p)))) this.hurt(bossDef(b).contactDamage, b.pos);
      if (wasDying && b.mode === 'dead') this.victory();
      if (this.winning > 0) return;
    }

    // Enemies
    const ctx = { target: this.chest(), solids, time: this.time, killY: this.level.killY, rng: this.rng };
    const pbox = bodyBox(p.pos, bodyOf(p));
    for (const e of this.enemies) {
      const shot = stepEnemy(e, dt, ctx);
      if (shot) {
        this.enemyShots.push(shot);
        this.emit({ type: 'enemyFire', at: { ...shot.pos } });
      }
      if (touches(e, pbox)) {
        const blinking = this.invuln > 0;
        this.hurt(e.kind === 'hopper' ? HOPPER.contactDamage : DRONE.shotDamage, e.pos);
        if (!blinking) recoil(e, p.pos);
      }
    }

    // Enemy shots
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      const r = stepEnemyShot(s, dt, solids, bodyBox(p.pos, bodyOf(p)));
      if (!r) continue;
      this.enemyShots.splice(i, 1);
      if (r === 'player') this.hurt(s.damage ?? DRONE.shotDamage, s.pos);
      if (r === 'wall') this.emit({ type: 'enemyShotWall', at: s.pos });
    }

    // Pickups
    const box = bodyBox(p.pos, bodyOf(p));
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      if (!stepPickup(k, dt, solids, this.level.killY)) {
        this.pickups.splice(i, 1);
        continue;
      }
      if (this.dying === 0 && touchesPlayer(k, box)) {
        this.pickups.splice(i, 1);
        this.emit({ type: 'pickup', at: k.pos, big: k.big, kind: k.kind });
        if (k.kind === 'health') this.healing += healAmount(k);
        else {
          const a = this.arsenal;
          const w = a.equipped !== 'buster' && energyOf(a) < MAX_ENERGY ? a.equipped : neediest(a);
          if (w) a.energy[w] = Math.min(MAX_ENERGY, energyOf(a, w) + healAmount(k));
        }
      }
    }

    // Health ticks in a bar at a time
    if (this.healing > 0) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healTimer = HEAL_TICK;
        if (this.hp < MAX_HP) this.hp++;
        this.healing = this.hp < MAX_HP ? this.healing - 1 : 0;
      }
    }

    if (!this.cleared && this.enemiesLeft === 0 && this.enemies.length > 0) {
      this.cleared = true;
      this.emit({ type: 'cleared' });
    }
  }
}
