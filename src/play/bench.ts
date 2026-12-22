// Rivet's bench: a new part fitted (you're held while it's welded on, then shown what it does), him put back together
// after a fall, and what he's wearing.
import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../game/weapons';
import { skinLook } from '../render/skins';
import { FIT, HAULER } from '../story/script';
import { TOOLS, type ToolId, HELD_TOOLS } from '../game/tools';
import { keysFor, padKindOf, padName } from '../keys';
import { storeSave } from '../save';
import { FIT_SHOW, FIT_WELD, arm, dialogue, hero, hud, input, muzzleAt, particles, save, settings, sound, veil } from './stage';
import { beamT, chapter, fit, setFit, sim } from './load';
import { afterFit, playing, setAfterFit } from './flow';

/** Where each tool goes on him (height, m): the fitting looks there. */
const FIT_FOCUS: Record<ToolId, number> = { springBoots: 0.2, gravityBoots: 0.25, edgeBlade: 0.85, aegisShell: 1.3, rayLine: 0.95, clipDash: 1.0 };

export function gunMuzzle(): THREE.Vector3 {
  return settings.thirdPerson ? hero.muzzleWorld(muzzleAt) : arm.muzzleWorld(muzzleAt);
}

/** Home after CULL's ambush: dark on the floor by Rivet's bench while he brings the suit back (t: seconds in, once he's started). */
export let repair: { t: number | null; wide: THREE.Vector3; wideLook: THREE.Vector3; cam: THREE.Vector3; look: THREE.Vector3 } | null = null;

/** Rivet's fitting starts, once he's home, here and nothing else is going on. */
export function startFit(): void {
  if (fit || !save.fitting.length || !playing || dialogue.talking || beamT !== null) return;
  if (chapter !== 'hub' && chapter !== 'hauler') return;
  const tool = save.fitting[0];
  const p = sim.player;
  const rivet = sim.level.npcs?.find((n) => n.id === 'rivet')?.pos ?? { x: p.pos.x - Math.sin(p.yaw) * 2.8, y: p.pos.y, z: p.pos.z - Math.cos(p.yaw) * 2.8 };
  // From beside the two of them while Rivet talks; then in close on the part while he fits it
  const dx = rivet.x - p.pos.x, dz = rivet.z - p.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  const side = { x: -dz / len, z: dx / len }; // (to his right, as he faces Rivet)
  const h = FIT_FOCUS[tool];
  const wideOff = len * 0.6 + 1.9;
  const wide = new THREE.Vector3(p.pos.x + dx * 0.5 + side.x * wideOff, p.pos.y + 1.6, p.pos.z + dz * 0.5 + side.z * wideOff);
  const wideLook = new THREE.Vector3(p.pos.x + dx * 0.5, p.pos.y + 0.95, p.pos.z + dz * 0.5);
  const near = h < 0.6 ? 1.6 : 1.9;
  const cam = new THREE.Vector3(p.pos.x + dx * 0.2 + side.x * near, p.pos.y + h + 0.5, p.pos.z + dz * 0.2 + side.z * near);
  const look = new THREE.Vector3(p.pos.x + dx * 0.05, p.pos.y + h, p.pos.z + dz * 0.05);
  setFit({ tool, t: null, wide, wideLook, cam, look });
  dialogue.talk(FIT[tool].before, () => {
    if (fit) fit.t = 0;
  });
}

/** The fitting's welding and showing: the action waits. At the end of the welding it's on. */
export function stepFit(dt: number): void {
  if (!fit || fit.t === null) return;
  const before = fit.t;
  fit.t += dt;
  const { tool } = fit;
  const p = sim.player.pos;
  const at = { x: p.x, y: p.y + FIT_FOCUS[tool], z: p.z };
  if (fit.t < FIT_WELD && Math.floor(fit.t / 0.12) !== Math.floor(before / 0.12)) {
    // Rivet's welding it on
    particles.burst({ x: at.x + (Math.random() - 0.5) * 0.4, y: at.y + (Math.random() - 0.5) * 0.25, z: at.z + (Math.random() - 0.5) * 0.4 }, ['#ffffff', '#fff3b0', '#ffb040'], 8, 3, 0.04, 0.35, 6);
    sound.play('hit', { volume: 0.35, rate: 1.6 + Math.random() * 0.4 });
  }
  if (before < FIT_WELD && fit.t >= FIT_WELD) {
    // On
    save.fitting = save.fitting.filter((x) => x !== tool);
    storeSave(save);
    sim.fitTool(tool);
    hero.forge(tool);
    const t = TOOLS[tool];
    particles.burst(at, ['#ffffff', t.colour], 40, 5, 0.08, 0.6, 2);
    sound.play('checkpoint', { volume: 0.8 });
    sound.play('zap', { volume: 0.5, rate: 1.4 });
    hud.say(HELD_TOOLS.includes(tool) ? `${t.name}: MADE TO FIT` : `${t.name} FITTED`, 2.5);
  }
  if (fit.t >= FIT_SHOW) {
    setFit(null);
    const t = TOOLS[tool];
    hud.note(t.blurb.toUpperCase(), toolHow(tool), 8, t.colour);
    dialogue.radio([...FIT[tool].after, ...afterFit]);
    setAfterFit([]);
  }
}

/** How a tool's used, for the note when it's fitted. */
export function toolHow(id: ToolId): string {
  if (id === 'rayLine') return `${keysFor(settings.keys, 'line')}, middle mouse or pad LB at a glowing anchor: it pulls you there (or swings you, in the rail yard). At a small machine: it yanks it to you`;
  if (id === 'clipDash') return `in mid-air, press slide (${keysFor(settings.keys, 'slide')}, pad ${padName(settings.pad.slide[0] ?? 'B', padKindOf(input.padDevice?.id))}): a dash that shots and glitch walls go through`;
  if (id === 'edgeBlade') return `${keysFor(settings.keys, 'blade')}, a mouse side button or pad RB: tap to swing · hold to lunge · swing mid-slide: a sword dash that sends shots back`;
  return TOOLS[id].how;
}

/** What to press to talk or use, on what you're playing with. */
export function useKey(): string {
  return input.padActive ? 'Y' : keysFor(settings.keys, 'use').split(' / ')[0];
}

export function dress(weapon: WeaponId): void {
  if (weapon === 'buster') {
    const look = skinLook(save.skin);
    hero.setColors(look.main, look.light, look);
    arm.setColors(look.main, look.light, look);
  } else {
    const w = WEAPONS[weapon];
    hero.setColors(w.main, w.light);
    arm.setColors(w.main, w.light);
  }
}

/** Home from the fall: he's on the floor by Rivet's bench, dark; Rivet talks, then works, then he's back. */
export function startRepair(): void {
  const rivet = sim.level.npcs?.find((n) => n.id === 'rivet');
  const p = sim.player;
  if (rivet) {
    p.pos = { x: rivet.pos.x + 2.4, y: rivet.pos.y, z: rivet.pos.z + 1.1 };
    p.yaw = Math.atan2(2.4, 1.1);
  }
  p.vel = { x: 0, y: 0, z: 0 };
  p.pitch = 0;
  p.grounded = true;
  const to = rivet?.pos ?? { x: p.pos.x - Math.sin(p.yaw) * 2.6, y: p.pos.y, z: p.pos.z - Math.cos(p.yaw) * 2.6 };
  const dx = to.x - p.pos.x, dz = to.z - p.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  const side = { x: -dz / len, z: dx / len };
  const wide = new THREE.Vector3(p.pos.x + dx * 0.5 + side.x * (len * 0.7 + 2.4), p.pos.y + 2.2, p.pos.z + dz * 0.5 + side.z * (len * 0.7 + 2.4));
  const wideLook = new THREE.Vector3(p.pos.x + dx * 0.4, p.pos.y + 0.5, p.pos.z + dz * 0.4);
  const cam = new THREE.Vector3(p.pos.x + side.x * 1.7, p.pos.y + 1.5, p.pos.z + side.z * 1.7);
  const look = new THREE.Vector3(p.pos.x - Math.sin(p.yaw) * 0.6, p.pos.y + 0.3, p.pos.z - Math.cos(p.yaw) * 0.6);
  repair = { t: null, wide, wideLook, cam, look };
  hero.setColors('#3e3a3c', '#58524f');
  veil.style.background = '#000000';
  veil.style.opacity = '1';
  dialogue.talk(HAULER.repair, () => {
    if (repair) repair.t = 0;
  });
}

export const REPAIR = { weld: 4.2, up: 4.6, end: 7 };

/** Rivet bringing the suit back: sparks, a boot count, then the lights come on and he's up. */
export function stepRepair(dt: number): void {
  if (!repair) return;
  if (repair.t === null) return;
  const before = repair.t;
  repair.t += dt;
  const t = repair.t;
  const p = sim.player.pos;
  const at = { x: p.x - Math.sin(sim.player.yaw) * 0.5, y: p.y + 0.3, z: p.z - Math.cos(sim.player.yaw) * 0.5 };
  if (t < REPAIR.weld && Math.floor(t / 0.1) !== Math.floor(before / 0.1)) {
    particles.burst({ x: at.x + (Math.random() - 0.5) * 0.5, y: at.y + Math.random() * 0.2, z: at.z + (Math.random() - 0.5) * 0.5 }, ['#ffffff', '#fff3b0', '#ffb040', '#5ef0c8'], 8, 3, 0.04, 0.35, 6);
    sound.play('hit', { volume: 0.3, rate: 1.5 + Math.random() * 0.5 });
  }
  for (const [k, n] of [[0.2, 1], [1.4, 23], [2.6, 71], [3.8, 100]] as const)
    if (before < k && t >= k) {
      hud.note('REBOOTING', `ULTRA SUIT ${n}%`, 1.4, n === 100 ? '#5ef0c8' : '#ffb040');
      sound.play('select', { volume: 0.4, rate: 0.8 + n / 100 });
    }
  if (before < REPAIR.up && t >= REPAIR.up) {
    // Lights on
    const w = WEAPONS[sim.arsenal.equipped];
    dress(sim.arsenal.equipped);
    hud.flashBeam();
    particles.burst({ x: p.x, y: p.y + 1, z: p.z }, ['#ffffff', '#5ef0c8', w.light], 40, 5, 0.08, 0.6, 2);
    sound.play('checkpoint', { volume: 0.9 });
    sound.play('zap', { volume: 0.6, rate: 1.2 });
    hud.say('ONLINE', 2);
  }
  if (t >= REPAIR.end) {
    repair = null;
    dialogue.radio(HAULER.repaired);
  }
}
