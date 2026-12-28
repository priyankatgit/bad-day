import * as THREE from 'three';

/** How the ship stands in the picture, as the lens sees it, and how far the lens itself is from its own resting place. */
export interface Pose { at: THREE.Vector3; turn: THREE.Quaternion; off: THREE.Quaternion; fov: number }
/** Seconds until the ship stands as the new place wants it. */
export const GLIDE = 2.8;
const inv = new THREE.Quaternion(), p = new THREE.Vector3(), q = new THREE.Quaternion(), none = new THREE.Quaternion();
/** Reads the picture of this moment. rest: where the lens would come to rest. */
export function poseOf(cam: THREE.PerspectiveCamera, ship: THREE.Object3D, rest: THREE.Quaternion): Pose { inv.copy(cam.quaternion).invert(); return { at: ship.position.clone().sub(cam.position).applyQuaternion(inv), turn: inv.clone().multiply(ship.quaternion), off: rest.clone().invert().multiply(cam.quaternion), fov: cam.fov }; }
/** From one place to the next the ship must not jump in the picture: it starts exactly where it was, and glides on from there. */
export function createGlide() {
  let from: Pose | null = null, t = 0, k = 0;
  return {
    get on() { return !!from; }, start(pose: Pose | null) { from = pose; t = 0; },
    /** After the lens has its own place. */
    lens(dt: number, cam: THREE.PerspectiveCamera) {
      if (!from) return; const x = Math.min(1, t / GLIDE); k = 1 - x * x * x * (x * (6 * x - 15) + 10); t += dt; if (k <= 0) { from = null; return; }
      cam.quaternion.multiply(q.copy(none).slerp(from.off, k)); cam.fov += (from.fov - cam.fov) * k;
    },
    /** After the ship has its own place, too. */
    ship(cam: THREE.PerspectiveCamera, ship: THREE.Object3D) {
      if (!from) return; inv.copy(cam.quaternion).invert(); p.copy(ship.position).sub(cam.position).applyQuaternion(inv).lerp(from.at, k); q.copy(inv).multiply(ship.quaternion).slerp(from.turn, k);
      ship.position.copy(p).applyQuaternion(cam.quaternion).add(cam.position); ship.quaternion.copy(cam.quaternion).multiply(q);
    },
  };
}
