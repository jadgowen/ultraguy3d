// Work the renderer needn't do. Three's own scene walks every node there is, every time it draws, to work out where it
// is: bosses you haven't met, pools of sparks nobody's struck. Here, what's hidden is left alone till it's shown.
// And its lamps: every surface is lit by every lamp there is, however far, and one more or one fewer means every shader in
// the stage is made again, there and then (a tenth of a second, a second on a slow machine). So there are always eight
// (`Lamps`), and each frame they're whichever eight matter most from here.
import * as THREE from 'three';

let done = false;
/** The scene whose lamps are being seen to, and whether it's being walked now. */
let lamps: Lamps | null = null;
/** What's hidden keeps its old place in the world till it's seen again (then it's worked out afresh, before it's drawn).
 *  Asking a hidden thing itself where it is (updateMatrixWorld, getWorldPosition) still works it out. */
export function quickTree(): void {
  if (done) return;
  done = true;
  THREE.Object3D.prototype.updateMatrixWorld = function (this: THREE.Object3D, force?: boolean): void {
    const top = lamps !== null && this === lamps.scene;
    if (top) lamps!.begin();
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate) {
        if (this.parent === null) this.matrixWorld.copy(this.matrix);
        else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      }
      this.matrixWorldNeedsUpdate = false;
      force = true;
    }
    const kids = this.children;
    for (let i = 0, n = kids.length; i < n; i++) {
      const c = kids[i];
      if (c.visible) c.updateMatrixWorld(force);
      else if (force) c.matrixWorldNeedsUpdate = true; // (what it hangs from has moved: it'll want telling)
    }
    if (top) lamps!.walking = false;
    else if ((this as THREE.PointLight).isPointLight && lamps?.walking) lamps.saw(this as THREE.PointLight);
  };
}

/** Every light shines on every layer: drawing a layer with fewer lights in it makes every material think again, every frame. */
export function lightAll(root: THREE.Object3D): void {
  root.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enableAll(); });
}

export const LAMPS = {
  /** How many there are, always. */
  most: 8,
  /** What's looked at is this far in front of the eye (m); a lamp counts for half this far from there. */
  ahead: 7, near: 9,
  /** One only just among the eight is faint, all there by this much over the ninth: so none's seen to go on or off. */
  edge: 0.6,
};
/** How bright each of these is to be drawn, 0 to 1, from how much each matters: all of them if there's room, else the
 *  most that matter, the least of those fading as the next one catches it up. */
export function pickLamps(worth: readonly number[], most = LAMPS.most): number[] {
  if (worth.length <= most) return worth.map(() => 1);
  const cut = [...worth].sort((a, b) => b - a)[most];
  return worth.map((w) => (w <= cut ? 0 : cut <= 0 ? 1 : Math.min(1, (w / cut - 1) / LAMPS.edge)));
}

/** A scene's lamps (its point lights; the ones that cast shadows are left as they are). */
export class Lamps {
  walking = false;
  private lit: THREE.PointLight[] = [];
  private readonly real: THREE.PointLight[] = [];

  constructor(readonly scene: THREE.Scene) {
    for (let i = 0; i < LAMPS.most; i++) {
      const l = new THREE.PointLight('#ffffff', 0);
      l.layers.enableAll();
      l.matrixAutoUpdate = false;
      this.real.push(l);
      scene.add(l);
    }
    lamps = this;
    const was = scene.onBeforeRender;
    scene.onBeforeRender = (r, s, camera, ...rest) => { was.call(scene, r, s, camera, ...rest); this.choose(camera); };
  }

  begin(): void {
    this.walking = true;
    this.lit.length = 0;
  }
  /** One that's on. (It's not to be drawn itself: nothing looks at its layer.) */
  saw(l: THREE.PointLight): void {
    if (l.castShadow || this.real.includes(l)) return;
    l.layers.mask = 0;
    if (l.intensity > 0) this.lit.push(l);
  }

  private choose(camera: THREE.Camera): void {
    const e = camera.matrixWorld.elements, x = e[12] - e[8] * LAMPS.ahead, y = e[13] - e[9] * LAMPS.ahead, z = e[14] - e[10] * LAMPS.ahead;
    const worth = this.lit.map((l) => {
      const p = l.matrixWorld.elements, d = Math.hypot(p[12] - x, p[13] - y, p[14] - z), c = l.color;
      return (l.intensity * (c.r * 0.3 + c.g * 0.6 + c.b * 0.1 + 0.05)) / (1 + (d / LAMPS.near) ** 2);
    });
    const much = pickLamps(worth);
    let n = 0;
    this.lit.forEach((l, i) => {
      if (much[i] <= 0 || n >= this.real.length) return;
      const r = this.real[n++];
      r.color.copy(l.color);
      r.intensity = l.intensity * much[i];
      r.distance = l.distance;
      r.decay = l.decay;
      r.matrixWorld.copy(l.matrixWorld);
    });
    for (; n < this.real.length; n++) this.real[n].intensity = 0;
  }
}
