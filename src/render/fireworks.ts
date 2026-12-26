import * as THREE from 'three';
import { CREATURES } from '../data/creatures';
import { HOLE } from '../data/guns';
import { isSupported, type Game, type GameEvent } from '../sim/game';
import type { Settings } from '../ui/settings';
import { Bolts } from './bolts';
import { createFire, createStreaks, GREEN, puffMap } from './fire';
import { merge } from './geo';
import { NOISE } from './glsl';
import type { Post } from './post';
import { NO_REFLECT, type World } from './scene';

type P = { x: number; y: number; z: number };
const rand = (a: number, b: number) => a + Math.random() * (b - a), clamp = (x: number) => Math.max(0, Math.min(1, x)), smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

/** Soft lights, placed afresh every frame. */
export class Glows {
  private n = 0; private pos: THREE.BufferAttribute; private info: THREE.BufferAttribute; readonly points: THREE.Points; readonly mat: THREE.ShaderMaterial;
  constructor(scene: THREE.Object3D, readonly max: number) {
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3); this.info = new THREE.BufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('position', this.pos); g.setAttribute('aI', this.info); g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 700 } }, vertexShader: 'attribute vec4 aI; uniform float uH; varying vec3 c; void main(){ c = aI.rgb; vec4 mv = viewMatrix * vec4(position, 1.); mv.xyz -= normalize(mv.xyz) * min(.4, aI.w * .3); gl_Position = projectionMatrix * mv; gl_PointSize = min(900., aI.w * uH / max(.2, -mv.z)); }', fragmentShader: 'varying vec3 c; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float f = 1. - r; gl_FragColor = vec4(c * (f * f * .35 + pow(f, 7.) * 1.6), 1.); }' });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.layers.set(NO_REFLECT); scene.add(this.points);
  }
  clear() { this.n = 0; }
  add(p: P, size: number, c: THREE.Color, k = 1) { if (this.n >= this.max) return; this.pos.setXYZ(this.n, p.x, p.y, p.z); this.info.setXYZW(this.n++, c.r * k, c.g * k, c.b * k, size); }
  done() { this.points.geometry.setDrawRange(0, this.n); this.pos.needsUpdate = this.info.needsUpdate = true; }
}

/** A black ball, the burning ring around it, and the light of the ring's far side bent up over the top. */
function holeModel(scene: THREE.Scene) {
  const group = new THREE.Group(), u = { uT: { value: 0 }, uK: { value: 1 } }; group.visible = false; scene.add(group);
  const add = (geo: THREE.BufferGeometry, frag: string, extra: Partial<THREE.ShaderMaterialParameters> = {}) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec3 p, w; void main(){ p = position; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `${NOISE} varying vec3 p, w; uniform float uT, uK; ${frag}`, ...extra })); group.add(m); return m; };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.9, 28, 20), new THREE.MeshBasicMaterial({ color: 0, fog: false })); group.add(ball);
  const disc = add(new THREE.RingGeometry(1.15, 4.7, 72, 3), `void main(){ float r = length(p.xy) / 4.7, a = atan(p.y, p.x), t = uT * 2.4 / pow(r, 1.5); float n = fbm(vec3(cos(a - t) * 3., sin(a - t) * 3., r * 15.)), fine = vnoise(vec3(cos(a - t * 1.05) * 5., sin(a - t * 1.05) * 5., r * 26.)); float edge = smoothstep(.245, .3, r) * smoothstep(1., .5, r); vec3 c = mix(vec3(1.1,.16,.02), vec3(2.7,1.5,.7), smoothstep(.7, .26, r)); gl_FragColor = vec4(c * edge * smoothstep(.28, .64, n) * (.55 + .8 * fine) * (1. - .55 * cos(a)) * uK, 1.); }`);
  const halo = add(new THREE.PlaneGeometry(6.4, 6.4), `void main(){ float r = length(p.xy), a = atan(p.y, p.x); float n = fbm(vec3(cos(a - uT * 1.6) * 2.2, sin(a - uT * 1.6) * 2.2, r * 2.)); float up = .5 + .5 * sin(a), thin = exp(-pow((r - .985) / .035, 2.)), wide = smoothstep(1.08, 1.2, r) * smoothstep(mix(1.45, 2.05, up), 1.2, r) * smoothstep(.25, .62, n); gl_FragColor = vec4((vec3(3.4,2.3,1.3) * thin + mix(vec3(1.5,.32,.05), vec3(2.6,1.35,.6), smoothstep(1.7, 1.1, r)) * wide * (.25 + .95 * up) * (1. - .4 * cos(a))) * uK, 1.); }`);
  // Dust falling in on spirals.
  const n = 260, seed = new Float32Array(n * 3).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'uniform float uT, uK; varying float f; void main(){ float t = fract(position.x + uT * (.35 + position.y * .4)), r = mix(9.5, .9, pow(t, .6)), a = position.z * 40. + 9. / (r * .4 + .6); vec3 q = vec3(cos(a) * r, (position.y - .5) * r * .75, sin(a) * r); f = smoothstep(0., .25, t) * uK; vec4 mv = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(34. / -mv.z, 1., 7.); }', fragmentShader: 'varying float f; void main(){ gl_FragColor = vec4(vec3(3.2,1.5,.6) * f * smoothstep(.5, .1, length(gl_PointCoord - .5)), 1.); }' })); dust.frustumCulled = false; dust.layers.set(NO_REFLECT); group.add(dust);
  return { group, u, disc, halo };
}

export function rocketModel(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group(), tube = (r1: number, r2: number, len: number, z: number) => new THREE.CylinderGeometry(r1, r2, len, 14).rotateX(Math.PI / 2).translate(0, 0, z), fin = (a: number) => new THREE.BoxGeometry(0.012, 0.11, 0.14).translate(0, 0.075, -0.24).rotateZ(a);
  g.add(new THREE.Mesh(merge([tube(0.002, 0.056, 0.15, 0.3)]), new THREE.MeshStandardMaterial({ color: 0xa81d16, roughness: 0.35, metalness: 0.3, envMap: env })), new THREE.Mesh(merge([tube(0.056, 0.056, 0.46, 0), tube(0.036, 0.05, 0.07, -0.26), ...[0, 1, 2, 3].map(i => fin(i * Math.PI / 2))]), new THREE.MeshStandardMaterial({ color: 0x3a3d34, roughness: 0.45, metalness: 0.6, envMap: env }))); g.visible = false; return g;
}

export function createFireworks(renderer: THREE.WebGLRenderer, world: World, env: THREE.Texture, post: Post) {
  const { scene, muzzle: light } = world, map = puffMap(renderer);
  const fire = createFire(scene, 260, map), green = createFire(scene, 150, map, GREEN), glows = new Glows(scene, 90), bolts = new Bolts(scene, 700, true);
  const embers = createStreaks(scene, 260, new THREE.MeshBasicMaterial({ color: C(7, 2.4, 0.5) }), 11, 0.045), sparks = createStreaks(scene, 160, new THREE.MeshBasicMaterial({ color: C(0.8, 6, 1.2) }), 9, 0.05), blue = createStreaks(scene, 160, new THREE.MeshBasicMaterial({ color: C(1.6, 4, 9) }), 9, 0.05), chunks = createStreaks(scene, 90, new THREE.MeshStandardMaterial({ color: 0x24222a, roughness: 0.85, emissive: 0x1a0601 }), 17, 0.008);
  for (const s of [fire, green]) s.points.layers.set(NO_REFLECT);

  // Burnt marks on the roof, still glowing at first.
  const markN = 26, markGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), markAge = new THREE.InstancedBufferAttribute(new Float32Array(markN * 2).fill(99), 2); markGeo.setAttribute('aA', markAge);
  const marks = new THREE.InstancedMesh(markGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'attribute vec2 aA; varying vec2 v, a; void main(){ v = position.xz * 2.; a = aA; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `${NOISE} varying vec2 v, a; void main(){ float r = length(v), t = atan(v.y, v.x), ray = fbm(vec3(cos(t) * 3.4 + a.y, sin(t) * 3.4, r * 1.2)), k = smoothstep(1., .15, r + (ray - .45) * 1.3); if (k < .02) discard; float n = fbm(vec3(v * 7., a.y)); vec3 hot = (a.y < .5 ? vec3(4.,.7,.08) : vec3(.3,3.2,.5)) * smoothstep(.5, .72, n) * k * exp(-a.x * .9); gl_FragColor = vec4(vec3(.006,.005,.008) + hot, k * .9 * smoothstep(40., 25., a.x)); }` }), markN); marks.frustumCulled = false; marks.layers.set(NO_REFLECT); scene.add(marks); let markNext = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < markN; i++) marks.setMatrixAt(i, m4.makeScale(0, 0, 0));
  const mark = (p: P, size: number, kind: 0 | 1) => { if (!isSupported(p.x, p.z) || p.y > size * 0.5 || p.y < -0.5) return; const i = markNext++ % markN; marks.setMatrixAt(i, m4.compose(a.set(p.x, 0.014 + i * 0.0003, p.z), q.setFromAxisAngle(Y, Math.random() * 7), s3.set(size, 1, size))); marks.instanceMatrix.needsUpdate = true; markAge.setXY(i, 0, kind); };

  // The rail beam: a white-hot line that swells and thins out.
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const beams = [0, 1].map(() => { const u = { uA: { value: 1 }, uL: { value: 1 } }, m = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec3 n, e; varying float z; void main(){ z = position.z; vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: `${NOISE} varying vec3 n, e; varying float z; uniform float uA, uL; void main(){ float f = abs(dot(normalize(n), normalize(e))), k = vnoise(vec3(z * uL * 1.7, uA * 5., 3.)); float gone = smoothstep(uA * 1.25 - .3, uA * 1.25 + .1, k * .8 + .2); gl_FragColor = vec4((vec3(.25,.9,2.6) * f + vec3(5.,7.,10.) * pow(f, 5.) * (1. - uA)) * gone * (1. - uA), 1.); }` })); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, u, a: new THREE.Vector3(), b: new THREE.Vector3(), t: 9 }; }); let beamNext = 0;

  const rockets = Array.from({ length: 6 }, () => { const g = rocketModel(env); scene.add(g); return g; }), orbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: C(2.4, 6.5, 2.2) }), 24); orbs.count = 0; orbs.frustumCulled = false; scene.add(orbs);
  const holes = [holeModel(scene), holeModel(scene)], offsets = new Map<number, THREE.Vector3>();
  const flashes: { p: THREE.Vector3; size: number; c: THREE.Color; t: number; life: number; k: number }[] = []; const flash = (p: P, size: number, c: THREE.Color, life: number, k = 0.7) => { if (flashes.length > 14) flashes.shift(); flashes.push({ p: new THREE.Vector3(p.x, p.y, p.z), size, c, t: 0, life, k }); };
  const arcs: { from: THREE.Vector3; links: THREE.Vector3[]; t: number }[] = [], wave = { p: new THREE.Vector3(), t: 9, size: 1, power: 0 };
  const BLUE = C(1.1, 3, 8), PALE = C(4, 6, 10), HOT = C(6, 3.2, 1.2), LIME = C(0.6, 4.4, 0.9), AMBER = C(4.5, 1.7, 0.4);
  const shine = (p: P, c: number, power: number, fade: number, set: Settings) => { light.pos.set(p.x, Math.max(0.6, p.y), p.z); light.color.set(c); light.power = set.flashes ? power : power * 0.12; light.fade = fade; };
  let time = 0, arcing = 9;

  const explode = (p: P, k: number, set: Settings, bright = 1) => {
    const grounded = isSupported(p.x, p.z) && p.y < 2;
    for (let i = 0; i < 17; i++) { d.set(rand(-1, 1), rand(-0.25, 1), rand(-1, 1)).normalize(); fire.add(a.set(p.x, p.y, p.z).addScaledVector(d, rand(0.1, 0.9) * k), b.copy(d).multiplyScalar(rand(2, 9) * k), rand(1.3, 2.7) * k, rand(0.6, 1.25), rand(0.75, 1.15), 2.2); }
    for (let i = 0; i < 6; i++) fire.add(a.set(p.x + rand(-1, 1) * k, p.y + rand(0.2, 1.4) * k, p.z + rand(-1, 1) * k), b.set(rand(-1, 1), rand(1.4, 3.4), rand(-1, 1)), rand(2, 3.4) * k, rand(1.8, 2.8), 0.22, 1.1);
    if (grounded) for (let i = 0; i < 11; i++) { const t = i / 11 * 6.28 + rand(0, 0.4); fire.add(a.set(p.x + Math.cos(t) * 0.7, 0.35, p.z + Math.sin(t) * 0.7), b.set(Math.cos(t) * rand(9, 14), 0.5, Math.sin(t) * rand(9, 14)).multiplyScalar(k), rand(0.9, 1.6), rand(0.6, 1.1), 0.05, 0.3); }
    for (let i = 0; i < 44; i++) embers.add(a.set(p.x, p.y, p.z), b.set(rand(-1, 1), rand(-0.1, 1.3), rand(-1, 1)).normalize().multiplyScalar(rand(5, 21) * k), rand(0.012, 0.034), rand(0.4, 1.5));
    for (let i = 0; i < 14; i++) chunks.add(a.set(p.x, Math.max(0.2, p.y), p.z), b.set(rand(-1, 1), rand(0.4, 1.6), rand(-1, 1)).multiplyScalar(rand(4, 11) * k), rand(0.03, 0.12), rand(1, 2.2));
    if (set.flashes) flash(p, 11 * k, HOT, 0.1, 0.6 * bright); flash(p, 7 * k, AMBER, 0.45, 0.2 * bright); mark(p, 5.4 * k, 0); shine(p, 0xff8a3a, 19 * k * bright, 5.5, set); wave.p.set(p.x, p.y, p.z); wave.t = 0; wave.size = 9 * k; wave.power = 1;
  };

  return {
    events(events: GameEvent[], muzzle: THREE.Vector3, set: Settings) {
      for (const e of events) {
        if (e.type === 'blast') {
          if (e.gun === 'rocket') explode(e.pos, 1, set);
          else if (e.gun === 'plasma') {
            for (let i = 0; i < 5; i++) green.add(a.set(e.pos.x, e.pos.y, e.pos.z), b.set(rand(-3, 3), rand(0, 3.5), rand(-3, 3)), rand(0.4, 0.95), rand(0.3, 0.6), 1.1, 1.5);
            for (let i = 0; i < 9; i++) sparks.add(a.set(e.pos.x, e.pos.y, e.pos.z), b.set(rand(-5, 5), rand(0, 6), rand(-5, 5)), rand(0.008, 0.02), rand(0.2, 0.6)); flash(e.pos, 2.6, LIME, 0.14); mark(e.pos, 1.5, 1); shine(e.pos, 0x50ff70, 3.4, 12, set);
          } else { explode(e.pos, 1.35, set, 0.45); if (set.flashes) flash(e.pos, 20, PALE, 0.2, 0.28); wave.size = 17; wave.power = 1.6; for (let i = 0; i < 50; i++) blue.add(a.set(e.pos.x, e.pos.y, e.pos.z), b.set(rand(-1, 1), rand(-0.4, 1), rand(-1, 1)).normalize().multiplyScalar(rand(9, 26)), rand(0.015, 0.035), rand(0.3, 1)); }
        } else if (e.type === 'opened') { if (set.flashes) flash(e.pos, 9, PALE, 0.12); wave.p.set(e.pos.x, e.pos.y, e.pos.z); wave.t = 0; wave.size = 6; wave.power = -1.3; shine(e.pos, 0xc080ff, 8, 6, set); }
        else if (e.type === 'arc') {
          arcs.length = 0; arcs.push({ from: muzzle.clone(), links: e.links.map(l => new THREE.Vector3(l.x, l.y, l.z)), t: 0 }); arcing = 0; const l = e.links[0], end = e.links[e.links.length - 1];
          for (const p of e.links) if (Math.random() < 0.6) for (let i = 0; i < 3; i++) blue.add(a.set(p.x, p.y, p.z), b.set(rand(-4, 4), rand(0, 5), rand(-4, 4)), rand(0.007, 0.016), rand(0.15, 0.5)); shine(Math.random() < 0.5 ? l : end, 0x60a0ff, rand(2, 4.5), 14, set);
        } else if (e.type === 'fired' && e.gun === 'railgun') {
          const end = e.ends[0]; if (!end) continue; const r = beams[beamNext++ % 2]; r.a.copy(muzzle); r.b.set(end.pos.x, end.pos.y, end.pos.z); r.t = 0; flash(a.copy(muzzle).lerp(r.b, Math.min(0.5, 2.2 / muzzle.distanceTo(r.b))), 3.4, BLUE, 0.22, 0.5); wave.p.copy(a); wave.t = 0; wave.size = 5; wave.power = 0.9; if (end.surface === 'floor' || end.surface === 'cover') { for (let i = 0; i < 30; i++) blue.add(r.b, b.set(rand(-7, 7), rand(1, 10), rand(-7, 7)), rand(0.01, 0.025), rand(0.3, 0.9)); mark(end.pos, 1.8, 0); flash(end.pos, 5, PALE, 0.16); }
        } else if (e.type === 'fired' && e.gun === 'rocket') for (let i = 0; i < 5; i++) fire.add(a.copy(muzzle), b.set(rand(-1, 1), rand(0, 1), rand(-1, 1)), rand(0.25, 0.5), rand(0.3, 0.6), 0.5, 0.8);
        else if (e.type === 'killed' && e.gun === 'plasma') for (let i = 0; i < 8; i++) green.add(a.set(e.pos.x + rand(-0.4, 0.4), e.pos.y + rand(0.2, 1.5), e.pos.z + rand(-0.4, 0.4)), b.set(rand(-1.5, 1.5), rand(1, 3), rand(-1.5, 1.5)), rand(0.5, 1.1), rand(0.4, 0.9), 0.9, 2);
        else if (e.type === 'killed' && e.gun === 'lightning') for (let i = 0; i < 14; i++) blue.add(a.set(e.pos.x, e.pos.y + 1, e.pos.z), b.set(rand(-6, 6), rand(0, 7), rand(-6, 6)), rand(0.01, 0.02), rand(0.2, 0.7));
      }
    },
    update(g: Game, dt: number, camera: THREE.PerspectiveCamera, height: number, muzzle: THREE.Vector3) {
      time += dt; const uH = height / (2 * Math.tan(camera.fov * Math.PI / 360)); fire.mat.uniforms.uH.value = green.mat.uniforms.uH.value = glows.mat.uniforms.uH.value = uH; glows.clear();
      // Things in flight. They leave the barrel, then slide onto the line of the aim.
      let r = 0, o = 0; const seen = new Set<number>();
      for (const s of g.shells) {
        seen.add(s.id); let off = offsets.get(s.id); if (!off) offsets.set(s.id, off = new THREE.Vector3(muzzle.x - s.pos.x + s.vel.x * s.age, muzzle.y - s.pos.y + s.vel.y * s.age, muzzle.z - s.pos.z + s.vel.z * s.age)); a.set(s.pos.x, s.pos.y, s.pos.z).addScaledVector(off, Math.exp(-s.age * 9)); d.set(s.vel.x, s.vel.y, s.vel.z); const v = d.length(); d.divideScalar(v);
        if (s.gun === 'rocket') { const m = rockets[r++]; if (!m) continue; m.visible = true; m.position.copy(a); m.quaternion.setFromUnitVectors(Z, d); m.rotateZ(time * 9); b.copy(a).addScaledVector(d, -0.36); glows.add(b, 1.5, AMBER, 1.1 + Math.random() * 0.6); glows.add(b, 0.5, HOT, 1.6); for (let i = 0; i < Math.min(5, v * dt / 0.17); i++) { s3.copy(b).addScaledVector(d, -Math.random() * v * dt); fire.add(s3, q3.copy(d).multiplyScalar(-2).add(s3b.set(rand(-0.4, 0.4), rand(-0.2, 0.5), rand(-0.4, 0.4))), rand(0.18, 0.34), rand(0.5, 1.2), 0.3, 0.5); } }
        else if (s.gun === 'plasma') { if (o >= 24) continue; const w = 0.085 * (1 + 0.15 * Math.sin(time * 60 + s.id)); orbs.setMatrixAt(o++, m4.compose(a, q.setFromUnitVectors(Z, d), s3.set(w, w, w * 2.2))); glows.add(a, 0.95, LIME, 0.9); if (Math.random() < dt * 40) green.add(a, b.copy(d).multiplyScalar(4), 0.17, 0.28, 0.9, 0.4); }
        else { glows.add(a, 1.7, AMBER, 1.2); glows.add(a, 0.4, PALE, 1.5); if (Math.random() < dt * 60) fire.add(a, b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)), 0.3, 0.3, 0.8, 0); }
      }
      for (const id of offsets.keys()) if (!seen.has(id)) offsets.delete(id); for (; r < rockets.length; r++) rockets[r].visible = false; orbs.count = o; orbs.instanceMatrix.needsUpdate = true;

      if (dt > 0) {
        bolts.clear(); arcing += dt;
        for (const x of arcs) { x.t += dt; if (x.t > 0.13) continue; const k = 1 - x.t / 0.2; let from = muzzle; x.links.forEach((l, i) => { const w = 0.02 * k * (1 + l.distanceTo(camera.position) / 9); bolts.add(from, l, w, 0.05, PALE, 12, 0.16); bolts.add(from, l, w * 0.6, 0.09, BLUE, 9, 0.1); glows.add(l, 1.3, BLUE, 0.2 + Math.random() * 0.3); from = l; }); glows.add(muzzle, 0.35, BLUE, 0.4); }
        let n = 0; for (const c of g.creatures) {
          const s = CREATURES[c.kind];
          if (c.stun && n++ < 7) for (let i = 0; i < 2; i++) { const t = Math.random() * 7, y = rand(0.1, 0.9) * s.height; bolts.add(a.set(c.pos.x + Math.cos(t) * s.radius, c.pos.y + y, c.pos.z + Math.sin(t) * s.radius), b.set(c.pos.x + Math.cos(t + 1.6) * s.radius * 1.1, c.pos.y + clamp(y / s.height + rand(-0.4, 0.4)) * s.height, c.pos.z + Math.sin(t + 1.6) * s.radius * 1.1), 0.011, 0.22, BLUE, 5); }
          if (c.burn) { if (Math.random() < dt * 26) green.add(a.set(c.pos.x + rand(-1, 1) * s.radius * 0.8, c.pos.y + rand(0.15, 0.95) * s.height, c.pos.z + rand(-1, 1) * s.radius * 0.8), b.set(rand(-0.3, 0.3), 1.2, rand(-0.3, 0.3)), rand(0.28, 0.62), rand(0.35, 0.7), 1, 3); if (n < 12) glows.add(a.set(c.pos.x, c.pos.y + s.height * 0.55, c.pos.z), s.height * 1.3, LIME, 0.14 + 0.05 * Math.sin(time * 23 + c.id)); }
        }
        for (const x of beams) {
          x.t += dt; const k = x.t / 0.75; x.m.visible = k < 1; if (k >= 1) continue; d.copy(x.b).sub(x.a); const len = d.length(); d.divideScalar(len); x.m.position.copy(x.a); x.m.quaternion.setFromUnitVectors(Z, d); const w = 0.05 + 0.11 * k; x.m.scale.set(w, w, len); x.u.uA.value = k; x.u.uL.value = len;
          // The air it tore through, still turning.
          a.set(0, 1, 0).cross(d).normalize(); b.copy(d).cross(a); const c = tint.copy(BLUE).multiplyScalar((1 - k) ** 1.5 * 1.1), wide = 0.12 + 0.6 * Math.sqrt(k), reach = Math.min(len, 46), N = 130; for (let i = 0; i <= N; i++) { const z = i / N * reach, t = z * 3.1 + time * 2, y = wide * Math.min(1, z / 2.5); s3.copy(x.a).addScaledVector(d, z).addScaledVector(a, Math.cos(t) * y).addScaledVector(b, Math.sin(t) * y); if (i) bolts.bar(s3b, s3, 0.016, c); s3b.copy(s3); }
          if (k < 0.45) for (let i = 0; i < 5; i++) { const z = Math.random() * reach * 0.8; bolts.add(s3.copy(x.a).addScaledVector(d, z), s3b.copy(x.a).addScaledVector(d, z + rand(2, 5)), 0.02 * (1 - k), 0.12, PALE, 7, 0.2); }
        }
        bolts.done();
        for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; f.t += Math.max(dt, 0.008); if (f.t >= f.life) flashes.splice(i, 1); }
        for (let i = 0; i < markN; i++) markAge.setX(i, markAge.getX(i) + dt); markAge.needsUpdate = true;
      }
      for (const f of flashes) glows.add(f.p, f.size * (0.7 + 0.5 * f.t / f.life), f.c, f.k * (1 - f.t / f.life) ** 2); glows.done();
      for (const s of [fire, green, embers, sparks, blue, chunks]) s.update(dt);

      const spot = (p: P, out: THREE.Vector4, size: number, power: number) => { a.set(p.x, p.y, p.z); const far = a.distanceTo(camera.position); a.project(camera); if (a.z > 1 || a.z < -1) { out.set(0, 0, 0, 0); return; } out.set(a.x * 0.5 + 0.5, a.y * 0.5 + 0.5, size / far / (2 * Math.tan(camera.fov * Math.PI / 360)), power); };
      holes.forEach((m, i) => {
        const h = g.holes[i]; m.group.visible = !!h; if (!h) { post.lens[i].set(0, 0, 0, 0); return; }
        const open = 1 - (1 - clamp(h.age / 0.45)) ** 3, left = HOLE.seconds - h.age, shut = left < 0.32 ? smooth(left / 0.32) : 1, throb = 1 + 0.05 * Math.sin(time * 11) * clamp(h.age / 2), k = Math.max(0.001, open * shut * throb * (1 + 0.18 * smooth(h.age / HOLE.seconds)));
        m.group.position.set(h.pos.x, h.pos.y, h.pos.z); m.group.scale.setScalar(k); m.halo.quaternion.copy(camera.quaternion);
        // The ring always tips a little toward the eye, so it crosses in front as a thin band.
        const ex = camera.position.x - h.pos.x, ez = camera.position.z - h.pos.z; m.disc.rotation.set(-Math.PI / 2 + 0.115 - Math.atan2(camera.position.y - h.pos.y, Math.hypot(ex, ez)), Math.atan2(ex, ez), 0, 'YXZ'); m.disc.rotateOnWorldAxis(AHEAD.set(ex, 0, ez).normalize(), 0.13); m.u.uT.value = time; m.u.uK.value = 0.85 + (1 - shut) * 3; spot(h.pos, post.lens[i], 1.7 * k, 0); shineHole(light, h.pos, 3.2 * open);
        if (Math.random() < dt * 14 && isSupported(h.pos.x, h.pos.z)) { const t = Math.random() * 7, w = rand(3, 6); fire.add(a.set(h.pos.x + Math.cos(t) * w, 0.25, h.pos.z + Math.sin(t) * w), b.set(-Math.cos(t) * 7 - Math.sin(t) * 5, 2.4, -Math.sin(t) * 7 + Math.cos(t) * 5), rand(0.5, 1), rand(0.5, 0.8), 0.05, 1); }
      });
      wave.t += dt; const w = wave.t / 0.42; if (w < 1) spot(wave.p, post.shock, wave.size * (wave.power < 0 ? 1 - w : Math.sqrt(w)), wave.power * (1 - w) ** 1.5); else post.shock.set(0, 0, 0, 0);
    },
    get arcing() { return arcing < 0.16; },
    /** For the giant: dust from fallen walls, a light where something opens, the roof struck, the roof burnt by its stare. */
    dust(p: THREE.Vector3, vel: THREE.Vector3, size: number, life: number) { fire.add(p, vel, size, life, -1, 0.3); },
    flare(p: THREE.Vector3, size: number, set: Settings) { if (set.flashes) flash(p, size, HOT, 0.16, 0.5); flash(p, size * 0.6, AMBER, 0.6, 0.2); },
    /** Something bursts inside it. */
    rupture(p: THREE.Vector3, size: number, set: Settings) { for (let i = 0; i < 5; i++) { d.set(rand(-1, 1), rand(-0.3, 1), rand(0.1, 1)).normalize(); fire.add(a.copy(p).addScaledVector(d, size * rand(0.1, 0.5)), b.copy(d).multiplyScalar(size * rand(0.8, 2.4)), size * rand(0.6, 1.1), rand(0.7, 1.5), rand(0.8, 1.15), 5); } if (set.flashes) flash(p, size * 2.6, HOT, 0.12, 0.6); flash(p, size * 1.8, AMBER, 0.5, 0.25); },
    /** Where it came down: a fire you see over the roofs. */
    pyre(p: THREE.Vector3, set: Settings) {
      for (let i = 0; i < 46; i++) { const k = Math.random(), wide = 95 * (1 - k * 0.75); fire.add(a.set(p.x + rand(-wide, wide), p.y + k * 60, p.z + rand(-20, 60)), b.set(rand(-26, 26) * (1 + k), 60 + k * 250, rand(-6, 20)), rand(34, 58) * (1 + k * 0.5), rand(1.8, 3.4) + k, rand(0.75, 1.2), 9); }
      if (set.flashes) flash(d.set(p.x, p.y + 70, p.z), 560, HOT, 0.3, 0.5); flash(d.set(p.x, p.y + 80, p.z), 520, AMBER, 3.6, 0.36);
    },
    slam(p: THREE.Vector3, set: Settings) {
      for (let i = 0; i < 20; i++) { const t = i / 20 * 6.28 + rand(0, 0.3), v = rand(7, 15); fire.add(a.set(p.x + Math.cos(t) * 1.6, 0.4, p.z + Math.sin(t) * 1.6), b.set(Math.cos(t) * v, rand(0.4, 2.4), Math.sin(t) * v), rand(1.1, 2.3), rand(0.8, 1.7), -1, 0.5); }
      for (let i = 0; i < 40; i++) { const t = rand(0, 6.28), v = rand(2, 11); chunks.add(a.set(p.x + Math.cos(t), 0.2, p.z + Math.sin(t)), b.set(Math.cos(t) * v, rand(4, 15), Math.sin(t) * v), rand(0.04, 0.24), rand(1, 2.4)); }
      for (let i = 0; i < 26; i++) embers.add(a.set(p.x, 0.2, p.z), b.set(rand(-9, 9), rand(2, 12), rand(-9, 9)), rand(0.012, 0.03), rand(0.3, 0.9)); mark(p, 6.5, 0); shine(p, 0xffa060, 7, 9, set); wave.p.set(p.x, 0.6, p.z); wave.t = 0; wave.size = 9; wave.power = 1.1;
    },
    scorch(p: THREE.Vector3, set: Settings) {
      for (let i = 0; i < 5; i++) embers.add(a.set(p.x + rand(-0.4, 0.4), 0.1, p.z + rand(-0.4, 0.4)), b.set(rand(-7, 7), rand(3, 13), rand(-7, 7)), rand(0.012, 0.035), rand(0.3, 1)); fire.add(a.set(p.x + rand(-0.6, 0.6), 0.35, p.z + rand(-0.6, 0.6)), b.set(rand(-1.5, 1.5), rand(2, 5), rand(-1.5, 1.5)), rand(0.9, 1.7), rand(0.5, 0.9), 1, 2.4); if (Math.random() < 0.28) mark(p, 3.4, 0); shine(p, 0xff6a24, 4.5, 7, set);
    },
  };
}
const AHEAD = new THREE.Vector3(), q3 = new THREE.Vector3(), s3b = new THREE.Vector3(), tint = new THREE.Color();
const shineHole = (l: World['muzzle'], p: P, power: number) => { if (l.power > power) return; l.pos.set(p.x, p.y, p.z); l.color.setRGB(1, 0.5, 0.2); l.power = power; l.fade = 10; };
