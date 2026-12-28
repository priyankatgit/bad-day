import * as THREE from 'three';
import { NOISE } from '../render/glsl';
import { kmhAt, LIGHT } from './map';

const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Where a star seems to stand from a moving ship. c: cosine of the angle between the nose and the star. The faster, the closer to the nose. */
export const bend = (beta: number, c: number): number => (c + beta) / (1 + beta * c);
/** A second on board, counted by the clocks at home. */
export const gamma = (beta: number): number => 1 / Math.sqrt(1 - beta * beta);
/** How much quicker the light of that star swings: above 1 bluer and brighter, below 1 redder and darker. */
export const doppler = (beta: number, c: number): number => gamma(beta) * (1 + beta * c);
/** The oldest light there is, 2.725 degrees above absolute zero. Straight ahead it gets hotter by the same factor. */
export const oldLight = (beta: number): number => 2.725 * doppler(beta, 1);
/** The colour of something that glows because it is hot, the strongest part 1. */
export function heatColour(kelvin: number): [number, number, number] {
  const t = Math.min(400, Math.max(10, kelvin / 100)), hold = (x: number) => Math.min(255, Math.max(0, x)), c = [t <= 66 ? 255 : hold(329.7 * (t - 60) ** -0.1332), t <= 66 ? hold(99.47 * Math.log(t) - 161.12) : hold(288.12 * (t - 60) ** -0.0755), t >= 66 ? 255 : t <= 19 ? 0 : hold(138.52 * Math.log(t - 10) - 305.04)].map(x => (x / 255) ** 2.2), m = Math.max(...c); return [c[0] / m, c[1] / m, c[2] / m];
}
export interface Warp { /** Part of light speed. Real. */ beta: number; /** The glow round the ship: the thin gas of space hits it like a beam. */ aura: number; /** The light of the whole sky, gathered in front of you. */ core: number; /** Gas and light that stream past. */ stream: number; /** Past light speed. Imagined, all of it. */ deep: number }
/** v: speed of the picture, in Earths a second. leap: 0 to 1, the jump between stars. */
export function warpOf(v: number, leap: number): Warp {
  const q = v + (Math.max(v, 84) - v) * S(0, 1, leap), beta = Math.min(0.985, kmhAt(q) / 3600 / LIGHT), deep = S(21, 58, q); return { beta, aura: 0.72 * S(0.3, 0.985, beta) + 0.28 * deep, core: 0.55 * S(0.35, 0.985, beta) + 0.45 * deep, stream: 0.3 * S(0.4, 0.985, beta) + 0.7 * S(19, 60, q), deep };
}

/** Everything you see when the ship is very fast: the river of light, the gathered sky ahead, and the glow round the ship. */
export function createWarp(small: boolean) {
  const u = { uT: { value: 0 }, uRun: { value: 0 }, uAim: { value: new THREE.Vector3(0, 0, -1) }, uX: { value: new THREE.Vector3(1, 0, 0) }, uY: { value: new THREE.Vector3(0, 1, 0) }, uStream: { value: 0 }, uDeep: { value: 0 }, uCore: { value: 0 }, uBeta: { value: 0 }, uBurst: { value: 0 } };
  // The river: a tube without end, seen from inside. Three layers at three distances, so that the near ones overtake the far ones.
  const river = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(q.xy, q.w * .99999, q.w); }', fragmentShader: `${NOISE} varying vec3 d; uniform float uT, uRun, uStream, uDeep, uCore, uBeta, uBurst; uniform vec3 uAim, uX, uY;
    /* wide: threads round the tube. long: how far a thread runs. */
    float threads(vec2 a, float z, float wide, float lng, float seed){ float n = vnoise(vec3(a * wide, z * lng + seed)), m = vnoise(vec3(a * wide * 2.7 + 5., z * lng * 1.7 + seed * 1.3)); return n * .68 + m * .32; }
    void main(){ vec3 e = normalize(d); float c = dot(e, uAim), s = sqrt(max(1. - c * c, 1e-6)), z = c / s, wayOff = acos(clamp(c, -1., 1.)); vec2 a = vec2(dot(e, uX), dot(e, uY)) / s;
      /* Far ahead the threads are finer than a pixel: there they melt into light. */ float ahead = smoothstep(.03, .3, s) , back = smoothstep(-.95, -.1, c), side = ahead * mix(.25, 1., back); vec3 col = vec3(0.);
      if (uStream > .004) {
        /* A slow turn of the whole river, like water going down. */ float w = uT * .05 + z * .05 * uDeep, cw = cos(w), sw = sin(w); a = mat2(cw, sw, -sw, cw) * a;
        float far1 = threads(a, z * .55 - uRun * .33, 3.2, .22, 3.), mid = threads(a, z * .8 - uRun * .62, 9., .3, 11.), broad = fbm(vec3(a * 1.5, z * .12 - uRun * .09));
        float veil = smoothstep(.4, .8, broad), t1 = pow(smoothstep(.54, .95, far1), 2.), t2 = pow(smoothstep(.6, .97, mid), 2.6);
        ${small ? 'float t3 = 0.;' : 'float near1 = threads(a, z * 1.1 - uRun, 24., .42, 23.), t3 = pow(smoothstep(.66, .98, near1), 2.6);'}
        vec3 blue = vec3(.16,.36,1.05), ice = vec3(.75,.95,1.35), violet = vec3(.42,.2,.95), gold = vec3(1.35,.72,.28), ember = vec3(.75,.12,.05);
        /* Ahead blue and white, at your side violet, behind you red: the light of things you leave. */ vec3 tone = mix(ember, mix(violet, blue, smoothstep(.1, .75, c)), smoothstep(-.55, .2, c)); float warm = smoothstep(.55, .78, vnoise(vec3(a * 1.3 + 9., z * .1 - uRun * .05 + 40.)));
        col += tone * veil * (.07 + .2 * uDeep) * (.35 + t1); col += mix(tone * 1.6, gold, warm * .8) * t1 * (.3 + .5 * uDeep); col += mix(ice, gold * 1.3, warm * .6) * t2 * (.4 + .75 * uDeep) * mix(.35, 1., smoothstep(-.3, .5, c)); col += ice * t3 * (.25 + .95 * uDeep);
        col *= side * uStream * (1. + .8 * uBurst); }
      /* All the starlight of the sky, gathered in front of you. */
      float sharp = mix(30., 20., uDeep), glow1 = exp(-wayOff * sharp), glow2 = exp(-wayOff * mix(7.5, 5., uDeep)), rays = .72 + .28 * vnoise(vec3(a * 5., uT * .22)) + .3 * (vnoise(vec3(a * 17., uT * .5 + 7.)) - .5);
      col += (vec3(2.6,2.9,3.6) * glow1 + mix(vec3(.2,.36,.95), vec3(.32,.4,1.05), uDeep) * glow2 * rays * .8 + vec3(.55,.2,.09) * exp(-abs(wayOff - .42) * 9.) * .10 * uBeta) * uCore * (1. + 1.4 * uBurst);
      gl_FragColor = vec4(col, 1.); }` })); river.frustumCulled = false; river.renderOrder = -8.6;
  // The glow round the ship: a bow wave that opens in front of the nose and streams away far behind.
  const pts: THREE.Vector2[] = [], N = small ? 26 : 40; for (let i = 0; i <= N; i++) { const s = i / N, y = s * s; pts.push(new THREE.Vector2(0.02 + 6.6 * Math.sqrt(1 - (1 - Math.min(1, s * 1.9)) ** 2) + 3.6 * y, -10.2 + y * 96)); }
  const shell = (scale: number, k: number, seed: number) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts, small ? 36 : 64).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: u.uT, uA: glowing, uDeep: u.uDeep, uBurst: u.uBurst, uK: { value: k }, uS: { value: seed } }, vertexShader: 'varying vec3 p, n, v; void main(){ p = position; n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); v = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: `${NOISE} varying vec3 p, n, v; uniform float uT, uA, uDeep, uBurst, uK, uS; void main(){
      float y = clamp((p.z + 10.2) / 96., 0., 1.), l = length(v), f = 1. - abs(dot(normalize(n), v / l)); vec2 a = normalize(p.xy + 1e-4);
      float flow = vnoise(vec3(a * 2.2, p.z * .07 - uT * 3.1) + uS) * .6 + vnoise(vec3(a * 7., p.z * .1 - uT * 6.4) + uS) * .4, rim = pow(f, 2.6), nose = exp(-y * 26.);
      /* Only a thin skin of light at the edge, and torn threads further back. */ float body = rim * (.35 + 1.1 * smoothstep(.35, .8, flow)) * pow(1. - y, 2.2) * smoothstep(0., .004, y) + nose * f * .7; vec3 c = mix(vec3(.62,.85,1.6), mix(vec3(.2,.38,1.25), vec3(.5,.26,1.2), smoothstep(.04, .4, y)), smoothstep(0., .1, y)); c = mix(c, vec3(1.4,.8,.36), .55 * uDeep * smoothstep(.55, .8, vnoise(vec3(a * 1.6 + 3., p.z * .03 - uT * .9))));
      /* It does not stand between you and the picture. */ gl_FragColor = vec4(c * body * uA * uK * (.55 + 1.2 * uBurst) * smoothstep(8., 30., l), 1.); }` })); m.scale.set(scale, scale, 1); m.frustumCulled = false; m.renderOrder = 3; return m; }, glowing = { value: 0 }, hull = new THREE.Group(), shells = small ? [shell(1, 1, 0)] : [shell(1, 1, 0), shell(1.22, 0.55, 9.3)]; hull.add(...shells);
  const group = new THREE.Group(); group.add(river); let run = 0, burst = 0;
  return { group, hull, u, /** The moment the ship breaks through, 1 to 0. */ get burst() { return burst; }, hit(power = 1) { burst = Math.max(burst, power); },
    /** ship: where the ship stands in the picture. face: where it looks. */
    update(dt: number, t: number, w: Warp, face: THREE.Quaternion, ship: THREE.Object3D, seat: boolean) {
      burst *= Math.exp(-dt * 1.25); if (burst < 0.004) burst = 0; run = (run + dt * (1.2 + 5 * w.stream + 9 * w.deep + 5 * burst)) % 4096; u.uT.value = t % 900; u.uRun.value = run; u.uStream.value = w.stream; u.uDeep.value = w.deep; u.uCore.value = w.core; u.uBeta.value = w.beta; u.uBurst.value = burst; u.uAim.value.set(0, 0, -1).applyQuaternion(face); u.uX.value.set(1, 0, 0).applyQuaternion(face); u.uY.value.set(0, 1, 0).applyQuaternion(face);
      river.visible = w.stream > 0.004 || w.core > 0.004; glowing.value = w.aura * (seat ? 0.35 : 1); hull.visible = w.aura > 0.01; hull.position.copy(ship.position); hull.quaternion.copy(ship.quaternion); hull.translateY(3);
    },
    dispose() { river.geometry.dispose(); (river.material as THREE.Material).dispose(); for (const m of shells) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } } };
}
export type WarpView = ReturnType<typeof createWarp>;
