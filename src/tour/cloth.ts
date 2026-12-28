import * as THREE from 'three';
import { NOISE } from '../render/glsl';
import { skylit } from './detail';

/** Where a point of the middle line of an arm or a leg goes when it bends. s: metres down from the top. The bend is spread between a and b, as in a pressed suit. */
export function bendAt(s: number, turn: number, a: number, b: number): { y: number; z: number; turn: number } {
  const w = Math.abs(turn) < 1e-4 ? (turn < 0 ? -1e-4 : 1e-4) : turn; if (s <= a) return { y: -s, z: 0, turn: 0 }; const k = w / (b - a), f = k * (Math.min(s, b) - a); let y = -a - Math.sin(f) / k, z = -(1 - Math.cos(f)) / k; if (s > b) { y -= Math.cos(w) * (s - b); z -= Math.sin(w) * (s - b); } return { y, z, turn: s >= b ? turn : f };
}
/** The folds of thick cloth round a tube: long slanting ridges that cross each other. About -1 to 1.5, the same after a whole turn. */
export function folds(s: number, a: number, seed: number): number {
  let f = 0; const w = 0.9 * Math.sin(a * 2 + s * 17 + seed) + 0.7 * Math.sin(a * 3 - s * 29 + seed * 2.3); for (let i = 0; i < 4; i++) { const m = [1, -1, 2, -2][i], k = [43, 58, 81, 117][i], x = s * k + a * m + w * (0.8 + i * 0.25) + seed * (1.7 + i * 2.9), r = 1 - Math.abs(Math.sin(x * 0.5)); f += (r * r * 1.7 - 0.62) * [0.6, 0.5, 0.34, 0.24][i] * (0.55 + 0.45 * Math.sin(a * (i + 1) + s * 9 + seed * i)); } return f;
}
/** Marks on the cloth, as distances to their edge in metres, more than 0 inside: x the coloured band, y the tough grey patch. */
export type Mark = (s: number, a: number) => [number, number];
export interface Sleeve { long: number; /** How far it closes above its top, round like a shoulder. */ cap: number; r: (s: number) => number; /** Where it bends. */ zone: [number, number]; /** Height of the ring folds at the joint. */ pleat: number; /** How loose the cloth hangs, 0 to 1. */ loose: (s: number) => number; seed: number; mark?: Mark; /** Thinner from front to back. */ flat?: number; /** How much of the sky a point sees. */ shade?: (s: number, a: number) => number }

/** A skin through rings of points, with true normals, coordinates in metres and room for marks. */
export function loft(cols: number, rows: number, at: (t: number, a: number, out: THREE.Vector3) => number, mark: (t: number, a: number) => [number, number] = () => [-1, -1], round = 0.6): THREE.BufferGeometry {
  const n = (cols + 1) * (rows + 1), p = new Float32Array(n * 3), m = new Float32Array(n * 3), uv = new Float32Array(n * 2), c = new Float32Array(n * 3), ix: number[] = [], v = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), b1 = new THREE.Vector3(), b2 = new THREE.Vector3(), e = 1e-3; let k = 0, long = 0; const was = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) { const t = i / rows; at(t, 0, v); if (i) long += v.distanceTo(was); was.copy(v); for (let j = 0; j <= cols; j++, k++) { const a = j / cols * Math.PI * 2, sky = at(t, a, v); p.set([v.x, v.y, v.z], k * 3); at(t, a - 0.02, a1); at(t, a + 0.02, a2); at(Math.max(0, t - e), a, b1); at(Math.min(1, t + e), a, b2); a2.sub(a1); b2.sub(b1); a1.crossVectors(b2, a2); if (a1.lengthSq() < 1e-16) a1.copy(v).setY(0).add(b1.set(0, i ? -1 : 1, 0)); a1.normalize(); m.set([a1.x, a1.y, a1.z], k * 3); const q = mark(t, a); uv.set([j / cols * round, long], k * 2); c.set([sky, q[0], q[1]], k * 3); } }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
/** One sleeve of the suit, shoulder to wrist or hip to ankle. It bends as cloth does: spread over the joint, tight outside, crumpled inside. */
export function createSleeve(o: Sleeve, cols: number, rows: number) {
  const [a, b] = o.zone, top = -o.cap, /* Most rings lie where it bends, so that every fold there is round. */ S = (t: number) => (t < 0.3 ? top + (a - 0.02 - top) * t / 0.3 : t < 0.76 ? a - 0.02 + (b - a + 0.04) * (t - 0.3) / 0.46 : b + 0.02 + (o.long - b - 0.02) * (t - 0.76) / 0.24), mid = (a + b) / 2, half = (b - a) / 2 + 0.02, near = (s: number) => { const x = Math.min(1, Math.abs(s - mid) / half); return (1 - x * x) ** 2; }, pitch = 0.0285;
  const pleat = (s: number, f: number) => near(s) * o.pleat * (Math.abs(Math.sin(Math.PI * (s - a) / pitch)) ** 0.7 - 0.55) * (0.45 + 0.55 * Math.cos(f) ** 2), radius = (s: number, f: number) => { const cap = s < 0 ? Math.sqrt(Math.max(0, 1 - (s / o.cap) ** 2)) : 1; return cap * (o.r(Math.max(0, s)) + pleat(s, f) + folds(s, f, o.seed) * 0.0052 * o.loose(s) * (1 - 0.6 * near(s))); };
  // Angle 0 is the front, a quarter turn is the wearer's left; the seam lies at the back.
  const g = loft(cols, rows, (t, f, v) => { const s = S(t), x = f + Math.PI, r = radius(s, x); v.set(Math.sin(x) * -r, -s, -Math.cos(x) * r * (o.flat ?? 1)); const low = near(s) * (0.5 - pleat(s, x) / Math.max(o.pleat, 1e-4)) * 0.5 + Math.max(0, 0.25 - folds(s, x, o.seed) * 0.3) * 0.5 * o.loose(s); return (o.shade?.(s, x) ?? 1) * (1 - Math.min(0.55, low)); }, o.mark && ((t, f) => o.mark!(S(t), f + Math.PI)), 2 * Math.PI * o.r((o.long) / 2));
  const p0 = (g.attributes.position.array as Float32Array).slice(), n0 = (g.attributes.normal.array as Float32Array).slice(), w = cols + 1; (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); (g.attributes.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); let last = 0;
  return { geometry: g, spec: o, bend(turn: number) {
    if (Math.abs(turn - last) < 1e-4) return; last = turn; const p = g.attributes.position.array as Float32Array, n = g.attributes.normal.array as Float32Array, side = turn > 0 ? -1 : 1;
    for (let i = 0; i <= rows; i++) { const s = S(i / rows), c = bendAt(s, turn, a, b), co = Math.cos(c.turn), si = Math.sin(c.turn), puff = near(s) * Math.min(1.3, Math.abs(turn)); for (let j = 0; j < w; j++) { const k = (i * w + j) * 3, x = p0[k], z0 = p0[k + 2], inside = Math.max(0, side * z0 / o.r(Math.max(0, s))), z = z0 * (1 - 0.1 * puff * inside * (1 + 0.5 * Math.sin(s * 210))), nx = n0[k], ny = n0[k + 1], nz = n0[k + 2]; p[k] = x * (1 + 0.07 * puff); p[k + 1] = c.y - z * si; p[k + 2] = c.z + z * co; n[k] = nx; n[k + 1] = ny * co - nz * si; n[k + 2] = ny * si + nz * co; } }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  }, /** Puts a thing that is built along the straight sleeve where its end goes. */ hang(o3: THREE.Object3D, turn: number) { const c = bendAt(b, turn, a, b); o3.rotation.x = turn; o3.position.y = c.y + Math.cos(turn) * b; o3.position.z = c.z + Math.sin(turn) * b; } };
}
/** A patch of cloth that follows a skin. at: the skin; t and a: its middle; wide and high in metres. */
export function decal(at: (t: number, a: number, out: THREE.Vector3) => unknown, t0: number, a0: number, wide: number, high: number, lift = 0.0022, n = 12): THREE.BufferGeometry {
  const c = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(); at(t0, a0, c); at(t0, a0 + 0.01, x); at(t0 + 0.004, a0, y); const da = wide / (x.distanceTo(c) / 0.01), dt = high / (y.distanceTo(c) / 0.004), g = new THREE.PlaneGeometry(1, 1, n, n), p = g.attributes.position as THREE.BufferAttribute, m = g.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3(), e = 0.03;
  // Seen from outside, the angle of a skin grows to the right and t grows downward.
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), w = -p.getY(i), t = t0 + w * dt, a = a0 + u * da; at(t, a - e, x); at(t, a + e, v); v.sub(x); at(t - 0.004, a, x); at(t + 0.004, a, y); y.sub(x); x.crossVectors(y, v).normalize(); at(t, a, v); v.addScaledVector(x, lift); p.setXYZ(i, v.x, v.y, v.z); m.setXYZ(i, x.x, x.y, x.z); }
  return g;
}
/** White cloth for space: a tight weave, folds, stitched seams, ground dust. high: how high above the feet its 0 lies. loose: 0 is drawn tight over something hard. */
export function clothMaterial(u: Record<string, THREE.IUniform>, high: number, small: boolean, loose = 1): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 }), own = { ...u, uHigh: { value: high }, uLoose: { value: loose } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, own); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC; varying vec3 vR, vC; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = vec3(position.x, position.y + uHigh, position.z); vC = aC; vQ = uv;').replace('void main() {', 'uniform float uHigh;\nvoid main() {');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vR, vC; varying vec2 vQ; uniform vec3 uDust; uniform float uDirt, uLoose;
      /* Thick cloth folds round the limb, not along it: long soft swells with a sharp line here and there. */ float crease(vec3 p){ vec3 q = p * vec3(9., 27., 9.) + (vnoise(p * vec3(11., 7., 11.)) - .5) * 3.4; float a = 1. - abs(vnoise(q) * 2. - 1.), b = 1. - abs(vnoise(q * 1.9 + 7.) * 2. - 1.); a = a * a * (3. - 2. * a); return (a * .0034 + b * b * .0013) * uLoose + vnoise(p * 48.) * .0005 + .0011 * (1. - uLoose); }
      vec3 lean(vec3 n, vec3 at, float h){ vec3 dx = dFdx(at), dy = dFdy(at); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1); return normalize(abs(d) * n - sign(d) * (hx * r1 + hy * r2)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float px = max(length(fwidth(vQ)), 1e-5), see = smoothstep(.0014, .0004, px), cr = crease(vec3(vQ.x * 1.3, vR.y, vR.z * .4 + vR.x * .4)), tall = cr;
        vec2 w = vQ / .0021; float weave = (sin(w.x * 6.283) * sin(w.y * 6.283)) * see; vec2 rip = abs(fract(vQ / .0105) - .5); float grid = smoothstep(.45 - px * 60., .5, max(rip.x, rip.y)) * smoothstep(.0011, .0004, px); tall += weave * .00012 + grid * .0002;
        vec3 cloth = vec3(.64,.632,.61) * (.92 + .13 * smoothstep(.0006, .0044, cr)) * (1. - .05 * grid) * (1. + .05 * weave); float d1 = vC.y, d2 = vC.z, aa = px * .7 + .0004; cloth = mix(cloth, vec3(.7,.2,.035) * (.9 + 24. * cr), smoothstep(-aa, aa, d1)); cloth = mix(cloth, vec3(.3,.31,.33) * (.86 + 28. * cr) * (1. - .16 * grid), smoothstep(-aa, aa, d2));
        /* Two rows of thread beside every edge, and the cloth is drawn in where it is sewn. */ float e1 = min(abs(d1), abs(d2)), thread = 0.; { float q = abs(e1 - .0045), run = vQ.x + vQ.y; thread = smoothstep(.0007, .0003, q) * step(.35, fract(run / .0042)) * smoothstep(.0016, .0005, px); tall -= .0014 * smoothstep(.0035, .0, e1); tall += thread * .0004; cloth *= 1. - .22 * smoothstep(.0016, .0, e1); cloth = mix(cloth, cloth * 1.14, thread); }
        /* Dust from the ground climbs up the legs and stays in the folds. */ float lowv = vR.y + (fbm(vR * 7.) - .47) * .5, stain = uDirt * (smoothstep(1.05, .12, lowv) * .85 + .12) * (.55 + .7 * fbm(vR * 24.)); cloth = mix(cloth, uDust * .92, clamp(stain * (1.1 - smoothstep(.0008, .0045, cr) * .35), 0., .9)); diffuseColor.rgb = cloth;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = lean(normal, -vViewPosition, tall);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nfloat hid = vC.x * mix(.72, 1.04, smoothstep(.0002, .0036, cr)); reflectedLight.indirectDiffuse *= hid; reflectedLight.indirectSpecular *= hid * .5; reflectedLight.directDiffuse *= mix(.86, 1., smoothstep(.0002, .002, cr)) * mix(.55, 1., vC.x);'); };
  m.customProgramCacheKey = () => `suitcloth${small ? 's' : ''}`; return skylit(m);
}
