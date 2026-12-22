// A bot that fights the champions (src/game/champion.ts) the way you're meant to: it reads what's on the floor and gets
// off it, jumps what's to be jumped, and shoots what's open. `skill`: how often it reacts in time.
import type { Champ } from '../src/game/champion';
import { inZone } from '../src/game/champion';
import { solidAt } from '../src/game/panels';
import type { Sim, SimInput } from '../src/game/sim';
import { DT, idle } from './cityBot';
import { aimAt, toward } from './scaleBot';

export function champBot(sim: Sim, skill: number, rng: () => number): () => SimInput {
  let n = 0, was = false, key = '', on = true, side = 1, dashAt = -99;
  return () => {
    n++;
    const c = sim.champ!, p = sim.player.pos, g = c.spec.ground;
    const k = `${c.mode}${c.n}${Math.floor(c.t / 1.2)}`;
    if (k !== key) { key = k; on = rng() < skill; if (rng() < 0.4) side = -side; }
    const open = c.parts.find((q) => q.open && q.alive);
    let up = false, dash = false;
    // Keep moving, a middling way off it, on its ground
    let gx = 0, gz = 0;
    const off = (x: number, z: number, w: number) => { const l = Math.hypot(p.x - x, p.z - z) || 1; gx += ((p.x - x) / l) * w; gz += ((p.z - z) / l) * w; };
    const to = (x: number, z: number, w: number) => off(x, z, -w);
    const dx = p.x - c.pos.x, dz = p.z - c.pos.z, d = Math.hypot(dx, dz) || 1;
    const want = c.spec.kind === 'windup' ? 7 : 6.5;
    gx += (-dz / d) * side * 0.7 + (dx / d) * (want - d) * 0.25;
    gz += (dx / d) * side * 0.7 + (dz / d) * (want - d) * 0.25;
    if (on) steer(c);
    function steer(c: Champ): void {
      for (const z of c.zones) {
        if (!inZone(z, { ...p, y: z.at.y }, 1.1)) continue;
        if (z.shape === 'disc') off(z.at.x, z.at.z, 6);
        else {
          const s = Math.sin(z.yaw), q = Math.cos(z.yaw), a = (p.x - z.at.x) * q - (p.z - z.at.z) * s, b = (p.x - z.at.x) * s + (p.z - z.at.z) * q;
          // (out the nearer way)
          if (z.hw - Math.abs(a) < z.hl - Math.abs(b) || z.hl > 5) { const m = (Math.abs(a) < 0.2 ? side : Math.sign(a)) * 6; gx += q * m; gz += -s * m; } else { const m = Math.sign(b) * 6; gx += s * m; gz += q * m; }
        }
        if (c.mode !== 'poise' && z.warn - z.t < 0.45) dash = true;
      }
      for (const w of c.waves) { const q = Math.hypot(p.x - w.at.x, p.z - w.at.z) - w.r; if (q > 0 && q < w.speed * 0.28) up = true; }
      for (const q of c.panels) {
        const mine = q.axis === 'x' ? p.x : p.z, u = q.axis === 'x' ? p.z : p.x, left = (mine - q.at) * q.dir;
        if (left < -0.5) continue;
        if (q.cut.kind === 'door' || q.cut.kind === 'window') { const m = Math.max(-6, Math.min(6, (q.cut.u - u) * 6)); gx *= 0.1; gz *= 0.1; if (q.axis === 'x') gz += m; else gx += m; }
        if ((q.cut.kind === 'hurdle' || q.cut.kind === 'window') && left < q.speed * 0.32 && q.wait <= 0) up = true;
        void solidAt;
      }
      if (c.cursor?.box && c.mode === 'drag') off((c.cursor.box.a.x + c.cursor.to.x) / 2, (c.cursor.box.a.z + c.cursor.to.z) / 2, 6);
      if (c.snips) {
        const s = c.snips;
        if (c.mode === 'shut' || (c.mode === 'wide' && c.t > 1.05)) up = true;
        if (c.mode === 'spin') { const a = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); for (const e of [s.open, -s.open]) { const q = (((a - c.yaw - e) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); if (q < 1.1) up = true; } }
      }
      if (c.zfight) {
        const [a, b] = c.zfight.two;
        if (c.mode === 'round' || c.mode === 'poise') { gx = gz = 0; to((a.pos.x + b.pos.x) / 2, (a.pos.z + b.pos.z) / 2, 3); }
        if (c.mode === 'dash') { const q = Math.min(Math.hypot(a.pos.x - p.x, a.pos.z - p.z), Math.hypot(b.pos.x - p.x, b.pos.z - p.z)); gx = Math.cos(a.yaw) * side * 6; gz = -Math.sin(a.yaw) * side * 6; if (q < 5) dash = true; }
      }
      if (c.bobbin) {
        for (const w of c.bobbin.wires) {
          const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1, vx = sim.player.vel.x, vz = sim.player.vel.z;
          for (const t of [0.05, 0.15, 0.25]) { const x = p.x + vx * t, z = p.z + vz * t, u = ((x - w.a.x) * (w.b.x - w.a.x) + (z - w.a.z) * (w.b.z - w.a.z)) / (l * l); if (u > 0 && u < 1 && Math.abs((x - w.a.x) * (w.b.z - w.a.z) - (z - w.a.z) * (w.b.x - w.a.x)) / l < 0.6) up = true; }
        }
        // (over the far side of a wire from it)
        if (c.mode === 'rest' && c.bobbin.wires.length) { const w = c.bobbin.wires[c.bobbin.wires.length - 1], mx = (w.a.x + w.b.x) / 2, mz = (w.a.z + w.b.z) / 2; to(mx * 2 - c.pos.x, mz * 2 - c.pos.z, 4); }
      }
      if (c.windup) { const bx = c.pos.x - Math.sin(c.yaw) * 6, bz = c.pos.z - Math.cos(c.yaw) * 6; to(bx, bz, 2.2); }
      if (c.ringer && c.mode === 'swing') { const s = Math.sin(c.ringer.phase + 0.5) > 0 ? 1 : -1; to(c.ringer.hook.x + Math.sin(c.ringer.way) * s * 6, c.ringer.hook.z + Math.cos(c.ringer.way) * s * 6, 2); }
      if (c.tess) {
        // Onto a tile that's there (or will be)
        const T = c.spec.tiles!, bad = c.mode === 'settle' ? null : c.tess.white;
        const near = T.filter((t) => t.white !== bad && !c.zones.some((z) => inZone(z, { ...t.at }, 0.6))).sort((a, b) => Math.hypot(a.at.x - p.x, a.at.z - p.z) - Math.hypot(b.at.x - p.x, b.at.z - p.z))[0];
        gx = gz = 0;
        dash = up = false;
        if (near && Math.hypot(near.at.x - p.x, near.at.z - p.z) > 0.3) {
          to(near.at.x, near.at.z, 1);
          // a jump over a gap
          const s = 0.9, ax = p.x + gx * s, az = p.z + gz * s;
          if (c.gone.size && T.some((t) => c.gone.has(t.group) && Math.abs(t.at.x - ax) < 1 && Math.abs(t.at.z - az) < 1)) up = true;
        }
      }
      for (const s of sim.enemyShots) {
        const rx = p.x - s.pos.x, rz = p.z - s.pos.z, l = Math.hypot(rx, rz);
        if (l > 7 || rx * s.vel.x + rz * s.vel.z < 0) continue;
        if (c.index) { if (l < 3.2) up = true; } else { gx += (s.vel.z / 12) * side * 2; gz += (-s.vel.x / 12) * side * 2; }
      }
    }
    // The edges
    if (!c.tess) {
      if (p.x < g.x0 + 1.4) gx = Math.max(gx, 0) + 2; if (p.x > g.x1 - 1.4) gx = Math.min(gx, 0) - 2;
      if (p.z < g.z0 + 1.4) gz = Math.max(gz, 0) + 2; if (p.z > g.z1 - 1.4) gz = Math.min(gz, 0) - 2;
    }
    const t = open ?? c.parts[0];
    aimAt(sim, t.pos);
    const go = Math.hypot(gx, gz) > 0.05 ? toward(sim, gx, gz) : {};
    const press = up && !was && sim.player.grounded;
    was = up && (was || press) && !(sim.player.grounded && n % 12 === 0);
    if (dash && n - dashAt > 50) dashAt = n; else dash = false;
    if (c.tess) dash = false;
    const fire = !!open;
    return { ...idle, ...go, jumpHeld: up, jumpPressed: press, slidePressed: dash, fireHeld: fire, firePressed: fire && n % 12 === 0 };
  };
}
export { DT };

const bots = new WeakMap<Sim, () => SimInput>();
/** For a stage's own bot: what to do while its champion's about (null: it isn't). */
export function champInput(sim: Sim): SimInput | null {
  const s = sim.champ?.state;
  if (s === 'dying') return { ...idle };
  if (s !== 'on') return null;
  let b = bots.get(sim), n = 0;
  if (!b) bots.set(sim, b = champBot(sim, 1, () => (((n = (n * 7 + 3) % 10) + 0.5) / 10)));
  return b();
}
