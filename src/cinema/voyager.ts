import * as THREE from 'three';
import { limb, merge } from '../render/geo';

const plain = (l: THREE.BufferGeometry[]) => merge(l.map(p => { p.deleteAttribute('uv'); p.deleteAttribute('color'); return p; }));
/** Voyager 1. The dish is 1 unit wide and always points home, along -Z. */
export function createVoyager(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group(), mat = (color: number, roughness: number, metalness: number, e = 0.12) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: e, side: THREE.DoubleSide });
  const white = mat(0xd9d6cc, 0.62, 0.05), dark = mat(0x4a4c54, 0.55, 0.35, 0.3), foil = mat(0x9a7d4c, 0.4, 0.6, 0.6), gold = mat(0xffc24a, 0.2, 1, 2.4);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(geo, m); g.add(x); return x; };
  const bowl = new THREE.LatheGeometry(Array.from({ length: 15 }, (_, i) => new THREE.Vector2(i / 14 * 0.5, (i / 14) ** 2 * 0.17)), 56).rotateX(-Math.PI / 2); add(bowl, white);
  add(plain([new THREE.TorusGeometry(0.5, 0.008, 6, 56).translate(0, 0, -0.17), ...[0, 1, 2].map(i => { const a = i / 3 * 6.283 + 0.5; return limb([[Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.09], [Math.cos(a) * 0.07, Math.sin(a) * 0.07, -0.36]], 0.006, 0.006, 5); }), new THREE.CylinderGeometry(0.075, 0.05, 0.05, 18).rotateX(Math.PI / 2).translate(0, 0, -0.37)]), white);
  // Ten-sided body behind the dish, with the Golden Record on its side.
  add(new THREE.CylinderGeometry(0.24, 0.24, 0.13, 10).rotateX(Math.PI / 2).translate(0, 0, 0.14), foil); add(plain(Array.from({ length: 10 }, (_, i) => { const a = (i + 0.5) / 10 * 6.283; return new THREE.BoxGeometry(0.02, 0.11, 0.1).rotateZ(a).translate(Math.cos(a) * 0.236, Math.sin(a) * 0.236, 0.14); })), dark);
  const record = new THREE.Group(); record.position.set(0.06, 0.05, 0.225); g.add(record);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 40).rotateX(Math.PI / 2), gold); record.add(disc, new THREE.Mesh(plain([0.03, 0.048, 0.064].map(r => new THREE.TorusGeometry(r, 0.0016, 4, 40).translate(0, 0, 0.006))), dark));
  const lattice = (len: number, w: number) => { const l: THREE.BufferGeometry[] = [], n = Math.round(len / 0.11); for (const k of [0, 1, 2]) { const a = k / 3 * 6.283, q = (k + 1) / 3 * 6.283; l.push(limb([[0, Math.cos(a) * w, Math.sin(a) * w], [len, Math.cos(a) * w, Math.sin(a) * w]], 0.0028, 0.0028, 4)); for (let i = 0; i < n; i++) l.push(limb([[i / n * len, Math.cos(a) * w, Math.sin(a) * w], [(i + 1) / n * len, Math.cos(q) * w, Math.sin(q) * w]], 0.0018, 0.0018, 3)); } return plain(l); };
  add(lattice(3.1, 0.03).rotateZ(0.12).translate(0.2, 0.05, 0.14), white);
  add(plain([limb([[-0.2, -0.05, 0.14], [-0.95, -0.32, 0.2]], 0.012, 0.012, 6), ...[0, 1, 2].map(i => new THREE.CylinderGeometry(0.055, 0.055, 0.13, 12).rotateZ(Math.PI / 2 + 0.35).translate(-0.58 - i * 0.15, -0.185 - i * 0.055, 0.17 + i * 0.012))]), dark);
  const arm = lattice(0.7, 0.024).rotateZ(Math.PI - 0.75).translate(-0.12, 0.16, 0.14); add(arm, white); add(plain([new THREE.BoxGeometry(0.13, 0.11, 0.12).translate(-0.67, 0.68, 0.14), new THREE.CylinderGeometry(0.035, 0.04, 0.2, 12).rotateX(Math.PI / 2).translate(-0.72, 0.76, 0.12), new THREE.CylinderGeometry(0.024, 0.026, 0.15, 12).rotateX(Math.PI / 2).translate(-0.62, 0.77, 0.12), new THREE.BoxGeometry(0.09, 0.07, 0.08).translate(-0.4, 0.44, 0.15)]), dark);
  add(plain([limb([[0.05, -0.2, 0.18], [0.75, -1.9, 0.5]], 0.004, 0.002, 4), limb([[-0.05, -0.2, 0.18], [-0.75, -1.9, 0.5]], 0.004, 0.002, 4)]), white);
  return g;
}
