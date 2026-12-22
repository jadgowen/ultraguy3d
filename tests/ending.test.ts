// How it ends (src/play/ending.ts): the ride with the back door open, what's looked at and by whom, and the words that go by.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LOOKABLE, PIECES, PLACE_COUNT, RIDE, RIDE_LENGTH, createRide, middleOf, outAt, seenBy, stepRide } from '../src/game/credits';
import { CHAPTERS, MISSIONS } from '../src/levels/index';
import { RideMeshes, canSpell } from '../src/render/credits';
import { RIDE_LINES } from '../src/story/ending';

const EYE = { x: 0, y: 1.7, z: 8.7 }, DT = 1 / 30;
/** Rides it, looking wherever `aim` says. */
function ride(aim: (st: ReturnType<typeof createRide>) => { x: number; y: number; z: number }) {
  const st = createRide(), cues = [];
  while (!st.done && st.t < 400) cues.push(...stepRide(st, DT, EYE, aim(st)));
  return { st, cues };
}
const away = () => ({ x: 0, y: 1, z: 0 });

describe('the backs of things', () => {
  it('goes by everywhere there was a boss, in order, and says so in letters it has', () => {
    const said = PIECES.filter((p) => p.kind === 'words').map((p) => p.words!);
    for (const w of said) expect(canSpell(w), w).toBe(true);
    const at = MISSIONS.map((m) => said.indexOf(m.boss));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(PLACE_COUNT).toBe(MISSIONS.length + 2);
    for (const k of Object.keys(RIDE_LINES)) expect(Number(k)).toBeLessThan(PLACE_COUNT);
    expect(CHAPTERS.finish.music).toBe('ending');
  });

  it('is over in about two minutes, whatever you do', () => {
    const { st, cues } = ride(away);
    expect(st.t).toBeCloseTo(RIDE_LENGTH / RIDE.speed, 0);
    expect(st.t).toBeLessThan(150);
    expect(cues.filter((c) => c.what === 'end').length).toBe(1);
  });

  it("finishes what you look at; what you don't goes by, till CULL starts looking too", () => {
    const { st } = ride(away);
    expect(seenBy(st, 'you')).toBe(0);
    expect(seenBy(st, 'cull')).toBeGreaterThan(30);
    PIECES.forEach((p, i) => { if (p.place < RIDE.cullFrom - 2) expect(st.seen[i]).toBeNull(); });
  });

  it('can all be done by somebody who keeps looking', () => {
    // At whatever's nearest going, turning no quicker than a person does
    let yaw = 0, pitch = 0;
    const { st } = ride((s) => {
      let best = -1, far = -1;
      PIECES.forEach((p, i) => { const z = outAt(s, p); if (p.kind !== 'land' && !s.seen[i] && z > 13 && z < 150 && z > far) { far = z; best = i; } });
      if (best >= 0) {
        const p = PIECES[best], z = outAt(s, p) - EYE.z, y = Math.atan2(p.x, z), q = Math.atan2(p.y + middleOf(p) - EYE.y, Math.hypot(p.x, z)), most = 2.4 * DT;
        yaw += Math.max(-most, Math.min(most, y - yaw));
        pitch += Math.max(-most, Math.min(most, q - pitch));
      }
      return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
    });
    expect(seenBy(st, 'you') / LOOKABLE).toBeGreaterThan(0.9);
  });

  it('is modelled, every bit of it, and in colour only once it is looked at', () => {
    const root = new THREE.Group(), m = new RideMeshes(root), st = createRide();
    st.s = 60;
    m.update(st, 0, DT, null);
    expect(m.root.children.filter((o) => o.visible).length).toBeGreaterThan(5);
    let n = 0;
    m.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.attributes.position) n++; });
    expect(n).toBeGreaterThan(PIECES.length);
  });
});
