import * as THREE from 'three';
import { fabric } from '../cinema/cloth';
import { glow } from '../cinema/space';
import { box, tube } from './gunParts';
import { merge, sinew } from './geo';

/** The helicopter. Its middle is the pilot's eye, ahead is -Z. The shell is one skin seen from both sides, so the camera can really climb in. */
type Row = [z: number, half: number, top: number, low: number, square: number];
const ROWS: Row[] = [[-2.3, 0.05, -0.96, -1.06, 2], [-2.2, 0.32, -0.76, -1.16, 2.2], [-1.9, 0.6, -0.4, -1.22, 2.4], [-1.45, 0.8, 0.06, -1.28, 2.6], [-0.9, 0.93, 0.46, -1.32, 2.8], [-0.3, 1, 0.6, -1.35, 3], [0.5, 1.02, 0.63, -1.35, 3.2], [1.2, 1, 0.62, -1.33, 3], [1.9, 0.86, 0.6, -1.1, 2.7], [2.6, 0.52, 0.55, -0.5, 2.3], [3.2, 0.27, 0.5, -0.02, 2], [5.4, 0.17, 0.52, 0.18, 2], [7.7, 0.1, 0.56, 0.36, 2]];
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function rowAt(z: number): Row { let i = 0; while (i < ROWS.length - 2 && z > ROWS[i + 1][0]) i++; const a = ROWS[i], b = ROWS[i + 1], w = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))), k = i === 0 ? Math.sqrt(w) : w; return [z, mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k), mix(a[4], b[4], k)]; }

function shell(): { hull: THREE.BufferGeometry; glass: THREE.BufferGeometry; frame: THREE.BufferGeometry } {
  const N = 72, zs: number[] = []; for (let z = -2.3; z < 2.2; z += 0.05) zs.push(z); for (let z = 2.2; z <= 7.7001; z += 0.25) zs.push(z);
  const pos: number[] = [], at = (i: number, j: number) => i * (N + 1) + j;
  // Angle 0 is the top, and it runs over the right side.
  for (const z of zs) { const [, w, top, low, sq] = rowAt(z); for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), k = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / sq); pos.push(k(s) * w, (top + low) / 2 + k(c) * (top - low) / 2, z); } }
  const list: Record<'hull' | 'glass' | 'frame', number[]> = { hull: [], glass: [], frame: [] };
  for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < N; j++) {
    const z = (zs[i] + zs[i + 1]) / 2, q = at(i, j) * 3, r = at(i + 1, j + 1) * 3, y = (pos[q + 1] + pos[r + 1]) / 2, a = Math.min(j + 0.5, N - j - 0.5) / N * 360;
    // The open doors, the big front glass, and two panes in the roof.
    const door = (e: number) => z > -0.5 - e && z < 0.78 + e && a > 50 - e * 60 && y > -1.2 - e, front = (e: number) => z > -2.02 - e && z < -0.62 + e && y > mix(-0.95, -0.55, (z + 2) / 1.4) - e, roof = (e: number) => z > -0.46 - e && z < 0.1 + e && a > 7 - e * 50 && a < 38 + e * 50;
    if (door(0)) continue; const kind = front(0) || roof(0) ? 'glass' : door(0.05) || front(0.05) || roof(0.05) ? 'frame' : 'hull'; list[kind].push(at(i, j), at(i + 1, j), at(i, j + 1), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1));
  }
  const base = new THREE.BufferGeometry(); base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); base.setIndex([...list.hull, ...list.glass, ...list.frame]); base.computeVertexNormals();
  const cut = (ids: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); g.setIndex(ids); return g; };
  return { hull: cut(list.hull), glass: cut(list.glass), frame: cut(list.frame) };
}

const strip = (g: THREE.BufferGeometry) => { const o = g.index ? g : g.clone(); if (!o.index) o.setIndex([...Array(o.attributes.position.count).keys()]); o.deleteAttribute('uv'); return o; };
const join = (list: THREE.BufferGeometry[]) => merge(list.map(strip));
const rod = (a: [number, number, number], b: [number, number, number], r: number, r2 = r) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), g = new THREE.CylinderGeometry(r2, r, d.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(p.x + d.x / 2, p.y + d.y / 2, p.z + d.z / 2); return g; };

/** The lit dials: horizon, speed, height, and a round screen that shows who is near. */
const DIALS = `varying vec2 v; uniform float uT, uRoll, uNose, uSpeed, uHeight, uHp, uSalvo; uniform vec3 uFoe[12];
  float ring(vec2 p, float r, float w){ return smoothstep(w, 0., abs(length(p) - r)); } float line(float d, float w){ return smoothstep(w, w * .3, abs(d)); }
  void main(){ vec2 p = vec2(v.x * 5.2, v.y * 1.); vec3 c = vec3(.003,.005,.007); vec3 G = vec3(.25,1.6,.8), A = vec3(2.,.75,.12), R = vec3(2.4,.18,.1), B = vec3(.3,1.2,2.2); float id = floor(p.x); vec2 q = vec2(fract(p.x) - .5, p.y - .5) * 2.; float r = length(q), a = atan(q.x, q.y);
    if (id < 0. || id > 4.) { float b = step(.5, fract(p.y * 5.)) * step(.3, fract(p.x * 14.)); c += A * b * .25 * step(.6, fract(sin(floor(p.x * 14.) * 7. + floor(p.y * 5.) * 13.) * 43.)); }
    else if (id == 2.) { // who is near
      if (r < .93) { c += vec3(.0,.035,.02); c += G * (.18 * ring(q, .3, .02) + .18 * ring(q, .6, .02) + .1 * line(q.x, .012) + .1 * line(q.y, .012)); float sw = fract((a / 6.2832) - uT * .45); c += G * .28 * pow(1. - sw, 6.); for (int i = 0; i < 12; i++) if (uFoe[i].z > 0.) { float d = length(q - uFoe[i].xy); c += (uFoe[i].z > 1.5 ? A : R) * (smoothstep(uFoe[i].z > 1.5 ? .13 : .07, .02, d) + .25 * exp(-d * 12.)); } c += vec3(1.5) * smoothstep(.06, .02, max(abs(q.x) * 1.4, abs(q.y))); } }
    else if (id == 1.) { if (r < .93) { float s = sin(uRoll), k = cos(uRoll); vec2 h = vec2(k * q.x - s * q.y, s * q.x + k * q.y); h.y += uNose * 1.6; c = h.y > 0. ? vec3(.02,.09,.2) : vec3(.12,.05,.015); c += vec3(1.4) * line(h.y, .025); c += vec3(.5) * line(fract(h.y * 5. + .5) - .5, .08) * step(abs(h.x), .22); c += A * line(q.y, .03) * step(.2, abs(q.x)) * step(abs(q.x), .55); } }
    else { float val = id == 0. ? uSpeed : id == 3. ? uHeight : 0.; if (id < 4.) { float t = (a + 2.36) / 4.71, on = step(0., t) * step(t, 1.); float tick = on * step(.72, r) * step(r, .88) * line(fract(t * 10. + .5) - .5, .1); c += vec3(.9) * tick; float na = val * 4.71 - 2.36; vec2 n = vec2(sin(na), cos(na)); float al = dot(q, n), ac = abs(dot(q, vec2(n.y, -n.x))); c += A * step(0., al) * step(al, .8) * smoothstep(.05, .015, ac); c += (id == 0. ? B : G) * .5 * on * step(t, val) * smoothstep(.05, 0., abs(r - .62)); }
      else { vec2 z = vec2(fract(p.x), p.y); float hp = step(.12, z.x) * step(z.x, .12 + .76 * uHp) * step(.62, z.y) * step(z.y, .82) * step(.2, fract(z.x * 16.)); c += (uHp > .35 ? G : R * (.6 + .4 * sin(uT * 12.))) * hp; float sv = step(.12, z.x) * step(z.x, .12 + .76 * uSalvo) * step(.3, z.y) * step(z.y, .5) * step(.24, fract((z.x - .12) / .76 * 6.)); c += (uSalvo > .99 ? A : A * .35) * sv; c += vec3(.35) * step(.1, z.x) * step(z.x, .9) * (line(z.y - .86, .015) + line(z.y - .58, .015) + line(z.y - .54, .015) + line(z.y - .26, .015)); } }
    c += vec3(.25) * ring(q, .97, .035) * step(id, 3.) * step(0., id); c *= .9 + .1 * sin(v.y * 260.); gl_FragColor = vec4(c, 1.); }`;

export function createHeli(env: THREE.Texture) {
  const root = new THREE.Group(), body = new THREE.Group(), s = shell(), paint = fabric(env, 0x3b4049, 0.36, 0.6, 0), dark = fabric(env, 0x15161a, 0.62, 0.6, 0), steel = fabric(env, 0x5c5f66, 0.34, 0.9, 0); root.add(body);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = body) => { const x = new THREE.Mesh(g, m); to.add(x); return x; };
  add(s.hull, paint); const lining = new THREE.MeshStandardMaterial({ color: 0x1a1b20, roughness: 0.86, metalness: 0.1, envMapIntensity: 0.5, side: THREE.BackSide }), trim = new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.72, metalness: 0.2, envMapIntensity: 0.6, side: THREE.DoubleSide }); add(s.hull, lining); add(s.frame, trim);
  // Two slim posts follow the curve of the front glass, clear of the middle.
  add(join([-1, 1].map(k => sinew(Array.from({ length: 9 }, (_, i): [number, number, number] => { const z = -2.02 + i * 0.18, [, w, top, low, sq] = rowAt(z), x = Math.min(0.46 + i * 0.005, w * 0.985); return [k * x, (top + low) / 2 + (top - low) / 2 * (1 - (x / w) ** sq) ** (1 / sq) - 0.012, z]; }), Array(9).fill(0.021), 8))), trim);
  const u = { uT: { value: 0 }, uRoll: { value: 0 }, uNose: { value: 0 }, uSpeed: { value: 0 }, uHeight: { value: 0 }, uHp: { value: 1 }, uSalvo: { value: 1 }, uFoe: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) } };
  // Rain runs over the glass, pushed back by the wind of flight.
  const glass = add(s.glass, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: u.uT, uSpeed: u.uSpeed }, vertexShader: 'varying vec3 p, n, w; void main(){ p = position; n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); w = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 p, n, w; uniform float uT, uSpeed; float h(vec2 x){ return fract(sin(dot(x, vec2(127.1,311.7))) * 43758.5); } void main(){ float fr = pow(1. - abs(dot(n, w)), 3.); vec3 c = vec3(.05,.08,.13) * fr; vec2 q = vec2(atan(p.x, p.y + .5) * 15., p.z * 5.); float col = floor(q.x), sp = .4 + h(vec2(col, 1.)) + uSpeed * 5.; float y = q.y - uT * sp * .8 + h(vec2(col, 7.)) * 9., id = floor(y); vec2 f = vec2(fract(q.x) - .5 - (h(vec2(col, id)) - .5) * .5, fract(y)); float on = step(.74, h(vec2(col, id + 3.))); float drop = smoothstep(.16, .02, length(vec2(f.x, (f.y - .7) * .45))), trail = smoothstep(.07, .0, abs(f.x)) * f.y * step(f.y, .7) * .3; c += vec3(.2,.25,.36) * on * (drop * .28 + trail * .22); gl_FragColor = vec4(c, 1.); }` }));
  glass.renderOrder = 5;
  // Inside: a hood of dials low in front, the seat, the stick, overhead switches.
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.235), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: DIALS })); dash.position.set(0, -0.565, -0.83); dash.rotation.x = -0.5; body.add(dash);
  add(join([box(1.26, 0.05, 0.36, 0, -0.435, -1.0, -0.06), box(1.24, 0.3, 0.06, 0, -0.59, -0.89, -0.5), box(0.24, 0.5, 0.3, 0, -0.92, -0.82), box(0.05, 0.3, 0.06, -0.6, -0.56, -0.85, -0.5), box(0.05, 0.3, 0.06, 0.6, -0.56, -0.85, -0.5), box(1.7, 0.05, 2.6, 0, -1.22, 0.35), box(0.56, 0.12, 0.54, 0, -0.78, 0.16), box(0.56, 0.86, 0.12, 0, -0.36, 0.45, 0.16), box(0.3, 0.2, 0.1, 0, 0.12, 0.54, 0.16), box(0.34, 0.07, 0.46, 0, 0.5, -0.12), box(1.7, 1.7, 0.05, 0, -0.36, 1.25)]), trim);
  add(join([rod([0, -1.18, -0.42], [0, -0.72, -0.44], 0.018), rod([0.36, -1.15, 0.12], [0.36, -0.82, -0.2], 0.02), box(0.045, 0.15, 0.05, 0, -0.67, -0.44, -0.2), box(0.05, 0.05, 0.14, 0.36, -0.8, -0.24, 0.6), ...[-1, 1].map(k => rod([k * 0.99, -1.12, -0.5], [k * 0.93, 0.36, -0.5], 0.022)), ...[-1, 1].map(k => rod([k * 0.92, 0.1, -0.44], [k * 0.92, -0.34, -0.44], 0.013))]), trim);
  const lamps = add(join(Array.from({ length: 12 }, (_, i) => new THREE.SphereGeometry(0.007, 6, 4).translate((i % 6 - 2.5) * 0.045, 0.462, -0.24 + Math.floor(i / 6) * 0.09))), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.9, 0.15) })); lamps.frustumCulled = false;
  // Outside: engine, exhausts, mast, skids, stub wings with guns and pods, tail.
  add(join([box(0.98, 0.42, 1.9, 0, 0.72, 0.95), box(0.6, 0.24, 0.9, 0, 0.9, 0.5), rod([0, 0.8, 0.5], [0, 1.36, 0.5], 0.075), ...[-1, 1].map(k => tube(0.13, 0.55, k * 0.42, 0.74, 2.05, 0.17)), box(0.06, 1.25, 0.62, 0, 0.98, 7.5, -0.5), box(1.5, 0.05, 0.34, 0, 0.5, 6.4), box(0.05, 0.5, 0.4, 0, 0.12, 7.4, 0.5)]), paint);
  add(join([-1, 1].flatMap(k => [rod([k * 1.12, -1.95, -1.7], [k * 1.12, -1.95, 1.9], 0.045), rod([k * 1.12, -1.95, -1.7], [k * 1.12, -1.8, -2.05], 0.045), rod([k * 0.7, -1.25, -0.85], [k * 1.12, -1.95, -0.95], 0.04), rod([k * 0.7, -1.25, 1.05], [k * 1.12, -1.95, 1.15], 0.04)])), steel);
  add(join([-1, 1].flatMap(k => [box(1, 0.07, 0.34, k * 1.45, -0.98, 0.35), tube(0.18, 1.35, k * 1.85, -1.18, 0.2, 0.18), box(0.2, 0.22, 0.7, k * 1.3, -1.12, 0.15)])), dark);
  const spin: THREE.Group[] = [-1, 1].map(k => { const g = new THREE.Group(); g.position.set(k * 1.3, -1.12, -0.75); add(join([...Array.from({ length: 6 }, (_, i) => tube(0.017, 1.15, Math.cos(i * 1.047) * 0.055, Math.sin(i * 1.047) * 0.055, 0, 0.017, 8)), tube(0.085, 0.06, 0, 0, -0.45), tube(0.085, 0.06, 0, 0, 0.1)]), steel, g); body.add(g); return g; });
  add(join([-1, 1].flatMap(k => Array.from({ length: 7 }, (_, i) => { const r = i ? 0.115 : 0, a = i * 1.047; return tube(0.042, 0.03, k * 1.85 + Math.cos(a) * r, -1.18 + Math.sin(a) * r, -0.49, 0.042, 10); }))), new THREE.MeshBasicMaterial({ color: 0x020203 }));
  // The blades are too fast to see: a thin shimmer with ghosts of blades in it.
  const disc = (r: number, blades: number) => new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: u.uT, uSpin: { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 p; uniform float uT; void main(){ float r = length(p) / ${r.toFixed(2)}, a = atan(p.y, p.x), b = abs(fract((a / 6.28318 + uT * 2.13) * ${blades}.) - .5) * 2.; float ghost = smoothstep(.72, 1., b) * .42 + smoothstep(.2, 1., b) * .12; float k = (.05 + ghost) * smoothstep(1., .985, r) * smoothstep(.03, .07, r); gl_FragColor = vec4(mix(vec3(.012,.012,.018), vec3(.2,.13,.16), smoothstep(.93, .97, r) * .6), k); }` }));
  const rotor = disc(5.4, 4); rotor.rotation.x = -Math.PI / 2 - 0.03; rotor.position.set(0, 1.4, 0.5); rotor.renderOrder = 6; const tail = disc(0.95, 3); tail.rotation.y = Math.PI / 2; tail.position.set(0.16, 1.1, 7.7); body.add(rotor, tail); add(join([rod([-0.35, 1.38, 0.5], [0.35, 1.38, 0.5], 0.05), rod([0, 1.38, 0.15], [0, 1.38, 0.85], 0.05)]), steel);
  const blink = [[-1.9, -0.95, 0.35, 5, 0.2, 0.15], [1.9, -0.95, 0.35, 0.2, 4.5, 0.6], [0, 1.65, 7.75, 5, 5, 5]].map(([x, y, z, r, g, b]) => { const m = add(new THREE.SphereGeometry(0.045, 8, 6).translate(x, y, z), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })); return m; });
  // The searchlight: a lamp under the nose and the cone of wet air it lights.
  const lamp = new THREE.Group(); lamp.position.set(0, -1.3, -1.7); body.add(lamp); const bulb = add(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 15, 17) }), lamp), cu = { uP: { value: 1 }, uT: u.uT };
  const beam = add(new THREE.CylinderGeometry(3.4, 0.12, 34, 40, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -17), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: cu, vertexShader: 'varying float z; varying vec3 n, w; void main(){ z = -position.z / 34.; n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); w = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float z; varying vec3 n, w; uniform float uP; void main(){ float e = pow(abs(dot(n, w)), 1.8); gl_FragColor = vec4(vec3(.62,.75,1.) * e * pow(1. - z, 2.2) * .5 * uP, 1.); }' }), lamp); beam.renderOrder = 4;
  // What a lens does with a light that points straight at it: a hot spot and one long streak.
  const flare = glow(new THREE.Color(1.5, 1.7, 2.1), 9), streak = glow(new THREE.Color(0.35, 0.55, 1.1), 1); lamp.add(flare, streak); const door = new THREE.PointLight(0xff5a3a, 0, 9, 1.4); door.position.set(0, 0.3, 0.4); body.add(door);
  root.traverse(o => { o.frustumCulled = false; }); let out = true;
  return {
    root, body, lamp, u, spin, /** power 0 to 1. inside hides what only matters from outside. */
    light(power: number) { cu.uP.value = power; beam.visible = bulb.visible = flare.visible = streak.visible = power > 0.01; flare.scale.setScalar(9 * power + 0.01); streak.scale.set(44 * power + 0.01, 1.1 * power + 0.01, 1); },
    outside(on: boolean) { out = tail.visible = on; }, /** Lit up for the roof, or dark for the flight. */ lit(on: boolean) { door.visible = on; }, /** The warm light in the cabin, seen from the roof. */ glow(k: number) { door.intensity = 9 * k; },
    update(dt: number, guns: number) { u.uT.value = (u.uT.value + dt) % 500; for (const g of spin) g.rotation.z += dt * 46 * guns; blink.forEach((m, i) => { m.visible = out && (i < 2 || u.uT.value % 1.1 < 0.08); }); },
  };
}
export type Heli = ReturnType<typeof createHeli>;
