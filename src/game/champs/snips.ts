// SNIPS (CUTTING EDGE): a pair of scissors as tall as a house, stalking about the plaza on its points. It lies down,
// opens as wide as it goes, and shuts: jump the blades (or be behind it, or a long way off). It leaps, and comes down
// points first where you were, three times over. From its second third it spins, flat out, like a coin. After any of
// them it's stuck a moment, and its screw, the one thing holding it together, is loose.
import type { Vec3 } from '../collision';
import { type Champ, type ChampDef, become, disc, easeIn, flat, keep, stageOf, wave } from '../champion';

export interface Snips {
  /** How far open its blades are (radians, each side); how flat it's lying (0 stood on its points, 1 flat). */
  open: number;
  lie: number;
  to: Vec3;
  from: Vec3;
  left: number;
  hit: boolean;
  last: string;
}
export const SNIPS = { reach: 8, tall: 7, walk: 3.4, wide: 1.25, windUp: 1.05, shut: 0.32, high: 0.95, damage: 7, stuck: 3.8, spin: 6.2 };

/** Is a blade across you: its hinge there, the two of them lying at yaw ± open? */
function cut(c: Champ, you: Vec3, sweep: number): boolean {
  const s = c.snips!, d = flat(you, c.pos);
  if (d > SNIPS.reach + 0.3 || d < 0.8 || you.y > c.spec.at.y + SNIPS.high) return false;
  const a = Math.atan2(you.x - c.pos.x, you.z - c.pos.z), pad = 0.45 / Math.max(1, d);
  const off = Math.abs(((a - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return off < s.open + sweep + pad && off > s.open - pad;
}
export const snips: ChampDef = {
  hp: 46,
  start: (c) => {
    c.snips = { open: 0.22, lie: 0, to: { ...c.pos }, from: { ...c.pos }, left: 0, hit: false, last: '' };
    c.parts = [{ id: 'screw', pos: { ...c.pos }, radius: 1.1, open: false, alive: true }, { id: 'handles', pos: { ...c.pos }, radius: 1.4, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const s = c.snips!, S = SNIPS, k = stageOf(c), quick = 1 - k * 0.12, y = c.spec.at.y;
    const cue = (what: string, at: Vec3 = c.pos) => out.cues.push({ what, at: { ...at } });
    const face = (rate: number) => { const want = Math.atan2(ctx.feet.x - c.pos.x, ctx.feet.z - c.pos.z), d = ((want - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.yaw += Math.max(-rate * dt, Math.min(rate * dt, d)); };
    const bite = (sweep = 0) => { if (!s.hit && cut(c, ctx.feet, sweep)) { s.hit = true; if (!ctx.safe && !ctx.ghost) out.hurts.push({ damage: S.damage, from: c.pos }); } };
    const loose = () => { become(c, 'stuck'); cue('open'); };
    switch (c.mode) {
      case 'wait': become(c, 'stalk'); cue('rise'); break;
      case 'stalk': {
        // On its points, a stride at a time, towards you
        face(2.4);
        s.lie = Math.max(0, s.lie - dt * 2.5);
        const stride = c.t * 2.6, w = Math.abs(Math.sin(stride));
        s.open = 0.16 + w * 0.2;
        if (Math.floor(stride / Math.PI) !== Math.floor((stride - dt * 2.6) / Math.PI)) { const foot = { x: c.pos.x + Math.sin(c.yaw) * 1.4, y, z: c.pos.z + Math.cos(c.yaw) * 1.4 }; cue('step', foot); if (flat(foot, ctx.feet) < 1 && ctx.feet.y < y + 1 && !ctx.safe && !ctx.ghost) out.hurts.push({ damage: 4, from: c.pos }); }
        const d = flat(c.pos, ctx.feet), go = d > 4.5 ? S.walk * (1 + k * 0.2) : 0;
        c.pos = keep(c, { x: c.pos.x + Math.sin(c.yaw) * go * dt, y, z: c.pos.z + Math.cos(c.yaw) * go * dt }, 1.5);
        if (c.t < (c.n ? 1.5 : 2.4)) break;
        const next = ['snip', 'stab', k > 0 ? 'spin' : 'snip'][c.n++ % 3];
        s.hit = false;
        s.last = next;
        if (next === 'snip') { s.left = k; become(c, 'wide'); cue('wide'); }
        else if (next === 'stab') { s.left = 3; become(c, 'crouch'); }
        else { become(c, 'reel'); cue('wide'); }
        break;
      }
      case 'wide':
        // Down flat, and as wide as it goes
        s.lie = Math.min(1, c.t / 0.45);
        s.open = 0.2 + (S.wide - 0.2) * easeIn(c.t / (S.windUp * quick));
        if (c.t < 0.6) face(1.6);
        if (c.t >= S.windUp * quick + 0.25) { s.hit = false; become(c, 'shut'); cue('snip'); }
        break;
      case 'shut': {
        const was = s.open;
        s.open = Math.max(0.03, S.wide * (1 - c.t / S.shut));
        bite(was - s.open);
        if (c.t < S.shut) break;
        cue('clash');
        if (s.left-- > 0) { become(c, 'wide'); cue('wide'); s.open = 0.2; } else loose();
        break;
      }
      case 'crouch':
        s.lie = Math.max(0, s.lie - dt * 4);
        s.open = 0.05;
        if (c.t < 0.35) break;
        s.from = { ...c.pos };
        s.to = keep(c, { x: ctx.feet.x, y, z: ctx.feet.z }, 1.5);
        disc(c, s.to, 1.7, 0.85 * quick, { damage: S.damage, high: 2.5 });
        become(c, 'leap');
        cue('leap');
        break;
      case 'leap': {
        const e = Math.min(1, c.t / (0.85 * quick));
        c.pos = { x: s.from.x + (s.to.x - s.from.x) * easeIn(e * 1.3), y: y + Math.sin(Math.min(1, e) * Math.PI) * 8 * (e < 0.6 ? 1 : 1), z: s.from.z + (s.to.z - s.from.z) * easeIn(e * 1.3) };
        if (e < 1) break;
        c.pos.y = y;
        cue('stab');
        wave(c, c.pos, { speed: 9, reach: 5 + k * 3 });
        if (--s.left > 0) become(c, 'crouch');
        else loose();
        break;
      }
      case 'reel':
        s.lie = Math.min(1, c.t / 0.5);
        s.open = 0.2 + (Math.PI / 2 - 0.2) * easeIn(c.t / 0.9);
        if (c.t >= 1.0) { s.hit = false; become(c, 'spin'); cue('spin'); }
        break;
      case 'spin': {
        // Flat out, over the plaza after you: four sweeps to jump
        const rate = S.spin * Math.min(1, c.t * 1.5) * (0.62 + k * 0.08), d = flat(c.pos, ctx.feet) || 1;
        c.yaw += rate * dt;
        c.pos = keep(c, { x: c.pos.x + ((ctx.feet.x - c.pos.x) / d) * 2.2 * dt, y, z: c.pos.z + ((ctx.feet.z - c.pos.z) / d) * 2.2 * dt }, 1.5);
        bite();
        if (s.hit && c.t % 0.9 < dt) s.hit = false;
        if (c.t >= 4.2) loose();
        break;
      }
      case 'stuck':
        // (points in the paving, or flat and rattling)
        if (c.t >= S.stuck - k * 0.4) { become(c, 'stalk'); cue('free'); }
        break;
    }
    // Its screw: where the blades cross; stood up it's half way up it, lying down it's at the hinge
    const p = c.parts[0], up = (1 - s.lie) * S.tall + s.lie * 0.75;
    p.pos = { x: c.pos.x, y: c.pos.y + up, z: c.pos.z };
    p.open = c.mode === 'stuck';
    p.radius = p.open ? 1.25 : 0.7;
    c.parts[1].pos = { x: c.pos.x - Math.sin(c.yaw) * 1.8 * s.lie, y: c.pos.y + (1 - s.lie) * (S.tall + 2.2) + s.lie * 0.6, z: c.pos.z - Math.cos(c.yaw) * 1.8 * s.lie };
  },
};
