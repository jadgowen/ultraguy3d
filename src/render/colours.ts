// COLOUR HELP (OPTIONS): the whole picture, the game's and the HUD's, with its colours moved so what's told apart by
// colour still can be. For each kind of colour blindness: work out what that eye would lose, and put that back in as
// colours (and brightness) it does see. One 3x3 matrix, on linear light: the picture's in src/render/post.ts, the
// HUD's is an SVG filter.
export type ColourHelp = 'off' | 'red' | 'green' | 'blue';
export const COLOUR_HELP: readonly ColourHelp[] = ['off', 'red', 'green', 'blue'];
export const COLOUR_NAMES: Record<ColourHelp, string> = { off: 'OFF', red: 'RED', green: 'GREEN', blue: 'BLUE' };

/** Rows of a 3x3. */
export type M3 = readonly number[];
/** What each sees of a colour (Machado, Oliveira and Fernandes 2009, all the way). */
export const SEEN: Record<Exclude<ColourHelp, 'off'>, M3> = {
  red: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  green: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  blue: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
/** Where what's lost goes: red and green's into blue and brightness; blue's into red and green. */
const INTO: Record<Exclude<ColourHelp, 'off'>, M3> = {
  red: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1],
  green: [1, 0.7, 0, 0, 0, 0, 0, 0.7, 1],
  blue: [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0],
};
const mul = (a: M3, b: M3): number[] => a.map((_, i) => { const r = Math.floor(i / 3) * 3, c = i % 3; return a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]; });
const ONE: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export const apply = (m: M3, [r, g, b]: readonly number[]): [number, number, number] => [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b];

/** The matrix for it: the colour, plus what's lost, moved. (Greys lose nothing, so they stay grey.) */
export function colourMatrix(help: ColourHelp): M3 {
  if (help === 'off') return ONE;
  const lost = ONE.map((v, i) => v - SEEN[help][i]);
  return mul(INTO[help], lost).map((v, i) => v + ONE[i]);
}

/** The HUD's: a filter in the page, and the class that puts it on. */
export function helpHud(help: ColourHelp): void {
  let svg = document.getElementById('colour-help');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as unknown as HTMLElement;
    svg.id = 'colour-help';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    document.body.append(svg);
  }
  const m = colourMatrix(help), row = (i: number) => `${m[i].toFixed(4)} ${m[i + 1].toFixed(4)} ${m[i + 2].toFixed(4)} 0 0`;
  svg.innerHTML = `<filter id="colour-help-f" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${row(0)} ${row(3)} ${row(6)} 0 0 0 1 0"/></filter>`;
  document.body.classList.toggle('colour-help', help !== 'off');
}
