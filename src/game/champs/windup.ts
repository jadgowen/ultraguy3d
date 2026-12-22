// WINDUP (OUT OF PROPORTION): a tin robot off somebody's shelf, made the size of a block of flats, and somebody's wound
// it up. It marches at you with its tin fists going, guns in its chest, a stomp that shakes the street. Its front's
// tin plate, and turns everything; it's got a key in its back, and it can't turn round as fast as you can get round it.
// And it runs down: slower and slower, and it stops, and the key winds itself up again. All the time it's stopped it's
// yours.
import type { Vec3 } from '../collision';
import { type ChampDef, become, disc, flat, keep, shotAt, stageOf, strip, wave } from '../champion';

export interface Windup {
  /** How wound up it is (1..0), how far round its key is, how far through a step, which arm. */
  wound: number;
  key: number;
  stride: number;
  arm: 0 | 1;
  punch: number;
  fired: number;
  next: number;
}
export const WINDUP = { tall: 5.2, walk: 3.6, turn: 1.0, lasts: 11, stopped: 4, damage: 7, radius: 1.5 };

export const windup: ChampDef = {
  hp: 190,
  start: (c) => {
    c.windup = { wound: 1, key: 0, stride: 0, arm: 0, punch: 0, fired: 0, next: 1.4 };
    c.parts = [{ id: 'key', pos: { ...c.pos }, radius: 1, open: true, alive: true }, { id: 'tin', pos: { ...c.pos }, radius: 1.7, open: false, alive: true }, { id: 'legs', pos: { ...c.pos }, radius: 1.2, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const w = c.windup!, W = WINDUP, s = stageOf(c), y = c.spec.at.y;
    const cue = (what: string, at: Vec3 = c.pos) => out.cues.push({ what, at: { ...at } });
    const pace = 0.35 + 0.65 * w.wound + s * 0.12;
    const off = () => { const want = Math.atan2(ctx.feet.x - c.pos.x, ctx.feet.z - c.pos.z); return ((want - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; };
    const turn = (k = 1) => { const d = off(), r = W.turn * k * pace * (1 + s * 0.12) * dt; c.yaw += Math.max(-r, Math.min(r, d)); };
    const ahead = (d: number, side = 0) => ({ x: c.pos.x + Math.sin(c.yaw) * d + Math.cos(c.yaw) * side, y, z: c.pos.z + Math.cos(c.yaw) * d - Math.sin(c.yaw) * side });
    if (c.mode !== 'stopped' && c.mode !== 'wait') { w.wound = Math.max(0, w.wound - dt / W.lasts); w.key -= dt * 2.2 * pace; }
    w.punch = Math.max(0, w.punch - dt * 2.2);
    switch (c.mode) {
      case 'wait': become(c, 'march'); cue('wake'); c.yaw = Math.atan2(ctx.feet.x - c.pos.x, ctx.feet.z - c.pos.z); break;
      case 'march': {
        turn();
        const d = flat(c.pos, ctx.feet), was = Math.floor(w.stride);
        if (d > 2.6) {
          w.stride += dt * 1.7 * pace;
          c.pos = keep(c, { ...c.pos, x: c.pos.x + Math.sin(c.yaw) * W.walk * pace * dt, z: c.pos.z + Math.cos(c.yaw) * W.walk * pace * dt }, 1.5);
        }
        if (Math.floor(w.stride) !== was) cue('step', ahead(0.4, w.stride % 2 < 1 ? 0.8 : -0.8));
        out.crush = { at: c.pos, r: 1.9 };
        // Walked into
        if (d < W.radius + 0.4 && ctx.feet.y < y + 4 && !ctx.safe && !ctx.ghost) out.hurts.push({ damage: 4, from: c.pos });
        if (w.wound <= 0) { become(c, 'stopped'); cue('stop'); cue('open'); break; }
        if ((w.next -= dt * pace) > 0) break;
        w.next = 1.5 - s * 0.25;
        const near = d < 6.5 && Math.abs(off()) < 0.7;
        if (near && c.n++ % 3 !== 2) { w.arm = w.arm ? 0 : 1; strip(c, ahead(0.8), ahead(7), 1.3, 0.8 / pace, { damage: W.damage, high: 3.4 }); become(c, 'punch'); cue('wind'); }
        else if (near) { disc(c, ahead(0.5), 2.4, 0.85, { damage: 6 }); become(c, 'stomp'); cue('wind'); }
        else { w.fired = 0; become(c, 'guns'); cue('guns'); }
        break;
      }
      case 'punch':
        if (c.t >= 0.8 / pace && w.punch <= 0 && !w.fired) { w.punch = 1; w.fired = 1; cue('punch', ahead(4)); }
        if (c.t >= 0.8 / pace + 0.55) { w.fired = 0; become(c, 'march'); }
        break;
      case 'stomp':
        if (c.t >= 0.85) { cue('stomp'); wave(c, ahead(0.5), { speed: 9 + s, reach: 15 + s * 3 }); if (s > 1) wave(c, ahead(0.5), { speed: 5.5, reach: 12 }); become(c, 'march'); }
        break;
      case 'guns':
        turn(0.6);
        if (c.t > 0.45 && w.fired < 5 + s * 2 && c.t > 0.45 + w.fired * 0.16) {
          const side = w.fired % 2 ? 0.55 : -0.55, from = { ...ahead(1.2, side), y: y + 3.1 };
          out.shots.push(shotAt(from, ctx.chest, 13, 4, 'orb', (ctx.rng() - 0.5) * 0.16));
          w.fired++;
          cue('shot', from);
        }
        if (c.t > 0.7 + (5 + s * 2) * 0.16) { w.fired = 0; become(c, 'march'); }
        break;
      case 'stopped':
        // Winding itself: faster and faster
        w.key += dt * (1 + c.t * 3.5);
        w.wound = Math.min(1, c.t / (W.stopped - s * 0.4));
        if (c.t < W.stopped - s * 0.4) break;
        w.wound = 1;
        w.next = 0.9;
        cue('wake');
        wave(c, c.pos, { speed: 10, reach: 12 });
        become(c, 'march');
        break;
    }
    // Its key: out of the middle of its back; everything round the front's tin
    const [k, tin, legs] = c.parts, back = ahead(-1.55);
    k.pos = { x: back.x, y: y + 3.2, z: back.z };
    k.radius = c.mode === 'stopped' ? 1.35 : 1.05;
    tin.pos = { ...ahead(0.35), y: y + 3.1 };
    legs.pos = { ...ahead(0.1), y: y + 1.2 };
  },
};
