// PHOTO MODE, off the pause menu: everything stops where it is, and you fly the camera round it. Closer, wider, tipped over,
// him in it or not, a few ways to print it; and the picture saved, with nothing over it. (Not in the glider: it has a view of
// its own. Not on the page, before it unfolds: there's no round it to fly.)
import * as THREE from 'three';
import { keysFor } from '../keys';
import { type Fly, LOOKS, flown, startFly } from '../game/photo';
import { arm, camera, drawFrame, hero, input, partNow, renderer, scene, setRows, settings, sound } from './stage';
import { followSun, scenery, sim, underwater } from './load';
import { mode, setMode } from './flow';
import { inWater } from '../game/player';

let fly: Fly | null = null;
let panel: HTMLElement | null = null;
let look = 0;
/** What it was before: put back on the way out. */
let was: { fov: number; near: number; pos: THREE.Vector3; turn: THREE.Quaternion; third: boolean } | null = null;
let save = false;
/** From inside his head: this many frames first, drawn from behind him, so he's there to photograph. */
let wait = 0;

export const photoOn = (): boolean => mode === 'photo';

export function openPhoto(): void {
  was = { fov: camera.fov, near: camera.near, pos: camera.position.clone(), turn: camera.quaternion.clone(), third: settings.thirdPerson };
  wait = settings.thirdPerson ? 1 : 3;
  settings.thirdPerson = true;
  look = 0;
  setMode('photo');
  document.body.classList.add('photo');
  sound.play('select', { volume: 0.4, rate: 1.3 });
}
export function closePhoto(): void {
  if (!was) return;
  camera.fov = was.fov;
  camera.near = was.near;
  camera.position.copy(was.pos);
  camera.quaternion.copy(was.turn);
  camera.updateProjectionMatrix();
  settings.thirdPerson = was.third; // (the next frame puts the rest back)
  fly = was = null;
  renderer.domElement.style.filter = '';
  document.body.classList.remove('photo', 'photo-flash');
  if (document.pointerLockElement) document.exitPointerLock();
  setMode('paused');
}

/** What each button does, on the keys and on a pad: also what's written along the bottom. */
function show(): void {
  if (!panel) {
    panel = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'photo' }));
    // (On a phone what's along the bottom is buttons: each as good as its key, for as long as it's held)
    panel.addEventListener('pointerdown', (e) => {
      const code = (e.target as HTMLElement).dataset.code;
      if (!code) return;
      e.preventDefault();
      thumb = code;
      down.add(code);
      press(code);
    });
  }
  if (!input.padActive && document.body.classList.contains('phone')) {
    const go = (['forward', 'back', 'left', 'right'] as const).map((a, i) => [settings.keys[a][0], '▲▼◂▸'[i]]);
    const all = [...go, ['KeyE', 'UP'], ['KeyQ', 'DOWN'], ['Equal', '+'], ['Minus', '−'], ['KeyZ', 'TIP'], ['KeyH', 'HIM: ' + (hero.shown ? 'IN' : 'OUT')], ['KeyF', LOOKS[look].name], ['Enter', 'TAKE IT'], ['Escape', 'BACK']];
    panel.innerHTML = `<b>PHOTO MODE · DRAG TO LOOK</b><div>${all.map(([c, t]) => `<button data-code="${c}">${t}</button>`).join('')}</div>`;
    return;
  }
  const k = (t: string) => `<kbd>${t}</kbd>`, pad = input.padActive;
  const rows: [string, string][] = pad
    ? [['STICKS', 'FLY'], ['LB RB', 'DOWN · UP'], ['LT RT', 'ZOOM'], ['D-PAD ◂ ▸', 'TIP'], ['X', 'HIM: ' + (hero.shown ? 'IN' : 'OUT')], ['Y', LOOKS[look].name], ['A', 'TAKE IT'], ['B', 'BACK']]
    : [[(['forward', 'left', 'back', 'right'] as const).map((a) => keysFor(settings.keys, a).split(' / ')[0]).join(' '), 'FLY'], ['DRAG', 'LOOK'], ['Q E', 'DOWN · UP'], ['WHEEL', 'ZOOM'], ['Z X', 'TIP'], ['H', 'HIM: ' + (hero.shown ? 'IN' : 'OUT')], ['F', LOOKS[look].name], ['ENTER', 'TAKE IT'], ['ESC', 'BACK']];
  panel.innerHTML = `<b>PHOTO MODE</b><div>${rows.map(([a, b]) => `<span>${k(a)}${b}</span>`).join('')}</div>`;
}

const down = new Set<string>();
let thumb = '';
let drag = false, dx = 0, dy = 0, wheel = 0;
addEventListener('keydown', (e) => {
  if (!photoOn()) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.repeat) press(e.code);
  down.add(e.code);
}, true);
addEventListener('keyup', (e) => { down.delete(e.code); }, true);
addEventListener('blur', () => down.clear());
renderer.domElement.addEventListener('pointerdown', () => { drag = photoOn(); });
for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, () => { drag = false; down.delete(thumb); thumb = ''; });
addEventListener('pointermove', (e) => { if (drag && photoOn()) { dx += e.movementX; dy += e.movementY; } });
addEventListener('wheel', (e) => { if (photoOn()) wheel += Math.sign(e.deltaY); }, { passive: true });

function press(code: string): void {
  if (code === 'Escape' || code === 'KeyP') closePhoto();
  else if (!fly) return;
  else if (code === 'Enter') save = true;
  else if (code === 'KeyH') { hero.shown = !hero.shown; show(); }
  else if (code === 'KeyF') { look = (look + 1) % LOOKS.length; renderer.domElement.style.filter = LOOKS[look].css; show(); }
  else return;
  if (code !== 'Enter') sound.play('select', { volume: 0.3, rate: 1.4 });
}

const held = (action: 'forward' | 'back' | 'left' | 'right'): boolean => settings.keys[action].some((c) => down.has(c));

/** Each frame. False: not yet (the game draws this one itself). */
export function photoFrame(dt: number): boolean {
  if (wait > 0) {
    wait--;
    return false;
  }
  if (!fly) {
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    fly = startFly(camera.position, e.y, e.x, camera.fov);
    arm.shown = false;
    show();
  }
  const had = input.padActive;
  input.read(dt);
  const p = input.padFrame, tap = p?.pressed;
  if (input.padActive !== had) show();
  if (tap?.has('B') || tap?.has('START')) {
    closePhoto();
    return false;
  }
  if (tap?.has('A')) press('Enter');
  if (tap?.has('X')) press('KeyH');
  if (tap?.has('Y')) press('KeyF');
  const on = (c: string) => (down.has(c) ? 1 : 0), ph = (b: string) => (p?.held.has(b as never) ? 1 : 0);
  flown(fly, {
    x: (p?.moveX ?? 0) + (held('right') ? 1 : 0) - (held('left') ? 1 : 0), z: (p?.moveZ ?? 0) + (held('forward') ? 1 : 0) - (held('back') ? 1 : 0),
    y: on('KeyE') - on('KeyQ') + ph('RB') - ph('LB'),
    turn: -dx * 0.004 - (p?.lookX ?? 0), tilt: -dy * 0.004 - (p?.lookY ?? 0),
    zoom: wheel * 0.9 + (ph('LT') - ph('RT') + on('Minus') - on('Equal')) * dt * 14, tip: on('KeyZ') - on('KeyX') + ph('LEFT') - ph('RIGHT'),
    quick: down.has('ShiftLeft') || down.has('ShiftRight'),
  }, dt, sim.solids);
  dx = dy = wheel = 0;
  camera.fov = fly.fov;
  camera.updateProjectionMatrix();
  camera.position.set(fly.pos.x, fly.pos.y, fly.pos.z);
  camera.quaternion.setFromEuler(new THREE.Euler(fly.pitch, fly.yaw, fly.roll, 'YXZ'));
  scenery?.update(sim.time, camera.position);
  followSun(camera.position);
  underwater(inWater(camera.position.x, camera.position.y, camera.position.z, sim.water), 0);
  // (as fine as the screen goes, whatever AUTO RESOLUTION's come down to)
  const part = partNow;
  if (save) setRows(0, 1);
  drawFrame(() => { renderer.clear(); camera.layers.set(0); renderer.render(scene, camera); });
  if (save) {
    save = false;
    take();
    setRows(0, part);
  }
  return true;
}

/** The picture, as it's on the screen but with nothing over it, saved. (Straight after it's drawn: a frame later and it's gone.) */
function take(): void {
  const from = renderer.domElement, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = from.width;
  c.height = from.height;
  g.filter = LOOKS[look].css || 'none';
  g.drawImage(from, 0, 0);
  c.toBlob((b) => {
    if (!b) return;
    const a = document.createElement('a'), url = URL.createObjectURL(b);
    a.href = url;
    a.download = `ultraguy3d-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');
  sound.play('zap', { volume: 0.25, rate: 2.2 });
  document.body.classList.remove('photo-flash');
  void document.body.offsetWidth;
  document.body.classList.add('photo-flash');
}
