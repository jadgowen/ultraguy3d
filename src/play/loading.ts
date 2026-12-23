// Going somewhere: LOADING over everything while it's built, and not off again till it runs smoothly. (Built with nothing said, it's
// a second of the old place stopped dead, then the new one coming up in jerks as each thing in it's drawn for the first time.)
import { allSeen, sendAll } from '../render/ready';
import { CHAPTERS, type Chapter, MISSIONS } from '../levels';
import { missionNumber } from '../story/order';
import { camera, input, post, renderer, scene, settings, sound } from './stage';
import { loadChapter } from './load';
import { play, setMode } from './flow';
import { flight } from './fly';

export const LOADING = {
  /** Up for this long at the least (s), so it isn't a flicker. */
  least: 0.7,
  /** It runs smoothly when this many frames in a row are quicker than this (s)... */
  steady: 5, quick: 0.034,
  /** ...or it's never going to on this machine: in you go anyway, after this many. */
  most: 90,
  /** (Or this many seconds of trying, once its shaders are made: 90 frames are half a minute on a slow one.) */
  longest: 4,
  /** The first few always count as slow (its shaders are made in them: `warming`). */
  first: 6,
  /** On this one, with its shaders made, everything in it's drawn once, hidden or not. */
  all: 4,
};

export interface Card {
  /** What it says: the place, and over that, which mission. (Neither: only the colour.) */
  name?: string;
  over?: string;
  colour?: string;
  /** What's behind it. */
  back?: string;
}
/** Where it's got to: covering what's there, building, or drawing it under there till it's steady. */
let job: { step: 'cover' | 'build' | 'settle'; make: () => void; then: () => void; at: number; frames: number; good: number; last: number; since: number } | null = null;
export const isLoading = (): boolean => job !== null;

const el = () => document.getElementById('loading')!;

/** Covers the screen, makes it, waits for it to run smoothly, and then in you go. */
export function goThrough(card: Card, make: () => void, then: () => void = play): void {
  // (Now, while there's a click behind it: a browser won't give either without one)
  sound.start();
  input.requestLock();
  const e = el(), now = performance.now();
  e.style.setProperty('--c', card.colour ?? '#ffd23f');
  e.style.background = card.back ?? '';
  e.querySelector('.over')!.textContent = card.over ?? '';
  e.querySelector('.name')!.textContent = card.name ?? '';
  e.classList.toggle('bare', !card.name);
  e.classList.add('on');
  setMode('loading');
  job = { step: 'cover', make, then, at: now, frames: 0, good: 0, last: now, since: now };
}

/** To a chapter of the story. `make`: anything to put right once it's there. */
export function goTo(id: Chapter, card: Card = {}, make?: () => void, then?: () => void): void {
  const n = missionNumber(id), home = id === 'hub' || id === 'hauler';
  goThrough({ name: home ? 'HOME' : CHAPTERS[id].level.name, over: n ? `MISSION ${n}` : '', colour: MISSIONS.find((m) => m.id === id)?.colour, ...card }, () => { loadChapter(id); make?.(); }, then);
}

/** It's not going to run smoothly here, however long you wait. */
export const hopeless = (frames: number, secs: number): boolean => frames >= LOADING.most || (frames > LOADING.first && secs > LOADING.longest);

/** Each frame, before anything else. */
export function loadingFrame(): void {
  if (!job) return;
  const now = performance.now(), took = (now - job.last) / 1000;
  job.last = now;
  job.frames++;
  if (job.step === 'cover') {
    // (Two frames: it's asked for in one, and on the screen by the next)
    if (job.frames > 2) job.step = 'build';
    return;
  }
  if (job.step === 'build') {
    job.make();
    sendAll(renderer, flight ? flight.view.scene : scene);
    Object.assign(job, { step: 'settle', frames: 0, good: 0 });
    return;
  }
  if (job.frames === LOADING.first) job.since = now;
  if (job.frames === LOADING.all) {
    const of = flight ? flight.view.scene : scene;
    camera.layers.set(0);
    allSeen(of, () => post.once(of, camera, !settings.bloom && !settings.outlines && settings.colours === 'off'));
  }
  job.good = job.frames > LOADING.first && took < LOADING.quick ? job.good + 1 : 0;
  if ((now - job.at) / 1000 < LOADING.least || (job.good < LOADING.steady && !hopeless(job.frames, (now - job.since) / 1000))) return;
  const { then } = job;
  job = null;
  then();
  el().classList.remove('on');
}
