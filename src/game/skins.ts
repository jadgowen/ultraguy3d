// Suits: cosmetic skins for UltraGuy, bought with bolts at Rivet's bench and worn from there (docs/story.md,
// "Home base"). Each is the suit's two colours (its armour, and its trim: helmet, boots, the rest), and
// maybe a pattern over the armour in a third colour, a shine (metal) or a glow in the trim. Only the look:
// they don't change anything. The suit shows while the Ultra Gun's in hand; another weapon still paints him
// its own colours, the classic way. Pure data; drawn by src/render/skins.ts.

export type SkinId =
  | 'classic'
  | 'midnight'
  | 'arctic'
  | 'rose'
  | 'hazard'
  | 'camo'
  | 'crimson'
  | 'bubblegum'
  | 'missing'
  | 'wireframe'
  | 'chrome'
  | 'gold'
  | 'inked'
  | 'paper'
  | 'dealt';

export type PatternKind = 'stripes' | 'checks' | 'camo' | 'dots' | 'bands' | 'grid';

export interface SkinDef {
  name: string;
  /** What it is, in a line (Rivet's words). */
  blurb: string;
  price: number;
  /** The armour, and the trim. */
  main: string;
  light: string;
  /** Over the armour, in `colour`. */
  pattern?: { kind: PatternKind; colour: string };
  /** A metal finish (0..1: how mirror-like). */
  metal?: number;
  /** The trim glows (true: 0.9; bright colours want far less, or there's only the glow to see). */
  glow?: boolean | number;
  /** Not for sale: how you get it. */
  earn?: string;
}

export const SKINS: Record<SkinId, SkinDef> = {
  classic: { name: 'CLASSIC', blurb: 'Orange and gold, the way he came off the page.', price: 0, main: '#f28c28', light: '#ffc070' },
  midnight: { name: 'MIDNIGHT', blurb: 'Black, with the lights left on. For the back of everything.', price: 30, main: '#1c1c24', light: '#5ef0c8', glow: 0.5 },
  arctic: { name: 'ARCTIC', blurb: 'White and ice blue. Shows every scuff.', price: 30, main: '#e8f0f8', light: '#7fd0ff' },
  rose: { name: 'ROSE GOLD', blurb: "Pink with a gold trim. Rivet says it's 'a statement'.", price: 35, main: '#e89aa8', light: '#f0c878', metal: 0.5 },
  hazard: { name: 'HAZARD', blurb: 'Yellow and black stripes, like the Hauler\'s ramp. Stand back.', price: 40, main: '#f2c230', light: '#2a2a2e', pattern: { kind: 'stripes', colour: '#1e1e22' } },
  camo: { name: 'CAMO', blurb: 'Three greens and a brown. Nobody in a 3D world has ever been fooled by it.', price: 45, main: '#5a7a3a', light: '#3a4a2a', pattern: { kind: 'camo', colour: '#2e3e22' } },
  crimson: { name: 'CRIMSON', blurb: 'Red with black bands, built for speed.', price: 40, main: '#c8283a', light: '#ffd8d0', pattern: { kind: 'bands', colour: '#1a1014' } },
  bubblegum: { name: 'BUBBLEGUM', blurb: 'Pink, white dots. Pip picked this one.', price: 35, main: '#ff8ac8', light: '#ffffff', pattern: { kind: 'dots', colour: '#ffffff' } },
  missing: { name: 'MISSING TEXTURE', blurb: 'Magenta and black checks: what the backface wears when nothing loaded.', price: 50, main: '#ff00dc', light: '#101010', pattern: { kind: 'checks', colour: '#101010' } },
  wireframe: { name: 'WIREFRAME', blurb: 'Just his edges, in green, glowing. Before anyone painted him.', price: 60, main: '#0c140e', light: '#40ff80', pattern: { kind: 'grid', colour: '#40ff80' }, glow: 0.5 },
  chrome: { name: 'CHROME', blurb: 'Polished till you can see yourself in it. So can everything else.', price: 55, main: '#d8dce4', light: '#8890a0', metal: 1 },
  gold: { name: 'SOLID GOLD', blurb: "Every bolt you've got, melted down and poured on. Worth it.", price: 120, main: '#f0b830', light: '#fff0a0', metal: 1, glow: 0.16 },
  inked: { name: 'INKED', blurb: 'Drawn over in black ink, by CULL. It went right up to the edges.', price: 0, main: '#14141a', light: '#ff4a4a', pattern: { kind: 'grid', colour: '#3a3a48' }, glow: true, earn: 'beat every boss EX, in the Sketchbook' },
  paper: { name: 'PAPER', blurb: 'Folded, creased, and still going. Do not get it wet.', price: 0, main: '#f4ecd8', light: '#5a7ab8', pattern: { kind: 'bands', colour: '#a8bcdc' }, earn: 'get to round 12 of SURVIVAL, in the Sketchbook' },
  dealt: { name: 'DEALT', blurb: 'Off the back of a card. Every one of them, in fact.', price: 0, main: '#1f2f7a', light: '#ffd23f', pattern: { kind: 'checks', colour: '#2c44a8' }, glow: 0.14, earn: 'fill the album at FLIPSIDE, Dot’s card table' },
};

export const SKIN_ORDER = Object.keys(SKINS) as SkinId[];

/** What's on the bench for a suit: already yours (wearing it, or not), too dear, or yes. */
export function skinState(id: SkinId, bolts: number, owned: readonly SkinId[], wearing: SkinId): 'wearing' | 'owned' | 'locked' | 'short' | 'ok' {
  if (id === wearing) return 'wearing';
  if (id === 'classic' || owned.includes(id)) return 'owned';
  if (SKINS[id].earn) return 'locked';
  return bolts < SKINS[id].price ? 'short' : 'ok';
}
