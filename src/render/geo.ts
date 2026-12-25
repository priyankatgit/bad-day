import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Gives a geometry one vertex colour and drops texture coordinates, so parts can be merged. */
export function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const c = new THREE.Color(color), n = geo.attributes.position.count, data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(data, 3));
  geo.deleteAttribute('uv');
  return geo;
}
export const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts)!;

/** Sphere reshaped point by point. */
export function blob(shape: (v: THREE.Vector3) => void, w = 28, h = 20): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); shape(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}
/** Tapered, jointed limb through the given points. */
export function limb(points: [number, number, number][], r0: number, r1: number, sides = 7): THREE.BufferGeometry {
  const n = points.length - 1; return sinew(points, points.map((_, i) => r0 + (r1 - r0) * (i / n)), sides, true);
}
/** One unbroken tube of flesh through the points, as thick at each as its radius says. bony: thicker at the joints, thinner between. */
export function sinew(points: [number, number, number][], radii: number[], sides = 9, bony = false, steps = 5): THREE.BufferGeometry {
  const n = points.length - 1, rings = n * steps, curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.32), at = Array.from({ length: rings + 1 }, (_, i) => curve.getPoint(i / rings));
  const pos: number[] = [], uv: number[] = [], index: number[] = [], t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion(), old = new THREE.Vector3();
  const put = (c: THREE.Vector3, r: number, k: number) => { for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; pos.push(c.x + u.x * x + v.x * y, c.y + u.y * x + v.y * y, c.z + u.z * x + v.z * y); uv.push(j / sides, k); } };
  for (let i = 0; i <= rings; i++) {
    t.copy(at[Math.min(rings, i + 1)]).sub(at[Math.max(0, i - 1)]).normalize();
    if (!i) { u.set(Math.abs(t.x) > 0.8 ? 0 : 1, Math.abs(t.x) > 0.8 ? 1 : 0, 0); u.addScaledVector(t, -u.dot(t)).normalize(); } else { q.setFromUnitVectors(old, t); u.applyQuaternion(q).addScaledVector(t, -u.dot(t)).normalize(); } v.crossVectors(t, u); old.copy(t);
    const f = i / steps, a = Math.min(n - 1, Math.floor(f)), w = f - a, s = w * w * (3 - 2 * w), near = Math.min(w, 1 - w), r = (radii[a] + (radii[a + 1] - radii[a]) * s) * (bony ? 0.88 + 0.36 * Math.exp(-((near / 0.17) ** 2)) : 1);
    if (!i) put(at[0], 0, 0); put(at[i], r, i / rings); if (i === rings) put(at[i], 0, 1);
  }
  for (let i = 0; i < rings + 2; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  // The first and last points of every ring lie on each other, so they must be lit alike.
  const m = g.attributes.normal; for (let i = 0; i < rings + 3; i++) { const a = i * (sides + 1), b = a + sides; t.set(m.getX(a) + m.getX(b), m.getY(a) + m.getY(b), m.getZ(a) + m.getZ(b)).normalize(); m.setXYZ(a, t.x, t.y, t.z); m.setXYZ(b, t.x, t.y, t.z); }
  return g;
}
export const cone = (at: THREE.Vector3, dir: THREE.Vector3, r: number, len: number): THREE.BufferGeometry => {
  const c = new THREE.ConeGeometry(r, len, 5); c.translate(0, len / 2, 0);
  c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  c.translate(at.x, at.y, at.z); return c;
};
