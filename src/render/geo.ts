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
  const parts: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0), n = points.length - 1;
  for (let i = 0; i < n; i++) {
    const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...points[i + 1]), d = b.clone().sub(a);
    const ra = r0 + (r1 - r0) * (i / n), rb = r0 + (r1 - r0) * ((i + 1) / n);
    const c = new THREE.CylinderGeometry(rb, ra, d.length(), sides, 1);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(c);
    if (i > 0) { const s = new THREE.SphereGeometry(ra * 1.25, sides, 5); s.translate(a.x, a.y, a.z); parts.push(s); }
  }
  return merge(parts);
}
export const cone = (at: THREE.Vector3, dir: THREE.Vector3, r: number, len: number): THREE.BufferGeometry => {
  const c = new THREE.ConeGeometry(r, len, 5); c.translate(0, len / 2, 0);
  c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  c.translate(at.x, at.y, at.z); return c;
};
