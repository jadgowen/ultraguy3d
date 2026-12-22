// THE RINGER (DRAW DISTANCE): the loft's great bell has got a ringer, and you can't see who. It swings, and at the top of
// every swing it tolls: a ring comes off it along the boards (jump). Its bronze turns everything; what's soft is the
// clapper, up inside it, and you can only see that when its mouth swings up towards you: so be on the side it's swinging
// to. It turns the way it swings as it goes. Every few tolls it comes off its hook, and down over you: get out from
// under. Down on the boards, it rings and rings.
import type { Vec3 } from '../collision';
import { type ChampDef, become, disc, easeIn, keep, stageOf, wave } from '../champion';

export interface Ringer {
  /** How far over it is (radians, along `way`), which way it swings, and where it's hung. */
  tilt: number;
  way: number;
  turning: number;
  hook: Vec3;
  phase: number;
  tolls: number;
  side: 1 | -1;
}
export const RINGER = { up: 7.4, hang: 4.2, swing: 1.02, period: 3.5, damage: 7, drop: 1.25, down: 1.9, radius: 1.9 };

export const ringer: ChampDef = {
  hp: 44,
  start: (c) => {
    const hook = { x: c.spec.at.x, y: c.spec.at.y + RINGER.up, z: c.spec.at.z };
    c.ringer = { tilt: 0, way: 0, turning: 0, hook, phase: 0, tolls: 0, side: 1 };
    c.pos = { x: hook.x, y: hook.y - RINGER.hang, z: hook.z };
    c.parts = [{ id: 'clapper', pos: { ...c.pos }, radius: 0.8, open: false, alive: true }, { id: 'bronze', pos: { ...c.pos }, radius: RINGER.radius, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const r = c.ringer!, R = RINGER, s = stageOf(c), y0 = c.spec.at.y;
    const cue = (what: string, at: Vec3 = c.pos) => out.cues.push({ what, at: { ...at } });
    const hung = (amp: number) => {
      const per = R.period * (1 - s * 0.1), was = r.phase;
      r.phase += (dt * Math.PI * 2) / per;
      r.tilt = Math.sin(r.phase) * R.swing * amp;
      r.way += r.turning * dt;
      // Over the top of its swing: it tolls
      const top = (p: number) => Math.floor((p - Math.PI / 2) / Math.PI);
      if (top(r.phase) !== top(was) && amp > 0.8) {
        r.side = Math.sin(r.phase) > 0 ? 1 : -1;
        r.tolls++;
        cue('toll');
        wave(c, { x: c.pos.x, y: y0, z: c.pos.z }, { speed: 8.5 + s, reach: 20, colour: '#ffd890' });
        if (s > 1) wave(c, r.hook, { speed: 6, reach: 14, colour: '#ffd890' });
      }
      const x = Math.sin(r.way) * Math.sin(r.tilt), z = Math.cos(r.way) * Math.sin(r.tilt);
      c.pos = { x: r.hook.x + x * R.hang, y: r.hook.y - Math.cos(r.tilt) * R.hang, z: r.hook.z + z * R.hang };
    };
    switch (c.mode) {
      case 'wait': become(c, 'wake'); cue('wake'); r.way = Math.atan2(ctx.feet.x - r.hook.x, ctx.feet.z - r.hook.z) + 0.6; break;
      case 'wake': hung(easeIn(c.t / 2.6)); if (c.t > 2.6) { r.tolls = 0; r.turning = 0.16; become(c, 'swing'); } break;
      case 'swing':
        hung(1);
        if (r.tolls >= 5 + (s ? 0 : 1) && Math.abs(r.tilt) < 0.1) { become(c, 'over'); cue('off'); disc(c, ctx.feet, 2.5, R.drop, { mark: true, live: 0.35 }); }
        break;
      case 'over': {
        // Off its hook: over you, and down
        r.tilt *= 1 - Math.min(1, dt * 5);
        const to = keep(c, { x: ctx.feet.x, y: y0 + 6.5, z: ctx.feet.z }, 2.5), e = Math.min(1, dt * 5);
        if (c.t < R.drop * 0.75) { r.hook = { x: r.hook.x + (to.x - r.hook.x) * e, y: r.hook.y, z: r.hook.z + (to.z - r.hook.z) * e }; for (const z of c.zones) if (z.mark) z.at = { x: r.hook.x, y: y0, z: r.hook.z }; }
        c.pos = { x: r.hook.x, y: c.pos.y + (to.y - c.pos.y) * e, z: r.hook.z };
        if (c.t >= R.drop) { become(c, 'fall'); cue('fall'); }
        break;
      }
      case 'fall': {
        const k = Math.min(1, c.t / 0.35);
        c.pos.y = y0 + 6.5 + (1.75 - 6.5) * k * k;
        if (k < 1) break;
        cue('floor');
        if (Math.hypot(ctx.feet.x - c.pos.x, ctx.feet.z - c.pos.z) < R.radius + 0.6 && ctx.feet.y < y0 + 3 && !ctx.safe && !ctx.ghost) out.hurts.push({ damage: R.damage, from: c.pos });
        r.tolls = 0;
        become(c, 'down');
        break;
      }
      case 'down': {
        // Ringing, where it's come down
        const n = Math.floor(c.t / 0.62);
        if (n > r.tolls && n < 3 + s) { r.tolls = n; cue('toll'); wave(c, c.pos, { speed: 9, reach: 18, colour: '#ffd890' }); }
        if (c.t < R.down + s * 0.5) break;
        become(c, 'back');
        cue('wake');
        break;
      }
      case 'back': {
        // Up, tipping over as it goes, its mouth to you: the best look at it you'll get
        const k = easeIn(c.t / 2.6), at = c.spec.at;
        r.way = Math.atan2(ctx.feet.x - c.pos.x, ctx.feet.z - c.pos.z);
        r.tilt = Math.sin(Math.min(1, c.t / 2.6) * Math.PI) * 1.25;
        r.hook = { x: r.hook.x + (at.x - r.hook.x) * dt * 0.8, y: at.y + R.up, z: r.hook.z + (at.z - r.hook.z) * dt * 0.8 };
        c.pos = { x: r.hook.x, y: y0 + 1.75 + (R.up - R.hang - 1.75) * k, z: r.hook.z };
        if (c.t < 2.6) break;
        r.hook = { x: at.x, y: at.y + R.up, z: at.z };
        r.phase = 0;
        r.tolls = 0;
        r.turning = (ctx.rng() < 0.5 ? -1 : 1) * (0.16 + s * 0.1);
        become(c, 'swing');
        break;
      }
    }
    // Its clapper: inside its mouth, that's tipped up the way it's swung
    const p = c.parts[0], a = r.tilt, mx = Math.sin(r.way) * Math.sin(a), mz = Math.cos(r.way) * Math.sin(a), my = -Math.cos(a);
    const mouth = { x: c.pos.x + mx * 1.55, y: c.pos.y + my * 1.55, z: c.pos.z + mz * 1.55 };
    const you = { x: ctx.chest.x - c.pos.x, y: ctx.chest.y - c.pos.y, z: ctx.chest.z - c.pos.z }, l = Math.hypot(you.x, you.y, you.z) || 1;
    // (you can see up into it: it's tipped enough your way)
    const sees = (you.x * mx + you.y * my + you.z * mz) / l > 0.55 && Math.abs(a) > 0.3 && c.mode !== 'fall' && c.mode !== 'down' && c.mode !== 'over';
    if (sees && !p.open) cue('open');
    p.open = sees;
    p.pos = mouth;
    p.radius = sees ? 1.35 : 0.1;
    c.parts[1].pos = { ...c.pos };
    c.parts[1].radius = sees ? 1.2 : R.radius;
  },
};
