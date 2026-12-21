// Mission 9: CULL. The way to the middle of everything, and CULL itself: only ever where you aren't
// looking; solid only while it's doing something (shooting, striking, caught) or held in Pip's net, which
// Pip throws once it's locked on while you kept your eyes off CULL; beaten, it's the end.
import { describe, expect, it } from 'vitest';
import { BOSS_TOUGHNESS, damageBoss } from '../src/game/boss';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { CULL, HOLLOWS, cullCentre, cullShown, cullTangible } from '../src/game/cull';
import { ECHO, FULL, STARE } from '../src/game/cullFull';
import { HOLLOW, createEnemy } from '../src/game/enemies';
import { DROPPED, FIELD_MIDDLE, TILE_GROUP, VOID, WALL_GROUP, tileSolid } from '../src/game/cullArena';
import { type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS } from '../src/game/tools';
import { ARENA, BLIND, BLIND_DECK, COVER, DEPTH_WALL, GUN_POSTS, HANG, HIGH, LAYER_ANCHOR, LAYER_WALL, LEDGE, MIP_GAP, MIP_LANDING, MIP_START, MIPS, MISSION9, OCCLUDERS } from '../src/levels/mission9';
import { LINE, clearLine } from '../src/game/line';
import { CHAPTERS, MISSIONS } from '../src/levels/index';
import { ENDING_CRAWL, HAULER, MISSION9 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: readonly string[] = ALL_TOOLS, rng: () => number = () => 0.5) {
  const sim = new Sim(MISSION9, rng, [], { tools: tools as never });
  for (const e of sim.enemies) e.alive = false;
  return sim;
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}, each?: () => void) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.();
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** Turns the player to look at a point (flat). */
function face(sim: Sim, at: Vec3) {
  const p = sim.player.pos;
  sim.player.yaw = Math.atan2(-(at.x - p.x), -(at.z - p.z));
  sim.player.pitch = 0;
}
/** Turns the player to look straight away from a point. */
function faceAway(sim: Sim, at: Vec3) {
  const p = sim.player.pos;
  sim.player.yaw = Math.atan2(at.x - p.x, at.z - p.z);
  sim.player.pitch = 0;
}

/** Stands you on a tile of the broken field (by its slot). */
function onTile(sim: Sim, col: number, row: number) {
  const t = sim.arena!.tiles.find((k) => k.col === col && k.row === row && !k.dropped)!;
  sim.player.pos = v3(t.at.x, t.at.y, t.at.z);
  sim.player.vel = v3();
  return t;
}

const solidAt = (boxes: readonly Box[], p: Vec3) => boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);

describe('the way to the middle', () => {
  it('every checkpoint is on solid ground, and the arena is wide', () => {
    for (const cp of MISSION9.checkpoints) expect(solidAt(MISSION9.blocks, v3(cp.spawn.x, cp.spawn.y - 0.5, cp.spawn.z))).toBe(true);
    expect(ARENA.x1 - ARENA.x0).toBeGreaterThanOrEqual(30);
  });

  it('the depth buffer: a glitch wall only the Clip Dash gets through', () => {
    for (const has of [true, false]) {
      const sim = mission(has ? undefined : ALL_TOOLS.filter((t) => t !== 'clipDash'));
      sim.player.pos = v3(0, 0, DEPTH_WALL.max.z + 2.5);
      sim.player.yaw = 0;
      run(sim, 0.3);
      run(sim, 0.08, { jumpPressed: true, jumpHeld: true });
      run(sim, DT, { slidePressed: true, jumpHeld: true });
      run(sim, 0.8, { moveZ: 1 });
      if (has) expect(sim.player.pos.z).toBeLessThan(DEPTH_WALL.min.z);
      else expect(sim.player.pos.z).toBeGreaterThan(DEPTH_WALL.max.z);
    }
  });

  it('the striped wall up to the next layer can be climbed', () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, LAYER_WALL.max.z + 2);
    sim.player.yaw = 0;
    run(sim, 2.5, { moveZ: 1 });
    expect(sim.player.pos.y).toBeCloseTo(HIGH, 1);
    expect(sim.player.pos.z).toBeLessThan(LAYER_WALL.min.z);
  });

  it("the gap: too wide to jump, but its anchor's in the Ray Line's reach from the layer", () => {
    const eye = v3(0, HIGH + 1.55, -59);
    expect(Math.hypot(LAYER_ANCHOR.x - eye.x, LAYER_ANCHOR.y - eye.y, LAYER_ANCHOR.z - eye.z)).toBeLessThan(LINE.range);
    expect(clearLine(eye, LAYER_ANCHOR, MISSION9.blocks)).toBe(true);
    // Ground under where it lets go
    expect(solidAt(MISSION9.blocks, v3(LAYER_ANCHOR.x, HIGH - 0.5, LAYER_ANCHOR.z + 1))).toBe(true);
  });

  it('the hang: jump up to the striped ceiling, hold on, and go hand over hand to the ledge', () => {
    const sim = mission();
    sim.player.pos = v3(0, HIGH, -72);
    sim.player.yaw = 0;
    run(sim, 0.2);
    run(sim, DT, { jumpPressed: true, jumpHeld: true });
    run(sim, 0.6, { jumpHeld: true });
    // Hand over hand till over the ledge, then let go
    for (let i = 0; i < 600 && sim.player.pos.z > (LEDGE.min.z + LEDGE.max.z) / 2; i++) sim.step({ ...idle, jumpHeld: true, moveZ: 1 }, DT);
    expect(sim.player.pos.y).toBeGreaterThan(HIGH + 1); // (still up there: hanging)
    run(sim, 1);
    expect(sim.player.pos.y).toBeCloseTo(LEDGE.max.y, 1);
    expect(sim.player.pos.z).toBeLessThan(LEDGE.max.z);
    expect(HANG.max.z).toBeGreaterThan(-73);
  });

  it('the lens wall can be climbed (Gravity Boots) to the door', () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, MIP_START + 13 + 2 + 4);
    sim.player.yaw = 0;
    run(sim, 3, { moveZ: 1 });
    expect(sim.player.pos.y).toBeGreaterThanOrEqual(HIGH - 0.01);
    expect(sim.player.pos.z).toBeLessThan(MIP_START + 13);
  });
});

describe('CULL', () => {
  /** Into its hall, through the cinematic (the hall broken), CULL gone into hiding. */
  function fight(rng?: () => number) {
    const sim = mission(undefined, rng);
    sim.player.pos = v3(0, 6, ARENA.z1 + 2);
    sim.player.yaw = 0;
    let ev = run(sim, 0.8, { moveZ: 1 });
    ev = [...ev, ...run(sim, 0.4)];
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'CULL' });
    expect(sim.cinema).toBe(true);
    ev = run(sim, VOID.cine.end + 0.1);
    expect(ev.some((e) => e.type === 'cullGone')).toBe(true); // it shows itself once, then it isn't there
    expect(sim.arena!.broken).toBe(true);
    onTile(sim, 3, 3);
    return sim;
  }


  it('comes back behind you; a glance past it is not enough, but look at it and it is gone', () => {
    const sim = fight();
    const b = sim.boss!;
    sim.player.yaw = 0;
    const hold = () => {
      sim.invuln = 10;
      b.cull!.cooldown = 10; // (no net: just its hiding)
    };
    for (let i = 0; i < 480 && b.mode !== 'idle'; i++) run(sim, DT, {}, hold);
    run(sim, 0.4, {}, hold);
    // Behind: the far side of you from where you look (-Z)
    expect(b.pos.z).toBeGreaterThan(sim.player.pos.z);
    expect(b.mode).toBe('idle');
    expect(cullShown(b)).toBe(true);
    expect(cullTangible(b)).toBe(false); // stalking: not quite there
    // A sweep of the view past it: still there
    const yaw = sim.player.yaw;
    face(sim, cullCentre(b));
    let ev = run(sim, DT * 3);
    expect(ev.some((e) => e.type === 'cullGone')).toBe(false);
    sim.player.yaw = yaw;
    run(sim, 0.1);
    // A proper look: gone
    face(sim, cullCentre(b));
    ev = run(sim, CULL.seenTime + 0.05);
    expect(ev.some((e) => e.type === 'cullGone')).toBe(true);
    expect(b.mode).toBe('warpOut');
  });

  it("Pip locks on while you don't look; full, its net holds CULL: solid, seen, open, till it tears free", () => {
    const sim = fight();
    const b = sim.boss!;
    sim.player.yaw = 0;
    const ev = [];
    let lockBeeps = 0;
    for (let i = 0; i < 1200 && (b.mode as string) !== 'netted'; i++) {
      const e = run(sim, DT, {}, () => { sim.invuln = 10; });
      lockBeeps += e.filter((x) => x.type === 'cullBeep' && (x as { lock: number }).lock > 0).length;
      ev.push(...e);
    }
    expect(b.mode).toBe('netted');
    expect(ev.some((e) => e.type === 'cullNetted')).toBe(true);
    expect(lockBeeps).toBeGreaterThan(2); // Pip's beeps, quickening
    expect(cullTangible(b)).toBe(true);
    // Turn round and look: it stays, and it can be hit
    face(sim, cullCentre(b));
    run(sim, 0.3, {}, () => { sim.invuln = 10; });
    expect(b.mode).toBe('netted');
    b.invuln = 0;
    const hp = b.hp;
    expect(damageBoss(b, 2, 'buster', cullCentre(b))).toBe('hit');
    expect(b.hp).toBeCloseTo(hp - 2 * BOSS_TOUGHNESS);
    // Then it tears free, and Pip's net needs a moment
    const after = run(sim, CULL.netTime[0], {}, () => { sim.invuln = 10; });
    expect(after.some((e) => e.type === 'cullFree')).toBe(true);
    expect(b.cull!.cooldown).toBeGreaterThan(0);
    expect(b.cull!.lock).toBe(0);
  });

  it('looking at it spoils the lock: it goes, and Pip loses some of its lock', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'idle';
    b.t = 0;
    b.fade = 1;
    b.cull!.lock = 0.6;
    b.pos = v3(sim.player.pos.x, 6, sim.player.pos.z - 6);
    face(sim, cullCentre(b));
    run(sim, CULL.seenTime + 0.05, {}, () => { sim.invuln = 10; });
    expect(b.mode).toBe('warpOut');
    expect(b.cull!.lock).toBeLessThan(0.4);
  });

  it('while it shoots it has to be somewhere: solid, looked at or not, and the shots come', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'volley';
    b.t = 0;
    b.cull!.fired = 0;
    b.pos = v3(sim.player.pos.x, 6, sim.player.pos.z - 8);
    face(sim, cullCentre(b));
    run(sim, CULL.volleyWind[0] + 0.1, {}, () => { sim.invuln = 10; });
    expect(b.mode).toBe('volley'); // looked at, and still there
    expect(cullTangible(b)).toBe(true);
    expect(sim.enemyShots.some((s) => s.look === 'void')).toBe(true);
    expect(damageBoss(b, 2, 'buster', cullCentre(b))).toBe('hit');
  });

  /** From half health, coming for you from behind (you looking the other way). */
  function lunge(hp: number, netReady: boolean) {
    const sim = fight();
    const b = sim.boss!;
    b.hp = hp;
    b.mode = 'lunge';
    b.t = 0;
    b.fade = 1;
    b.cull!.cooldown = netReady ? 0 : 10;
    b.cull!.lock = 0;
    const t = onTile(sim, 3, 3);
    b.pos = v3(t.at.x, 6, t.at.z + 12);
    faceAway(sim, b.pos);
    return { sim, b };
  }

  it('from half health it comes for you from behind; with the net ready, Pip catches it right there', () => {
    const { sim, b } = lunge(CULL.hp / 2, true);
    const ev = run(sim, 1.5, {}, () => { sim.invuln = 10; });
    expect(ev.some((e) => e.type === 'cullNetted')).toBe(true);
    expect(ev.some((e) => e.type === 'cullStrike')).toBe(false);
    expect(Math.hypot(b.pos.x - sim.player.pos.x, b.pos.z - sim.player.pos.z)).toBeLessThan(CULL.reach);
  });

  it("with Pip's net reloading it winds up instead: Pip screams; turn and hit it, and it's caught", () => {
    const { sim, b } = lunge(CULL.hp / 2, false);
    const ev = [];
    for (let i = 0; i < 240 && (b.mode as string) !== 'strike'; i++) ev.push(...run(sim, DT, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; }));
    expect(ev.some((e) => e.type === 'cullWindup' && (e as { what: string }).what === 'strike')).toBe(true);
    ev.push(...run(sim, 0.3, {}, () => { sim.invuln = 10; }));
    expect(ev.some((e) => e.type === 'cullBeep' && (e as { urgent: boolean }).urgent)).toBe(true);
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster', cullCentre(b))).toBe('hit');
    expect(b.mode).toBe('dazed');
    expect(run(sim, DT).some((e) => e.type === 'cullCaught')).toBe(true);
  });

  it("net reloading and left alone, the strike lands; looked at on the way in, it's gone instead", () => {
    for (const look of [false, true]) {
      const { sim, b } = lunge(CULL.lastPhase, false);
      if (look) face(sim, cullCentre(b));
      sim.invuln = 0;
      const hp = sim.hp + sim.shell;
      const ev = run(sim, 2.2, {}, () => { b.cull!.cooldown = 10; });
      if (look) {
        expect(ev.some((e) => e.type === 'cullGone')).toBe(true);
        expect(ev.some((e) => e.type === 'cullStrike')).toBe(false);
      } else {
        expect(ev.find((e) => e.type === 'cullStrike')).toMatchObject({ hit: true });
        expect(sim.hp + sim.shell).toBeLessThan(hp);
      }
    }
  });

  it('netted from half health, it lashes out once: a warning, then a ring of shots', () => {
    const { sim, b } = lunge(CULL.hp / 2, true);
    const ev = run(sim, 1.2 + CULL.lashAt + 0.2, {}, () => { sim.invuln = 10; });
    expect(ev.some((e) => e.type === 'cullNetted')).toBe(true);
    const warn = ev.findIndex((e) => e.type === 'cullLash' && !(e as { fire: boolean }).fire);
    const fire = ev.findIndex((e) => e.type === 'cullLash' && (e as { fire: boolean }).fire);
    expect(warn).toBeGreaterThanOrEqual(0);
    expect(fire).toBeGreaterThan(warn);
    expect(ev.filter((e) => e.type === 'cullLash').length).toBe(2);
    expect(sim.enemyShots.filter((s) => s.look === 'void').length).toBeGreaterThanOrEqual(CULL.lashCount - 2);
    expect(b.mode).toBe('netted');
  });

  it('it comes back up over you too; Pip locks on and nets it up there, and you look up to hit it', () => {
    let r = 0.5;
    const sim = fight(() => r);
    const b = sim.boss!;
    sim.player.yaw = 0;
    r = 0.05; // (it comes back high)
    for (let i = 0; i < 480 && b.mode !== 'idle'; i++) run(sim, DT, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; });
    run(sim, 0.6, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; });
    const eye = sim.player.pos.y + 1.6;
    expect(b.cull!.elev).toBeGreaterThan(0.5);
    expect(cullCentre(b).y).toBeGreaterThan(eye + 4); // up over you...
    expect(b.pos.z).toBeGreaterThan(sim.player.pos.z); // ...and behind
    expect(b.cull!.looked).toBe(false);
    // Eyes ahead: Pip locks on and nets it, up there
    b.cull!.cooldown = 0;
    for (let i = 0; i < 1200 && (b.mode as string) !== 'netted'; i++) run(sim, DT, {}, () => { sim.invuln = 10; });
    expect(b.mode).toBe('netted');
    expect(cullCentre(b).y).toBeGreaterThan(eye + 3);
    // Look up at it: it's held, and the hit lands
    const c = cullCentre(b), p = sim.player.pos;
    sim.player.yaw = Math.atan2(-(c.x - p.x), -(c.z - p.z));
    sim.player.pitch = Math.atan2(c.y - eye, Math.hypot(c.x - p.x, c.z - p.z));
    run(sim, 0.2, {}, () => { sim.invuln = 10; });
    expect(b.cull!.looked).toBe(true);
    expect(b.mode).toBe('netted');
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster', cullCentre(b))).toBe('hit');
  });

  it('from up over you, its lunge is a dive down to your level; netted up there, its lash rains down', () => {
    const { sim, b } = lunge(CULL.lastPhase, false);
    b.pos.y = sim.player.pos.y + 9;
    sim.invuln = 0;
    const ev = run(sim, 2.2, {}, () => { b.cull!.cooldown = 10; });
    expect(ev.find((e) => e.type === 'cullStrike')).toMatchObject({ hit: true });
    // Netted high, from half health: the ring of shots comes down
    const n = lunge(CULL.hp / 2, true);
    n.b.mode = 'netted';
    n.b.t = 0;
    n.b.pos = v3(n.sim.player.pos.x + 2, n.sim.player.pos.y + 8, n.sim.player.pos.z + 2);
    n.sim.enemyShots.length = 0;
    run(n.sim, CULL.lashAt + 0.05, {}, () => { n.sim.invuln = 10; });
    const rain = n.sim.enemyShots.filter((s) => s.look === 'void');
    expect(rain.length).toBeGreaterThanOrEqual(CULL.lashCount - 2);
    for (const s of rain) expect(s.vel.y).toBeLessThan(-2);
  });

  it("can't be hurt while it's hiding", () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'idle';
    expect(damageBoss(b, 4, 'buster', cullCentre(b))).toBe('ignored');
  });

  it("beaten, it doesn't fall: it rises into its final form (a cinematic), all its health back", () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'dazed';
    b.t = 0;
    b.hp = 0.1;
    b.invuln = 0;
    hit(sim, 1);
    expect(b.mode).toBe('transform');
    expect(sim.cinema).toBe(true);
    const ev = run(sim, FULL.rise.time + 0.2);
    expect(ev.some((e) => e.type === 'bossDefeated' || e.type === 'stageClear')).toBe(false);
    expect(ev.filter((e) => e.type === 'cullBeat').map((e) => (e as { beat: string }).beat)).toEqual(['cores', 'unfold', 'open']);
    expect(ev.some((e) => e.type === 'fullView')).toBe(true);
    expect(sim.cinema).toBe(false);
    expect(b.mode).toBe('idle');
    expect(b.hp).toBe(CULL.hp);
    expect(b.cull!.full).not.toBeNull();
    // Over the middle, high up: shots glance off its lens
    expect(b.pos.y).toBeGreaterThan(VOID.top + 10);
    expect(Math.hypot(b.pos.x - FIELD_MIDDLE.x, b.pos.z - FIELD_MIDDLE.z)).toBeLessThan(0.1);
    expect(damageBoss(b, 4, 'buster', cullCentre(b))).toBe('deflected');
    expect(b.hp).toBe(CULL.hp);
  });
});

/** Into CULL's fight (its cinematic over), on the middle tile. */
function intoFight() {
  const sim = mission();
  sim.player.pos = v3(0, 6, ARENA.z1 + 2);
  sim.player.yaw = 0;
  run(sim, 0.8, { moveZ: 1 });
  run(sim, 0.4);
  run(sim, VOID.cine.end + 0.1);
  onTile(sim, 3, 3);
  return sim;
}

/** Hits CULL as a shot of yours would. */
function hit(sim: Sim, damage: number) {
  const b = sim.boss!;
  (sim as unknown as { hitBoss(d: number, w: string, at: Vec3): void }).hitBoss(damage, 'buster', cullCentre(b));
}

describe('CULL, from half health: its hollows', () => {
  it('calls them up; one you look at stops dead, one you look away from comes straight at you, and it hurts', () => {
    const sim = mission();
    const b = sim.boss!;
    b.cull!.floorY = VOID.top;
    const h = createEnemy({ kind: 'hollow', pos: v3(0, 7.2, -260) });
    sim.enemies.push(h);
    sim.player.pos = v3(0, 6, -250);
    face(sim, h.pos);
    run(sim, 1);
    expect(h.pos.z).toBeCloseTo(-260, 3); // (looked at: still)
    sim.player.yaw += Math.PI; // (looking away)
    run(sim, 1);
    expect(h.pos.z).toBeGreaterThan(-256);
    const hp = sim.hp + sim.shell;
    run(sim, 2);
    expect(sim.hp + sim.shell).toBe(hp - HOLLOW.contactDamage);
  });

  it("CULL calls them up only from half health, no more than a couple at once; they're gone when it rises", () => {
    const sim = intoFight();
    const b = sim.boss!;
    const hold = () => {
      sim.invuln = 10;
      b.cull!.cooldown = 10;
    };
    const hollows = () => sim.enemies.filter((e) => e.alive && e.kind === 'hollow').length;
    run(sim, 20, {}, hold);
    expect(hollows()).toBe(0);
    b.hp = CULL.hp / 2;
    const ev = run(sim, HOLLOWS.every * 4, {}, hold);
    expect(ev.some((e) => e.type === 'hollowCalled')).toBe(true);
    expect(hollows()).toBeGreaterThan(0);
    expect(hollows()).toBeLessThanOrEqual(HOLLOWS.max);
    b.mode = 'dazed';
    b.t = 0;
    b.hp = 0.1;
    b.invuln = 0;
    hit(sim, 1);
    expect(hollows()).toBe(0);
  });
});

describe('CULL, FULL VIEW (its final form)', () => {
  /** Into the fight, and CULL beaten once: on to its final form. */
  function full() {
    const sim = intoFight();
    const b = sim.boss!;
    b.mode = 'dazed';
    b.t = 0;
    b.hp = 0.1;
    b.invuln = 0;
    hit(sim, 1);
    run(sim, FULL.rise.time + 0.2, {}, () => (sim.invuln = 5));
    expect(b.cull!.full).not.toBeNull();
    onTile(sim, 3, 6); // (by the deck: away from its frame, to start with)
    return sim;
  }
  /** Onto one of its edges, a little way up it, heading up. */
  function onEdge(sim: Sim, i = 0) {
    const r = sim.boss!.cull!.full!.edges[i];
    const [a, c] = r.points;
    sim.player.pos = v3(a.x + (c.x - a.x) * 0.1, a.y + (c.y - a.y) * 0.1 + 0.6, a.z + (c.z - a.z) * 0.1);
    sim.player.vel = v3((c.x - a.x) * 0.3, -1, (c.z - a.z) * 0.3);
    sim.player.grounded = false;
  }

  it('its frame hunts you; stay in it, and it captures you', () => {
    const sim = full();
    const f = sim.boss!.cull!.full!;
    const d0 = Math.hypot(f.aim.x - sim.player.pos.x, f.aim.z - sim.player.pos.z);
    run(sim, 1.5);
    expect(Math.hypot(f.aim.x - sim.player.pos.x, f.aim.z - sim.player.pos.z)).toBeLessThan(d0);
    const hp = sim.hp + sim.shell;
    sim.invuln = 0;
    const ev = run(sim, 8);
    expect(ev.some((e) => e.type === 'cullFramed')).toBe(true);
    expect(ev.some((e) => e.type === 'cullCaptured')).toBe(true);
    expect(sim.hp + sim.shell).toBeLessThanOrEqual(hp - FULL.captureDamage);
  });

  it('its four edges are rails: ride one up into its lens, a third of it, and you come down in the middle', () => {
    const sim = full();
    const b = sim.boss!;
    expect(b.cull!.full!.edges.every((r) => sim.rails().includes(r))).toBe(true);
    onEdge(sim);
    let caught = false;
    const ev = run(sim, 5, {}, () => {
      sim.invuln = 5;
      caught ||= !!sim.grind;
      if (sim.grind) expect(b.cull!.full!.capture).toBe(0); // (on its edge, it can't see you)
    });
    expect(caught).toBe(true);
    expect(ev.find((e) => e.type === 'lensHit')).toMatchObject({ left: CULL.hp - FULL.ride });
    expect(b.hp).toBe(CULL.hp - FULL.ride);
    expect(Math.hypot(sim.player.pos.x - FIELD_MIDDLE.x, sim.player.pos.z - FIELD_MIDDLE.z)).toBeLessThan(1);
    expect(sim.player.pos.y).toBeGreaterThan(VOID.top - 1);
  });

  it("dazed after a ride, its edges go out a while", () => {
    const sim = full();
    const b = sim.boss!;
    onEdge(sim);
    run(sim, 5, {}, () => (sim.invuln = 5));
    expect(b.cull!.full!.dazed).toBeGreaterThan(0);
    expect(b.cull!.full!.edges.some((r) => sim.rails().includes(r))).toBe(false);
    run(sim, FULL.dazed + 0.1, {}, () => (sim.invuln = 5));
    expect(b.cull!.full!.edges.every((r) => sim.rails().includes(r))).toBe(true);
  });

  /** Two rides up its edges. */
  function twoRides(sim: Sim) {
    const ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 2; i++) {
      run(sim, FULL.dazed + 0.2, {}, () => (sim.invuln = 5));
      onEdge(sim, i);
      ev.push(...run(sim, 5, {}, () => (sim.invuln = 5)));
    }
    return ev;
  }
  /** Turns you to look straight at its lens. */
  const stareAt = (sim: Sim) => {
    const e = sim.eye(), l = sim.boss!.cull!.full!.lens;
    sim.player.yaw = Math.atan2(-(l.x - e.x), -(l.z - e.z));
    sim.player.pitch = Math.atan2(l.y - e.y, Math.hypot(l.x - e.x, l.z - e.z));
  };

  it('two rides, and it is down to its last: no more edges, it jinks about, and the finish is a stare', () => {
    const sim = full();
    const b = sim.boss!;
    const ev = twoRides(sim);
    expect(ev.filter((e) => e.type === 'lensHit').length).toBe(2);
    expect(ev.some((e) => e.type === 'cullStare')).toBe(true);
    expect(ev.some((e) => e.type === 'bossDefeated')).toBe(false);
    const f = b.cull!.full!;
    expect(f.stage).toBe('stare');
    expect(f.edges.some((r) => sim.rails().includes(r))).toBe(false);
    // Looking away: nothing; it jinks about over the ring
    const hp = b.hp;
    const away = run(sim, 4, {}, () => {
      sim.invuln = 5;
      sim.player.pitch = -0.5;
    });
    expect(b.hp).toBe(hp);
    expect(away.some((e) => e.type === 'cullJink')).toBe(true);
    expect(Math.hypot(f.lens.x - f.home.x, f.lens.z - f.home.z)).toBeGreaterThan(0.5);
    // Eyes on its lens: it drains; look away, and it slips back
    run(sim, STARE.time / 2, {}, () => {
      sim.invuln = 5;
      stareAt(sim);
    });
    expect(b.hp).toBeLessThan(hp * 0.6);
    const seen = f.stare;
    run(sim, 1, {}, () => {
      sim.invuln = 5;
      sim.player.pitch = -0.5;
    });
    expect(f.stare).toBeLessThan(seen);
    // ...and held, all the way: seen, all of it. The mission is won, no tool, only the ending
    const end = run(sim, STARE.time + 1, {}, () => {
      sim.invuln = 5;
      if (b.mode !== 'dying' && b.mode !== 'dead') stareAt(sim);
    });
    expect(end.some((e) => e.type === 'bossDefeated')).toBe(true);
    end.push(...run(sim, CULL.dyingTime + 0.5));
    expect(end.some((e) => e.type === 'stageClear')).toBe(true);
    expect(end.some((e) => e.type === 'toolGot')).toBe(false);
  });

  it("its lieutenants' echoes, in turn: VOLT's bolts find you standing still; EDGE's blade, unless you jump it; VERTEX's slam where you were", () => {
    const sim = full();
    const b = sim.boss!;
    const f = b.cull!.full!;
    f.summonIn = f.volleyIn = 999;
    // (what it deals, counted as it's dealt: the Aegis Shell takes it and grows back)
    let dealt = 0;
    const hurt = sim.hurt.bind(sim);
    sim.hurt = (n, from, ign) => {
      if (sim.invuln <= 0) dealt += n;
      hurt(n, from, ign);
    };
    const hurtBy = (kind: string, each: () => void) => {
      dealt = 0;
      const ev = run(sim, ECHO.len[kind as 'volt'] + 0.2, {}, () => {
        each();
        f.away = 1; // (its frame isn't after you: only its echo)
        f.capture = 0;
        f.volleyIn = 999;
        sim.arena!.zapIn = 999; // (nor its arena)
      });
      return { hurt: dealt, ev };
    };
    // VOLT: standing still, the bolts come down on you
    onTile(sim, 3, 3);
    f.echoIn = 0.01;
    let r = hurtBy('volt', () => (sim.invuln = 0));
    expect(r.ev.find((e) => e.type === 'cullEcho')).toMatchObject({ kind: 'volt' });
    expect(r.ev.filter((e) => e.type === 'echoStrike').length).toBe(ECHO.volt.rounds * 3);
    expect(r.hurt).toBeGreaterThanOrEqual(ECHO.damage);
    // EDGE: on the ring, standing, its blade cuts you; held up off the floor, it goes under
    const ringTile = sim.arena!.tiles.find((t) => t.ringAt >= 0 && tileSolid(t))!;
    const stand = () => {
      sim.player.pos = v3(ringTile.at.x, ringTile.at.y, ringTile.at.z);
      sim.player.vel = v3();
    };
    stand();
    f.echoIn = 0.01;
    r = hurtBy('edge', () => {
      sim.invuln = 0;
      stand();
    });
    expect(r.ev.find((e) => e.type === 'cullEcho')).toMatchObject({ kind: 'edge' });
    expect(r.hurt).toBe(ECHO.damage);
    // VERTEX: its slam where you stand
    f.echoIn = 0.01;
    r = hurtBy('vertex', () => {
      sim.invuln = 0;
      stand();
    });
    expect(r.ev.find((e) => e.type === 'cullEcho')).toMatchObject({ kind: 'vertex' });
    expect(r.ev.some((e) => e.type === 'echoStrike')).toBe(true);
    expect(r.hurt).toBe(ECHO.damage);
  });

  it("EDGE's blade goes under you if you're up off the floor", () => {
    const sim = full();
    const f = sim.boss!.cull!.full!;
    f.echoes = 1; // (EDGE's turn)
    f.echoIn = 0.01;
    const t = sim.arena!.tiles.find((k) => k.ringAt >= 0 && tileSolid(k))!;
    let dealt = 0;
    const hurt = sim.hurt.bind(sim);
    sim.hurt = (n, from, ign) => {
      if (sim.invuln <= 0) dealt += n;
      hurt(n, from, ign);
    };
    run(sim, ECHO.len.edge + 0.2, {}, () => {
      sim.invuln = 0;
      sim.player.pos = v3(t.at.x, t.at.y + 1.5, t.at.z); // (in the air)
      sim.player.vel = v3();
      f.away = 1;
      f.capture = 0;
      f.volleyIn = 999;
      f.summonIn = 999;
      sim.arena!.zapIn = 999;
    });
    expect(sim.boss!.cull!.full!.echo).toBeNull(); // (it's been and gone)
    expect(dealt).toBe(0);
  });

  it('has its lines: the hollows, the rise a line to a beat, its final form', () => {
    for (const k of ['hollows', 'rise', 'cores', 'unfold', 'open', 'fullView', 'fullAgain', 'framed', 'captured', 'glance', 'lens1', 'echoVolt', 'echoEdge', 'echoVertex', 'stare', 'stareLost', 'stareHalf']) expect(LINES[k]?.length, k).toBeGreaterThan(0);
    expect(LINES.open.map((l) => l.text).join(' ')).toContain('FULL VIEW');
  });

  it('beaten by its final form, you come back to that (not the whole fight again)', () => {
    const sim = full();
    sim.invuln = 0;
    sim.hp = 1;
    (sim as unknown as { hurt(n: number, at: Vec3 | null): void }).hurt(10, null);
    let ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'respawned')).toBe(true);
    expect(sim.boss!.cull!.full).toBeNull();
    sim.player.pos = v3(0, 6, ARENA.z1 + 2);
    sim.player.yaw = 0;
    ev = run(sim, 0.8, { moveZ: 1 });
    ev.push(...run(sim, CULL.introTime + 1, {}, () => (sim.invuln = 5)));
    expect(ev.some((e) => e.type === 'fullView')).toBe(true);
    expect(sim.boss!.cull!.full).not.toBeNull();
    expect(sim.boss!.hp).toBe(CULL.hp);
  });
});

describe("CULL's arena", () => {
  /** Walks in from the lens deck, till the cinematic starts. */
  function walkIn(sim: Sim) {
    sim.player.pos = v3(0, 6, ARENA.z1 + 2);
    sim.player.yaw = 0;
    const ev = run(sim, 0.8, { moveZ: 1 });
    ev.push(...run(sim, 1.6));
    return ev;
  }
  const broken = (rng?: () => number) => {
    const sim = mission(ALL_TOOLS, rng);
    walkIn(sim);
    run(sim, VOID.cine.end + 0.1);
    return sim;
  };

  it('at first it is a hall: a floor of tiles edge to edge you can walk across, walled in', () => {
    const sim = mission();
    sim.player.pos = v3(-12, 6, ARENA.z1 - 2);
    sim.player.yaw = Math.PI; // (looking back, so it doesn't start)
    run(sim, 0.2);
    // Walk the length of it sideways, along the near row: never falls
    for (let i = 0; i < 300; i++) sim.step({ ...idle, moveX: 1 }, DT);
    expect(sim.player.pos.y).toBeCloseTo(6, 1);
    expect(sim.player.pos.x).toBeLessThan(ARENA.x1); // the wall stops you
    expect(sim.solids.filter((b) => (b as { group?: string }).group?.startsWith(WALL_GROUP)).length).toBeGreaterThan(20);
  });

  it('the first time you walk in, CULL culls the hall around you, and you watch', () => {
    const sim = mission();
    const ev = walkIn(sim);
    expect(sim.cinema).toBe(true);
    const at = { ...sim.player.pos };
    for (let i = 0; i < 2400 && sim.cinema; i++) {
      ev.push(...run(sim, DT, { moveX: 1, firePressed: true, fireHeld: true }));
      if (sim.cinema) expect(sim.shots.length).toBe(0); // (you can't shoot through it)
    }
    ev.push(...run(sim, 0.1));
    // Every wall, then the floor cracked apart, and some of it dropped away
    const walls = new Set(ev.filter((e) => e.type === 'culled').map((e) => (e as { group: string }).group));
    expect([...walls].filter((g) => g.startsWith(WALL_GROUP)).length).toBe(sim.arena!.walls.length);
    expect(ev.some((e) => e.type === 'floorCracked')).toBe(true);
    expect(ev.filter((e) => e.type === 'tileDropped').length).toBe(DROPPED.size);
    // You were carried with your tile, and you're still on it
    expect(sim.player.pos.y).toBeCloseTo(6, 1);
    expect(Math.abs(sim.player.pos.z - at.z)).toBeLessThan(0.5);
    expect(sim.cinema).toBe(false);
    expect(sim.arena!.broken).toBe(true);
  });

  it('what is left is a field you can get all over: every platform a jump from another, from the deck', () => {
    const sim = broken();
    const live = sim.arena!.tiles.filter((t) => tileSolid(t));
    const near = live.filter((t) => t.row === VOID.rows - 1);
    const seen = new Set(near);
    const todo = [...near];
    while (todo.length) {
      const a = todo.pop()!;
      for (const b of live) {
        if (seen.has(b)) continue;
        const gap = Math.max(Math.abs(a.at.x - b.at.x), Math.abs(a.at.z - b.at.z)) - VOID.size;
        if (gap < 3.2 && b.at.y - a.at.y < 1.5) {
          seen.add(b);
          todo.push(b);
        }
      }
    }
    expect(seen.size).toBe(live.length);
    // ...with real gaps between them
    expect(live.length).toBe(VOID.cols * VOID.rows - DROPPED.size);
    expect(VOID.pitch * VOID.spread - VOID.size).toBeGreaterThan(2);
  });

  it('drift: tiles flicker, then they go, then they come back; one going under you drops you', () => {
    const sim = broken(() => 0.1); // (so CULL picks yours)
    const b = sim.boss!;
    const t = onTile(sim, 2, 2);
    const ev = run(sim, VOID.cullEvery[0] + VOID.warn[0] + 0.3, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; sim.arena!.zapIn = 1000; });
    expect(ev.some((e) => e.type === 'tileWarn')).toBe(true);
    expect(ev.some((e) => e.type === 'tileGone')).toBe(true);
    expect(t.state === 'gone' || ev.some((e) => e.type === 'pit')).toBe(true);
    const back = run(sim, VOID.goneFor[0] + 1, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; });
    expect(back.some((e) => e.type === 'tileBack')).toBe(true);
  });

  it("it selects your tile and zaps it: a selection box that fills, then a burn that hurts you if you're still on it", () => {
    for (const stay of [true, false]) {
      const sim = broken();
      const b = sim.boss!;
      const t = onTile(sim, 3, 3);
      const hold = () => { b.cull!.cooldown = 10; sim.arena!.cullIn = 1000; sim.enemyShots = []; };
      sim.arena!.zapIn = VOID.zap.first;
      const ev = run(sim, VOID.zap.first + 0.05, {}, () => { sim.invuln = 10; hold(); });
      expect(ev.some((e) => e.type === 'tileZapMarked')).toBe(true);
      expect(t.zap).toBeGreaterThanOrEqual(0); // (yours, first)
      if (!stay) onTile(sim, 3, 4); // step off, onto one it didn't pick
      const other = sim.arena!.tiles.find((k) => k.col === 3 && k.row === 4)!;
      if (!stay) expect(other.zap).toBeLessThan(0);
      sim.invuln = 0;
      const hp = sim.hp + sim.shell;
      const burn = run(sim, VOID.zap.warn + VOID.zap.burn, {}, hold);
      expect(burn.some((e) => e.type === 'tileZapped')).toBe(true);
      expect(burn.some((e) => e.type === 'tileZapHit')).toBe(stay);
      expect(sim.hp + sim.shell < hp).toBe(stay);
      expect(t.state).toBe('here'); // (it doesn't go anywhere)
    }
  });

  it('more zaps at once as it weakens, but always a safe tile near you', () => {
    const counts: number[] = [];
    for (const hp of [CULL.hp, 25]) {
      const sim = broken();
      const b = sim.boss!;
      b.hp = hp;
      onTile(sim, 3, 3);
      let most = 0;
      for (let i = 0; i < 30 * 12; i++) {
        run(sim, 1 / 12, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; });
        const v = sim.arena!;
        const p = sim.player.pos;
        const marked = v.tiles.filter((k) => k.zap >= 0 && k.zap < 0.1).length;
        most = Math.max(most, marked);
        // Somewhere safe within reach, whatever's marked or going
        const safe = v.tiles.filter((k) => !k.dropped && !k.ringed && k.state === 'here' && k.zap < 0 && Math.hypot(k.at.x - p.x, k.at.z - p.z) < VOID.zap.safeReach);
        if (v.tiles.some((k) => k.zap >= 0)) expect(safe.length).toBeGreaterThan(0);
        // Keep on solid ground for the test (put back on the middle if it dropped you)
        if (p.y < VOID.top - 3) onTile(sim, 3, 3);
      }
      counts.push(most);
    }
    expect(counts[1]).toBeGreaterThan(counts[0]);
  });

  it('your tile carries you as it bobs', () => {
    const sim = broken();
    const b = sim.boss!;
    const t = onTile(sim, 4, 2);
    run(sim, 0.1);
    for (let i = 0; i < 200; i++) {
      run(sim, DT, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; });
      if (t.state === 'here') expect(Math.abs(sim.player.pos.y - t.at.y)).toBeLessThan(0.05);
    }
  });

  it('shuffle: from a third down, whole lines of tiles slide along', () => {
    const sim = broken();
    const b = sim.boss!;
    b.hp = 25;
    onTile(sim, 3, VOID.rows - 1);
    const ev = run(sim, VOID.shiftEvery * 3, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; });
    expect(ev.some((e) => e.type === 'tileShift')).toBe(true);
    expect(sim.arena!.tiles.some((t) => `${t.col},${t.row}` !== t.group.slice(TILE_GROUP.length))).toBe(true);
  });

  it('its last phase: all but a turning ring and the way in are culled; the ring carries you round', () => {
    const sim = broken();
    const b = sim.boss!;
    b.hp = CULL.lastPhase;
    onTile(sim, 3, VOID.rows - 1);
    const ev = run(sim, VOID.ringForm + 1.5, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; });
    expect(ev.some((e) => e.type === 'ringFormed')).toBe(true);
    const ring = sim.arena!.tiles.filter((t) => t.ringAt >= 0);
    expect(ring.length).toBe(8);
    for (const t of ring) expect(Math.hypot(t.at.x - FIELD_MIDDLE.x, t.at.z - FIELD_MIDDLE.z)).toBeCloseTo(VOID.ringRadius, 0);
    const standing = sim.arena!.tiles.filter((t) => tileSolid(t) && t.ringAt < 0);
    expect(standing.length).toBeLessThanOrEqual(3); // the middle, the way in
    // Stand on one: round you go
    const r = ring[0];
    sim.player.pos = v3(r.at.x, r.at.y, r.at.z);
    sim.player.vel = v3();
    run(sim, DT);
    const a0 = Math.atan2(sim.player.pos.x - FIELD_MIDDLE.x, sim.player.pos.z - FIELD_MIDDLE.z);
    run(sim, 1, {}, () => { sim.invuln = 10; b.cull!.cooldown = 10; if (r.state !== 'here') r.state = 'here'; });
    const a1 = Math.atan2(sim.player.pos.x - FIELD_MIDDLE.x, sim.player.pos.z - FIELD_MIDDLE.z);
    expect(Math.abs(a1 - a0)).toBeGreaterThan(VOID.ringSpin * 0.7);
    expect(Math.hypot(sim.player.pos.x - FIELD_MIDDLE.x, sim.player.pos.z - FIELD_MIDDLE.z)).toBeCloseTo(VOID.ringRadius, 0);
  });

  it('beaten and tried again, the hall stays broken: no cinematic, just the fight', () => {
    const sim = broken();
    sim.hp = 1;
    sim.shell = 0;
    sim.invuln = 0;
    sim.player.pos = v3(0, -30, -150); // (off the edge)
    run(sim, 4);
    expect(sim.boss!.mode).toBe('dormant');
    expect(sim.arena!.broken).toBe(true);
    expect(sim.arena!.tiles.filter((t) => tileSolid(t)).length).toBe(VOID.cols * VOID.rows - DROPPED.size);
    const ev = walkIn(sim);
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(false);
    run(sim, CULL.introTime + 0.1);
    expect(sim.boss!.mode).not.toBe('intro');
  });

  it('a fresh go at the mission puts the hall back', () => {
    const sim = broken();
    sim.restartStage();
    expect(sim.arena!.broken).toBe(false);
    expect(sim.solids.filter((b) => (b as { group?: string }).group?.startsWith(WALL_GROUP)).length).toBe(sim.arena!.walls.length);
  });
});

describe('the end', () => {
  it('has CULL, lines for every trigger and beat, a note, the ending, and a place in the story', () => {
    expect(MISSION9.boss?.kind).toBe('cull');
    for (const t of MISSION9.triggers!) expect(LINES[t.id]).toBeDefined();
    for (const k of ['start', 'door', 'intro', 'gone', 'volley', 'netted', 'free', 'half', 'lash', 'caught', 'last', 'won']) expect(LINES[k]).toBeDefined();
    expect(NOTES[MISSION9.notes![0].id]).toBeDefined();
    expect(ENDING_CRAWL.length).toBeGreaterThan(4);
    expect(CHAPTERS.mission9.level.blocks).toBe(MISSION9.blocks); // (the chapter's is a copy, with its miniboss)
    expect(HAULER.table9 && HAULER.back9 && HAULER.wall9).toBeTruthy();
  });

  it('afterwards, every mission can be played again, in order (the Depth Works after FACE, the walker after NORMAL, the flight before CULL)', () => {
    expect(MISSIONS.map((m) => m.id)).toEqual(['mission1', 'mission2', 'mission3', 'depthworks', 'mission4', 'railyard', 'mission5', 'mission6', 'walker', 'mission7', 'vantage', 'mission8', 'sortie', 'mission9']);
    // (The flight's boss is SKYBOX, in the flight sim: src/flight/skybox.ts)
    for (const m of MISSIONS) if (m.id !== 'sortie') expect(CHAPTERS[m.id].level.boss).toBeTruthy();
  });
});

describe('the longer way', () => {
  it('the blind spot: look at the stones and they go; look back the way you came, walk backwards, and you cross', () => {
    // Looking at them: the first stone goes, and you fall
    const look = mission();
    look.player.pos = v3(0, HIGH, LEDGE.min.z + 0.5);
    look.player.yaw = 0;
    look.player.pitch = -0.5;
    run(look, 0.5);
    expect(look.gazeOn[0][0]).toBe(false);
    run(look, 2, { moveZ: 1 });
    expect(look.player.pos.y).toBeLessThan(HIGH - 3);
    // Looking back: they stay, and you get over
    const back = mission();
    back.player.pos = v3(0, HIGH, LEDGE.min.z + 0.5);
    back.player.yaw = Math.PI;
    run(back, 0.3);
    for (let t = 0; t < 8 && back.player.pos.z > BLIND_DECK.z0 - 2; t += DT) {
      // (steer onto the stones as they weave: keep over the one under you or the next)
      const next = BLIND.stones.find((b) => b.min.z < back.player.pos.z - 0.5 && b.max.z > back.player.pos.z - 3) ?? BLIND.stones.at(-1)!;
      const dx = (next.min.x + next.max.x) / 2 - back.player.pos.x;
      run(back, DT, { moveZ: -1, moveX: Math.max(-1, Math.min(1, -dx * 2)) });
    }
    run(back, 0.3);
    expect(back.player.pos.y).toBeCloseTo(HIGH, 1);
    expect(back.player.pos.z).toBeLessThan(BLIND_DECK.z0 - 1);
    // Too far to jump without them
    expect(LEDGE.min.z - BLIND_DECK.z0).toBeGreaterThan(15);
  });

  it('the occluders: a gun on each post can see the walkway, and every pillar hides you from some of them', () => {
    for (const [x] of GUN_POSTS) expect(Math.abs(x)).toBeGreaterThan(OCCLUDERS.half);
    expect(MISSION9.enemies.filter((e) => e.kind === 'sentry' && e.pos.z < OCCLUDERS.z0 && e.pos.z > OCCLUDERS.z1).length).toBe(GUN_POSTS.length);
    for (const [cx, cz] of COVER) {
      const behind = GUN_POSTS.filter(([gx, gz]) => {
        // You, crouched behind the pillar on the side away from this gun
        const sx = cx - Math.sign(gx) * 1.4, sz = cz - Math.sign(gz - cz) * 0.4;
        return !clearLine(v3(sx, HIGH + 1, sz), v3(gx, HIGH + 3.6, gz), MISSION9.blocks);
      });
      expect(behind.length).toBeGreaterThan(0);
    }
  });

  it('the mip chain: each a jump from the last, smaller to the middle and bigger again, to the hall', () => {
    let edge = MIP_START;
    let top = HIGH;
    const sizes = MIPS.map(([w]) => w);
    expect(Math.min(...sizes)).toBe(sizes[Math.floor(sizes.length / 2)]);
    for (const [w, t] of MIPS) {
      expect(MIP_GAP).toBeLessThan(3.6);
      expect(t - top).toBeLessThan(1);
      edge -= MIP_GAP + w;
      top = t;
    }
    expect(edge - MIP_GAP).toBeCloseTo(MIP_LANDING.z0, 5);
    expect(MIP_LANDING.z1).toBeCloseTo(ARENA.z1, 5);
    // From the lens deck's edge, a running jump lands you on the first
    const sim = mission();
    sim.player.pos = v3(0, HIGH, MIP_START + 2);
    sim.player.yaw = 0;
    run(sim, 0.25, { moveZ: 1 });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 0.35, { moveZ: 1, jumpHeld: true });
    run(sim, 0.6);
    expect(sim.player.pos.y).toBeCloseTo(MIPS[0][1], 1);
  });

  it('is longer: about 255 m to the hall instead of 140, six checkpoints instead of three, lines for each new stretch', () => {
    expect(-ARENA.z1).toBeGreaterThan(250);
    expect(MISSION9.checkpoints.length).toBe(6);
    for (const id of ['blind', 'occluders', 'mips']) {
      expect(LINES[id]?.length).toBeGreaterThan(0);
      expect(MISSION9.triggers!.some((t) => t.id === id)).toBe(true);
    }
  });
});
