// The UltraGlider's HUD (the sortie, src/flight/): the shield bar and the boost meter bottom left, the hits
// top right, the Ultra Blast's lamp. While you're flying, the HUD on foot (the gauge, the crosshair, the
// abilities, bolts) is hidden: body.flying.
const CSS = `
body.flying #gauge, body.flying #crosshair, body.flying #abilities, body.flying #bolts, body.flying #use, body.flying #wheel, body.flying #score { display: none !important; }
#flighthud { position: fixed; inset: 0; pointer-events: none; display: none; font-family: inherit; color: #fff; z-index: 5; }
body.flying #flighthud { display: block; }
body.on-title #flighthud { display: none; }
#flighthud .panel { position: absolute; left: 24px; bottom: 24px; width: min(320px, 40vw); }
#flighthud .label { font-size: 11px; letter-spacing: 0.18em; opacity: 0.8; margin: 6px 0 3px; text-shadow: 0 1px 2px #000a; }
#flighthud .bar { height: 14px; border: 2px solid #fff; background: #0008; position: relative; transform: skewX(-18deg); }
#flighthud .bar > div { position: absolute; inset: 0; transform-origin: left; background: linear-gradient(90deg, #2aa088, #5ef0c8); transition: transform 0.12s; }
#flighthud .bar.low > div { background: linear-gradient(90deg, #c02040, #ff6a6a); }
#flighthud .bar.meter { height: 8px; width: 70%; }
#flighthud .bar.meter > div { background: linear-gradient(90deg, #f28c28, #ffc070); transition: none; }
#flighthud .bar.meter.spent > div { background: #6a6a7a; }
#flighthud .hits { position: absolute; right: 28px; top: 22px; text-align: right; text-shadow: 0 2px 3px #000a; }
#flighthud .hits b { display: block; font-size: 34px; letter-spacing: 0.05em; }
#flighthud .hits span { font-size: 11px; letter-spacing: 0.2em; opacity: 0.85; }
#flighthud .hits.ace b { color: #ffd23f; }
#flighthud .blast { position: absolute; left: calc(min(320px, 40vw) + 44px); bottom: 26px; width: 34px; height: 34px; border: 2px solid #ffb040; transform: rotate(45deg); opacity: 0.35; }
#flighthud .blast.ready { opacity: 1; background: #ffb04044; box-shadow: 0 0 10px #ffb040; }
#flighthud .blast i { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%) rotate(-45deg); font-size: 9px; font-style: normal; letter-spacing: 0.1em; color: #ffb040; }
#flighthud .hurt { position: absolute; inset: 0; box-shadow: inset 0 0 80px #ff2a2a; opacity: 0; transition: opacity 0.3s; }
#flighthud .hurt.on { opacity: 1; transition: none; }
`;

export class FlightHud {
  private readonly el: HTMLDivElement;
  private readonly shield: HTMLDivElement;
  private readonly shieldBar: HTMLDivElement;
  private readonly meter: HTMLDivElement;
  private readonly meterBar: HTMLDivElement;
  private readonly hits: HTMLDivElement;
  private readonly hitsN: HTMLElement;
  private readonly blast: HTMLDivElement;
  private readonly hurtEl: HTMLDivElement;
  private last = { shield: -1, hits: -1 };

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.el = document.createElement('div');
    this.el.id = 'flighthud';
    this.el.innerHTML = `<div class="hurt"></div><div class="panel"><div class="label">SHIELD</div><div class="bar shield"><div></div></div><div class="label">BOOST</div><div class="bar meter"><div></div></div></div><div class="blast"><i>BLAST</i></div><div class="hits"><b>000</b><span>HITS</span></div>`;
    document.body.append(this.el);
    this.shieldBar = this.el.querySelector('.bar.shield')!;
    this.shield = this.shieldBar.firstElementChild as HTMLDivElement;
    this.meterBar = this.el.querySelector('.bar.meter')!;
    this.meter = this.meterBar.firstElementChild as HTMLDivElement;
    this.hits = this.el.querySelector('.hits')!;
    this.hitsN = this.hits.querySelector('b')!;
    this.blast = this.el.querySelector('.blast')!;
    this.hurtEl = this.el.querySelector('.hurt')!;
  }

  show(on: boolean): void {
    document.body.classList.toggle('flying', on);
  }

  set(v: { shield: number; max: number; meter: number; spent: boolean; hits: number; ace: boolean; blastReady: boolean }): void {
    if (v.shield !== this.last.shield) {
      this.shield.style.transform = `scaleX(${Math.max(0, v.shield / v.max)})`;
      this.shieldBar.classList.toggle('low', v.shield <= v.max / 4);
      this.last.shield = v.shield;
    }
    this.meter.style.transform = `scaleX(${v.meter})`;
    this.meterBar.classList.toggle('spent', v.spent);
    if (v.hits !== this.last.hits) {
      this.hitsN.textContent = String(v.hits).padStart(3, '0');
      this.last.hits = v.hits;
    }
    this.hits.classList.toggle('ace', v.ace);
    this.blast.classList.toggle('ready', v.blastReady);
  }

  hurt(): void {
    this.hurtEl.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => this.hurtEl.classList.remove('on')));
  }
}
