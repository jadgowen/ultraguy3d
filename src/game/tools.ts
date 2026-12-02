// Tools: what UltraGuy takes from the bosses he beats in the story (docs/story.md), instead of the first
// game's boss weapons. Each adds a way to move or fight. Pure data.

export type ToolId = 'springBoots' | 'edgeBlade';

/** Every tool (the prototype stages play with all of them). */
export const ALL_TOOLS: readonly ToolId[] = ['springBoots', 'edgeBlade'];

export const TOOLS: Record<ToolId, { name: string; blurb: string; how: string; colour: string }> = {
  springBoots: {
    name: 'SPRING BOOTS',
    blurb: "VERTEX's springs, in your boots",
    how: 'jump again in mid-air: the double jump',
    colour: '#c8f040',
  },
  edgeBlade: {
    name: 'EDGE BLADE',
    blurb: "EDGE's sword: a sharpened edge of the world",
    how: 'swing it (right mouse / R / pad RB): three cuts in a row; hold, then let go to lunge; swing as a shot arrives to send it back',
    colour: '#ff5a6a',
  },
};
