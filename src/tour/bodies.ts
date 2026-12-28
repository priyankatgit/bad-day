import * as THREE from 'three';
import { NOISE } from '../render/glsl';
import { paint, paintReady, waiting } from '../cinema/bake';
import { createTurn } from '../render/turn';
import { planet, type World as Painted } from '../cinema/planets';
import { galaxy, SATURN_RINGS, type GalaxyKind } from '../cinema/space';
import { direction } from './air';
import type { World } from './worlds';

const AIRS: Partial<Record<Painted, [number, number, number, number]>> = { earth: [0.22, 0.52, 1.3, 1.5], venus: [1.25, 0.95, 0.5, 0.9], mars: [0.95, 0.6, 0.4, 0.45], jupiter: [0.85, 0.62, 0.42, 0.6], saturn: [0.85, 0.68, 0.42, 0.55], uranus: [0.4, 0.95, 1.1, 0.75], neptune: [0.2, 0.42, 1.35, 0.9] };
/** Clouds under a high Sun are painted almost twice as bright as white. From close by they fill half the picture, and the lens turned all of it to fog. The brightest part bends towards white and never reaches it. */
const KNEE = 0.34, TOP = 0.78;
export const soften = (x: number): number => (x <= KNEE ? x : KNEE + (TOP - KNEE) * (1 - Math.exp((KNEE - x) / (TOP - KNEE))));
/** The blue rim of air is laid on after this, and may shine. */
export const BEFORE_RIM = 'c += rim * f * uP';
const softly = (shader: string) => shader.replace(BEFORE_RIM, `float most = max(c.r, max(c.g, c.b)); if (most > ${KNEE}) c *= (${KNEE} + ${(TOP - KNEE).toFixed(2)} * (1. - exp((${KNEE} - most) / ${(TOP - KNEE).toFixed(2)}))) / most; ${BEFORE_RIM}`);
/** From only 400 km up the painted clouds would look blurred, and the air as thick as a wall. There the clouds break up into small crisp ones that throw shadows, and the air becomes a thin bright line. uLow: 0 from far away, 1 from up there. */
const LOW_AIR = 1.0125, HIGH_AIR = 1.032, LOW: [string, string][] = [
  ['uniform float uP, uTime, uR, uDim;', 'uniform float uP, uTime, uR, uDim, uLow; varying vec3 vS;'],
  ['void main(){ vec3 d = normalize(vL)', `float heap(vec3 p, float px){ float s = 0., a = .5, m = 0.; for (int i = 0; i < 7; i++) { float see = smoothstep(.9, .3, px); if (see <= 0.) break; float v = vnoise(p); s += a * (i == 0 ? v : mix(v, 1. - abs(2. * v - 1.), .45)) * see; m += a * see; p = p.yzx * 2.17 + 3.1; px *= 2.17; a *= .7; } return m > 0. ? s / m : .5; }
    /* One lamp in a box of air, if there is one at all. A lamp smaller than a point of the picture is drawn as big as that point, and as much weaker. */
    float lamp(vec3 p, vec3 up, float px, float chance, float size){ vec3 i = floor(p), f = p - i - .5; float h = hash1(i + 3.3); if (h > chance) return 0.; float big = size * (.45 + 1.1 * pow(hash1(i + 11.7), 3.)), r = max(big, px * .75); vec3 o = (vec3(hash1(i + 5.1), hash1(i + 9.7), hash1(i + 1.9)) - .5) * .42, v = f - o; v -= up * dot(v, up) * .72; float q = dot(v, v) / (r * r); return (exp(-q * 1.6) + .07 * exp(-q * .16)) * big * big / (r * r) * smoothstep(.62, .3, px); }
    vec3 lampsOf(vec3 d, float m, float px){ float k = smoothstep(.02, .6, m); if (k <= 0.) return vec3(0.); float w = vnoise(d * 38.), thick = k * (.35 + 1.1 * smoothstep(.3, .75, w)); vec3 b = d + (vec3(vnoise(d * 300.), vnoise(d * 300. + 7.), vnoise(d * 300. + 13.)) - .5) * .0028;
      float city = lamp(b * 46., d, px * 46., thick * .55, .085), town = lamp(b * 128. + 4., d, px * 128., thick * .8, .062), small = lamp(b * 330. + 9., d, px * 330., thick * .85, .055) + lamp(d * 610. + 2., d, px * 610., thick * .9, .07);
      /* Streets inside, dark parks between them. */ float s1 = smoothstep(.9, .3, px * 900.), s2 = smoothstep(.9, .3, px * 2300.), grain = mix(1., .25 + 1.5 * smoothstep(.3, .75, vnoise(d * 900.)), s1) * mix(1., .35 + 2.6 * pow(vnoise(d * 2300.), 2.4), s2);
      float n = abs(vnoise(d * 74. + 3.) - .5), wide = .006 + px * 74. * .8, road = smoothstep(wide, wide * .3, n) * .006 / wide * mix(.5, 1.6 * smoothstep(.35, .8, vnoise(d * 1500.)), smoothstep(.9, .3, px * 1500.));
      float x = (city * 3.4 + town * 2.4) * grain + small * 1.5 + road * .9 * thick + .014 * thick; x *= 1.7; return vec3(1.,.6,.25) * x + vec3(1.,.86,.62) * x * x * .35; }
    void main(){ vec3 d = normalize(vL)`],
  ['c = t.rgb * (1. - sh * .6);', `float low = uLow * smoothstep(.004, .0015, px); vec3 lift = vec3(0.); if (low > 0.) { vec3 bend = vec3(vnoise(d * 64.), vnoise(d * 64. + 7.), vnoise(d * 64. + 13.)) - .5, p = d * 120. + bend * 1.9; float n1 = smoothstep(.3, .7, heap(p, px * 120.)), n2 = smoothstep(.3, .7, heap(p + vS * .3, px * 120.)), was = cloud, thin = .5 + .5 * vnoise(d * 22.), k1 = .1 + .86 * (1. - n1), k2 = .1 + .86 * (1. - n2); cloud = mix(cloud, max(smoothstep(k1 - .16, k1 + .3, was * 1.05) * (.4 + .6 * smoothstep(.15, .85, n1 * .62 + was * .45)), was * .34 * thin), low); sh = mix(sh, smoothstep(k2 - .16, k2 + .3, sh * 1.05), low); up = mix(up, cloud - clamp((n1 - n2) * .62, -.2, .18), low); float grain = heap(d * 420., px * 420.); t.rgb *= mix(1., .62 + .76 * grain, low * t.a); }
          c = t.rgb * (1. - sh * .6);`],
  ['+ night + vec3(.0025,.0045,.011) * (.4 + cloud);', `+ mix(night, towns, uLow) + mix(vec3(.0025,.0045,.011) * (.4 + cloud), vec3(.0034,.005,.0092) * (.55 + 1.15 * cloud * cloud), uLow);`],
  ['vec3 warm = mix(vec3(1.2,.55,.28)', `/* The glow of a land falls apart into cities, towns, villages and the roads between them. */ vec3 towns = night; if (uLow > 0. && l < .05) towns = lampsOf(d, textureGrad(uMask, uv, ux, uy).g, px) * smoothstep(.05, -.14, l) * (1. - cloud * .8);
        vec3 warm = mix(vec3(1.2,.55,.28)`],
  ['float f = pow(1. - mu, 3.4), lit', 'float f = mix(pow(1. - mu, 3.4), .62 * (1. - exp(-.05 / max(mu, .012))), uLow), lit'],
];
const SHELL: [string, string][] = [['uniform float uDim, uP;', 'uniform float uDim, uP, uLow;'], [`/ ${Math.sqrt(1 - 1 / HIGH_AIR ** 2).toFixed(4)};`, `/ sqrt(1. - 1. / pow(mix(${HIGH_AIR.toFixed(4)}, ${LOW_AIR.toFixed(4)}, uLow), 2.));`], ['vec4(warm * pow(clamp(e, 0., 1.), 2.6)', 'vec4(mix(warm * pow(clamp(e, 0., 1.), 2.6), warm * pow(clamp(e, 0., 1.), 3.4) * .9 + vec3(.5,.62,.7) * pow(clamp(e, 0., 1.), 16.) * smoothstep(-.05, .3, l), uLow)'], ['* (1. + 5. * behind), 1.)', '* (1. + 5. * behind) + /* At night the air itself glows, very faintly, in a thin line. */ uLow * vec3(.026,.032,.012) * exp(-pow((e - .5) / .14, 2.)) * smoothstep(.1, -.3, l), 1.)']];
const nearer = (m: { vertexShader: string; fragmentShader: string }, shell: boolean) => { for (const [a, b] of shell ? SHELL : LOW) { if (!m.fragmentShader.includes(a)) throw new Error(`Earth changed: ${a}`); m.fragmentShader = m.fragmentShader.replace(a, b); } m.vertexShader = shell ? m.vertexShader.replace('varying vec3 vN, vW; void main(){', 'uniform float uLow; varying vec3 vN, vW; void main(){').replace('vec4(position, 1.)', `vec4(position * mix(1., ${(LOW_AIR / HIGH_AIR).toFixed(5)}, uLow), 1.)`) : m.vertexShader.replace('void main(){', 'uniform vec3 uSun; varying vec3 vS; void main(){ vS = normalize(transpose(mat3(modelMatrix)) * uSun);'); };
/** Puts a shape behind everything that has a place of its own, but in front of the stars. */
const FAR = 'gl_Position.z = gl_Position.w * .99999;';
export function behind(o: THREE.Object3D, order: number, thin: boolean): void {
  o.traverse(x => { const m = x as THREE.Mesh; if (!m.material) return; const mat = m.material as THREE.ShaderMaterial; x.renderOrder = order - (mat.side === THREE.BackSide ? 0.1 : 0); x.frustumCulled = false; if (mat.isShaderMaterial) mat.vertexShader = mat.vertexShader.replace(/\}\s*$/, `${FAR} }`); else mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace(/\}\s*$/, `${FAR} }`); }; mat.depthWrite = false; if (mat.blending === THREE.NormalBlending) { if (thin) mat.blending = THREE.AdditiveBlending; /* Among the see-through things, or the stars would be painted over it. */ mat.transparent = true; } mat.needsUpdate = true; });
}
/** Where worlds stand in the way of the stars: a direction, and how near to it nothing shines. */
export function hides(list: World['bodies']): THREE.Vector4[] {
  const out = [new THREE.Vector4(0, 1, 0, 2), new THREE.Vector4(0, 1, 0, 2)]; let i = 0; for (const b of list) if (!FLAT.has(b.kind) && i < 2) { const d = direction(b.up, b.round); out[i++].set(d.x, d.y, d.z, Math.cos(b.size * Math.PI / 360)); } return out;
}
const FLAT = new Set<string>(['rings', 'andromeda', 'whirlpool', 'sombrero', 'cartwheel']);
/** Rings of ice, flat in x and z, measured in planet radii. */
export function iceRings(r: number, sun: THREE.IUniform<THREE.Vector3>, centre: THREE.IUniform<THREE.Vector3>, up: THREE.IUniform<THREE.Vector3>): THREE.Mesh {
  const g = new THREE.RingGeometry(r * 1.23, r * 2.28, 260, 1); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uSun: sun, uAt: centre, uUp: up, uDim: { value: 1 } }, vertexShader: 'varying vec3 vP, vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `${NOISE} varying vec3 vP, vW; uniform vec3 uSun, uAt, uUp; uniform float uDim; void main(){ float r = length(vP.xz) / ${r.toFixed(3)}, a = 0.; vec3 c = vec3(0.); float n1 = vnoise(vec3(r * 34., 1., 1.)), n2 = vnoise(vec3(r * 150., 4., 1.)), n3 = vnoise(vec3(r * 420., 7., 1.)); ${SATURN_RINGS}
    vec3 o = vW - uAt; float along = dot(o, uSun), off = length(o - along * uSun) / ${r.toFixed(3)}; float shade = along < 0. ? smoothstep(.985, 1.03, off) : 1.; vec3 v = normalize(cameraPosition - vW); float across = pow(max(dot(-v, uSun), 0.), 5.) * 1.1, side = sign(dot(v, uUp)) * sign(dot(uSun, uUp)); gl_FragColor = vec4(c * (.02 + shade * ((side > 0. ? .8 : .34) + across)) * uDim, a * min(1., uDim * 2.)); }` }));
}

/** Planets and galaxies are painted once and used everywhere: from the ship, and in the skies of other worlds. */
export function createBodies(r: THREE.WebGLRenderer) {
  const made = new Map<string, THREE.Group>(), isles = new Map<string, THREE.Group>(), turn = createTurn(r.getContext() as WebGL2RenderingContext);
  const original = (k: Painted) => { let g = made.get(k); if (!g) { const a = AIRS[k] ?? [0, 0, 0, 0]; g = planet(r, k, 1, new THREE.Vector3(1, 0, 0), new THREE.Color(a[0], a[1], a[2]), a[3]); made.set(k, g); } return g; };
  return {
    /** A copy that shares the painting but has its own light and place. */
    planet(kind: Painted, sun: THREE.IUniform<THREE.Vector3>): THREE.Group & { userData: { ball: THREE.Mesh; own: Record<string, THREE.IUniform> } } {
      const g = new THREE.Group(), own: Record<string, THREE.IUniform> = { uSun: sun, uDim: { value: 1 }, uTime: { value: 0 }, uAt: { value: new THREE.Vector3() }, uRing: { value: new THREE.Vector3(0, 1, 0) }, uR: { value: 1 }, uMoons: { value: [new THREE.Vector4(0, 0, 0, 0.0001), new THREE.Vector4(0, 0, 0, 0.0001)] }, uLow: { value: 0 } }; for (const c of original(kind).children as THREE.Mesh[]) { const m = c.material as THREE.ShaderMaterial, n = new THREE.ShaderMaterial({ defines: { ...m.defines }, vertexShader: m.vertexShader, fragmentShader: kind === 'earth' ? softly(m.fragmentShader) : m.fragmentShader, transparent: m.transparent, depthWrite: m.depthWrite, side: m.side, blending: m.blending }); if (kind === 'earth') nearer(n, m.side === THREE.BackSide); n.uniforms = { ...m.uniforms, ...Object.fromEntries(Object.entries(own).filter(([k]) => k in m.uniforms || (k === 'uLow' && kind === 'earth'))) }; const x = new THREE.Mesh(c.geometry, n); g.add(x); g.userData.ball ??= x; } g.userData.own = own; return g as never;
    },
    galaxy(kind: GalaxyKind, stars: number): THREE.Group { let g = isles.get(kind); if (!g) { g = galaxy(r, kind, stars); isles.set(kind, g); } return g; },
    get busy() { return waiting(); }, /** Paints the next picture, once the chip has finished the last one and knows how. */ paint() { if (waiting() && turn.free && paintReady(paint.most === Infinity ? 8 : 2)) turn.given(); }, turn,
  };
}
export type Bodies = ReturnType<typeof createBodies>;
