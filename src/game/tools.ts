// Tools: what UltraGuy takes from the bosses he beats in the story (docs/story.md), instead of the first
// game's boss weapons. Each adds a way to move or fight. Pure data.

export type ToolId = 'springBoots' | 'edgeBlade' | 'aegisShell' | 'rayLine' | 'gravityBoots' | 'clipDash';

/** Every tool (a sim plays with all of them unless it's told which). */
export const ALL_TOOLS: readonly ToolId[] = ['springBoots', 'edgeBlade', 'aegisShell', 'rayLine', 'gravityBoots', 'clipDash'];

/** The tools that show on him (src/render/kit.ts): the Vertex Boots light his boots up as he double jumps, and the
 *  Clip Dash shows in its afterimages, but neither wears anything. */
export const WORN_TOOLS: readonly ToolId[] = ['edgeBlade', 'aegisShell', 'rayLine', 'gravityBoots'];

/** The ones he takes in the middle of the fight, and uses from then on: Rivet only sees to them, back home. */
export const HELD_TOOLS: readonly ToolId[] = ['gravityBoots', 'clipDash'];

export const TOOLS: Record<ToolId, { name: string; blurb: string; how: string; colour: string }> = {
  springBoots: {
    name: 'VERTEX BOOTS',
    blurb: "VERTEX's one point, under your heels wherever you are",
    how: 'jump again in mid-air: the double jump',
    colour: '#c8f040',
  },
  edgeBlade: {
    name: 'EDGE BLADE',
    blurb: "EDGE's sword: a sharpened edge of the world",
    how: 'swing it (R, a mouse side button or pad RB): three cuts in a row; hold, then let go to lunge; swing as a shot arrives to send it back; swing mid-slide or mid-dash for a sword dash, which sends back shots from every side',
    colour: '#ff5a6a',
  },
  aegisShell: {
    name: 'AEGIS SHELL',
    blurb: "FACE's panels, worn as armour",
    how: 'a shield bar over your health: it takes hits first, and refills after a few seconds without one',
    colour: '#5fe0ff',
  },
  rayLine: {
    name: 'RAY LINE',
    blurb: "RAY's beam, on a reel",
    how: 'G, middle mouse or pad LB at a glowing anchor (up to 24 m off): it pulls you there, or in the rail yard, swings you. At a small machine: it pulls it to you',
    colour: '#ffcf3a',
  },
  gravityBoots: {
    name: 'GRAVITY BOOTS',
    blurb: "NORMAL's pull: which way is up is up to you",
    how: 'walk into a wall marked with violet stripes to climb it; jump up to a striped ceiling and hold jump to hang from it',
    colour: '#b080ff',
  },
  clipDash: {
    name: 'CLIP DASH',
    blurb: "CLIP's flicker, in a jump",
    how: 'press slide in mid-air: a quick dash where you face. For that blink, shots go through you, and so do glitch walls',
    colour: '#40ffd0',
  },
};
