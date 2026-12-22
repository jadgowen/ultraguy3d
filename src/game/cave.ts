// Caves, cut out of solid rock. A level says where the hollows are (boxes, overlapping as they like) and what's left
// standing in them (columns); this works out the rock round them, as few boxes as it can, with nothing left open:
// wherever two hollows meet is open, everywhere else is wall. The same for the water in them.
// (What the rock looks like is src/render/cavern.ts's business: it's these hollows, roughened.)
import type { Box } from './collision';

export const bx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) }, max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});

const inside = (b: Box, x: number, y: number, z: number) => x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z;
const cuts = (vals: number[]) => [...new Set(vals)].sort((a, b) => a - b);

/** Every cell of the grid the boxes' own edges make for which `want` is true (asked at its middle), merged into boxes. */
export function fillBoxes(edges: readonly Box[], want: (x: number, y: number, z: number, i: number, j: number, k: number) => boolean): Box[] {
  const xs = cuts(edges.flatMap((b) => [b.min.x, b.max.x])), ys = cuts(edges.flatMap((b) => [b.min.y, b.max.y])), zs = cuts(edges.flatMap((b) => [b.min.z, b.max.z]));
  const nx = xs.length - 1, ny = ys.length - 1, nz = zs.length - 1;
  const on = new Uint8Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => (i * ny + j) * nz + k;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) if (want((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2, (zs[k] + zs[k + 1]) / 2, i, j, k)) on[at(i, j, k)] = 1;
  const out: Box[] = [];
  const all = (i0: number, i1: number, j0: number, j1: number, k0: number, k1: number) => {
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) if (!on[at(i, j, k)]) return false;
    return true;
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    if (!on[at(i, j, k)]) continue;
    let i1 = i + 1, j1 = j + 1, k1 = k + 1;
    while (k1 < nz && on[at(i, j, k1)]) k1++;
    while (i1 < nx && all(i1, i1 + 1, j, j1, k, k1)) i1++;
    while (j1 < ny && all(i, i1, j1, j1 + 1, k, k1)) j1++;
    for (let a = i; a < i1; a++) for (let b = j; b < j1; b++) on.fill(0, at(a, b, k), at(a, b, k1));
    out.push({ min: { x: xs[i], y: ys[j], z: zs[k] }, max: { x: xs[i1], y: ys[j1], z: zs[k1] } });
  }
  return out;
}

/** How thick the rock round a hollow is. */
const THICK = 3;

/** The rock round `hollows`, `thick` deep. Nothing's put in `voids` (what the level builds some other way). */
export function carve(hollows: readonly Box[], voids: readonly Box[] = [], thick = THICK): Box[] {
  const grown = hollows.map((h) => bx(h.min.x - thick, h.max.x + thick, h.min.y - thick, h.max.y + thick, h.min.z - thick, h.max.z + thick));
  return fillBoxes([...hollows, ...grown, ...voids], (x, y, z) => grown.some((g) => inside(g, x, y, z)) && !hollows.some((h) => inside(h, x, y, z)) && !voids.some((v) => inside(v, x, y, z)));
}

/** The water in `hollows` up to `top`, but for the `dry` parts of them (and with these `columns` of it standing in those). */
export function fillWater(hollows: readonly Box[], top: number, dry: readonly Box[], columns: readonly Box[] = []): Box[] {
  const lid = bx(0, 1, top, top + 1, 0, 1);
  return [...fillBoxes([...hollows, ...dry, lid], (x, y, z) => y < top && hollows.some((h) => inside(h, x, y, z)) && !dry.some((d) => inside(d, x, y, z))), ...columns];
}
