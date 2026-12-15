// The UltraGlider's HUD (the sortie, src/flight/): the shield bar and the boost meter bottom left, the hits
// top right (a chain of kills under them), the Ultra Blast's lamp, and along the top the way: each leg, and
// you on it. While you're flying, the HUD on foot (the gauge, the crosshair, the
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
#flighthud .chain { position: absolute; right: 28px; top: 84px; text-align: right; font-size: 20px; letter-spacing: 0.08em; color: #7dffd8; text-shadow: 0 0 8px #2aa088, 0 2px 3px #000a; opacity: 0; transition: opacity 0.25s; }
#flighthud .chain.on { opacity: 1; }
#flighthud .chain.big { color: #ffd23f; text-shadow: 0 0 10px #f28c28, 0 2px 3px #000a; }
#flighthud .chain.pop { animation: chainpop 0.18s; }
@keyframes chainpop { from { transform: scale(1.35); } to { transform: scale(1); } }
#flighthud .way { position: absolute; left: 50%; top: 18px; width: min(460px, 50vw); transform: translateX(-50%); height: 6px; background: #0008; border: 1px solid #fff8; }
#flighthud .way i { position: absolute; top: -4px; width: 2px; height: 14px; background: #fff8; }
#flighthud .way span { position: absolute; top: 10px; font-size: 9px; letter-spacing: 0.14em; opacity: 0.7; transform: translateX(-2px); white-space: nowrap; text-shadow: 0 1px 2px #000; }
#flighthud .way .fill { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(90deg, #2aa088, #5ef0c8); transform-origin: left; }
#flighthud .way .you { position: absolute; top: -5px; width: 10px; height: 14px; margin-left: -5px; background: #f28c28; clip-path: polygon(50% 0, 100% 100%, 0 100%); }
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
  private last = { shield: -1, hits: -1, chain: 0 };
  private readonly chainEl: HTMLDivElement;
  private readonly wayFill: HTMLDivElement;
  private readonly wayYou: HTMLDivElement;
  private chainFor = 0;

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.el = document.createElement('div');
    this.el.id = 'flighthud';
    this.el.innerHTML = `<div class="hurt"></div><div class="panel"><div class="label">SHIELD</div><div class="bar shield"><div></div></div><div class="label">BOOST</div><div class="bar meter"><div></div></div></div><div class="blast"><i>BLAST</i></div><div class="hits"><b>000</b><span>HITS</span></div><div class="chain"></div><div class="way"><div class="fill"></div><div class="you"></div></div>`;
    document.body.append(this.el);
    this.shieldBar = this.el.querySelector('.bar.shield')!;
    this.shield = this.shieldBar.firstElementChild as HTMLDivElement;
    this.meterBar = this.el.querySelector('.bar.meter')!;
    this.meter = this.meterBar.firstElementChild as HTMLDivElement;
    this.hits = this.el.querySelector('.hits')!;
    this.hitsN = this.hits.querySelector('b')!;
    this.blast = this.el.querySelector('.blast')!;
    this.hurtEl = this.el.querySelector('.hurt')!;
    this.chainEl = this.el.querySelector('.chain')!;
    this.wayFill = this.el.querySelector('.way .fill')!;
    this.wayYou = this.el.querySelector('.way .you')!;
  }

  /** The way's legs (name, where it starts as a fraction of the whole), marked along the top. */
  setLegs(legs: readonly { name: string; at: number }[]): void {
    const way = this.el.querySelector('.way')!;
    way.querySelectorAll('i, span').forEach((e) => e.remove());
    for (const l of legs) {
      const tick = document.createElement('i');
      tick.style.left = `${l.at * 100}%`;
      const name = document.createElement('span');
      name.style.left = `${l.at * 100}%`;
      name.textContent = l.name.replace(/^THE /, '');
      way.append(tick, name);
    }
  }

  /** How far along you are (0..1), and the chain going (0 or under three: none). `dt` fades it out. */
  progress(along: number, chain: number, dt: number): void {
    const k = Math.max(0, Math.min(1, along));
    this.wayFill.style.transform = `scaleX(${k})`;
    this.wayYou.style.left = `${k * 100}%`;
    if (chain >= 3 && chain !== this.last.chain) {
      this.chainEl.textContent = `CHAIN x${chain}`;
      this.chainEl.classList.remove('pop');
      void this.chainEl.offsetWidth;
      this.chainEl.classList.add('pop');
      this.chainEl.classList.toggle('big', chain >= 8);
      this.chainFor = 1.4;
    }
    this.last.chain = chain;
    this.chainFor = Math.max(0, this.chainFor - dt);
    this.chainEl.classList.toggle('on', this.chainFor > 0);
  }

  /** A chain's over: its bonus, shown a moment. */
  chainDone(n: number, bonus: number): void {
    this.chainEl.textContent = `CHAIN x${n}  +${bonus}`;
    this.chainEl.classList.toggle('big', n >= 8);
    this.chainFor = 1.6;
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
