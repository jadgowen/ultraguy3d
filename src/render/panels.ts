// CULL's panels, drawn (src/game/panels.ts): sheets of dark glass with a lit grid, the way through one cut out of it
// and edged in its colour (mint: be there; amber: jump it; violet: slide under it). While one stands waiting it
// flickers up out of nothing; and its way through is laid on the floor ahead of it, chevrons running the way it's
// coming.
import * as THREE from 'three';
import { PANEL, type Panel } from '../game/panels';

const COLOURS = { door: new THREE.Color('#3affc0'), window: new THREE.Color('#3affc0'), hurdle: new THREE.Color('#ffb020'), beam: new THREE.Color('#b070ff') };

interface View {
  root: THREE.Group;
  glass: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  strip: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
}

export class PanelMeshes {
  private readonly pool: View[] = [];
  constructor(private readonly root: THREE.Object3D) {}

  private make(): View {
    // One quad does it all: the shader knows where its way through is (u: along it, y: up it, metres)
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { kind: { value: 0 }, u: { value: 0 }, u0: { value: 0 }, wide: { value: 1 }, show: { value: 1 }, time: { value: 0 }, colour: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `uniform float u0, wide; varying vec2 vP; void main(){ vP = vec2(u0 + (position.x + 0.5) * wide, (position.y + 0.5) * ${PANEL.height.toFixed(1)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform int kind; uniform float u, u0, wide, show, time; uniform vec3 colour; varying vec2 vP;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        // How far outside its way through (under 0: in it)
        float gap(vec2 p){
          float a = abs(p.x - u) - ${PANEL.door.toFixed(2)};
          if (kind == 0) return a;
          if (kind == 1) return ${PANEL.hurdle.toFixed(2)} - p.y < 0.0 ? -(p.y - ${PANEL.hurdle.toFixed(2)}) : ${PANEL.hurdle.toFixed(2)} - p.y;
          if (kind == 2) return max(a, max(${PANEL.sill.toFixed(2)} - p.y, p.y - ${PANEL.head.toFixed(2)}));
          return p.y - ${PANEL.beam.toFixed(2)};
        }
        void main(){
          float d = gap(vP);
          if (d < 0.0) discard;
          if (hash(floor(vP * 1.6) + floor(time * 14.0)) > show) discard;
          vec2 g = abs(fract(vP) - 0.5);
          float line = smoothstep(0.47, 0.5, max(g.x, g.y));
          float bold = smoothstep(0.10, 0.0, abs(fract(vP.y * 0.25 - time * 0.4) - 0.5));
          float rim = smoothstep(0.24, 0.05, d);
          float outer = smoothstep(0.14, 0.0, min(min(vP.x - u0, u0 + wide - vP.x), min(vP.y, ${PANEL.height.toFixed(1)} - vP.y)));
          vec3 c = vec3(0.02, 0.03, 0.10) + vec3(0.22, 0.30, 0.75) * line * 0.7 + vec3(0.10, 0.14, 0.4) * bold;
          c = mix(c, vec3(0.75, 0.82, 1.0), outer);
          c = mix(c, colour * 1.25, rim);
          gl_FragColor = vec4(c, mix(0.76, 1.0, max(max(rim, outer), line * 0.3)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, len: { value: 1 }, colour: { value: new THREE.Color() }, k: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `uniform float time, len, k; uniform vec3 colour; varying vec2 vUv;
        void main(){
          float x = abs(vUv.x - 0.5) * 2.0, y = vUv.y * len;
          float chev = smoothstep(0.12, 0.0, abs(fract((y + x * 1.2) * 0.4 - time * 1.6) - 0.5) - 0.12);
          float side = smoothstep(0.9, 0.98, x);
          gl_FragColor = vec4(colour * (0.10 + chev * 0.28 + side * 0.8) * k, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    strip.rotation.order = 'YXZ';
    glass.renderOrder = 6;
    strip.renderOrder = 3;
    glass.frustumCulled = strip.frustumCulled = false;
    const root = new THREE.Group();
    root.add(glass, strip);
    this.root.add(root);
    return { root, glass, strip };
  }

  sync(panels: readonly Panel[], time: number): void {
    while (this.pool.length < panels.length) this.pool.push(this.make());
    this.pool.forEach((v, i) => {
      const p = panels[i];
      v.root.visible = !!p;
      if (!p) return;
      const g = v.glass, q = g.material.uniforms, wide = p.u1 - p.u0, mid = (p.u0 + p.u1) / 2, col = COLOURS[p.cut.kind];
      g.scale.set(wide, PANEL.height, 1);
      // Its u runs along x for one going along z, and along z for one going along x
      g.position.set(p.axis === 'z' ? mid : p.at, p.floor + PANEL.height / 2, p.axis === 'z' ? p.at : mid);
      g.rotation.y = p.axis === 'z' ? 0 : -Math.PI / 2;
      q.kind.value = ['door', 'hurdle', 'window', 'beam'].indexOf(p.cut.kind);
      q.u.value = p.cut.u;
      q.u0.value = p.u0;
      q.wide.value = wide;
      q.show.value = Math.min(1.01, p.t * 2.2);
      q.time.value = time;
      q.colour.value.copy(col);
      // Its way through on the floor, from it to where it's going
      const lane = p.cut.kind === 'door' || p.cut.kind === 'window', long = Math.abs(p.to - p.at), m = (p.at + p.to) / 2;
      v.strip.visible = lane && long > 1;
      if (!v.strip.visible) return;
      const s = v.strip.material.uniforms;
      v.strip.scale.set(PANEL.door * 2, long, 1);
      v.strip.position.set(p.axis === 'z' ? p.cut.u : m, p.floor + 0.06, p.axis === 'z' ? m : p.cut.u);
      v.strip.rotation.set(-Math.PI / 2, p.axis === 'z' ? (p.dir > 0 ? Math.PI : 0) : (p.dir > 0 ? -Math.PI / 2 : Math.PI / 2), 0);
      s.time.value = time;
      s.len.value = long;
      s.colour.value.copy(col);
      s.k.value = Math.min(1, p.t * 2) * (p.passed ? 0.25 : 1);
    });
  }
}
