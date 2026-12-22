// The level, drawn as it is this frame: shots, machines, bosses, and everything it's built of that moves.
import { guardsLeft } from '../game/sim/works';
import { WORKS } from '../levels/depthworks';
import * as THREE from 'three';
import { NORMAL } from '../game/normal';
import { handleLive } from '../game/clip';
import { depthAct } from '../game/depth';
import { bossCentre } from '../game/boss';
import { COLLAPSE_PLANE, glitchFlicker } from '../render/world';
import { domePower } from '../game/face';
import {
  arcs, arrowMeshes, bombMeshes, bubbleMeshes, camera, droppedBombs, enemyShotMeshes, glitchMeshes, hero, mistMeshes, orbMeshes, particles,
  ricochets, ringMeshes, rocketMeshes, scene, settings, shardMeshes, shotMeshes, voidMeshes,
} from './stage';
import {
  anchorMeshes, blastMarks, bout, chamber, champMeshes, chapter, clipMesh, coreMeshes, cosmosMeshes, cubeMeshes, cullMesh, cutCity, depthMesh,
  dome, doorMeshes, driftMeshes, edgeFront, edgeMesh, enemyMeshes, exMeshes, faceMesh, floorUnder, fogMesh, gridCuts, heavyFx, illusionMeshes, island,
  lighthouse, marsh, meshBossMesh, miniField, nightLine, normalMesh, penroseMesh, pickupMeshes, pipBuddy, plunge, proportion, railMeshes,
  rayMesh, roomMeshes, scaleMesh, setShoveRing, shaking, sheetMeshes, shoveRing, sim, sketchbook, sliceMeshes, sortHall, splineMesh, springTown, square,
  storyMeshes, strikeMeshes, tideMesh, tower, undersea, vantageMeshes, vertexMesh, viewportMeshes, voltMesh, wallFx, wasUnder, webMesh,
  weightMeshes, works,
} from './load';
import { playing } from './flow';
import { gunMuzzle } from './bench';
import { watchOver, watchRoad } from './cues/tricks';
import { syncWhiteout } from './cues/cull';
import { blend, stepView } from './steps';

/** All of the level's things, put where the sim has them. (`between`: he's drawn part way through a step.) */
export function drawn(dt: number, inStage: boolean, between: boolean): void {
  shotMeshes.sync(sim.shots, sim.time);
  ricochets.update(playing ? dt : 0);
  enemyShotMeshes.sync(sim.enemyShots.filter((s) => !s.look || s.look === 'pellet'), (s) => (s as { size?: number }).size ?? 1);
  nightLine?.sync(sim.time, sim.hazardWoke, railMeshes ?? undefined);
  blastMarks?.sync(sim.enemyShots, sim.time);
  orbMeshes.sync(sim.enemyShots.filter((s) => s.look === 'orb'));
  bubbleMeshes.sync(sim.enemyShots.filter((s) => s.look === 'bubble'));
  shardMeshes.sync(sim.enemyShots.filter((s) => s.look === 'shard'));
  rocketMeshes.sync(sim.rockets);
  for (const r of sim.rockets) if (Math.random() < 0.5) particles.burst(r.pos, ['#a8a0a0', '#ff9a30'], 1, 0.6, 0.12, 0.45, -1);
  mistMeshes.sync(sim.enemyShots.filter((s) => s.look === 'mist'));
  arrowMeshes.sync(sim.enemyShots.filter((s) => s.look === 'arrow'));
  glitchMeshes.sync(sim.enemyShots.filter((s) => s.look === 'glitch'));
  voidMeshes.sync(sim.enemyShots.filter((s) => s.look === 'void'));
  droppedBombs.sync(sim.enemyShots.filter((s) => s.look === 'bomb'), sim.time, floorUnder);
  clipMesh.sync(sim.boss, sim.time, camera.position);
  island?.sync(sim.time, dt);
  setShoveRing(Math.max(0, shoveRing - dt * 0.7));
  sheetMeshes?.sync(sim.sheetsNow(), sim.time, dt, camera.position, (q) => {
    const c = sim.boss?.clip, i = c ? c.sheets.indexOf(q) : -1;
    return i < 0 || handleLive(sim.boss!, i as 0 | 1);
  });
  meshBossMesh.sync(sim.boss, sim.time, playing ? dt : 0);
  webMesh?.sync(sim, playing ? dt : 0);
  cullMesh.sync(sim.boss, sim.time, sim.player.pos);
  syncWhiteout(dt);
  viewportMeshes?.sync(sim.viewports, sim.time, playing ? dt : 0);
  cubeMeshes?.sync(sim.cubes, sim.plateDown, sim.time, playing ? dt : 0, sim.heldCube ? gunMuzzle() : null);
  depthMesh.sync(sim.boss, sim.time, playing ? dt : 0);
  {
    // Pip, with you for the last mission: keeping an eye on CULL, wherever it's got to
    const b = sim.boss;
    const c = b?.cull && b.fade > 0.3 && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'pictures' && b.mode !== 'flash' && b.mode !== 'dying' && b.mode !== 'dead' ? bossCentre(b) : null;
    pipBuddy.sync(chapter === 'mission9' && inStage && sim.dying === 0, sim.player.pos, sim.player.yaw, c, sim.time, playing ? dt : 0);
  }
  cosmosMeshes?.sync(sim, camera.position, playing ? dt : 0);
  edgeFront.sync(sim.collapse, sim.time, sim.player.pos);
  COLLAPSE_PLANE.constant = sim.collapse?.on ? sim.collapse.z : 1e6;
  glitchFlicker(sim.time);
  for (const [g, until] of shaking) storyMeshes.jiggle(g, sim.time < until ? 0.18 : 0);
  {
    const hall = sim.boss?.normal ? sim.rooms.find((r) => r.spec.id === sim.boss!.normal!.room.id) : undefined;
    normalMesh.sync(sim.boss, sim.time, hall, hall ? sim.turnProgress(hall) : 0);
  }
  scaleMesh.sync(sim.boss, sim.time, playing ? dt : 0, sim.enemyShots);
  if (proportion) {
    proportion.sync(sim.stretches, sim.express, sim.hammers, sim.player.pos, sim.small, sim.time, playing ? dt : 0);
    proportion.rings(sim.hammerRings, sim.time);
  }
  watchOver(playing ? dt : 0);
  if (sim.boss?.penrose) {
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    penroseMesh.sync(sim.boss, sim.time, playing ? dt : 0, sim.player.pos, { eye: camera.position, look, right: new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion) });
  } else penroseMesh.sync(null, sim.time, 0, null);
  vantageMeshes?.sync(sim.vantageT, sim.time, sim.gazeOn, playing ? dt : 0, sim.tiled);
  illusionMeshes?.sync(sim, playing ? dt : 0);
  watchRoad(playing ? dt : 0);
  const coil = sim.boss?.spline;
  if (coil && between && Math.hypot(coil.head.x - stepView.head.x, coil.head.z - stepView.head.z) < 1.5 && Math.abs(coil.ps - stepView.ps) < 1.5) {
    const { ps, head } = coil, k = blend.at, from = stepView.head;
    coil.ps = stepView.ps + (ps - stepView.ps) * k;
    coil.head = { x: from.x + (head.x - from.x) * k, y: from.y + (head.y - from.y) * k, z: from.z + (head.z - from.z) * k };
    splineMesh.sync(sim.boss, sim.time);
    Object.assign(coil, { ps, head });
  } else splineMesh.sync(sim.boss, sim.time);
  railMeshes?.present(!sim.boss?.spline || sim.boss.mode === 'dormant');
  // Grinding: sparks off your boots, more the faster you go
  if (playing && sim.grind && Math.random() < Math.min(1, sim.grind.speed / 14)) {
    const f = sim.player.pos;
    particles.burst({ x: f.x, y: f.y - 0.05, z: f.z }, ['#fff4c0', '#ffb040', '#ff7a20'], 3, 3.5, 0.05, 0.3, 10);
  }
  driftMeshes?.sync(sim.time, playing ? dt : 0);
  const lined = chamber ? sim.lined : [];
  chamber?.sync(sim.boss, sim.boots, sim.time, sim.player.pos, lined.map((q) => ({ dir: q.dir, from: sim.weights[q.i].pos })));
  plunge?.sync(sim.boss?.normal ?? null, sim.plunging && sim.dying <= 0, sim.boss?.mode === 'dying' && sim.boss.t > NORMAL.ground - 0.6, sim.time, playing ? dt : 0);
  weightMeshes?.sync(sim, sim.time, playing ? dt : 0, sim.player.pos);
  works?.sync(
    sim.time,
    playing ? dt : 0,
    (gate) => !sim.culled.has(gate),
    sim.boss?.depth && sim.boss.mode !== 'dormant' && sim.boss.mode !== 'dead' && sim.boss.mode !== 'dying' && !sim.cinema ? { i: sim.boss.depth.hatch, open: sim.boss.mode === 'stuck', act: depthAct(sim.boss) } : null,
    works ? { left: guardsLeft(sim, WORKS.returns.gate).length, over: !!sim.viewports?.ports.some((q) => q && q.n.y < -0.9 && q.host.min.z === WORKS.returns.over.min.z) } : null,
  );
  sortHall?.sync(sim.time, playing ? dt : 0, { movers: sim.movers, lights: sim.lights, eyes: sim.eyes, near: camera.position, depth: sim.boss?.depth?.beam ? { path: sim.boss.depth.beam.path?.segs ?? null, lit: sim.boss.depth.beam.lit } : null });
  lighthouse?.sync(sim, sim.time, playing ? dt : 0, camera);
  cutCity?.sync(sim.time, playing ? dt : 0, sim.sweep, camera.position);
  springTown?.sync(sim, playing ? dt : 0, camera.position);
  undersea?.sync(sim, playing ? dt : 0, camera, wasUnder);
  sliceMeshes?.sync(sim.sliceNow, sim.time);
  square?.sync(sim.boss, sim.time, playing ? dt : 0, arcs, sim.player.pos);
  gridCuts?.sync(sim.boss?.mode !== 'dormant' ? sim.boss?.edge : null, sim.time);
  roomMeshes.sync(sim.rooms, (r) => (r.pads.length ? sim.padsLive(r) : sim.turnable(r)), (r) => sim.turnProgress(r), sim.time, lined.map((q) => q.dir));
  fogMesh.sync(sim.boss, sim.time, playing ? dt : 0, camera.position, sim.glow?.chase?.on ? sim.glow.chase.at : null);
  marsh?.sync(sim, sim.time, playing ? dt : 0, camera);
  faceMesh.sync(sim.boss, sim.time, camera.position, sim.solids);
  dome?.sync(sim.time, !!sim.boss?.face?.fortified, domePower(sim.boss));
  coreMeshes.sync(sim.cores, sim.time);
  rayMesh.sync(sim.boss, sim.time, sim.line, sim.eye(), settings.thirdPerson ? hero.reelPoint() : null, camera, sim);
  {
    // The hook the Ray Line's locked onto: a reticle on it
    const aim = sim.tools.has('rayLine') && playing && !sim.line ? sim.lineAim() : -1;
    anchorMeshes.sync(sim.time, aim < (sim.level.anchors?.length ?? 0) ? aim : -1, sim.eye());
  }
  bombMeshes.sync(sim.bubbles);
  tideMesh.sync(sim.boss, sim.time);
  ringMeshes.sync(sim.ring);
  voltMesh.sync(sim.boss, sim.time);
  strikeMeshes.sync(sim.boss, sim.time);
  enemyMeshes.sync(sim.enemies, camera.position, sim.time, scene.fog instanceof THREE.Fog ? scene.fog.far : Infinity); // (past the fog: not drawn)
  heavyFx.sync(sim.enemies, sim.time);
  champMeshes?.update(dt, sim.time, camera.position);
  miniField?.update(sim.mini?.state === 'on', dt, sim.time);
  if (wallFx && sim.mini) wallFx.update(sim.mini.state, sim.mini.wall, sim.wallLane(), dt, sim.time);
  pickupMeshes.sync(sim.pickups, sim.time);
  doorMeshes.sync(sim.doors);
  vertexMesh.sync(sim.boss, sim.time);
  tower?.sync(sim.time);
  edgeMesh.sync(sim.boss, sim.time);
  exMeshes?.sync(sim.ex, sim.time, sim.sized);
  sketchbook?.update(sim.time, playing ? dt : 0, bout?.run?.phase === 'boons' ? bout.run.offer : [], camera.position);
}
