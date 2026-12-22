// The world running out of paint (the flight's coast, src/render/flight/world.ts). Past a line the world was
// never finished, and it doesn't stop all at once: a square here and there has no colour in it, then more do,
// then they all do. unmake() puts that in any of the course's materials: in squares (they're cubes of the
// world, so a cliff and the tree on it go together) it goes to bare clay ruled with a grid, lit round the edge of
// what's only just gone, a few squares in the pink check of a texture that never loaded, and further on some
// squares not there at all.
import * as THREE from 'three';

/** Where (metres along the course) the first square goes, and by where they all have. */
export const UNMADE = { from: 1230, by: 2040, size: 7 } as const;

/** The shaders' noise. */
export const NOISE = /* glsl */ `
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.1377)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
/* How much of a line on a grid of 1 this is, whatever the distance (g: where on it). */
float ruled(vec2 g, float w) { vec2 q = abs(fract(g - 0.5) - 0.5), d = fwidth(g); vec2 l = 1.0 - smoothstep(vec2(w), vec2(w) + d * 1.4, q); l *= clamp(1.4 - d * 1.6, 0.0, 1.0); return max(l.x, l.y); }
`;

/** The clay: what a square of the world is without its paint. `w` the place, `n` its face. Leaves `uGone` (0 or
 *  1), `uClay` its colour, `uLit` what glows. */
const GONE = /* glsl */ `
float uGone = 0.0; vec3 uClay = vec3(0.0), uLit = vec3(0.0);
{
  float uK = clamp((-vW.z - ${UNMADE.from.toFixed(1)}) / ${(UNMADE.by - UNMADE.from).toFixed(1)}, 0.0, 1.0); uK = max(uK * uK * (1.35 - 0.35 * uK), uAlways) * uEver;
  if (uK > 0.0) {
    vec3 uc = floor(vW / ${UNMADE.size.toFixed(1)}); float uh = h31(uc + 3.7);
    uGone = step(uh, uK * 1.001);
    vec3 un = abs(normalize(cross(dFdx(vW), dFdy(vW)))); vec2 ug = un.y > max(un.x, un.z) ? vW.xz : un.x > un.z ? vW.zy : vW.xy;
    float ul = max(ruled(ug / ${UNMADE.size.toFixed(1)}, 0.012), 0.45 * ruled(ug / ${(UNMADE.size / 4).toFixed(3)}, 0.012));
    uClay = mix(vec3(0.30, 0.31, 0.35), vec3(0.62, 0.66, 0.74), ul);
    float un2 = h31(uc + 9.1);
    if (un2 < 0.035 && uAlways < 0.5) { vec2 uq = floor(ug / ${(UNMADE.size / 4).toFixed(3)}); uClay = mod(uq.x + uq.y, 2.0) > 0.5 ? vec3(0.9, 0.0, 0.7) : vec3(0.02); uLit = uClay * 0.35; }
    if (uHoles > 0.0 && un2 > 1.0 - uHoles * smoothstep(0.55, 1.0, uK)) { if (ruled(ug / ${UNMADE.size.toFixed(1)}, 0.02) < 0.3) discard; uLit = vec3(0.35, 0.8, 1.0); }
    /* only just gone: its edges still lit */
    float ue = uAlways > 0.5 ? 0.0 : 1.0 - smoothstep(0.0, 0.10, uK * 1.001 - uh);
    vec3 uf = abs(fract(vW / ${UNMADE.size.toFixed(1)}) - 0.5); float um = max(uf.x * (1.0 - un.x), max(uf.y * (1.0 - un.y), uf.z * (1.0 - un.z)));
    uLit += uGone * ue * vec3(0.25, 0.85, 1.0) * (0.12 + 2.2 * smoothstep(0.455, 0.5, um));
  }
}`;

/** Makes a material run out of paint with the rest of the world. `holes`: how many of its squares go altogether
 *  by the end; `always`: it never had any paint; `never`: it keeps what it has (but knows where it is, for a brush). */
export function unmake<T extends THREE.MeshStandardMaterial>(mat: T, o: { holes?: number; always?: boolean; never?: boolean } = {}): T {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
  const define = `#define uHoles ${(o.holes ?? 0).toFixed(3)}\n#define uAlways ${o.always ? '1.0' : '0.0'}\n#define uEver ${o.never ? '0.0' : '1.0'}\n`;
  mat.onBeforeCompile = (s, r) => {
    was.call(mat, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 uw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    uw = instanceMatrix * uw;
  #endif
    vW = (modelMatrix * uw).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${define}varying vec3 vW;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${GONE}\ndiffuseColor.rgb = mix(diffuseColor.rgb, uClay, uGone);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, uGone);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - uGone;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = totalEmissiveRadiance * (1.0 - uGone) + uLit + uClay * uGone * 0.12;');
  };
  mat.customProgramCacheKey = () => `${key()}|unmade${o.holes ?? 0}${o.always ? 'a' : o.never ? 'n' : ''}`;
  return mat;
}

/** Adds to a material's shader: `vertex` after its position's worked out (`vW` is the place in the world),
 *  `color` after its colour, `glow` after its own light. Before unmake(), so what it paints can run out too. */
export function brush<T extends THREE.MeshStandardMaterial>(mat: T, name: string, o: { attrs?: string; vary?: string; vertex?: string; uniforms?: Record<string, THREE.IUniform>; color?: string; glow?: string; rough?: string }): T {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (s, r) => {
    was.call(mat, s, r);
    Object.assign(s.uniforms, o.uniforms ?? {});
    const decl = Object.keys(o.uniforms ?? {}).map((k) => { const v = o.uniforms![k].value; return `uniform ${typeof v === 'number' ? 'float' : v instanceof THREE.Vector4 ? 'vec4' : v instanceof THREE.Vector3 ? 'vec3' : 'vec3'} ${k};`; }).join('\n');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${o.attrs ?? ''}\n${o.vary ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertex ?? ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${o.vary ?? ''}\n${decl}`)
      .replace('#include <color_fragment>', `${o.color ?? ''}\n#include <color_fragment>`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough ?? ''}`)
      .replace('#include <emissivemap_fragment>', `${o.glow ?? ''}\n#include <emissivemap_fragment>`);
  };
  mat.customProgramCacheKey = () => `${key()}|${name}`;
  return mat;
}
