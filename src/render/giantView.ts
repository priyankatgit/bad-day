import * as THREE from 'three';
import { ROOF } from '../data/arena';
import { BOSS, beamPoint, EYES, eyeAt, FROM, leaning, openEyes, STAND, STREET, type Attack, type Boss } from '../sim/boss';
import type { Game, GameEvent } from '../sim/game';
import { EYE } from '../sim/player';
import type { Settings } from '../ui/settings';
import type { createEffects } from './effects';
import { Glows, type createFireworks } from './fireworks';
import { cone, merge, sinew } from './geo';
import type { GiantClay } from './giantClay';
import { MOON_AT } from './city';
import { NOISE } from './glsl';
import { NO_REFLECT, type World } from './scene';
import type { Skin } from '../cinema/sculpt';

type P = [number, number, number];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a: number, b: number) => a + Math.random() * (b - a), clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
const TALL = 105;

/** Wet black hide under neon: the signs on both sides light it, the Moon draws its edge, its own eyes light the flesh around them. */
const FLESH = `uniform sampler2D uNoise, uSlope; varying mat3 vB; uniform float uTime, uBolt, uRage, uMuzzlePower; uniform vec3 uFog, uBoltDir, uMuzzlePos, uMuzzleColor; uniform vec4 uEye[2]; varying vec3 vP;
  vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy) * w.x + texture2D(uNoise, p.xz) * w.y + texture2D(uNoise, p.xy) * w.z; }
  /** Which way the skin leans, taken from slopes prepared at the start. */
  vec3 lean(vec3 p, vec3 w, float deep){ vec4 x = texture2D(uSlope, p.zy) - .5, y = texture2D(uSlope, p.xz) - .5, z = texture2D(uSlope, p.xy) - .5; vec2 a = x.xy + x.zw * deep, b = y.xy + y.zw * deep, c = z.xy + z.zw * deep; return vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.xy, 0.) * w.z; }
  vec3 flesh(vec3 O, vec3 M, vec3 N0, float hard, vec3 tone){
    vec3 e = cameraPosition - vP; float dist = length(e), far = smoothstep(45., 120., dist); vec3 E = e / dist;
    vec3 w = M * M; w *= w; w /= w.x + w.y + w.z + 1e-5; vec4 a = tri(O * .021, w); float vein = 1. - smoothstep(.0, .03, abs(a.g - .5)), pore = mix(a.b, .5, far * .6);
    vec3 g = lean(O * .031 + .13, w, .8) * (1. - .8 * hard) * 3.4; g.y += hard * .22 * cos(O.y * 3.1 + a.g * 9.); if (dist < 34.) { float near = smoothstep(34., 12., dist); vec4 c = tri(O * .19 + .7, w); pore = mix(pore, c.b * .7 + c.g * .5, near); g += lean(O * .27, w, .9) * near * (2.4 - 1.7 * hard); g.y += near * hard * (.62 * cos(O.y * 6.1 + c.g * 3.) + .2 * cos(O.y * 21. + c.b * 5.)); a.b = mix(a.b, c.r, near * .7); } g = vB * g; vec3 N = normalize(N0); N = normalize(N - (g - N * dot(g, N))); float nv = clamp(dot(N, E), 0., 1.);
    // Black at the top of every fold, raw meat in the hollows.
    vec3 base = mix(vec3(.022,.02,.027), vec3(.115,.05,.046), smoothstep(.42, .68, a.r)) * (.35 + 1.1 * pore) * (1. - .6 * vein); base = mix(base, tone * (.35 + pore), hard);
    vec3 lit = vec3(.13,.125,.21) * (.55 + .45 * N.y) + vec3(.62,.2,.15) * max(0., -N.y) * smoothstep(50., -10., vP.y), shine = vec3(0.); float gloss = mix(34., 70., hard), wet = smoothstep(.32, .62, a.b);
    // Only from the two sides: the middle of the face belongs to its own eyes.
    vec3 l1 = vec3(-52.,20.,-34.) - vP, l2 = vec3(52.,17.,-32.) - vP; float d1 = dot(l1, l1), d2 = dot(l2, l2); l1 *= inversesqrt(d1); l2 *= inversesqrt(d2); vec3 c1 = vec3(4.6,.5,2.) / (1. + d1 * .0013), c2 = vec3(.3,2.5,4.) / (1. + d2 * .0013); float n1 = max(0., dot(N, l1) * 1.12 - .12), n2 = max(0., dot(N, l2) * 1.12 - .12);
    lit += c1 * n1 + c2 * n2; shine += c1 * pow(max(0., dot(N, normalize(l1 + E))), gloss) * step(.01, n1) + c2 * pow(max(0., dot(N, normalize(l2 + E))), gloss) * step(.01, n2);
    vec3 S = ${MOON_AT}; lit += vec3(.8,.66,.62) * max(0., dot(N, S)); shine += vec3(.8,.75,.8) * pow(max(0., dot(N, normalize(S + E))), 20.);
    lit += uBolt * (vec3(1.7,2.,2.9) * max(0., dot(N, uBoltDir)) + vec3(.6,.7,1.) * (.45 + .55 * N.y));
    for (int i = 0; i < 2; i++) { vec3 q = uEye[i].xyz - vP; float d = dot(q, q); lit += vec3(7.,1.5,.2) * uEye[i].w * (.3 + .7 * max(0., dot(N, q * inversesqrt(d + .01)))) / (1. + d * .045); }
    vec3 m = uMuzzlePos - vP; float md = dot(m, m); lit += uMuzzleColor * uMuzzlePower * max(0., dot(N, m * inversesqrt(md + .01))) * 3. / (1. + md * .012);
    float rim = pow(1. - nv, 3.4); vec3 col = base * lit * 1.25 + shine * wet * (.2 - .11 * hard) + vec3(.17,.14,.22) * rim * (.25 + .75 * max(0., N.y)) * (.5 + pore);
    float beat = .6 + .4 * sin(uTime * 2.6 - O.y * .12); return col + vec3(3.2,.42,.05) * vein * smoothstep(.45, .62, a.b) * uRage * beat * (1. - hard);
  }
  vec3 inFog(vec3 col){ float dist = length(cameraPosition - vP), fog = min(.9, 1. - exp(-pow(dist * .0062, 1.6))); fog = max(fog, smoothstep(-6., -78., vP.y)); return mix(col, uFog * (1. + uBolt * 1.6) + vec3(.03,.013,.018) + vec3(.078,.034,.044) * smoothstep(60., -50., vP.y), fog); }`;
const SHADE = `${FLESH} uniform float uHard; uniform vec3 uTone; varying vec3 vN, vO, vM; varying float vH; void main(){ gl_FragColor = vec4(inFog(flesh(vO, vM, vN, max(vH, uHard), uTone)), 1.); }`;
const MESH = 'varying vec3 vP, vN, vO, vM; varying float vH; varying mat3 vB; void main(){ vB = mat3(modelMatrix); vO = position; vM = normal; vH = 0.; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }';
/** Necks, legs, arms and tentacles: tubes bent along four points, which move every frame. */
const ROPE = `attribute vec4 aA, aB, aC, aD; attribute vec4 aE; varying vec3 vP, vN, vO, vM; varying float vH; varying mat3 vB;
  void main(){ float t = position.z, u = 1. - t; vec4 c = u * u * u * aA + 3. * u * u * t * aB + 3. * u * t * t * aC + t * t * t * aD; vec3 T = normalize(u * u * (aB.xyz - aA.xyz) + 2. * u * t * (aC.xyz - aB.xyz) + t * t * (aD.xyz - aC.xyz) + 1e-4), ref = aE.x > .5 ? vec3(1.,0.,0.) : vec3(0.,0.,1.), U = normalize(cross(ref, T)), W = cross(T, U);
    float knob = 1. + aE.w * (.1 * sin(t * 37. + aE.y) + .07 * sin(t * 71. + aE.y * 2.) + .08 * sin(atan(position.y, position.x) * 3. + t * 9.)); vec3 n = U * position.x + W * position.y; vec4 w = vec4(c.xyz + n * c.w * knob, 1.);
    vP = w.xyz; vN = n; vB = mat3(U, T, W); vO = vec3(position.x * c.w, t * 90. + aE.y * 31., position.y * c.w); vM = vec3(position.x, .05, position.y); vH = aE.z * smoothstep(.45, .72, t); gl_Position = projectionMatrix * viewMatrix * w; }`;
const IRIS = `${NOISE}${FLESH} uniform float uOpen, uBurst, uHeat; uniform vec4 uSit; varying vec3 vL, vN, vV, vG; void main(){ vec2 p = vL.xy * 1.12; float r = length(p), a = atan(p.y, p.x), arc = sqrt(max(0., 1. - p.x * p.x * .62)), front = step(0., vL.z);
  float edge = max(p.y - uOpen * (.62 + .2 * p.x) * arc, -p.y - uOpen * .66 * arc), fib = vnoise(vec3(a * 11., r * 5., 1.)) * .6 + vnoise(vec3(a * 27., r * 9., 4.)) * .4, slit = length(p * vec2(6.2 - 2.4 * uHeat, 1.2));
  vec3 c = mix(vec3(4.6,1.7,.2), vec3(1.5,.13,.01), smoothstep(.1, .68, r)) * (.3 + 1.5 * fib) * (1. + uHeat * .7); c = mix(c, vec3(.16,.02,.012) + vec3(.5,.05,.03) * smoothstep(.55, .7, vnoise(vec3(p * 9., 2.))), smoothstep(.66, .8, r)); c *= mix(smoothstep(.55, .8, slit), 1., uHeat * .85);
  vec3 fold = vG; fold.y += .35 * sin(p.y * 26. + p.x * p.x * 5.) * (1. - abs(p.y)); vec3 lid = flesh(uSit.xyz + vL * uSit.w, vL, normalize(fold), 0., vec3(0.)) * (.55 + .45 * smoothstep(1.05, .7, r)) * smoothstep(-.02, .2, edge) + vec3(1.6,.22,.02) * smoothstep(.05, .0, abs(edge)) * (.1 + .4 * uOpen); c = mix(c * smoothstep(.03, -.22, edge), lid, smoothstep(-.014, .014, edge)); float sp = pow(max(dot(reflect(-vV, vN), normalize(vec3(-.45,.6,.66))), 0.), 70.); c += (vec3(1.3,1.1,1.6) + vec3(0.,.5,.9) * step(0., vN.x)) * sp * (1. - smoothstep(-.02, .02, edge));
  // Shot out: a wet hollow with something still smouldering in it.
  float n = vnoise(vec3(p * 5., 7.)), deep = smoothstep(.95, .2, r + (n - .5) * .5); vec3 gone = mix(vec3(.13,.008,.007) * (.4 + n), vec3(.012,.001,.001), deep) + vec3(2.2,.25,.02) * deep * smoothstep(.62, .8, vnoise(vec3(p * 8., uTime * .7))) * .6 + vec3(.3,.08,.09) * pow(1. - abs(dot(vN, vV)), 2.); c = mix(c, gone, uBurst); gl_FragColor = vec4(c * front, 1.); }`;

const lay = (s: Skin): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.normal, 3)); g.setIndex(new THREE.BufferAttribute(s.index, 1)); return g; };
const bare = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); return g.index ? g : g; }, both = (f: (s: number) => THREE.BufferGeometry) => [f(-1), f(1)].map(bare);

const horns = () => merge([
  ...both(s => sinew([[s * 8, 10, 3], [s * 15, 19, 0], [s * 20, 30, -8], [s * 17, 42, -20]], [3.1, 2.7, 1.8, 0.1], 10, true)), ...both(s => sinew([[s * 14, 7, 0], [s * 25, 12, -4], [s * 33, 21, -11], [s * 33, 33, -20]], [2.7, 2.3, 1.4, 0.1], 10, true)),
  ...both(s => sinew([[s * 17, 1, -2], [s * 27, 0, -4], [s * 35, 4, -12], [s * 39, 12, -22]], [2.3, 1.9, 1.1, 0.08], 9, true)), ...both(s => sinew([[s * 3, 12, 6], [s * 4.4, 20, 4], [s * 5, 28, -3]], [1.6, 1.2, 0.08], 8, true)), ...both(s => sinew([[s * 16.4, -4, 9], [s * 22, -8, 13], [s * 23, -14, 20]], [1.5, 1.1, 0.06], 8)),
]);
/** Long and thin, none like its neighbour, none in line. */
const fang = (i: number, long: number) => { const k = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1; return 1.6 + k * k * long; }, stray = (i: number) => Math.sin(i * 7.31) * 0.34;
const upperTeeth = () => merge([0, 1].flatMap(row => Array.from({ length: 21 - row * 6 }, (_, i) => { const n = 10 - row * 3, x = (i - n) / n + stray(i) * 0.09, a = Math.abs(x), long = fang(i + row * 40, 6.4) + (Math.abs(a - 0.52) < 0.06 ? 3.4 : 0); return bare(cone(V(x * (8.6 - row * 1.4), -5.6 - a * 3, 20.6 - a * a * 4.6 - row * 2.2), V(x * 0.22 + stray(i) * 0.5, -1, 0.16 + stray(i + 5) * 0.6), 0.3 + long * 0.036, long)); })));
const lowerTeeth = () => merge([...[0, 1].flatMap(row => Array.from({ length: 19 - row * 5 }, (_, i) => { const n = 9 - row * 2.5, x = (i - n) / n + stray(i + 3) * 0.09, a = Math.abs(x), long = fang(i + 80 + row * 30, 5.4) + (Math.abs(a - 0.4) < 0.06 ? 3 : 0); return bare(cone(V(x * (9.4 - row * 1.6), -17 + a * 2.4, 20.4 - a * a * 8.4 - row * 2.4), V(x * 0.16 + stray(i) * 0.5, 1, 0.2 + stray(i + 9) * 0.6), 0.3 + long * 0.038, long)); }))]);
/** Two pairs of hooked feelers, like a spider's, that work the air in front of the mouth. */
const hooks = (s: number) => merge([bare(sinew([[0, 0, 0], [s * 4.4, -3, 5], [s * 4, -9, 9.6], [s * -1.6, -14.6, 11.4]], [1.7, 1.35, 0.85, 0.06], 9, true)), bare(sinew([[s * -2.2, 0.6, 3], [s * 0.4, -1.4, 8], [s * -0.6, -5.4, 11.4], [s * -4.2, -8.6, 11.6]], [1.1, 0.9, 0.55, 0.05], 8, true))]);

export function createGiantView(world: World, effects: ReturnType<typeof createEffects>, fireworks: ReturnType<typeof createFireworks>) {
  const root = new THREE.Group(); root.visible = false; world.scene.add(root); const eyeLight = [new THREE.Vector4(), new THREE.Vector4()], shared: Record<string, THREE.IUniform> = { ...world.uniforms, uRage: { value: 0 }, uEye: { value: eyeLight } };
  const hide = (hard = 0, tone = new THREE.Color(0.05, 0.043, 0.042), vertexShader = MESH) => new THREE.ShaderMaterial({ uniforms: { ...shared, uHard: { value: hard }, uTone: { value: tone } }, vertexShader, fragmentShader: SHADE, side: vertexShader === ROPE ? THREE.DoubleSide : THREE.FrontSide });
  const skin = hide(), horn = hide(1), bone = hide(1, new THREE.Color(0.3, 0.24, 0.17)), nothing = new THREE.BufferGeometry(); nothing.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); nothing.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
  const mesh = (parent: THREE.Object3D, m: THREE.Material, g: THREE.BufferGeometry = nothing) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; parent.add(o); return o; };
  const body = new THREE.Group(), head = new THREE.Group(), jaw = new THREE.Group(); root.add(body, head); head.add(jaw); jaw.position.set(0, -5, 0); const jawIn = new THREE.Group(); jawIn.position.set(0, 5, 0); jaw.add(jawIn);
  const skull = mesh(head, skin), chin = mesh(jawIn, skin), trunk = mesh(body, skin); mesh(head, horn, horns()); mesh(head, bone, upperTeeth()); mesh(jawIn, bone, lowerTeeth()); const feelers = [-1, 1].map(side => { const m = mesh(head, horn, hooks(side)); m.position.set(side * 11.4, -6.4, 14.4); return m; });
  const throat = { uTime: world.uniforms.uTime, uK: { value: 0 } }; const gullet = mesh(head, new THREE.ShaderMaterial({ uniforms: throat, side: THREE.DoubleSide, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${NOISE} varying vec3 v; uniform float uTime, uK; void main(){ float r = length(v.xy), n = fbm(vec3(v.xy * 2.4, uTime * .8 - r * 2.)); gl_FragColor = vec4(mix(vec3(.02,.002,.002), vec3(3.4,.75,.08), smoothstep(.35, .72, n) * uK * smoothstep(1.05, .1, r)), 1.); }` }), new THREE.CircleGeometry(1, 28)); gullet.position.set(0, -11.4, 10); gullet.scale.set(8, 6.4, 1); gullet.rotation.x = 0.2;
  const ball = new THREE.SphereGeometry(1, 30, 22), eyes = EYES.map((e, i) => { const at = eyeAt(i), u = { ...shared, uOpen: { value: 0 }, uBurst: { value: 0 }, uHeat: { value: 0 }, uSit: { value: new THREE.Vector4(at.x, at.y, at.z, e.r) } }, m = mesh(head, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vL, vN, vV, vG, vP; varying mat3 vB; void main(){ vB = mat3(modelMatrix) / length(modelMatrix[0].xyz); vL = position; vN = normalize(normalMatrix * normal); vG = mat3(modelMatrix) * normal; vP = (modelMatrix * vec4(position, 1.)).xyz; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: IRIS }), ball); m.position.set(at.x, at.y, at.z); m.scale.setScalar(e.r); return { m, u, bleed: 0, hurt: 0 }; });
  let clay: GiantClay | null = null; const ready = new Promise<void>(ok => { const k = new Worker(new URL('./giant.worker.ts', import.meta.url), { type: 'module' }); k.onmessage = e => { clay = e.data as GiantClay; skull.geometry = lay(clay.head); chin.geometry = lay(clay.jaw); trunk.geometry = lay(clay.body); k.terminate(); ok(); }; k.onerror = () => ok(); });

  // One neck, four legs, four scythes, seven tentacles under the belly and nine on the chin.
  const N = 25, tube = new THREE.InstancedBufferGeometry(); { const sides = 12, rings = 34, p: number[] = [], ix: number[] = []; for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2; p.push(Math.cos(a), Math.sin(a), i / rings); } for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } tube.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); tube.setIndex(ix); }
  const pts = ['aA', 'aB', 'aC', 'aD', 'aE'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); tube.setAttribute(n, a); return a; }); tube.instanceCount = N; mesh(root, hide(0, new THREE.Color(0.07, 0.055, 0.05), ROPE), tube);
  /** i: which tube. axis 1 for those that bend in the plane of the bridge. */
  const rope = (i: number, p: THREE.Vector3[], r: number[], axis = 1, hard = 0, knobs = 1) => { for (let k = 0; k < 4; k++) pts[k].setXYZW(i, p[k].x, p[k].y, p[k].z, r[k]); pts[4].setXYZW(i, axis, i * 1.7, hard, knobs); };

  // What it is about to do, drawn on the roof.
  const markGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), marks = Array.from({ length: 6 }, () => { const u = { uK: { value: 0 }, uAt: { value: 0 }, uClaw: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) }, uTime: world.uniforms.uTime }, m = mesh(root, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v = position.xz; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `${NOISE} varying vec2 v; varying vec3 w; uniform float uK, uAt, uClaw, uTime; uniform vec2 uSize; void main(){ if (max(abs(w.x), abs(w.z)) > ${ROOF.toFixed(1)}) discard; vec2 p = v * uSize; float n = vnoise(vec3(w.xz * 2.2, uTime * 1.5)); vec3 c = vec3(0.); float dark = 0.;
      if (uClaw > .5) { float r = length(p), ring = mix(6.4, 4., uK); c += vec3(3.6,.42,.08) * (smoothstep(.13, .0, abs(r - 4.)) + .7 * smoothstep(.09, .0, abs(r - ring)) * step(uK, .999)) + vec3(.5,.04,.01) * smoothstep(4., .5, r) * uK * (.5 + n); dark = smoothstep(4.2, 4. - 3.4 * uK, r) * uK * .8; }
      else { float side = abs(p.y), along = (p.x / uSize.x + 1.) * .5; c += vec3(3.8,.5,.08) * (smoothstep(.09, .0, abs(side - 1.5)) + smoothstep(.12, .0, side) * step(.35, fract(p.x * .35 - uTime * 2.4))) * uK + vec3(.55,.05,.01) * smoothstep(1.5, .0, side) * uK * (.4 + n); if (uAt > 0.) { float behind = smoothstep(uAt + .02, uAt - .02, along); c = c * (1. - behind) + behind * vec3(5.,1.2,.15) * smoothstep(1.1, .1, side + (n - .5) * 1.2) * exp(-(uAt - along) * 5.); } c *= smoothstep(0., .06, along) * smoothstep(1., .94, along); }
      gl_FragColor = vec4(c, dark); }` }), markGeo); m.visible = false; m.position.y = 0.03; m.layers.set(NO_REFLECT); return { m, u }; });
  const lineGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 24, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), lines = Array.from({ length: 4 }, () => { const u = { uTime: world.uniforms.uTime, uL: { value: 1 }, uK: { value: 1 } }, m = mesh(root, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uK; varying vec3 n, e; varying float z, near; void main(){ z = position.z; vec4 mv = modelViewMatrix * vec4(position.xy * mix(1.5, .8, z), z, 1.); near = smoothstep(1.5, 13., length(mv.xyz)); n = normalMatrix * normal; e = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: `${NOISE} varying vec3 n, e; varying float z, near; uniform float uTime, uL, uK; void main(){ float f = abs(dot(normalize(n), normalize(e))), k = vnoise(vec3(z * uL * .7 - uTime * 46., uTime * 7., 3.)); gl_FragColor = vec4((vec3(2.6,.3,.03) * f * f * (.4 + k) + vec3(9.,4.4,1.5) * pow(f, 6.) * (.7 + .5 * k)) * uK * mix(.12, 1., near), 1.); }` }), lineGeo); m.visible = false; return { m, u }; });
  const glows = new Glows(root, 24), HOT = new THREE.Color(5, 1.5, 0.22), EMBER = new THREE.Color(3.2, 0.5, 0.06);

  const a = V(), b = V(), c = V(), d = V(), q: THREE.Vector3[] = [V(), V(), V(), V()], tips = [0, 1, 2, 3].map(() => V()), me = V(), offset = V(); let seen: Boss | null = null, time = 0, scream = 0, spit = 0, rumble = 0, jolt = 0, spark = 0, farX = 62, lastFall = 0, next = 0;
  const world3 = (o: THREE.Object3D, p: P, out: THREE.Vector3) => out.set(...p).applyMatrix4(o.matrixWorld);
  /** Where one of its claws is: hanging, raised over the mark, driven down, pulled out again. */
  const clawAt = (limb: number, s: Attack | undefined, out: THREE.Vector3): number => {
    const side = limb % 2 ? 1 : -1, back = limb > 1; world3(body, [side * (back ? 58 : 38), (back ? -34 : -48) + Math.sin(time * 0.9 + limb * 1.9) * 4, (back ? 48 : 60) + Math.sin(time * 0.7 + limb) * 4], out); if (!s) return 0;
    const t = s.t, up = ease(t / 0.8), down = clamp((t - 1.04) / (BOSS.clawWarn - 1.04)) ** 3, gone = ease((t - BOSS.clawWarn - BOSS.clawStay) / BOSS.clawLift), k = up * (1 - gone); a.set(s.to.x + side * 3 * (1 - down), 46 * (1 - down) - 0.7 * down + 6 * Math.sin(Math.min(1, t / 1.04) * Math.PI), s.to.z - 5 * (1 - down)); out.lerp(a, k); return k;
  };
  const show = (on: boolean) => { root.visible = on; };
  world.poses.push(() => { const was = root.visible, some = [...marks, ...lines].map(x => x.m), vis = some.map(m => m.visible); root.visible = true; for (const m of some) m.visible = true; return () => { root.visible = was; some.forEach((m, i) => { m.visible = vis[i]; }); }; });

  return {
    root, ready, get rumble() { return rumble; }, get visible() { return root.visible; },
    events(events: GameEvent[], set: Settings) {
      for (const e of events) {
        if (e.type === 'bossHit') { a.set(e.pos.x, e.pos.y, e.pos.z); b.set(e.dir.x, e.dir.y, e.dir.z).negate(); if (e.eye >= 0) { eyes[e.eye].hurt = 1; effects.gush(a, b, e.gun === 'minigun' || e.gun === 'lightning' || e.gun === 'plasma' ? 0.35 : 1, set); } else if (Math.random() < 0.6) effects.chip(a, b); }
        else if (e.type === 'bossEye') { const y = eyes[e.eye]; y.bleed = 5; jolt = 1; scream = Math.max(scream, 0.8); a.set(e.pos.x, e.pos.y, e.pos.z); b.set(0, 0.15, 1).applyQuaternion(head.quaternion); effects.gush(a, b, 4, set); effects.gush(a, b, 3, set); fireworks.flare(a, 16, set); }
        else if (e.type === 'bossReel') scream = 4.6; else if (e.type === 'bossDead') { scream = 5; jolt = 1; } else if (e.type === 'bossSpit') { spit = 1; fireworks.flare(a.set(e.pos.x, e.pos.y, e.pos.z), 5, set); effects.gush(a, b.set(0, 0.2, 1), 0.7, set); }
        else if (e.type === 'bossFell') { fireworks.pyre(a.set(e.pos.x, 0, e.pos.z), set); for (let i = 0; i < 46; i++) fireworks.dust(a.set(rand(-110, 110), rand(-50, 0), rand(-300, -120)), b.set(rand(-20, 20), rand(60, 190), rand(20, 90)), rand(38, 70), rand(4.5, 7.5)); }
        else if (e.type === 'bossStep') for (let i = 0; i < 9; i++) fireworks.dust(a.set(e.pos.x + rand(-60, 60), rand(-34, -6), e.pos.z + rand(-12, 30)), b.set(rand(-6, 6), rand(3, 9), rand(0, 8)), rand(9, 16), rand(2.5, 4));
        else if (e.type === 'claw') { fireworks.slam(a.set(e.pos.x, 0.1, e.pos.z), set); }
        else if (e.type === 'beamFire') spark = 0;
      }
    },
    /** Before anything is drawn. me: the eye it stares at. */
    update(g: Game, dt: number, camera: THREE.PerspectiveCamera, height: number, set: Settings) {
      const s = g.boss; time += dt; rumble = 0; glows.clear();
      if (!s) { if (seen) { seen = null; show(false); } glows.done(); return; }
      if (seen !== s) { seen = s; show(true); scream = spit = jolt = 0; lastFall = 0; for (const y of eyes) { y.bleed = y.hurt = 0; } farX = world.film.near ? FROM.x : world.giantX(); if (!s.short) world.strike(); }
      me.set(g.player.pos.x, g.player.pos.y + EYE, g.player.pos.z); const dying = s.phase === 'dying', arriving = s.phase === 'arrive', w = !arriving || s.short ? 1 : clamp(s.t / BOSS.arrive / BOSS.walk), bend = ease(s.bend), fall = s.fall, lean = leaning(fall), tall = TALL - STREET;
      offset.set(arriving && !s.short ? (farX - FROM.x) * (1 - ease(w)) : 0, 0, 0); scream = Math.max(0, scream - dt); spit = Math.max(0, spit - dt * 2.2); jolt *= Math.exp(-dt * 3.4);
      const cry = clamp(scream * 1.6) * (0.75 + 0.25 * Math.sin(time * 31)), pain = jolt * Math.sin(time * 24) * 0.09;
      body.position.set(s.root.x + offset.x + Math.sin(time * 0.35) * 1.5, STREET + tall * Math.cos(lean) + Math.sin(time * 0.6) * 1.6 - Math.abs(Math.sin(w * BOSS.steps * Math.PI)) * 5 * (arriving ? 1 : 0), s.root.z - tall * Math.sin(lean)); body.rotation.set(0.32 * bend - lean - (dying ? 0.16 * ease(s.t / 2.6) : 0), 0, (arriving ? Math.sin(w * BOSS.steps * Math.PI) * 0.05 : 0) + (dying ? Math.sin(s.t * 1.3) * 0.05 : 0), 'YXZ'); body.updateMatrixWorld();
      head.position.set(s.pos.x + offset.x + pain * 9, s.pos.y + Math.sin(time * 3.1) * 0.12, s.pos.z); head.rotation.set(s.pitch - cry * (s.phase === 'reel' || dying ? 0.42 : 0.1) - lean, s.yaw + pain, Math.sin(time * 0.53) * 0.05 + pain + (dying ? Math.sin(s.t * 1.1) * 0.2 : 0), 'YXZ');
      jaw.rotation.x = -0.1 + 0.05 * Math.sin(time * 1.1) + 0.32 * Math.max(cry, Math.sin(Math.min(1, spit) * Math.PI)) + (dying ? 0.1 : 0); feelers.forEach((m, i) => { const side = i ? 1 : -1; m.rotation.set(0.12 * Math.sin(time * 2.1 + i * 1.4) - 0.5 * cry, side * (0.1 + 0.14 * Math.sin(time * 1.7 + i) + 0.5 * cry), side * 0.1 * Math.sin(time * 2.6 + i * 2)); }); head.updateMatrixWorld(true); throat.uK.value = 0.25 + 0.9 * Math.max(cry, spit);

      // Eyes: they never let go of you. Lids part for the pair whose turn it is.
      const open = s.phase === 'fight' ? openEyes(s) : [], beams = s.attacks.filter(x => x.kind === 'beam'), heat = beams.reduce((m, x) => Math.max(m, x.t < BOSS.warn ? x.t / BOSS.warn : 1), 0), look = c.copy(me); let lit = 0; for (const l of eyeLight) l.w *= Math.exp(-dt * 6);
      eyes.forEach((y, i) => {
        const dead = s.eyes[i] <= 0, want = dead ? 1 : open.includes(i) ? 0.86 + 0.14 * heat - (Math.sin(time * 0.9 + i * 0.1) > 0.992 ? 0.8 : 0) : arriving || s.phase === 'reel' ? 0.04 : 0.1; y.hurt = Math.max(0, y.hurt - dt * 7); y.u.uOpen.value += (Math.max(0.03, want - y.hurt * 0.14) - y.u.uOpen.value) * Math.min(1, dt * 5); y.u.uBurst.value = dead ? 1 : 0; y.u.uHeat.value = open.includes(i) ? heat : 0;
        if (!dead) { y.m.lookAt(look); y.m.rotation.x = Math.max(-0.5, Math.min(0.6, y.m.rotation.x)); y.m.rotation.y = Math.max(-0.6, Math.min(0.6, y.m.rotation.y)); y.m.rotation.z = 0; } else y.m.rotation.set(0, 0, 0);
        y.m.getWorldPosition(d); if (open.includes(i)) { const l = eyeLight[lit++ % 2]; l.set(d.x, d.y, d.z, 0.55 * y.u.uOpen.value * (1 + heat * 2 + y.hurt)); b.copy(camera.position).sub(d).normalize(); glows.add(a.copy(d).addScaledVector(b, EYES[i].r * 1.3), EYES[i].r * (3.2 + heat * 1.6), HOT, 0.1 + heat * 0.16 + y.hurt * 0.1); }
        if (y.bleed > 0) { y.bleed -= dt; if (Math.random() < dt * 26) { b.set(0, -0.1, 1).applyQuaternion(head.quaternion); effects.gush(d, b, 0.5 * y.bleed / 5 + 0.1, set, 2); } }
      });
      for (let i = lit; i < 2; i++) if (eyeLight[i].w < 0.01) eyeLight[i].w = 0; shared.uRage.value += ((arriving ? 0 : dying ? 1 : s.act * 0.36 + (s.phase === 'reel' ? 0.5 : 0) + heat * 0.15) - shared.uRage.value) * Math.min(1, dt * 1.5); if (cry > 0) glows.add(world3(head, [0, -11, 14], a), 17, EMBER, 0.3 * cry);

      // The neck folds away inside the back while it stands upright.
      world3(body, [0, 12, 10 + 26 * bend], q[0]); world3(body, [0, 12 + 20 * bend, 12 + 58 * bend], q[1]); world3(head, [0, 3, -13], q[3]); world3(head, [0, 3 + 14 * bend, -13 - 34 * Math.max(0.3, bend)], q[2]); rope(0, q, [17, 15, 12, 11.5]);
      const step = w * BOSS.steps, n = Math.floor(step), f = step - n;
      for (let i = 0; i < 4; i++) {
        const side = i < 2 ? -1 : 1, outer = i === 0 || i === 3, group = i % 2, moving = arriving && !s.short && n % 2 === group && w < 1, k = Math.max(0, Math.min(BOSS.steps, moving ? n - 0.5 + 2 * ease(f) : n + 0.5)) / BOSS.steps, lift = moving ? Math.sin(f * Math.PI) * 34 : 0;
        const x = s.short || !arriving ? STAND.x : FROM.x + (STAND.x - FROM.x) * k, z = s.short || !arriving ? STAND.z : FROM.z + (STAND.z - FROM.z) * k; world3(body, [side * (outer ? 46 : 24), outer ? -14 : -24, outer ? 2 : 12], q[0]); q[3].set(x + offset.x + side * (outer ? 63 : 24), STREET + lift, z + (outer ? 0 : 15)); q[1].copy(q[0]).add(a.set(side * (outer ? 34 : 13), 22 + lift * 0.5, 16)); q[2].copy(q[3]).add(a.set(side * (outer ? 12 : 5), 92, 14 + lift * 0.2)); rope(1 + i, q, [15, 13, 7, 6], 0);
      }
      for (let i = 0; i < 4; i++) {
        const s1 = s.attacks.find(x => x.kind === 'claw' && x.limb === i), side = i % 2 ? 1 : -1, k = clawAt(i, s1, tips[i]); if (dying) tips[i].y += 40 * ease(s.t / 2) * (1 - fall) + 30 * fall; world3(body, [side * (i > 1 ? 58 : 48), i > 1 ? 14 : 2, 8], q[0]); q[3].copy(tips[i]); q[1].copy(q[0]).add(a.set(side * (20 - 10 * k), 44, 26 + 12 * k)); q[2].copy(q[3]).add(a.set(side * (13 - 8 * k), 40 + 14 * k, -12 + 4 * k)); rope(5 + i, q, [7.5, 6.4, 4.8, 0.45], 1, 1);
      }
      for (let i = 0; i < 7; i++) { const x = (i - 3) * 13; world3(body, [x, -30 + Math.abs(i - 3) * 4, 8 + (i % 2) * 8], q[0]); const sway = Math.sin(time * 0.6 + i * 1.3), long = 46 + (i * 37 % 30); q[1].copy(q[0]).add(a.set(sway * 3, -long * 0.33, 5)); q[2].copy(q[0]).add(a.set(sway * 9, -long * 0.7, 3 + sway * 4)); q[3].copy(q[0]).add(a.set(sway * 16, -long, 9 + Math.cos(time * 0.7 + i) * 8)); rope(9 + i, q, [4.4, 3.4, 2, 0.2]); }
      for (let i = 0; i < 9; i++) { const x = (i - 4) / 4, m = Math.abs(x), long = 13 + (i * 53 % 9) - m * 3; world3(jawIn, [x * 10.5, -18.6 + m * m * 4.4, 17 - m * m * 9], q[0]); const sway = Math.sin(time * 1.3 + i * 1.7), flare = cry * 5; q[1].copy(q[0]).add(a.set(sway * 0.8 + x * flare, -long * 0.34, 1.6)); q[2].copy(q[0]).add(a.set(sway * 2.3 + x * flare * 2, -long * 0.72 + flare, 0.6 + sway + flare)); q[3].copy(q[0]).add(a.set(sway * 4.4 + x * flare * 3, -long + flare * 2.2, 3 + Math.cos(time * 1.1 + i * 2.2) * 2.6 + flare * 2)); rope(16 + i, q, [1.9, 1.5, 0.9, 0.08], 1, 0, 0.7); }
      for (const x of pts) x.needsUpdate = true;

      // Marks, beams and what they burn.
      let used = 0, ray = 0; for (const m of marks) m.m.visible = false; for (const l of lines) l.m.visible = false; spark -= dt;
      for (const x of s.attacks) {
        const m = marks[used++]; if (!m) break; const claw = x.kind === 'claw'; if (claw && x.landed) { if (x.t < BOSS.clawWarn + BOSS.clawStay) rumble = Math.max(rumble, 0); used--; continue; } m.m.visible = true; m.u.uClaw.value = claw ? 1 : 0;
        if (claw) { m.u.uK.value = clamp(x.t / BOSS.clawWarn); m.u.uSize.value.set(6.6, 6.6); m.m.rotation.y = 0; m.m.position.set(x.to.x, 0.03, x.to.z); m.m.scale.set(6.6, 1, 6.6); continue; }
        const len = Math.hypot(x.to.x - x.from.x, x.to.z - x.from.z) / 2, k = clamp((x.t - BOSS.warn) / BOSS.sweep); m.u.uK.value = clamp(x.t / 0.5); m.u.uAt.value = x.t > BOSS.warn ? k : 0; m.u.uSize.value.set(len, 2.4); m.m.position.set((x.from.x + x.to.x) / 2, 0.034, (x.from.z + x.to.z) / 2); m.m.rotation.y = -Math.atan2(x.to.z - x.from.z, x.to.x - x.from.x); m.m.scale.set(len, 1, 2.4);
        if (x.t < BOSS.warn) continue; const p = beamPoint(x), on = isOn(p); a.set(p.x, on ? 0.05 : -14, p.z); if (!on) a.z -= 3; rumble = Math.max(rumble, 0.34);
        for (const i of open) { const l = lines[ray++]; if (!l) break; eyes[i].m.getWorldPosition(b); d.copy(a).sub(b); const far = d.length(); l.m.visible = true; l.m.position.copy(b); l.m.quaternion.setFromUnitVectors(FORWARD, d.divideScalar(far)); const wide = 0.42 * (0.9 + 0.1 * Math.sin(time * 90 + i)); l.m.scale.set(wide, wide, far); l.u.uL.value = far; l.u.uK.value = set.flashes ? 1 : 0.6; }
        if (on) { glows.add(b.set(p.x, 0.5, p.z), 5, HOT, 0.7 * clamp((b.distanceTo(camera.position) - 1) / 9)); if (spark <= 0 && dt > 0) fireworks.scorch(a, set); }
      }
      if (spark <= 0) spark = 0.028;
      // It bursts from inside, goes over backwards, and the city shakes. Then the dust comes for the roof.
      if (dying) {
        if (s.t < BOSS.lands) { rumble = Math.max(rumble, 0.16 + 0.5 * fall); lastFall += dt; if (lastFall > next) { lastFall = 0; next = rand(0.14, 0.42); fireworks.rupture(world3(body, [rand(-52, 52), rand(-46, 34), rand(26, 40)], a), rand(9, 19), set); } }
        else { rumble = Math.max(rumble, 0.9 * Math.exp(-(s.t - BOSS.lands) * 0.9)); lastFall += dt; while (lastFall > 0.045) { lastFall -= 0.045; if (s.t > BOSS.lands + 0.9 && s.t < BOSS.lands + 2.9) fireworks.dust(a.set(rand(-32, 32), rand(-4, 9), rand(-52, -26)), b.set(rand(-3, 3), rand(0, 2.6), rand(20, 34)), rand(9, 18), rand(3, 4.6)); } }
      }
      else if (cry > 0.3 && s.phase === 'reel') rumble = Math.max(rumble, 0.3 * cry);
      glows.mat.uniforms.uH.value = height / (2 * Math.tan(camera.fov * Math.PI / 360)); glows.done();
    },
  };
}
const FORWARD = new THREE.Vector3(0, 0, 1), isOn = (p: { x: number; z: number }) => Math.max(Math.abs(p.x), Math.abs(p.z)) <= ROOF;

