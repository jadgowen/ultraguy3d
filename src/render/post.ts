// Post-processing: the frame is drawn into an HDR target (anti-aliased), then
//   - BLOOM: whatever's brighter than white (shots, muzzle flashes, glowing vents, explosions) glows;
//   - OUTLINES: a thin dark line round shapes, from the depth buffer, so the toy-like world reads crisply
//     (strongest close up, fading out into the distance);
// and then out to the screen. Both can be turned off in OPTIONS; with both off it draws straight to the screen.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { CALM } from './calm';
import { type ColourHelp, colourMatrix } from './colours';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export const POST = {
  /** Bloom: how strong, how wide, and how bright a pixel must be to glow (1 = white). */
  bloom: { strength: 0.55, radius: 0.45, threshold: 0.92 },
  /** Outlines: how dark (0..1); an edge's measure where it starts and where it's full; where they fade out (m). */
  outline: { dark: 0.42, from: 0.12, full: 0.55, near: 30, far: 110 },
};

const OUT_SHADER = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform vec2 step;
    uniform float near;
    uniform float far;
    uniform float dark;
    uniform mat3 help; // COLOUR HELP (src/render/colours.ts)
    uniform vec4 edge; // from, full, fade near, fade far
    varying vec2 vUv;
    float viewZ(vec2 uv) {
      float d = texture2D(tDepth, uv).r * 2.0 - 1.0;
      return 2.0 * near * far / (far + near - d * (far - near));
    }
    void main() {
      vec4 c = texture2D(tColor, vUv);
      if (dark > 0.0) {
        // 1/z is flat across any plane on screen, so its second difference is zero on a surface and big at a
        // silhouette (a neighbour much farther off) or a crease: an outline exactly where shapes end.
        float z = viewZ(vUv);
        float s = 1.0 / viewZ(vUv + vec2(step.x, 0.0)) + 1.0 / viewZ(vUv - vec2(step.x, 0.0))
                + 1.0 / viewZ(vUv + vec2(0.0, step.y)) + 1.0 / viewZ(vUv - vec2(0.0, step.y));
        float e = 4.0 - z * s; // > 0: this pixel is the near side of an edge
        float k = smoothstep(edge.x, edge.y, e) * (1.0 - smoothstep(edge.z, edge.w, z));
        c.rgb *= 1.0 - dark * k;
      }
      gl_FragColor = vec4(max(help * c.rgb, 0.0), c.a);
      #include <colorspace_fragment>
    }`,
};

export class PostFx {
  /** The tuning (live: change it and the next frame uses it). */
  readonly tune = POST;
  /** The world, with its depth (for the outlines). */
  private readonly target: THREE.WebGLRenderTarget;
  /** The world outlined, then the first-person cannon over it; bloomed; then out to the screen. */
  private readonly target2: THREE.WebGLRenderTarget;
  private readonly bloom: UnrealBloomPass;
  private readonly lines: THREE.ShaderMaterial;
  private readonly out: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private readonly size = new THREE.Vector2();
  private help: ColourHelp = 'off';

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    renderer.getDrawingBufferSize(this.size);
    const { x, y } = this.size;
    this.target = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(x, y) });
    this.target2 = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples: 4 });
    const b = POST.bloom;
    this.bloom = new UnrealBloomPass(this.size.clone(), b.strength, b.radius, b.threshold);
    const make = (from: THREE.WebGLRenderTarget) =>
      new THREE.ShaderMaterial({
        ...OUT_SHADER,
        uniforms: {
          tColor: { value: from.texture },
          tDepth: { value: this.target.depthTexture },
          step: { value: new THREE.Vector2() },
          near: { value: 0.05 },
          far: { value: 500 },
          dark: { value: 0 },
          edge: { value: new THREE.Vector4() },
          help: { value: new THREE.Matrix3() },
        },
        depthTest: false,
        depthWrite: false,
      });
    this.lines = make(this.target);
    this.out = make(this.target2);
    this.quad = new FullScreenQuad(this.lines);
  }

  /** Has every shader the stage could want made ready, now, seen or not (else each is made the moment it's first seen,
   *  and everything waits for it). They're for drawing into this, which matters to how they come out. */
  warm(scene: THREE.Scene, camera: THREE.Camera, straight: boolean): void {
    const r = this.renderer, was = r.getRenderTarget();
    r.setRenderTarget(straight ? null : this.target);
    r.compile(scene, camera);
    r.setRenderTarget(was);
  }

  /** ...and one picture of it drawn into this, for nobody to see. */
  once(scene: THREE.Scene, camera: THREE.Camera, straight: boolean): void {
    const r = this.renderer, was = r.getRenderTarget();
    r.setRenderTarget(straight ? null : this.target);
    r.render(scene, camera);
    r.setRenderTarget(was);
  }

  /** Keeps the targets the size of the canvas (call after renderer.setSize / setPixelRatio). */
  resize(): void {
    this.renderer.getDrawingBufferSize(this.size);
    this.target.setSize(this.size.x, this.size.y);
    this.target2.setSize(this.size.x, this.size.y);
    this.bloom.setSize(this.size.x, this.size.y);
  }

  /**
   * Draws a frame: `world` (it does its own clear and renders), outlined, then `overlay` over it on a
   * cleared depth buffer (the first-person cannon, so it never sinks into walls), then the bloom.
   */
  present(world: () => void, camera: THREE.PerspectiveCamera, opts: { bloom: boolean; outlines: boolean; help?: ColourHelp; dim?: boolean }, overlay?: () => void): void {
    const r = this.renderer;
    const was = r.getRenderTarget();
    const help = opts.help ?? 'off';
    if (help !== this.help) {
      this.help = help;
      const m = colourMatrix(help);
      (this.out.uniforms.help.value as THREE.Matrix3).set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]);
    }
    if (!opts.bloom && !opts.outlines && help === 'off') {
      r.setRenderTarget(null);
      world();
      if (overlay) {
        r.clearDepth();
        overlay();
      }
      r.setRenderTarget(was);
      return;
    }
    r.setRenderTarget(this.target);
    world();
    // The world, outlined (or just copied), into the second target...
    const u = this.lines.uniforms;
    const px = Math.max(1, r.getPixelRatio() * 0.75); // (lines a pixel and a half wide whatever the screen's density)
    u.step.value.set(px / this.size.x, px / this.size.y);
    u.near.value = camera.near;
    u.far.value = camera.far;
    const o = POST.outline;
    u.dark.value = opts.outlines ? o.dark : 0;
    u.edge.value.set(o.from, o.full, o.near, o.far);
    r.setRenderTarget(this.target2);
    this.quad.material = this.lines;
    this.quad.render(r);
    // ...the cannon over it...
    if (overlay) {
      r.clearDepth();
      overlay();
    }
    // ...the glow...
    if (opts.bloom) {
      const b = POST.bloom;
      this.bloom.strength = b.strength * (opts.dim ? CALM.bloom : 1);
      this.bloom.radius = b.radius;
      this.bloom.threshold = b.threshold;
      this.bloom.render(r, null as unknown as THREE.WebGLRenderTarget, this.target2, 0, false);
    }
    // ...and out to the screen
    r.setRenderTarget(null);
    this.quad.material = this.out;
    this.quad.render(r);
    r.setRenderTarget(was);
  }
}
