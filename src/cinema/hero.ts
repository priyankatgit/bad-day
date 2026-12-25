import * as THREE from 'three';
import { merge } from '../render/geo';
import { fabric, solid } from './cloth';
import type { Clay } from './sculpt.worker';

/** The last person standing: hooded long coat, mask, armour, two guns on the back, one in the hands. Looks along -Z. */
export function createHero(env: THREE.Texture, clay: Promise<Clay>) {
  const g = new THREE.Group(), wind = { value: 0 }, plate = fabric(env, 0x4a4b4f, 0.62, 0.8, 0), cloth = fabric(env, 0x201d24, 0.72, 0.02, 0.0042), hoodMat = fabric(env, 0x1c1820, 0.68, 0.02, 0.0038), coatMat = fabric(env, 0x1b1720, 0.56, 0.05, 0.004, wind), head = new THREE.Group(), light = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.4, 0.6, 2) });
  const add = (parent: THREE.Object3D, m: THREE.Material, l: THREE.BufferGeometry[]) => { const x = new THREE.Mesh(merge(l.map(p => { p.deleteAttribute('uv'); return p; })), m); parent.add(x); return x; };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), tube = (r: number, l: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, l, 14).rotateX(Math.PI / 2).translate(x, y, z);
  head.position.set(0, 1.62, -0.01); g.add(head);
  const dressed = clay.then(c => { g.add(new THREE.Mesh(solid(c.cloth), cloth), new THREE.Mesh(solid(c.gear), plate), new THREE.Mesh(solid(c.coat), coatMat)); for (const [s, m] of [[c.hood, hoodMat], [c.mask, plate]] as const) { const q = new THREE.Mesh(solid(s), m); q.position.set(0, -1.62, 0.01); head.add(q); } });
  // The visor: one thin line of light, curved round the face.
  head.add(new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.0058, 6, 30, 1.75).rotateZ(-0.875 + Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0.068, -0.017), light));
  const gun = new THREE.Group(); gun.position.set(0.02, 1.13, -0.33); gun.rotation.set(-0.05, 0.42, 0.1); g.add(gun); add(gun, plate, [tube(0.02, 0.62, 0, 0.03, -0.36), tube(0.018, 0.5, 0, -0.012, -0.32), tube(0.025, 0.03, 0, 0.03, -0.66), box(0.05, 0.085, 0.27, 0, 0, 0.03), box(0.042, 0.07, 0.22, 0, -0.04, 0.24), box(0.012, 0.02, 0.3, 0, 0.056, -0.1)]); const pump = add(gun, cloth, [tube(0.033, 0.15, 0, -0.012, -0.3)]); add(gun, light, [box(0.004, 0.005, 0.17, -0.027, 0.02, 0.03), box(0.004, 0.005, 0.17, 0.027, 0.02, 0.03)]);
  const pack = new THREE.Group(); pack.position.set(0, 1.28, 0.24); g.add(pack); const tilt = (c: THREE.BufferGeometry, y: number, z: number, a: number, x = 0) => c.translate(x, y, z).rotateZ(a);
  add(pack, plate, [...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.283; return tilt(new THREE.CylinderGeometry(0.013, 0.013, 0.78, 10), 0.14, Math.sin(a) * 0.04, 0.62, Math.cos(a) * 0.04); }), ...[0.5, 0.2, -0.12].map(y => tilt(new THREE.CylinderGeometry(0.06, 0.06, 0.022, 18), y, 0, 0.62)), tilt(new THREE.CylinderGeometry(0.075, 0.07, 0.25, 18), -0.35, 0, 0.62), tilt(new THREE.CylinderGeometry(0.014, 0.018, 1.2, 10), 0.18, 0.06, -0.62), tilt(new THREE.CylinderGeometry(0.026, 0.026, 0.12, 12), 0.78, 0.06, -0.62), tilt(new THREE.CylinderGeometry(0.024, 0.024, 0.3, 14), 0.02, 0.105, -0.62), tilt(new THREE.BoxGeometry(0.045, 0.34, 0.06), -0.3, 0.06, -0.62), tilt(new THREE.BoxGeometry(0.035, 0.2, 0.1), -0.55, 0.06, -0.62)]);
  return { root: g, head, dressed, update(t: number, rack: number, look: number) { wind.value = t; pump.position.z = Math.sin(Math.min(1, Math.max(0, rack)) * Math.PI) * 0.12; g.scale.y = 1 + Math.sin(t * 1.7) * 0.004; head.rotation.x = look; } };
}
