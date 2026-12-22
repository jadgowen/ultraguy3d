// The films: each boss's way in and way out, shot by shot (src/game/cinema.ts says when).
import * as THREE from 'three';
import { RAY } from '../game/ray';
import { FOG } from '../game/fog';
import { CINE_WALL, NORMAL } from '../game/normal';
import { CLIP } from '../game/clip';
import { DEPTH } from '../game/depth';
import { MESH } from '../game/meshboss';
import { FIELD_MIDDLE, VOID } from '../game/cullArena';
import { FULL } from '../game/cullFull';
import { PENROSE, penroseEye } from '../game/penrose';
import { SCALE } from '../game/scale';
import { bossCentre } from '../game/boss';
import { EDGE } from '../game/edge';
import { FACE } from '../game/face';
import { VERTEX } from '../game/vertex';
import { cine, sim } from './load';

/** CULL rising (its transformation): low on you, it glitching over you; wide as it climbs over the middle
 *  and the cores come in from everywhere; under it, looking up, as it unfolds; then its eye, opening, on you. */
export function riseShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const b = sim.boss!;
  const R = FULL.rise;
  const c = bossCentre(b);
  const it = new THREE.Vector3(c.x, c.y, c.z);
  const p = sim.player.pos;
  const you = new THREE.Vector3(p.x, p.y + 1.4, p.z);
  const mid = new THREE.Vector3(FIELD_MIDDLE.x, VOID.top, FIELD_MIDDLE.z);
  const k = (a: number, z: number) => {
    const q = Math.min(1, Math.max(0, (t - a) / (z - a)));
    return q * q * (3 - 2 * q);
  };
  if (t < R.cores) {
    // Low, behind you: it, glitching, starting to go up
    const toIt = it.clone().sub(you).setY(0).normalize();
    const side = new THREE.Vector3(-toIt.z, 0, toIt.x);
    return { pos: you.clone().addScaledVector(toIt, -2.2).addScaledVector(side, 1.1).setY(p.y + 0.6), look: it };
  }
  if (t < R.unfold) {
    // Wide, from out over the void, turning: the cores coming in from all round
    const e = k(R.cores, R.unfold);
    const a = 0.8 + e * 0.9;
    return { pos: mid.clone().add(new THREE.Vector3(Math.sin(a) * 30, 6 + e * 6, Math.cos(a) * 30)), look: it.clone().lerp(mid, 0.25) };
  }
  if (t < R.open) {
    // Underneath, looking up as it unfolds over you
    const e = k(R.unfold, R.open);
    return { pos: mid.clone().add(new THREE.Vector3(4, 1.6, 6)), look: it.clone().add(new THREE.Vector3(0, -2 + e * 2, 0)) };
  }
  // Its eye, opening, from you: in, slowly
  const e = k(R.open, R.time);
  return { pos: you.clone().lerp(it, 0.1 + e * 0.15), look: it };
}

export function cineShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  if (b.vertex) return vertexShot(t);
  if (b.face) return faceShot(t);
  if (b.fog) return fogShot(t);
  if (b.mesh) return meshShot(t);
  if (b.scale) return scaleShot(t);
  if (b.penrose) return penroseShot(t);
  if (b.clip) return clipShot(t);
  if (b.normal) return normalShot(t);
  if (b.ray) return rayShot(t);
  if (b.edge) return edgeShot(t);
  if (b.depth) return depthShot(t);
  const c = bossCentre(b);
  const cull = new THREE.Vector3(c.x, c.y, c.z);
  const hall = new THREE.Vector3(b.spawn.x, VOID.top + 4, b.spawn.z);
  const you = cine!;
  const p = sim.player.pos;
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const shots: [number, () => { pos: THREE.Vector3; look: THREE.Vector3 }][] = [
    [0, () => {
      // Beside you, three-quarters on: you, and it, across the hall
      const e = k(0, 3.2);
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const pos = new THREE.Vector3(p.x, p.y + 1.7 + e * 0.5, p.z).addScaledVector(right, 2.8 - e * 0.4).addScaledVector(fwd, 1.2 + e * 1.0);
      return { pos, look: new THREE.Vector3(p.x, p.y + 1.6, p.z).lerp(cull, 0.7) };
    }],
    [3.2, () => {
      // Inside, high in a front corner, turning to watch the walls go round the room
      const e = k(3.2, 6.8);
      const a = 0.55 - e * 1.1;
      return { pos: hall.clone().add(new THREE.Vector3(Math.sin(a) * 11.5, 7.5 + e * 3, Math.cos(a) * 11.5)), look: hall.clone().add(new THREE.Vector3(-Math.sin(a) * 6, 3, -Math.cos(a) * 6)) };
    }],
    [6.8, () => {
      const e = k(6.8, 10.8);
      const a = 2.5 - e * 0.7;
      return { pos: hall.clone().add(new THREE.Vector3(Math.sin(a) * (17 + e * 8), -2.2 + e * 12, Math.cos(a) * (17 + e * 8))), look: hall.clone().setY(VOID.top + 2 + e * 2) };
    }],
    [10.8, () => {
      const e = k(10.8, 13);
      const toYou = new THREE.Vector3(p.x - c.x, 0, p.z - c.z).normalize();
      return { pos: cull.clone().addScaledVector(toYou, 6.5 - e * 3).add(new THREE.Vector3(0, 0.6 - e * 0.3, 0)), look: cull };
    }],
  ];
  if (t >= VOID.cine.end - 1.5) return null;
  return crossfade(t, shots);
}

function crossfade(t: number, shots: [number, () => { pos: THREE.Vector3; look: THREE.Vector3 }][]): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  let i = 0;
  while (i + 1 < shots.length && t >= shots[i + 1][0]) i++;
  const now = shots[i][1]();
  // Crossfade from the last shot over its first moments
  const blend = i > 0 ? k(shots[i][0], shots[i][0] + 0.7) : 1;
  if (blend >= 1) return now;
  const before = shots[i - 1][1]();
  const e = blend * blend * (3 - 2 * blend);
  return { pos: before.pos.lerp(now.pos, e), look: before.look.lerp(now.look, e) };
}

/**
 * VERTEX's cinematic, filmed: over your shoulder into the quiet tower, tilting up to the light at the
 * hatch; from the floor, looking up at it perched on the rim; wide from the side as it drops and lands; in
 * close as it opens up and talks; then back to you.
 */
function vertexShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const v = b.vertex!;
  const c = VERTEX.cine;
  if (t >= c.end - 1.5) return null;
  const vc = bossCentre(b);
  const ball = new THREE.Vector3(vc.x, vc.y, vc.z);
  const mid = new THREE.Vector3((v.min.x + v.max.x) / 2, v.floorY, (v.min.z + v.max.z) / 2);
  const hatch = mid.clone().setY(v.floorY + c.hatch);
  const you = cine!;
  const p = sim.player.pos;
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      // Over your shoulder, into the tower; tilting up to the light at the hatch
      const e = ease(k(0.3, 2.6));
      const pos = new THREE.Vector3(p.x, p.y + 2.2 + e * 0.6, p.z).addScaledVector(fwd, -2.6 + e * 0.8).add(new THREE.Vector3(-fwd.z * 0.9, 0, fwd.x * 0.9));
      return { pos, look: mid.clone().setY(v.floorY + 2.5).lerp(hatch, e * 0.85) };
    }],
    [c.peekAt + 0.1, () => {
      // Up under the roof, close, looking up at it on the rim
      const e = k(c.peekAt, c.dropAt);
      return { pos: hatch.clone().add(new THREE.Vector3(-3 - e * 0.6, -4.8 + e * 0.4, 4.2 + e * 0.6)), look: ball.clone().lerp(hatch, 0.2) };
    }],
    [c.dropAt + 0.15, () => {
      // Wide, from the side, high, following it down; then the landing
      const e = ease(k(c.dropAt, c.showFrom));
      return { pos: mid.clone().add(new THREE.Vector3(12 - e * 2, 6.5 - e * 3, 9 - e * 1)), look: ball.clone().lerp(mid.clone().setY(v.floorY + 1.5), 0.3) };
    }],
    [c.showFrom - 0.5, () => {
      // In close, from where you are: it opens up, and talks
      const e = ease(k(c.showFrom - 0.5, c.end - 1.5));
      const toYou = new THREE.Vector3(p.x - vc.x, 0, p.z - vc.z).normalize();
      return { pos: ball.clone().addScaledVector(toYou, 6.8 - e * 2.4).add(new THREE.Vector3(0, 0.5 - e * 0.2, 0)), look: ball };
    }],
  ]);
}

/**
 * FACE's cinematic, filmed: over your shoulder from the doorway, its bare core hanging in the dark hall;
 * low by a pylon, tilting up as the pylons light and the field rolls on overhead; circling it close as its
 * panels fly in; in close from your side as its shell seals and it talks; then back to you.
 */
function faceShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const f = b.face!;
  const c = FACE.cine;
  if (t >= c.end - 1.5) return null;
  const fc = bossCentre(b);
  const core = new THREE.Vector3(fc.x, fc.y, fc.z);
  const floor = f.floorY;
  const you = cine!;
  const p = sim.player.pos;
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  const toYou = new THREE.Vector3(p.x - fc.x, 0, p.z - fc.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  return crossfade(t, [
    [0, () => {
      // Just ahead of you on the landing (behind is the doorway's water): the dark hall, its bare core in the middle
      const e = ease(k(0, c.powerFrom));
      const pos = new THREE.Vector3(p.x, p.y + 2.4 - e * 0.4, p.z).addScaledVector(fwd, 0.4 + e * 1.6).addScaledVector(new THREE.Vector3(-fwd.z, 0, fwd.x), 0.8);
      return { pos, look: core.clone().setY(core.y - 0.5) };
    }],
    [c.powerFrom, () => {
      // Low, by a pylon to the side of it, tilting up as the field comes on
      const e = ease(k(c.powerFrom, c.buildFrom));
      const pylon = core.clone().addScaledVector(toYou, 4).addScaledVector(side, -6).setY(floor);
      const pos = pylon.clone().addScaledVector(toYou, 4.5).addScaledVector(side, 3.2 - e * 0.8).setY(floor + 1.4);
      const up = core.clone().setY(9);
      return { pos, look: pylon.clone().setY(floor + 5.4).lerp(up, e * 0.4) };
    }],
    [c.buildFrom - 0.2, () => {
      // Circling it, close, as its panels fly in
      const e = k(c.buildFrom - 0.2, c.sealAt);
      const a = -0.9 + e * 1.5;
      const dir = toYou.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      return { pos: core.clone().addScaledVector(dir, 10 - e * 1.5).add(new THREE.Vector3(0, 2.2 - e * 1.6, 0)), look: core };
    }],
    [c.sealAt - 0.1, () => {
      // In close, from your side: sealed, eyes lit, talking
      const e = ease(k(c.sealAt, c.end - 1.5));
      return { pos: core.clone().addScaledVector(toYou, 8.4 - e * 2).add(new THREE.Vector3(0, 0.3, 0)), look: core };
    }],
  ]);
}

/**
 * FOG's cinematic, filmed: over your shoulder at the grove, every lantern lit; backing away
 * before it as it comes across the grove, a paleness in the dark, the lanterns going out behind it; low in front of you,
 * looking up as it stands up out of the mist, Pip glowing in its chest; in close on its hood as it talks;
 * back over your shoulder as it sinks into the mist; then back to you.
 */
function fogShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const f = b.fog!;
  const c = FOG.cine;
  if (t >= c.end - 1.5) return null;
  const you = cine!;
  const p = sim.player.pos;
  const y0 = f.floorY;
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const from = new THREE.Vector3(f.cineFrom.x, y0, f.cineFrom.z);
  const to = new THREE.Vector3(f.cineTo.x, y0, f.cineTo.z);
  const trail = to.clone().sub(from).setY(0).normalize();
  const across = new THREE.Vector3(-trail.z, 0, trail.x);
  const toYou = new THREE.Vector3(p.x - to.x, 0, p.z - to.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      // Over your shoulder: the grove, every lantern lit, the far side of it
      const e = ease(k(0, c.trailFrom));
      const pos = new THREE.Vector3(p.x, p.y + 2.3, p.z).addScaledVector(fwd, -1.6 + e * 0.8).addScaledVector(right, 0.9);
      return { pos, look: from.clone().setY(y0 + 1.2 - e * 0.6) };
    }],
    [c.trailFrom - 0.3, () => {
      // Backing away before it as it comes, over the stones, the lanterns going out behind it
      const e = ease(k(c.trailFrom, c.trailTo));
      const at = from.clone().lerp(to, e);
      const pos = at.clone().addScaledVector(across, 3.4).addScaledVector(trail, 6.5 - e * 2).setY(y0 + 4.6);
      return { pos, look: at.clone().setY(y0 + 1.8) };
    }],
    [c.riseAt - 0.4, () => {
      // Low, in front of you, looking up as it stands up out of the mist
      const e = ease(k(c.riseAt, c.riseAt + 1.6));
      const pos = to.clone().addScaledVector(toYou, 3.3).addScaledVector(side, 1.3).setY(y0 + 0.7);
      return { pos, look: to.clone().setY(y0 + 0.8 + e * 1.6) };
    }],
    [c.riseAt + 1.9, () => {
      // In close on its hood as it talks, then down to Pip in its chest
      const e = ease(k(c.riseAt + 1.9, c.sinkAt));
      const pos = to.clone().addScaledVector(toYou, 2.9 - e * 0.4).addScaledVector(side, 0.5).setY(y0 + 2.9 - e * 0.6);
      return { pos, look: to.clone().setY(y0 + 3 - e * 1.2) };
    }],
    [c.sinkAt - 0.1, () => {
      // Back over your shoulder as it sinks into the mist
      const e = ease(k(c.sinkAt, c.end - 1.5));
      const pos = new THREE.Vector3(p.x, p.y + 2.2, p.z).addScaledVector(toYou, 1.4 - e * 0.4).addScaledVector(side, 0.8);
      return { pos, look: to.clone().setY(y0 + 1.6 - e * 0.8) };
    }],
  ]);
}

/**
 * DEPTH's cinematic, filmed: over your shoulder at the empty seam in the floor; low at its foot, looking up as
 * the plates stack, rising with them; high over the top as its armour closes; in close on its eye as it opens;
 * from behind you as it sorts you (the column beside you); then back to you.
 */
function depthShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const c = DEPTH.cine;
  if (t >= c.end - 1.5) return null;
  const you = cine!;
  const p = sim.player.pos;
  const base = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
  const eye = base.clone().setY(b.pos.y + DEPTH.centreY);
  const top = base.clone().setY(b.pos.y + DEPTH.height);
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const toYou = new THREE.Vector3(p.x - base.x, 0, p.z - base.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  const stacked = c.stackFrom + (DEPTH.plates - 1) * c.stackEvery + c.rise;
  return crossfade(t, [
    [0, () => {
      // Over your shoulder: the seam of light in the floor, and nothing on it
      const e = ease(k(0, c.stackFrom + 0.6));
      const pos = new THREE.Vector3(p.x, p.y + 2.2, p.z).addScaledVector(fwd, -1.4 + e * 1.2).addScaledVector(right, 0.8);
      return { pos, look: base.clone().setY(b.pos.y + 0.5 + e * 1.5) };
    }],
    [c.stackFrom + 0.4, () => {
      // Low by its foot, looking up as it stacks, rising with it
      const e = ease(k(c.stackFrom + 0.4, stacked));
      const pos = base.clone().addScaledVector(toYou, 6).addScaledVector(side, 3.5 - e * 2).setY(b.pos.y + 0.6 + e * 3);
      return { pos, look: base.clone().setY(b.pos.y + 1 + e * (DEPTH.height - 2)) };
    }],
    [c.lidAt - 0.3, () => {
      // High over the top: the armour closing
      const e = ease(k(c.lidAt - 0.3, c.eyeAt));
      const pos = top.clone().addScaledVector(toYou, 4.5 - e).addScaledVector(side, -2 + e).add(new THREE.Vector3(0, 4 - e, 0));
      return { pos, look: top };
    }],
    [c.eyeAt - 0.2, () => {
      // In close on its eye as it opens and finds you
      const e = ease(k(c.eyeAt - 0.2, c.sortAt));
      const dir = toYou.clone().addScaledVector(side, 0.35 - e * 0.35).normalize();
      return { pos: eye.clone().addScaledVector(dir, DEPTH.half * 1.5 + 5.5 - e * 1.5).add(new THREE.Vector3(0, 0.4, 0)), look: eye };
    }],
    [c.sortAt - 0.4, () => {
      // Behind you and up: the column beside you, the tower over you both
      const e = ease(k(c.sortAt - 0.4, c.end - 1.5));
      const pos = new THREE.Vector3(p.x, p.y + 3.5 + e, p.z).addScaledVector(toYou, 4.5 + e).addScaledVector(side, 1.5);
      return { pos, look: new THREE.Vector3(p.x, p.y + 1, p.z).lerp(eye, 0.45) };
    }],
  ]);
}

/**
 * MESH's cinematic, filmed: over your shoulder at a hall with nobody in it; low over the floor as it humps up and
 * something stands up out of it; round it as it tries on all six; in close as it talks; and high up, looking down
 * on you, very small, as it goes back under you.
 */
function scaleShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, end = SCALE.introTime;
  if (t >= end - 0.9) return null;
  // Down on the paving with something the size of a mouse, and you a tower behind it; then side on, as it comes up
  // past your knees, your guns, your roof; then over your shoulder, and it hasn't stopped
  const p = sim.player.pos, at = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z), you = new THREE.Vector3(p.x, p.y, p.z);
  const toYou = you.clone().sub(at).setY(0).normalize(), side = new THREE.Vector3(-toYou.z, 0, toYou.x), size = b.scale!.size;
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a))), ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => ({ pos: at.clone().addScaledVector(toYou, -2.6 - size * 1.5 + k(0, 2.2) * 0.4).addScaledVector(side, 0.5).setY(b.pos.y + 0.55 + size * 0.4), look: at.clone().addScaledVector(toYou, 6).setY(b.pos.y + 1.4) })],
    [2.1, () => { const e = ease(k(2.1, 4.4)); return { pos: at.clone().lerp(you, 0.5).addScaledVector(side, 15 + e * 9).setY(b.pos.y + 2.4 + e * 2.4), look: at.clone().lerp(you, 0.5 - e * 0.22).setY(b.pos.y + 1.6 + e * 4) }; }],
    [4.3, () => { const e = ease(k(4.3, end - 0.9)); return { pos: you.clone().addScaledVector(toYou, 5 + e * 1.5).addScaledVector(side, -2.6).setY(p.y + 3), look: at.clone().setY(b.pos.y + 5 + e * 3) }; }],
  ]);
}

/** VANTAGE builds itself: from right under it, looking up; round the side of it, where it doesn't meet; and down
 *  its own eye's line, where it does. */
function penroseShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, end = PENROSE.introTime;
  if (t >= end - 0.9) return null;
  const c = bossCentre(b), it = new THREE.Vector3(c.x, c.y, c.z), e = penroseEye(b), p = sim.player.pos;
  const eye = new THREE.Vector3(e.x, e.y + 1.55, e.z), away = eye.clone().sub(it).setY(0).normalize(), side = new THREE.Vector3(-away.z, 0, away.x);
  const k = (a: number, z: number) => { const q = Math.min(1, Math.max(0, (t - a) / (z - a))); return q * q * (3 - 2 * q); };
  return crossfade(t, [
    [0, () => ({ pos: new THREE.Vector3(p.x, p.y + 0.5, p.z).lerp(it.clone().setY(p.y + 0.5), 0.35 + 0.1 * k(0, 1.7)), look: it })],
    [1.6, () => { const a = k(1.6, 3.3); return { pos: it.clone().addScaledVector(side, 17 - a * 3).addScaledVector(away, -6 + a * 12).setY(it.y + 1.5 - a * 5), look: it }; }],
    [3.1, () => ({ pos: eye.clone().lerp(it, 0.02 + 0.12 * k(3.1, end - 0.9)), look: it })],
  ]);
}

function meshShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, m = b.mesh!, c = MESH.cine;
  if (t >= c.end - 1.2) return null;
  const p = sim.player.pos, you = cine!, floor = m.floorY;
  const centre = new THREE.Vector3(m.home.x, floor + 3.4, m.home.z);
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const toYou = new THREE.Vector3(p.x - centre.x, 0, p.z - centre.z).normalize(), side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a))), ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      const e = ease(k(0, c.rise));
      return { pos: new THREE.Vector3(p.x, p.y + 2.4, p.z).addScaledVector(fwd, -2 + e).addScaledVector(right, 1), look: centre.clone().setY(floor + 1.2) };
    }],
    [c.rise - 0.4, () => {
      const e = ease(k(c.rise - 0.4, c.shapes));
      return { pos: centre.clone().addScaledVector(toYou, 9.5 - e * 1.5).addScaledVector(side, 3).setY(floor + 1.5), look: centre.clone().setY(floor + 1.6 + e * 2) };
    }],
    [c.shapes - 0.1, () => {
      const e = k(c.shapes, c.talk), a = 0.35 - e * 1.5;
      return { pos: centre.clone().addScaledVector(toYou, Math.cos(a) * 8.5).addScaledVector(side, Math.sin(a) * 8.5).setY(floor + 2.6 + e), look: centre.clone().setY(floor + 3.6) };
    }],
    [c.talk - 0.1, () => {
      const e = ease(k(c.talk, c.sink));
      return { pos: centre.clone().addScaledVector(toYou, 10.5 - e * 2).addScaledVector(side, -1.2).setY(floor + 2.4), look: centre.clone().setY(floor + 4) };
    }],
    [c.sink - 0.2, () => {
      const e = ease(k(c.sink, c.end - 1.2)), you3 = new THREE.Vector3(p.x, p.y + 1, p.z);
      return { pos: you3.clone().addScaledVector(toYou, 5 - e * 1.5).setY(floor + 11 - e * 5), look: you3.lerp(centre, 0.45 - e * 0.2) };
    }],
  ]);
}

/**
 * CLIP's cinematic, filmed: over your shoulder at the empty middle of the island; low, looking up at it as
 * it renders in from the head down; in close on its face as it talks; up high and wide as it copies itself
 * in a ring round you; in front as they snap back together; from the side as it brings the sheet down between you; then back to you.
 */
function clipShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const c = CLIP.cine;
  if (t >= c.end - 1.5) return null;
  const p = sim.player.pos;
  const home = b.clip!.home;
  const centre = new THREE.Vector3(home.x, home.y + CLIP.centreY, home.z);
  const head = centre.clone().setY(home.y + 2.2);
  const toYou = new THREE.Vector3(p.x - home.x, 0, p.z - home.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      // Over your shoulder, high: the empty middle of the island, the edge of the world past it
      const e = ease(k(0, c.build[0] + 0.6));
      const pos = new THREE.Vector3(p.x, p.y + 3.6 - e * 1.5, p.z).addScaledVector(toYou, 2.6 - e * 1.8).addScaledVector(side, 0.9);
      return { pos, look: centre.clone().setY(home.y + 1.6 + e * 0.6) };
    }],
    [c.build[0] + 0.4, () => {
      // Low in front, looking up at it as it renders in, head first
      const e = ease(k(c.build[0] + 0.4, c.build[1] + 0.4));
      const pos = centre.clone().addScaledVector(toYou, 4.2 - e * 0.8).addScaledVector(side, 1.2 - e * 0.6).setY(home.y + 0.4);
      return { pos, look: head.clone().setY(head.y - e * 0.8) };
    }],
    [c.build[1] + 0.4, () => {
      // In close on its face as it talks
      const e = ease(k(c.build[1] + 0.4, c.splitAt));
      return { pos: head.clone().addScaledVector(toYou, 2.6 - e * 0.5).addScaledVector(side, -0.4), look: head.clone().setY(head.y - 0.15) };
    }],
    [c.splitAt - 0.1, () => {
      // Up high and wide: the ring of it round you, the whole island under it
      const e = ease(k(c.splitAt - 0.1, c.mergeAt - 0.4));
      const a = 0.5 + e * 0.6;
      const dir = toYou.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      return { pos: centre.clone().addScaledVector(dir, 17 - e * 4).setY(home.y + 12 - e * 4), look: centre.clone().lerp(new THREE.Vector3(p.x, p.y, p.z), 0.35) };
    }],
    [c.mergeAt - 0.35, () => {
      // In front, as they snap back into it
      const e = ease(k(c.mergeAt - 0.35, c.settle));
      return { pos: centre.clone().addScaledVector(toYou, 6 - e * 1.6).addScaledVector(side, 1.4).setY(home.y + 1.5), look: centre.clone().setY(centre.y + 0.4) };
    }],
    [c.settle - 0.15, () => {
      // Off to one side, along the sheet as it comes down between you: the world this side, and the lines that side
      const e = ease(k(c.settle - 0.15, c.end - 1.5));
      return { pos: centre.clone().addScaledVector(side, 9.5 - e * 1.5).addScaledVector(toYou, 7.5).setY(home.y + 4.6 - e), look: centre.clone().addScaledVector(toYou, 1.6) };
    }],
  ]);
}

/**
 * NORMAL's cinematic, filmed: low behind you by the door, the dark hall, its lights coming on; over its shoulder as it
 * points at a wall; back in a corner, wide, as the whole hall goes over, weights and all, and it points again and
 * back it goes; in close on its head as it points at you.
 */
function normalShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, n = b.normal!, C = NORMAL.cine;
  if (t >= C.end - 1.5) return null;
  const r = n.room, floor = r.centre.y - r.half, p = sim.player.pos;
  const it = new THREE.Vector3(r.centre.x, floor + NORMAL.centreY, b.spawn.z), head = it.clone().setY(floor + NORMAL.height - 0.8);
  const w = new THREE.Vector3(CINE_WALL.x, 0, CINE_WALL.z);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      const e = ease(k(0, C.point));
      return { pos: new THREE.Vector3(r.centre.x + 2.2 - e, floor + 1 + e * 0.6, r.centre.z + r.half - 1.4), look: it.clone().setY(floor + 5 + e * 3) };
    }],
    [C.point - 0.1, () => {
      const e = ease(k(C.point, C.tip));
      return { pos: head.clone().addScaledVector(w, -7 + e).add(new THREE.Vector3(0, 2.2, 6)), look: head.clone().addScaledVector(w, 8).setY(head.y - 1.5) };
    }],
    [C.tip - 0.15, () => {
      // The middle of the hall stays put; everything goes round it
      const e = ease(k(C.tip, C.you));
      return { pos: new THREE.Vector3(r.centre.x - 2 + e * 4, r.centre.y + 2.5 - e * 2, r.centre.z + r.half - 1.2), look: new THREE.Vector3(r.centre.x, r.centre.y - 2, r.centre.z - 3) };
    }],
    [C.you - 0.2, () => {
      const e = ease(k(C.you, C.end - 1.5)), toYou = new THREE.Vector3(p.x - it.x, 0, p.z - it.z).normalize(), side = new THREE.Vector3(-toYou.z, 0, toYou.x);
      return { pos: head.clone().addScaledVector(toYou, 9 - e * 1.5).addScaledVector(side, 3.5).setY(head.y - 2 + e * 0.6), look: head.clone().setY(head.y - 1.5) };
    }],
  ]);
}

/**
 * RAY's cinematic, filmed: low behind you, across its lantern room, the night, and it comes up out of the clouds over
 * the far edge like a moon; in close on it as its lid opens; over your shoulder as it comes in and its line finds
 * you; in on its eye as it fires one past your head; then back to you.
 */
function rayShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, C = RAY.cine;
  if (t >= C.end - 1.5) return null;
  const p = sim.player.pos, floor = b.ray!.floorY;
  const it = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
  const toYou = new THREE.Vector3(p.x - it.x, 0, p.z - it.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      const e = ease(k(0, C.rise[1]));
      return { pos: new THREE.Vector3(p.x + 2.6 - e, floor + 1 + e * 0.5, p.z + 3.4 - e * 1.4), look: new THREE.Vector3(0, floor + 2 + e * 2.6, -24) };
    }],
    [C.rise[1] + 0.25, () => {
      const e = ease(k(C.rise[1], C.over[0]));
      return { pos: it.clone().addScaledVector(toYou, 6.2 - e * 1.6).addScaledVector(side, 1.6 - e).setY(it.y - 0.7), look: it.clone() };
    }],
    [C.over[0] + 0.1, () => {
      const e = ease(k(C.over[0], C.fire - 1));
      return { pos: new THREE.Vector3(p.x, p.y + 1.7 - e * 0.3, p.z).addScaledVector(toYou, 2.8).addScaledVector(side, 1), look: it.clone().setY(it.y - 0.3) };
    }],
    [C.fire - 1, () => {
      const e = ease(k(C.fire - 1, C.end - 1.5));
      return { pos: it.clone().addScaledVector(toYou, 4.4 - e * 0.8).addScaledVector(side, -1.2).setY(it.y - 0.3), look: it.clone() };
    }],
  ]);
}

/**
 * EDGE's cinematic, filmed: low from the avenue, across the square, him small up on a roof with the sun behind
 * the city; under him, looking up; from the side as he leaps down; in close as he draws his blade down out of
 * the air; over your shoulder as the building he was stood on slides in half behind him and he doesn't look; in
 * close on his salute; then back to you.
 */
function edgeShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const e = b.edge!;
  const C = EDGE.cine;
  if (t >= C.end - 1.5) return null;
  const y = e.floorY;
  const p = sim.player.pos;
  const him = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
  const head = him.clone().setY(b.pos.y + 1.7);
  const toYou = new THREE.Vector3(p.x - him.x, 0, p.z - him.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const roof = e.perch ?? b.spawn;
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      // Low by the way in, across the square and its pylons to him, up on the roof
      const q = ease(k(0, 2.6));
      return { pos: new THREE.Vector3(p.x + 3.5, y + 1.0 + q * 1.4, p.z + 3 - q * 4), look: head.clone().setY(head.y - 3 + q * 2) };
    }],
    [2.2, () => {
      // Under him, looking up
      const q = ease(k(2.2, C.leap[0]));
      return { pos: new THREE.Vector3(roof.x + 4.5 - q, roof.y - 4, roof.z + 8 - q), look: head.clone() };
    }],
    [C.leap[0] - 0.1, () => {
      // From the side: the leap down
      const q = ease(k(C.leap[0], C.leap[1]));
      return { pos: new THREE.Vector3(e.min.x + 2, y + 4 - q * 2, b.spawn.z + 4 + q * 2), look: him.clone().setY(him.y + 1) };
    }],
    [C.leap[1] + 0.35, () => {
      // In close and low: he stands, raises a hand, and the blade comes down out of the air into it
      const q = ease(k(C.leap[1] + 0.4, C.draw[1]));
      return { pos: head.clone().addScaledVector(toYou, 3.2 - q * 0.6).addScaledVector(side, 1.2).setY(head.y - 0.9), look: head.clone().setY(head.y + 0.6 - q * 0.6) };
    }],
    [C.slice - 0.6, () => {
      // Over your shoulder: the building behind him comes apart; he doesn't so much as look
      const q = ease(k(C.slice - 0.6, C.salute));
      return { pos: new THREE.Vector3(p.x, 0, p.z).addScaledVector(toYou, 3.0 - q * 0.6).addScaledVector(side, -1.5).setY(p.y + 1.6 - q * 0.3), look: head.clone().setY(head.y + 2.6) };
    }],
    [C.salute - 0.1, () => {
      // In close, low, on his salute
      const q = ease(k(C.salute, C.end - 1.5));
      return { pos: head.clone().addScaledVector(toYou, 2.4 - q * 0.5).addScaledVector(side, 0.7).setY(head.y - 0.35), look: head.clone().setY(head.y + 0.05) };
    }],
  ]);
}
