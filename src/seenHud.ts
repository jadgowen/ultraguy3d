// How seen you are (RAY's tower): an eye under the crosshair. Shut and gone while nothing's on you; it opens as the
// light finds you, its iris filling gold, then red; full, and RAY has you.
const NS = 'http://www.w3.org/2000/svg';

export class SeenHud {
  private readonly el = document.createElement('div');
  private readonly lids: SVGPathElement;
  private readonly iris: SVGCircleElement;
  private readonly arc: SVGCircleElement;
  private open = 0;
  private shown = '';

  constructor() {
    this.el.style.cssText = 'position:fixed;left:50%;top:calc(50% + 44px);width:92px;height:60px;margin-left:-46px;pointer-events:none;z-index:4;opacity:0;filter:drop-shadow(0 1px 3px rgba(0,0,0,.7));';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '-46 -30 92 60');
    const make = <K extends 'path' | 'circle'>(k: K, a: Record<string, string>) => {
      const e = document.createElementNS(NS, k);
      for (const [n, v] of Object.entries(a)) e.setAttribute(n, v);
      svg.appendChild(e);
      return e;
    };
    this.lids = make('path', { fill: 'rgba(10,12,30,.45)', 'stroke-width': '3', 'stroke-linejoin': 'round' });
    this.iris = make('circle', { r: '0' });
    this.arc = make('circle', { r: '13', fill: 'none', 'stroke-width': '4', transform: 'rotate(-90)', 'stroke-dasharray': `0 ${Math.PI * 26}` });
    this.el.appendChild(svg);
    document.body.appendChild(this.el);
  }
  /** `seen` 0..1 (null: not here); `lit`: it's on you now. */
  set(seen: number | null, lit: boolean, dt: number): void {
    const want = seen === null ? 0 : lit ? 1 : seen > 0 ? 0.55 : 0;
    this.open += (want - this.open) * Math.min(1, dt * 12);
    const s = seen ?? 0, state = `${this.open.toFixed(2)}|${s.toFixed(2)}|${lit}`;
    if (state === this.shown) return;
    this.shown = state;
    this.el.style.opacity = this.open < 0.02 ? '0' : Math.min(1, this.open * 1.6).toFixed(2);
    const h = 26 * this.open, colour = s > 0.7 ? '#ff3a1a' : s > 0.35 ? '#ff9a3a' : '#ffd68a';
    this.lids.setAttribute('d', `M-42 0Q0 ${-h * 1.7} 42 0Q0 ${h * 1.7} -42 0Z`);
    this.lids.setAttribute('stroke', colour);
    this.iris.setAttribute('r', (Math.min(h * 0.8, 3 + s * 8)).toFixed(1));
    this.iris.setAttribute('fill', colour);
    this.arc.setAttribute('stroke', colour);
    this.arc.setAttribute('r', Math.min(13, h * 0.8).toFixed(1));
    const c = Math.PI * 2 * Math.min(13, h * 0.8);
    this.arc.setAttribute('stroke-dasharray', `${(c * s).toFixed(1)} ${c.toFixed(1)}`);
  }
}
