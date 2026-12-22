// Turns level data into lit, textured meshes, plus sky, sun and water, in the stage's colours.
// Everything goes under one root object, so a stage can be taken down for the next (disposeTree).
import * as THREE from 'three';
import { type Block, type BlockKind, DEFAULT_THEME, type DoorSpec, type Level, type Theme } from '../game/level';
import { animateWalls, barricadeDetail, barricadeMaterial, gripDetail, gripMaterial, hexWall, resetWalls } from './walls';
import { cutPlanes, houseTexture } from './sheets';

/** Chunky 16px tiles, one per metre, nearest-filtered for a retro look. */
function tileTexture(base: string, line: string, light: string, style: 'grid' | 'brick' | 'hazard' | 'panel'): THREE.Texture {
  const s = 16;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  if (style === 'hazard') {
    g.fillStyle = line;
    for (let i = -s; i < s * 2; i += 8) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i + 4, 0); g.lineTo(i + 4 - s, s); g.lineTo(i - s, s);
      g.fill();
    }
  }
  if (style === 'brick') {
    g.fillStyle = line;
    g.fillRect(0, 7, s, 1);
    g.fillRect(0, 15, s, 1);
    g.fillRect(7, 0, 1, 7);
    g.fillRect(15, 8, 1, 7);
    g.fillStyle = light;
    g.fillRect(0, 0, s, 1);
    g.fillRect(0, 8, s, 1);
  }
  if (style === 'grid' || style === 'panel') {
    g.fillStyle = line;
    g.fillRect(0, s - 1, s, 1);
    g.fillRect(s - 1, 0, 1, s);
    g.fillStyle = light;
    g.fillRect(0, 0, s - 1, 1);
    g.fillRect(0, 0, 1, s - 1);
    if (style === 'panel') {
      g.fillStyle = line;
      for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) g.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * The world's edge (Mission 7): everything south of this plane is cut away. Its constant is where the
 * collapse has got to (main moves it each frame); it's far off on stages without one.
 */
export const COLLAPSE_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6);

/** CLIP's walls: a faint mint volume under their honeycomb (src/render/walls.ts), flickering (main calls glitchFlicker each frame). */
let glitchMat: THREE.MeshStandardMaterial | null = null;
export function glitchFlicker(time: number): void {
  animateWalls(time);
  if (!glitchMat) return;
  glitchMat.opacity = 0.1 + Math.sin(time * 23) * 0.03 + (Math.random() < 0.04 ? 0.12 : 0);
  glitchMat.emissiveIntensity = 0.8 + Math.random() * 0.6;
  if (glitchMat.map) glitchMat.map.offset.y = Math.floor(time * 10) % 5 === 0 ? Math.random() : glitchMat.map.offset.y;
}

/** The water: its material (main makes it fainter with your eyes under it, where the fog does the work). */
export const WATER_OPACITY = 0.4;
let waterMat: THREE.MeshStandardMaterial | null = null;
/** (Thicker on the backface: faint water over its grey floors read as no water at all.) */
let waterOpacity = WATER_OPACITY;
export function waterSeenFrom(under: boolean): void {
  if (waterMat) waterMat.opacity = under ? 0.16 : waterOpacity;
}

type Rect = [number, number, number, number]; // a0, a1, b0, b1

/** What's left of a rectangle with another cut out of it (up to four pieces). */
function cut(r: Rect, c: Rect): Rect[] {
  const [a0, a1, b0, b1] = r;
  if (c[0] >= a1 || c[1] <= a0 || c[2] >= b1 || c[3] <= b0) return [r];
  const out: Rect[] = [];
  const ca0 = Math.max(a0, c[0]), ca1 = Math.min(a1, c[1]);
  if (c[0] > a0) out.push([a0, c[0], b0, b1]);
  if (c[1] < a1) out.push([c[1], a1, b0, b1]);
  if (c[2] > b0) out.push([ca0, ca1, b0, c[2]]);
  if (c[3] < b1) out.push([ca0, ca1, c[3], b1]);
  return out.filter((q) => q[1] - q[0] > 1e-4 && q[3] - q[2] > 1e-4);
}

/**
 * The outside of all the water: every face of every volume, less the parts with more water or solid rock
 * just past them. Rock that can go (a cull group, a barricade) and CLIP's see-through walls don't count.
 */
export function waterSkin(water: readonly { min: Vec3Like; max: Vec3Like }[], blocks: readonly Block[]): THREE.BufferGeometry {
  const solid = blocks.filter((b) => !b.group && !b.glitch && !b.breakable);
  const all = [...water, ...solid];
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [];
  const AX = ['x', 'y', 'z'] as const;
  for (const w of water) {
    for (let axis = 0; axis < 3; axis++) {
      const k = AX[axis], a = AX[(axis + 1) % 3], b = AX[(axis + 2) % 3];
      for (const sgn of [-1, 1]) {
        const p = sgn > 0 ? w.max[k] : w.min[k];
        let rects: Rect[] = [[w.min[a], w.max[a], w.min[b], w.max[b]]];
        for (const o of all) {
          if (o === w) continue;
          // Is it just past this face?
          const past = sgn > 0 ? o.min[k] <= p + 1e-4 && o.max[k] >= p + 0.01 : o.max[k] >= p - 1e-4 && o.min[k] <= p - 0.01;
          if (!past) continue;
          const c: Rect = [o.min[a], o.max[a], o.min[b], o.max[b]];
          rects = rects.flatMap((r) => cut(r, c));
          if (!rects.length) break;
        }
        for (const [a0, a1, b0, b1] of rects) {
          const corner = (av: number, bv: number) => {
            const v = { x: 0, y: 0, z: 0 };
            v[k] = p;
            v[a] = av;
            v[b] = bv;
            pos.push(v.x, v.y, v.z);
            nrm.push(axis === 0 ? sgn : 0, axis === 1 ? sgn : 0, axis === 2 ? sgn : 0);
            uv.push(av, bv);
          };
          // Two triangles, wound to face outward
          const quad: [number, number][] = sgn > 0 ? [[a0, b0], [a1, b0], [a1, b1], [a0, b0], [a1, b1], [a0, b1]] : [[a0, b0], [a1, b1], [a1, b0], [a0, b0], [a0, b1], [a1, b1]];
          for (const [av, bv] of quad) corner(av, bv);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

type Vec3Like = { x: number; y: number; z: number };

/** A colour made darker (k < 0) or lighter (k > 0), for tile lines and highlights. */
function shade(css: string, k: number): string {
  const c = new THREE.Color(css);
  return `#${(k < 0 ? c.lerp(new THREE.Color('#000000'), -k) : c.lerp(new THREE.Color('#ffffff'), k)).getHexString()}`;
}

/** The textured materials for a theme's four kinds of block. */
/** A small seeded random, so a texture's the same every time. */
function texRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Natural surfaces, in the tiles' pixel art (16 pixels a metre, crisp): sand (grain, ripples, a shell or
 * two) and rock (stones packed together, each shaded, cracks between, weed in the low ones). 32 pixels
 * over two metres, so the pattern doesn't repeat every step.
 */
export function naturalTexture(kind: 'sand' | 'rock' | 'coral' | 'rust' | 'asphalt' | 'paving' | 'marble' | 'gravel' | 'boxcar' | 'girder' | 'planks' | 'mud' | 'bark' | 'reeds' | 'cobbles' | 'carpet' | 'fabric' | 'wood' | 'rack' | 'leaves' | 'concrete' | 'lab' | 'plate' | 'hazard', base: string): THREE.Texture {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  const rand = texRand({ sand: 11, rock: 23, coral: 37, rust: 41, asphalt: 43, paving: 47, marble: 53, gravel: 59, boxcar: 61, girder: 67, planks: 71, mud: 73, bark: 79, reeds: 83, cobbles: 89, carpet: 97, fabric: 101, wood: 103, rack: 107, leaves: 109, concrete: 113, lab: 127, plate: 131, hazard: 137 }[kind]);
  const col = new THREE.Color(base);
  const px = (x: number, y: number, k: number) => {
    const cc = col.clone().offsetHSL(0, 0, k);
    g.fillStyle = `#${cc.getHexString()}`;
    g.fillRect(((x % s) + s) % s, ((y % s) + s) % s, 1, 1);
  };
  if (kind === 'sand') {
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.06 + (Math.sin((x + y * 0.5) * 0.55) > 0.82 ? -0.05 : 0));
    for (let i = 0; i < 14; i++) px(Math.floor(rand() * s), Math.floor(rand() * s), rand() < 0.5 ? 0.12 : -0.1);
    // A shell
    const sx = 20, sy = 9;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [0, 1]]) px(sx + dx, sy + dy, 0.22);
    px(sx, sy, 0.1);
  } else if (kind === 'asphalt') {
    // Asphalt: speckled grey, a crack or two, a patch of darker repair
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.035 + (rand() < 0.03 ? 0.06 : 0));
    let cx = 22, cy = 3;
    for (let i = 0; i < 7; i++) {
      px(cx, cy, -0.07);
      cx += rand() < 0.5 ? 1 : 0;
      cy += 1;
    }
  } else if (kind === 'gravel') {
    // Ballast: packed stones, light and dark, a few rust-brown
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.16 + ((x * 7 + y * 13) % 5 === 0 ? -0.08 : 0));
    for (let i = 0; i < 18; i++) {
      g.fillStyle = i % 3 ? '#6a5040' : '#8a7a6a';
      g.fillRect(Math.floor(rand() * s), Math.floor(rand() * s), 1, 1);
    }
  } else if (kind === 'boxcar') {
    // A boxcar's side: vertical ribs (lit edge, shadowed edge), a stencilled band, rust spots and streaks
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const rib = x % 8;
        px(x, y, rib === 0 ? 0.08 : rib === 1 ? -0.1 : (rand() - 0.5) * 0.04);
      }
    for (let x = 0; x < s; x++) if (x % 8 > 1) px(x, 12, 0.32);
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rand() * s), y0 = Math.floor(rand() * s);
      for (let k = 0; k < 4; k++) px(x, y0 + k, -0.14);
    }
  } else if (kind === 'girder') {
    // Steel in red-oxide primer: a flange line along it, rivets in pairs, chipped spots showing grey
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.05 + (y === 3 || y === 28 ? -0.14 : y === 4 || y === 29 ? 0.08 : 0));
    for (let x = 2; x < s; x += 6) for (const y of [1, 6, 25, 30]) px(x, y, 0.16);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = '#7a7a80';
      g.fillRect(Math.floor(rand() * s), Math.floor(rand() * s), 1 + Math.floor(rand() * 2), 1);
    }
  } else if (kind === 'planks') {
    // Weathered boards, 8 pixels wide (half a metre), grain along them, a knot here and there, nail heads
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const board = Math.floor(x / 8);
        const gap = x % 8 === 0;
        const grain = Math.sin(y * 0.9 + board * 2.3 + Math.sin(x * 1.7) * 0.6) * 0.035;
        px(x, y, gap ? -0.22 : grain + Math.sin(board * 4.1) * 0.05 + (rand() - 0.5) * 0.03);
      }
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(rand() * 4) * 8 + 3 + Math.floor(rand() * 3), y = Math.floor(rand() * s);
      px(x, y, -0.16);
      px(x + 1, y, -0.1);
    }
    for (let b = 0; b < 4; b++) for (const y of [2, 18]) px(b * 8 + 2, y, 0.2), px(b * 8 + 6, y, 0.2);
  } else if (kind === 'mud') {
    // Marsh ground: dark mud mottled with moss, tufts of grass, a puddle's sheen
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.08 + Math.sin(x * 0.4 + y * 0.25) * Math.sin(y * 0.5) * 0.05);
    for (let i = 0; i < 16; i++) {
      const x = Math.floor(rand() * s), y = Math.floor(rand() * s);
      g.fillStyle = i % 3 ? '#6a8a3a' : '#8aa04a';
      g.fillRect(x, y, 1, 1);
      g.fillRect(x + 1, y - 1, 1, 1);
      g.fillRect(x - 1, y - 1, 1, 1);
    }
    for (let x = 6; x < 13; x++) px(x, 22, -0.12), px(x + 1, 23, -0.1);
  } else if (kind === 'bark') {
    // Dead bark: grey-brown grooves running up, splits, lichen
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const groove = Math.sin(x * 1.3 + Math.sin(y * 0.35 + x) * 0.9);
        px(x, y, groove > 0.6 ? -0.12 : groove < -0.7 ? 0.07 : (rand() - 0.5) * 0.04);
      }
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 2 ? '#8a9a6a' : '#a8b080';
      g.fillRect(Math.floor(rand() * s), Math.floor(rand() * s), 1 + (i % 2), 1);
    }
  } else if (kind === 'reeds') {
    // Reed stalks, close-packed, running up: light and dark, a few seed heads
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = Math.sin(x * 2.7) * 0.5 + Math.sin(x * 1.1 + 2) * 0.5;
        px(x, y, k * 0.1 + (x % 3 === 0 ? -0.1 : 0) + (rand() - 0.5) * 0.03);
      }
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rand() * s), y = Math.floor(rand() * 8);
      g.fillStyle = '#6a4a2a';
      g.fillRect(x, y, 1, 3);
    }
  } else if (kind === 'cobbles') {
    // Cobbles: rounded setts in rows, each its own shade, lit on top, dark mortar between
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const row = Math.floor(y / 4), ox = (row % 2) * 3;
        const cx = (x + ox) % 6, cy = y % 4;
        const edge = cx === 0 || cy === 0;
        const stone = Math.sin(Math.floor((x + ox) / 6) * 5.3 + row * 3.1) * 0.06;
        px(x, y, edge ? -0.2 : stone + (cy === 1 ? 0.06 : cy === 3 ? -0.04 : 0));
      }
  } else if (kind === 'carpet') {
    // Carpet tiles, half a metre: a fine weave, each tile laid at right angles to the next
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const turned = (Math.floor(x / 8) + Math.floor(y / 8)) % 2;
        const weave = turned ? (x % 2) : (y % 2);
        px(x, y, (weave ? 0.03 : -0.03) + (rand() - 0.5) * 0.03 + (x % 8 === 0 || y % 8 === 0 ? -0.05 : 0));
      }
  } else if (kind === 'fabric') {
    // A partition's fabric: a fine flecked weave in a frame (the frame's top and foot, aluminium)
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, ((x + y) % 2 ? 0.025 : -0.025) + (rand() - 0.5) * 0.05);
    for (let x = 0; x < s; x++) {
      g.fillStyle = '#c8ccd0';
      g.fillRect(x, 0, 1, 2);
      g.fillStyle = '#8a8e94';
      g.fillRect(x, s - 2, 1, 2);
    }
  } else if (kind === 'wood') {
    // Polished wood: long grain, a figure in it, boards a metre wide
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const grain = Math.sin(y * 0.8 + Math.sin(x * 0.15 + y * 0.05) * 3) * 0.05;
        px(x, y, grain + (y % 16 === 0 ? -0.1 : 0) + (rand() - 0.5) * 0.02);
      }
  } else if (kind === 'rack') {
    // A server rack's front: dark units, vents, rows of lights (green, a few amber, one red)
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, y % 4 === 0 ? -0.12 : x % 2 && y % 4 === 2 ? -0.06 : 0);
    for (let y = 1; y < s; y += 4)
      for (let x = 3; x < s - 3; x += 3) {
        const r = rand();
        g.fillStyle = r < 0.62 ? '#3aff6a' : r < 0.82 ? '#ffb030' : r < 0.86 ? '#ff3a3a' : '#2a3040';
        g.fillRect(x, y, 1, 1);
      }
  } else if (kind === 'leaves') {
    // Leaves: clumps of greens, light on top, dark between
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.12 + Math.sin(x * 0.9) * Math.sin(y * 0.8) * 0.08);
    for (let i = 0; i < 24; i++) {
      const x = Math.floor(rand() * s), y = Math.floor(rand() * s);
      px(x, y, 0.14);
      px(x + 1, y, 0.1);
      px(x, y + 1, -0.12);
    }
  } else if (kind === 'lab') {
    // The Depth Works' walls: metre panels, a dark seam round each, lit along the top edge and shaded along
    // the bottom, a rivet in each corner, a vent slot in one, a sorting-number stencil on another
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const u = x % 16, v = y % 16;
        const seam = u === 0 || v === 0;
        const panelK = Math.sin(Math.floor(x / 16) * 5.3 + Math.floor(y / 16) * 2.9) * 0.025;
        px(x, y, seam ? -0.16 : v === 1 ? 0.08 : v === 15 ? -0.06 : u === 1 ? 0.04 : panelK + (rand() - 0.5) * 0.02);
      }
    for (const [cx, cy] of [[2, 2], [13, 2], [2, 13], [13, 13]]) for (const [ox, oy] of [[0, 0], [16, 0], [0, 16], [16, 16]]) px(cx + ox, cy + oy, 0.16);
    for (let i = 0; i < 4; i++) for (let x = 20; x < 29; x++) px(x, 20 + i * 2, -0.14);
    for (const [x, y] of [[4, 22], [5, 22], [6, 22], [6, 23], [5, 24], [4, 25], [4, 26], [5, 26], [6, 26]]) px(x, y, 0.1);
  } else if (kind === 'plate') {
    // Diamond plate: a raised lozenge every four pixels, offset row to row, lit on one side, a weld seam
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.03 + (x === 0 || y === 0 ? -0.1 : 0));
    for (let y = 2; y < s; y += 4)
      for (let x = (y / 4) % 2 ? 4 : 2; x < s; x += 4) {
        px(x, y, 0.12);
        px(x + 1, y - 1, 0.07);
        px(x - 1, y + 1, -0.08);
      }
    for (let i = 0; i < 6; i++) px(Math.floor(rand() * s), Math.floor(rand() * s), -0.07);
  } else if (kind === 'hazard') {
    // Hazard stripes, black on the base's yellow, scuffed
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const stripe = ((x + y) >> 3) % 2 === 0;
      if (stripe) px(x, y, (rand() - 0.5) * 0.05);
      else {
        g.fillStyle = rand() < 0.04 ? '#3a3a30' : '#18181a';
        g.fillRect(x, y, 1, 1);
      }
    }
    for (let i = 0; i < 10; i++) px(Math.floor(rand() * s), Math.floor(rand() * s), -0.15);
  } else if (kind === 'concrete') {
    // Raw concrete, the floor's finish torn off: grey, pitted, stained, a crack across, rebar showing rusty
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.07 + (rand() < 0.05 ? -0.1 : 0));
    let cx = 2, cy = 9;
    for (let i = 0; i < 30; i++) {
      px(cx, cy, -0.2);
      cx += 1;
      cy += rand() < 0.3 ? 1 : rand() < 0.3 ? -1 : 0;
    }
    for (let x = 18; x < 27; x++) {
      g.fillStyle = x % 2 ? '#7a4a2a' : '#8a5a32';
      g.fillRect(x, 24, 1, 1);
    }
    for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) px(Math.floor(rand() * s) + k, Math.floor(rand() * s), -0.06);
  } else if (kind === 'paving') {
    // Paving slabs, half a metre (8 pixels), their joins, a few cracked or stained
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const joint = x % 8 === 0 || y % 8 === 0;
        const slabK = Math.sin(Math.floor(x / 8) * 3.1 + Math.floor(y / 8) * 7.7) * 0.03;
        px(x, y, joint ? -0.14 : slabK + (rand() - 0.5) * 0.04);
      }
    for (let i = 0; i < 5; i++) px(Math.floor(rand() * s), Math.floor(rand() * s), -0.08);
  } else if (kind === 'marble') {
    // Polished marble tiles, a metre each: pale, grey veins wandering across, a thin dark join
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (x % 16 === 0 || y % 16 === 0) ? -0.12 : (rand() - 0.5) * 0.025);
    for (let v = 0; v < 4; v++) {
      let x = rand() * s, y = 0;
      const drift = (rand() - 0.5) * 1.2;
      for (; y < s; y++) {
        px(Math.floor(x), y, -0.1 - rand() * 0.06);
        x += drift + (rand() - 0.5) * 1.4;
      }
    }
  } else if (kind === 'coral') {
    // Porous coral: mottled, pitted all over with polyps (a dark hole, lit on its upper rim), a few lumps
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) px(x, y, (rand() - 0.5) * 0.08 + Math.sin(x * 0.7) * Math.sin(y * 0.6) * 0.04);
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(rand() * s), y = Math.floor(rand() * s);
      px(x, y, -0.22);
      px(x, y - 1, 0.1);
      if (rand() < 0.4) px(x + 1, y, -0.12);
    }
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(rand() * s), y = Math.floor(rand() * s);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) px(x + dx, y + dy, 0.14);
    }
  } else if (kind === 'rust') {
    // Rusted hull plates: rows of plates, seams and rivets, rust streaks running down, pale crust
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const seam = y % 16 === 0 || (x + (Math.floor(y / 16) % 2) * 8) % 16 === 0;
        px(x, y, seam ? -0.18 : (rand() - 0.5) * 0.07);
      }
    for (let y = 2; y < s; y += 16) for (let x = 3; x < s; x += 4) px(x, y, 0.16);
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(rand() * s), y0 = Math.floor(rand() * s), len = 3 + Math.floor(rand() * 8);
      for (let k = 0; k < len; k++) {
        g.fillStyle = k % 3 ? '#8a3a1a' : '#a8501a';
        g.fillRect(x, (y0 + k) % s, 1, 1);
      }
    }
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 3 ? '#c8d0b8' : '#5a8a5a';
      g.fillRect(Math.floor(rand() * s), Math.floor(rand() * s), 1, 1);
    }
  } else {
    // Stones: each pixel goes to the nearest of a few centres (wrapping), shaded by it; edges dark
    const n = 9;
    const pts = Array.from({ length: n }, () => ({ x: rand() * s, y: rand() * s, k: (rand() - 0.5) * 0.12 }));
    const near = (x: number, y: number) => {
      let best = 0, d1 = 1e9, d2 = 1e9;
      pts.forEach((p, i) => {
        for (const ox of [-s, 0, s])
          for (const oy of [-s, 0, s]) {
            const d = (x - p.x - ox) ** 2 + (y - p.y - oy) ** 2;
            if (d < d1) {
              d2 = d1;
              d1 = d;
              best = i;
            } else if (d < d2) d2 = d;
          }
      });
      return { i: best, edge: Math.sqrt(d2) - Math.sqrt(d1) };
    };
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const { i, edge } = near(x + 0.5, y + 0.5);
        const lightTop = y < pts[i].y ? 0.04 : -0.02; // lit from above
        px(x, y, edge < 1.1 ? -0.16 : pts[i].k + lightTop + (rand() - 0.5) * 0.04);
      }
    // A few spots of weed and barnacles
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(rand() * s), y = Math.floor(rand() * s);
      g.fillStyle = i % 2 ? '#4a7a4a' : '#d8d0c0';
      g.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.5, 0.5);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function materials(t: Theme): Record<BlockKind, THREE.Material> {
  return {
    floor: new THREE.MeshStandardMaterial({ map: t.surfaces?.floor ? naturalTexture(t.surfaces.floor, t.floor) : tileTexture(t.floor, shade(t.floor, -0.35), shade(t.floor, 0.25), 'grid'), roughness: 0.9 }),
    wall: new THREE.MeshStandardMaterial({ map: t.surfaces?.wall ? naturalTexture(t.surfaces.wall, t.wall) : tileTexture(t.wall, shade(t.wall, -0.35), shade(t.wall, 0.25), 'brick'), roughness: 0.85 }),
    platform: new THREE.MeshStandardMaterial({ map: tileTexture(t.platform, shade(t.platform, -0.75), shade(t.platform, 0.3), 'hazard'), roughness: 0.7 }),
    block: new THREE.MeshStandardMaterial({ map: tileTexture(t.block, shade(t.block, -0.35), shade(t.block, 0.4), 'panel'), roughness: 0.6, metalness: 0.2 }),
  };
}

/** Frees a stage's GPU memory: every geometry, material and texture under `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
  });
}

/** A screen panel's face: pale, a fine grid, each half metre a square with a lit edge (it tiles every metre). */
function screenTexture(): THREE.CanvasTexture {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c9cec8';
  g.fillRect(0, 0, n, n);
  for (const [x, y] of [[0, 0], [n / 2, 0], [0, n / 2], [n / 2, n / 2]]) {
    g.fillStyle = (x + y) % n === 0 ? '#d6dbd4' : '#cfd4cd';
    g.fillRect(x + 2, y + 2, n / 2 - 4, n / 2 - 4);
  }
  g.strokeStyle = '#9aa29a';
  g.lineWidth = 2;
  for (const v of [1, n / 2]) {
    g.beginPath();
    g.moveTo(v, 0);
    g.lineTo(v, n);
    g.moveTo(0, v);
    g.lineTo(n, v);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A box whose UVs come from world position, so tiles line up across neighbouring blocks. */
function blockMesh(block: Block, material: THREE.Material): THREE.Mesh {
  const w = block.max.x - block.min.x, h = block.max.y - block.min.y, d = block.max.z - block.min.z;
  const cx = (block.min.x + block.max.x) / 2, cy = (block.min.y + block.max.y) / 2, cz = (block.min.z + block.max.z) / 2;
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  // BoxGeometry faces, 4 vertices each: +x, -x, +y, -y, +z, -z
  for (let i = 0; i < pos.count; i++) {
    const face = Math.floor(i / 4);
    const x = pos.getX(i) + cx, y = pos.getY(i) + cy, z = pos.getZ(i) + cz;
    if (face < 2) uv.setXY(i, z, y);
    else if (face < 4) uv.setXY(i, x, z);
    else uv.setXY(i, x, y);
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function skyDome(t: Theme): THREE.Mesh {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const top = new THREE.Color(t.skyTop), horizon = new THREE.Color(t.skyHorizon), below = new THREE.Color('#10183a');
  const colors: number[] = [];
  const p = geo.getAttribute('position');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 400;
    if (t >= 0) c.copy(horizon).lerp(top, Math.pow(t, 0.6));
    else c.copy(horizon).lerp(below, Math.min(1, -t * 4));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sky';
  mesh.userData.base = colors;
  mesh.userData.mist = 0;
  return mesh;
}

/** Washes the sky out towards `colour` (FOG's whiteout: the mist closes in overhead too). `k`: 0 clear .. 1 gone. */
export function mistSky(sky: THREE.Mesh, k: number, colour: THREE.Color): void {
  if (Math.abs(sky.userData.mist - k) < 0.002) return;
  sky.userData.mist = k;
  const base = sky.userData.base as number[];
  const attr = sky.geometry.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < attr.count; i++) {
    attr.setXYZ(i, base[i * 3] + (colour.r - base[i * 3]) * k, base[i * 3 + 1] + (colour.g - base[i * 3 + 1]) * k, base[i * 3 + 2] + (colour.b - base[i * 3 + 2]) * k);
  }
  attr.needsUpdate = true;
}

/**
 * Builds the static world under `root` (fog goes on `scene`). Returns a function that keeps the
 * sun's shadow box around the player.
 */
let LIGHTS: { sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; sunK: number; hemiK: number } | null = null;
/** Daylight, by where you are (Mission 3's caves): how much of the sun gets there, and of the sky. */
export function daylight(sun: number, sky: number): void {
  if (!LIGHTS) return;
  LIGHTS.sun.intensity = LIGHTS.sunK * sun;
  LIGHTS.hemi.intensity = LIGHTS.hemiK * sky;
}

export function buildWorld(root: THREE.Object3D, scene: THREE.Scene, level: Level): (focus: THREE.Vector3) => void {
  const theme = level.theme ?? DEFAULT_THEME;
  // The sky goes where you go (a long stage would run out past its edge)
  const sky = skyDome(theme);
  root.add(sky);
  scene.fog = new THREE.Fog(theme.fog, theme.fogNear ?? 45, theme.fogFar ?? 140);

  const hemi = new THREE.HemisphereLight(theme.ambient?.sky ?? '#cfe8ff', theme.ambient?.ground ?? '#3a3550', theme.ambient?.intensity ?? 1.1);
  hemi.layers.enableAll();
  root.add(hemi);

  const sun = new THREE.DirectionalLight(theme.sun?.colour ?? '#fff4dc', theme.sun?.intensity ?? 2.2);
  const SUN_OFFSET = theme.sun ? new THREE.Vector3(...theme.sun.from) : new THREE.Vector3(18, 30, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 100;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.layers.enableAll();
  root.add(sun, sun.target);
  LIGHTS = { sun, hemi, sunK: sun.intensity, hemiK: hemi.intensity };

  const mats = materials(theme);
  // Blocks with a look of their own (Mission 3's coral, its rock, the wreck's rusted plates): one material each
  const looks = new Map<string, THREE.Material>();
  const lookMat = (b: Block): THREE.Material => {
    const own: Partial<Record<NonNullable<Block['look']>, string>> = { sand: theme.platform, rock: theme.surfaces?.wall === 'rock' ? theme.wall : '#6a6e64', rust: '#6a5a50', asphalt: '#4c4c54', paving: '#b8b0a0', marble: '#e6e2da', gravel: '#8a8078', boxcar: '#8a3a2a', girder: '#9a3a28', planks: '#8a6a48', mud: '#4a5232', bark: '#5e5648', reeds: '#7a8a4a', cobbles: '#6a6a78', carpet: '#4a5a72', fabric: '#6a7a8a', wood: '#8a5a3a', rack: '#22262e', leaves: '#3e8a3a', concrete: '#9a968e', lab: '#525a66', plate: '#5c636c', hazard: '#e0a820' };
    const colour = own[b.look!] ?? theme[b.kind];
    const key = `${b.look}|${colour}`;
    let m = looks.get(key);
    if (!m) {
      const map = naturalTexture(b.look!, colour);
      const shine = { rust: 0.7, marble: 0.25, wood: 0.4, rack: 0.5, lab: 0.55, plate: 0.45 }[b.look as string] ?? 0.85;
      m = new THREE.MeshStandardMaterial({ map, roughness: shine, metalness: b.look === 'rust' || b.look === 'rack' ? 0.25 : b.look === 'plate' || b.look === 'lab' ? 0.35 : 0 });
      // A rack's lights glow (its dark front hardly does)
      if (b.look === 'rack') Object.assign(m, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.6 });
      looks.set(key, m);
    }
    // The edge of the world cuts these too (Mission 7's town and road)
    if (level.collapse && !m.clippingPlanes?.includes(COLLAPSE_PLANE)) {
      m.clippingPlanes = [COLLAPSE_PLANE];
      m.clipShadows = true;
    }
    return m;
  };
  resetWalls();
  // What the Gravity Boots hold to: violet climbing panels (their holds are added per block, below)
  const grip = gripMaterial();
  glitchMat = new THREE.MeshStandardMaterial({
    color: '#18a080', transparent: true, opacity: 0.1, emissive: '#40ffd0', emissiveIntensity: 0.9, depthWrite: false, side: THREE.DoubleSide,
  });
  // The edge of the world cuts all of it (but not the sky)
  COLLAPSE_PLANE.constant = 1e6;
  if (level.collapse) {
    for (const m of [...Object.values(mats), grip, glitchMat]) {
      m.clippingPlanes = [COLLAPSE_PLANE];
      m.clipShadows = true;
    }
  }
  // The backface: no textures, flat shading, and every edge drawn
  if (theme.untextured) {
    for (const k of Object.keys(mats) as BlockKind[]) {
      const old = mats[k] as THREE.MeshStandardMaterial;
      old.map?.dispose();
      mats[k] = new THREE.MeshStandardMaterial({ color: theme[k], roughness: 1, flatShading: true });
    }
  }
  const edgeMat = new THREE.LineBasicMaterial({ color: theme.edges ?? '#d8dcff', transparent: true, opacity: theme.edges ? 0.95 : 0.4 });
  const clip = level.collapse ? [COLLAPSE_PLANE] : null;
  // The Depth Works (Mission 8): pale gridded screen panels the Viewport Gun takes, and glass
  const screenMat = level.blocks.some((b) => b.screen) ? new THREE.MeshStandardMaterial({ map: screenTexture(), emissive: '#ffffff', emissiveMap: screenTexture(), emissiveIntensity: 0.32, roughness: 0.7 }) : null;
  const glassMat = level.blocks.some((b) => b.glass)
    ? new THREE.MeshStandardMaterial({ color: '#a8e0ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide })
    : null;
  const glassEdge = new THREE.LineBasicMaterial({ color: '#cfefff', transparent: true, opacity: 0.55 });
  // What CLIP's sheets cut (Mission 7): its material again, cut by them too (src/render/sheets.ts draws the rest of it)
  const cutMats = new Map<string, THREE.Material>();
  const cutMat = (b: Block, own: THREE.Material): THREE.Material => {
    const plain = !b.look && b.kind === 'block' && b.max.y - b.min.y > 3, key = `${own.uuid}|${b.sheets!.join()}|${plain}`;
    let m = cutMats.get(key);
    if (!m) {
      m = own.clone();
      if (plain) Object.assign(m, { map: houseTexture(), color: new THREE.Color('#ffffff') });
      m.clippingPlanes = cutPlanes(b);
      m.clipShadows = true;
      cutMats.set(key, m);
    }
    return m;
  };
  for (const block of level.blocks) {
    if (block.unseen || block.undrawn) continue;
    const mesh = blockMesh(block, block.glass && glassMat ? glassMat : block.screen && screenMat ? screenMat : block.glitch ? glitchMat : block.grip ? grip : block.breakable ? barricadeMaterial(block, clip) : block.look ? lookMat(block) : mats[block.kind]);
    if (block.sheets) mesh.material = cutMat(block, mesh.material as THREE.Material);
    if (block.glass) {
      mesh.castShadow = false;
      mesh.renderOrder = 2;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), glassEdge));
    }
    if (block.glitch) {
      mesh.castShadow = false;
      mesh.add(hexWall(block, clip));
    } else if (block.grip) mesh.add(gripDetail(block, clip));
    else if (block.breakable) mesh.add(barricadeDetail(block, clip));
    if (theme.untextured && !block.glitch) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMat));
    mesh.userData.block = block; // CULL's effects find their blocks by this (src/render/story.ts)
    root.add(mesh);
  }

  // Water: one see-through skin over all of it, only where it meets the open (drawn after the solid world).
  // (Each volume used to be its own box: under water you looked through every face where two met, and
  // where one sat on the sea floor or against rock its face flickered against the rock's.)
  waterOpacity = theme.untextured ? 0.75 : WATER_OPACITY;
  waterMat = new THREE.MeshStandardMaterial({
    color: theme.water, transparent: true, opacity: waterOpacity, depthWrite: false, side: THREE.DoubleSide, roughness: 0.15, metalness: 0.1,
  });
  if (level.collapse) waterMat.clippingPlanes = [COLLAPSE_PLANE];
  if (level.water.length) {
    const skin = new THREE.Mesh(waterSkin(level.deep ? level.water.filter((w) => !level.deep!.columns.includes(w)) : level.water, level.blocks), waterMat);
    skin.renderOrder = 1;
    root.add(skin);
  }

  // Snap to whole metres so the shadows don't shimmer as you move.
  return (focus) => {
    // (Mission 1 goes a long way up and down: the shadows' box goes with you)
    const fx = Math.round(focus.x), fz = Math.round(focus.z), fy = level.springs ? Math.round(focus.y) : 0;
    sky.position.set(focus.x, 0, focus.z);
    sun.target.position.set(fx, fy, fz);
    sun.position.set(fx + SUN_OFFSET.x, fy + SUN_OFFSET.y, fz + SUN_OFFSET.z);
  };
}

/** Shutter doors: striped steel that rolls up into the lintel. */
export class DoorMeshes {
  private readonly meshes: THREE.Mesh[] = [];

  constructor(scene: THREE.Object3D, doors: readonly DoorSpec[]) {
    const tex = shutterTexture();
    for (const d of doors) {
      const { min, max } = d.box;
      const w = max.x - min.x, h = max.y - min.y, depth = max.z - min.z;
      const t = tex.clone();
      t.needsUpdate = true;
      t.repeat.set(Math.max(w, depth) / 2, h / 2);
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.6 });
      const geo = new THREE.BoxGeometry(w, h, depth);
      geo.translate(0, h / 2, 0); // origin on the bottom face, so scaling shrinks it upward from there
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      this.meshes.push(mesh);
    }
  }

  sync(doors: readonly { spec: DoorSpec; open: number }[]): void {
    doors.forEach((d, i) => {
      const m = this.meshes[i];
      const { min, max } = d.spec.box;
      const h = max.y - min.y;
      const left = 1 - d.open;
      m.visible = left > 0.001;
      // Shrinks toward the lintel: its bottom edge rises.
      m.scale.y = Math.max(0.001, left);
      m.position.set((min.x + max.x) / 2, max.y - h * left, (min.z + max.z) / 2);
    });
  }
}

function shutterTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9aa3ad';
  g.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y += 4) {
    g.fillStyle = '#d6dde5';
    g.fillRect(0, y, 16, 1);
    g.fillStyle = '#5a636e';
    g.fillRect(0, y + 3, 16, 1);
  }
  g.fillStyle = '#ffd23f';
  g.fillRect(7, 0, 2, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The stage's goal: a spinning gold crystal in a column of light. */
export class GoalMesh {
  private readonly root = new THREE.Group();
  private readonly crystal: THREE.Mesh;

  constructor(scene: THREE.Object3D, at: { x: number; y: number; z: number }) {
    this.crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#a06800', flatShading: true, metalness: 0.3, roughness: 0.3 }),
    );
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 12, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.y = 4.8;
    const light = new THREE.PointLight('#ffd23f', 8, 10);
    this.crystal.castShadow = true;
    this.root.add(this.crystal, beam, light);
    this.root.position.set(at.x, at.y, at.z);
    scene.add(this.root);
  }

  update(time: number): void {
    this.crystal.rotation.y = time * 1.5;
    this.crystal.position.y = Math.sin(time * 2) * 0.15;
  }
}
