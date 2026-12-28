import * as THREE from 'three';
import { AIR, type AirUniforms } from './air';
import { DECK } from './deck';

/** One crystal of quartz: six sides and a blunt six-sided point, 1 high, standing on its foot. */
export function crystal(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), put = (...l: THREE.Vector3[]) => { b.subVectors(l[1], l[0]); c.subVectors(l[2], l[0]); a.crossVectors(b, c).normalize(); for (const v of l) { p.push(v.x, v.y, v.z); n.push(a.x, a.y, a.z); } };
  /* No crystal is even: every other face of the point is larger. */ const R = [1, 0.86, 1.04, 0.9, 1, 0.82], corner = (i: number, y: number, k = 1) => { const w = i * Math.PI / 3, r = 0.17 * k * (0.94 + 0.06 * R[(i + 6) % 6]); return new THREE.Vector3(Math.cos(w) * r, y, -Math.sin(w) * r); }, top = new THREE.Vector3(0.03, 1, 0.012);
  for (let i = 0; i < 6; i++) { const h0 = 0.72 + 0.05 * (R[i] - 0.9), h1 = 0.72 + 0.05 * (R[(i + 1) % 6] - 0.9), q0 = corner(i, 0, 0.92), q1 = corner(i + 1, 0, 0.92), q2 = corner(i + 1, h1), q3 = corner(i, h0); put(q0, q1, q2); put(q0, q2, q3); put(q3, q2, top); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
/** Clusters that grow on the rail and along the edges of the deck, where the wind brings them. Always the same ones. */
export function clusters(small: boolean): THREE.Matrix4[] {
  let s = 7; const die = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, out: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), at = new THREE.Vector3();
  const grow = (x: number, y: number, z: number, size: number, many: number, lean: THREE.Vector3) => { for (let i = 0; i < many; i++) { const k = i ? 0.3 + 0.7 * die() : 1; dir.set(die() * 2 - 1, die() * 0.9 + 0.1, die() * 2 - 1).multiplyScalar(i ? 0.85 : 0.25).add(lean).normalize(); q.setFromUnitVectors(up, dir).multiply(new THREE.Quaternion().setFromAxisAngle(up, die() * 6.28)); at.set(x + (die() - 0.5) * size * 0.5, y - size * 0.06, z + (die() - 0.5) * size * 0.5); const h = size * k; out.push(new THREE.Matrix4().compose(at, q, new THREE.Vector3(h * (0.7 + 0.8 * die()), h, h * (0.7 + 0.8 * die())))); } };
  const L = DECK.z1 - DECK.z0, up1 = new THREE.Vector3(0.12, 1, 0), n = small ? 26 : 54; for (let i = 0; i < n; i++) { const u = die(), big = die() ** 3; grow(DECK.x1 - 0.1, 1.15, DECK.z0 + 0.2 + u * (L - 0.4), 0.07 + 0.3 * big, 6 + Math.floor(9 * die()), up1); }
  for (let i = 0; i < n * 0.7; i++) { const u = die(), big = die() ** 2.4; grow(DECK.x1 - 0.12 - die() * 0.3, 0, DECK.z0 + 0.3 + u * (L - 0.6), 0.12 + 0.62 * big, 7 + Math.floor(11 * die()), new THREE.Vector3(-0.15, 0.7, 0)); }
  for (const z of [DECK.z0 + 0.1, DECK.z1 - 0.1]) for (let i = 0; i < n * 0.35; i++) { const u = 0.35 + 0.6 * die(); grow(DECK.x0 + u * (DECK.x1 - DECK.x0), die() < 0.6 ? 1.15 : 0, z, 0.07 + 0.34 * die() ** 2, 6 + Math.floor(7 * die()), up); }
  return out;
}
/** Clear quartz. What you see in it is the sky behind it, bent, and split a little into its colours. */
export function createFrost(air: AirUniforms, lit: [number, number, number], shade: [number, number, number], small: boolean) {
  const list = clusters(small), u = { ...air, uLit: { value: new THREE.Vector3(...lit) }, uShade: { value: new THREE.Vector3(...shade) }, uTime: { value: 0 }, uDim: { value: 1 } }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vN, vW, vO; varying float vI; void main(){ mat4 g = modelMatrix * instanceMatrix; vec4 w = g * vec4(position, 1.); vN = mat3(g) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))); vW = w.xyz - cameraPosition; vO = position; vI = fract(float(gl_InstanceID) * .618034); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${AIR} uniform vec3 uLit, uShade; uniform float uTime, uDim, uExpo; varying vec3 vN, vW, vO; varying float vI; /* The sky, with the sea of clouds round the horizon and the glow from below. */ vec3 see(vec3 d){ d = normalize(d); vec3 c = skyAt(d); float a = max(dot(d, uSun), 0.), low = smoothstep(.34, .02, d.y + .16 * sin(d.x * 9. + d.z * 6.) * sin(d.z * 11.)), under = smoothstep(.05, -.7, d.y); c = mix(c, uLit * (.34 + .9 * a * a * a) * mix(vec3(1.), vec3(1.05, .55, .38), under) + uShade * under * .55, low); return c + uSunCol * (smoothstep(.9895, .991, a) * 3. + pow(a, 40.) * .45); }
    void main(){ vec3 v = normalize(vW), n = normalize(vN); if (dot(n, v) > 0.) n = -n; float f = .045 + .955 * pow(1. - max(dot(-v, n), 0.), 5.); /* Through one face and out of another, which leans the other way. */ vec3 a = refract(v, n, 1. / 1.54), k = normalize(reflect(a, normalize(-n + vec3(.3, .5, -.2) * (vI - .3)))); vec3 far = normalize(mix(a, k, .32 + .3 * sin(vO.y * 9. + vI * 20.)));
      vec3 side = normalize(cross(n, v) + 1e-4); vec3 c = vec3(see(far + side * .055).r, see(far).g, see(far - side * .055).b); /* Little cracks and veils near the foot make it milky. */ float milk = smoothstep(.6, .0, vO.y) * (.35 + .4 * vI); c = mix(c * vec3(.96, .97, 1.), (see(vec3(0., 1., 0.)) * .6 + uSunCol * .11 * (.4 + .6 * max(dot(n, uSun), 0.))), milk * .62);
      c += see(reflect(v, n)) * f; vec3 h = normalize(uSun - v); float glint = pow(max(dot(n, h), 0.), 240.); c += uSunCol * glint * 5.; gl_FragColor = vec4(min(c * uExpo * uDim, vec3(5.)), 1.); }` });
  const g = crystal(), mesh = new THREE.InstancedMesh(g, m, list.length); list.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.frustumCulled = false;
  return { root: mesh, count: list.length, /** k: how far they have grown out. */ update(time: number) { u.uTime.value = time; }, dispose() { g.dispose(); m.dispose(); mesh.dispose(); } };
}
export type Frost = ReturnType<typeof createFrost>;
