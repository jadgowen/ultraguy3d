// A FLIPSIDE card, painted: its portrait (off public/cards.webp), the four numbers up in the corner, its element, its level and
// its name. Whose it is, is the colour behind it: blue's yours, red's theirs. The table (cardTable.ts) and the menus' pages
// (src/cardPages.ts) both paint them here, so a card's the same card wherever it is.
import { CARDS, CARD_IDS, type CardId, ELEMENT_LOOK, type Element, SHEET, pip } from '../game/cards';

type G = CanvasRenderingContext2D;
/** As it's painted; drawn at any size. */
export const FACE_W = 300, FACE_H = 360;
export const SIDE_COLOURS = [{ top: '#5fb4ff', low: '#143a9a', edge: '#cfe8ff' }, { top: '#ff8a78', low: '#96182e', edge: '#ffdcd2' }, { top: '#5a6078', low: '#22263a', edge: '#aab0c8' }] as const;

let sheet: HTMLImageElement | null = null, coming: Promise<void> | null = null;
/** The portraits, fetched the first time anybody asks. (If they can't be had, the cards do without.) */
export function portraitsReady(): Promise<void> {
  return (coming ??= new Promise((done) => {
    const img = new Image();
    img.onload = () => { sheet = img; done(); };
    img.onerror = () => { coming = null; done(); };
    img.src = `${import.meta.env.BASE_URL}${SHEET.file}`;
  }));
}

function rounded(g: G, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** An element's mark, `r` across the middle. */
export function mark(g: G, e: Element, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.scale(r / 50, r / 50);
  g.fillStyle = ELEMENT_LOOK[e].colour;
  g.strokeStyle = '#0a0e20';
  g.lineWidth = 9;
  g.lineJoin = g.lineCap = 'round';
  const p = new Path2D(({
    spark: 'M8 -48 L-30 8 L-4 8 L-12 48 L30 -12 L4 -12 Z',
    fire: 'M2 -50 C10 -26 34 -14 34 14 C34 36 18 48 0 48 C-18 48 -34 36 -34 14 C-34 0 -24 -8 -18 -20 C-14 -10 -8 -8 -4 -12 C2 -20 -4 -34 2 -50 Z',
    water: 'M0 -50 C14 -24 34 -4 34 16 A34 34 0 0 1 -34 16 C-34 -4 -14 -24 0 -50 Z',
    wind: 'M-44 -10 H14 C32 -10 32 -36 14 -36 C4 -36 0 -28 2 -22 L-8 -24 M-44 10 H28 C48 10 48 38 28 38 C16 38 12 30 14 22 M-34 30 H-2',
    stone: 'M-20 -40 L22 -42 L46 -4 L26 40 L-24 42 L-46 2 Z',
    ink: 'M0 -46 C14 -46 14 -28 26 -28 C44 -30 48 -8 34 0 C50 12 34 34 20 26 C16 46 -10 50 -12 28 C-30 40 -48 22 -32 6 C-50 -6 -38 -30 -20 -24 C-14 -30 -12 -46 0 -46 Z',
  } as const)[e]);
  if (e === 'wind') {
    g.lineWidth = 20;
    g.stroke(p);
    g.strokeStyle = ELEMENT_LOOK[e].colour;
    g.lineWidth = 10;
    g.stroke(p);
  } else {
    g.stroke(p);
    g.fill(p);
    g.fillStyle = '#ffffff70';
    if (e === 'stone') g.fill(new Path2D('M-20 -40 L22 -42 L4 -14 L-30 -8 Z'));
  }
  g.restore();
}

/** What's behind them: the colour of whoever's it is (0 you, 1 them, 2 nobody's yet), and the frame. */
export function paintBase(g: G, side: 0 | 1 | 2): void {
  const c = SIDE_COLOURS[side], fill = g.createLinearGradient(0, 0, 0, FACE_H);
  fill.addColorStop(0, c.top);
  fill.addColorStop(1, c.low);
  rounded(g, 0, 0, FACE_W, FACE_H, 26);
  g.fillStyle = '#0a0e20';
  g.fill();
  rounded(g, 5, 5, FACE_W - 10, FACE_H - 10, 22);
  g.fillStyle = c.edge;
  g.fill();
  rounded(g, 13, 13, FACE_W - 26, FACE_H - 26, 16);
  g.fillStyle = fill;
  g.fill();
  g.save();
  g.clip();
  // Halftone, thinning out as it goes down: it's come out of a comic, like everybody
  g.fillStyle = '#ffffff';
  for (let y = 0; y < 15; y++) for (let x = 0; x < 13; x++) {
    g.globalAlpha = 0.16;
    g.beginPath();
    g.arc(12 + x * 24 + (y % 2) * 12, 16 + y * 15, Math.max(0, 6.5 - y * 0.45), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function text(g: G, t: string, x: number, y: number, size: number, fill = '#ffffff', edge = 9): void {
  g.font = `900 ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  g.lineJoin = 'round';
  g.lineWidth = edge;
  g.strokeStyle = '#0a0e20';
  g.strokeText(t, x, y);
  g.fillStyle = fill;
  g.fillText(t, x, y);
}

/** What's on it, over that. `unknown`: a page of the album you haven't filled. */
export function paintFace(g: G, id: CardId, unknown = false): void {
  const c = CARDS[id], i = CARD_IDS.indexOf(id), s = SHEET.size;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.save();
  rounded(g, 13, 13, FACE_W - 26, FACE_H - 26, 16);
  g.clip();
  if (sheet) {
    if (unknown) g.filter = 'brightness(0) opacity(0.45)';
    g.drawImage(sheet, (i % SHEET.across) * s, Math.floor(i / SHEET.across) * s, s, s, 26, 52, 248, 248);
    g.filter = 'none';
  }
  g.restore();
  if (unknown) {
    text(g, '?', FACE_W / 2, FACE_H / 2, 130, '#ffffffb0');
    return;
  }
  // The numbers, round a diamond as they are round the card
  const [t, r, b, l] = c.sides, x = 74, y = 76, size = 60;
  const n = (v: number, dx: number, dy: number) => text(g, pip(v), x + dx, y + dy, size, v >= 10 ? '#ffe14a' : '#ffffff', 10);
  n(t, 0, -35);
  n(l, -33, 7);
  n(r, 33, 7);
  n(b, 0, 49);
  if (c.element) mark(g, c.element, FACE_W - 48, 50, 25);
  // Its name along the bottom, and its level: a notch each
  g.fillStyle = '#0a0e20d8';
  g.beginPath();
  g.roundRect(13, FACE_H - 66, FACE_W - 26, 53, [0, 0, 16, 16]);
  g.fill();
  let fs = 31;
  g.font = `900 ${fs}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  const w = g.measureText(c.name).width;
  if (w > FACE_W - 50) fs *= (FACE_W - 50) / w;
  text(g, c.name, FACE_W / 2, FACE_H - 43, fs, '#ffffff', 5);
  for (let k = 0; k < 10; k++) {
    g.fillStyle = k < c.level ? (c.level >= 7 ? '#ffd23f' : '#bcd0ff') : '#ffffff26';
    g.fillRect(FACE_W / 2 - 98 + k * 20, FACE_H - 23, 15, 5);
  }
}

/** The back of every one of them. */
export function paintBack(g: G): void {
  rounded(g, 0, 0, FACE_W, FACE_H, 26);
  g.fillStyle = '#0a0e20';
  g.fill();
  rounded(g, 5, 5, FACE_W - 10, FACE_H - 10, 22);
  g.fillStyle = '#ffd23f';
  g.fill();
  rounded(g, 13, 13, FACE_W - 26, FACE_H - 26, 16);
  g.fillStyle = '#1a2456';
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = '#2c3a80';
  g.lineWidth = 14;
  for (let k = -FACE_H; k < FACE_W; k += 42) { g.beginPath(); g.moveTo(k, FACE_H); g.lineTo(k + FACE_H, 0); g.stroke(); }
  g.translate(FACE_W / 2, FACE_H / 2);
  g.transform(1, 0, -0.14, 1, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  text(g, 'UG', 0, 4, 128, '#ffd23f', 22);
  g.restore();
}

/** A whole one, for a page. */
export function cardCanvas(id: CardId, side: 0 | 1 | 2, unknown = false, scale = 0.6): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FACE_W * scale;
  c.height = FACE_H * scale;
  c.className = 'card-face';
  const draw = () => { const g = c.getContext('2d')!; g.setTransform(scale, 0, 0, scale, 0, 0); g.clearRect(0, 0, FACE_W, FACE_H); paintBase(g, side); paintFace(g, id, unknown); };
  draw();
  if (!sheet) void portraitsReady().then(draw);
  return c;
}
