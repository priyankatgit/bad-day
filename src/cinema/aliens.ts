import * as THREE from 'three';
import { blob, limb, merge } from '../render/geo';
import { NOISE } from '../render/glsl';
import { createHarvesters, type Harvester } from './harvester';
import type { Clay } from './sculpt.worker';
import { glow, starfield } from './space';

const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y, z); return g; };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/** Dark battle-worn alloy: plates in three sizes, each at its own height, with rows of tiny windows here and there (windows 0 to 1). */
export function alloy(env: THREE.Texture, light: THREE.Color, scale: number, windows = 1, haze?: THREE.Color): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x3c3f47, roughness: 0.5, metalness: 0.82, envMap: env, envMapIntensity: haze ? 1.1 : 0.55, fog: !haze });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uL: { value: light }, uS: { value: scale }, uWin: { value: windows } }); if (haze) { s.uniforms.uAir = { value: haze }; s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform vec3 uAir;\n#include <common>').replace('#include <fog_fragment>', '{ float far = 1. - exp(-length(vViewPosition) * .0022); gl_FragColor.rgb = mix(gl_FragColor.rgb, uAir, far); }'); }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vO, vON; uniform vec3 uL; uniform float uS, uWin;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vON); vec2 pu = (an.y > an.x && an.y > an.z ? vO.xz : an.x > an.z ? vO.zy : vO.xy) * uS; vec2 pw = fwidth(pu); float px = max(pw.x, pw.y), high = 0., worn = 1., mate = 1.;
        for (int k = 0; k < 3; k++) { float s = k == 0 ? .42 : k == 1 ? 1.5 : 5.1; vec2 q = pu * s * vec2(1., .55); q.x += hash1(vec3(floor(q.y), float(k), 3.)) * 3.; vec2 id = floor(q), f = fract(q); float h = hash1(vec3(id, float(k))), e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y) * 1.8), w = px * s, seen = 1. - smoothstep(.18, .6, w); float seam = 1. - smoothstep(.012 + w * .4, .035 + w * 1.6, e);
          high += (h * .5 - seam * .7) / s * seen * .16; worn *= mix(1., (.62 + .7 * h) * (1. - .7 * seam), seen * (k == 0 ? .8 : .6)); mate *= mix(1., .75 + .5 * h, seen); }
        float grime = fbm(vO * uS * .5); diffuseColor.rgb *= worn * (.45 + 1.1 * grime); high += (grime - .47) * .05;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * mate * (.7 + .7 * grime), .18, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec2 dh = vec2(dFdx(high), dFdy(high)) / uS; normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uWin > 0.) { vec2 q = pu * vec2(27., 10.5); vec2 id = floor(q), f = abs(fract(q) - .5); float w = px * 27., near = 1. - smoothstep(.3, 1.1, w); float town = smoothstep(.56, .66, fbm(vO * uS * vec3(.33, .5, .16) + 4.)) * step(.35, hash1(vec3(floor(q.y), 1., 2.))); float on = step(.66, hash1(vec3(id, 5.))), pane = (1. - smoothstep(.2, .2 + w * .7 + .02, f.x)) * (1. - smoothstep(.17, .17 + w * .4 + .02, f.y)); totalEmissiveRadiance += uWin * town * mix(uL * .045, uL * on * pane * (.1 + 1.1 * pow(hash1(vec3(id, 8.)), 2.)), near); }
`);
  };
  m.customProgramCacheKey = () => haze ? 'alloy-air' : 'alloy'; return m;
}

/** haze: the colour of the air, for ships that hang in a sky instead of in space. */
export function mothership(env: THREE.Texture, haze?: THREE.Color): THREE.Group {
  const g = new THREE.Group(), rnd = seeded(9), parts: THREE.BufferGeometry[] = [];
  const hull = blob(v => { const f = v.z; v.set(v.x * (13 - 4 * f) * (1 + 0.05 * Math.sin(f * 14)), v.y * (v.y > 0 ? 3.6 : 2) * (1 - 0.35 * Math.abs(v.x)), v.z * 20); if (v.z < -6) v.x += Math.sign(v.x) * (-6 - v.z) * 0.32; }, 72, 40);
  parts.push(hull);
  for (const s of [-1, 1]) {
    parts.push(limb([[s * 9, 0, -8], [s * 13.5, 0.4, -19], [s * 11.5, 0.2, -31], [s * 5.5, 0, -40]], 2.7, 0.35, 10));
    for (let i = 0; i < 7; i++) parts.push(limb([[s * 7, 1.5, -3 + i * 3], [s * (15 + i * 0.7), 3.4 - i * 0.25, 0 + i * 3], [s * (18 + i), -1.5, 4 + i * 3.4]], 0.85, 0.12, 6));
  }
  for (let i = 0; i < 9; i++) parts.push(limb([[0, 3, -10 + i * 3], [0, 5.2 + Math.sin(i) * 0.8, -9 + i * 3], [0, 6.8 + (i % 3) * 1.6, -6.5 + i * 3.1]], 0.7, 0.08, 5));
  g.add(new THREE.Mesh(merge(parts.map(p => { p.deleteAttribute('uv'); return p; })), alloy(env, new THREE.Color(1.5, 1.15, 0.7), 0.9, 1, haze)));
  const n = 480, small = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), alloy(env, new THREE.Color(1.5, 1.1, 0.65), 3, 0.6, haze), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - z * z), x = Math.cos(a) * r, y = Math.sin(a) * r; o.position.set(x * (13 - 4 * z) * 0.97, y * (y > 0 ? 3.6 : 2) * (1 - 0.35 * Math.abs(x)) * 0.97, z * 20); o.scale.set(0.3 + rnd() * 1.3, 0.2 + rnd() * 0.7, 0.4 + rnd() * 2.2); o.updateMatrix(); small.setMatrixAt(i, o.matrix); }
  g.add(small);
  const lit = (c: THREE.Color, list: THREE.BufferGeometry[]) => g.add(new THREE.Mesh(merge(list), new THREE.MeshBasicMaterial({ color: c, fog: false })));
  lit(new THREE.Color(0.5, 1.5, 2.1), [box(0.09, 0.1, 26, 0, -2.02, 1), ...[-1, 1].flatMap(s => [box(0.05, 0.08, 18, s * 4.2, -1.92, 2), box(0.04, 0.07, 9, s * 7.8, -1.45, 3)])]);
  lit(new THREE.Color(3.4, 0.6, 0.2), [-1, 1].map(s => new THREE.SphereGeometry(0.6, 12, 8).translate(s * 5.4, 0, -40.2)));
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.8, 0.24), fog: false })); core.position.set(0, -0.2, -25); g.add(core);
  const halo = glow(new THREE.Color(0.4, 0.1, 0.03), 10); halo.position.copy(core.position); g.add(halo); g.userData.halo = halo;
  for (let i = -2; i <= 2; i++) { const e = new THREE.Mesh(new THREE.CircleGeometry(1.25 - Math.abs(i) * 0.18, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3, 5), fog: false })); e.position.set(i * 3.1, 0.2, 19.2 - Math.abs(i) * 0.9); g.add(e); const s = glow(new THREE.Color(0.16, 0.4, 0.8), 6); s.position.copy(e.position).add(V(0, 0, 0.6)); g.add(s); }
  return g;
}

/** Many small craft drawn at once. place() sets one of them. */
export function fighters(env: THREE.Texture, count: number) {
  const g = new THREE.Group(), body = merge([
    blob(v => { const w = 1 - Math.abs(v.x) * 0.55; v.set(v.x * 1.7, v.y * 0.26 * w, v.z * (0.95 + 0.25 * v.z) * w + Math.abs(v.x) * 0.45); }, 26, 14),
    ...[-1, 1].flatMap(s => [limb([[s * 1.3, 0, 0.3], [s * 2.2, 0.18, -0.5], [s * 1.75, 0, -1.7]], 0.17, 0.02, 6), limb([[s * 0.5, 0.12, 0.6], [s * 0.85, 0.75, 1.2], [s * 0.75, 1, 1.9]], 0.1, 0.02, 5)]), limb([[0, 0.05, -0.7], [0, 0, -1.4], [0, -0.06, -2]], 0.16, 0.03, 7),
  ].map(p => { p.deleteAttribute('uv'); return p; }));
  const hull = new THREE.InstancedMesh(body, alloy(env, new THREE.Color(1.6, 0.4, 0.2), 4, 0), count);
  const light = new THREE.InstancedMesh(merge([new THREE.SphereGeometry(0.13, 10, 8).translate(0.45, 0.02, 1.05), new THREE.SphereGeometry(0.13, 10, 8).translate(-0.45, 0.02, 1.05), new THREE.SphereGeometry(0.13, 8, 6).scale(1.5, 0.6, 1).translate(0, 0.14, -0.75)]), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.7, 2.8), fog: false }), count);
  const trail = new THREE.InstancedMesh(new THREE.ConeGeometry(0.17, 1, 9, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float k; void main(){ k = position.z; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying float k; void main(){ gl_FragColor = vec4(vec3(.5,1.8,3.4) * pow(1. - k, 2.6) * .3, 1.); }' }), count);
  for (const m of [hull, light, trail]) { m.frustumCulled = false; g.add(m); }
  const o = new THREE.Object3D(), t = new THREE.Object3D(), look = new THREE.Vector3();
  return {
    group: g,
    place(i: number, pos: THREE.Vector3, dir: THREE.Vector3, size: number, bank: number, tail: number) {
      o.position.copy(pos); o.up.set(0, 1, 0); o.lookAt(look.copy(pos).sub(dir)); o.rotateZ(bank); o.scale.setScalar(size); o.updateMatrix(); hull.setMatrixAt(i, o.matrix); light.setMatrixAt(i, o.matrix);
      t.position.copy(pos); t.quaternion.copy(o.quaternion); t.scale.set(size, size, Math.max(0.001, tail)); t.translateZ(size * 0.9); t.updateMatrix(); trail.setMatrixAt(i, t.matrix);
    },
    done() { hull.instanceMatrix.needsUpdate = light.instanceMatrix.needsUpdate = trail.instanceMatrix.needsUpdate = true; },
  };
}

export function createFleet(env: THREE.Texture) {
  const scene = new THREE.Scene(); scene.add(starfield(3200, 400));
  const key = new THREE.DirectionalLight(0xffc79a, 4.6), rim = new THREE.DirectionalLight(0x6fa8ff, 3.2); key.position.set(-6, 3, 4); rim.position.set(5, -4, -7); scene.add(key, rim, new THREE.AmbientLight(0x243050, 1.3));
  const ships = [mothership(env)]; scene.add(ships[0]); const rest: [number, number, number, number][] = [[-52, 9, 34, 0.7], [58, -8, 46, 0.8], [-96, -16, 80, 1], [26, 26, 95, 0.9], [120, 14, 110, 1.1], [-34, -26, 120, 1], [-150, 24, 150, 1.2]];
  for (const [x, y, z, s] of rest) { const m = ships[0].clone(); m.position.set(x, y, z); m.scale.setScalar(s); scene.add(m); ships.push(m); }
  const small = fighters(env, 90), rnd = seeded(21), seat = Array.from({ length: 90 }, () => ({ x: (rnd() - 0.5) * 90, y: (rnd() - 0.5) * 34, z: rnd() * 130 - 40, s: 0.55 + rnd() * 0.5, v: 5 + rnd() * 9, w: rnd() * 6 })); scene.add(small.group);
  const p = new THREE.Vector3(), d = new THREE.Vector3();
  return {
    scene, ships,
    /** jump 0 to 1 stretches everything away into light speed. */
    update(t: number, jump: number) {
      const rush = jump ** 3 * 900;
      ships.forEach((s, i) => { const base = i ? rest[i - 1] : [0, 0, 0, 1]; const j = Math.max(0, Math.min(1, jump * 1.5 - i * 0.05)); s.position.set(base[0], base[1] + Math.sin(t * 0.3 + i) * 0.4, base[2] - t * 5.2 - j ** 3 * 900); s.scale.set(base[3] * (1 - j * 0.6), base[3] * (1 - j * 0.6), base[3] * (1 + j ** 2 * 14)); });
      seat.forEach((s, i) => { p.set(s.x + Math.sin(t * 0.5 + s.w) * 1.5, s.y + Math.cos(t * 0.6 + s.w) * 1.1, s.z - t * s.v - rush); d.set(Math.cos(t * 0.5 + s.w) * 0.08, 0, -1).normalize(); small.place(i, p, d, s.s, Math.sin(t * 0.5 + s.w) * 0.4, 3.5 + jump * 90); }); small.done();
    },
  };
}

/** The bridge of the flagship. The hall runs along -Z toward a great window. */
export function createInterior(env: THREE.Texture, mask: THREE.Texture, clay: Promise<Clay>) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x050b12, 0.034); scene.environment = env; scene.environmentIntensity = 0.12; scene.add(starfield(2400, 300));
  const metal = alloy(env, new THREE.Color(0.3, 1.3, 1.8), 1.1, 0), ribs: THREE.BufferGeometry[] = [];
  for (let z = 6; z > -46; z -= 3.4) { const pts: [number, number, number][] = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; pts.push([Math.cos(a) * (8.6 + Math.sin(a * 3) * 0.5), Math.sin(a) * 9 - 0.2, z + Math.sin(a) * -1.4]); } ribs.push(limb(pts, 0.42, 0.42, 7)); for (const s of [-1, 1]) ribs.push(limb([[s * 8.4, 0, z], [s * 6.6, 1.1, z - 0.6], [s * 5.6, 0.1, z - 1.2]], 0.34, 0.1, 6)); }
  for (const s of [-1, 1]) ribs.push(box(0.6, 7, 54, s * 9.2, 3.2, -20)); ribs.push(box(18, 0.5, 54, 0, 9.1, -20));
  scene.add(new THREE.Mesh(merge(ribs.map(p => { p.deleteAttribute('uv'); return p; })), metal));
  metal.color.set(0x24272e); const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 54), new THREE.MeshStandardMaterial({ color: 0x090c11, roughness: 0.52, metalness: 0.7, envMap: env, envMapIntensity: 0.4 })); floor.rotation.x = -Math.PI / 2; floor.position.z = -20; scene.add(floor);
  const strip = (c: THREE.Color, l: THREE.BufferGeometry[]) => scene.add(new THREE.Mesh(merge(l), new THREE.MeshBasicMaterial({ color: c })));
  strip(new THREE.Color(0.06, 0.34, 0.5), [-1, 1].flatMap(s => [box(0.02, 0.02, 52, s * 2.1, 0.015, -20), box(0.03, 0.03, 52, s * 8.7, 4.6, -20)]));
  // Window frame with the light of a distant galaxy behind it.
  const frame = new THREE.TorusGeometry(7, 0.55, 10, 48); frame.deleteAttribute('uv'); const f = new THREE.Mesh(frame, metal); f.position.set(0, 4.4, -45); scene.add(f); const back = glow(new THREE.Color(0.22, 0.42, 0.9), 40); back.position.set(0, 6, -85); scene.add(back); const hot = glow(new THREE.Color(1.6, 1.1, 0.7), 8); hot.position.set(3, 8, -80); scene.add(hot);
  const lamp = (c: number, i: number, x: number, y: number, z: number, d: number) => { const l = new THREE.PointLight(c, i, d, 1.5); l.position.set(x, y, z); scene.add(l); return l; };
  const holoLight = lamp(0x8fc8ff, 14, 0, 2.6, -25.4, 20), red = lamp(0xff9a5c, 0, 3.4, 4.6, -27.6, 12); lamp(0x7a90ff, 22, 0, 7, -41, 26); const from = new THREE.DirectionalLight(0xa8c6ff, 1.1); from.position.set(0.25, 0.5, -1); scene.add(from, new THREE.HemisphereLight(0x7fb0c8, 0x07080a, 0.75));
  // Dusty light falling from the roof onto the ranks.
  const shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 1.25, 8.6, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN, vV; varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(viewMatrix) * mat3(instanceMatrix) * vec3(normal.x, 0., normal.z)); vec4 e = viewMatrix * w; vV = normalize(vec3(-e.x, 0., -e.z)); gl_Position = projectionMatrix * e; }', fragmentShader: `${NOISE} varying vec3 vN, vV, vW; varying vec2 vUv; void main(){ float soft = pow(abs(dot(normalize(vN), normalize(vV))), 2.4), dust = .55 + .85 * vnoise(vW * vec3(2.2, .8, 2.2)); float d = distance(cameraPosition, vW); gl_FragColor = vec4(vec3(.12,.2,.25) * soft * dust * pow(vUv.y, 1.5) * .62 * smoothstep(1., 4., d) * exp(-d * .03), 1.); }` }), 12), so = new THREE.Object3D(); for (let i = 0; i < 12; i++) { so.position.set((i % 2 ? 1 : -1) * 3.2, 4.3, -3.5 - (i >> 1) * 4.2); so.rotation.z = (i % 2 ? 1 : -1) * 0.05; so.updateMatrix(); shaft.setMatrixAt(i, so.matrix); } shaft.frustumCulled = false; scene.add(shaft);

  // Weapons: long rifles with a coil that charges, in racks and in hands.
  const steel = merge([box(0.09, 0.15, 1.1, 0, 0, 0), limb([[0, 0.02, -0.5], [0, 0.05, -1], [0, 0.02, -1.6]], 0.045, 0.02, 7), limb([[0, -0.05, 0.1], [0.02, -0.24, 0.24], [0, -0.42, 0.2]], 0.035, 0.02, 5), ...[-1, 1].map(s => limb([[s * 0.05, 0.05, -0.4], [s * 0.15, 0.09, -0.85], [s * 0.05, 0.03, -1.4]], 0.022, 0.008, 5))].map(p => { p.deleteAttribute('uv'); return p; }));
  const coil = merge([...Array.from({ length: 6 }, (_, i) => new THREE.TorusGeometry(0.07 - i * 0.004, 0.006, 6, 16).translate(0, 0.04, -0.6 - i * 0.14)), box(0.004, 0.008, 0.6, 0.048, 0.03, 0), box(0.004, 0.008, 0.6, -0.048, 0.03, 0)]);
  const coilMat = new THREE.MeshBasicMaterial({ color: 0x000000 }), gun = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(steel, metal), new THREE.Mesh(coil, coilMat)); return g; };
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const w = gun(); w.position.set(s * 4.1, 1.25, 2.4 - i * 0.62); w.rotation.set(1.25, 0, 0); scene.add(w); }

  // The crew arrives when its clay has been sculpted, off the main thread.
  const crew: Harvester[] = []; let chief: Harvester | null = null;
  const manned = clay.then(c => {
    const { make, ranks } = createHarvesters(c, env), rnd = seeded(5); scene.add(ranks(Array.from({ length: 28 }, (_, i): [number, number, number, number] => { const s = i % 2 ? 1 : -1, row = i >> 2; return [s * ((i >> 1) % 2 ? 6.7 : 5) + (rnd() - 0.5) * 0.4, -3.6 - row * 2.9 + (rnd() - 0.5) * 0.7, s * (Math.PI / 2 - 0.3) + (rnd() - 0.5) * 0.4, 1.06 + rnd() * 0.2]; }))); const put = (big: boolean, x: number, z: number, ry: number, scale: number) => { const h = make(big, crew.length * 1.7); h.root.position.set(x, 0, z); h.root.rotation.y = ry; h.root.scale.setScalar(scale); scene.add(h.root); crew.push(h); return h; };
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const h = put(false, s * 3.35, -6.5 - i * 3, s * (Math.PI / 2 - 0.35), 1.12 + (i * 7 % 3) * 0.05), w = gun(); w.position.set(0, 0.95, -0.47); w.rotation.set(0.42, 1.2 * s, 0); h.root.add(w); }
    for (const s of [-1, 1]) { put(false, s * 6, -22.5, s * 0.6, 1.05); put(false, s * 5.2, -29, s * 1.2, 1.1); }
    chief = put(true, 0, -31, Math.PI, 2);
  });
  const eye = V(-0.13, 3.74, -29.86), holo = new THREE.Group(); holo.position.set(0, 2.6, -25.4); scene.add(holo);
  const hu = { uMask: { value: mask }, uTime: { value: 0 } }; holo.add(new THREE.Mesh(new THREE.SphereGeometry(1.25, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: hu, vertexShader: 'varying vec3 vL, vN, vE; void main(){ vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vE = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: 'uniform sampler2D uMask; uniform float uTime; varying vec3 vL, vN, vE; void main(){ vec3 d = normalize(vL); vec2 uv = vec2(atan(-d.z, d.x) / 6.28318 + .5, asin(d.y) / 3.14159 + .5); vec4 m = texture2D(uMask, uv); float g = max(step(.965, fract(uv.x * 24.)), step(.965, fract(uv.y * 12.))); float edge = pow(1. - abs(dot(normalize(vN), normalize(vE))), 2.); float scan = .65 + .35 * sin(d.y * 170. + uTime * 9.); vec3 c = vec3(.07,.33,.62) * (m.r * .8 + g * .22 + edge * .8) * scan + vec3(2.6,.35,.12) * m.g * (.6 + .5 * sin(uTime * 6.)); gl_FragColor = vec4(c, 1.); }' })));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.35, 2.2, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.05, 0.09), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = -1.5; holo.add(beam); const rings = [1.7, 2].map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 5, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 1, 1.5) })); m.rotation.x = 1.3 + i * 0.5; holo.add(m); return m; });
  return {
    scene, manned, eye,
    /** charge lights the weapons, open wakes the commander. Both 0 to 1. */
    update(t: number, charge: number, open: number) {
      const flick = 0.85 + 0.15 * Math.sin(t * 31); coilMat.color.setRGB(0.16, 0.95, 1.7).multiplyScalar(0.05 + charge * flick);
      for (const c of crew) c.act(t, c === chief ? open : 0); chief?.gaze?.getWorldPosition(eye); red.intensity = 1.2 + open * 9; holoLight.intensity = 13 + 2 * Math.sin(t * 13) - open * 9; hu.uTime.value = t; holo.children[0].rotation.y = 1.4 + t * 0.4; rings.forEach((r, i) => { r.rotation.z = t * (i ? -0.7 : 0.5); });
    },
  };
}
