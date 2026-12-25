import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { merge } from './geo';

const toIndexed = (g: THREE.BufferGeometry) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => { const g: THREE.BufferGeometry = Math.min(w, h, d) > 0.018 ? toIndexed(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.24)) : new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.translate(x, y, z); return g; };
export const tube = (r: number, len: number, x: number, y: number, z: number, r2 = r, sides = 18) => { const g = new THREE.CylinderGeometry(r2, r, len, sides); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return g; };
/** `reach` is where the elbow is, seen from the hand. Without one there is only the hand. */
export const hand = (x: number, y: number, z: number, side: number, reach: number[] | null = side > 0 ? [0.16, -0.42, 0.5] : [-0.42, -0.36, 0.56]) => {
  const parts: THREE.BufferGeometry[] = [box(0.075, 0.07, 0.095, x, y, z)];
  for (let i = 0; i < 4; i++) parts.push(box(0.026, 0.05, 0.022, x - side * 0.045, y + 0.028, z - 0.036 + i * 0.024));
  if (!reach) return merge(parts);
  // The forearm runs from the wrist back to an elbow below the picture, so its end is never seen.
  const wrist = new THREE.Vector3(x + side * 0.012, y - 0.022, z + 0.03), elbow = new THREE.Vector3(x + reach[0], y + reach[1], z + reach[2]), along = elbow.clone().sub(wrist), len = along.length(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), along.clone().normalize());
  const limb = (top: number, low: number, from: number, to: number) => { const g = new THREE.CylinderGeometry(top, low, (to - from) * len, 14); g.applyQuaternion(turn); const m = wrist.clone().addScaledVector(along, (from + to) / 2); g.translate(m.x, m.y, m.z); return g; };
  parts.push(limb(0.034, 0.04, 0, 0.14), limb(0.05, 0.052, 0.12, 0.2), limb(0.045, 0.074, 0.18, 1));
  return merge(parts);
};
