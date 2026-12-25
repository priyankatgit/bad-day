import * as THREE from 'three';
import { alloy } from '../cinema/aliens';
import { glow } from '../cinema/space';
import { NOISE } from './glsl';
import { blob, limb, merge, sinew } from './geo';

type V3 = [number, number, number];
const plain = (l: THREE.BufferGeometry[]) => merge(l.map(g => { g.deleteAttribute('uv'); return g; }));
/** How far along each tube a point is, kept for the light that runs through it. */
const vein = (p: V3[], r: number) => sinew(p, p.map((_, i) => r * (1 - 0.5 * i / (p.length - 1))), 6);
/** Where the lances end, left and right. */
export const TIPS = [-1, 1].map(s => new THREE.Vector3(s * 2.62, -0.94, -4.75));

/** The stolen ship. Its middle is the pilot's eye, ahead is -Z. It was grown more than built, and it was not made for people. It has no lamps of its own, so it can stand in any scene. */
export function createCraft(env: THREE.Texture) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const shell = alloy(env, new THREE.Color(1.6, 0.4, 0.2), 1.5, 0), bone = alloy(env, new THREE.Color(1, 1, 1), 5, 0); bone.color.set(0x2a2c33); bone.roughness = 0.42; shell.side = THREE.DoubleSide;
  const add = <T extends THREE.Material>(g: THREE.BufferGeometry, m: T) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; body.add(x); return x; };
  // The body lies under the pilot like a ray, with a hollow for the seat.
  add(plain([
    blob(v => { const w = 1 - 0.45 * Math.abs(v.z), x = v.x, z = v.z; v.set(x * 2.25 * w, v.y * (v.y > 0 ? 0.62 : 0.5) * (1 - 0.6 * x * x) - 1.42 - 0.12 * Math.abs(x), z * 3.3 + (z < 0 ? -0.7 * z * z : 0) + 0.7); if (v.y > -1.2 && Math.abs(v.x) < 0.8 && v.z > -0.6 && v.z < 1) v.y = -1.2; }, 72, 40),
    ...[-1, 1].flatMap(s => [
      sinew([[s * 1.2, -1.45, 1.2], [s * 2.7, -1.15, 0.7], [s * 3.25, -1.02, -1.1], [s * 3.02, -0.97, -3], [s * 2.62, -0.94, -4.5]], [0.42, 0.3, 0.2, 0.13, 0.035], 12),
      sinew([[s * 1.3, -1.35, 1.8], [s * 2.8, -0.7, 2.6], [s * 3.6, 0.1, 4.2]], [0.3, 0.17, 0.03], 9), sinew([[s * 0.6, -1.1, 2.2], [s * 0.95, 0.2, 3], [s * 0.8, 1, 4.4]], [0.24, 0.13, 0.025], 9),
      limb([[s * 0.7, -1.45, -2.6], [s * 0.95, -1.5, -3.7], [s * 0.45, -1.52, -4.5]], 0.17, 0.03, 9)]),
    blob(v => { v.set(v.x * 0.62, v.y * 0.6 - 0.32, v.z * 0.62 + 1.35); }, 24, 16),
  ]), shell);
  // The cage over the head: ribs that grow out of the hull, a spine that holds them.
  const ribs: V3[][] = [-1, 1].flatMap((s): V3[][] => [
    [[s * 0.95, -1.05, -1.15], [s * 1.06, -0.42, -0.92], [s * 0.86, 0.3, -0.5], [s * 0.36, 0.76, -0.12], [0, 0.88, 0.05]],
    [[s * 1.02, -1.05, -0.1], [s * 1.16, -0.3, 0.05], [s * 0.9, 0.45, 0.25], [0, 0.92, 0.42]],
    [[s * 1.0, -1.05, 0.9], [s * 1.02, -0.2, 0.95], [s * 0.7, 0.42, 0.95], [0, 0.72, 1.05]]]);
  add(plain([...ribs.map((p, i) => sinew(p, p.map((_, k) => (i % 3 ? 0.06 : 0.05) * (1 - 0.35 * k / (p.length - 1))), 9, true)), sinew([[0, 0.6, 1.3], [0, 0.94, 0.45], [0, 0.86, -0.1], [0, 0.66, -0.55]], [0.09, 0.07, 0.05, 0.012], 9),
    // The rim of the hollow, and the ridge in front that carries the lights.
    ...[-1, 1].map(s => sinew([[s * 0.12, -0.86, -1.5], [s * 0.66, -0.84, -1.24], [s * 0.96, -0.92, -0.5], [s * 0.98, -1, 0.5]], [0.06, 0.075, 0.07, 0.06], 9)), blob(v => { const x = v.x; v.set(x * 0.66, v.y * 0.13 - 0.8 - 0.09 * x * x, v.z * 0.24 - 1.12 + 0.3 * x * x); }, 32, 16),
    ...[-1, 1].map(s => sinew([[s * 0.1, -0.78, -1.1], [s * 0.13, -0.66, -1.05], [s * 0.05, -0.58, -1.02]], [0.028, 0.018, 0.006], 7)), sinew([[0.34, -0.96, -0.5], [0.36, -0.72, -0.55], [0.32, -0.6, -0.6]], [0.05, 0.034, 0.04], 9), sinew([[-0.34, -0.96, -0.5], [-0.36, -0.74, -0.55], [-0.33, -0.63, -0.6]], [0.05, 0.034, 0.04], 9),
  ]), bone);

  const u = { uT: { value: 0 }, uWake: { value: 1 }, uHp: { value: 1 }, uPush: { value: 0 }, uSalvo: { value: 1 }, uSun: { value: new THREE.Vector3(0.6, 0.5, 0.6).normalize() }, uHit: { value: 0 }, /** 1 when it rests: its lights sink to a glow. */ uCalm: { value: 0 }, /** How much sun reaches the glass. */ uDay: { value: 1 } };
  // Light runs through it like blood. It turns red when the ship is hurt.
  const runs = ribs.map((p, i) => vein(p.map(([x, y, z]): V3 => [x * 0.955, y * 0.965 - 0.02, z + 0.015]), i % 3 ? 0.0055 : 0.0065)); runs.push(...[-1, 1].flatMap(s => [vein([[s * 0.08, -0.79, -1.4], [s * 0.6, -0.77, -1.16], [s * 0.9, -0.85, -0.5], [s * 0.92, -0.93, 0.4]], 0.006), vein([[s * 1.5, -1.02, 0.9], [s * 2.66, -0.9, 0.5], [s * 3.1, -0.84, -1.1], [s * 2.92, -0.84, -3], [s * 2.62, -0.92, -4.3]], 0.016)]));
  runs.forEach((g, k) => { const n = g.attributes.position.count, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = g.attributes.uv.getY(i) + k * 0.37; g.setAttribute('aRun', new THREE.BufferAttribute(a, 1)); });
  add(plain(runs), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'attribute float aRun; varying float r; void main(){ r = aRun; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying float r; uniform float uT, uWake, uHp, uPush, uHit, uCalm; void main(){ float beat = pow(max(0., sin(r * 5. - uT * (2.2 + 5. * uPush + (1. - uHp) * 5.))), 10.), bad = smoothstep(.55, .2, uHp); vec3 c = mix(vec3(.08,1.05,.95), vec3(2.4,.16,.07), max(bad, uHit)); float on = smoothstep(fract(r) * .8, fract(r) * .8 + .2, uWake); gl_FragColor = vec4(c * (.2 + 2.6 * beat + uHit) * (1. - .82 * uCalm) * on + vec3(.004,.006,.008), 1.); }` }));
  // Twelve small eyes along the ridge: one for each seeker that is ready.
  const eyes: THREE.BufferGeometry[] = []; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), x = s * (0.17 + k * 0.074), g = new THREE.SphereGeometry(0.0145 - k * 0.0009, 10, 8); g.translate(x, -0.695 - 0.09 * (x / 0.66) ** 2, -1.17 + 0.3 * (x / 0.66) ** 2 + 0.05); g.setAttribute('aN', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill((i + 0.5) / 12), 1)); eyes.push(g); }
  add(plain(eyes), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'attribute float aN; varying float n; varying vec3 v; void main(){ n = aN; v = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float n; varying vec3 v; uniform float uSalvo, uWake; void main(){ float on = step(n, uSalvo) * smoothstep(.5, 1., uWake); gl_FragColor = vec4(mix(vec3(.02,.015,.012), mix(vec3(2.6,.9,.16), vec3(4.,2.2,.8), pow(max(v.z, 0.), 3.)), on * (.25 + .75 * step(.999, uSalvo) + .35)), 1.); }' }));
  // The ball that shows who is near: this ship in the middle, everyone else around it.
  const ball = new THREE.Group(); ball.position.set(0, -0.47, -1.02); body.add(ball); const orb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec3 n, w, p; void main(){ p = position / .115; n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); w = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: `varying vec3 n, w, p; uniform float uT, uWake, uHp; void main(){ float f = pow(1. - abs(dot(n, w)), 2.6), ring = smoothstep(.035, .0, abs(p.y)) * .55, mer = smoothstep(.02, .0, abs(p.x) * .7) * .16 + smoothstep(.02, .0, abs(p.z) * .7) * .16; float sweep = pow(fract((atan(p.z, p.x)) / 6.2832 - uT * .3), 9.) * smoothstep(.5, .0, abs(p.y)) * .22; vec3 c = mix(vec3(1.6,.12,.05), vec3(.12,.95,.85), smoothstep(.2, .5, uHp)); gl_FragColor = vec4(c * (f * .75 + ring * .5 + mer + sweep) * uWake * (.92 + .08 * sin(uT * 31.)), 1.); }` })); ball.add(orb);
  const N = 28, place = new THREE.BufferAttribute(new Float32Array(N * 3), 3), kind = new THREE.BufferAttribute(new Float32Array(N), 1), dots = new THREE.BufferGeometry(); dots.setAttribute('position', place); dots.setAttribute('aK', kind); dots.setDrawRange(0, 0);
  const specks = new THREE.Points(dots, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 700 }, uWake: u.uWake }, vertexShader: 'attribute float aK; uniform float uH; varying float k; void main(){ k = aK; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = (aK > 1.5 ? .034 : aK > .5 ? .017 : .02) * uH / max(.2, -mv.z); }', fragmentShader: 'varying float k; uniform float uWake; void main(){ float r = length(gl_PointCoord - .5) * 2.; vec3 c = k > 1.5 ? vec3(3.4,1.5,.2) : k > .5 ? vec3(3.4,.25,.7) : vec3(1.4,2.2,2.2); gl_FragColor = vec4(c * smoothstep(1., .1, r) * uWake, 1.); }' })); specks.frustumCulled = false; ball.add(specks);
  // The canopy. Somebody shot at it once: cracks run from one point on the left, and they catch the sun.
  const glass = add(blob(v => { v.set(v.x * 1.12, v.y * (v.y > 0 ? 0.88 : 1.0) + 0.02, v.z * (v.z < 0 ? 1.62 : 1.2) + 0.1); }, 56, 36), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec3 p, n, w, o; void main(){ p = position; o = normalize(mat3(modelMatrix) * normal); n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); w = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${NOISE} varying vec3 p, n, w, o; uniform vec3 uSun; uniform float uT, uHit, uDay; void main(){ if (p.y < -.8) discard; float fr = pow(1. - abs(dot(n, w)), 3.); vec3 c = vec3(.03,.06,.075) * fr; vec3 d = normalize(p); vec2 q = vec2(atan(d.x, -d.z) + .56, asin(d.y) - .27); float r = length(q) + 1e-4, a = atan(q.y, q.x), line = 0.;
      for (int i = 0; i < 11; i++) { float f = float(i), at = f * .5712 + (hash2(vec2(f, 3.)) - .5) * .5, reach = .05 + .24 * pow(hash2(vec2(f, 9.)), 2.); float bend = (vnoise(vec3(r * 16., f * 7., 1.)) - .5) * .16 * r + (vnoise(vec3(r * 60., f * 3., 4.)) - .5) * .012; float off = abs(sin(a - at) * r + bend); if (cos(a - at) > 0. && r < reach) line = max(line, smoothstep(.0019, .0003, off) * smoothstep(reach, reach * .5, r)); }
      for (int i = 0; i < 4; i++) { float f = float(i), R = .016 + f * .021, seg = floor(a / .5712 + f * .37), k = hash2(vec2(seg, f)); float chord = R * (.86 + .3 * k) + (fract(a / .5712 + f * .37) - .5) * .01 * (k - .5); line = max(line, step(.38, k) * smoothstep(.0016, .0003, abs(r - chord)) * .7); }
      float sun = pow(max(dot(normalize(o), normalize(uSun)) * .5 + .5, 0.), 2.) * uDay; c += vec3(.55,.75,.8) * line * (.05 + .55 * sun * sun); c += vec3(.35,.45,.5) * smoothstep(.014, .0, r) * .3; c += vec3(.3,.35,.4) * exp(-r * 34.) * .07 * (.5 + sun); c += vec3(2.,.25,.1) * uHit * fr * .4; gl_FragColor = vec4(c, 1.); }` })); glass.renderOrder = 6;
  // Behind: two throats of blue fire, seen only from outside.
  const fire = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 0.85, -1.32, 4); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying float k; void main(){ k = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float k; uniform float uPush, uWake, uT; void main(){ gl_FragColor = vec4(vec3(.5,1.9,3.2) * pow(1. - k, 2.2) * (.1 + uPush) * uWake * (.85 + .15 * sin(uT * 60. + k * 9.)), 1.); }' })), halo = glow(new THREE.Color(0.3, 1.1, 1.9), 1.6); g.add(cone, halo); body.add(g); return { cone, halo }; });
  // Its own eyes, dim while it sleeps.
  const lids = [-1, 1].map(s => { const g = glow(new THREE.Color(0.2, 1.1, 1), 1.1); g.position.set(s * 0.7, -1.42, -4.1); body.add(g); return g; });
  root.traverse(o => { o.frustumCulled = false; }); const q = new THREE.Quaternion(), v = new THREE.Vector3();
  return {
    root, body, u,
    /** Who is near: places in the world, `kind` 1 small, 2 big. */
    who(list: { pos: { x: number; y: number; z: number }; kind: number }[], reach: number) { q.copy(root.quaternion).invert(); let n = 1; place.setXYZ(0, 0, 0, 0); kind.setX(0, 0); for (const c of list) { if (n >= N) break; v.set(c.pos.x, c.pos.y, c.pos.z).sub(root.position).applyQuaternion(q); const l = v.length(); v.multiplyScalar(0.108 / l * Math.min(1, Math.sqrt(l / reach))); place.setXYZ(n, v.x, v.y, v.z); kind.setX(n++, c.kind); } dots.setDrawRange(0, n); place.needsUpdate = kind.needsUpdate = true; },
    update(dt: number, height: number, fov: number) { u.uT.value = (u.uT.value + dt) % 500; u.uHit.value *= Math.exp(-dt * 5); specks.material.uniforms.uH.value = height / (2 * Math.tan(fov * Math.PI / 360)); const p = u.uPush.value * u.uWake.value; for (const f of fire) { f.cone.scale.set(1, 1, 0.4 + p * 5 + Math.random() * 0.3 * p); (f.halo.material as THREE.SpriteMaterial).opacity = 0.15 + p; } for (const l of lids) (l.material as THREE.SpriteMaterial).opacity = 0.25 + 0.5 * u.uWake.value + 0.12 * Math.sin(u.uT.value * 2.1); },
  };
}
export type Craft = ReturnType<typeof createCraft>;
