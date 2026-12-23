// UltraGuy's suits (src/game/skins.ts), painted on: the armour and trim materials of the rigged model, the
// simple one and the first-person arm all go through paintSuit. A pattern is a small tiling canvas in the
// suit's colours (the armour material turns white under it so the colours come out true); metal and glow
// change the finish, and are put back the way they were for the next suit or a weapon's colours.
import * as THREE from 'three';
import { type PatternKind, SKINS, type SkinId } from '../game/skins';

/** What to paint the suit (a weapon's colours are just the two colours). */
export interface SuitLook {
  main: string;
  light: string;
  pattern?: { kind: PatternKind; colour: string } | null;
  metal?: number;
  /** How much its trim glows. */
  glow?: number;
}

export function skinLook(id: SkinId): SuitLook {
  const s = SKINS[id];
  return { main: s.main, light: s.light, pattern: s.pattern ?? null, metal: s.metal ?? 0, glow: Number(s.glow ?? 0) * (s.glow === true ? 0.9 : 1) };
}

const textures = new Map<string, THREE.CanvasTexture>();

/** The pattern, drawn once (a 128-pixel tile) and kept. */
export function patternTexture(kind: PatternKind, base: string, over: string): THREE.CanvasTexture {
  const key = `${kind}|${base}|${over}`;
  const had = textures.get(key);
  if (had) return had;
  const N = 128;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, N, N);
  g.fillStyle = over;
  g.strokeStyle = over;
  if (kind === 'stripes') {
    // Diagonal, two to a tile (every half-tile across, so they line up tile to tile)
    g.lineWidth = N / 6;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo((i * N) / 2, N);
      g.lineTo((i * N) / 2 + N, 0);
      g.stroke();
    }
  } else if (kind === 'checks') {
    const s = N / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * s, y * s, s, s);
  } else if (kind === 'dots') {
    const s = N / 4;
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        // (every other row half a step over; the last of those wraps round to the left edge too)
        const cx = x * s + s / 2 + (y % 2 ? s / 2 : 0);
        for (const at of cx >= N ? [cx, cx - N] : [cx]) {
          g.beginPath();
          g.arc(at, y * s + s / 2, s * 0.2, 0, Math.PI * 2);
          g.fill();
        }
      }
  } else if (kind === 'bands') {
    g.fillRect(0, N * 0.18, N, N * 0.1);
    g.fillRect(0, N * 0.36, N, N * 0.04);
    g.fillRect(0, N * 0.68, N, N * 0.1);
    g.fillRect(0, N * 0.86, N, N * 0.04);
  } else if (kind === 'grid') {
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      const p = (i * N) / 4;
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, N);
      g.moveTo(0, p);
      g.lineTo(N, p);
      g.stroke();
    }
    // (and the triangles' diagonals)
    g.lineWidth = 1.5;
    for (let i = -4; i <= 4; i++) {
      g.beginPath();
      g.moveTo((i * N) / 4, 0);
      g.lineTo((i * N) / 4 + N, N);
      g.stroke();
    }
  } else if (kind === 'camo') {
    // Blobs in the pattern colour and a lighter and a darker shade of the base; seeded, so it's always the same
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const shade = (hex: string, k: number) => {
      const n = parseInt(hex.slice(1), 16);
      const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
      return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
    };
    for (const fill of [shade(base, 1.35), over, shade(base, 0.7), '#6a5030']) {
      g.fillStyle = fill;
      for (let i = 0; i < 7; i++) {
        const x = r() * N, y = r() * N, w = 10 + r() * 22, h = 8 + r() * 16;
        // (drawn at each edge it crosses too, so it tiles)
        for (const dx of [-N, 0, N])
          for (const dy of [-N, 0, N]) {
            g.beginPath();
            g.ellipse(x + dx, y + dy, w, h, r() * Math.PI, 0, Math.PI * 2);
            g.fill();
          }
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.anisotropy = 4;
  textures.set(key, t);
  return t;
}

/**
 * Texture coordinates for a mesh that came without any (the hero's model has none): each vertex projected onto
 * the side of a box its normal faces most, at `per` units of the mesh across one repeat of the pattern
 * (default: a third of its tallest side). A pattern then wraps him like a print on fabric.
 */
export function boxUVs(geometry: THREE.BufferGeometry, per?: number): void {
  if (geometry.attributes.uv) return;
  const pos = geometry.attributes.position, nor = geometry.attributes.normal;
  if (!pos) return;
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3());
  const k = 1 / (per ?? Math.max(size.x, size.y, size.z) / 3);
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ax = nor ? Math.abs(nor.getX(i)) : 0, ay = nor ? Math.abs(nor.getY(i)) : 0, az = nor ? Math.abs(nor.getZ(i)) : 1;
    const [u, v] = ax >= ay && ax >= az ? [z, y] : ay >= az ? [x, z] : [x, y];
    uv[i * 2] = u * k;
    uv[i * 2 + 1] = v * k;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

interface Finish {
  metalness: number;
  roughness: number;
}

/** The suit on these two materials (the armour, the trim). */
export function paintSuit(main: THREE.MeshStandardMaterial | undefined, light: THREE.MeshStandardMaterial | undefined, look: SuitLook): void {
  for (const [m, colour, isMain] of [[main, look.main, true], [light, look.light, false]] as const) {
    if (!m) continue;
    // (how it was made, kept the first time, so a plain suit after a metal one is put back)
    const was = (m.userData.finish ??= { metalness: m.metalness, roughness: m.roughness }) as Finish;
    const map = isMain && look.pattern ? patternTexture(look.pattern.kind, look.main, look.pattern.colour) : null;
    if (m.map !== map) {
      m.map = map;
      m.needsUpdate = true;
    }
    m.color.set(map ? '#ffffff' : colour);
    const metal = look.metal ?? 0;
    // (only so far: full metal wants reflections the stages don't have, and comes out black)
    m.metalness = was.metalness + (0.55 - was.metalness) * metal;
    m.roughness = was.roughness + (0.22 - was.roughness) * metal;
    m.emissive.set(look.glow && !isMain ? colour : '#000000');
    m.emissiveIntensity = look.glow && !isMain ? look.glow : 1;
  }
}
