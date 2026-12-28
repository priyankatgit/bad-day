import * as THREE from 'three';
import { NOISE } from '../render/glsl';
import { paintNext, waiting } from '../cinema/bake';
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
  const made = new Map<string, THREE.Group>(), isles = new Map<string, THREE.Group>();
  const original = (k: Painted) => { let g = made.get(k); if (!g) { const a = AIRS[k] ?? [0, 0, 0, 0]; g = planet(r, k, 1, new THREE.Vector3(1, 0, 0), new THREE.Color(a[0], a[1], a[2]), a[3]); made.set(k, g); } return g; };
  return {
    /** A copy that shares the painting but has its own light and place. */
    planet(kind: Painted, sun: THREE.IUniform<THREE.Vector3>): THREE.Group & { userData: { ball: THREE.Mesh; own: Record<string, THREE.IUniform> } } {
      const g = new THREE.Group(), own: Record<string, THREE.IUniform> = { uSun: sun, uDim: { value: 1 }, uTime: { value: 0 }, uAt: { value: new THREE.Vector3() }, uRing: { value: new THREE.Vector3(0, 1, 0) }, uR: { value: 1 }, uMoons: { value: [new THREE.Vector4(0, 0, 0, 0.0001), new THREE.Vector4(0, 0, 0, 0.0001)] } }; for (const c of original(kind).children as THREE.Mesh[]) { const m = c.material as THREE.ShaderMaterial, n = new THREE.ShaderMaterial({ defines: { ...m.defines }, vertexShader: m.vertexShader, fragmentShader: kind === 'earth' ? softly(m.fragmentShader) : m.fragmentShader, transparent: m.transparent, depthWrite: m.depthWrite, side: m.side, blending: m.blending }); n.uniforms = { ...m.uniforms, ...Object.fromEntries(Object.entries(own).filter(([k]) => k in m.uniforms)) }; const x = new THREE.Mesh(c.geometry, n); g.add(x); g.userData.ball ??= x; } g.userData.own = own; return g as never;
    },
    galaxy(kind: GalaxyKind, stars: number): THREE.Group { let g = isles.get(kind); if (!g) { g = galaxy(r, kind, stars); isles.set(kind, g); } return g; },
    get busy() { return waiting(); }, paint() { if (waiting()) paintNext(); },
  };
}
export type Bodies = ReturnType<typeof createBodies>;
