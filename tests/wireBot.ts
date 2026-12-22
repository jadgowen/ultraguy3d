// Bots for Mission 8: one gets from the crack to THE LOOM (WireBot, through), one fights MESH there (fightMesh).
import type { Vec3 } from '../src/game/collision';
import { MESH, meshCentre, meshLoose, meshOpen } from '../src/game/meshboss';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels/index';
import { BASTED, KNIT, LAST_WALL, LOW, PINS, SCRAPS, STAIR, STREETS, WALLS } from '../src/levels/mission8';
import { DT, idle, seeded } from './cityBot';

export const WIRE_TOOLS = ['springBoots', 'edgeBlade', 'aegisShell', 'rayLine', 'gravityBoots', 'clipDash'];
export const wireSim = (seed: number) => new Sim(CHAPTERS.mission8.level, seeded(seed), [], { tools: WIRE_TOOLS as never });

const STEPS = ['crack', 'sheet', 'wall0', 'wall1', 'wall2', 'deck', 'stair', 'top', 'basted', 'knit', 'ring', 'hunt', 'down', 'street', 'canyon', 'reef', 'wall', 'loom', 'in'] as const;
export class WireBot {
  i = 0;
  private fire = false;
  private jumped = 0;
  private scrap = 0;
  constructor(from: (typeof STEPS)[number] = 'crack') { this.i = STEPS.indexOf(from); }
  get at() { return STEPS[this.i] ?? 'done'; }
  get done() { return this.i >= STEPS.length; }
  input(sim: Sim): SimInput {
    const p = sim.player, out: SimInput = { ...idle }, at = this.at, w = sim.web!;
    let goal: { x: number; z: number } = { x: 0, z: p.pos.z - 5 }, shoot: Vec3 | null = null, jump = false, hold = true;
    // (back where it died: wherever that is, that's where it's up to)
    if (p.pos.z > 0 && this.i > 1) this.i = 0;
    const past = (z: number, y = -99) => { if (p.pos.z < z && p.pos.y > y && p.grounded) this.i++; };
    this.jumped = Math.max(0, this.jumped - DT);
    const swellJump = (z: number) => {
      if (p.pos.z < z + 2.2 && p.pos.z > z - 1.5) {
        if (p.grounded && p.pos.y > 3.4 && this.jumped === 0) { jump = true; this.jumped = 0.4; }
        else if (!p.grounded && this.jumped === 0 && p.vel.y < 2 && p.airJumps > 0 && p.pos.y < WALLS_TOP + 0.6) { jump = true; this.jumped = 0.4; }
      }
    };
    /** Along a strip: the next face that's there and ahead, shooting what isn't lit. */
    const strip = (id: string) => {
      const s = w.strips.find((k) => k.spec.id === id)!, q = s.spec.points;
      const mids = s.faces.map((_, i) => ({ x: (q[i].x + q[i + 1].x + q[i + 2].x) / 3, y: (q[i].y + q[i + 1].y + q[i + 2].y) / 3, z: (q[i].z + q[i + 1].z + q[i + 2].z) / 3 }));
      // The furthest face you can get to on foot: no gap before it
      let here = mids.findIndex((m) => m.z < p.pos.z + 1.7);
      if (here < 0) here = mids.length - 1;
      let to = here;
      while (to + 1 < mids.length && s.faces[to + 1] >= 0 && to < here + 1) to++;
      goal = s.faces[to] >= 0 ? mids[to] : { x: p.pos.x, z: p.pos.z };
      const dark = s.lit.findIndex((l, i) => l < 0 && i <= to + 5 && i >= Math.max(0, here - 1) && (s.spec.self === undefined || s.spec.shoot?.includes(i)));
      if (dark >= 0) shoot = q[dark];
      const last = q[q.length - 1].z;
      if (to >= mids.length - 1 && p.pos.z < last + 3.2) goal = { x: p.pos.x * 0.8, z: last - 4 };
      return last;
    };
    if (at === 'crack') { goal = { x: 0, z: -6 }; if (p.pos.z < 3 && p.pos.z > 0 && p.grounded) jump = true; if (p.pos.z > -0.5 && p.pos.z < 2 && !p.grounded) out.slidePressed = true; past(-3); }
    else if (at === 'sheet') past(-54);
    else if (at.startsWith('wall') && at !== 'wall') { const z = WALLS[+at[4]].max.z; swellJump(z); past(z - 1.2, -9); if (p.pos.z < z + 1.4 && p.pos.z > z && p.pos.y < 3) hold = p.pos.z > z + 0.8; }
    else if (at === 'deck') past(-142);
    else if (at === 'stair') { const z = strip(STAIR.id); if (p.pos.z < z - 0.5 && p.grounded) this.i++; }
    else if (at === 'top') past(-203);
    else if (at === 'basted') { const z = strip(BASTED.id); if (p.pos.z > -205.5) goal = { x: 0, z: -205 }; if (p.pos.z > -205.5 && w.strips[1].faces.slice(0, 3).every((f) => f >= 0)) goal = { x: 0, z: -209 }; if (p.pos.z < z - 0.5 && p.grounded) this.i++; }
    else if (at === 'knit') {
      goal = { x: KNIT.thread.x, z: p.pos.z > -246 ? -247 : p.pos.z };
      if (w.knits[0].pulled < 0) { if (p.pos.z < -245) { shoot = KNIT.thread; out.linePressed = !this.fire; } } else { goal = { x: 0, z: -255 }; past(-253); }
    } else if (at === 'ring') {
      const m = sim.mini!;
      goal = { x: 0, z: -263 };
      if (m.state === 'on') {
        const near = sim.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z))[0];
        const a = Math.atan2(p.pos.z + 263, p.pos.x), e = near ? Math.atan2(near.pos.z + 263, near.pos.x) : a - 1, t = a + (Math.sin(a - e) >= 0 ? 0.5 : -0.5);
        goal = { x: Math.cos(t) * 7, z: -263 + Math.sin(t) * 7 };
        if (sim.time % 1.4 < 0.05) jump = true;
      }
      if (m.state === 'done') { goal = { x: 0, z: -274 }; past(-272); }
    } else if (at === 'hunt') {
      // Scrap to scrap; at a pin, shoot it out; all out: down on the sheet
      if (p.pos.z > -274) this.scrap = 0;
      if (w.dropped >= 0) { this.i++; return out; }
      const all = w.pins.every(Boolean), s = SCRAPS[Math.min(this.scrap, SCRAPS.length - 1)], on = p.pos.y > s.y - 0.2 && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 2;
      const mine = PINS.findIndex((q) => Math.hypot(q.x - s.x, q.z - s.z) < 2);
      goal = s;
      if (all) goal = { x: 0, z: -330 };
      else if (on && mine >= 0 && !w.pins[mine]) { goal = { x: s.x, z: s.z + 1.2 }; shoot = PINS[mine]; }
      else if (on) this.scrap = (this.scrap + 1) % SCRAPS.length;
      const h = w.hunter!;
      if (h.mode === 'mark' && h.t > 0.45 && Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < 3.4 && !on) {
        const dx = p.pos.x - h.x, dz = p.pos.z - h.z, l = Math.hypot(dx, dz) || 1;
        goal = { x: p.pos.x + (dx / l) * 4, z: p.pos.z + (dz / l) * 4 - 1 };
        if (p.grounded && h.t > 0.6) out.slidePressed = true;
      }
      if (!on && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 3.6 && this.jumped === 0 && p.pos.y < s.y && !all) { jump = true; this.jumped = 0.35; }
    } else if (at === 'down') { goal = { x: 0, z: p.pos.y < LOW + 2 ? -368 : -350 }; if (p.pos.z < -362 && p.grounded) this.i++; }
    else if (at === 'street' || at === 'canyon' || at === 'reef') {
      const z = strip(at === 'street' ? STREETS[0].id : at === 'canyon' ? STREETS[1].id : STREETS[2].id);
      if (p.pos.z > -375) goal = { x: 0, z: p.pos.z - 5 };
      if (p.pos.z < z + 1.1 && p.grounded && at !== 'reef') { jump = true; this.jumped = 0.3; }
      const nextZ = at === 'street' ? -409 : at === 'canyon' ? -444.5 : -470;
      if (p.pos.z < z + 1.1) { goal = { x: at === 'street' ? 0.4 : at === 'canyon' ? -4.6 : 0, z: nextZ - 3 }; if (!p.grounded && this.jumped === 0 && p.vel.y < 0 && p.airJumps > 0) jump = true; }
      if (p.pos.z < nextZ - 0.3 && p.grounded) this.i++;
    } else if (at === 'wall') { goal = { x: 0, z: -478 }; const z = LAST_WALL.max.z; if (p.pos.z < z + 3 && p.pos.z > z && p.grounded) jump = true; if (p.pos.z < z + 2 && p.pos.z > z - 0.5 && !p.grounded) out.slidePressed = true; past(-476); }
    else if (at === 'loom') { goal = { x: 0, z: -492 }; past(-488); }
    else if (at === 'in') { goal = { x: 0, z: -492 }; if (sim.boss!.mode !== 'dormant') this.i++; }
    if (!hold) goal = { x: p.pos.x, z: p.pos.z };
    const eye = { x: p.pos.x, y: p.pos.y + 1.55, z: p.pos.z };
    if (!shoot && at !== 'crack' && at !== 'wall') {
      let near = 20;
      for (const e of sim.enemies) if (e.alive && !e.under && !((e.warp ?? 0) > 0)) { const d = Math.hypot(e.pos.x - eye.x, e.pos.y - eye.y, e.pos.z - eye.z); if (d < near) { near = d; shoot = e.pos; } }
    }
    steer(sim, out, goal, shoot, () => (this.fire = !this.fire));
    if (at === 'knit' && out.linePressed) out.firePressed = false;
    out.jumpPressed = jump;
    out.jumpHeld = jump || !p.grounded;
    return out;
  }
}
const WALLS_TOP = WALLS[0].max.y;
function steer(sim: Sim, out: SimInput, goal: { x: number; z: number }, shoot: Vec3 | null, flip: () => boolean) {
  const p = sim.player, eye = { x: p.pos.x, y: p.pos.y + 1.55, z: p.pos.z };
  let dir = { x: goal.x - p.pos.x, z: goal.z - p.pos.z };
  const l = Math.hypot(dir.x, dir.z);
  dir = l > 0.25 ? { x: dir.x / l, z: dir.z / l } : { x: 0, z: 0 };
  if (shoot) {
    const dx = shoot.x - eye.x, dy = shoot.y - eye.y, dz = shoot.z - eye.z;
    p.yaw = Math.atan2(-dx, -dz);
    p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    out.firePressed = flip() && sim.heat < 0.8;
  } else { if (l > 0.25) p.yaw = Math.atan2(-dir.x, -dir.z); p.pitch = 0; }
  const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: -f.z, z: f.x };
  out.moveZ = dir.x * f.x + dir.z * f.z;
  out.moveX = dir.x * r.x + dir.z * r.z;
}

export function through(seed: number, max = 420, onStep?: (s: Sim, b: WireBot, evs: SimEvent[]) => void) {
  const sim = wireSim(seed), bot = new WireBot(), deaths: string[] = [];
  let t = 0, hp = sim.hp;
  for (; t < max && !bot.done; t += DT) {
    sim.step(bot.input(sim), DT);
    const evs = sim.drain();
    onStep?.(sim, bot, evs);
    if (sim.hp <= 0 && hp > 0) deaths.push(bot.at);
    hp = sim.hp;
  }
  return { sim, bot, t, deaths };
}

/** In THE LOOM, MESH awake (its cinematic seen, unless `seen` is false). */
export function loomSim(seed: number, seen = true) {
  const sim = wireSim(seed);
  sim.enemies.length = 0;
  if (sim.mini) sim.mini.state = 'done';
  (sim as unknown as { meshSeen: boolean }).meshSeen = seen;
  sim.player.pos = { x: 0, y: LOW + 0.1, z: -484 };
  for (let i = 0; i < 480 && sim.boss!.mode === 'dormant'; i++) { sim.step({ ...idle, moveZ: 1 }, DT); }
  return sim;
}
/** Fight it: `plain`: with nothing but the buster. */
export function fightMesh(seed: number, o: { plain?: boolean; idler?: boolean; max?: number; onStep?: (s: Sim, evs: SimEvent[]) => void } = {}) {
  const sim = loomSim(seed), p = sim.player, b = sim.boss!, m = b.mesh!;
  const cues: Record<string, number> = {}, acts: number[] = [];
  let t = 0, fire = false, wait = 0, taken = 0, hp = sim.hp, orbit = 1;
  for (; t < (o.max ?? 300) && b.mode !== 'dying' && sim.dying <= 0; t += DT) {
    const out: SimInput = { ...idle };
    const c = m.act === 2 || m.act === 3 ? { ...m.home } : { x: b.pos.x, y: 0, z: b.pos.z };
    // Round the loom, off the middle
    const a = Math.atan2(p.pos.z - m.home.z, p.pos.x - m.home.x) + 0.45 * orbit, r = m.act === 3 ? Math.max(1.5, m.radius * 0.4) : 13;
    let goal = { x: m.home.x + Math.cos(a) * r, z: m.home.z + Math.sin(a) * r };
    let jump = false;
    wait = Math.max(0, wait - DT);
    const d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z);
    if (m.what === 'mark' && m.t > MESH.under.mark - MESH.under.hold - 0.05 && d < 4) { const k = 5 / (d || 1); goal = { x: p.pos.x + (p.pos.x - c.x) * k, z: p.pos.z + (p.pos.z - c.z) * k }; if (p.grounded) out.slidePressed = true; }
    const line = m.line;
    if (line && (m.what === 'edge' || (m.what === 'aim' && m.t > MESH.you.aim - MESH.you.lock) || m.what === 'fire')) {
      const s = (p.pos.x - line.from.x) * -line.dir.z + (p.pos.z - line.from.z) * line.dir.x, k = s >= 0 ? 1 : -1;
      goal = { x: p.pos.x - line.dir.z * 5 * k, z: p.pos.z + line.dir.x * 5 * k };
      if (Math.abs(s) < 1.7 && p.grounded) out.slidePressed = true;
    }
    if (m.what === 'leap' && m.leap) { const q = m.leap.to, l = Math.hypot(p.pos.x - q.x, p.pos.z - q.z) || 1; if (l < 5) goal = l < 0.3 ? goal : { x: p.pos.x + ((p.pos.x - q.x) / l) * 5, z: p.pos.z + ((p.pos.z - q.z) / l) * 5 }; }
    for (const ring of m.rings) { const e = Math.hypot(p.pos.x - ring.x, p.pos.z - ring.z) - ring.t * ring.speed; if (!ring.hit && e > 0 && e < ring.speed * 0.2 && p.grounded) jump = true; }
    if (m.what === 'sweep' && m.t > MESH.you.raise) { let w = Math.atan2(-(p.pos.x - b.pos.x), -(p.pos.z - b.pos.z)) - b.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); const s = m.again === 1 ? 1 : -1, till = ((w - m.blade) * s) / (MESH.you.arc / MESH.you.sweep); if (till > 0 && till < 0.22 && p.grounded) jump = true; }
    if (m.what === 'drain') { const l = Math.hypot(p.pos.x - m.home.x, p.pos.z - m.home.z) || 1; goal = { x: m.home.x + ((p.pos.x - m.home.x) / l) * 19, z: m.home.z + ((p.pos.z - m.home.z) / l) * 19 }; }
    for (const n of m.needles) if (Math.hypot(p.pos.x - n.x, p.pos.z - n.z) < 2 && n.t < MESH.net.warn && Math.hypot(p.pos.x - m.home.x, p.pos.z - m.home.z) > m.radius - 2) { orbit = -orbit; }
    let aim: Vec3 | null = meshOpen(b) || (m.act === 1 && m.what === 'drain') ? meshCentre(b) : null;
    if (meshLoose(b) && !o.plain && m.t > 1) { aim = meshCentre(b); if (wait === 0) { out.linePressed = true; wait = 0.7; } }
    if (o.idler) { goal = { x: p.pos.x, z: p.pos.z }; aim = null; jump = false; out.slidePressed = false; out.linePressed = false; }
    steer(sim, out, goal, aim, () => (fire = !fire));
    if (out.linePressed) out.firePressed = false;
    out.jumpPressed = jump;
    out.jumpHeld = jump || !p.grounded;
    const act = m.act;
    sim.step(out, DT);
    const evs = sim.drain();
    for (const e of evs) if (e.type === 'mesh') cues[e.what] = (cues[e.what] ?? 0) + 1;
    if (m.act !== act) acts.push(t);
    if (sim.hp < hp) taken += hp - sim.hp;
    hp = sim.hp;
    o.onStep?.(sim, evs);
  }
  return { sim, won: b.mode === 'dying', t, acts, cues, taken, hp: b.hp, act: m.act };
}
