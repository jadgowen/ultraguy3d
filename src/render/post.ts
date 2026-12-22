// Post-processing: the frame is drawn into an HDR target (anti-aliased), then
//   - BLOOM: whatever's brighter than white (shots, muzzle flashes, glowing vents, explosions) glows;
//   - OUTLINES: a thin dark line round shapes, from the depth buffer, so the toy-like world reads crisply
//     (strongest close up, fading out into the distance);
// and then out to the screen. (A smoothed target costs a lot each time it's gone back to, at a sharp screen's size: so the
// world's drawn into one, once, and after that only the cannon's worth another. The glow's added on the way out.) Both can be turned off in OPTIONS; with both off it draws straight to the screen.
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
    uniform sampler2D tGlow;
    uniform float glow; // 1: with the bloom on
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
      if (glow > 0.0) c.rgb += texture2D(tGlow, vUv).rgb;
      gl_FragColor = vec4(max(help * c.rgb, 0.0), c.a);
      #include <colorspace_fragment>
    }`,
};

const ACROSS = new THREE.Vector2(1, 0), DOWN = new THREE.Vector2(0, 1);

/** Bloom, made but not put on: the usual pass adds it to the picture it came from, which means going back to that. */
class Glow extends UnrealBloomPass {
  private readonly q = new FullScreenQuad();
  private readonly was = new THREE.Color();

  /** What's bright in `from`, blurred: half its size, to be added to it. */
  of(r: THREE.WebGLRenderer, from: THREE.Texture): THREE.Texture {
    const alpha = r.getClearAlpha(), auto = r.autoClear;
    r.getClearColor(this.was);
    r.autoClear = false;
    r.setClearColor(0x000000, 0);
    const draw = (mat: THREE.Material, to: THREE.WebGLRenderTarget) => {
      this.q.material = mat;
      r.setRenderTarget(to);
      r.clear();
      this.q.render(r);
    };
    const high = this.highPassUniforms as Record<string, THREE.IUniform>;
    high.tDiffuse.value = from;
    high.luminosityThreshold.value = this.threshold;
    draw(this.materialHighPassFilter, this.renderTargetBright);
    let last = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const m = this.separableBlurMaterials[i], across = this.renderTargetsHorizontal[i], down = this.renderTargetsVertical[i];
      m.uniforms.colorTexture.value = last.texture;
      m.uniforms.direction.value = ACROSS;
      draw(m, across);
      m.uniforms.colorTexture.value = across.texture;
      m.uniforms.direction.value = DOWN;
      draw(m, down);
      last = down;
    }
    const u = this.compositeMaterial.uniforms;
    u.bloomStrength.value = this.strength;
    u.bloomRadius.value = this.radius;
    u.bloomTintColors.value = this.bloomTintColors;
    draw(this.compositeMaterial, this.renderTargetsHorizontal[0]);
    r.setClearColor(this.was, alpha);
    r.autoClear = auto;
    return this.renderTargetsHorizontal[0].texture;
  }
}

export class PostFx {
  /** The tuning (live: change it and the next frame uses it). */
  readonly tune = POST;
  /** The world, with its depth (for the outlines). */
  private readonly target: THREE.WebGLRenderTarget;
  /** The world outlined, then the first-person cannon over it; bloomed; then out to the screen. */
  private readonly target2: THREE.WebGLRenderTarget;
  private readonly bloom: Glow;
  private readonly lines: THREE.ShaderMaterial;
  private readonly out: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private readonly size = new THREE.Vector2();
  private help: ColourHelp = 'off';
  /** Is the canvas itself smoothed? Then, with nothing to add, the world can go straight to it. */
  private readonly smooth: boolean;
  private readonly colours = new THREE.Matrix3();

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    renderer.getDrawingBufferSize(this.size);
    const { x, y } = this.size;
    this.smooth = !!renderer.getContextAttributes().antialias;
    // (Twice as many pixels each way hide a stair as well with two samples each as half as many do with four)
    const SAMPLES = renderer.getPixelRatio() > 1.7 ? 2 : 4;
    this.target = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples: SAMPLES, depthTexture: new THREE.DepthTexture(x, y) });
    this.target2 = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples: SAMPLES });
    const b = POST.bloom;
    this.bloom = new Glow(this.size.clone(), b.strength, b.radius, b.threshold);
    const make = (from: THREE.WebGLRenderTarget) =>
      new THREE.ShaderMaterial({
        ...OUT_SHADER,
        uniforms: {
          tColor: { value: from.texture },
          tDepth: { value: this.target.depthTexture },
          tGlow: { value: null },
          glow: { value: 0 },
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
    r.setRenderTarget(straight && this.smooth ? null : this.target);
    r.compile(scene, camera);
    r.setRenderTarget(was);
  }

  /** ...and one picture of it drawn into this, for nobody to see. */
  once(scene: THREE.Scene, camera: THREE.Camera, straight: boolean): void {
    const r = this.renderer, was = r.getRenderTarget();
    r.setRenderTarget(straight && this.smooth ? null : this.target);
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
      this.colours.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]);
    }
    if (this.smooth && !opts.bloom && !opts.outlines && help === 'off') {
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
    // The world, outlined (or not)...
    const u = this.lines.uniforms;
    const px = Math.max(1, r.getPixelRatio() * 0.75); // (lines a pixel and a half wide whatever the screen's density)
    u.step.value.set(px / this.size.x, px / this.size.y);
    u.near.value = camera.near;
    u.far.value = camera.far;
    const o = POST.outline;
    u.dark.value = opts.outlines ? o.dark : 0;
    u.edge.value.set(o.from, o.full, o.near, o.far);
    let last = this.lines;
    if (overlay) {
      // (outlined into the second target, and the cannon over it)
      u.glow.value = 0;
      (u.help.value as THREE.Matrix3).identity();
      r.setRenderTarget(this.target2);
      this.quad.material = this.lines;
      this.quad.render(r);
      r.clearDepth();
      overlay();
      last = this.out;
    }
    // ...the glow of it...
    const o2 = last.uniforms;
    o2.glow.value = opts.bloom ? 1 : 0;
    if (opts.bloom) {
      const b = POST.bloom;
      this.bloom.strength = b.strength * (opts.dim ? CALM.bloom : 1);
      this.bloom.radius = b.radius;
      this.bloom.threshold = b.threshold;
      o2.tGlow.value = this.bloom.of(r, o2.tColor.value as THREE.Texture);
    }
    // ...and all of that out to the screen, in one go
    (o2.help.value as THREE.Matrix3).copy(this.colours);
    r.setRenderTarget(null);
    this.quad.material = last;
    this.quad.render(r);
    r.setRenderTarget(was);
  }
}
