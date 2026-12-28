import * as THREE from 'three';
import { overWorld } from './fly';
import type { V3 } from './map';

/** A world as free flight draws it, lent to another place for a while. */
export interface Lent { o: THREE.Group; /** Its radius there. */ r: number; own?: Record<string, THREE.IUniform>; slot: Record<string, THREE.IUniform>; home: THREE.Scene }

/** The way the axis of a world points in free flight, for the one world whose rings you see from both sides. */
export const POLE: Partial<Record<string, V3>> = { saturn: [0.24, 0.9, -0.34] };
export interface Way { u: V3; yaw: number; pitch: number; roll: number }
/** Where to hang over a world, and how to turn the ship, so that the Sun stands `up` and `round` degrees as in the visit. With a pole the ship also rolls, until the place lies `lat` degrees north on that world. */
export function wayOver(up: number, round: number, sun: V3, nose: number, pole?: V3, lat = 24): Way {
  if (!pole) return { ...overWorld(up, round, sun, nose), roll: 0 }; const D = Math.PI / 180, S0 = new THREE.Vector3(...sun).normalize(), N0 = new THREE.Vector3(...pole).normalize(), S1 = new THREE.Vector3(Math.sin(round * D) * Math.cos(up * D), Math.sin(up * D), -Math.cos(round * D) * Math.cos(up * D)), h = Math.hypot(S1.x, S1.z), s = Math.sin(lat * D), c = Math.cos(lat * D), k = Math.min(c, Math.max(-c, (S0.dot(N0) - S1.y * s) / h)), q = Math.sqrt(c * c - k * k), N1 = new THREE.Vector3((k * S1.x + q * S1.z) / h, s, (k * S1.z - q * S1.x) / h);
  const base = (a: THREE.Vector3, b: THREE.Vector3) => { const y = a.clone().cross(b).normalize(); return new THREE.Matrix4().makeBasis(a, y, a.clone().cross(y)); }, level = new THREE.Quaternion().setFromRotationMatrix(base(S0, N0).multiply(base(S1, N1).transpose())), e = new THREE.Euler().setFromQuaternion(level.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -nose * D)), 'YXZ'); return { u: new THREE.Vector3(0, 1, 0).applyQuaternion(level).toArray(), yaw: -e.y, pitch: e.x, roll: e.z };
}
/** How the picture of free flight has to be turned so that it looks the same from the first moment of a visit. nose: how far the ship points down here, in degrees. */
export function turnTo(w: { yaw: number; pitch: number; roll?: number }, nose: number): THREE.Quaternion {
  const there = new THREE.Quaternion().setFromEuler(new THREE.Euler(w.pitch, -w.yaw, w.roll ?? 0, 'YXZ')); return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -nose * Math.PI / 180).multiply(there.invert());
}

/** The globe you saw from space lies over the ground you are falling to, and dissolves on the way down. So the world never changes its face from one frame to the next. */
export function createCover(b: Lent, scene: THREE.Scene, turn: THREE.Quaternion, radius: number) {
  const sun = b.own?.uSun?.value as THREE.Vector3 | undefined, up = b.own?.uRing?.value as THREE.Vector3 | undefined, sun0 = sun?.clone(), up0 = up?.clone(), mats: [THREE.Material, boolean][] = [], roll = new THREE.Quaternion(), look = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0); let on = true;
  sun?.applyQuaternion(turn); up?.applyQuaternion(turn); b.o.traverse(x => { const m = (x as THREE.Mesh).material as THREE.Material | undefined; if (m) mats.push([m, m.transparent]); x.renderOrder = -0.5; }); for (const [m] of mats) m.transparent = true; b.slot.uSlot.value = 0.001; scene.add(b.o); b.o.visible = true;
  return {
    /** k: 1 hides the ground, 0 is gone. high: metres of the eye over the ground. gone: metres flown forward since both looked the same. */
    show(k: number, high: number, gone: number, cam: THREE.Camera) { if (!on) return; b.o.visible = k > 0.002; if (!b.o.visible) return; const s = b.r / radius; b.slot.uSeen.value = k; /* Its shell of air would flood the picture from inside. */ { const t = Math.min(1, Math.max(0, (high / radius - 0.04) / 0.08)); b.slot.uHalo.value = k * t * t * (3 - 2 * t); } b.o.quaternion.copy(roll.setFromAxisAngle(X, gone / radius)).multiply(turn); b.o.position.set(0, -(radius + Math.max(high, 1)) * s, 0); b.slot.uMid.value = b.o.position.dot(look.set(0, 0, -1).applyQuaternion(cam.quaternion)); if (b.own?.uAt) (b.own.uAt.value as THREE.Vector3).copy(b.o.position); },
    /** Back to where it came from, as it was. */
    off() { if (!on) return; on = false; if (sun && sun0) sun.copy(sun0); if (up && up0) up.copy(up0); for (const [m, t] of mats) m.transparent = t; b.slot.uSeen.value = b.slot.uHalo.value = 1; b.o.quaternion.identity(); b.o.visible = true; b.home.add(b.o); },
  };
}
export type Cover = ReturnType<typeof createCover>;
