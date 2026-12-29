import * as THREE from 'three';
import type { PlaceId, V3 } from './map';

/** Nothing to do, nowhere to be: one slow move past each world. The angles are counted from the place right under the Sun: 90 is the edge of the night, 180 the middle of it. */
export interface Still { id: PlaceId; from: number; to: number; /** How high, counted from the middle of the world, in its own radii. */ high: [number, number]; /** Degrees north. */ north: number; /** Its edge lies level under you, as from a low orbit. */ low?: boolean; /** Low: how far the nose points under level. High: how far the world stands beside the middle. In degrees. */ nose: number; long: number }
export const SCENES: Still[] = [
  { id: 'earth', from: 22, to: 100, high: [2, 1.78], north: 0, low: true, nose: 61, long: 66 },
  { id: 'saturn', from: 28, to: 128, high: [4.6, 3.6], north: 13, nose: 5, long: 76 },
  { id: 'moon', from: 34, to: 112, high: [2.7, 2.2], north: 8, nose: -9, long: 64 },
  /* The night lies behind you, the lights of the cities under you, and then the Sun comes up. */ { id: 'earth', from: 186, to: 221.5, high: [1.86, 1.76], north: 0, low: true, nose: 61, long: 62 },
  { id: 'neptune', from: 34, to: 126, high: [3, 2.4], north: -10, nose: 9, long: 70 },
  { id: 'mars', from: 22, to: 86, high: [1.95, 1.72], north: 0, low: true, nose: 60, long: 72 },
  { id: 'jupiter', from: 18, to: 110, high: [3, 2.3], north: 6, nose: -8, long: 74 },
];
const D = Math.PI / 180, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), V = (v: V3) => new THREE.Vector3(...v);
/** Soft at both ends, even in between. */
const ease = (w: number) => { const x = Math.min(1, Math.max(0, w)), a = 0.12; return (x < a ? x * x / (2 * a) : x > 1 - a ? 1 - a - (1 - x) ** 2 / (2 * a) : x - a / 2) / (1 - a); };
/** Where the ship is and how it stands at one moment of a scene. w: 0 to 1. at, r: where that world is and how large. The Sun is at 0. */
export function standing(s: Still, w: number, at: V3, r: number): { p: V3; yaw: number; pitch: number; roll: number } {
  const k = ease(w), a = (s.from + (s.to - s.from) * k) * D, n = s.north * D, sun = V(at).negate().normalize(), pole = new THREE.Vector3(0, 1, 0), east = pole.clone().cross(sun).normalize(), out = sun.clone().multiplyScalar(Math.cos(a)).addScaledVector(east, Math.sin(a)).multiplyScalar(Math.cos(n)).addScaledVector(pole, Math.sin(n)).normalize(), on = sun.clone().multiplyScalar(-Math.sin(a)).addScaledVector(east, Math.cos(a)).normalize(), high = r * (s.high[0] + (s.high[1] - s.high[0]) * k);
  const p = V(at).addScaledVector(out, high), front = s.low ? on.clone().multiplyScalar(Math.cos(s.nose * D)).addScaledVector(out, -Math.sin(s.nose * D)) : out.clone().negate().applyAxisAngle(pole, s.nose * D), up = s.low ? out : pole;
  m.lookAt(new THREE.Vector3(), front, up); e.setFromQuaternion(q.setFromRotationMatrix(m), 'YXZ'); return { p: p.toArray() as V3, yaw: -e.y, pitch: e.x, roll: e.z };
}
/** How long one picture takes to become the next, in seconds. */
export const MELT = 4.5;
