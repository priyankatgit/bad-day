import * as THREE from 'three';
import { NO_REFLECT } from './scene';

const Z = new THREE.Vector3(0, 0, 1);
/** Jagged lines of light, drawn afresh every frame. */
export class Bolts {
  mesh: THREE.InstancedMesh; private n = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private d = new THREE.Vector3(); private u = new THREE.Vector3(); private v = new THREE.Vector3();
  constructor(parent: THREE.Object3D, readonly max: number, mirror = false) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), max);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.mesh.count = 0; this.mesh.frustumCulled = false; if (!mirror) this.mesh.layers.set(NO_REFLECT); parent.add(this.mesh);
  }
  clear() { this.n = 0; }
  bar(a: THREE.Vector3, b: THREE.Vector3, w: number, c: THREE.Color) {
    if (this.n >= this.max) return; const len = this.d.copy(b).sub(a).length(); if (len < 1e-5) return; this.q.setFromUnitVectors(Z, this.d.divideScalar(len));
    this.mesh.setMatrixAt(this.n, this.m.compose(a, this.q, this.s.set(w, w, len * 1.04))); this.mesh.setColorAt(this.n++, c);
  }
  /** jag: how far it strays from the straight line, in parts of its length. Branches split off by chance. */
  add(from: THREE.Vector3, to: THREE.Vector3, width: number, jag: number, color: THREE.Color, steps = 9, branch = 0) {
    const len = from.distanceTo(to), dir = new THREE.Vector3().copy(to).sub(from).normalize(); this.u.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize(); this.v.copy(dir).cross(this.u); const u = this.u.clone(), v = this.v.clone(), last = from.clone();
    let x = 0, y = 0;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps, hold = Math.sin(Math.PI * k); x += (Math.random() - 0.5) * 2; y += (Math.random() - 0.5) * 2; x *= 0.8; y *= 0.8;
      this.b.copy(from).lerp(to, k).addScaledVector(u, x * jag * len * hold).addScaledVector(v, y * jag * len * hold); this.a.copy(last); this.bar(this.a, this.b, width * (0.7 + Math.random() * 0.6), color); last.copy(this.b);
      if (branch > 0 && i < steps && Math.random() < branch) this.add(last.clone(), last.clone().addScaledVector(dir, len * (0.1 + Math.random() * 0.15)).addScaledVector(u, (Math.random() - 0.5) * len * 0.3).addScaledVector(v, (Math.random() - 0.5) * len * 0.3), width * 0.45, jag * 1.4, color, 4);
    }
  }
  done() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}
