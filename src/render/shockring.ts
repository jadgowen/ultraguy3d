// A shockwave that hurts, drawn so there's no mistaking it: a low wall of fire running out over the floor, white
// hot at its foot, with a burning band under it as wide as what catches you and a scorched trail behind. Nothing
// harmless in the game looks like it: VERTEX's in its tower (src/render/vertex.ts), and out on the rooftops
// (src/render/springtown.ts).
import * as THREE from 'three';

/** How high the wall of fire stands (m): about a jump's worth of clear air over it. */
export const SHOCK_HEIGHT = 0.75;

const HEAD = /* glsl */ `
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
`;

export interface ShockLimits { x0: number; x1: number; z0: number; z1: number }

export class ShockRing {
  readonly group = new THREE.Group();
  private readonly u = {
    r: { value: 1 }, band: { value: 0.7 }, fade: { value: 1 }, time: { value: 0 },
    lim: { value: new THREE.Vector4(-1e6, 1e6, -1e6, 1e6) },
  };
  private readonly floor: THREE.Mesh;
  private readonly wall: THREE.Mesh;

  constructor(root: THREE.Object3D) {
    const common = { uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide };
    this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        ...common,
        vertexShader: /* glsl */ `varying vec3 w; varying vec2 c; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; c = p.xz - modelMatrix[3].xz; gl_Position = projectionMatrix * viewMatrix * p; }`,
        fragmentShader: /* glsl */ `
          uniform float r, band, fade, time; uniform vec4 lim; varying vec3 w; varying vec2 c; ${HEAD}
          void main() {
            if (w.x < lim.x || w.x > lim.y || w.z < lim.z || w.z > lim.w) discard;
            float d = length(c) - r;
            if (d > band || d < -4.0) discard;
            float inBand = smoothstep(-band - 0.15, -band, d) * (1.0 - smoothstep(band - 0.12, band, d));
            float trail = smoothstep(-4.0, 0.0, d) * (1.0 - inBand);
            float a = atan(c.y, c.x);
            float crack = noise(a * 40.0 + floor(d * 2.0)) * 0.6 + 0.4;
            vec3 col = mix(vec3(0.75, 0.06, 0.02), vec3(1.0, 0.42, 0.08), inBand);
            col = mix(col, vec3(1.0, 0.93, 0.7), smoothstep(0.22, 0.0, abs(d)) * inBand);
            gl_FragColor = vec4(col, fade * (inBand * 0.95 + trail * 0.4 * crack));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.wall = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 128, 1, true).translate(0, 0.5, 0),
      new THREE.ShaderMaterial({
        ...common,
        vertexShader: /* glsl */ `varying vec3 w; varying float h; varying float a; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; h = uv.y; a = uv.x; gl_Position = projectionMatrix * viewMatrix * p; }`,
        fragmentShader: /* glsl */ `
          uniform float r, fade, time; uniform vec4 lim; varying vec3 w; varying float h; varying float a; ${HEAD}
          void main() {
            if (w.x < lim.x || w.x > lim.y || w.z < lim.z || w.z > lim.w) discard;
            // Tongues of fire along the top of it, solid lower down
            float s = a * 6.2832 * r;
            float top = 0.55 + 0.3 * noise(s * 2.2 + time * 9.0) + 0.15 * noise(s * 6.0 - time * 14.0);
            if (h > top) discard;
            float k = h / top;
            vec3 col = mix(vec3(1.0, 0.95, 0.75), vec3(1.0, 0.36, 0.05), smoothstep(0.0, 0.35, k));
            col = mix(col, vec3(0.85, 0.05, 0.03), smoothstep(0.45, 1.0, k));
            gl_FragColor = vec4(col, fade * (1.0 - k * 0.45));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.floor.renderOrder = 2;
    this.wall.renderOrder = 3;
    this.floor.frustumCulled = this.wall.frustumCulled = false;
    this.group.add(this.floor, this.wall);
    this.group.visible = false;
    root.add(this.group);
  }

  hide(): void { this.group.visible = false; }

  /** `band`: how far either side of `r` it catches you. `limits`: the floor it runs over (none drawn past it). */
  show(at: { x: number; y: number; z: number }, r: number, reach: number, band: number, time: number, limits?: ShockLimits): void {
    this.group.visible = true;
    this.group.position.set(at.x, at.y + 0.05, at.z);
    this.u.r.value = r;
    this.u.band.value = band;
    this.u.time.value = time;
    // (It stays bright till it's nearly done: as long as it can hurt you, you can see it)
    this.u.fade.value = Math.min(1, Math.max(0.25, (reach - r) / (reach * 0.2)));
    if (limits) this.u.lim.value.set(limits.x0, limits.x1, limits.z0, limits.z1);
    this.floor.scale.set(r + band + 0.1, 1, r + band + 0.1);
    this.wall.scale.set(Math.max(0.01, r), SHOCK_HEIGHT, Math.max(0.01, r));
  }
}
