// The Hauler, coming down in the street at the end of the first act.
import * as THREE from 'three';
import { HOMECOMING } from '../story/script';
import { RAMP_GROUP } from '../levels/homecoming';
import { dialogue, particles, sound, view } from './stage';
import { chapter, hauler, setHauler, sim, storyMeshes } from './load';

/** Seconds to the Hauler's engines' next roar. */
let engine = 0;

/** The Hauler's belly (where its dust comes from), and the time to its next puff. */
const haulerBelly = new THREE.Vector3();
let dustWait = 0;

/** Its engines and its dust, till it is down; then its ramp. */
export function haulerComing(dt: number): void {
  if (chapter === 'homecoming' && hauler === 'coming' && storyMeshes.haulerMoving) {
    // Its engines: a low roar, and the air shaking as it comes down
    engine -= dt;
    if (engine <= 0) {
      engine = 0.7;
      view.shake = Math.max(view.shake, 0.08);
      sound.play('wind', { volume: 0.8, rate: 0.45 });
      sound.play('whoosh', { volume: 0.35, rate: 0.35 });
    }
    // Its jets kick up the dust as it comes down low
    const high = storyMeshes.haulerAt(haulerBelly);
    if (high !== null && high < 9) {
      dustWait -= dt;
      if (dustWait <= 0) {
        dustWait = 0.06;
        const r = 2 + Math.random() * 5, a = Math.random() * Math.PI * 2;
        particles.burst({ x: haulerBelly.x + Math.cos(a) * r, y: 0.2, z: haulerBelly.z + Math.sin(a) * r }, ['#8a7a6a', '#a89888', '#6a5a50', '#7fe8ff'], 6, 4 + (9 - high), 0.18, 0.9, -1);
      }
    }
  }
  if (chapter === 'homecoming' && hauler === 'coming' && !storyMeshes.haulerMoving) {
    // Set down, the engines cut: its ramp is there to walk up
    setHauler('here');
    sim.restoreGroup(RAMP_GROUP);
    sim.fired.delete('board');
    view.shake = Math.max(view.shake, 0.4);
    // A ring of dust out from under it as it sets down
    if (storyMeshes.haulerAt(haulerBelly) !== null)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        particles.burst({ x: haulerBelly.x + Math.cos(a) * 6.5, y: 0.3, z: haulerBelly.z + Math.sin(a) * 6.5 }, ['#8a7a6a', '#a89888', '#6a5a50'], 5, 6, 0.25, 1.3, -0.5);
      }
    sound.play('land', { volume: 1, rate: 0.5 });
    sound.play('door', { volume: 0.8 });
    dialogue.radio(HOMECOMING.ramp);
  }
}
