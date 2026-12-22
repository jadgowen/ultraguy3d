// The course, to look at (src/flight/course.ts):
//  - the coast: a sea that catches the sun, breaking white along the rocks; cliffs in bands of stone with grass and
//    woods and cottages on top, lighthouses with their lamps going round, the arches and sea stacks in the lane; a
//    whale; and the Collector (src/render/flight/ship.ts), lying where the paint starts to run out.
//  - the paint running out (src/render/flight/unmade.ts): a square gone here, a dozen there, sea and cliff and
//    sky, till it's all clay and ruled lines. You fly out of a place and into a drawing of one.
//  - the backface: a city nobody finished. Its blocks are painted at the bottom (brick, lit windows), clay
//    above that, and only lines at the top; some in the pink check of a texture that never loaded, some in
//    the orange card you put there to remind yourself. Blocks drop into the lane.
//  - the pipeline: a great eight-sided tunnel where the world's drawn, each stage of it in its own way: VERTEX,
//    nets of triangles with their corners lit; RASTER, squares, lit a row at a time; FRAGMENT, colour running over
//    everything; OUTPUT, and it's a picture of the sky you left. Machined ribs, pistons, bars of light.
//  - the void: nothing under you; pieces of the places you've been, adrift, some only their lines; the other
//    whale; frames across the lane, lit.
//  - the rings: mint hoops that put shield back.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOSS_D, LEGS, PIPE, RINGS, RING_RADIUS, SHIP, SOLIDS, type Solid, moveOff, nearOff, railSlope, railX } from '../../flight/course';
import { type Finish, chamfer, hoop, lamp, paint, parts, rod, turned, wear } from '../armour';
import { pieceMat, pieces } from './pieces';
import { ShipMesh } from './ship';
import { SUN } from './sky';
import { NOISE, UNMADE, brush, unmake } from './unmade';
import { Whale } from './whale';

const COAST_END = LEGS[1].d;
const BACK_END = LEGS[2].d;
const VOID_START = PIPE.d1;
/** The tunnel: half its width, its floor and its roof, and how much its corners are cut. */
const TUNNEL = { x: 22, lo: -2, hi: 30, cut: 5 };

function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise, 0..1. */
function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
const rough = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 5) * 0.17;
const ease = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);

/** How far off the rail the shore is, a side at a time (it draws back to let the Collector lie there). */
const shore = (d: number, side: number) => 25 + 12 * noise(d / 70, side * 3 + 8) + 95 * ease(1330, 1480, d) * (1 - ease(1890, 1990, d));
/** How high the land is, `o` metres in from the shore. */
function land(d: number, side: number, o: number): number {
  const top = 15 + 40 * Math.pow(rough(d / 150, side * 5 + 2), 1.4) * 1.5;
  const face = 5 + 8 * noise(d / 26, side * 7), k = ease(1.5, face + 3, o);
  const ledge = 0.12 * Math.sin(k * 19 + d * 0.05) * k * (1 - k) * 4;
  return -3 + 4.2 * ease(-4, 2, o) + (top - 1.2) * Math.min(1, Math.max(0, k + ledge)) + (rough(d / 34, o / 34 + side * 9) - 0.4) * 9 * ease(face, face + 26, o) + 95 * Math.pow(ease(50, 330, o), 1.4) * rough(d / 210, side * 4 + o / 210);
}

/** A box of rock: a solid's shape, weathered. */
function boulder(s: Solid, seed: number): THREE.BufferGeometry {
  const sx = s.max.x - s.min.x, sy = s.max.y - s.min.y + 3, sz = s.max.z - s.min.z, n = (v: number) => Math.max(2, Math.round(v / 1.5));
  let g: THREE.BufferGeometry = new THREE.BoxGeometry(sx, sy, sz, n(sx), n(sy), n(sz));
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 0.01);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z / sz, x / sx), up = (y + sy / 2) / sy;
    // Its corners worn off, bands of it cut back, a foot to it, bumps all over
    const corner = Math.hypot(x / (sx / 2), z / (sz / 2)), band = Math.sin(y * 1.1 + Math.sin(a * 2 + seed) * 1.4) * 0.35;
    const k = (corner > 1.05 ? 1.05 / corner + 0.06 : 1) * (1 + (0.16 * (0.5 - up)) / Math.max(1, sx / 9));
    const b = (rough(a * 2.3 + seed * 3.1, y * 0.32 + seed) - 0.45) * 2.6 + band, l = Math.hypot(x, z) || 1;
    p.setXYZ(i, x * k + (x / l) * b, y - 1.5 + (up > 0.97 ? (rough(x * 0.3 + seed, z * 0.3) - 0.3) * 2 : up < 0.03 ? -1 : 0), z * k + (z / l) * b);
  }
  g.computeVertexNormals();
  g.translate((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, (s.min.z + s.max.z) / 2);
  return g;
}

/** Stone in bands, grass where it's flat enough and high enough, sand by the water, all by where it is. */
const ROCK = /* glsl */ `
{
  vec3 rn = normalize(cross(dFdx(vW), dFdy(vW))); float flatish = rn.y; /* (it faces you: up is up) */
  float rw = n3(vW * vec3(0.10, 0.10, 0.10)), rf = n3(vW * vec3(0.9, 1.7, 0.9)), rs = n3(vec3(vW.x * 0.05, vW.y * 0.55 + rw * 2.4, vW.z * 0.05));
  vec3 stone = mix(vec3(0.33, 0.24, 0.17), vec3(0.62, 0.50, 0.37), smoothstep(0.25, 0.75, rs)); stone = mix(stone, vec3(0.72, 0.62, 0.50), smoothstep(0.66, 0.8, rs) * 0.7);
  stone *= 0.62 + 0.62 * rf; stone *= 0.75 + 0.25 * smoothstep(0.2, 0.5, n3(vW * vec3(0.35, 0.06, 0.35)));
  float wet = 1.0 - smoothstep(1.0, 4.5, vW.y + rw * 2.0); stone *= 1.0 - 0.5 * wet;
  vec3 turf = mix(vec3(0.16, 0.30, 0.08), vec3(0.36, 0.48, 0.15), n3(vW * 0.07)) * (0.72 + 0.5 * n3(vW * 1.3));
  float g = smoothstep(0.60, 0.80, flatish + (rf - 0.5) * 0.25) * smoothstep(5.0, 9.0, vW.y);
  vec3 sand = vec3(0.78, 0.68, 0.48) * (0.85 + 0.25 * rf); float sn = smoothstep(0.72, 0.9, flatish) * (1.0 - smoothstep(2.2, 4.2, vW.y));
  diffuseColor.rgb *= mix(mix(stone, turf, g), sand, sn);
}`;

/** The city's blocks: each painted to a height (`vF.x`), clay to another (`vF.y`), lines from there to its top;
 *  `vF.z` what it's painted in. */
const CITY = /* glsl */ `
{
  vec3 cn = abs(normalize(cross(dFdx(vW), dFdy(vW)))); bool roof = cn.y > 0.6; vec2 cu = cn.x > cn.z ? vW.zy : vW.xy;
  vec2 cq = cu / vec2(3.2, 4.0), cc = floor(cq), cf = fract(cq); float ch = h31(vec3(cc, floor(vF.z * 40.0)));
  float win = step(0.2, cf.x) * step(cf.x, 0.8) * step(0.24, cf.y) * step(cf.y, 0.84); if (roof) win = 0.0;
  float edge = max(step(vF.x, vW.y + (h31(vec3(cc * 2.0, 5.0)) - 0.5) * 9.0), 0.0), open = step(vF.y, vW.y + (h31(vec3(cc, 8.0)) - 0.5) * 6.0);
  float grid = ruled(cq, 0.014);
  if (vF.z > 0.93) { vec2 k = floor((roof ? vW.xz : cu) / 4.0); diffuseColor.rgb = mod(k.x + k.y, 2.0) > 0.5 ? vec3(0.95, 0.0, 0.72) : vec3(0.02); cityLit = diffuseColor.rgb * 0.45; }
  else if (vF.z > 0.86) { vec2 k = (roof ? vW.xz : cu) / 8.0; float o = max(ruled(k, 0.012), 0.5 * ruled(k * 4.0, 0.012)); vec2 kf = fract(k) - 0.5; float cross_ = step(max(abs(kf.x), abs(kf.y)), 0.09) * step(min(abs(kf.x), abs(kf.y)), 0.018); diffuseColor.rgb = mix(vec3(0.85, 0.36, 0.06), vec3(1.0, 0.72, 0.45), max(o, cross_)); cityLit = diffuseColor.rgb * 0.08; }
  else {
    vec3 clay = vec3(0.40, 0.42, 0.47) * (0.86 + 0.14 * step(0.03, cf.y)) * (1.0 - 0.30 * win) + 0.25 * grid * vec3(0.7, 0.85, 1.0);
    vec3 tone = vF.z < 0.3 ? vec3(0.50, 0.20, 0.13) : vF.z < 0.6 ? vec3(0.62, 0.53, 0.40) : vec3(0.30, 0.36, 0.46);
    vec2 bq = cu / vec2(0.9, 0.36); bq.x += 0.5 * mod(floor(bq.y), 2.0); vec2 bf = fract(bq); float brick = vF.z < 0.3 ? (step(0.06, bf.x) * step(0.12, bf.y)) * clamp(1.6 - fwidth(bq.y) * 2.0, 0.0, 1.0) + (1.0 - clamp(1.6 - fwidth(bq.y) * 2.0, 0.0, 1.0)) : 1.0;
    vec3 wall = roof ? vec3(0.2) : tone * (0.7 + 0.3 * brick) * (0.8 + 0.3 * n3(vW * 0.4)); float lit = step(0.72, ch);
    float sill = step(0.16, cf.x) * step(cf.x, 0.84) * step(0.18, cf.y) * step(cf.y, 0.24); wall = mix(wall, vec3(0.75, 0.72, 0.66), sill * (roof ? 0.0 : 1.0));
    wall = mix(wall, lit > 0.5 ? vec3(0.55, 0.38, 0.18) : vec3(0.05, 0.07, 0.10), win);
    diffuseColor.rgb = mix(wall, clay, edge); cityLit = win * lit * (1.0 - edge) * vec3(1.0, 0.55, 0.18) * (0.35 + 0.5 * h31(vec3(cc, 2.0)));
    if (open > 0.5) { if (roof || ruled(cq * vec2(0.5, 1.0), 0.02) < 0.25) discard; diffuseColor.rgb = vec3(0.2); cityLit = vec3(0.55, 0.85, 1.0) * 0.9; }
  }
}`;

/** The pipeline's walls. `vU`: metres round it, metres along it. */
const TUBE = /* glsl */ `
uniform float time; uniform vec3 fogColor; uniform float fogNear, fogFar; varying vec2 vU; varying vec3 vW; varying float vZ; varying float vSide;
${NOISE}
vec3 vertexStage(vec2 u) {
  vec2 q = u / 7.0; q.x += q.y * 0.5; vec2 f = fract(q), c = floor(q); vec2 w = fwidth(q);
  float a = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), l = 1.0 - smoothstep(0.008, 0.008 + 1.6 * max(w.x, w.y), a), dg = 1.0 - smoothstep(0.008, 0.008 + 1.6 * (w.x + w.y), abs(f.x + f.y - 1.0) * 0.7);
  float tri = h31(vec3(c, step(1.0, f.x + f.y))), on = smoothstep(0.75, 1.0, sin(time * 1.7 + tri * 40.0));
  vec2 near = min(f, 1.0 - f); float dot_ = smoothstep(0.075, 0.03, length(near)) * clamp(1.5 - 3.0 * w.y, 0.0, 1.0);
  return vec3(0.010, 0.016, 0.034) * (0.6 + tri) + vec3(0.05, 0.45, 0.62) * max(l, dg) * 0.75 + vec3(0.02, 0.22, 0.34) * on * 0.5 + vec3(0.7, 1.0, 1.0) * dot_ * 1.5;
}
vec3 rasterStage(vec2 u) {
  vec2 q = u / 1.7, c = floor(q), f = fract(q); float h = h31(vec3(c, 2.0)), row = fract(u.y / 46.0 + time * 0.55);
  float g = step(0.08, f.x) * step(0.08, f.y), wave = pow(row, 5.0), keep = step(0.62, h31(vec3(c, floor(time * 0.7 + h * 9.0))));
  vec3 col = mix(vec3(0.95, 0.12, 0.65), vec3(0.15, 0.75, 1.0), smoothstep(0.3, 0.7, n3(vec3(c * 0.09, time * 0.15))));
  return vec3(0.016, 0.008, 0.026) + g * col * (0.05 + 0.5 * keep * (0.25 + h * 0.4) + 1.3 * wave * h);
}
vec3 fragmentStage(vec2 u) {
  vec3 p = vec3(u * vec2(0.055, 0.03), time * 0.13); float n = fbm(p + 2.0 * fbm(p * 1.4 + 4.0)), m = fbm(p * 2.2 + n * 3.0);
  vec3 c = 0.5 + 0.5 * cos(6.2831 * (n * 1.9 + vec3(0.02, 0.32, 0.62)) + time * 0.25);
  float line = pow(1.0 - abs(2.0 * fract(m * 5.0) - 1.0), 10.0);
  return c * c * (0.22 + 0.6 * m) + line * vec3(1.0, 0.85, 0.6) * 0.5;
}
vec3 outputStage(vec3 w) {
  float up = clamp((w.y + 2.0) / 32.0, 0.0, 1.0); vec3 c = mix(vec3(0.62, 0.84, 0.95), vec3(0.12, 0.42, 0.80), up); float n = fbm(vec3(w.z * 0.04, w.y * 0.09, w.x * 0.05)); c = mix(c, vec3(1.0, 0.98, 0.95), smoothstep(0.5, 0.72, n));
  float low = 1.0 - smoothstep(1.0, 5.0, w.y + 3.0 * n3(vec3(w.z * 0.15, 1.0, 2.0))); return mix(c, vec3(0.22, 0.45, 0.16) * (0.7 + 0.6 * n3(w * 0.7)), low);
}
void main() {
  float d = -vW.z, seam = 6.0 * (h31(vec3(floor(vU.x / 3.4), floor(d / 3.4), 1.0)) - 0.5) * 4.0;
  float a = step(4550.0, d + seam), b = step(4950.0, d + seam), o = step(5290.0, d + seam);
  vec3 c = o > 0.5 ? outputStage(vW) * 0.85 : b > 0.5 ? fragmentStage(vU) : a > 0.5 ? rasterStage(vU) : vertexStage(vU);
  /* what's going through: dashes of light, in lanes, going your way and faster */
  float lane = floor(vU.x / 2.3), lh = h31(vec3(lane, 4.0, 4.0)), run = fract(vU.y / (60.0 + lh * 70.0) - time * (0.7 + lh * 1.1) + lh * 7.0);
  float dash = step(0.62, lh) * smoothstep(0.90, 0.995, run) * step(run, 0.995) * smoothstep(0.42, 0.30, abs(fract(vU.x / 2.3) - 0.5));
  c += dash * (1.0 - o) * (b > 0.5 ? vec3(1.0, 0.75, 0.35) : a > 0.5 ? vec3(1.0, 0.45, 0.9) : vec3(0.35, 0.95, 1.0)) * 1.6;
  c *= 0.8 + 0.2 * vSide;
  /* its end: it frays into squares, and there's nothing behind them */
  if (h31(vec3(floor(vU / 2.4), 6.0)) < smoothstep(5340.0, ${VOID_START.toFixed(1)}, d)) discard;
  gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, vZ)), 1.0);
  #include <colorspace_fragment>
}`;

const SEA = /* glsl */ `
uniform float time; uniform vec3 fogColor, sun, you; uniform float fogNear, fogFar; uniform vec4 rocks[ROCKS]; varying vec3 vW;
${NOISE}
float railX(float d) { return 22.0 * sin(d / 300.0) + 9.0 * sin(d / 113.0 + 1.3); }
float swell(vec2 p) { return fbm(vec3(p * 0.055 + vec2(time * 0.10, time * 0.16), time * 0.11)) * 2.1 + 0.5 * n3(vec3(p * 0.36 - vec2(time * 0.35, -time * 0.2), time * 0.5)) + 0.16 * n3(vec3(p * 1.3 + time * 0.6, time)); }
void main() {
  float d = -vW.z; vec2 p = vW.xz; vec3 v = cameraPosition - vW; float far = length(v); v /= far;
  float k = clamp((d - ${UNMADE.from.toFixed(1)}) / ${(UNMADE.by - UNMADE.from).toFixed(1)}, 0.0, 1.0); k = k * k * (1.35 - 0.35 * k);
  vec3 cell = floor(vec3(vW.x, 0.0, vW.z) / ${UNMADE.size.toFixed(1)}); float ch = h31(cell + 3.7), gone = step(ch, k * 1.001);
  float e = 0.35 + far * 0.004, h = swell(p), hx = swell(p + vec2(e, 0.0)), hz = swell(p + vec2(0.0, e));
  float calm = 1.0 / (1.0 + far * 0.012); vec3 n = normalize(vec3((h - hx) / e * 1.15 * calm, 1.0, (h - hz) / e * 1.15 * calm));
  float fr = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(n, v)), 5.0); vec3 r = reflect(-v, n); r.y = abs(r.y);
  vec3 sky = mix(vec3(0.62, 0.80, 0.90), vec3(0.10, 0.36, 0.72), clamp(r.y * 1.5, 0.0, 1.0)) + vec3(1.0, 0.7, 0.4) * pow(max(0.0, dot(r, sun)), 22.0) * 0.22;
  vec3 deep = mix(vec3(0.004, 0.075, 0.125), vec3(0.01, 0.24, 0.27), smoothstep(0.9, 2.0, h) * 0.8 + 0.2 * max(0.0, dot(v.xz, n.xz)));
  /* near the rocks it's shallow, and it breaks */
  float ox = abs(vW.x - railX(d)), near = 1e3; for (int i = 0; i < ROCKS; i++) { vec2 q = abs(p - rocks[i].xy) - rocks[i].zw; near = min(near, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)); }
  float coast = min(near, max(0.0, 27.0 - ox) + (d > 1300.0 && d < 1995.0 ? 40.0 : 0.0));
  float shal = 1.0 - smoothstep(0.0, 9.0, coast); deep = mix(deep, vec3(0.05, 0.42, 0.42), shal * 0.55);
  vec3 c = mix(deep, sky, fr) + vec3(1.0, 0.86, 0.62) * pow(max(0.0, dot(r, sun)), 320.0) * 2.2 * calm;
  float fo = n3(vec3(p * 0.9, time * 0.5)) * 0.6 + n3(vec3(p * 2.7, time * 0.9)) * 0.4;
  float foam = smoothstep(0.45, 0.75, fo) * smoothstep(1.72, 2.15, h) * 0.75 + smoothstep(0.35, 0.65, fo + 0.35 * sin(coast * 1.5 - time * 1.6)) * (1.0 - smoothstep(1.0, 6.5, coast));
  /* what you cut in it, going over it low */
  float b = vW.z - you.z, low = 1.0 - smoothstep(4.0, 9.0, you.y), wx = abs(vW.x - you.x);
  if (b > -3.0 && b < 90.0) foam += low * (1.0 - b / 90.0) * smoothstep(0.35, 0.7, fo + 0.2) * (smoothstep(1.3 + b * 0.02, 0.0, abs(wx - 1.0 - b * 0.16)) + 0.5 * smoothstep(2.2, 0.0, wx));
  c = mix(c, vec3(0.80, 0.87, 0.89), clamp(foam, 0.0, 1.0));
  if (gone > 0.5) {
    vec2 g = vW.xz / ${UNMADE.size.toFixed(1)}; float l = max(ruled(g, 0.012), 0.45 * ruled(g * 4.0, 0.012)); float ed = 1.0 - smoothstep(0.0, 0.1, k * 1.001 - ch); vec2 q = abs(fract(g) - 0.5);
    c = mix(vec3(0.17, 0.19, 0.24), vec3(0.42, 0.47, 0.56), l) + ed * smoothstep(0.455, 0.5, max(q.x, q.y)) * vec3(0.25, 0.85, 1.0) * 1.9;
    if (h31(cell + 9.1) < 0.03) { vec2 u = floor(g * 4.0); c = mod(u.x + u.y, 2.0) > 0.5 ? vec3(0.9, 0.0, 0.7) : vec3(0.02); }
  }
  gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, far)), 1.0);
  #include <colorspace_fragment>
}`;

/** A stage's name, big, for the tunnel's wall. */
function label(text: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.font = 'bold 170px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(2,4,10,0.72)';
  g.fillRect(0, 26, 1024, 204);
  g.fillStyle = color;
  g.fillRect(0, 26, 1024, 7);
  g.fillRect(0, 223, 1024, 7);
  g.fillText(text, 512, 134);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class CourseScenery {
  readonly root = new THREE.Group();
  /** Groups that are only there a leg at a time: from this d to that. */
  private readonly legs: { g: THREE.Group; from: number; to: number }[] = [];
  private readonly sea: THREE.ShaderMaterial;
  private readonly tube: THREE.ShaderMaterial;
  private readonly rings: THREE.Group[] = [];
  private readonly ship: ShipMesh;
  private readonly whale = new Whale(false);
  private readonly ghost = new Whale(true);
  private readonly beams: THREE.Object3D[] = [];
  /** What moves in the lane, and where it's put. */
  private readonly moving: { s: Solid; o: THREE.Object3D; home: THREE.Vector3 }[] = [];
  private readonly barMat = lamp('#ff5ad0');
  private readonly ribMat: THREE.MeshBasicMaterial;
  private readonly drift: { mesh: THREE.InstancedMesh; at: { d: number; ox: number; oy: number; s: number; e: THREE.Euler }[] }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly sc = new THREE.Vector3();
  private readonly e = new THREE.Euler();

  constructor(parent: THREE.Object3D) {
    parent.add(this.root);
    const r = seeded(21), leg = (from: number, to: number) => { const g = new THREE.Group(); this.root.add(g); this.legs.push({ g, from, to }); return g; };
    const coast = leg(-1e9, COAST_END + 60), back = leg(COAST_END - 640, BACK_END + 30), pipe = leg(BACK_END - 620, PIPE.d1 + 40), empty = leg(PIPE.d1 - 640, 1e9);
    const inst = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const i = new THREE.InstancedMesh(g, m, n); i.count = 0; i.frustumCulled = false; to.add(i); return i; };
    const place = (i: THREE.InstancedMesh, x: number, y: number, z: number, s: number | [number, number, number], ry = 0, rx = 0, rz = 0) => {
      this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), typeof s === 'number' ? this.sc.setScalar(s) : this.sc.set(...s));
      i.setMatrixAt(i.count++, this.m);
    };

    // --- The coast ---
    const rock = unmake(brush(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide }), 'rock', { color: ROCK }), { holes: 0.2 });
    const inLane = SOLIDS.filter((s) => s.look === 'arch' || s.look === 'stack' || s.look === 'rock');
    // The sea, with where the rocks in it are (it breaks on them)
    const wet = inLane.filter((s) => s.min.y <= 0), rocks = wet.map((s) => new THREE.Vector4((s.min.x + s.max.x) / 2, (s.min.z + s.max.z) / 2, (s.max.x - s.min.x) / 2, (s.max.z - s.min.z) / 2));
    this.sea = new THREE.ShaderMaterial({
      defines: { ROCKS: rocks.length },
      uniforms: { time: { value: 0 }, fogColor: { value: new THREE.Color() }, fogNear: { value: 100 }, fogFar: { value: 500 }, sun: { value: SUN.clone() }, you: { value: new THREE.Vector3() }, rocks: { value: rocks } },
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: SEA,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1500, COAST_END + 400, 8, 40).rotateX(-Math.PI / 2), this.sea);
    sea.position.z = -(COAST_END - 400) / 2;
    sea.frustumCulled = false;
    coast.add(sea);
    // The land, either side
    const IN = [-4, -1, 1, 2.5, 4, 5.5, 7, 8.5, 10, 12, 14, 17, 21, 27, 35, 46, 62, 84, 112, 150, 200, 270, 350];
    for (const side of [-1, 1]) {
      const pos: number[] = [], idx: number[] = [], W = IN.length;
      let rows = 0;
      for (let d = -420; d <= COAST_END + 0.1; d += 5, rows++)
        for (const o of IN) pos.push(railX(d) + side * (shore(d, side) + o + (noise(d / 9, o / 5 + side) - 0.5) * 2.4), land(d, side, o), -d);
      for (let i = 0; i < rows - 1; i++) for (let k = 0; k < W - 1; k++) { const a = i * W + k, b = a + W; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, rock);
      m.frustumCulled = false;
      coast.add(m);
    }
    coast.add(new THREE.Mesh(mergeGeometries(inLane.map((s, i) => boulder(s, i + 1)))!, rock));
    // Woods, cottages, stones in the shallows
    const goods = unmake(pieceMat());
    const at = (d: number, side: number, o: number) => ({ x: railX(d) + side * (shore(d, side) + o), y: land(d, side, o) });
    const [cottage, tree] = pieces();
    const trees = inst(coast, tree, goods, 520), homes = inst(coast, cottage, goods, 70), lumps = inst(coast, new THREE.IcosahedronGeometry(1, 1), rock, 260);
    for (let i = 0; i < 520; i++) { const d = -300 + r() * (COAST_END + 260), s = r() < 0.5 ? -1 : 1, o = 20 + r() * r() * 190; if (noise(d / 60, o / 60 + s) < 0.42) continue; const p = at(d, s, o); place(trees, p.x, p.y - 0.1, -d, 0.9 + r() * 1.1, r() * 6); }
    for (let i = 0; i < 70; i++) { const d = 60 + Math.floor(i / 7) * 190 + r() * 60, s = Math.floor(i / 7) % 2 ? 1 : -1, o = 17 + r() * 34; const p = at(d, s, o); place(homes, p.x, p.y - 0.2, -d, 1.15 + r() * 0.35, -s * (Math.PI / 2) + (r() - 0.5) * 0.8); }
    for (let i = 0; i < 260; i++) { const d = -200 + r() * (COAST_END + 180), s = r() < 0.5 ? -1 : 1, z = 0.8 + r() * r() * 4; const p = at(d, s, -1 - r() * 4); if (Math.abs(p.x - railX(d)) < 20) continue; place(lumps, p.x, z * 0.15, -d, [z, z * (0.6 + r() * 0.8), z], r() * 6, r()); }
    // Lighthouses, their lamps turning
    const white = unmake(paint('#e6e2d8', { metal: 0, rough: 0.9, worn: 0.5 })), redP = unmake(paint('#b52e2a', { metal: 0, rough: 0.8, worn: 0.6 })), iron = unmake(paint('#2c3038', { metal: 0.6 }));
    for (const [d, s] of [[560, -1], [1230, 1]] as const) {
      const p = at(d, s, 15), g = new THREE.Group();
      g.position.set(p.x, p.y - 1, -d);
      wear(g, parts('lighthouse', (f) => {
        for (let i = 0; i < 5; i++) f.put(i % 2 ? 'red' : 'white', turned([[0, 0], [2.9 - i * 0.24, 0], [2.68 - i * 0.24, 4.4], [0, 4.4]], 24), 0, i * 4.4, 0);
        f.put('iron', turned([[0, 0], [1.6, 0], [2.6, 0.7], [2.6, 1], [0, 1]], 24), 0, 21.8, 0).put('iron', turned([[1.9, 0], [2.1, 0], [2, 0.4], [1.2, 1.5], [0.2, 2], [0, 2.8]], 20), 0, 25.6, 0).put('lit', turned([[0, 0], [1.3, 0], [1.3, 2.7], [0, 2.7]], 16), 0, 22.9, 0);
        for (let i = 0; i < 12; i++) f.put('iron', rod(0.06, 1.2, 6), Math.cos(i * 0.5236) * 2.5, 23.3, Math.sin(i * 0.5236) * 2.5);
        f.put('iron', hoop(2.5, 0.07, 28), 0, 23.9, 0, Math.PI / 2).put('white', chamfer(6, 3.4, 4.6, 0.1), 4.4, 1.7, 0).put('red', chamfer(6.6, 0.4, 5.2, 0.1), 4.4, 3.6, 0);
      }, 0.3), { white, red: redP, iron, lit: lamp('#fff0b0') });
      const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 90, 20, 1, true).translate(0, -45, 0).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.y = 24.2;
      g.add(beam);
      this.beams.push(beam);
      coast.add(g);
    }
    this.whale.root.scale.setScalar(1.15);
    coast.add(this.whale.root);
    this.ship = new ShipMesh(SOLIDS);
    coast.add(this.ship.root);

    // --- The backface ---
    const clay = unmake(new THREE.MeshStandardMaterial({ color: '#8a8d96', roughness: 0.95, side: THREE.DoubleSide }), { always: true });
    const flat = (to: THREE.Object3D, w: number, h: number, x: number, y: number, z: number, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), clay); m.position.set(x, y, z); m.rotation.x = rx; to.add(m); };
    flat(back, 1500, BACK_END - COAST_END, 0, 0, -(COAST_END + BACK_END) / 2, -Math.PI / 2);
    flat(coast, 1500, 200, 0, -100.2, -COAST_END + 0.2);
    // Its far wall, and the mouth of the pipeline in it
    {
      const x = railX(BACK_END), W = 700, T = 150;
      for (const [x0, x1, y0, y1] of [[-W, x - TUNNEL.x, -40, T], [x + TUNNEL.x, W, -40, T], [x - TUNNEL.x, x + TUNNEL.x, TUNNEL.hi, T]]) flat(back, x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2, -BACK_END);
    }
    flat(empty, 1400, 260, 0, TUNNEL.lo - 130, -VOID_START);
    flat(empty, 1400, 200, 0, TUNNEL.hi + 100, -VOID_START);
    for (const s of [-1, 1]) flat(empty, 700, TUNNEL.hi - TUNNEL.lo, railX(VOID_START) + s * (350 + TUNNEL.x), (TUNNEL.hi + TUNNEL.lo) / 2, -VOID_START);
    // The city
    const cityMat = unmake(brush(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide }), 'city', {
      attrs: 'attribute vec3 fin;', vary: 'varying vec3 vF; ', vertex: 'vF = fin;', color: `vec3 cityLit = vec3(0.0);\n${CITY}`, glow: 'totalEmissiveRadiance += cityLit;',
    }), { never: true });
    const cityGeo = new THREE.BoxGeometry(1, 1, 1), fin = new Float32Array(900 * 3), city = inst(back, cityGeo, cityMat, 900);
    cityGeo.setAttribute('fin', new THREE.InstancedBufferAttribute(fin, 3));
    const block = (x: number, y: number, z: number, w: number, h: number, dz: number, painted: number, made: number, tone: number) => { if (city.count >= 900) return; fin.set([painted, made, tone], city.count * 3); place(city, x, y + h / 2, z, [w, h, dz]); };
    for (let d = COAST_END + 24; d < BACK_END - 12; d += 13 + r() * 8)
      for (const s of [-1, 1]) for (let row = 0; row < 3; row++) {
        const w = 13 + r() * 12, dz = 11 + r() * 10, h = 26 + r() * r() * 110 + row * 18, x = railX(d) + s * (32 + row * 34 + r() * 14), z = -d - r() * 6;
        // (less and less of each is painted, the further on it is)
        const k = (d - COAST_END) / (BACK_END - COAST_END), painted = (1 - k * 1.05) * h * (0.35 + r() * 0.75), made = Math.max(painted + 4, h * (1.15 - k * 0.75 * r() - r() * 0.35)), tone = r();
        block(x, 0, z, w, h, dz, painted, made, tone);
        if (r() < 0.6) block(x + (r() - 0.5) * w * 0.3, h, z, w * (0.4 + r() * 0.3), 8 + r() * 22, dz * 0.6, painted, made, tone);
      }
    // In the lane: towers of the same
    for (const s of SOLIDS) if (s.look === 'tower') { const h = s.max.y - s.min.y; block((s.min.x + s.max.x) / 2, 0, (s.min.z + s.max.z) / 2, s.max.x - s.min.x, h, s.max.z - s.min.z, 14 + hash(s.d, 1) * 12, 34 + hash(s.d, 2) * 14, hash(s.d, 3) * 0.86); }
    city.instanceMatrix.needsUpdate = true;
    // Cranes over it, stood where whoever it was left them
    const yellow = paint('#d89a1c', { worn: 0.7 }), grey = paint('#6c727e', { metal: 0.6 });
    for (const [d, s, a] of [[2190, 1, 2.2], [2540, -1, 0.7], [2850, 1, 2.6], [3380, -1, 0.4], [3660, 1, 2.9]] as const) {
      const g = new THREE.Group();
      g.position.set(railX(d) + s * 25, 0, -d);
      g.rotation.y = a;
      wear(g, parts('crane', (f) => {
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.put('y', chamfer(0.35, 62, 0.35, 0.05), x, 31, z);
        for (let i = 0; i < 20; i++) for (let k = 0; k < 4; k++) f.at(0, 1.6 + i * 3.1, 0, () => f.put('y', chamfer(3.4, 0.18, 0.18, 0.04), 0, 0, 1, 0, 0, i % 2 ? 0.95 : -0.95), 0, (k * Math.PI) / 2);
        f.put('g', chamfer(3.4, 2.6, 3.4, 0.2), 0, 63, 0).put('glass', chamfer(1.8, 2, 2, 0.15), 1.6, 62, 1.6);
        for (const [y, z] of [[63, -0.7], [63, 0.7], [65.2, 0]]) f.put('y', chamfer(58, 0.3, 0.3, 0.05), 15, y, z);
        for (let i = 0; i < 18; i++) f.put('y', chamfer(0.16, 2.5, 0.16, 0.03), -12 + i * 3.1, 64, 0.35, 0.3, 0, i % 2 ? 0.7 : -0.7);
        f.put('g', chamfer(5, 4, 3, 0.3), -12, 61.4, 0).put('g', rod(0.07, 26, 6), 34, 50, 0).put('g', chamfer(1.2, 1.4, 1.2, 0.2), 34, 36.6, 0);
      }, 0.3), { y: yellow, g: grey });
      back.add(g);
    }

    // --- The pipeline ---
    {
      // Eight flat sides, each its own strip, so its corners stay sharp
      const { x: X, lo, hi, cut } = TUNNEL, c: [number, number][] = [[-X, lo + cut], [-X, hi - cut], [-X + cut, hi], [X - cut, hi], [X, hi - cut], [X, lo + cut], [X - cut, lo], [-X + cut, lo], [-X, lo + cut]];
      const pos: number[] = [], uv: number[] = [], side: number[] = [], idx: number[] = [], STEP = 6;
      let round = 0;
      for (let k = 0; k < 8; k++) {
        const [a, b] = [c[k], c[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = PIPE.d0, i = 0; d <= PIPE.d1 + 0.1; d += STEP, i++) {
          const x = railX(d), n = pos.length / 3;
          pos.push(x + a[0], a[1], -d, x + b[0], b[1], -d);
          uv.push(round, d, round + L, d);
          side.push(k % 2 ? 1 : 0, k % 2 ? 1 : 0);
          if (i) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
        }
        round += L;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
      g.setIndex(idx);
      this.tube = new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 }, fogColor: { value: new THREE.Color() }, fogNear: { value: 60 }, fogFar: { value: 260 } },
        vertexShader: 'attribute float side; varying vec2 vU; varying vec3 vW; varying float vZ, vSide; void main() { vU = uv; vSide = side; vW = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vZ = -p.z; gl_Position = projectionMatrix * p; }',
        fragmentShader: TUBE,
        side: THREE.DoubleSide,
      });
      const tube = new THREE.Mesh(g, this.tube);
      tube.frustumCulled = false;
      pipe.add(tube);
      // Its ribs: a machined hoop every so often, lit in the stage's colour; its mouth, the first of them, bigger
      const steel = paint('#4a505e', { metal: 0.7, rough: 0.7 }), dark = paint('#1e222c', { metal: 0.6 });
      const rib = parts('pipeRib', (f) => {
        for (let k = 0; k < 8; k++) {
          const [a, b] = [c[k], c[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, t = Math.atan2(b[1] - a[1], b[0] - a[0]);
          f.at(mx, my, 0, () => {
            f.put('steel', chamfer(L + 0.7, 1.5, 2.6, 0.3), 0, 0, 0).put('dark', chamfer(L * 0.8, 1.0, 3.4, 0.2), 0, -0.2, 0).put('lit', new THREE.BoxGeometry(L * 0.9, 0.16, 0.34), 0, -0.82, 1.0).put('lit', new THREE.BoxGeometry(L * 0.9, 0.16, 0.34), 0, -0.82, -1.0);
            const n = Math.max(1, Math.round(L / 6));
            for (let i = 0; i < n; i++) f.put('steel', chamfer(1.6, 1.2, 3.8, 0.25), -L / 2 + ((i + 0.5) * L) / n, -0.35, 0);
          }, 0, 0, t);
        }
      }, 0.25);
      this.ribMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const n = Math.ceil((PIPE.d1 - PIPE.d0) / 24), col = new THREE.Color();
      for (const [slot, geo] of rib) {
        const im = inst(pipe, geo, slot === 'lit' ? this.ribMat : slot === 'dark' ? dark : steel, n);
        for (let i = 0; i < n; i++) {
          const d = PIPE.d0 + i * 24, mouth = i === 0 ? 1.06 : 1;
          place(im, railX(d), (TUNNEL.hi + TUNNEL.lo) * 0.5 * (1 - mouth), -d, [mouth, mouth, i ? 1 : 1.8], -Math.atan(railSlope(d)));
          if (slot === 'lit') im.setColorAt(i, col.set(d < 4550 ? '#3cd8ff' : d < 4950 ? '#ff5ad0' : d < 5290 ? '#ffa838' : '#9dffb8'));
        }
      }
      for (const [d, text, color] of [[4050, 'VERTEX', '#3cf0ff'], [4590, 'RASTER', '#ff6ad8'], [4980, 'FRAGMENT', '#ffb040'], [5300, 'OUTPUT', '#7dffa8']] as const) {
        const map = label(text, color);
        for (const s of [-1, 1]) {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
          m.position.set(railX(d + 24) + s * (TUNNEL.x - 1.6), 14, -(d + 24));
          m.rotation.y = -s * (Math.PI / 2 - 0.0) - Math.atan(railSlope(d + 24));
          pipe.add(m);
        }
      }
    }

    // --- The void ---
    {
      const solid = pieceMat({ emissive: '#6a5aa8', emissiveIntensity: 0.22 }), wire = new THREE.MeshBasicMaterial({ color: '#4a9cc4', wireframe: true, transparent: true, opacity: 0.2, depthWrite: false });
      pieces().forEach((g, k) => {
        for (const w of [false, true]) {
          const n = w ? 5 : 11, mesh = inst(empty, g, w ? wire : solid, n);
          mesh.count = n;
          this.drift.push({ mesh, at: Array.from({ length: n }, () => { const s = r() < 0.5 ? -1 : 1, near = r() < 0.4; return { d: r() * 760, ox: s * (near ? 27 + r() * 22 : 50 + r() * 130), oy: near ? -14 + r() * 50 : -90 + r() * 180, s: near ? 1 + r() * 0.7 : 1.6 + r() * 3 + (k === 4 ? 1 : 0), e: new THREE.Euler((r() - 0.5) * 1.6, r() * 6, (r() - 0.5) * 1.6) }; }) });
        }
      });
      this.ghost.root.scale.setScalar(1.8);
      empty.add(this.ghost.root);
      // Frames across the lane: the picture they were in, gone
      const metal = paint('#38304e', { metal: 0.7, rough: 0.6 }), light = lamp('#a878ff');
      for (let d = VOID_START + 120; d < BOSS_D - 100; d += 160) {
        const g = new THREE.Group();
        g.position.set(railX(d), 12, -d);
        g.rotation.z = (d / 160) * 0.3;
        wear(g, parts('voidFrame', (f) => {
          for (let k = 0; k < 4; k++) f.at(0, 0, 0, () => {
            const L = k % 2 ? 42 : 46, o = k % 2 ? 23 : 21;
            f.put('metal', chamfer(L + 2, 1.6, 2.2, 0.4), 0, o + 0.5, 0).put('lit', new THREE.BoxGeometry(L, 0.24, 0.5), 0, o - 0.4, 0.6).put('lit', new THREE.BoxGeometry(L, 0.24, 0.5), 0, o - 0.4, -0.6);
            for (const e of [-1, 1]) f.put('metal', chamfer(5, 2.6, 3, 0.5), e * (L / 2 - 1), o + 0.6, 0).put('metal', chamfer(1.2, 3.4, 1.4, 0.3), (e * L) / 5, o + 2, 0);
          }, 0, 0, (k * Math.PI) / 2);
        }, 0.25), { metal, lit: light });
        empty.add(g);
      }
    }

    // --- In the lane ---
    const plateM = paint('#5b606c', { metal: 0.5, worn: 0.7 }), darkM = paint('#23262f', { metal: 0.5 }), hazard = paint('#e0a01c', { worn: 0.9 }), steelM = paint('#a2a8b4', { metal: 0.85, rough: 0.6 });
    const amber = lamp('#ffb020'), rose = lamp('#ff30b8'), ice = lamp('#9fe8ff');
    const slabM = unmake(new THREE.MeshStandardMaterial({ color: '#7a7e90', roughness: 0.9 }), { always: true });
    const check = unmake(brush(new THREE.MeshStandardMaterial({ roughness: 0.5 }), 'check', { color: 'vec3 kn = abs(normalize(cross(dFdx(vW), dFdy(vW)))); vec2 kq = floor((kn.y > 0.6 ? vW.xz : kn.x > kn.z ? vW.zy : vW.xy) / 3.0); diffuseColor.rgb = mod(kq.x + kq.y, 2.0) > 0.5 ? vec3(1.0, 0.0, 0.75) : vec3(0.02);', glow: 'totalEmissiveRadiance += diffuseColor.rgb * 0.5;' }), { never: true });
    for (const s of SOLIDS) {
      if (s.ship || s.look === 'arch' || s.look === 'stack' || s.look === 'rock' || s.look === 'tower') continue;
      const w = s.max.x - s.min.x, h = s.max.y - s.min.y, dz = s.max.z - s.min.z, home = new THREE.Vector3((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, (s.min.z + s.max.z) / 2);
      const g = new THREE.Group();
      g.position.copy(home);
      const mats: Finish = { plate: plateM, dark: darkM, hazard, steel: steelM, amber, rose, ice, bar: this.barMat, slab: slabM, check };
      const make = (f: Parameters<typeof parts>[1], grain = 0.2) => wear(g, parts(`lane_${s.look}_${s.d}_${home.x.toFixed(1)}_${home.y.toFixed(1)}`, f, grain), mats);
      if (s.look === 'walk') make((f) => {
        // A footbridge: a deck, trusses either side, lamps along it
        f.put('plate', chamfer(w, 0.7, dz, 0.15), 0, -h / 2 + 0.6, 0).put('dark', chamfer(w, 0.9, 1, 0.2), 0, -h / 2 + 0.2, -dz * 0.3).put('dark', chamfer(w, 0.9, 1, 0.2), 0, -h / 2 + 0.2, dz * 0.3);
        for (const e of [-1, 1]) {
          f.put('hazard', chamfer(w, 0.5, 0.5, 0.1), 0, h / 2 - 0.25, (e * (dz - 0.6)) / 2).put('hazard', chamfer(w, 0.4, 0.5, 0.1), 0, -h / 2 + 0.9, (e * (dz - 0.6)) / 2);
          for (let i = 0; i < 20; i++) f.put('plate', chamfer(0.26, 3.6, 0.26, 0.06), -w / 2 + (i + 0.5) * 3, 0, (e * (dz - 0.6)) / 2, 0, 0, i % 2 ? 0.86 : -0.86);
          for (let i = 0; i < 6; i++) f.put('amber', chamfer(1.2, 0.35, 0.3, 0.08), -w / 2 + (i + 0.5) * 10, -h / 2 + 0.6, (e * dz) / 2 + e * 0.1);
        }
      });
      else if (s.look === 'gate') make((f) => {
        // A wall of plates; round the hole in it, a frame that says so
        f.put('dark', chamfer(w - 0.2, h - 0.2, dz * 0.7, 0.2));
        const nx = Math.max(1, Math.round(w / 6)), ny = Math.max(1, Math.round(h / 6));
        for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) { const q = hash(i + s.d, k + home.x); f.put(q > 0.86 ? 'steel' : 'plate', chamfer(w / nx - 0.25, h / ny - 0.25, dz * (0.78 + 0.22 * q), 0.25), -w / 2 + ((i + 0.5) * w) / nx, -h / 2 + ((k + 0.5) * h) / ny, 0); }
        if (s.hole) f.at(railX(s.d) + s.hole.cx - home.x, s.hole.cy - home.y, 0, () => {
          const { w: W, h: H } = s.hole!;
          for (const e of [-1, 1]) {
            f.put('hazard', chamfer(W + 2.6, 1.3, dz + 1, 0.3), 0, (e * (H + 1.3)) / 2, 0).put('hazard', chamfer(1.3, H, dz + 1, 0.3), (e * (W + 1.3)) / 2, 0, 0);
            f.put('amber', new THREE.BoxGeometry(W, 0.18, 0.4), 0, (e * H) / 2 - e * 0.02, dz / 2 + 0.4).put('amber', new THREE.BoxGeometry(0.18, H, 0.4), (e * W) / 2 - e * 0.02, 0, dz / 2 + 0.4);
            for (const y of [-1, 1]) f.put('steel', chamfer(2.2, 2.2, dz + 1.6, 0.4), (e * (W + 1.4)) / 2, (y * (H + 1.4)) / 2, 0);
            for (let i = 0; i < Math.floor(W / 1.6); i++) f.put('dark', chamfer(0.6, 1.36, dz + 1.06, 0.05), -W / 2 + 0.8 + i * 1.6, (e * (H + 1.3)) / 2, 0, 0, 0, 0.5);
          }
        });
      });
      else if (s.look === 'piston') make((f) => {
        // A ram: a banded head at its working end, a fluted body behind it
        const x = s.move!.axis === 'x', way = Math.sign(s.move!.amp), L = x ? w : h, A = x ? h : w;
        f.at(0, 0, 0, () => {
          // (as if it came in along +x)
          f.put('plate', chamfer(L - 3, A - 1.2, dz - 1.2, 0.5), -1.5, 0, 0).put('hazard', chamfer(1.4, A, dz, 0.4), L / 2 - 2.4, 0, 0).put('dark', chamfer(1.6, A - 0.3, dz - 0.3, 0.3), L / 2 - 0.8, 0, 0).put('amber', new THREE.BoxGeometry(0.3, A - 1, dz + 0.1), L / 2 - 1.6, 0, 0);
          const n = Math.round(A / 5);
          for (let i = 0; i < n; i++) { const y = -A / 2 + ((i + 0.5) * A) / n; for (const e of [-1, 1]) f.put('steel', rod(0.6, L - 4, 10), -1.5, y, (e * (dz - 0.8)) / 2, 0, 0, Math.PI / 2); f.put('steel', chamfer(0.8, A / n - 1.2, dz * 0.7, 0.3), L / 2 - 0.2, y, 0); }
        }, 0, 0, x ? (way > 0 ? 0 : Math.PI) : (way > 0 ? 1 : -1) * (Math.PI / 2));
      });
      else if (s.look === 'bar') {
        make((f) => { f.put('bar', chamfer(w, 0.9, 0.9, 0.3)); for (const e of [-1, 1]) for (const z of [-1, 1]) f.put('steel', chamfer(w, 0.35, 0.35, 0.08), 0, e * 1, z * 1.2).put('steel', chamfer(4, 3, 4, 0.6), e * (w / 2 - 3), 0, 0); });
        // (its light, spilled above and below: a sheet of scan)
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; void main() { float k = 1.0 - abs(vU.y - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.25, 0.75) * k * k * (0.5 + 0.5 * step(0.5, fract(vU.y * 24.0))), 0.5 * k); }' }));
        g.add(sheet);
      } else if (s.look === 'block') make((f) => { f.put('check', chamfer(w, h, dz, 0.4)); for (const x of [-1, 1]) for (const z of [-1, 1]) f.put('rose', new THREE.BoxGeometry(0.3, h, 0.3), (x * w) / 2, 0, (z * dz) / 2); for (const y of [-1, 1]) for (const z of [-1, 1]) f.put('rose', new THREE.BoxGeometry(w, 0.3, 0.3), 0, (y * h) / 2, (z * dz) / 2); });
      else make((f) => {
        // A slab of nowhere: clay, a rim of light, a bit broken off
        f.put('slab', chamfer(w, h, dz, 0.5));
        for (const x of [-1, 1]) f.put('ice', new THREE.BoxGeometry(0.22, h - 0.8, 0.22), (x * (w - 0.3)) / 2, 0, dz / 2);
        for (const y of [-1, 1]) f.put('ice', new THREE.BoxGeometry(w - 0.8, 0.22, 0.22), 0, (y * (h - 0.3)) / 2, dz / 2);
        for (let i = 0; i < 6; i++) f.put('slab', chamfer(1 + hash(i, s.d) * 2, 1 + hash(i, s.d + 1) * 2, 1 + hash(i, s.d + 2) * 2, 0.2), (hash(i, 7 + s.d) - 0.5) * w * 1.3, (hash(i, 9 + s.d) - 0.5) * h * 1.3, -dz * 0.9 - hash(i, 4) * 3, i, i * 2, 0);
      });
      (s.d < BACK_END ? back : s.d < PIPE.d1 ? pipe : empty).add(g);
      if (s.move || s.near) this.moving.push({ s, o: g, home });
    }

    // --- Rings ---
    const ringMat = new THREE.MeshStandardMaterial({ color: '#c8fff0', emissive: '#40e0b0', emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.2 }), ringSteel = paint('#d8dce4', { metal: 0.8, rough: 0.5 });
    const discMat = new THREE.MeshBasicMaterial({ color: '#5ef0c8', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const ring of RINGS) {
      const g = new THREE.Group();
      g.position.set(railX(ring.d) + ring.ox, ring.oy, -ring.d);
      wear(g, parts('flightRing', (f) => {
        f.put('lit', new THREE.TorusGeometry(RING_RADIUS - 0.3, 0.2, 10, 48));
        for (let i = 0; i < 8; i++) f.at(0, 0, 0, () => f.put('steel', chamfer(1.5, 0.75, 0.9, 0.18, { tx: 0.7 }), 0, RING_RADIUS - 0.1, 0).put('lit', chamfer(0.5, 0.2, 1.0, 0.05), 0, RING_RADIUS + 0.3, 0), 0, 0, (i / 8) * Math.PI * 2);
      }, 0.8), { lit: ringMat, steel: ringSteel });
      g.add(new THREE.Mesh(new THREE.CircleGeometry(RING_RADIUS - 0.4, 28), discMat));
      this.rings.push(g);
      this.root.add(g);
    }
  }

  /** `taken`: the rings gone through. `d`: where the camera is along the course; `fog`: the fog; `you`: the glider;
   *  `sunk`: seconds since the Collector's heart broke (-1: it hasn't). */
  update(time: number, d: number, taken: ReadonlySet<number>, simTime: number, fog: THREE.Fog, you: THREE.Vector3, sunk: number): void {
    for (const l of this.legs) l.g.visible = d > l.from && d < l.to;
    for (const m of [this.sea, this.tube]) {
      m.uniforms.time.value = time;
      (m.uniforms.fogColor.value as THREE.Color).copy(fog.color);
      m.uniforms.fogNear.value = fog.near;
      m.uniforms.fogFar.value = fog.far;
    }
    (this.sea.uniforms.you.value as THREE.Vector3).copy(you);
    for (const mv of this.moving) {
      if (Math.abs(mv.s.d - d) > 420) continue;
      mv.o.position.copy(mv.home);
      const off = moveOff(mv.s, simTime), near = nearOff(mv.s, d);
      if (mv.s.move) mv.o.position[mv.s.move.axis] += off;
      if (mv.s.near) mv.o.position[mv.s.near.axis] += near;
    }
    this.barMat.color.set('#ff5ad0').multiplyScalar(1.5 + 0.5 * Math.sin(time * 9));
    this.ribMat.color.setScalar(0.9 + 0.35 * Math.sin(time * 3));
    this.beams.forEach((b, i) => (b.rotation.y = time * 0.9 + i * 2));
    if (d < COAST_END) this.ship.update(d, time, (s) => nearOff(s, d), sunk);
    // The whale: up out of the sea to one side as you come, over, and in again
    const u = (d - 745) / 175;
    this.whale.root.visible = u > -0.05 && u < 1.05;
    if (this.whale.root.visible) {
      const at = 905 + u * 62, a = u * Math.PI;
      this.whale.root.position.set(railX(at) + 11 - u * 8, -17 + Math.sin(a) * 40, -at);
      this.whale.root.rotation.set(Math.cos(a) * 1.05, -0.12, Math.sin(a) * 0.9, 'YXZ');
      this.whale.swim(time, 1.2);
    }
    // ...and the other, across over you, slow
    const g = (d - 6010) / 330;
    this.ghost.root.visible = g > 0 && g < 1;
    if (this.ghost.root.visible) {
      this.ghost.root.position.set(railX(d + 90) + 95 - g * 190, 40 + Math.sin(g * Math.PI) * 6, -(d + 120 - g * 40));
      this.ghost.root.rotation.set(0.05 * Math.sin(time * 0.5), 1.2, -0.15, 'YXZ');
      this.ghost.swim(time * 0.6);
    }
    this.rings.forEach((h, i) => {
      h.visible = !taken.has(i) && Math.abs(RINGS[i].d - d) < 520;
      h.rotation.z = time * 0.8 + i;
    });
    // The drift: only out in the void, and it keeps up with you
    if (d < VOID_START - 300) return;
    const span = 760;
    for (const D of this.drift) {
      D.at.forEach((p, i) => {
        const at = d - 90 + ((((p.d - d) % span) + span) % span);
        // (nothing's in front of the tunnel's end but what's past it)
        const k = at < VOID_START + 30 ? 0.0001 : p.s;
        this.q.setFromEuler(this.e.set(p.e.x + time * 0.05 * ((i % 5) - 2), p.e.y + time * 0.06, p.e.z + time * 0.02));
        this.m.compose(this.v.set(railX(at) + p.ox, p.oy, -at), this.q, this.sc.setScalar(k));
        D.mesh.setMatrixAt(i, this.m);
      });
      D.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Where the Collector is burning, somewhere along it (for its explosions). */
export function shipFire(rand: () => number, sunk: number): { x: number; y: number; z: number } {
  const s = rand() < 0.5 ? -1 : 1;
  return { x: SHIP.x + s * (SHIP.wall + sunk * 2.4 + rand() * 12), y: 4 + rand() * 34 - sunk * sunk * 0.5, z: -(SHIP.d0 + rand() * (SHIP.d1 - SHIP.d0)) };
}
