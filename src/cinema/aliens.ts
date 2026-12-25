import * as THREE from 'three';
import { blob, cone, limb, merge, paint } from '../render/geo';
import { NOISE } from '../render/glsl';
import { createActor, type Actor } from '../render/creatureView';
import { glow, starfield } from './space';

const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y, z); return g; };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/** Dark alloy with fine panel seams, a few of them lit. */
export function alloy(env: THREE.Texture, light: THREE.Color, scale: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x4a4f5e, roughness: 0.4, metalness: 0.88, envMap: env, envMapIntensity: 1.3 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uL: { value: light }, uS: { value: scale } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vO, vON; uniform vec3 uL; uniform float uS;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vON); vec2 pu = (an.y > an.x && an.y > an.z ? vO.xz : an.x > an.z ? vO.zy : vO.xy) * uS; vec2 id = floor(pu * vec2(1., .45)), f = fract(pu * vec2(1., .45)); float hh = hash2(id); vec2 id2 = floor(pu * 3.1), f2 = fract(pu * 3.1);
        float seam = max(step(f.x, .035), step(f.y, .025)), fine = max(step(f2.x, .07), step(f2.y, .07)) * step(.55, hash2(id2)); diffuseColor.rgb *= (.55 + .75 * hh) * (1. - .75 * seam) * (1. - .45 * fine);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float win = step(.93, hash2(id2 + 7.)) * step(.25, f2.y) * step(f2.y, .6) * step(.2, f2.x); totalEmissiveRadiance += uL * (step(.9, hh) * seam * .5 + win * .28);`);
  };
  m.customProgramCacheKey = () => 'alloy'; return m;
}

export function mothership(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group(), rnd = seeded(9), parts: THREE.BufferGeometry[] = [];
  const hull = blob(v => { const f = v.z; v.set(v.x * (13 - 4 * f) * (1 + 0.05 * Math.sin(f * 14)), v.y * (v.y > 0 ? 3.6 : 2) * (1 - 0.35 * Math.abs(v.x)), v.z * 20); if (v.z < -6) v.x += Math.sign(v.x) * (-6 - v.z) * 0.32; }, 72, 40);
  parts.push(hull);
  for (const s of [-1, 1]) {
    parts.push(limb([[s * 9, 0, -8], [s * 13.5, 0.4, -19], [s * 11.5, 0.2, -31], [s * 5.5, 0, -40]], 2.7, 0.35, 10));
    for (let i = 0; i < 7; i++) parts.push(limb([[s * 7, 1.5, -3 + i * 3], [s * (15 + i * 0.7), 3.4 - i * 0.25, 0 + i * 3], [s * (18 + i), -1.5, 4 + i * 3.4]], 0.85, 0.12, 6));
  }
  for (let i = 0; i < 9; i++) parts.push(limb([[0, 3, -10 + i * 3], [0, 5.2 + Math.sin(i) * 0.8, -9 + i * 3], [0, 6.8 + (i % 3) * 1.6, -6.5 + i * 3.1]], 0.7, 0.08, 5));
  g.add(new THREE.Mesh(merge(parts.map(p => { p.deleteAttribute('uv'); return p; })), alloy(env, new THREE.Color(1.2, 3.4, 4.6), 0.9)));
  const n = 480, small = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), alloy(env, new THREE.Color(4, 1, 0.5), 3), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - z * z), x = Math.cos(a) * r, y = Math.sin(a) * r; o.position.set(x * (13 - 4 * z) * 0.97, y * (y > 0 ? 3.6 : 2) * (1 - 0.35 * Math.abs(x)) * 0.97, z * 20); o.scale.set(0.3 + rnd() * 1.3, 0.2 + rnd() * 0.7, 0.4 + rnd() * 2.2); o.updateMatrix(); small.setMatrixAt(i, o.matrix); }
  g.add(small);
  const lit = (c: THREE.Color, list: THREE.BufferGeometry[]) => g.add(new THREE.Mesh(merge(list), new THREE.MeshBasicMaterial({ color: c, fog: false })));
  lit(new THREE.Color(0.4, 2, 3), [box(0.35, 0.16, 26, 0, -2.02, 1), ...[-1, 1].flatMap(s => [box(0.18, 0.14, 18, s * 4.2, -1.92, 2), box(0.12, 0.12, 9, s * 7.8, -1.45, 3)])]);
  lit(new THREE.Color(7, 1.3, 0.5), [-1, 1].map(s => new THREE.SphereGeometry(0.6, 12, 8).translate(s * 5.4, 0, -40.2)));
  const core = new THREE.Mesh(new THREE.SphereGeometry(2, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.2, 0.8), fog: false })); core.position.set(0, -0.2, -25); g.add(core);
  const halo = glow(new THREE.Color(1.1, 0.32, 0.1), 15); halo.position.copy(core.position); g.add(halo); g.userData.halo = halo;
  for (let i = -2; i <= 2; i++) { const e = new THREE.Mesh(new THREE.CircleGeometry(1.25 - Math.abs(i) * 0.18, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3, 5), fog: false })); e.position.set(i * 3.1, 0.2, 19.2 - Math.abs(i) * 0.9); g.add(e); const s = glow(new THREE.Color(0.3, 0.75, 1.5), 7); s.position.copy(e.position).add(V(0, 0, 0.6)); g.add(s); }
  return g;
}

/** Many small craft drawn at once. place() sets one of them. */
export function fighters(env: THREE.Texture, count: number) {
  const g = new THREE.Group(), body = merge([
    blob(v => { const w = 1 - Math.abs(v.x) * 0.55; v.set(v.x * 1.7, v.y * 0.26 * w, v.z * (0.95 + 0.25 * v.z) * w + Math.abs(v.x) * 0.45); }, 26, 14),
    ...[-1, 1].flatMap(s => [limb([[s * 1.3, 0, 0.3], [s * 2.2, 0.18, -0.5], [s * 1.75, 0, -1.7]], 0.17, 0.02, 6), limb([[s * 0.5, 0.12, 0.6], [s * 0.85, 0.75, 1.2], [s * 0.75, 1, 1.9]], 0.1, 0.02, 5)]), limb([[0, 0.05, -0.7], [0, 0, -1.4], [0, -0.06, -2]], 0.16, 0.03, 7),
  ].map(p => { p.deleteAttribute('uv'); return p; }));
  const hull = new THREE.InstancedMesh(body, alloy(env, new THREE.Color(3.4, 0.8, 0.4), 4), count);
  const light = new THREE.InstancedMesh(merge([new THREE.SphereGeometry(0.2, 10, 8).translate(0.45, 0.02, 1.02), new THREE.SphereGeometry(0.2, 10, 8).translate(-0.45, 0.02, 1.02), new THREE.SphereGeometry(0.13, 8, 6).scale(1.5, 0.6, 1).translate(0, 0.14, -0.75)]), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.4, 4), fog: false }), count);
  const trail = new THREE.InstancedMesh(new THREE.ConeGeometry(0.3, 1, 7, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float k; void main(){ k = position.z; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying float k; void main(){ gl_FragColor = vec4(vec3(.5,1.8,3.4) * pow(1. - k, 2.) * .4, 1.); }' }), count);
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
export function createInterior(env: THREE.Texture, mask: THREE.Texture) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x03080d, 0.024); scene.environment = env; scene.environmentIntensity = 0.12; scene.add(starfield(2400, 300));
  const metal = alloy(env, new THREE.Color(0.5, 2.6, 3.4), 1.6), ribs: THREE.BufferGeometry[] = [];
  for (let z = 6; z > -46; z -= 3.4) { const pts: [number, number, number][] = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; pts.push([Math.cos(a) * (8.6 + Math.sin(a * 3) * 0.5), Math.sin(a) * 9 - 0.2, z + Math.sin(a) * -1.4]); } ribs.push(limb(pts, 0.42, 0.42, 7)); for (const s of [-1, 1]) ribs.push(limb([[s * 8.4, 0, z], [s * 6.6, 1.1, z - 0.6], [s * 5.6, 0.1, z - 1.2]], 0.34, 0.1, 6)); }
  for (const s of [-1, 1]) ribs.push(box(0.6, 7, 54, s * 9.2, 3.2, -20)); ribs.push(box(18, 0.5, 54, 0, 9.1, -20));
  scene.add(new THREE.Mesh(merge(ribs.map(p => { p.deleteAttribute('uv'); return p; })), metal));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 54), new THREE.MeshStandardMaterial({ color: 0x0b0f15, roughness: 0.2, metalness: 0.9, envMap: env, envMapIntensity: 0.4 })); floor.rotation.x = -Math.PI / 2; floor.position.z = -20; scene.add(floor);
  const strip = (c: THREE.Color, l: THREE.BufferGeometry[]) => scene.add(new THREE.Mesh(merge(l), new THREE.MeshBasicMaterial({ color: c })));
  strip(new THREE.Color(0.14, 1.2, 1.7), [-1, 1].flatMap(s => [box(0.06, 0.03, 52, s * 2.1, 0.02, -20), box(0.08, 0.08, 52, s * 8.7, 4.6, -20)])); strip(new THREE.Color(1.5, 0.3, 0.1), Array.from({ length: 13 }, (_, i) => box(3.8, 0.02, 0.05, 0, 0.02, 3 - i * 3.4)));
  // Window frame with the light of a distant galaxy behind it.
  const frame = new THREE.TorusGeometry(7, 0.55, 10, 48); frame.deleteAttribute('uv'); const f = new THREE.Mesh(frame, metal); f.position.set(0, 4.4, -45); scene.add(f); const back = glow(new THREE.Color(0.22, 0.42, 0.9), 40); back.position.set(0, 6, -85); scene.add(back); const hot = glow(new THREE.Color(1.6, 1.1, 0.7), 8); hot.position.set(3, 8, -80); scene.add(hot);
  const lamp = (c: number, i: number, x: number, y: number, z: number, d: number) => { const l = new THREE.PointLight(c, i, d, 1.5); l.position.set(x, y, z); scene.add(l); return l; };
  lamp(0x48d0ff, 16, 0, 7, -4, 26); lamp(0x48d0ff, 14, -5, 5, -18, 24); const holoLight = lamp(0x58b8ff, 14, 0, 3, -25, 18), red = lamp(0xff4a30, 0, 0, 5.4, -31, 14); lamp(0x7a90ff, 22, 0, 7, -41, 26);

  // Weapons: long rifles with a coil that charges, in racks and in hands.
  const steel = merge([box(0.09, 0.15, 1.1, 0, 0, 0), limb([[0, 0.02, -0.5], [0, 0.05, -1], [0, 0.02, -1.6]], 0.045, 0.02, 7), limb([[0, -0.05, 0.1], [0.02, -0.24, 0.24], [0, -0.42, 0.2]], 0.035, 0.02, 5), ...[-1, 1].map(s => limb([[s * 0.05, 0.05, -0.4], [s * 0.15, 0.09, -0.85], [s * 0.05, 0.03, -1.4]], 0.022, 0.008, 5))].map(p => { p.deleteAttribute('uv'); return p; }));
  const coil = merge([...Array.from({ length: 6 }, (_, i) => new THREE.TorusGeometry(0.075 - i * 0.004, 0.012, 6, 14).translate(0, 0.04, -0.6 - i * 0.14)), box(0.02, 0.05, 0.6, 0.055, 0.02, 0), box(0.02, 0.05, 0.6, -0.055, 0.02, 0)]);
  const coilMat = new THREE.MeshBasicMaterial({ color: 0x000000 }), gun = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(steel, metal), new THREE.Mesh(coil, coilMat)); return g; };
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const w = gun(); w.position.set(s * 4.1, 1.25, 2.4 - i * 0.62); w.rotation.set(1.25, 0, 0); scene.add(w); }

  const crew: { a: Actor; i: number }[] = [], seat = (kind: 'stalker' | 'screamer' | 'splitter', x: number, z: number, ry: number, s = 1) => { const a = createActor(kind); a.root.position.set(x, 0, z); a.root.rotation.y = ry; a.root.scale.setScalar(s); scene.add(a.root); crew.push({ a, i: crew.length }); return a; };
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const a = seat('stalker', s * 3.3, -6.5 - i * 3, s * Math.PI / 2, 1.18), w = gun(); w.position.set(0, 1.25, -0.42); w.rotation.set(0.9, 1.25, 0); a.root.add(w); }
  for (const s of [-1, 1]) { seat('screamer', s * 6, -22.5, s * 0.6 + Math.PI * 0, 1.1); seat('screamer', s * 5.4, -29, s * 1.2, 1.1); }
  const glass = new THREE.MeshStandardMaterial({ color: 0x66ffcc, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.2, emissive: 0x0b5a44, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { seat('splitter', s * 6.7, -7 - i * 4.6, s * Math.PI / 2, 1); const t = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 3.2, 24, 1, true), glass); t.position.set(s * 6.7, 1.6, -7 - i * 4.6); scene.add(t); }

  const boss = seat('stalker', 0, -31, Math.PI, 2.05), bone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.4, envMap: env });
  // Crown and mantle of the commander.
  boss.root.add(new THREE.Mesh(merge([...Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 2.5; return paint(limb([[Math.sin(a) * 0.12, 2.14, 0.05], [Math.sin(a) * 0.34, 2.32 + Math.cos(a) * 0.14, 0.16], [Math.sin(a) * 0.46, 2.4 + Math.cos(a) * 0.42, 0.05]], 0.035, 0.005, 5), 0x24202a); }), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => paint(cone(V(s * (0.24 + i * 0.05), 1.62 - i * 0.03, 0.05), V(s, 0.7 - i * 0.35, 0.25), 0.075, 0.5 - i * 0.08), 0x24202a))), paint(blob(v => { v.set(v.x * (0.36 + 0.2 * (1 - v.y)), v.y * 0.85 + 0.82, Math.abs(v.z) * 0.24 + 0.1); }, 22, 14), 0x1c1016)]), bone));
  const holo = new THREE.Group(); holo.position.set(0, 2.6, -25.4); scene.add(holo);
  const hu = { uMask: { value: mask }, uTime: { value: 0 } }; holo.add(new THREE.Mesh(new THREE.SphereGeometry(1.25, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: hu, vertexShader: 'varying vec3 vL, vN, vE; void main(){ vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vE = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: 'uniform sampler2D uMask; uniform float uTime; varying vec3 vL, vN, vE; void main(){ vec3 d = normalize(vL); vec2 uv = vec2(atan(-d.z, d.x) / 6.28318 + .5, asin(d.y) / 3.14159 + .5); vec4 m = texture2D(uMask, uv); float g = max(step(.965, fract(uv.x * 24.)), step(.965, fract(uv.y * 12.))); float edge = pow(1. - abs(dot(normalize(vN), normalize(vE))), 2.); float scan = .65 + .35 * sin(d.y * 170. + uTime * 9.); vec3 c = vec3(.07,.33,.62) * (m.r * .8 + g * .22 + edge * .8) * scan + vec3(2.6,.35,.12) * m.g * (.6 + .5 * sin(uTime * 6.)); gl_FragColor = vec4(c, 1.); }' })));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.35, 2.2, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.05, 0.09), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = -1.5; holo.add(beam); const rings = [1.7, 2].map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 5, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 1, 1.5) })); m.rotation.x = 1.3 + i * 0.5; holo.add(m); return m; });
  return {
    scene, eye: V(0, 4.25, -31.6),
    /** charge lights the weapons, open wakes the commander. Both 0 to 1. */
    update(t: number, dt: number, charge: number, open: number) {
      const flick = 0.85 + 0.15 * Math.sin(t * 31); coilMat.color.setRGB(0.3, 1.7, 3).multiplyScalar(0.05 + charge * flick);
      for (const { a, i } of crew) if (a !== boss) a.act(dt, { yell: Math.max(0, Math.sin(t * 0.9 + i)) * 0.5 });
      boss.act(dt, { eye: open * (0.9 + 0.1 * Math.sin(t * 40)) }); red.intensity = open * 5; holoLight.intensity = 12 + 3 * Math.sin(t * 13); hu.uTime.value = t; holo.children[0].rotation.y = 1.4 + t * 0.4; rings.forEach((r, i) => { r.rotation.z = t * (i ? -0.7 : 0.5); });
    },
  };
}

/** The last person standing: long coat, armour, two guns on the back, one in the hands. Looks along -Z. */
export function createHero(env: THREE.Texture) {
  const g = new THREE.Group(), std = (c: number, r: number, m: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMap: env, envMapIntensity: 1.1 }), cloth = std(0x17151d, 0.75, 0.05), plate = std(0x24262e, 0.42, 0.85), skin = std(0x8d6048, 0.6, 0);
  const add = (parent: THREE.Object3D, m: THREE.Material, l: THREE.BufferGeometry[]) => { const x = new THREE.Mesh(merge(l.map(p => { p.deleteAttribute('uv'); return p; })), m); parent.add(x); return x; };
  const oval = (x: number, y: number, z: number, a: number, b: number, c: number) => new THREE.SphereGeometry(1, 20, 14).scale(a, b, c).translate(x, y, z);
  add(g, cloth, [...[-1, 1].flatMap(s => [limb([[s * 0.11, 0.95, 0], [s * 0.15, 0.52, -0.04], [s * 0.17, 0.12, 0.03]], 0.1, 0.07, 12), oval(s * 0.175, 0.055, -0.05, 0.065, 0.06, 0.15)]), oval(0, 1.02, 0, 0.18, 0.15, 0.13), oval(0, 1.28, 0, 0.215, 0.27, 0.145)]);
  add(g, plate, [...[-1, 1].flatMap(s => [oval(s * 0.25, 1.465, 0, 0.085, 0.045, 0.09), oval(s * 0.15, 0.5, -0.06, 0.07, 0.1, 0.06), limb([[s * 0.172, 0.42, -0.03], [s * 0.178, 0.14, 0]], 0.082, 0.07, 10)]), box(0.3, 0.1, 0.05, 0, 1.4, -0.125), box(0.26, 0.08, 0.05, 0, 1.28, -0.135), box(0.22, 0.07, 0.05, 0, 1.18, -0.125), box(0.3, 0.045, 0.24, 0, 1.0, 0)]);
  add(g, cloth, [-1, 1].map(s => limb(s > 0 ? [[0.26, 1.42, 0], [0.31, 1.13, -0.03], [0.14, 1.07, -0.25]] : [[-0.26, 1.42, 0], [-0.27, 1.14, -0.17], [-0.03, 1.1, -0.48]], 0.068, 0.045, 10)));
  const head = new THREE.Group(); head.position.set(0, 1.62, -0.01); g.add(head);
  add(head, skin, [oval(0, 0.07, -0.012, 0.085, 0.115, 0.1), limb([[0, -0.08, 0.01], [0, 0.0, 0]], 0.05, 0.05, 10)]);
  add(head, cloth, [blob(v => { v.set(v.x * 0.118, v.y * 0.15 + 0.085, v.z * 0.135 + 0.018); if (v.z < -0.055 && v.y < 0.16) v.z = -0.05; }, 26, 18), oval(0, -0.075, 0.03, 0.15, 0.055, 0.125)]);
  add(head, plate, [oval(0, 0.012, -0.062, 0.07, 0.045, 0.055)]); add(head, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.7, 2.3) }), [box(0.13, 0.014, 0.02, 0, 0.088, -0.108)]);
  const tube = (r: number, l: number, x: number, y: number, z: number) => { const c = new THREE.CylinderGeometry(r, r, l, 12); c.rotateX(Math.PI / 2); c.translate(x, y, z); return c; };
  const gun = new THREE.Group(); gun.position.set(0.02, 1.13, -0.33); gun.rotation.set(-0.05, 0.42, 0.1); g.add(gun); add(gun, plate, [tube(0.02, 0.62, 0, 0.03, -0.36), tube(0.018, 0.5, 0, -0.012, -0.32), box(0.05, 0.085, 0.27, 0, 0, 0.03), box(0.042, 0.07, 0.22, 0, -0.04, 0.24)]); const pump = add(gun, cloth, [tube(0.033, 0.15, 0, -0.012, -0.3)]); add(gun, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.5, 1.8) }), [box(0.004, 0.007, 0.17, -0.027, 0.02, 0.03), box(0.004, 0.007, 0.17, 0.027, 0.02, 0.03)]);
  const pack = new THREE.Group(); pack.position.set(0, 1.28, 0.2); g.add(pack); add(pack, plate, [...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.283; const c = new THREE.CylinderGeometry(0.014, 0.014, 0.75, 8); c.translate(Math.cos(a) * 0.043, 0.12, Math.sin(a) * 0.043); c.rotateZ(0.62); return c; }), (() => { const c = new THREE.CylinderGeometry(0.075, 0.075, 0.25, 14); c.translate(0, -0.35, 0); c.rotateZ(0.62); return c; })(), (() => { const c = new THREE.CylinderGeometry(0.015, 0.02, 1.35, 8); c.translate(0, 0.08, 0.05); c.rotateZ(-0.62); return c; })(), (() => { const c = new THREE.BoxGeometry(0.05, 0.45, 0.07); c.translate(0, -0.4, 0.05); c.rotateZ(-0.62); return c; })()]);
  const wind = { value: 0 }, coatMat = new THREE.MeshStandardMaterial({ color: 0x1a1620, roughness: 0.62, metalness: 0.08, side: THREE.DoubleSide, envMap: env }); coatMat.onBeforeCompile = s => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hang = clamp(1.12 - position.y, 0., 1.); transformed.z += hang * hang * (.34 + .16 * sin(uT * 4.2 + position.x * 7. + position.y * 5.)); transformed.x += hang * hang * (.22 + .12 * sin(uT * 3.1 + position.y * 6. + position.x * 3.));'); };
  const coat = new THREE.CylinderGeometry(0.215, 0.36, 0.98, 40, 16, true, 0.62 - Math.PI, Math.PI * 2 - 1.24); coat.translate(0, 0.72, 0.015); coat.scale(1, 1, 0.86); g.add(new THREE.Mesh(coat, coatMat));
  return { root: g, head, update(t: number, rack: number, look: number) { wind.value = t; pump.position.z = Math.sin(Math.min(1, Math.max(0, rack)) * Math.PI) * 0.12; g.position.y = 0; g.scale.y = 1 + Math.sin(t * 1.7) * 0.004; head.rotation.x = look; } };
}
